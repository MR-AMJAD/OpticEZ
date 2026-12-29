"""Install the built OpticEZ packages the way a person would, and check what they get:

    python tests/install_check.py PYDIST [--python EXE ...] [--work DIR] [--out REPORT.json]

PYDIST holds one wheel and one source distribution. For every Python given (default: this one) the wheel and the source
distribution are each installed with pip into a new virtual environment in a folder whose name has spaces and letters
outside ASCII, and everything is run from another folder. The wheel is installed with --no-index, so a dependency would
make the installation fail. The source distribution needs its build tool (hatchling), which pip fetches from PyPI or its
cache. An upgrade is made from a stand-in "older version" (this same wheel with 0.8.99 written in it), because no older
version exists. Nothing is published and nothing is installed outside the work folder. Chrome or Edge is needed
(BROWSER_PATH). What the command does with files it finds in its folder is tests/launcher_cases.py, run here with every
installation. This checks LOCAL package files; it is not an installation from PyPI."""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, tempfile, time, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))
import chrome  # noqa: E402
import launcher_cases  # noqa: E402

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("pydist"); ap.add_argument("--python", nargs="*", default=[sys.executable]); ap.add_argument("--work"); ap.add_argument("--out")
a = ap.parse_args()
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
PYDIST = Path(a.pydist).resolve()
WHEEL, SDIST = [next(PYDIST.glob(g)) for g in ("*.whl", "*.tar.gz")]
PAGE = (ROOT / "dist" / "AlignmentTrainer.html").read_bytes()
SHA = hashlib.sha256(PAGE).hexdigest()
VERSION = re.search(r"app: '([^']+)'", (ROOT / "src" / "engine" / "config.js").read_text(encoding="utf-8")).group(1)
INFO = json.loads((ROOT / "python" / "opticez" / "resources" / "build_info.json").read_text(encoding="utf-8"))
WORK = Path(tempfile.mkdtemp(prefix="opticez install ", dir=a.work)).resolve()
AWAY = WORK / "somewhere else"; AWAY.mkdir()
WIN = os.name == "nt"
rows, not_applicable = [], []
PAGE_FILES = ["OpticEZ.html", "OpticEZ.install.json"]  # the page and the launcher's record of it


def check(where, name, ok, detail=""):
    rows.append({"where": where, "check": name, "ok": bool(ok), "detail": str(detail)[:400]})
    print(f"  {'pass' if ok else 'FAIL'}  [{where}] {name}" + (f": {detail}" if detail and not ok else ""), flush=True)


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest() if Path(p).is_file() else None


def run(cmd, home=None, **env):
    e = {k: v for k, v in os.environ.items() if k not in ("PYTHONPATH", "PYTHONHOME", "BROWSER", "OPTICEZ_HOME")}
    e.update({"PYTHONIOENCODING": "utf-8", "PIP_DISABLE_PIP_VERSION_CHECK": "1", **{k: str(v) for k, v in env.items()}})
    if home:
        e["OPTICEZ_HOME"] = str(home)
    r = subprocess.run([str(x) for x in cmd], cwd=AWAY, env=e, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600)
    r.all = r.stdout + r.stderr
    return r


# Stands in for a browser: writes down the address it is given, and ends.
REC = WORK / "recorder.py"
REC.write_text("import sys, pathlib\npathlib.Path(sys.argv[1]).write_text(sys.argv[2], encoding='utf-8')\n", encoding="utf-8")


def recorder(out):
    q = lambda p: '"' + Path(p).as_posix() + '"'
    return f"{q(sys.executable)} {q(REC)} {q(out)} %s"


