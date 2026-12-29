"""Test group added for 0.9.0, the first public version:
59 the version everywhere, the engine against 1.0.0-rc.6.1, results and settings saved by 1.0.0-rc.6.1, the Python
launcher run from its sources, and workflows that publish only when a person starts them.
Installing the built wheel and source distribution is tests/install_check.py.
Imported by run_tests.py, which sets check, skip, na and has3d."""
check = skip = na = has3d = None  # set by run_tests.py
import ast, hashlib, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "dist" / "AlignmentTrainer.html"
VERSION = re.search(r"app: '([^']+)'", (ROOT / "src" / "engine" / "config.js").read_text(encoding="utf-8")).group(1)
text = lambda f: (ROOT / f).read_text(encoding="utf-8")


def launch(args, home, **env):
    e = {k: v for k, v in os.environ.items() if k not in ("BROWSER", "OPTICEZ_HOME")}
    e.update({"PYTHONPATH": str(ROOT / "python"), "PYTHONIOENCODING": "utf-8", "PYTHONDONTWRITEBYTECODE": "1", "OPTICEZ_HOME": str(home), **env})
    return subprocess.run([sys.executable, "-m", "opticez", *args], cwd=Path(home).anchor, env=e, capture_output=True, text=True, encoding="utf-8", timeout=120)


