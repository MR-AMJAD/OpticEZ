"""Build the two OpticEZ ZIPs from this folder:

    python tools/make_packages.py OUTDIR [--review-extra DIR] [--review-more SOURCE=NAME ...]

1. OpticEZ_<version>_public.zip: what a public repository would contain, from an explicit
   list. Any file that is neither on the list nor known to be private is reported and left out.
2. OpticEZ_<version>_review.zip: the public files, the working notes in docs/revision, and everything in
   --review-extra (as review/) and --review-more.
It first checks, without changing anything, that dist/ and the manifest are what the sources give, and that no
public text points to a private file. Each ZIP has SHA256SUMS.txt inside. Neither is published.
"""
import hashlib, re, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build  # noqa: E402
import build_python  # noqa: E402
import json  # noqa: E402

PUBLIC = ["tests/multilingual_preview.py", "tests/locale_exams.py", "tools/stage_pages.py", "tests/pages_local.py", "tests/language_audit.cjs", "tests/facet_reference.py", "tests/facet_ui.py", "docs/GITHUB_PAGES.md", "docs/FACET_RETURN.md", "README.md", "LICENSE", "CHANGELOG.md", "CONTRIBUTING.md", "SECURITY.md", "CITATION.cff", "THIRD_PARTY_NOTICES.md",
          "PRIVACY.md", "FEEDBACK.md", "SCIENTIFIC_VALIDATION.md", "MODEL_LIMITATIONS.md", "KNOWN_LIMITATIONS.md", "QUICK_START.md", "INSTRUCTOR_GUIDE.md", "RELEASE_NOTES.md",
          ".gitignore", ".gitattributes", ".github/", "pyproject.toml", "python/", "tests/install_check.py", "dist/", "src/", "tests/chrome.py", "tests/engine_node.js", "tests/expert.js",
          "tests/full_coverage.py", "tests/groups_rc2.py", "tests/groups_rc3.py", "tests/groups_rc4.py", "tests/groups_rc5.py", "tests/groups_rc6.py", "tests/groups_rc6_1.py", "tests/groups_v090.py", "tests/groups_v090_final.py", "tests/launcher_cases.py", "tests/reference/", "tests/groups_v1.py", "tests/render_state.py", "tests/run_js.py", "tests/run_tests.py",
          "tools/build.py", "tools/build_python.py", "tools/verify_build.py", "tools/measure_performance.py", "tools/engine_compare.py", "tools/verify_release.py", "tools/review_checks.py", "tools/screenshots.py", "tools/release_screenshots.py", "tools/make_packages.py", "tools/blender/",
          "tools/validation/", "tools/calibration/", "tools/playtest/", "tools/vendor_three.md", "tools/three_entry.js",
          "tools/plan_physics_checks.py", "tools/plan_walk_overshoot_check.py",
          "docs/PHYSICS_REFERENCE.md", "docs/MODEL_LIMITATIONS.md", "docs/OPTICAL_PATH_AUDIT.md", "docs/SCORING_SYSTEM.md",
          "docs/SCORING_CALIBRATION.md", "docs/TRAINING_GUIDE.md", "docs/INSTRUCTOR_GUIDE.md", "docs/VALIDATION_REPORT.md",
          "docs/PLAYTEST_PROTOCOL.md", "docs/RELEASE_CHECKLIST.md", "docs/DESIGN_NOTES.md", "docs/BUILD_MANIFEST.json",
          "docs/UI_DESIGN.md", "docs/TYPOGRAPHY.md", "docs/MECHANICAL_MODELS.md", "docs/PERFORMANCE.md", "docs/PUBLICATION_GUIDE.md", "docs/RELEASE_PROCEDURE.md",
          "docs/images/", "docs/screenshots/", "docs/performance/", "docs/demo/", "docs/playtest/", "docs/roadmap/"]
PRIVATE = ("docs/review/", "docs/revision/", "tools/forensics/", "backups/", "release_", "redesign_", "tests/screenshots",
           "tests/logs/", "tests/last_run", "tests/pc_run_results.txt")