def older():
    """This wheel, renamed 0.8.99 with a page that says so."""
    out = WORK / "older"; out.mkdir(exist_ok=True); f = out / "opticez-0.8.99-py3-none-any.whl"
    if f.exists():
        return f
    page = PAGE.replace(f"OpticEZ {VERSION}:".encode(), b"OpticEZ 0.8.99:").replace(f"app: '{VERSION}'".encode(), b"app: '0.8.99'")
    with zipfile.ZipFile(WHEEL) as z, zipfile.ZipFile(f, "w", zipfile.ZIP_DEFLATED) as o:
        for n in z.namelist():
            d = z.read(n); n2 = n.replace(f"opticez-{VERSION}", "opticez-0.8.99")
            if n.endswith("OpticEZ.html"):
                d = page
            elif n.endswith("build_info.json"):
                d = d.replace(SHA.encode(), hashlib.sha256(page).hexdigest().encode()).replace(f'"{VERSION}"'.encode(), b'"0.8.99"')
            elif n.endswith("opticez/__init__.py"):
                d = d.replace(VERSION.encode(), b"0.8.99")
            elif n.endswith("METADATA"):
                d = d.replace(f"Version: {VERSION}".encode(), b"Version: 0.8.99", 1)
            elif n.endswith("RECORD"):
                d = "".join(re.sub(r",.*", ",,", l.replace(f"opticez-{VERSION}", "opticez-0.8.99")) + "\n" for l in d.decode().splitlines()).encode()
            o.writestr(n2, d)
    return f


