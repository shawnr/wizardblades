"""Staging icons: the live emblem in an amber frame, with a STAGING band, so the staging
copy's home-screen app can't be mistaken for the real one.

    python3 tools/art/staging_icons.py

Reads icons/*.png and writes icons/staging/. The staging site serves them in place of
the live ones through _redirects (only Cloudflare Pages reads that file).
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'icons')
OUT = os.path.join(SRC, 'staging')
FONT = os.path.join(os.path.dirname(__file__), 'fonts', 'Jersey10-Regular.ttf')
AMBER = (255, 170, 40)


def frame(im, safe):
    """The emblem as it is, inside an amber border; `safe` keeps it inside a maskable crop."""
    im = im.convert('RGBA')
    w, h = im.size
    t = max(2, round(w * 0.05))
    o = round(w * safe)
    ImageDraw.Draw(im).rectangle([o, o, w - 1 - o, h - 1 - o], outline=AMBER + (255,), width=t)
    return im


def band(im, safe):
    """A dark band with STAGING across the lower part; `safe` keeps it inside a maskable crop."""
    w, h = im.size
    d = ImageDraw.Draw(im)
    bh = round(h * 0.2)
    y1 = h - round(h * safe) - bh
    d.rectangle([0, y1, w, y1 + bh], fill=AMBER + (255,))
    size = round(bh * 0.95)
    f = ImageFont.truetype(FONT, size)
    text = 'STAGING'
    while d.textlength(text, font=f) > w * (0.84 - 2 * safe) and size > 6:
        size -= 1
        f = ImageFont.truetype(FONT, size)
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    d.text(((w - (r - l)) / 2 - l, y1 + (bh - (b - t)) / 2 - t), text, font=f, fill=(28, 14, 4, 255))
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    for name in ['icon-180.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'favicon-32.png']:
        safe = 0.12 if name.startswith('maskable') else 0
        im = frame(Image.open(os.path.join(SRC, name)), safe)
        if name != 'favicon-32.png':  # too small for words; the frame is enough
            im = band(im, safe + 0.05)
        im.save(os.path.join(OUT, name))
        print('wrote', os.path.join('icons', 'staging', name))


if __name__ == '__main__':
    main()
