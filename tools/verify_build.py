"""Check that dist/, docs/BUILD_MANIFEST.json and the sources agree, byte for byte, by building the page
again in memory: python tools/verify_build.py [folder of an OpticEZ copy]
Nothing on disk is changed, so an outdated page or manifest is reported and stays as evidence."""
import hashlib, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build

root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT
bad = build.check(root)
page = root / "dist" / "AlignmentTrainer.html"
if page.exists():
    print(f"{page.name}: sha256 {hashlib.sha256(page.read_bytes()).hexdigest()}")
print("identical to a new build of the sources, and to the manifest" if not bad else "NOT CONSISTENT (nothing was changed):\n  " + "\n  ".join(bad))
sys.exit(1 if bad else 0)
