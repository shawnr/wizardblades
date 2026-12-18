"""Tiny SNES-style pixel engine: region-map sprites, ramps, outlines, windows, text."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .5
FONT = os.path.join(os.path.dirname(__file__), 'fonts') + '/'  # pixel fonts, only for in-art text

def rgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def ramp(*hexes):
    return [rgb(h) for h in hexes]

# material ramps, dark -> light (5 steps)
M = {
    'skin':  ramp('#5a2e22', '#9a5a3c', '#d08a5e', '#f0b888', '#ffe0bc'),
    'skin2': ramp('#2e1810', '#5a3020', '#86502e', '#a8703e', '#c8945c'),
    'skin3': ramp('#4a2a1c', '#7a4a30', '#b07a52', '#d8a070', '#f6cc9a'),
    'white': ramp('#5a5870', '#9894b0', '#cac6dc', '#ecebf4', '#ffffff'),
    'grey':  ramp('#2a2a3a', '#4a4a5e', '#6e6e86', '#9696ac', '#c0c0d0'),
    'hairb': ramp('#1e120c', '#3e2414', '#64381e', '#8a5430', '#b07442'),
    'hairr': ramp('#3a120c', '#6e2814', '#a8441e', '#d8682e', '#f49a50'),
    'hairk': ramp('#0c0a12', '#1c1826', '#2e2a3c', '#44405a', '#5e5a78'),
    'gold':  ramp('#5a3a10', '#9a6a1c', '#d8a030', '#f6d060', '#fff4b0'),
    'wood':  ramp('#2a160c', '#4e2c16', '#7a4a24', '#a46c38', '#c8925a'),
    'leath': ramp('#24140c', '#462a16', '#6e4426', '#946038', '#b8824e'),
    'paper': ramp('#6a5a3a', '#a89464', '#d8c898', '#f2e6c0', '#fff8e4'),
    'metal': ramp('#22283a', '#46506a', '#7a86a2', '#b0bcd4', '#eaf0ff'),
    'stone': ramp('#1e1c2a', '#36324a', '#544e6a', '#7a728e', '#a49cb4'),
    'goblin': ramp('#1a2e12', '#2e5420', '#4a8030', '#72aa44', '#a6d46a'),
    'soot':  ramp('#08060c', '#120e1a', '#1e1828', '#2c2438', '#3e344e'),
    'red':   ramp('#3a0c14', '#6e1620', '#a8242a', '#d8443a', '#f4785a'),
    'green': ramp('#0e2a1a', '#1a4a2a', '#2a7438', '#46a04a', '#80cc6a'),
    'blue':  ramp('#0e1440', '#1a2a74', '#2a48a8', '#4874d8', '#80aaf4'),
    'purple': ramp('#1e0c34', '#3a1a5e', '#5e2e8e', '#8a4cbc', '#b882e4'),
    'teal':  ramp('#0a2a32', '#124a54', '#1e7480', '#34a4a8', '#6ad4cc'),
    'orange': ramp('#3a1a08', '#74340e', '#b05a18', '#e08a2a', '#ffbe5a'),
    'plum':  ramp('#2a0e22', '#4e1a3a', '#7a2e58', '#a84a7a', '#d47aa4'),
    'navy':  ramp('#0a0c20', '#161c3a', '#262e5a', '#3a4680', '#5464a6'),
    'brown': ramp('#20140c', '#3a2414', '#5a3a1e', '#7e5430', '#a2744a'),
    'cream': ramp('#5a4a2e', '#8e7a50', '#c0aa78', '#e2d0a2', '#fff2d0'),
    'moss':  ramp('#142010', '#24381a', '#3a5428', '#587434', '#7e9a48'),
}
SCHOOL = {'fire': 'red', 'nature': 'green', 'seeing': 'blue', 'trickery': 'purple', 'weather': 'teal'}
FLAT = {'K': (16, 10, 20), 'E': (255, 244, 170), 'e': (150, 255, 230), 'X': (255, 255, 255),
        'o': (20, 12, 24)}


class Pen:
    """Draw letters into a label grid. Letters map to materials at shade time."""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new('L', (w, h), 0); self.d = ImageDraw.Draw(self.im)
        self.codes = ['.']
    def c(self, ch):
        if ch not in self.codes:
            self.codes.append(ch)
        return self.codes.index(ch)
    def poly(self, pts, ch): self.d.polygon(pts, fill=self.c(ch))
    def rect(self, box, ch): self.d.rectangle(box, fill=self.c(ch))
    def line(self, pts, ch, w=1): self.d.line(pts, fill=self.c(ch), width=w)
    def ell(self, box, ch): self.d.ellipse(box, fill=self.c(ch))
    def pt(self, pts, ch): self.d.point(pts, fill=self.c(ch))


def shade(pen, mats, light=(-1, -1), outline=True, rim=None):
    """mats: letter -> material name or ramp. Volume by row runs + col runs,
    light from upper-left, selective dark outline."""
    a = np.array(pen.im)
    h, w = a.shape
    out = np.zeros((h + 2, w + 2, 4), dtype=np.uint8)
    # per-pixel relative position within its horizontal and vertical run
    tx = np.zeros((h, w)); ty = np.zeros((h, w))
    for y in range(h):
        x = 0
        while x < w:
            ch = a[y, x]; x0 = x
            while x < w and a[y, x] == ch: x += 1
            if ch: tx[y, x0:x] = (np.arange(x - x0) + .5) / (x - x0)
    for x in range(w):
        y = 0
        while y < h:
            ch = a[y, x]; y0 = y
            while y < h and a[y, x] == ch: y += 1
            if ch: ty[y0:y, x] = (np.arange(y - y0) + .5) / (y - y0)
    for y in range(h):
        for x in range(w):
            ch = a[y, x]
            if not ch: continue
            letter = pen.codes[ch]
            if letter in FLAT:
                col = FLAT[letter]
            else:
                m = mats.get(letter, 'grey')
                r = M[m] if isinstance(m, str) else m
                # light from upper-left: bright on left of run, top of run
                L = .78 - .5*tx[y, x] - .22*ty[y, x]
                if y == 0 or a[y-1, x] != ch: L += .16
                if y == h-1 or a[y+1, x] != ch: L -= .14
                if rim and x < w-1 and a[y, x+1] == 0: L = max(L, .62)
                idx = int(np.clip(np.floor(L*4 + .5 + B4[y % 4][x % 4]*.5), 0, 4))
                col = r[idx]
            out[y+1, x+1, :3] = col; out[y+1, x+1, 3] = 255
    if outline:
        al = out[..., 3] > 0
        ol = np.zeros_like(al)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ol |= np.roll(np.roll(al, dy, 0), dx, 1)
        out[ol & ~al] = [18, 10, 26, 255]
    return Image.fromarray(out)


def paste(base, spr, x, yfoot, flip=False):
    """paste sprite by its bottom-left foot position"""
    if flip:
        spr = spr.transpose(Image.FLIP_LEFT_RIGHT)
    base.alpha_composite(spr, (int(x), int(yfoot - spr.height)))


def shadow(base, cx, cy, rx, ry=None, k=.55):
    ry = ry or max(1, rx // 3)
    a = np.array(base)
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            if 0 <= x < a.shape[1] and 0 <= y < a.shape[0] and ((x-cx)/rx)**2 + ((y-cy)/ry)**2 <= 1:
                a[y, x, :3] = (a[y, x, :3] * k).astype(np.uint8)
    base.paste(Image.fromarray(a))


def glow(base, cx, cy, r, color, strength=.5, steps=6):
    """SNES colour-math style additive glow: banded + dithered."""
    a = np.array(base).astype(np.int32)
    H, W = a.shape[:2]
    y0, y1 = max(0, cy - r), min(H, cy + r + 1)
    x0, x1 = max(0, cx - r), min(W, cx + r + 1)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    d = np.hypot(xx - cx, yy - cy) / r
    t = np.clip(1 - d, 0, 1) ** 1.6
    q = np.floor(t*steps + .5 + B4[yy % 4, xx % 4]*.7) / steps
    q = np.clip(q, 0, 1) * strength
    for i in range(3):
        a[y0:y1, x0:x1, i] += (q * color[i]).astype(np.int32)
    base.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))


def tint(base, box, color, k):
    a = np.array(base).astype(np.float32)
    x0, y0, x1, y1 = box
    a[y0:y1, x0:x1, :3] = a[y0:y1, x0:x1, :3]*(1-k) + np.array(color)*k
    base.paste(Image.fromarray(a.astype(np.uint8)))


# ---------------------------------------------------------------- UI
WIN_TOP, WIN_BOT = (56, 72, 176), (14, 18, 80)

def window(img, box, top=WIN_TOP, bot=WIN_BOT, alpha=1.0):
    """Classic RPG window: banded blue gradient, white bevel border, rounded corners."""
    x0, y0, x1, y1 = (int(round(v)) for v in box)
    a = np.array(img).astype(np.int32)
    hgt = y1 - y0
    for y in range(y0, y1):
        t = (y - y0) / max(1, hgt - 1)
        for x in range(x0, x1):
            tt = np.clip(t + B4[y % 4][x % 4]*.12, 0, 1)
            tt = np.floor(tt*8)/8
            c = [top[i]*(1-tt) + bot[i]*tt for i in range(3)]
            a[y, x, :3] = (a[y, x, :3]*(1-alpha) + np.array(c)*alpha).astype(np.int32)
    img.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
    d = ImageDraw.Draw(img)
    # border: dark, white, grey
    d.rounded_rectangle([x0-1, y0-1, x1, y1], 3, outline=(10, 8, 30))
    d.rounded_rectangle([x0, y0, x1-1, y1-1], 3, outline=(236, 236, 248))
    d.rounded_rectangle([x0+1, y0+1, x1-2, y1-2], 2, outline=(150, 150, 184))
    # clear corners outside the rounded border
    for (cx, cy, sx, sy) in ((x0, y0, 1, 1), (x1-1, y0, -1, 1), (x0, y1-1, 1, -1), (x1-1, y1-1, -1, -1)):
        pass


_fonts = {}
def font(name='big'):
    if name not in _fonts:
        if name == 'big':
            _fonts[name] = ImageFont.truetype(FONT + 'Jersey10-Regular.ttf', 16)
        elif name == 'huge':
            _fonts[name] = ImageFont.truetype(FONT + 'Jersey10-Regular.ttf', 32)
        elif name == 'mid':
            _fonts[name] = ImageFont.truetype(FONT + 'Jersey10-Regular.ttf', 24)
        else:
            _fonts[name] = ImageFont.truetype(FONT + 'Silkscreen-Regular.ttf', 8)
    return _fonts[name]


def text(img, xy, s, fill=(255, 255, 255), f='big', shadow=True, anchor='la'):
    d = ImageDraw.Draw(img); d.fontmode = '1'
    F = font(f)
    x, y = xy
    if shadow:
        d.text((x+1, y+1), s, font=F, fill=(10, 8, 30), anchor=anchor)
    d.text((x, y), s, font=F, fill=fill, anchor=anchor)
    return int(round(d.textlength(s, font=F)))


def tlen(s, f='big'):
    d = ImageDraw.Draw(Image.new("L", (1, 1))); return int(round(d.textlength(s, font=font(f))))


def hand(img, x, y):
    """the white glove cursor"""
    p = Pen(12, 9)
    p.rect([0, 2, 6, 5], 'W'); p.rect([6, 1, 10, 7], 'W'); p.rect([4, 6, 9, 8], 'W')
    p.line([(7, 3), (10, 3)], 'g'); p.line([(7, 5), (10, 5)], 'g')
    img.alpha_composite(shade(p, {'W': 'white', 'g': 'grey'}), (x, y))


def vnoise(w, h, scale, seed, octaves=4):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octaves):
        s = scale / (2**o)
        gw, gh = int(w/s)+3, int(h/s)+3
        g = rng.random((gh, gw))
        ys, xs = np.mgrid[0:h, 0:w] / s
        x0, y0 = xs.astype(int), ys.astype(int)
        fx, fy = xs - x0, ys - y0
        fx = fx*fx*(3-2*fx); fy = fy*fy*(3-2*fy)
        a = g[y0, x0]; b = g[y0, x0+1]; c = g[y0+1, x0]; d = g[y0+1, x0+1]
        out += amp*((a*(1-fx)+b*fx)*(1-fy) + (c*(1-fx)+d*fx)*fy)
        tot += amp; amp *= .5
    return out/tot

