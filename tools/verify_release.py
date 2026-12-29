"""Check a release folder made from this source tree, without changing it:

    python tools/verify_release.py RELEASE_DIR [WORD ...]

WORDs (optional) are names that must not appear in the public ZIP, such as the maintainer's own name.

1. Every file listed in RELEASE_DIR/SHA256SUMS.txt is there with that digest, and every file there is listed. publish/
   holds only what is meant for the public; owner_only/ the reports and the review ZIP.
2. The loose OpticEZ_<version>.html, dist/AlignmentTrainer.html inside both ZIPs, the page in the wheel and in the source distribution, and each ZIP's own SHA256SUMS.txt agree.
3. The public ZIP holds the files a public repository needs and none of the private ones: no working notes, no logs,
   no backups, no local paths, no e-mail addresses, no GitHub address but the repository's own.
4. The review ZIP holds the sources, the tests, the evidence folders and the reports.
Exit status 0 when every check passes. Paths come from the argument and from this script's own place.
"""
import hashlib, re, sys, tarfile, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REL = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else sys.exit(__doc__)
VERSION = re.search(r"app: '([^']+)'", (ROOT / "src" / "engine" / "config.js").read_text(encoding="utf-8")).group(1)
REPO = "https" + "://github.com/MR-AMJAD/OpticEZ"
fails, passes = [], []


def check(name, ok, detail=""):
    (passes if ok else fails).append(name)
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or not detail else f"  [{detail}]"))


sha = lambda b: hashlib.sha256(b).hexdigest()
sums = {}
for line in (REL / "SHA256SUMS.txt").read_text(encoding="utf-8").splitlines():
    if line.strip():
        h, n = line.split(None, 1); sums[n.strip().lstrip("*")] = h
present = sorted(p.relative_to(REL).as_posix() for p in REL.rglob("*") if p.is_file() and p != REL / "SHA256SUMS.txt")
PUB, OWN = REL / "publish", REL / "owner_only"
check("SHA256SUMS.txt lists exactly the files in the folder", sorted(sums) == present, f"missing {sorted(set(present) - set(sums))}, extra {sorted(set(sums) - set(present))}")
bad = [n for n, h in sums.items() if (REL / n).exists() and sha((REL / n).read_bytes()) != h]
check("every listed digest matches", not bad, str(bad))

assets = [f"OpticEZ_{VERSION}.html", f"opticez-{VERSION}-py3-none-any.whl", f"opticez-{VERSION}.tar.gz"]
want = sorted(assets + [f"OpticEZ_{VERSION}_public.zip", "SHA256SUMS.txt"])
got = sorted(p.name for p in PUB.iterdir())
check("publish/ holds the page, the public ZIP, the wheel, the source distribution and their SHA256SUMS.txt, and nothing else", got == want, str(got))
rel = dict(reversed(l.split(None, 1)) for l in (PUB / "SHA256SUMS.txt").read_text(encoding="utf-8").splitlines() if l.strip())
check("publish/SHA256SUMS.txt lists exactly the three files for the GitHub release, with the right digests", rel == {n: sha((PUB / n).read_bytes()) for n in assets}, str(rel))
need = ["FINAL_RELEASE_REPORT.md", "FINAL_VERIFICATION_REPORT.md", "LAUNCHER_CORRECTION_REPORT.md", "PUBLICATION_GUIDE.md", "PYPI_PUBLICATION_GUIDE.md",
        "PUBLICATION_CHECKLIST.md", "GITHUB_RELEASE_DESCRIPTION.md", "LINKEDIN_VIDEO_UPDATE.md", "VERSIONING_STRATEGY.md", f"OpticEZ_{VERSION}_review.zip"]
check("owner_only/ has the review ZIP and every report; RELEASE_FOLDER_CONTENTS.md is there", all((OWN / n).exists() for n in need) and (REL / "RELEASE_FOLDER_CONTENTS.md").exists(), str([n for n in need if not (OWN / n).exists()]))

html = (PUB / f"OpticEZ_{VERSION}.html").read_bytes()
check("the loose page is this source tree's dist/AlignmentTrainer.html", html == (ROOT / "dist" / "AlignmentTrainer.html").read_bytes())
wheel, sdist = PUB / f"opticez-{VERSION}-py3-none-any.whl", PUB / f"opticez-{VERSION}.tar.gz"
z = zipfile.ZipFile(wheel); meta = z.read(f"opticez-{VERSION}.dist-info/METADATA").decode()
check("wheel: its page is byte for byte the loose page", z.read("opticez/resources/OpticEZ.html") == html)
urls = re.findall(r"^Project-URL: \w+, (\S+)$", meta, re.M)
check("wheel: name OpticEZ, this version, MIT, no requirement, no e-mail, six project links, all to the repository", len(urls) == 6 and all(u.startswith(REPO) for u in urls) and f"\nName: OpticEZ\nVersion: {VERSION}\n" in meta and "License-Expression: MIT" in meta and not re.search(r"^(Requires-Dist|Home-page|Author-email):", meta, re.M))
with tarfile.open(sdist) as tz:
    src = {m.name.split("/", 1)[1]: tz.extractfile(m).read() for m in tz.getmembers() if m.isfile()}
