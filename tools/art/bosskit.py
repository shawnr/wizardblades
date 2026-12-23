"""The Big Bad art kit: Sculpt with faces, hands, signs and any material by name.

A shape's material is a name: one of px.M's ramps, one of RAMPS below, or a flat '#rrggbb'.
Everything stands on y = 130 and faces right (or out at you, looking right).
"""
import math
import numpy as np
from PIL import Image, ImageDraw
from sculpt import Sculpt
from px import M, FLAT, ramp, rgb, font

GROUND = 130
RAMPS = {
    'soup':    ramp('#6a1a08', '#a8340e', '#dc5a1c', '#f58436', '#ffbc70'),
    'sea':     ramp('#0a2450', '#16488a', '#2a78c0', '#54aee6', '#a4e4fa'),
    'foam':    ramp('#5a88b0', '#92bcd8', '#c4e0f0', '#e8f6fc', '#ffffff'),
    'custard': ramp('#8a5a10', '#c88c1c', '#f0bc34', '#fcdc68', '#fff6b4'),
    'cloud':   ramp('#4e5676', '#7c86a8', '#aab4d0', '#d2daec', '#f8faff'),
    'storm':   ramp('#1a1a34', '#2e3054', '#484c7a', '#686ea2', '#9298c8'),
    'wind':    ramp('#2e6a78', '#56a0a8', '#8cccca', '#c0ece2', '#f0fff8'),
    'curse':   ramp('#2a0e4e', '#4c1e86', '#7a38c0', '#a864ea', '#dca4ff'),
    'giggle':  ramp('#6a0e4a', '#a82272', '#e2489a', '#fa82be', '#ffc4e2'),
    'night':   ramp('#08060f', '#120e20', '#1e1832', '#2e2648', '#443a64'),
    'jelly':   ramp('#6a0820', '#b01238', '#e63a58', '#ff7486', '#ffc0c4'),
    'comet':   ramp('#14346e', '#2464b4', '#46a0ea', '#8cd4ff', '#dcf8ff'),
    'moon':    ramp('#6a6448', '#a49c70', '#d8d09c', '#f4eec4', '#fffdec'),
    'star':    ramp('#8a4e08', '#d08a14', '#f8c42e', '#ffe670', '#fffbd0'),
    'sun':     ramp('#a83808', '#e8700e', '#ffa820', '#ffd44a', '#fff4a4'),
    'ray':     ramp('#8a2408', '#d04a0c', '#f47c1c', '#ffa640', '#ffd07c'),
    'snow':    ramp('#5c76a4', '#94aed4', '#c6daf0', '#e8f2fc', '#ffffff'),
    'ice':     ramp('#1e5a80', '#3c90b4', '#74c4dc', '#b4ecf6', '#f2ffff'),
    'cheese':  ramp('#8a5208', '#cc8812', '#f4b828', '#ffdc58', '#fff4a8'),
    'crust':   ramp('#5a2a0c', '#965018', '#cc7e2e', '#ecac58', '#ffdc9c'),
    'crumb':   ramp('#8a6a3c', '#c8a468', '#ecd09c', '#fae8c4', '#fff8e6'),
    'grass':   ramp('#123a1c', '#22642a', '#3e943a', '#6ac24e', '#aae878'),
    'earth':   ramp('#2e1a10', '#52301c', '#7c4e2c', '#a87244', '#d09c68'),
    'beige':   ramp('#5e4e3c', '#90795c', '#bea684', '#dcc8a8', '#f4e6cc'),
    'tweed':   ramp('#2c261e', '#4e4434', '#74664c', '#9a8a68', '#beb08c'),
    'pinkish': ramp('#7a3048', '#b45a74', '#e48ea4', '#f8bcc8', '#ffe2e6'),
    'hippo':   ramp('#3a2e52', '#5e4e7e', '#8874aa', '#b09cce', '#dcccf0'),
    'cap':     ramp('#6a0c14', '#aa1c20', '#e03c30', '#f8705a', '#ffb098'),
    'alien':   ramp('#0e4a3a', '#1a7e5c', '#34b880', '#74e6a4', '#c4ffd2'),
    'steel':   ramp('#202838', '#445068', '#7484a0', '#aabcd4', '#eef4ff'),
    'cone':    ramp('#7a2404', '#c04808', '#f47214', '#ffa04a', '#ffcc90'),
    'wilt':    ramp('#2e2a0c', '#5a5216', '#8a8228', '#b6b048', '#dede84'),
    'velvet':  ramp('#3a0410', '#6e0a1e', '#ae1a30', '#de3e4c', '#fa8078'),
    'tan':     ramp('#6e3c20', '#a86a3c', '#d89a64', '#f2c48e', '#ffe6c0'),
    'fur':     ramp('#3a1e0e', '#643818', '#965c2c', '#c08648', '#e4b47c'),
    'wool':    ramp('#7a7490', '#aeaac4', '#d8d6e8', '#f0eff8', '#ffffff'),
    'void':    ramp('#0c0424', '#1c0a48', '#341478', '#5a2cb4', '#9464f0'),
    'glow':    ramp('#5a1ea0', '#9a3ce0', '#d470ff', '#f4b0ff', '#ffecff'),
}