def one(exe, kind, full):
    ver = run([exe, "-c", "import platform;print(platform.python_version())"]).stdout.strip()
    where = f"Python {ver}, {kind}"
    print(f"\n{where}", flush=True)
    env = WORK / f"vénv 光 {ver} {kind}"
    r = run([exe, "-m", "venv", env])
    check(where, "a clean virtual environment is made", r.returncode == 0, r.all[-300:])
    py = env / ("Scripts/python.exe" if WIN else "bin/python"); cmd = env / ("Scripts/opticez.exe" if WIN else "bin/opticez")
    home = WORK / f"Größe Ω 光 home {ver} {kind}"; seen = WORK / f"seen {ver} {kind}.txt"
    before = run([py, "-m", "pip", "list", "--format=json"]).stdout
    r = run([py, "-m", "pip", "install"] + (["--no-index"] if kind == "wheel" else []) + [WHEEL if kind == "wheel" else SDIST], home, BROWSER=recorder(seen))
    check(where, "pip installs it", r.returncode == 0, r.all[-400:])
    if r.returncode:
        return
    check(where, "installing opens no browser and writes no page into the user's folder", not seen.exists() and not home.exists())
    names = lambda s: {x["name"].lower() for x in json.loads(s)}
    new = names(run([py, "-m", "pip", "list", "--format=json"]).stdout) - names(before)
    check(where, "it brings no other package", new == {"opticez"}, new)
    show = json.loads(run([py, "-c", "import json;from importlib.metadata import metadata as m,requires as r;d=m('OpticEZ');print(json.dumps([d['Name'],d['Version'],d['License-Expression'],r('OpticEZ')]))"]).stdout or "[]")
    check(where, "metadata: name OpticEZ, this version, MIT, no requirements", show == ["OpticEZ", VERSION, "MIT", None], show)
    lic = run([py, "-c", "from importlib.metadata import files;print('\\n'.join(str(f) for f in files('OpticEZ')))"]).stdout
    pu = run([py, "-c", "from importlib.metadata import metadata as m;print('\\n'.join(sorted(m('OpticEZ').get_all('Project-URL'))))"]).stdout.split("\n")
    check(where, "metadata: the project links lead to the repository", len([x for x in pu if x]) == 6 and all(x.split(", ", 1)[1].startswith("https://github.com/MR-AMJAD/OpticEZ") for x in pu if x), pu)
    check(where, "the licence, the third-party notices and the three.js licence are installed", all(x in lic for x in ("LICENSE", "THIRD_PARTY_NOTICES.md", "three-LICENSE.txt")), lic)
    check(where, "pip check finds nothing broken", run([py, "-m", "pip", "check"]).returncode == 0)
    inst = Path(run([py, "-c", "import opticez,pathlib;print(pathlib.Path(opticez.__file__).parent)"]).stdout.strip())
    check(where, "the installed page is byte for byte the standalone page", sha(inst / "resources" / "OpticEZ.html") == SHA, inst)
    check(where, "opticez --version", run([cmd, "--version"]).stdout.strip() == f"OpticEZ {VERSION}")
    check(where, "python -m opticez --version", run([py, "-m", "opticez", "--version"]).stdout.strip() == f"OpticEZ {VERSION}")
    h = run([cmd, "--help"]); check(where, "opticez --help names every option", h.returncode == 0 and all(x in h.stdout for x in ("--version", "--list", "--no-open", "OPTICEZ_HOME")), h.all[:300])
    l = run([cmd, "--list"]); check(where, "opticez --list shows the 13 official names", l.stdout.splitlines() == INFO["experiments"] and len(INFO["experiments"]) == 13, l.all[:300])
    check(where, "none of these wrote a page", not home.exists())
    b = run([cmd, "--wrong"]); check(where, "an unknown option gives a short message, not a traceback", b.returncode == 2 and "Traceback" not in b.all and "--wrong" in b.stderr)
    r = run([cmd, "--no-open"], home, BROWSER=recorder(seen)); page = home / "OpticEZ.html"
    check(where, "--no-open shows path and address, opens nothing; the folder has spaces and letters outside ASCII", r.returncode == 0 and r.stdout.splitlines() == [str(page), page.as_uri()] and not seen.exists(), r.all[:300])
    check(where, "the page put there is byte for byte the standalone page, and nothing but its record is beside it", sha(page) == SHA and sorted(p.name for p in home.iterdir()) == PAGE_FILES)
    r = run([cmd, "--no-open"], home, PYTHONIOENCODING="ascii"); check(where, "a console that lacks those letters does not make it fail", r.returncode == 0 and page.as_uri() in r.stdout, r.all[:300])
    t = page.stat().st_mtime_ns
    for how, c in (("opticez", [cmd]), ("python -m opticez", [py, "-m", "opticez"])):
        if seen.exists():
            seen.unlink()
        r = run(c, home, BROWSER=recorder(seen))
        check(where, f"{how} hands the page's address to the browser and ends", r.returncode == 0 and seen.exists() and seen.read_text(encoding="utf-8") == page.as_uri(), r.all[:300])
    check(where, "launching again leaves the page as it is", page.stat().st_mtime_ns == t and sha(page) == SHA)
    # The usual folder, without OPTICEZ_HOME; every place a system may use is pointed into the work folder.
    u = WORK / f"usér {ver} {kind}"; u.mkdir()
    r = run([cmd, "--no-open"], LOCALAPPDATA=u / "Local", HOME=u, USERPROFILE=u, XDG_DATA_HOME=u / "share")
    made = [p for p in u.rglob("OpticEZ.html")]
    check(where, "without OPTICEZ_HOME the page goes to one folder of the user", r.returncode == 0 and len(made) == 1 and sha(made[0]) == SHA and str(made[0]) in r.stdout, r.all[:300])
    # Safe replacement and messages.
    other = WORK / f"other {ver} {kind}"; other.mkdir(); (other / "OpticEZ.html").write_text("<html>my own notes about OpticEZ 1</html>", encoding="utf-8"); (other / "keep.txt").write_text("x")
    r = run([cmd, "--no-open"], other)
    check(where, "a file that is not an OpticEZ page is not overwritten; the message says what to do", r.returncode == 1 and "my own notes" in (other / "OpticEZ.html").read_text(encoding="utf-8") and "OPTICEZ_HOME" in r.stderr and "Traceback" not in r.all and len(list(other.iterdir())) == 2, r.all[:300])
    blocked = WORK / f"blocked {ver} {kind}"; blocked.write_text("a file, not a folder")
    r = run([cmd], blocked / "x"); check(where, "a folder that cannot be made gives a useful message, no traceback", r.returncode == 1 and "OPTICEZ_HOME" in r.stderr and "Traceback" not in r.all, r.all[:300])
    nob = "import os,sys,webbrowser\nwebbrowser.open=lambda *a,**k:False\ndef no(*a):raise OSError\nos.startfile=no\nfrom opticez.cli import main\nsys.exit(main([]))"
    r = run([py, "-c", nob], home)
    check(where, "when no browser can be opened it says so and shows the file", r.returncode == 1 and str(page) in r.stderr and "Traceback" not in r.all, r.all[:300])
    # Path.as_uri itself imports urllib.request on 3.14. Exclude only modules
    # loaded by that operation, and record attempts even if the caller catches the error.
    code = """
import sys, socket, pathlib
attempts = []
def no(*args, **kwargs):
    attempts.append('network')
    raise RuntimeError('network')
def audit(event, args):
    if event.startswith('socket.') or event in ('urllib.Request', 'http.client.connect'):
        no()
sys.addaudithook(audit)
socket.socket.connect = socket.create_connection = socket.getaddrinfo = no
pathlib.Path.cwd().as_uri()
base = set(sys.modules)
from opticez.cli import main
result = main(['--no-open'])
extra = {'http.client','urllib.request','ssl','asyncio'} & (set(sys.modules) - base)
print(attempts, sorted(extra), result)
"""
    r = run([py, "-c", code], home)
    check(where, "offline launch with no socket attempts or unexpected network imports",
          r.returncode == 0 and r.stdout.splitlines()[-1:] == ["[] [] 0"], r.all[-300:])
    launcher_cases.run_cases(run, [cmd], py, PAGE, WORK / f"cases {ver} {kind}", lambda n, ok, detail="": check(where, "files: " + n, ok, detail), lambda n, why: not_applicable.append(f"{where}: {n}: {why}"))
    if full:
        browser_and_upgrade(where, py, cmd, home, env)
    bad = inst / "resources" / "OpticEZ.html"
    data = bad.read_bytes(); bad.write_bytes(data[:-10])
    r = run([cmd, "--no-open"], home); check(where, "a damaged installation is noticed, and the good page in the user's folder stays", r.returncode == 1 and "--force-reinstall" in r.stderr and sha(page) == SHA and "Traceback" not in r.all, r.all[:300])
    bad.write_bytes(data)
    r = run([py, "-m", "pip", "uninstall", "-y", "OpticEZ"])
    left = names(run([py, "-m", "pip", "list", "--format=json"]).stdout)
    check(where, "pip uninstall removes the command and the package; the user's page stays, as documented", r.returncode == 0 and "opticez" not in left and not cmd.exists() and not inst.exists() and sha(page) == SHA, r.all[-300:])
    # 20: installed again.
    again = [py, "-m", "pip", "install"] + (["--no-index"] if kind == "wheel" else []) + [WHEEL if kind == "wheel" else SDIST]
    t = page.stat().st_mtime_ns; r = run(again); r2 = run([cmd, "--no-open"], home)
    check(where, "files: 20 removed and installed again: the page that stayed is used, not written again", r.returncode == 0 and r2.returncode == 0 and page.stat().st_mtime_ns == t and sha(page) == SHA and sorted(p.name for p in home.iterdir()) == PAGE_FILES, r2.all[:300])
    r = run([py, "-m", "pip", "uninstall", "-y", "OpticEZ"]); mine = PAGE + b"<!-- my notes -->"; page.write_bytes(mine); r = run(again); r2 = run([cmd], home, BROWSER=recorder(seen.with_name("seen again " + seen.name)))
    check(where, "files: 20 removed, the page edited by the user, installed again: refused, the edited page is kept, no browser", r.returncode == 0 and r2.returncode == 1 and page.read_bytes() == mine and "OPTICEZ_HOME" in r2.stderr and not seen.with_name("seen again " + seen.name).exists(), r2.all[:300])
    (home / "OpticEZ.html").unlink(); r2 = run([cmd, "--no-open"], home)
    check(where, "files: 20 after the user has moved that page away: the page is put there again", r2.returncode == 0 and sha(page) == SHA, r2.all[:300])
    check(where, "removed at the end", run([py, "-m", "pip", "uninstall", "-y", "OpticEZ"]).returncode == 0 and not cmd.exists())