check("source distribution: its page is byte for byte the loose page", src["python/opticez/resources/OpticEZ.html"] == html)
same = lambda n: (ROOT / n).read_bytes()
check("source distribution: every file in it but PKG-INFO is this source tree's", all(d == same(n) for n, d in src.items() if n != "PKG-INFO"), str([n for n, d in src.items() if n != "PKG-INFO" and d != same(n)]))
check("wheel: its Python files are this source tree's", all(z.read(n) == same("python/" + n) for n in z.namelist() if n.startswith("opticez/")))
for kind in ("public", "review"):
    z = zipfile.ZipFile((PUB if kind == "public" else OWN) / f"OpticEZ_{VERSION}_{kind}.zip")
    names = z.namelist(); top = names[0].split("/")[0] + "/"
    inner = {n[len(top):]: n for n in names}
    check(f"{kind}: dist/AlignmentTrainer.html is byte for byte the loose page", z.read(inner["dist/AlignmentTrainer.html"]) == html)
    check(f"{kind}: the ZIP is sound, every member reads back", z.testzip() is None)
    zs = {}
    for line in z.read(inner["SHA256SUMS.txt"]).decode().splitlines():
        h, n = line.split(None, 1); zs[n] = h
    badz = [n for n, h in zs.items() if sha(z.read(inner[n])) != h]
    check(f"{kind}: its own SHA256SUMS.txt matches all {len(zs)} files and lists every one", not badz and len(zs) == len(names) - 1, str(badz[:3]))
    if kind == "public":
        req = ["README.md", "LICENSE", "CHANGELOG.md", "CITATION.cff", "CONTRIBUTING.md", "SECURITY.md", "PRIVACY.md", "FEEDBACK.md", "SCIENTIFIC_VALIDATION.md",
               "MODEL_LIMITATIONS.md", "KNOWN_LIMITATIONS.md", "QUICK_START.md", "INSTRUCTOR_GUIDE.md", "RELEASE_NOTES.md", "THIRD_PARTY_NOTICES.md", ".gitignore",
               ".github/ISSUE_TEMPLATE/scientific_error.yml", "src/engine/config.js", "tests/run_tests.py", "tests/groups_rc5.py", "tests/groups_rc6.py", "tests/groups_rc6_1.py", "tests/groups_v090.py", "tests/groups_v090_final.py", "tests/launcher_cases.py", "tests/install_check.py", "tools/build.py", "tools/build_python.py", "pyproject.toml", ".gitattributes", "python/opticez/cli.py",
               "python/opticez/resources/OpticEZ.html", ".github/workflows/tests.yml", ".github/workflows/publish-pypi.yml", "tools/verify_release.py"]
        check("public: the files a public repository needs", all(r in inner for r in req), str([r for r in req if r not in inner]))
        shots_note = z.read(inner["docs/screenshots/README.md"]).decode() if "docs/screenshots/README.md" in inner else ""
        check("public: screenshots, and their note names this version and this page's SHA-256",
              any(n.startswith("docs/screenshots/") and n.endswith(".png") for n in inner) and VERSION in shots_note and sha(html) in shots_note)
        check("public: the page in the Python package is byte for byte the loose page", z.read(inner["python/opticez/resources/OpticEZ.html"]) == html)
        check("public: GitHub workflows and issue templates", any(n.startswith(".github/workflows/") for n in inner) and any(n.startswith(".github/ISSUE_TEMPLATE/") for n in inner))
        private = [n for n in inner if re.match(r"(owner_only/|review/|docs/" r"review/|docs/" r"revision/|tools/forensics/|tests/logs/|tests/last_run|tests/screenshots/|backups?/|release_)", n) or n.endswith((".log", ".tmp", ".bak"))]
        check("public: no working notes, logs, temporary files or backups", not private, str(private[:5]))
        keys = [n for n in inner if re.search(rb"gh[pousr]_[A-Za-z0-9]{30}|github[_]pat_|pypi[-]AgE|-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}", z.read(inner[n])) or re.search(r"(^|/)(\.env|\.pypirc|id_[a-z0-9]+|[^/]*\.(pem|key|pfx))$", n)]
        check("public: no access token, private key or credentials file", not keys, str(keys[:5]))
        leaks = []
        for n in inner:
            if not n.endswith((".md", ".py", ".js", ".json", ".yml", ".cff", ".txt", ".csv", ".html", ".toml", ".gitignore")) or "vendor" in n:
                continue
            t = z.read(inner[n]).decode("utf-8", "replace")
            for pat in (r"(?<![A-Za-z0-9])[A-Za-z]" + ":" + r"[\\/]{1,2}[A-Za-z]", "/" + r"(?:Users|home)/[A-Za-z]", r"[\w.+-]+@(?!example\.)[\w-]+\.(?:com|org|net|edu)\b", r"github\.com/(?!mrdoob/|example-owner/|MR-AMJAD/OpticEZ(?![\w-]))[\w-]+/[\w.-]+") + tuple(re.escape(w) for w in sys.argv[2:]):
                for m in re.findall(pat, t):
                    if n.endswith("make_packages.py") or n.endswith("verify_release.py"):
                        continue
                    leaks.append(f"{n}: {m}")
        check("public: no local paths, personal names, e-mail addresses or GitHub addresses other than the repository's in its text", not leaks, "; ".join(leaks[:5]))
    else:
        for part in ("src/engine/", "tests/", "tools/", "docs/" "revision/", "review/"):
            check(f"review: holds {part}", any(n.startswith(part) for n in inner))
        check("review: has an evidence index (review/EVIDENCE_INDEX.md) and the final test logs (review/logs/)",
              "review/EVIDENCE_INDEX.md" in inner and any(n.startswith("review/logs/") for n in inner))
print(f"\n{len(passes)} passed, {len(fails)} failed")
sys.exit(1 if fails else 0)
