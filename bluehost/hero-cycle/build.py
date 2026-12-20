"""Build only the home-page delta from the verified 2026-12-18 static release.
Usage: python3 build.py ORIGINAL_EXPORT EMPTY_OUTPUT
The output directory must not yet exist. Never run this on the served site.
"""
from pathlib import Path
import hashlib
import json
import sys

HERE = Path(__file__).resolve().parent
EXPECTED = json.loads((HERE.parents[1] / 'deploy/bluehost/static-release-20261218.json').read_text())
CHUNK = '_next/static/chunks/app/page-78df06dcd2afed74.js'
PAGES = ['index.html', 'index.txt', '__next.__PAGE__.txt']


def sha(data):
    return hashlib.sha256(data).hexdigest()


def once(text, marker, replacement):
    if text.count(marker) != 1:
        raise ValueError('Unexpected source layout at ' + marker)
    return text.replace(marker, replacement)


def patch(source):
    start = source.index('function I({t:e,wave:i,lang:t,choose:s})')
    end = source.index('let O={ko:', start)
    hero = source[start:end]
    hero = once(hero, ';return(0,a.jsxs)("section"', '''
    const cycle = useDessertCycle(r,a,t,o,n,l.length);
    return(0,a.jsxs)("section"''')
    hero = once(hero, '"aria-live":"polite"', '"aria-live":cycle.live')
    hero = once(hero, 'className:"stage"', 'className:"stage",ref:cycle.stage,"data-paused":cycle.paused')
    hero = once(hero, 'onClick:()=>n(i)', 'onClick:()=>cycle.choose(i)')
    # Keep source selection, responsive image variants and translations identical.
    hero = once(hero, '(0,a.jsx)("figure",{className:"cc-cake-visual",children:', 'cycle.slides(o=>')
    hero = once(hero, '.title},o)})]', '.title},o))]')
    style = json.dumps((HERE / 'cycle.css').read_text())
    hook = (HERE / 'cycle.js').read_text()
    return source[:start] + '\nconst DESSERT_CSS = ' + style + ';\n' + hook + hero + source[end:]


def build(base, out):
    def read(name):
        data = (base / name).read_bytes()
        if sha(data) != EXPECTED[name]:
            raise ValueError('Unexpected source digest: ' + name)
        return data.decode()

    script = patch(read(CHUNK)).encode()
    dest = CHUNK.replace('78df06dcd2afed74', sha(script)[:16])
    files = {dest: script}
    for name in PAGES:
        page = read(name)
        if CHUNK[6:] not in page:
            raise ValueError('Missing page script reference: ' + name)
        files[name] = page.replace(CHUNK[6:], dest[6:]).encode()
    out.mkdir()
    for name, content in files.items():
        path = out / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    print(json.dumps({name: sha(content) for name, content in files.items()}, indent=2))


if __name__ == '__main__':
    build(*map(Path, sys.argv[1:]))