def test59(c):
    print("59. The first public version, 0.9.0: version, engine against 1.0.0-rc.6.1, saved results, Python launcher, publishing only by hand")
    import groups_rc6
    groups_rc6.setup(c)
    sha = hashlib.sha256(PAGE.read_bytes()).hexdigest()
    # Version.
    man, info = json.loads(text("docs/BUILD_MANIFEST.json")), json.loads(text("python/opticez/resources/build_info.json"))
    init = re.search(r'^__version__ = "([^"]+)"$', text("python/opticez/__init__.py"), re.M).group(1)
    got = {"page": c.run("AT.VERSION.app"), "manifest": man["version"], "package": init, "package data": info["version"], "CITATION.cff": re.search(r'^version: "([^"]+)"', text("CITATION.cff"), re.M).group(1),
           "CHANGELOG.md, newest entry": re.search(r"^## (\S+)", text("CHANGELOG.md"), re.M).group(1), "RELEASE_NOTES.md": (re.search(r"^# OpticEZ v?([\w.-]+)", text("RELEASE_NOTES.md"), re.M) or [0, "?"])[1]}
    check("the page, the manifest, the Python package, CITATION.cff, CHANGELOG.md and RELEASE_NOTES.md all say 0.9.0", set(got.values()) == {"0.9.0"} == {VERSION}, json.dumps(got))
    r = c.run("(()=>{AT.app.begin(1,'bench',42);AT.app.render();AT.about.open();const t=document.getElementById('abBody').textContent;AT.about.close();return t})()")
    check("'About the physics' shows OpticEZ 0.9.0 (Public Preview), physics version 3, scoring version 2", "OpticEZ 0.9.0 (Public Preview), physics version 3, scoring version 2." in r)
    t = text("CHANGELOG.md")
    check("the changelog says that 1.0.0-rc.x was internal numbering and that 0.9.0 begins the public series, and keeps the rc entries", re.search(r"internal development", t) and all(f"## 1.0.0-rc.{n}" in t for n in ("1", "2", "3", "4", "5", "6", "6.1")))
    # Engine.
    ref = dict(reversed(l.split(None, 1)) for l in text("tests/reference/engine_rc6_1_sha256.txt").splitlines() if l.strip())
    now = {f.name: hashlib.sha256(f.read_bytes().replace(b"app: '0.9.0'", b"app: '1.0.0-rc.6.1'") if f.name == "config.js" else f.read_bytes()).hexdigest() for f in (ROOT / "src" / "engine").glob("*.js")}
    check(f"engine: all {len(ref)} files byte for byte as in 1.0.0-rc.6.1, apart from the version text in config.js", now == ref and len(ref) == 15, str([k for k in ref if now.get(k) != ref[k]]))
    # Results and settings that 1.0.0-rc.6.1 really saved (7 finished attempts of two trainees, tests/reference/results_rc6_1.json).
    kept = json.loads(text("tests/reference/results_rc6_1.json"))["storage"]
    was = c.run("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")
    try:
        c.run(f"localStorage.clear();for(const [k,v] of Object.entries({json.dumps(kept)}))localStorage.setItem(k,v);1")
        c.open(PAGE)
        r = c.run("""(()=>{const A=AT.app,o={};A.openProgress();o.table=document.getElementById('progTable').innerText;o.total=document.getElementById('progTotal').textContent;o.name=document.getElementById('progName').value;
          o.who=[...document.getElementById('progWho').options].map(x=>x.value);const x=A.exportCsv();o.csv=x.text;o.count=x.count;A.closeProgress();
          A.begin(1,'bench',7);AT.expert.play(A.bench,'right',400);for(let i=0;i<4000&&!A.bench.state().done;i++)A.bench.tick();A.render();
          o.all=JSON.parse(localStorage.getItem('alignmentTrainer.results'));A.closeBanner&&A.closeBanner();return o})()""")
        old = json.loads(kept["alignmentTrainer.results"])
        check("results saved by 1.0.0-rc.6.1 are shown: every score in the progress table, no attempt set apart as an older kind", all(str(max(x["score"] for x in old if (x["level"], x["difficulty"]) == (o["level"], o["difficulty"]))) in r["table"] for o in old) and "older" not in r["total"], r["total"])
        check("the trainee's name and both trainees of the filter are kept", r["name"] == kept["opticez.name"] and set(r["who"]) == {"*", "Trainee A", "Trainee B"}, str(r["who"]))
        check("the CSV export has all of them, each with the version it was made with", r["count"] == len(old) == 7 and r["csv"].count("1.0.0-rc.6.1") == 7)
        new = r["all"][-1]; same = next(x for x in old if (x["level"], x["difficulty"], x["seed"]) == (1, "bench", 7))
        check("a new attempt is added behind them, unchanged ones before it; the same start played the same way gets the same score, moves, par and stars", r["all"][:7] == old and len(r["all"]) == 8 and new["versions"] == {"app": "0.9.0", "physics": 3, "scoring": 2, "levels": 2} and all(new[k] == same[k] for k in ("score", "max", "moves", "par", "stars", "parts", "version")), json.dumps({k: (new[k], same[k]) for k in ("score", "moves", "par", "stars")}))
    finally:
        c.run(f"localStorage.clear();for(const [k,v] of Object.entries({json.dumps(was)}))localStorage.setItem(k,v);1")
        c.open(PAGE); c.run(text("tests/expert.js")); groups_rc6.setup(c)
    # The Python launcher, run from its sources.
    page = ROOT / "python" / "opticez" / "resources" / "OpticEZ.html"
    check("the page in the Python package is byte for byte dist/AlignmentTrainer.html, and its record says so", page.read_bytes() == PAGE.read_bytes() and info["html_sha256"] == sha)
    names = c.run("Object.values(AT.T.levelNames)")
    pp = text("pyproject.toml")
    check("pyproject.toml: name OpticEZ, command opticez, MIT, no dependency, the version read from the package, no address but the repository's", all(x in pp for x in ('name = "OpticEZ"', 'opticez = "opticez.cli:main"', 'license = "MIT"', "dependencies = []", 'dynamic = ["version"]')) and all(u.startswith("https://github.com/MR-AMJAD/OpticEZ") for u in re.findall(r"\w+://[^\s\"']+", pp)))
    mods = {n.name.split(".")[0] if isinstance(m, ast.Import) else (m.module or "").split(".")[0] for f in ("cli", "__main__", "__init__") for m in ast.walk(ast.parse(text(f"python/opticez/{f}.py"), feature_version=(3, 9))) if isinstance(m, (ast.Import, ast.ImportFrom)) for n in m.names} - {""}
    check("the launcher parses as Python 3.9 and imports only standard-library modules, none for the network", mods <= {"argparse", "hashlib", "json", "os", "re", "stat", "sys", "tempfile", "time", "importlib", "pathlib", "webbrowser", "cli"}, str(sorted(mods)))
    tmp = Path(tempfile.mkdtemp(prefix="opticez launcher ")); home = tmp / "Größe Ω 光 folder"; b = None
    try:
        v, l = launch(["--version"], home), launch(["--list"], home)
        check("--version says OpticEZ 0.9.0; --list shows the 13 names that the page itself shows", v.stdout.strip() == "OpticEZ 0.9.0" and l.stdout.splitlines() == names and len(names) == 13 and not home.exists(), l.stdout + l.stderr)
        r = launch(["--no-open"], home); put = home / "OpticEZ.html"
        check("--no-open puts the page into a folder with spaces and letters outside ASCII, and shows path and address", r.returncode == 0 and r.stdout.splitlines() == [str(put), put.as_uri()] and put.read_bytes() == PAGE.read_bytes() and {p.name for p in home.iterdir()} == {"OpticEZ.html", "OpticEZ.install.json"}, r.stdout + r.stderr)
        stamp = put.stat().st_mtime_ns; launch(["--no-open"], home)
        rec = home / "OpticEZ.install.json"; older = PAGE.read_bytes().replace(b"OpticEZ 0.9.0:", b"OpticEZ 0.8.0:", 1)
        if put.stat().st_mtime_ns == stamp:  # as an earlier version of the launcher would have left it: its page, and the hash of it
            put.write_bytes(older); rec.write_text(rec.read_text(encoding="utf-8").replace(sha, hashlib.sha256(older).hexdigest()), encoding="utf-8")
        r = launch(["--no-open"], home)
        check("a second launch leaves the page alone; an unchanged page of another OpticEZ version, known from the installation record, is replaced whole", r.returncode == 0 and put.read_bytes() == PAGE.read_bytes() and {p.name for p in home.iterdir()} == {"OpticEZ.html", rec.name} and put.stat().st_mtime_ns != stamp, r.stderr)
        other = tmp / "other"; other.mkdir(); (other / "OpticEZ.html").write_text("mine", encoding="utf-8"); r = launch(["--no-open"], other)
        check("a file of that name that is not an OpticEZ page is left alone, with a message", r.returncode == 1 and (other / "OpticEZ.html").read_text(encoding="utf-8") == "mine" and "OPTICEZ_HOME" in r.stderr and "Traceback" not in r.stderr, r.stderr)
        import chrome as chrome_mod
        b = chrome_mod.Chrome(1366, 768)
        b.call("Network.emulateNetworkConditions", offline=True, latency=0, downloadThroughput=0, uploadThroughput=0)
        b.open(put)
        r = b.run("(()=>{const A=AT.app;A.begin(8,'bench',5);AT.expert.play(A.bench,'right',400);for(let i=0;i<4000&&!A.bench.state().done;i++)A.bench.tick();A.render();return [AT.VERSION.app,A.bench.state().done,JSON.parse(localStorage.getItem('alignmentTrainer.results')).length]})()")
        check("the page the launcher put there runs offline: Level 8 played to the finish and kept, no request, no console error", r == ["0.9.0", True, 1] and not b.requests and not b.errors, json.dumps([r, b.requests[:2], b.errors[:2]]))
    finally:
        if b is not None:
            b.close()
        shutil.rmtree(tmp, ignore_errors=True)
    # Workflows and documents.
    import yaml
    flows = {f.name: yaml.safe_load(f.read_text(encoding="utf-8")) for f in (ROOT / ".github" / "workflows").glob("*.yml")}
    on = {n: set((y.get("on") or y.get(True)).keys()) for n, y in flows.items()}
    pub = flows["publish-pypi.yml"]; raw = "\n".join(text(f".github/workflows/{n}") for n in flows)
    check("publishing starts only by hand (workflow_dispatch), waits in the environment pypi, and only that job may ask for an identity", on["publish-pypi.yml"] == {"workflow_dispatch"} and pub["jobs"]["publish"]["environment"]["name"] == "pypi" and pub["permissions"] == {}
          and pub["jobs"]["publish"]["permissions"] == {"id-token": "write"} and pub["jobs"]["build"]["permissions"] == {"contents": "read"} and "id-token" not in text(".github/workflows/tests.yml"), str(on))
    uses = re.findall(r"uses:\s*(\S+)", raw)
    check("no secret, password or token in the workflows; every action is pinned to a full commit", not re.search(r"secrets\.|password:|api[-_]token|TWINE_", raw, re.I) and uses and all(re.search(r"@[0-9a-f]{40}$", u) for u in uses), str(uses))
    readme = text("README.md")
    check("README.md: pip install OpticEZ, opticez, python -m opticez, the standalone file, all 13 names, four modes, and nothing that says it is unpublished", all(x in readme for x in ("pip install OpticEZ", "python -m opticez", "\nopticez\n", f"OpticEZ_{VERSION}.html", "Guided", "Bench", "Hard", "Exam"))
          and all(n.split(": ", 1)[1] in readme for n in names) and not re.search(r"not (yet )?(been )?published|not on PyPI|does not exist yet|do not exist yet|candidate", readme))
    check("no download numbers, badges or claims of a laboratory comparison in README.md or the PyPI text", not re.search(r"shields\.io|badge|downloads? per|\d+ downloads", readme + text("python/README_PYPI.md"), re.I) and "not** been compared" in text("python/README_PYPI.md"))
    check("docs/roadmap/ADAPTIVE_OPTICS_LAB.md is planning only: none of its levels is in the page", "planning only" in text("docs/roadmap/ADAPTIVE_OPTICS_LAB.md").lower() and c.run("Object.keys(AT.levels).length") == 13 and not c.run("/shack|zernike|deformable/i.test(JSON.stringify(AT.T.levelNames))"))
    check("no network request, no console errors", not c.requests and not c.errors, "; ".join(c.errors[:3] + c.requests[:3]))
