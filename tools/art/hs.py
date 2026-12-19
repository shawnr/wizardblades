"""Second-pass pixel helpers: hue-shifted ramps, selective (coloured) outlines, soft light."""
import colorsys, numpy as np
from PIL import Image, ImageDraw
B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .5

def hx(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def hsramp(base, n=6, dark=.7, light=.36, shift=.07, sat_dark=.1):
    """base colour -> n steps. Shadows mix toward a deep violet (cool), lights toward warm cream:
    the hue slides as it darkens, the way painted pixel art does it."""
    c = np.array(hx(base), float)
    cool = np.array((40, 22, 70), float); warm = np.array((255, 246, 214), float)
    out = []
    for i in range(n):
        t = i/(n-1)*2 - 1
        if t < 0:
            k = -t*dark*1.15
            shadow = c*(1-k) + (c*.35 + cool*.65)*k
            col = shadow
        else:
            col = c*(1 - t*light) + warm*t*light
        out.append(tuple(int(v) for v in np.clip(col, 0, 255)))
    return out

class Canvas:
    """Region map: each pixel holds a material letter; shading per region with a light normal guess."""
    def __init__(self, w, h):
        self.w, self.h = w, h; self.lab = Image.new('L', (w, h), 0); self.d = ImageDraw.Draw(self.lab)
        self.codes = ['.']; self.hi = Image.new('L', (w, h), 128); self.dh = ImageDraw.Draw(self.hi)
    def c(self, ch):
        if ch not in self.codes: self.codes.append(ch)
        return self.codes.index(ch)
    def poly(self, pts, ch): self.d.polygon(pts, fill=self.c(ch))
    def rect(self, b, ch): self.d.rectangle(b, fill=self.c(ch))
    def line(self, pts, ch, w=1): self.d.line(pts, fill=self.c(ch), width=w)
    def ell(self, b, ch): self.d.ellipse(b, fill=self.c(ch))
    def pt(self, pts, ch): self.d.point(pts, fill=self.c(ch))
    # light hints: >128 brighter, <128 darker, painted on top of the automatic volume
    def lit(self, pts, v): self.dh.polygon(pts, fill=v) if len(pts) > 2 else self.dh.point(pts, fill=v)
    def litline(self, pts, v, w=1): self.dh.line(pts, fill=v, width=w)

def render(cv, mats, ink=(22, 12, 30), outline=True, inner=True, flat=()):
    a = np.array(cv.lab); hi = np.array(cv.hi).astype(float)/128 - 1
    h, w = a.shape
    tx = np.zeros((h, w)); ty = np.zeros((h, w))
    for y in range(h):
        x = 0
        while x < w:
            ch = a[y, x]; x0 = x
            while x < w and a[y, x] == ch: x += 1
            if ch: tx[y, x0:x] = (np.arange(x - x0) + .5)/(x - x0)
    for x in range(w):
        y = 0
        while y < h:
            ch = a[y, x]; y0 = y
            while y < h and a[y, x] == ch: y += 1
            if ch: ty[y0:y, x] = (np.arange(y - y0) + .5)/(y - y0)
    out = np.zeros((h+2, w+2, 4), np.uint8)
    ramps = {}
    for y in range(h):
        for x in range(w):
            ch = a[y, x]
            if not ch: continue
            L_ = cv.codes[ch]
            if L_ in flat: col = flat[L_]
            else:
                r = mats[L_]; n = len(r)
                # rounded volume: light from upper left, a soft core, a bounce light on the right edge
                v = .7 - .6*tx[y, x] - .2*ty[y, x] + .55*hi[y, x]
                if (x == w-1 or a[y, x+1] == 0) and tx[y, x] > .7: v += .14    # bounce light
                if y == 0 or a[y-1, x] != ch: v += .12
                if y == h-1 or a[y+1, x] != ch: v -= .1
                i = int(np.clip(np.floor(v*(n-1) + .5 + B4[y % 4][x % 4]*.28), 0, n-1))
                col = r[i]
            out[y+1, x+1, :3] = col; out[y+1, x+1, 3] = 255
            # inner seam where two materials meet (only on the lower/right side, so shapes stay light)
            if inner and L_ not in flat:
                for dx, dy in ((1, 0), (0, 1)):
                    yy, xx = y+dy, x+dx
                    if yy < h and xx < w and a[yy, xx] and a[yy, xx] != ch and cv.codes[a[yy, xx]] not in flat:
                        r = mats[L_]; out[y+1, x+1, :3] = r[max(0, 0)] if v < .5 else r[1]
    if outline:
        al = out[..., 3] > 0
        o = np.zeros((h+2, w+2, 3), float); cnt = np.zeros((h+2, w+2))
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(out, dy, 0), dx, 1)
            m = (sh[..., 3] > 0) & ~al
            o[m] += sh[m][:, :3]; cnt[m] += 1
        m = cnt > 0
        # coloured outline: the neighbour's colour pulled most of the way to ink
        oc = o[m]/cnt[m][:, None]*.1 + np.array(ink)*.9
        out[m, :3] = oc.astype(np.uint8); out[m, 3] = 255
        # light side of the silhouette (top-left) gets a softer line
    return Image.fromarray(out)
