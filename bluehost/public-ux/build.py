"""Stage homepage CSS, the print guide, sitemap and the public Studio head.

Usage: python3 build.py PUBLIC_EXPORT PRIVATE_SIGN_PHP STAGE
The PHP template must remain private. Publish only STAGE/public to the web root
and replace the original sign.php separately, preserving its permissions.
"""
from hashlib import sha256
from pathlib import Path
import sys

SOURCE = Path(__file__).resolve().parent
PREVIOUS_LINK = '<link rel="stylesheet" href="/cc-links-0de385ae4e14ccfb.css"/>'
SIGN_TITLE = "<title><?=$admin?'관리자 로그인':'무료 디자인 스튜디오'?> | 케익살롱</title>"


def verified(path, expected):
    data = path.read_bytes()
    if sha256(data).hexdigest() != expected:
        raise ValueError(f"Unexpected input version: {path.name}")
    return data.decode("utf-8")


def insert_after(text, marker, new):
    if text.count(marker) != 1:
        raise ValueError("Expected a single insertion point")
    return text.replace(marker, marker + new)


def build(export, sign_file, stage):
    home = verified(export / "index.html",
                    "d05ed7cc5531e692cd01cc410ce503eda3b3a405a5574d7ef3d1309a52488471")
    verified(export / "printing-guide/index.html",
             "273d8849c6ffa18ac56ed67f9f8ac66fc91757f14f611743830750e4b6db67ac")
    sitemap = verified(export / "sitemap.xml",
                       "0cdc5c54165986d2d6016cb0535040636eab2eba84713ec12c575408d9b73a54")
    # The signed-out designer sends X-Robots-Tag: noindex. Its guide is public.
    sitemap = sitemap.replace("  <url><loc>https://cakesalon.kr/designer</loc></url>\n", "")
    sitemap = sitemap.replace("printing-guide/</loc><lastmod>2026-12-21",
                              "printing-guide/</loc><lastmod>2026-12-28")
    sign = verified(sign_file,
                    "db94dc700c136f00e761a1d7b2288af969ddf955a75134af9c759c81beb224b5")
    css = (SOURCE / "home.css").read_bytes()
    asset = f"salon-touch-{sha256(css).hexdigest()[:16]}.css"
    home = insert_after(home, PREVIOUS_LINK, f'<link rel="stylesheet" href="/{asset}"/>')
    head = (SOURCE / "designer-head.html").read_text()
    sign = insert_after(sign, SIGN_TITLE, "\n<?php if (!$admin): ?>\n" + head + "<?php endif; ?>")
    guide = (SOURCE.parent / "printing-guide/index.html").read_bytes()

    stage.mkdir(mode=0o700)
    public = stage / "public"
    (public / "printing-guide").mkdir(parents=True)
    (public / "index.html").write_text(home, encoding="utf-8")
    (public / asset).write_bytes(css)
    (public / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    (public / "printing-guide/index.html").write_bytes(guide)
    private = stage / "private"
    private.mkdir(mode=0o700)
    (private / "sign.php").write_text(sign, encoding="utf-8")
    (private / "sign.php").chmod(0o600)


if __name__ == "__main__":
    build(*map(Path, sys.argv[1:]))
