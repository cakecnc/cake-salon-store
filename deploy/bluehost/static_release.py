"""Overlay the approved public design on a patched Next static export.
Usage: python3 static_release.py EXPORT PREVIOUS RELEASE ORIGINAL_EXPORT
Run outside the served tree. This writes only public assets into a new directory.
Verify the printed hashes against static-release-20261218.json before publishing.
"""
from pathlib import Path
import hashlib, json, re, html, sys
from xml.etree import ElementTree as ET
if not __debug__:
    raise RuntimeError('Assertions required')
root, current, out = map(Path, sys.argv[1:4])
if out.exists():
    raise FileExistsError(out)

def sha(d):
    return hashlib.sha256(d).hexdigest()

def view(s):
    return re.sub('\\s+', ' ', html.unescape(re.sub('<[^>]*>', ' ', re.sub('<(script|style).*?</\\1>', '', s, flags=re.S)))).strip()

def core(s):
    return s[s.index('o=t.t(r,2);'):s.index('N("contact"),(0,a.jsx)(_,{t:y}))}}')]
prior = (current / 'index.html').read_text()
assert sha(prior.encode()) == 'ea5dd948195eeac651b949ffe307769e3803ff93548cf412f3313ff6760a90af'
row = re.search('<div class="ccLinks">.*?</div>', prior).group()
links = ''.join(re.findall('<link[^>]*(?:cc-links-|_cc_additive_)[^>]*>', prior))
tail = prior[prior.index('<script defer src="/' + 'salon-20261212/tilt-'):]
files = {}
remap = {}
for f in sorted((root / '_next/static').rglob('*')):
    if not f.is_file():
        continue
    n = f.relative_to(root).as_posix()
    if '/activate/' in n or f.suffix not in ('.js', '.css', '.woff2'):
        continue
    assert not f.is_symlink()
    data = f.read_bytes()
    if f.suffix == '.js':
        s = data.decode()
        if n.startswith('_next/static/chunks/app/page-'):
            orig = next((Path(sys.argv[4]) / '_next/static/chunks/app').glob('page-*.js')).read_text()
            live = (current / '_next/static/chunks/app/page-31fb2ba6c1d7b0a5.js').read_text()
            assert core(orig) == core(s) and 'CsSheetShowcase' in live
            s = s.replace(core(orig), core(live))
        if s.encode() != data:
            data = s.encode()
            dst = n[:-19] + sha(data)[:16] + '.js'
            remap[n[6:]] = dst[6:]
            n = dst
    files[n] = data
assert len(remap) == 1, remap
for f in root.rglob('*'):
    if f.suffix not in ['.html', '.txt'] or not f.is_file():
        continue
    n = f.relative_to(root).as_posix()
    if n.startswith(('_next/', 'activate/')) or n == 'robots.txt' or (('/' in n or n == '404.html')):
        continue
    assert not f.is_symlink()
    s = f.read_text()
    for k, v in remap.items():
        s = s.replace(k, v)
    if n.endswith('.html') and n not in ['404.html', '404/index.html', '_not-found/index.html']:
        orig = (current / n).read_text()
        anchor = '<p class="footer-editorial-note"'
        assert s.count(anchor) == 1, n
        s = s.replace(anchor, row + anchor).replace('</head>', (links if n == 'index.html' else re.search('<link[^>]*cc-links-[^>]*>', prior).group()) + '</head>')
        if n == 'index.html':
            s = s.replace('</body></html>', tail)
        marker = '<section id="inspiration" class="gallery block">'
        s = s.replace(marker, '<section id="sheet-show"></section>' + marker)
        for tag, left, right in [('h3', '사진·로고 맞춤 출력', '포토쿠키·케이크 사진·로고 맞춤 인쇄'), ('p', '사진과 로고를 식용 아이싱시트에 인쇄해 드려요.', '쿠키나 케이크에 올릴 사진')]:
            a = re.search('<' + tag + '>' + re.escape(left) + '[^<]*</' + tag + '>', s).group()
            b = re.search('<' + tag + '>' + re.escape(right) + '[^<]*</' + tag + '>', orig).group()
            s = s.replace(a, b)
        if view(s) != view(orig):
            import difflib
            print(n, [x[:55] for x in difflib.ndiff(view(orig).split(), view(s).split()) if x[:1] in '+-'][:15])
            raise ValueError(n)
        assert sorted(re.findall('<a [^>]*?href="([^"]+)"', orig)) == sorted(re.findall('<a [^>]*?href="([^"]+)"', s)), n
    files[n] = s.encode()
for k in remap:
    assert not any((k.encode() in b for b in files.values()))
for n, b in files.items():
    if n.endswith('.html'):
        for asset in re.findall('/(\\_next/static/[\\w./-]+\\.(?:css|js))', b.decode()):
            assert asset in files, asset
out.mkdir(parents=True)
for name, data in files.items():
    dest = out / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
print(json.dumps({name: sha(data) for name, data in files.items()}, sort_keys=True, indent=2))