REVIEW = ("docs/revision/", "tools/forensics/")
STAMP = (2026, 12, 28, 0, 0, 0)


def on(name, rules):
    return any(name == r or (r.endswith("/") and name.startswith(r)) for r in rules)


def write(zpath, entries, prefix):
    sums = []
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in sorted(entries.items()):
            info = zipfile.ZipInfo(prefix + name, date_time=STAMP); info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, data); sums.append(f"{hashlib.sha256(data).hexdigest()}  {name}")
        info = zipfile.ZipInfo(prefix + "SHA256SUMS.txt", date_time=STAMP); info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, "\n".join(sums) + "\n")
    print(f"{zpath.name}: {len(entries) + 1} files, {zpath.stat().st_size / 1e6:.1f} MB, sha256 {hashlib.sha256(zpath.read_bytes()).hexdigest()}")


def problems(pub):
    """Text in the public files that names a private place, a local path or a file that is not there."""
    bad = []
    for name, data in pub.items():
        if not name.endswith((".md", ".js", ".py", ".html", ".cff", ".yml", ".json", ".csv", ".toml")) or "vendor/" in name:
            continue
        t = data.decode("utf-8-sig")
        if name != "tools/make_packages.py":
            if name not in ("docs/RELEASE_CHECKLIST.md", ".gitignore"):
                bad += [f"{name}: names {m}" for m in set(re.findall(r"docs/revi(?:sion|ew)\b[\w/.]*", t))]
            bad += [f"{name}: local path {m}" for m in set(re.findall(r"[A-Z]:\\\\?Users\\\\?\w+|OneDrive|optical agent", t))]
        if name.endswith(".md"):
            for m in set(re.findall(r"(?:docs|tools|tests|src)/[\w/.-]+\.(?:md|json|js|py|html|txt|csv)\b", t)):
                if m not in pub and not (ROOT / m).exists() and m != "docs/PLAYTEST_RESULTS.md":
                    bad.append(f"{name}: {m} does not exist")
                elif m not in pub and m != "docs/PLAYTEST_RESULTS.md" and not m.startswith("tests/last_run"):
                    bad.append(f"{name}: {m} is not public")
    return bad


def main(a):
    out = Path(a[0]); out.mkdir(parents=True, exist_ok=True)
    wrong = build.check(ROOT) + build_python.check()
    if wrong:
        sys.exit("dist/ or the Python package does not match the sources, nothing packed:\n  " + "\n  ".join(wrong))
    version = json.loads((ROOT / "docs/BUILD_MANIFEST.json").read_text(encoding="utf-8"))["version"]
    pub, rev, left = {}, {}, []
    for p in sorted(ROOT.rglob("*")):
        name = p.relative_to(ROOT).as_posix()
        if not p.is_file() or "__pycache__" in name or name.startswith((".git/", "build/")):
            continue
        if on(name, PUBLIC) and not name.startswith(PRIVATE):
            pub[name] = p.read_bytes()
        elif name.startswith(REVIEW):
            rev[name] = p.read_bytes()
        elif not name.startswith(PRIVATE):
            left.append(name)
    if left:
        print("NOT PACKED, on no list: " + ", ".join(left))
    bad = problems(pub)
    if bad:
        sys.exit("the public files have problems, nothing packed:\n  " + "\n  ".join(bad))
    rev.update(pub)
    if "--review-extra" in a:
        extra = Path(a[a.index("--review-extra") + 1])
        rev.update({"review/" + p.relative_to(extra).as_posix(): p.read_bytes() for p in extra.rglob("*") if p.is_file()})
    if "--review-more" in a:
        for pair in a[a.index("--review-more") + 1:]:
            src, name = pair.split("=", 1); rev[name] = Path(src).read_bytes()
    prefix = f"OpticEZ_{version}/"
    write(out / f"OpticEZ_{version}_public.zip", pub, prefix)
    write(out / f"OpticEZ_{version}_review.zip", rev, prefix)


if __name__ == "__main__":
    main(sys.argv[1:])
