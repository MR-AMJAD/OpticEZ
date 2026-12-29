"""What the opticez command does with files it finds in its folder. Used by test group 60 (the launcher run from its
sources) and by tests/install_check.py (the launcher installed from the wheel and from the source distribution).
On its own, against any copy of the package (for example an unpacked wheel):

    python tests/launcher_cases.py FOLDER_THAT_HOLDS_opticez

Everything happens in a new temporary folder; the real folder of the user is never used. The rule under test: a file is
replaced only if its content is known to be a page that this command put there; everything else stays as it is, byte for
byte, with exit status 1, a message, and no browser."""
import hashlib, json, os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PAGE, RECORD = "OpticEZ.html", "OpticEZ.install.json"
sha = lambda b: hashlib.sha256(b).hexdigest()


def tree(folder):
    """Every name below a folder with what it is: enough to see that nothing changed."""
    out = {}
    for d, ds, fs in os.walk(folder):
        for n in ds + fs:
            p = Path(d, n); k = p.relative_to(folder).as_posix()
            out[k] = "link to " + os.readlink(p) if p.is_symlink() else "folder" if p.is_dir() else sha(p.read_bytes())
    return out


def run_cases(run, command, py, page, work, check, na):
    """run(cmd, home, **env) -> result with returncode, stdout, stderr. command: the opticez command as a list; py: the
    Python that has the package. page: the packaged page (bytes). check(name, ok, detail), na(name, why)."""
    work = Path(work); work.mkdir(parents=True, exist_ok=True)
    rec = work / "recorder.py"
    rec.write_text("import sys, pathlib\npathlib.Path(sys.argv[1]).open('a', encoding='utf-8').write(sys.argv[2] + '\\n')\n", encoding="utf-8")
    n = [0]

    def home(kind=""):
        n[0] += 1
        return work / f"{n[0]:02d} {kind}"

    def browser(h):
        q = lambda p: '"' + Path(p).as_posix() + '"'
        return {"BROWSER": f"{q(sys.executable)} {q(rec)} {q(str(h) + ' opened.txt')} %s"}

    opened = lambda h: Path(str(h) + " opened.txt")
    module = [py, "-m", "opticez"]
    run_main = "\nimport sys\nfrom opticez.cli import main\nsys.exit(main([]))"
    code = lambda src, h: run([py, "-c", src], h, **browser(h))
    old = page.replace(b"OpticEZ 0.9.0:", b"OpticEZ 0.8.9:", 1)  # stands for a page of an earlier version
    assert old != page
    record = lambda *h: (json.dumps({"format": "opticez-install/1", "file": PAGE, "sha256": list(h)}, indent=1) + "\n").encode()
    left = lambda h: [x for x in tree(h) if ".opticez-" in x]

    def known(h):
        """The record beside the page is valid and lists the page that is there."""
        try:
            r = json.loads((h / RECORD).read_text(encoding="utf-8"))
            return r["format"] == "opticez-install/1" and sha((h / PAGE).read_bytes()) in r["sha256"]
        except (OSError, ValueError, KeyError):
            return False

    def make(kind, content, record_bytes=None):
        h = home(kind); h.mkdir()
        if content is not None:
            (h / PAGE).write_bytes(content)
        if record_bytes is not None:
            (h / RECORD).write_bytes(record_bytes)
        (h / "my other file.txt").write_text("mine", encoding="utf-8")
        return h

    def refused(name, h, word="", also=None):
        """Opening and --no-open, by command and by module, twice: nothing changes, exit 1, a useful message, no browser."""
        before, bad = tree(h), []
        for cmd in (command + ["--no-open"], command, module + ["--no-open"], module, module + ["--no-open"]):
            r = run(cmd, h, **browser(h)); m = r.stderr
            for what, ok in (("exit status not 1", r.returncode == 1), ("files changed", tree(h) == before), ("browser opened", not opened(h).exists()), ("says success on standard output", not r.stdout.strip()),
                             ("message", str(h / PAGE) in m and "OPTICEZ_HOME" in m and "move or rename it yourself" in m and "Nothing was changed" in m and word in m and "Traceback" not in m)):
                if not ok:
                    bad.append(f"{' '.join(str(x) for x in cmd[-2:])}: {what} (exit {r.returncode}: {(r.stderr or r.stdout)[:160]!r})")
        if also and not also():
            bad.append("the file it points to changed")
        check(f"{name}: refused, every byte kept, exit 1, no browser, a message that says what to do", not bad, "; ".join(bad[:3]))

    def replaced(name, h, extra=True):
        r = run(command, h, **browser(h))
        got = (h / PAGE).read_bytes() if (h / PAGE).is_file() else b""
        check(name, r.returncode == 0 and got == page and known(h) and not left(h) and opened(h).exists() and opened(h).read_text(encoding="utf-8").split() == [(h / PAGE).as_uri()] and extra, f"exit {r.returncode}: {(r.stderr or r.stdout)[:300]}")

    # 1, 2, 17: first start, the same page again.
    h = home("first start")
    r = run(command + ["--no-open"], h, **browser(h))
    check("01 first start in an empty folder: the page is put there with its record, nothing else", r.returncode == 0 and r.stdout.splitlines() == [str(h / PAGE), (h / PAGE).as_uri()] and set(tree(h)) == {PAGE, RECORD} and (h / PAGE).read_bytes() == page and known(h) and not opened(h).exists(), (r.stderr or r.stdout)[:300])
    stamps = lambda: [(h / f).stat().st_mtime_ns if (h / f).exists() else None for f in (PAGE, RECORD)]
    t = stamps(); rs = [run(c, h, **browser(h)) for c in (command, module, command)]
    check("02 the same page again, three times: opened each time, neither file written again", all(r.returncode == 0 for r in rs) and stamps() == t and opened(h).exists() and len(opened(h).read_text(encoding="utf-8").splitlines()) == 3, str([r.stderr[:100] for r in rs]))
    rs = [run(c + ["--no-open"], h) for c in (command, module, command)]
    check("17 --no-open again and again: the same two lines, nothing written, nothing opened", all(r.returncode == 0 and r.stdout.splitlines() == [str(h / PAGE), (h / PAGE).as_uri()] for r in rs) and stamps() == t and len(opened(h).read_text(encoding="utf-8").splitlines()) == 3)
    # 3: an upgrade of a page that this command put there.
    replaced("03 an unchanged page of an earlier version, known from its record: replaced by this version's page", make("upgrade", old, record(sha(old))))
    h = make("upgrade, longer record", old, record("0" * 64, sha(old))); replaced("03 the same with a record of several versions; the earlier entries stay in it", h)
    r = json.loads((h / RECORD).read_bytes()); check("03 the record keeps the earlier entries and adds the new one", r["sha256"] == ["0" * 64, sha(old), sha(page)], str(r)[:200])
    # 4 to 9: files that are not an unchanged page.
    refused("04 an unrelated HTML file", make("unrelated", b"<html>my notes</html>"))
    refused("05 an unrelated file with a comment like that of OpticEZ (the reviewer's 46 bytes)", make("comment", b"<!-- OpticEZ 0.9.0: personal notes -->my notes"))
    refused("06 this version's page with something of the user's added at the end", make("added", page + b"<!-- user edits -->"))
    refused("06 the same beside a valid record", make("added, record", page + b"<!-- user edits -->", record(sha(page))))
    refused("07 this version's page changed inside, same length", make("inside", page.replace(b"optical alignment", b"OPTICAL alignment", 1), record(sha(page))))
    refused("07 an earlier version's page changed inside, beside its record", make("inside, earlier", old.replace(b"optical alignment", b"OPTICAL alignment", 1), record(sha(old))))
    refused("08 an empty file", make("empty", b""))
    refused("09 a page cut off half-way, beside a valid record", make("cut", page[:len(page) // 2], record(sha(page))))
    # 10 to 12: the record.
    for what, b in (("text that is not JSON", b"{not json"), ("an empty file", b""), ("JSON of another shape", b"[1, 2]"), ("another format name", record(sha(old)).replace(b"install/1", b"install/9")),
                    ("a hash of the wrong length", record(sha(old)[:-1])), ("one valid hash and one invalid entry", record(sha(old), "*")), ("bytes that are not text", b"\xff\xfe\x00")):
        refused(f"10 an earlier page and a damaged record ({what})", make("damaged record", old, b), "is damaged")
    h = make("damaged record, same page", page, b"{not json"); before = tree(h); r = run(command + ["--no-open"], h)
    check("10 this version's page and a damaged record: the page is used, the record is left alone and named in a note", r.returncode == 0 and tree(h) == before and "note" in r.stderr and RECORD in r.stderr, r.stderr[:300])
    h = make("damaged record, no page", None, b"my own file"); r = run(command + ["--no-open"], h)
    check("10 no page and a file of the user's under the record's name: the page is put there, that file is left alone, with a note", r.returncode == 0 and (h / PAGE).read_bytes() == page and (h / RECORD).read_bytes() == b"my own file" and "note" in r.stderr, r.stderr[:300])
    refused("11 an earlier page without a record", make("no record", old))
    h = make("no record, same page", page); t = (h / PAGE).stat().st_mtime_ns; r = run(command + ["--no-open"], h)
    check("11 this version's page without a record: used without writing it again, and the record is made", r.returncode == 0 and (h / PAGE).stat().st_mtime_ns == t and known(h), r.stderr[:300])
    refused("12 an earlier page and a valid record with another hash", make("wrong hash", old, record(sha(b"something else"))))
    # 13, 14: not an ordinary file.
    h = make("link", None, record(sha(old), sha(page))); mine = work / "file of the user.html"; mine.write_bytes(old)
    try:
        os.symlink(mine, h / PAGE); can = True
    except (OSError, NotImplementedError) as e:
        can = False; na("13 a real symbolic link in place of the page", f"this account may not make symbolic links ({type(e).__name__})")
        # The next best: the launcher is told by the system that the page is a symbolic link.
        h = make("told it is a link", old, record(sha(old))); before = tree(h)
        r = code("import os,stat,types\nreal=os.lstat\nos.lstat=lambda p,**k:types.SimpleNamespace(st_mode=stat.S_IFLNK|0o777) if str(p).endswith('OpticEZ.html') else real(p,**k)" + run_main, h)
        check("13 SIMULATED symbolic link (the system's answer is replaced), its hash even in the record: refused, kept, no browser", r.returncode == 1 and tree(h) == before and not opened(h).exists() and "a link" in r.stderr and not r.stdout.strip(), f"exit {r.returncode}: {r.stderr[:200]}")
    if can:
        refused("13 a symbolic link to a file whose hash is even in the record", h, "a link", lambda: mine.read_bytes() == old)
        h = make("link to nothing", None); os.symlink(work / "nothing here.html", h / PAGE)
        refused("13 a symbolic link to nothing", h, "a link", lambda: not (work / "nothing here.html").exists())
    if os.name == "nt":
        h = make("junction", None); goal = work / "folder of the user"; goal.mkdir(); (goal / "a.txt").write_text("a")
        subprocess.run(["cmd", "/c", "mklink", "/J", str(h / PAGE), str(goal)], capture_output=True, check=True)
        refused("13 a Windows junction in place of the page", h, "a link", lambda: (goal / "a.txt").read_text() == "a")
        os.rmdir(h / PAGE)
    h = make("folder", None); (h / PAGE).mkdir(); (h / PAGE / "inside.txt").write_text("x")
    refused("14 a folder with the name of the page", h, "a folder")
    # 15: names.
    h = home("Größe Ω 光 émile, it's 100% & more") / "zwei  Leerzeichen"; r1 = run(command, h, **browser(h)); ok1 = opened(h).exists() and opened(h).read_text(encoding="utf-8").split() == [(h / PAGE).as_uri()]
    r2 = run(command + ["--no-open"], h); (h / PAGE).write_bytes(old); (h / RECORD).write_bytes(record(sha(old))); r3 = run(command + ["--no-open"], h)
    check("15 a folder with spaces, letters outside ASCII, ' % and &: first start, again, upgrade", [r1.returncode, r2.returncode, r3.returncode] == [0, 0, 0] and ok1 and r2.stdout.splitlines()[0] == str(h / PAGE) and (h / PAGE).read_bytes() == page and known(h), (r1.stderr + r3.stderr)[:300])
    # 16: interruptions. The launcher's own calls are made to fail, or the process is ended, at a chosen place.
    for what, src in (("the disk is full while the page is written", "import os\ndef full(*a):raise OSError(28,'No space left on device')\nos.fsync=full"),
                      ("the last step is refused every time", "import os,time\ntime.sleep=lambda s:None\ndef no(*a,**k):raise PermissionError(13,'denied')\nos.replace=os.rename=os.link=no")):
        for start, content, rb in (("first start", None, None), ("upgrade", old, record(sha(old)))):
            if os.name != "nt" and "last step" in what and content is None:
                continue  # there the launcher rightly goes on without a hard link
            h = make("write failure", content, rb); before = tree(h); r = code(src + run_main, h)
            ok = r.returncode == 1 and tree(h) == before and not opened(h).exists() and "OPTICEZ_HOME" in r.stderr and "Traceback" not in r.stderr and not r.stdout.strip()
            r2 = run(command + ["--no-open"], h)
            check(f"16 {what}, {start}: exit 1, a message, no browser, everything as before; the next start succeeds", ok and r2.returncode == 0 and (h / PAGE).read_bytes() == page and known(h) and not left(h), f"exit {r.returncode}, {r.stderr[:200]}; then {r2.returncode} {r2.stderr[:200]}")
    # The process ends (as at a power cut) before its k-th step that puts a finished file in place: record, then page.
    for k, where_ in ((1, "before the record is in place"), (2, "after the record, before the page")):
        for start, content, rb in (("first start", None, None), ("upgrade", old, record(sha(old)))):
            h = make("cut off", content, rb)
            src = (f"import os\nn=[0]\ndef cut(f):\n def g(*a,**k):\n  n[0]+=1\n  if n[0]=={k}:os._exit(9)\n  return f(*a,**k)\n return g\n"
                   "os.replace=cut(os.replace);os.rename=cut(os.rename);os.link=cut(os.link)")
            r = code(src + run_main, h); mid = (h / PAGE).read_bytes() if (h / PAGE).exists() else None
            r2 = run(command + ["--no-open"], h)
            check(f"16 the process is ended {where_}, {start}: no half page, and the next start succeeds", r.returncode == 9 and mid == content and r2.returncode == 0 and (h / PAGE).read_bytes() == page and known(h), f"exit {r.returncode}, then {r2.returncode} {r2.stderr[:200]}")
    # A file of the user's that appears, or is edited, while the launcher is at work (between its look and its last step).
    late = "import os\nfrom pathlib import Path\nreal=os.fsync\nn=[0]\ndef f(d):\n real(d);n[0]+=1\n if n[0]==2:Path(os.environ['OPTICEZ_HOME'],'OpticEZ.html').write_bytes(b'mine')\nos.fsync=f"
    for start, content, rb in (("first start", None, None), ("upgrade", old, record(sha(old)))):
        h = make("late", content, rb); r = code(late + run_main, h)
        check(f"16 another program writes a file there meanwhile, {start}: that file is kept, exit 1, no browser", r.returncode == 1 and (h / PAGE).read_bytes() == b"mine" and not opened(h).exists() and "OPTICEZ_HOME" in r.stderr and not left(h), f"exit {r.returncode}: {r.stderr[:200]}")
    # In the very last instant, after the launcher's own second look: only a file that was not there before is safe (see place()).
    h = make("last instant", None)
    src = "import os\nfrom pathlib import Path\ndef w(f):\n def g(a,b,**k):\n  if str(b).endswith('.html'):Path(b).write_bytes(b'mine')\n  return f(a,b,**k)\n return g\nos.rename=w(os.rename);os.link=w(os.link)"
    r = code(src + run_main, h)
    check("16 first start, a file appears in the last instant before the page gets its name: that file is kept", r.returncode == 1 and (h / PAGE).read_bytes() == b"mine" and not opened(h).exists(), f"exit {r.returncode}: {r.stderr[:200]}")
    # The step that macOS and Linux use to give the page its name, called directly, so that it is checked on Windows too.
    h = make("create", None); (h / "ready").write_bytes(b"page"); (h / "taken").write_bytes(b"mine")
    src = ("import os\nfrom pathlib import Path\nfrom opticez import cli\nd=Path(os.environ['OPTICEZ_HOME'])\ndef t(n):\n try:cli.create(str(d/'ready'),d/n,b'page');return 'made'\n except FileExistsError:return 'exists'\n"
           "a=[t('new'),t('taken')]\ndef no(*x):raise OSError(95,'no hard links')\nos.link=no\na+=[t('new2'),t('taken')]\nprint(*a)")
    r = code(src, h)
    check("16 the macOS and Linux step for a new page, with and without hard links: made if the name is free, a file already there is kept", r.stdout.split() == ["made", "exists"] * 2 and (h / "new").read_bytes() == (h / "new2").read_bytes() == b"page" and (h / "taken").read_bytes() == b"mine", (r.stdout + r.stderr)[-300:])
    # 18: many at once.
    def together(h, count=10):
        with ThreadPoolExecutor(count) as ex:
            return list(ex.map(lambda i: run((command if i % 2 else module) + ["--no-open"], h), range(count)))
    for start, content, rb in (("first start", None, None), ("upgrade", old, record(sha(old)))):
        h = make("together", content, rb); rs = together(h)
        check(f"18 ten launchers at once, {start}: all succeed, one whole page, a valid record, nothing left over", all(r.returncode == 0 for r in rs) and (h / PAGE).read_bytes() == page and known(h) and not left(h), str([(r.returncode, r.stderr[:120]) for r in rs if r.returncode][:3]))
    h = make("together, unknown", b"mine"); before = tree(h); rs = together(h)
    check("18 ten launchers at once on an unknown file: all refuse, it is kept", all(r.returncode == 1 for r in rs) and tree(h) == before)
    # 19: no browser.
    h = home("no browser"); src = "import os,webbrowser\nwebbrowser.open=lambda *a,**k:False\ndef no(*a):raise OSError\nos.startfile=no"
    r = code(src + run_main, h)
    check("19 no browser can be opened: exit 1, the message names the page, which is there and whole", r.returncode == 1 and str(h / PAGE) in r.stderr and "Traceback" not in r.stderr and not r.stdout.strip() and (h / PAGE).read_bytes() == page and known(h), r.stderr[:300])
    shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    where = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else sys.exit(__doc__)
    page = (where / "opticez" / "resources" / PAGE).read_bytes()
    tmp = Path(tempfile.mkdtemp(prefix="opticez cases ")).resolve(); rows = []

    def run(cmd, home, **env):
        e = {k: v for k, v in os.environ.items() if k not in ("BROWSER", "OPTICEZ_HOME")}
        e.update({"PYTHONPATH": str(where), "PYTHONIOENCODING": "utf-8", "PYTHONDONTWRITEBYTECODE": "1", "OPTICEZ_HOME": str(home), **env})
        return subprocess.run([str(x) for x in cmd], cwd=tmp, env=e, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)

    def check(name, ok, detail=""):
        rows.append(bool(ok)); print(f"  {'pass' if ok else 'FAIL'}  {name}" + (f": {detail}" if detail and not ok else ""), flush=True)

    print(f"launcher {sha((where / 'opticez' / 'cli.py').read_bytes())}\npage {sha(page)}\nPython {sys.version.split()[0]}")
    run_cases(run, [sys.executable, "-m", "opticez"], sys.executable, page, tmp / "cases", check, lambda n, why: print(f"  not applicable  {n}: {why}"))
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"\n{sum(rows)} of {len(rows)} passed, {len(rows) - sum(rows)} failed")
    sys.exit(0 if all(rows) else 1)
