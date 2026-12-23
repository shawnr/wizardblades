"""Draw the Wizard Blades emblem: a wizard hat over crossed blades.

Writes icons/ (favicon, home-screen icons, share.png, codex.png) and /favicon.ico: the home-screen icons and the social share image.
Run from the repo root:  python3 tools/art/emblem.py
Shawn picked the variant in CHOSEN. Others, for comparing: swords (two crossed swords), staff (a sword crossed with a staff),
three (three fanned blades, like the back of the membership card).
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from PIL import Image
from px import Pen, shade, glow, text, B4, rgb

CHOSEN = 'staff'
G = 64  # emblem grid; icons are whole-number blow-ups of it


def _along(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def sword(p, hilt, tip, blade='M', edge='W'):
    """A sword from its pommel end (hilt) to its point (tip)."""
    dx, dy = tip[0] - hilt[0], tip[1] - hilt[1]
    n = math.hypot(dx, dy); ux, uy = dx / n, dy / n; px_, py_ = -uy, ux
    g = _along(hilt, tip, .15)         # crossguard
    b0 = _along(hilt, tip, .18)
    near = _along(hilt, tip, .9)
    w = 1.7
    p.poly([(b0[0] + px_ * w, b0[1] + py_ * w), (near[0] + px_ * w, near[1] + py_ * w), tip,
            (near[0] - px_ * w, near[1] - py_ * w), (b0[0] - px_ * w, b0[1] - py_ * w)], blade)
    p.line([b0, _along(hilt, tip, .93)], edge)                       # fuller / shine
    p.line([_along(hilt, tip, .03), g], 'L', 3)                      # grip
    p.line([(g[0] + px_ * 5, g[1] + py_ * 5), (g[0] - px_ * 5, g[1] - py_ * 5)], 'Y', 2)
    p.ell([hilt[0] - 2.5, hilt[1] - 2.5, hilt[0] + 2.5, hilt[1] + 2.5], 'Y')  # pommel


def staff(p, foot, top):
    p.line([foot, top], 'D', 3)
    for t in (.3, .55):
        c = _along(foot, top, t); p.ell([c[0] - 2, c[1] - 2, c[0] + 2, c[1] + 2], 'D')
    p.ell([top[0] - 5, top[1] - 5, top[0] + 5, top[1] + 5], 'O')


def hat(p, flip=False):
    # cone with a bent, flopped tip, then the brim and a gold band
    pts = [(21, 42), (26, 30), (29, 20), (32, 13), (36, 8), (42, 7), (46, 9), (41, 11), (38, 15),
           (37, 23), (39, 33), (43, 42)]
    if flip:
        pts = [(64 - x, y) for x, y in pts]
    p.poly(pts, 'H')
    p.ell([14, 37, 50, 47], 'R')
    p.poly([(22, 38), (42, 38), (41, 42), (23, 42)], 'Y')
    p.pt([(31, 40), (32, 40)], 'E')


def emblem(kind):
    back = Pen(G, G)
    if kind == 'swords':
        sword(back, (56, 60), (5, 4))
        sword(back, (8, 60), (59, 4))
    elif kind == 'staff':
        sword(back, (8, 60), (59, 4))
        staff(back, (56, 62), (9, 9))
    else:  # three blades fanned, like the back of the card
        sword(back, (32, 62), (32, 1))
        sword(back, (56, 60), (5, 4))
        sword(back, (8, 60), (59, 4))
    mats = {'M': 'metal', 'W': 'white', 'L': 'leath', 'Y': 'gold', 'D': 'wood', 'O': 'teal'}
    img = Image.new('RGBA', (G + 2, G + 2), (0, 0, 0, 0))
    img.alpha_composite(shade(back, mats))
    front = Pen(G, G); hat(front, flip=(kind == 'staff'))
    img.alpha_composite(shade(front, {'H': 'purple', 'R': 'purple', 'Y': 'gold'}))
    img = img.crop((1, 1, G + 1, G + 1))
    sx = 17 if kind == 'staff' else 45  # star at the hat tip
    if kind == 'staff':
        glow_on(img, 9, 9, 9, (110, 255, 230), .8)
    glow_on(img, sx, 8, 6, (255, 230, 150), .7)
    a = np.array(img); a[7:9, sx:sx + 2] = (255, 250, 220, 255)
    a[6, sx] = a[9, sx + 1] = (255, 230, 150, 255)
    return Image.fromarray(a)


def glow_on(img, x, y, r, col, k):
    """Add a glow without spilling onto transparent pixels' alpha."""
    base = Image.new('RGBA', img.size, (0, 0, 0, 255)); glow(base, x, y, r, col, k)
    g = np.array(base).astype(np.int32)[..., :3]
    a = np.array(img).astype(np.int32)
    lit = g.max(axis=2) > 0
    a[..., :3] = np.clip(a[..., :3] + g, 0, 255)
    a[..., 3] = np.where(lit & (a[..., 3] == 0), np.minimum(255, g.max(axis=2) * 2), a[..., 3])
    img.paste(Image.fromarray(a.astype(np.uint8)))


