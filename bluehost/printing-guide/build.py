"""Build a small release from the verified 20 December Cake Salon export."""
from hashlib import sha256
from pathlib import Path
import json
import sys

CHUNK = '_next/static/chunks/app/page-816e39e2d8133f41.js'
SOURCE = {
    'index.html': 'a715875998eeb15b86c04e06194e7bfce962000fbc430bc657be6d7c5a7cf8bc',
    'index.txt': '0accb1b835d2356e4333fcb2d4503200d00ee5e9880cb1e65c2f54f41c43da59',
    '__next.__PAGE__.txt': 'e4c1a56ba3902ca74603c7c7cf4d002f5fd905f162c7033e707c715fe4251d40',
    'sitemap.xml': '529a90f44e3d7381f0099d31d6a091affe88d751c600f7abba39448c214039ab',
    CHUNK: '816e39e2d8133f41043753d87180e61d2d4bbc7fb3929da97d2a9ce77e2a766b',
}
LINK = '/printing-guide/'
LABEL = '식용종이 크기별 주문 가이드 →'
STYLE = 'display:inline-block;padding:8px 12px;text-decoration:underline;font-weight:700'


def once(text, match, replacement):
    if text.count(match) != 1:
        raise ValueError(match)
    return text.replace(match, replacement)


def build(base, output):
    sources = {}
    for name, expected in SOURCE.items():
        data = (base / name).read_bytes()
        if sha256(data).hexdigest() != expected:
            raise ValueError(name)
        sources[name] = data.decode()

    # The note is rendered by a client component. Keep initial markup and
    # the hydrated Korean UI in sync, with the other locales unchanged.
    note = '(0,a.jsx)("p",{className:"note",children:e.note})'
    anchor = ('(0,a.jsx)("a",{href:"' + LINK + '",style:{display:"inline-block",'
              'padding:"8px 12px",textDecoration:"underline",fontWeight:700},'
              'children:"' + LABEL + '"})')
    js = once(sources[CHUNK], note,
              '(0,a.jsxs)("p",{className:"note",children:[e.note,"ko"===t?' + anchor + ':null]})')
    new_chunk = CHUNK.replace('816e39e2d8133f41', sha256(js.encode()).hexdigest()[:16])
    files = {new_chunk: js}
    for name in ('index.html', 'index.txt', '__next.__PAGE__.txt'):
        if CHUNK[6:] not in sources[name]:
            raise ValueError(name)
        files[name] = sources[name].replace(CHUNK[6:], new_chunk[6:])
    tail = '최종 가격과 옵션은 네이버 스마트스토어에서 확인해 주세요.'
    files['index.html'] = once(files['index.html'], tail + '</p>',
                               f'{tail}<a href="{LINK}" style="{STYLE}">{LABEL}</a></p>')
    sitemap = once(sources['sitemap.xml'], '<loc>https://cakesalon.kr/</loc>\n    <lastmod>2026-12-13',
                   '<loc>https://cakesalon.kr/</loc>\n    <lastmod>2026-12-21')
    files['sitemap.xml'] = once(sitemap, '</urlset>',
        f'  <url><loc>https://cakesalon.kr{LINK}</loc><lastmod>2026-12-21</lastmod></url>\n</urlset>')
    files['printing-guide/index.html'] = Path(__file__).with_name('index.html').read_text()
    output.mkdir()
    for name, text in files.items():
        path = output / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
    print(json.dumps({name: sha256(text.encode()).hexdigest() for name, text in files.items()}, indent=2))


if __name__ == '__main__':
    build(*map(Path, sys.argv[1:]))
