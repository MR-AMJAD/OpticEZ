"""Test group added before the publication of 0.9.0:
60 the opticez command never replaces a file it cannot identify by its content (tests/launcher_cases.py, run from the
sources; tests/install_check.py runs the same cases with the installed wheel and source distribution), and the address
of the public repository: the same everywhere, used by the page only after the person presses the button.
Imported by run_tests.py, which sets check, skip, na and has3d."""
check = skip = na = has3d = None  # set by run_tests.py
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "dist" / "AlignmentTrainer.html"
REPO = "MR-AMJAD/OpticEZ"
URL = "https://github.com/" + REPO
text = lambda f: (ROOT / f).read_text(encoding="utf-8")


def test60(c):
    print("60. The launcher and the files it finds; the public repository's address (0.9.0, before publication)")
    import groups_rc6, launcher_cases
    tmp = Path(tempfile.mkdtemp(prefix="opticez cases ")).resolve()

    def run(cmd, home, **env):
        e = {k: v for k, v in os.environ.items() if k not in ("BROWSER", "OPTICEZ_HOME")}
        e.update({"PYTHONPATH": str(ROOT / "python"), "PYTHONIOENCODING": "utf-8", "PYTHONDONTWRITEBYTECODE": "1", "OPTICEZ_HOME": str(home), **env})
        return subprocess.run([str(x) for x in cmd], cwd=tmp, env=e, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
    try:
        # Not having the right to make a symbolic link is not a matter of WebGL, so it is printed, not listed with na().
        launcher_cases.run_cases(run, [sys.executable, "-m", "opticez"], sys.executable, PAGE.read_bytes(), tmp / "cases",
                                 lambda name, ok, detail="": check("launcher " + name, ok, detail), lambda n, why: print(f"  not applicable: {n}: {why}"))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    # The address.
    pp = text("pyproject.toml"); block = pp.split("[project.urls]", 1)[-1].split("\n[", 1)[0]
    urls = dict(re.findall(r'^(\w+) = "([^"]+)"$', block, re.M))
    check("pyproject.toml: project links Homepage, Documentation, Source, Issues, Changelog and Download, all in the repository",
          urls == {"Homepage": URL, "Documentation": URL + "#readme", "Source": URL, "Issues": URL + "/issues", "Changelog": URL + "/blob/main/CHANGELOG.md", "Download": URL + "/releases"}, json.dumps(urls))
    # tests/ and tools/ may name an example or a test address; the vendored library names its own.
    public = [f for f in ROOT.rglob("*") if f.is_file() and f.suffix in (".md", ".js", ".html", ".toml", ".cff", ".yml", ".json", ".py") and not re.match(r"(docs/revi(sion|ew)|src/vendor|tests|tools|dist|python/opticez/resources)/|.*__pycache__", f.relative_to(ROOT).as_posix())]
    odd, seen = [], set()
    for f in public:
        for m in re.findall(r"github\.com/([\w.-]+(?:/[\w.-]+)?)", f.read_text(encoding="utf-8")):
            seen.add(f.name)
            if re.sub(r"(\.git|\.)$", "", m) != REPO and not m.startswith("mrdoob/"):
                odd.append(f"{f.name}: {m}")
    named = {"README.md", "README_PYPI.md", "CITATION.cff", "pyproject.toml", "RELEASE_NOTES.md", "QUICK_START.md", "FEEDBACK.md", "SECURITY.md", "PRIVACY.md", "config.yml"}
    check("every GitHub address in the public documents and sources is the repository's; README, PyPI text, citation, package data, notes, feedback, security and issue settings name it", not odd and named <= seen, str(odd[:5]) + str(sorted(named - seen)))
    allof = "\n".join(f.read_text(encoding="utf-8") for f in public if f.name != "CHANGELOG.md")
    check("no public document says that OpticEZ is unpublished, and none says that it has been published", not re.search(r"not (yet )?(been )?published|not on PyPI|not public(ly available)? yet|repository (does|do) not exist|once the (public )?repository exists|candidate for the first public|(is|was|has been) (now )?published on", allof, re.I),
          str(re.findall(r".{30}(?:not (?:yet )?(?:been )?published|not on PyPI|repository (?:does|do) not exist|once the (?:public )?repository exists|candidate for the first public|(?:is|was|has been) (?:now )?published on).{20}", allof, re.I)[:4]))
    check("no DOI and no publication date is given", not re.search(r"\bdoi\b\s*[:=]|date-released", text("CITATION.cff") + text("README.md"), re.I))
    # The page, with the setting it is built with.
    c.open(PAGE); c.run(text("tests/expert.js")); groups_rc6.setup(c)
    r = c.run("""(()=>{const A=AT.app,F=AT.feedback,o={repo:F.repository(),opened:[],after:[],urls:{},leak:[]};
      const got=R6.catchAll();try{
        for(let n=1;n<=13;n++){A.begin(n,'bench',42);A.render()}
        AT.about.open();AT.about.close();A.openProgress();A.closeProgress();
        for(const k of F.KINDS){F.open(k);for(const [f] of F.FORMS[k])F.state.text[f]='SECRETWORDS typed '+f;R6.click('[data-do=preview]');o.after.push(got.opened.length);
          const b=document.querySelector('[data-do=github]');o.note=document.querySelector('.fbGh').textContent;const n=got.opened.length;b.click();o.urls[k]=got.opened.slice(n);F.close();got.opened.length=0}
        A.begin(5,'assess',98765);A.render();F.open('science');F.state.text.observed='a';F.state.text.expected='b';R6.click('[data-do=preview]');R6.click('[data-do=github]');o.exam=got.opened.slice();o.examIds=F.kept().map(x=>x.id);F.close();
        o.blobs=got.blobs.length;o.clip=got.clip.length;o.ticks=[...document.querySelectorAll('#feedback input[type=checkbox]')].filter(x=>/consent|agree/i.test(x.closest('label')?.textContent||'')).length;
        o.links=[...document.querySelectorAll('a[href],img[src],script[src],link[href],iframe')].map(x=>x.href||x.src).filter(u=>/^https?:/.test(u));
      }finally{got.stop()}A.begin(1,'bench',42);A.render();return o})()""")
    forms = {f.name for f in (ROOT / ".github" / "ISSUE_TEMPLATE").glob("*.yml")} - {"config.yml"}
    check("the page is built for MR-AMJAD/OpticEZ", r["repo"] == REPO, str(r["repo"]))
    check("start, all 13 experiments, About, Progress, the feedback window and its preview: nothing is opened, no request, no outside link in the page", all(x == 0 for x in r["after"]) and len(r["after"]) == 8 and not c.requests and not r["links"], json.dumps([r["after"], r["links"], c.requests[:3]]))
    check("each kind of report: pressing the button opens one empty issue form of that repository, a form that exists; none of the words typed is in the address",
          len(r["urls"]) == 8 and all(len(v) == 1 and re.fullmatch(re.escape(URL) + r"/issues/new\?template=([a-z_]+\.yml)", v[0]) and v[0].split("=")[1] in forms for v in r["urls"].values()), json.dumps(r["urls"]))
    check("no file is saved, nothing is copied and no box to agree to appears by pressing it", r["blobs"] == 0 and r["clip"] == 0 and r["ticks"] == 0)
    check("the window says that issues may be public and that the person submits the report", "GitHub issues may be publicly visible. Review your report before posting." in r["note"] and "submit it yourself" in r["note"], r["note"][:200])
    check("during an Exam the button leads to the same empty form, and the report holds only the version, the experiment, the kind and the person's words",
          r["exam"] == [URL + "/issues/new?template=scientific_error.yml"] and all(i.split(".")[0] in ("about", "written") for i in r["examIds"]), json.dumps([r["exam"], r["examIds"]]))
    check("no network request, no console errors", not c.requests and not c.errors, "; ".join(c.errors[:3] + c.requests[:3]))
