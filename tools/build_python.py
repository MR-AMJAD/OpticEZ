"""Put the built page into the Python package: python tools/build_python.py [--check]

Copies dist/AlignmentTrainer.html, byte for byte, to python/opticez/resources/OpticEZ.html, and writes build_info.json
beside it: the version, the page's SHA-256 and the experiment names, read from the sources so that nothing is typed twice.
--check changes nothing and reports what does not agree. The wheel and the source distribution are then made with

    python -m build --outdir OUTDIR          (pip install build; OUTDIR is not dist/, which holds the standalone page)

Run tools/build.py first."""
import hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "dist" / "AlignmentTrainer.html"
RES = ROOT / "python" / "opticez" / "resources"


def wanted():
    """The two files of the package's resources folder, as the sources give them."""
    page = PAGE.read_bytes()
    cfg = (ROOT / "src" / "engine" / "config.js").read_text(encoding="utf-8")
    version = re.search(r"app: '([^']+)'", cfg).group(1)
    names = re.search(r"levelNames: \{(.*?)\}", (ROOT / "src" / "ui" / "strings.js").read_text(encoding="utf-8"), re.S).group(1)
    names = [n for _, n in sorted((int(k), v) for k, v in re.findall(r"(\d+): '([^']+)'", names))]
    info = {"name": "OpticEZ", "version": version, "html_sha256": hashlib.sha256(page).hexdigest(), "html_bytes": len(page), "experiments": names}
    return {"OpticEZ.html": page, "build_info.json": (json.dumps(info, indent=1, ensure_ascii=False) + "\n").encode("utf-8")}


def check():
    """A list of sentences, empty when the package holds this page and this version."""
    want, bad = wanted(), []
    for name, data in want.items():
        f = RES / name
        if not f.exists():
            bad.append(f"python/opticez/resources/{name} is missing")
        elif f.read_bytes() != data:
            bad.append(f"python/opticez/resources/{name} is not what the sources and dist/ give")
    version = json.loads(want["build_info.json"])["version"]
    init = (ROOT / "python" / "opticez" / "__init__.py").read_text(encoding="utf-8")
    if f'__version__ = "{version}"' not in init:
        bad.append(f"python/opticez/__init__.py does not say version {version}")
    return bad


if __name__ == "__main__":
    if "--check" not in sys.argv[1:]:
        RES.mkdir(parents=True, exist_ok=True)
        for name, data in wanted().items():
            (RES / name).write_bytes(data)
    bad = check()
    print("the Python package holds the page of dist/, and the version agrees" if not bad else "NOT CONSISTENT:\n  " + "\n  ".join(bad))
    sys.exit(1 if bad else 0)