def browser_and_upgrade(where, py, cmd, home, env):
    """The older version is installed, launched and played; then the upgrade; the same browser profile must still know the result."""
    page = home / "OpticEZ.html"; seen = WORK / "seen upgrade.txt"
    r = run([py, "-m", "pip", "install", "--no-index", "--force-reinstall", older()])
    v = run([cmd, "--version"]).stdout.strip()
    check(where, "a stand-in older version (0.8.99) is installed and launched", r.returncode == 0 and v == "OpticEZ 0.8.99" and run([cmd], home, BROWSER=recorder(seen)).returncode == 0 and sha(page) != SHA, v + r.all[-200:])
    c = chrome.Chrome(1366, 768)
    try:
        c.call("Network.emulateNetworkConditions", offline=True, latency=0, downloadThroughput=0, uploadThroughput=0)
        address = seen.read_text(encoding="utf-8")

        def go():
            c.call("Page.navigate", url=address)
            for _ in range(150):
                time.sleep(0.1)
                if c.run("document.readyState==='complete'&&!!(globalThis.AT&&AT.app)"):
                    return
            raise RuntimeError("the page did not load")
        go()
        play = """(()=>{const A=AT.app;A.begin(LV,'bench',42);AT.expert.play(A.bench,'right',400);for(let i=0;i<4000&&!A.bench.state().done;i++)A.bench.tick();A.render();return [AT.VERSION.app,location.href,JSON.parse(localStorage.getItem('alignmentTrainer.results')||'[]').map(r=>[r.level,r.score,r.versions.app])]})()"""
        c.run("localStorage.setItem('opticez.name','Trainee A');1")
        r1 = c.run(play.replace("LV", "1"))
        check(where, "the launched page works offline: Level 1 played to the finish and kept", r1[0] == "0.8.99" and len(r1[2]) == 1, r1)
        up = run([py, "-m", "pip", "install", "--no-index", "--find-links", PYDIST, "--upgrade", "OpticEZ"])
        v = run([cmd, "--version"]).stdout.strip()
        check(where, f"pip install --upgrade OpticEZ (from the local folder) gives {VERSION}", up.returncode == 0 and v == f"OpticEZ {VERSION}", up.all[-300:])
        seen.unlink(); r = run([cmd], home, BROWSER=recorder(seen))
        check(where, "after the upgrade the launch replaces the older page at the same address, leaving no other file", r.returncode == 0 and seen.read_text(encoding="utf-8") == address and sha(page) == SHA and sorted(p.name for p in home.iterdir()) == PAGE_FILES, r.all[:300])
        go(); r2 = c.run(play.replace("LV", "3"))
        check(where, "the browser still has the older version's result and trainee; the new result is added to it", r2[0] == VERSION and r2[2][:1] == r1[2] and len(r2[2]) == 2 and r2[2][1][2] == VERSION and c.run("localStorage.getItem('opticez.name')") == "Trainee A", r2)
        c.run("AT.app.begin(9,'bench',42);AT.app.render();1")
        if os.environ.get("OPTICEZ_WEBGL") != "0":
            check(where, "the 3D bench is drawn in the launched page", c.run("!!AT.app.view"))
        names = c.run("Object.values(AT.T.levelNames)"); check(where, "the page's experiment names are those of --list", names == INFO["experiments"], names)
        check(where, "no request left the page, no console error", not c.requests and not c.errors, (c.requests + c.errors)[:3])
    finally:
        c.close()