def sky(w, h, seed=3, clear=None):
    """Night sky in dithered bands, with a few stars (none inside the box `clear`, where text goes)."""
    top, bot = rgb('#241650'), rgb('#0b0920')
    a = np.zeros((h, w, 4), np.uint8); a[..., 3] = 255
    yy, xx = np.mgrid[0:h, 0:w]
    t = np.clip(yy / max(1, h - 1) + B4[yy % 4, xx % 4] * .14, 0, 1)
    t = np.floor(t * 7) / 7
    for i in range(3):
        a[..., i] = (top[i] * (1 - t) + bot[i] * t).astype(np.uint8)
    rng = np.random.default_rng(seed)
    for _ in range(w * h // 90):
        x, y = rng.integers(0, w), rng.integers(0, h)
        if clear and clear[0] <= x < clear[2] and clear[1] <= y < clear[3]: continue
        a[y, x, :3] = (200, 200, 235) if rng.random() < .7 else (255, 240, 190)
    return Image.fromarray(a)


def icon(kind, n, grid, inset, mask=False):
    """Square icon: sky + emblem, drawn at `grid` pixels and blown up to n."""
    bg = sky(grid, grid)
    glow(bg, grid // 2, int(grid * .58), int(grid * .45), (255, 170, 90), .28)
    e = emblem(kind)
    size = grid - 2 * inset
    if size != G:  # small icons read better smoothed than with dropped pixels
        e = e.resize((size, size), Image.NEAREST if size > G else Image.LANCZOS)
    bg.alpha_composite(e, (inset, inset))
    return bg.resize((n, n), Image.NEAREST)


def share(kind):
    """1200x630 share card, drawn at 300x158 (4x)."""
    W, H = 300, 158
    bg = sky(W, H, seed=9)
    glow(bg, 78, 92, 70, (255, 170, 90), .3)
    # rolling hills along the bottom
    a = np.array(bg)
    for x in range(W):
        hy = int(132 + 6 * math.sin(x / 23) + 4 * math.sin(x / 9 + 1))
        a[hy:, x, :3] = (22, 18, 44)
        a[min(H - 1, hy + 8):, x, :3] = (14, 12, 32)
    bg = Image.fromarray(a)
    e = emblem(kind).resize((128, 128), Image.NEAREST)
    bg.alpha_composite(e, (14, 12))
    text(bg, (152, 46), 'THE', fill=(246, 208, 96), f='mid')
    text(bg, (152, 66), 'WIZARD', fill=(255, 244, 220), f='huge')
    text(bg, (152, 94), 'BLADES', fill=(255, 244, 220), f='huge')
    text(bg, (153, 128), 'Friends are magic', fill=(184, 130, 228), f='big')
    return bg.resize((1200, 632), Image.NEAREST).crop((0, 1, 1200, 631))


def codex(kind):
    """1200x630 title plate for the Codex (its page banner and link preview), drawn at 300x158 like share()."""
    W, H = 300, 158
    bg = sky(W, H, seed=5, clear=(148, 96, 300, 124))   # no stars among the small letters
    glow(bg, 78, 92, 70, (255, 170, 90), .3)
    a = np.array(bg)
    for x in range(W):   # the same hills, a little further along
        hy = int(132 + 6 * math.sin(x / 23 + 2) + 4 * math.sin(x / 9 + 3))
        a[hy:, x, :3] = (22, 18, 44)
        a[min(H - 1, hy + 8):, x, :3] = (14, 12, 32)
    bg = Image.fromarray(a)
    e = emblem(kind).resize((128, 128), Image.NEAREST)
    bg.alpha_composite(e, (14, 12))
    x = 153   # 16 and 32 are the font's clean sizes; at 16 the I sinks into the W, so a pixel between letters
    for ch in 'THE WIZARD BLADES':
        x += text(bg, (x, 44), ch, fill=(246, 208, 96), f='big') + 1
    text(bg, (152, 58), 'CODEX', fill=(255, 244, 220), f='huge')
    # the subtitle in Silkscreen, which stays crisp at 8 px where Jersey's small e, a and s blur together
    text(bg, (153, 100), 'THE BOOK THAT COMES', fill=(196, 150, 236), f='small')
    text(bg, (153, 112), 'WITH THE TOWER', fill=(196, 150, 236), f='small')
    return bg.resize((1200, 632), Image.NEAREST).crop((0, 1, 1200, 631))


if __name__ == '__main__':
    kind = sys.argv[1] if len(sys.argv) > 1 else CHOSEN
    root = os.path.join(os.path.dirname(__file__), '..', '..')
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'icons')
    os.makedirs(out, exist_ok=True)
    icon(kind, 512, 64, 0).save(os.path.join(out, 'icon-512.png'))
    icon(kind, 192, 64, 0).save(os.path.join(out, 'icon-192.png'))
    icon(kind, 180, 60, 0).save(os.path.join(out, 'icon-180.png'))
    icon(kind, 512, 64, 9, mask=True).save(os.path.join(out, 'maskable-512.png'))
    # the browser tab: at this size only the hat reads, so it is lettered by hand (tools/art/icons.py)
    from icons import letters
    small = Image.new('RGBA', (16, 16), (18, 12, 44, 255)); small.alpha_composite(letters('favhat'))
    fav = small.resize((32, 32), Image.NEAREST); fav.save(os.path.join(out, 'favicon-32.png'))
    if len(sys.argv) <= 2:  # browsers ask for /favicon.ico on their own
        fav.save(os.path.join(root, 'favicon.ico'), sizes=[(16, 16), (32, 32)], append_images=[small])
    share(kind).save(os.path.join(out, 'share.png'))
    codex(kind).save(os.path.join(out, 'codex.png'))
    print('wrote icons for', kind, 'to', out)
