"""Stage only the single-file trainer. No network access or release writes."""
from hashlib import sha256
from pathlib import Path
if __package__:
    from .build import compose, ROOT
else:
    from build import compose, ROOT

SITE = ROOT / 'build' / 'pages' / 'OpticEZ'


def stage():
    page = compose()[0]
    if SITE.resolve() != SITE or SITE.is_symlink():
        raise RuntimeError('Refusing redirected output directory')
    SITE.mkdir(parents=True, exist_ok=True)
    index = SITE / 'index.html'
    if any(p != index for p in SITE.iterdir()) or index.is_symlink():
        raise RuntimeError('Unexpected files in Pages output. Use a clean build directory.')
    if not index.is_file() or index.read_bytes() != page:
        tmp = SITE / 'index.tmp'
        with tmp.open('xb') as out:
            out.write(page)
        tmp.replace(index)
    print('index.html SHA-256', sha256(page).hexdigest())
    return index


if __name__ == '__main__':
    print(stage())