def real_browser():
    """The launcher starts a real browser by itself, ends, and the page is there."""
    where = "launcher with a real browser"
    py = sys.executable; prof = WORK / "profile"; exe = chrome.find_browser()
    start = WORK / "start_browser.py"
    start.write_text(f"import subprocess,sys\nsubprocess.Popen([{exe!r},'--headless=new','--remote-debugging-port=0','--user-data-dir='+{str(prof)!r},'--no-first-run',sys.argv[1]],stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)\n", encoding="utf-8")
    home = WORK / "Größe real browser"
    e = {"PYTHONPATH": str(ROOT / "python"), "BROWSER": f'"{Path(py).as_posix()}" "{start.as_posix()}" %s'}
    t = time.time(); r = run([py, "-m", "opticez"], home, **e); took = time.time() - t
    import urllib.request
    import re
    expected_title = re.search(r"<title>([^<]+)</title>", PAGE.decode("utf-8")).group(1)
    title = ""; port = None
    try:
        for _ in range(100):
            time.sleep(0.2)
            f = prof / "DevToolsActivePort"
            try:
                port = f.read_text().split()[0]
                tabs = json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f"http://127.0.0.1:{port}/json"))
                title = next((x["title"] for x in tabs if x["url"] == (home / "OpticEZ.html").as_uri()), "")
                # Chrome can expose the filename before it parses the document title.
                if title == expected_title:
                    break
            except (OSError, IndexError, ValueError):
                pass
        check(where, "the page is open in the browser after the launcher has ended", r.returncode == 0 and title == expected_title and "OpticEZ" in title and title != "OpticEZ.html", f"exit {r.returncode}, title {title!r}, {took:.1f} s")
    finally:
        if port:
            c = object.__new__(chrome.Chrome)
            import socket, base64
            try:
                path = json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f"http://127.0.0.1:{port}/json/version"))["webSocketDebuggerUrl"].split(port, 1)[1]
                s = socket.create_connection(("127.0.0.1", int(port)), timeout=20)
                s.sendall((f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
                s.recv(4096); c.sock, c.buf, c.id, c.errors, c.requests = s, b"", 0, [], []
                c.call("Browser.close")
            except Exception:
                pass


t0 = time.time()
print(f"{WHEEL.name} {sha(WHEEL)}\n{SDIST.name} {sha(SDIST)}\npage {SHA}\nwork folder {WORK}")
for f in (WHEEL, SDIST):
    if f.suffix == ".whl":
        inner = zipfile.ZipFile(f).read("opticez/resources/OpticEZ.html")
    else:
        import tarfile
        with tarfile.open(f) as z:
            inner = z.extractfile(next(n for n in z.getnames() if n.endswith("resources/OpticEZ.html"))).read()
    check("package files", f"the page inside {f.name} is byte for byte dist/AlignmentTrainer.html", inner == PAGE)
for exe in a.python:
    for kind in ("wheel", "source"):
        try:
            one(exe, kind, full=kind == "wheel")
        except Exception as e:
            check(f"{exe}, {kind}", "ran to the end", False, f"{type(e).__name__}: {e}")
real_browser()
bad = [r for r in rows if not r["ok"]]
rec = {"date": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()), "wheel": {WHEEL.name: sha(WHEEL)}, "sdist": {SDIST.name: sha(SDIST)}, "page_sha256": SHA,
       "checks": len(rows), "passed": len(rows) - len(bad), "failed": bad, "not_applicable": not_applicable, "seconds": round(time.time() - t0), "rows": rows}
if a.out:
    Path(a.out).write_text(json.dumps(rec, indent=1, ensure_ascii=False).replace(str(WORK).replace("\\", "\\\\"), "WORK").replace(WORK.as_posix(), "WORK"), encoding="utf-8")
for x in not_applicable:
    print("  not applicable: " + x)
print(f"\n{len(rows) - len(bad)} of {len(rows)} checks passed in {rec['seconds']} s; local package files, not PyPI")
time.sleep(1); shutil.rmtree(WORK, ignore_errors=True)
sys.exit(1 if bad else 0)
