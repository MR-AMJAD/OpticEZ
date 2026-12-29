"""Run the checks a reviewer needs, from this folder, one after another, and say which passed:

    python tools/review_checks.py [--quick] [--compare OTHER.html ...] [--release RELEASE_DIR]

  build      tools/verify_build.py: dist/ and the manifest are what the sources give
  tests      tests/run_tests.py: the whole suite (all groups: references, solvability, light paths, instruments,
             feedback, accessibility, layouts, the unchanged engine); --quick runs groups 0, 1 and 38 to 50 only
  compare    tools/engine_compare.py on this page and the pages given (an earlier release's HTML)
  release    tools/verify_release.py on a release folder
Needs Python 3 with NumPy and SciPy, and Chrome or Edge (set BROWSER_PATH to choose; OPTICEZ_GPU=1 for the
graphics card). No Node.js. Paths come from this script's place and the arguments.
"""
import argparse, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument("--quick", action="store_true")
ap.add_argument("--compare", nargs="*", default=[])
ap.add_argument("--release")
a = ap.parse_args()
steps = [("build", [sys.executable, str(ROOT / "tools" / "verify_build.py")]),
         ("tests", [sys.executable, str(ROOT / "tests" / "run_tests.py")] + ([str(n) for n in [1] + list(range(38, 51))] if a.quick else []))]
if a.compare:
    steps.append(("compare", [sys.executable, str(ROOT / "tools" / "engine_compare.py"), str(ROOT / "engine_compare_result.json"), str(ROOT / "dist" / "AlignmentTrainer.html")] + a.compare))
if a.release:
    steps.append(("release", [sys.executable, str(ROOT / "tools" / "verify_release.py"), a.release]))
result = []
for name, cmd in steps:
    print(f"\n=== {name}: {' '.join(Path(x).name if i else 'python' for i, x in enumerate(cmd))}", flush=True)
    result.append((name, subprocess.call(cmd, cwd=ROOT)))
print("\n" + "\n".join(f"{n}: {'passed' if r == 0 else 'FAILED (exit ' + str(r) + ')'}" for n, r in result))
sys.exit(max(r for _, r in result))