class Boss(Sculpt):
    """A Sculpt that takes materials by name and knows how to make faces."""
    def __init__(self, w=150, h=132, f=0):
        self.n, self.f, self.swap, self.decal, self.full = 0, f, {}, False, {}
        super().__init__(w, h, 48, 72); self.owner = np.zeros((self.h, self.w), np.int32); self.soft = True

    def next(self, r=3):
        """A fresh unnamed part in front of everything so far. r = 1 paints on the surface of whatever
        is there (eyes, mouths, lettering) without denting it."""
        self.decal = False; self.n += 1; self.part(f'_{self.n}', r); self.decal = r <= 1
        return self

    def part(self, name, r=4):
        super().part(name, r); self.decal = False
        if self.g not in self.full: self.full[self.g] = Image.new('L', (self.w, self.h), 0)
        self.df = ImageDraw.Draw(self.full[self.g]); return self

    # every shape also goes on its part's own full mask, so a body stays round behind its arms
    def _both(self, fn, *a, ch):
        getattr(self.dm, fn)(*a, fill=self._c(ch))
        if not self.decal: getattr(self.dg, fn)(*a, fill=self.g); getattr(self.df, fn)(*a, fill=1)

    def line(self, pts, ch, w=1):
        self.dm.line(self._p(pts), fill=self._c(ch), width=w)
        if not self.decal: self.dg.line(self._p(pts), fill=self.g, width=w); self.df.line(self._p(pts), fill=1, width=w)

    # a mark belongs to the part it was made on: parts drawn over it later are not marked
    def mark(self, pts, shift=-1, w=1):
        im = Image.new('L', (self.w, self.h), 0); d = ImageDraw.Draw(im)
        if len(pts) == 1: d.point(self._p(pts), fill=1)
        else: d.line(self._p(pts), fill=1, width=w)
        m = np.array(im) > 0; self.det[m] = shift; self.owner[m] = self.g

    def go(self, alpha=255):
        self.det[np.array(self.grp) > self.owner] = 0
        mats = {}
        for c in self.codes[1:]:
            if c in FLAT: continue
            k = self.swap.get(c, c)
            mats[c] = [rgb(k)]*5 if isinstance(k, str) and k[0] == '#' else RAMPS.get(k) or M[k] if isinstance(k, str) else k
        return self.render(mats, alpha=alpha)

    # ---------------------------------------------------------------- faces
    def eye(self, x, y, r=7, look=(.4, .1), lid=0, mat=None, brow=None, bm='K', white='X', pupil=.5):
        """A round white eye. lid 0-1 comes down from the top in `mat`; brow: angry, sad, up, flat.
        x order matters for brows: the left eye (x < its partner) is made with side=-1 by eyes()."""
        self.next(1)
        self.ell([x - r - 1, y - r - 1, x + r + 1, y + r + 1], 'K')
        self.ell([x - r, y - r, x + r, y + r], white)
        pr = max(1.6, r*pupil); px, py = x + look[0]*(r - pr), y + look[1]*(r - pr)
        self.ell([px - pr, py - pr, px + pr, py + pr], 'K')
        g = max(.6, pr*.32)
        self.ell([px - pr*.45 - g, py - pr*.45 - g, px - pr*.45 + g, py - pr*.45 + g], 'X')
        if lid:
            yy = y - r - 1 + lid*(2*r + 2)
            for j in range(int(y - r - 1), int(yy) + 1):
                w = math.sqrt(max(0, (r + 1)**2 - (j - y)**2))
                self.d_line(x - w, x + w, j, mat)
            w = math.sqrt(max(0, (r + 1)**2 - (yy - y)**2)); self.d_line(x - w, x + w, int(yy) + 1, 'K')

    def d_line(self, x0, x1, y, ch): self.line([(round(x0), y), (round(x1), y)], ch)

    def eyes(self, x, y, gap=18, r=7, look=(.4, .1), lid=0, mat=None, brow=None, bm='K', bw=1.6, r2=None, **k):
        """A pair, `gap` apart, centred on x. Eyelids also blink in frame 1 when lid < 0."""
        for side in (-1, 1):
            rr = r2 if (r2 and side == 1) else r
            self.eye(x + side*gap/2, y, rr, look, lid, mat, **k)
            if brow:
                self.next(1); cx, by, t = x + side*gap/2, y - rr - 4, rr*.45
                a = {'angry': (-t*1.3, t*1.3), 'sad': (t*1.2, -t), 'up': (0, 0), 'flat': (t, t)}[brow]
                outer, inner = by + a[0], by + a[1]
                self.limb([(cx + side*rr, outer, bw), (cx, (outer + inner)/2 - (2 if brow == 'up' else 0), bw), (cx - side*rr, inner, bw)], bm)

    def shut(self, x, y, gap=18, r=6, up=False, w=1.3):
        """Closed eyes: sleeping curves, or happy ones (up)."""
        self.next(1)
        for s in (-1, 1):
            cx = x + s*gap/2; k = -1 if up else 1
            self.limb([(cx + r*math.cos(a), y + k*r*.6*math.sin(a), w) for a in np.linspace(0, math.pi, 7)], 'K')

    def smile(self, x, y, w=18, d=5, wt=1.2, ch='K'):
        """A curve: d > 0 smiles, d < 0 frowns."""
        self.next(1)
        self.limb([(x + w/2*t, y + d*(1 - t*t), wt) for t in np.linspace(-1, 1, 9)], ch)

    def mouth(self, x, y, w=18, h=10, teeth=True, tongue=True, kind='grin', lower=False):
        """An open mouth: grin (flat top), wail (flat bottom) or o."""
        self.next(1)
        def shape(gx, col):
            ww, hh = w/2 + gx, h + gx
            if kind == 'o': self.ell([x - ww, y - gx, x + ww, y + hh], col)
            else:
                pts = [(x + ww*math.cos(a), y + (hh*math.sin(a) if kind == 'grin' else h - hh*math.sin(a))) for a in np.linspace(0, math.pi, 15)]
                self.poly(pts, col)
        shape(1.4, 'K'); shape(0, '#5a0c1c')
        if tongue and h > 7:
            ty = y + h*(.72 if kind != 'wail' else .8)
            self.ell([x - w*.24, ty - h*.16, x + w*.24, ty + h*.2], '#f0647a')
        if teeth:
            for i in range(int(-w/2 + 3), int(w/2 - 3) + 1):
                if kind == 'grin': self.line([(x + i, y), (x + i, y + max(1, h*.2))], 'X' if (i % 5) else '#b8b4cc')
                if kind == 'grin' and lower and abs(i) < w*.3: self.pt([(x + i, y + h - 2)], 'X')

    def blush(self, x, y, gap, r=3, col='#ff8a9a'):
        self.next(1)
        for s in (-1, 1): self.ell([x + s*gap/2 - r, y - r*.6, x + s*gap/2 + r, y + r*.6], col)

    def tache(self, x, y, w=16, h=6, mat='brown'):
        self.next(3)
        for s in (-1, 1):
            self.limb([(x + s*1, y, h*.45), (x + s*w*.25, y + h*.25, h*.5), (x + s*w*.42, y, h*.3), (x + s*w*.55, y - h*.6, .8)], mat)

    # ---------------------------------------------------------------- limbs and kit
    def arm(self, pts, mat, glove='white', r=4, hand=5, fingers=3, aim=None):
        """A tube arm through pts with a cartoon hand on the end."""
        self.next(3)
        self.limb([(x, y, r) for x, y in pts], mat)
        (x0, y0), (x1, y1) = pts[-2], pts[-1]
        a = aim if aim is not None else math.atan2(y1 - y0, x1 - x0)
        self.next(3)
        for i in range(fingers):
            b = a + (i - (fingers - 1)/2)*.55
            self.limb([(x1, y1, hand*.5), (x1 + math.cos(b)*hand*1.7, y1 + math.sin(b)*hand*1.7, hand*.36)], glove)
        t = a - 1.7; self.limb([(x1, y1, hand*.45), (x1 + math.cos(t)*hand*1.4, y1 + math.sin(t)*hand*1.4, hand*.34)], glove)
        self.ell([x1 - hand, y1 - hand, x1 + hand, y1 + hand], glove)

    def leg(self, x, y, lift, mat, shoe='brown', r=4, foot=11, bend=2):
        """A tube leg from (x, y) to the ground, ending in a shoe that points right."""
        self.next(3); g = GROUND - lift
        self.limb([(x, y, r), (x + bend, (y + g)/2, r), (x, g - r - 2, r)], mat)
        self.next(3)
        self.ell([x - foot*.55, g - 8, x + foot*.55, g], shoe); self.ell([x - foot*.2, g - 6, x + foot, g], shoe)
        self.rect([x - foot*.55, g - 1.5, x + foot, g], 'K')

    def text(self, x, y, s, ch='K', size='small', flip=False):
        """Tiny lettering, centred on (x, y)."""
        F = font(size); im = Image.new('L', (self.w, self.h), 0); d = ImageDraw.Draw(im); d.fontmode = '1'
        d.text((x + self.dx, y + self.dy), s, font=F, fill=255, anchor='mm')
        if flip:
            a = np.array(im); xs = np.nonzero(a.any(0))[0]; c = (xs[0] + xs[-1])
            b = np.zeros_like(a); b[:, [c - i for i in range(xs[0], xs[-1] + 1)]] = a[:, xs[0]:xs[-1] + 1]; im = Image.fromarray(b)
        self.next(1); m = np.array(im) > 0
        a = np.array(self.mat); a[m] = self._c(ch)
        self.mat = Image.fromarray(a); self.dm = ImageDraw.Draw(self.mat)

    def star(self, x, y, r, ch='star', n=5, inner=.45, rot=-math.pi/2):
        self.poly([(x + (r if i % 2 == 0 else r*inner)*math.cos(rot + i*math.pi/n), y + (r if i % 2 == 0 else r*inner)*math.sin(rot + i*math.pi/n)) for i in range(n*2)], ch)

    def spark(self, x, y, r=4, ch='X'):
        """A four-point twinkle."""
        self.next(1)
        self.star(x, y, r, ch, 4, .22, 0)

    def drop(self, x, y, r=3, ch='sea'):
        self.poly([(x - r*.8, y), (x, y - r*2.4), (x + r*.8, y)], ch); self.ell([x - r, y - r, x + r, y + r], ch)

    def puffs(self, pts, ch, r=8):
        """A cloud: overlapping balls (x, y, radius) in one rounded mass."""
        self.next(r)
        for x, y, q in pts: self.ell([x - q, y - q*.9, x + q, y + q*.9], ch)

    def curl(self, x, y, r0, r1, turns, ch, w=2.5, start=0, squash=1, end=1):
        """A spiral ribbon, for winds and portals."""
        n = max(12, int(turns*22))
        self.limb([(x + (r0 + (r1 - r0)*t)*math.cos(start + t*turns*2*math.pi), y + squash*(r0 + (r1 - r0)*t)*math.sin(start + t*turns*2*math.pi), w*(1 - t) + end*t) for t in np.linspace(0, 1, n)], ch, 2)

    def pole(self, x0, y0, x1, y1, ch='wood', r=1.8): self.next(2); self.limb([(x0, y0, r), (x1, y1, r)], ch)

    def tophat(self, x, y, w=22, h=18, mat='hairk', band='velvet', tilt=0):
        self.next(4)
        self.poly([(x - w*.36, y), (x - w*.4 + tilt, y - h), (x + w*.4 + tilt, y - h), (x + w*.36, y)], mat)
        self.poly([(x - w*.36, y - 5), (x + w*.36, y - 5), (x + w*.36, y), (x - w*.36, y)], band)
        self.next(2); self.ell([x - w*.7, y - 2.5, x + w*.7, y + 3], mat)

    def zed(self, x, y, s=5, ch='X'):
        self.next(1)
        for d, c in ((1, 'K'), (0, ch)):
            self.limb([(x, y + d, 1), (x + s, y + d, 1)], c); self.limb([(x + s, y + d, 1), (x, y + s + d, 1)], c); self.limb([(x, y + s + d, 1), (x + s, y + s + d, 1)], c)

    def note(self, x, y, ch='#ffe08a', s=1):
        self.next(1)
        self.ell([x - 3*s, y - 2*s, x + 2*s, y + 2*s], ch); self.limb([(x + 2*s, y, 1), (x + 2*s, y - 11*s, 1), (x + 7*s, y - 8*s, 1)], ch)

    def cup(self, x, y, s=1, mat='white', band='blue', tip=0):
        """A teacup, tipped by an angle."""
        self.next(3); ca, sa = math.cos(tip), math.sin(tip)
        T = lambda pts: [(x + (u*ca - v*sa)*s, y + (u*sa + v*ca)*s) for u, v in pts]
        for (u, v) in T([(9, 1)]): self.ell([u - 4*s, v - 4*s, u + 4*s, v + 4*s], mat); self.ell([u - 1.6*s, v - 1.6*s, u + 1.6*s, v + 1.6*s], 'K')
        self.poly(T([(-8, -6), (8, -6), (6, 4), (3, 7), (-3, 7), (-6, 4)]), mat)
        self.poly(T([(-7.6, -3), (7.6, -3), (7, -.5), (-7, -.5)]), band)
