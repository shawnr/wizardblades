"""Sculpted creature sprites: parts with real volume, shadows where parts overlap.

px.shade() lights every flat run of colour on its own, which suits furniture and
robes but makes animals look inflated (every ellipse becomes its own pillow).
Creatures are drawn here instead, as named parts:

    p = Sculpt(100, 80)
    p.part('body', r=9)              # following shapes join one rounded mass
    p.ell([...], 'R'); p.limb([(x, y, radius), ...], 'R')
    p.part('near_leg', r=3)          # a new part sits in front of the earlier ones
    p.limb(...)
    p.mark(pts, -1)                  # scales, feathers, folds: shift the shading, no new shape
    im = p.render({'R': 'red'})

Each part gets a height from its distance to its own edge (r is how far in the
roundness reaches, so a wide body stays a firm shape with rounded edges, not a
balloon). Normals from that height are lit from the upper left. Where a part
in front overlaps one behind, the one behind gets a dark seam and a short cast
shadow, which is what separates a leg from a body in hand-made pixel art.
"""
import numpy as np
from PIL import Image, ImageDraw
from px import M, FLAT, B4

OUTLINE = (18, 10, 26)
LIGHT = np.array([-.62, -.72, .62]); LIGHT = LIGHT / np.linalg.norm(LIGHT)


def shift(m, dx, dy):
    """Move a mask by (dx, dy) without wrapping round the edges."""
    out = np.zeros_like(m)
    h, w = m.shape
    out[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return out


def blur(a, n=3):
    """A small box blur, n times over."""
    for _ in range(n):
        for ax in (0, 1): a = (np.roll(a, 1, ax) + a + np.roll(a, -1, ax))/3
    return a


class Sculpt:
    def __init__(self, w, h, dx=20, dy=20):
        self.w, self.h, self.dx, self.dy = w + dx*2, h + dy*2, dx, dy
        self.mat = Image.new('L', (self.w, self.h), 0)     # which letter
        self.grp = Image.new('L', (self.w, self.h), 0)     # which part
        self.det = np.zeros((self.h, self.w), np.int8)       # shading shifts from mark()
        self.dm, self.dg = ImageDraw.Draw(self.mat), ImageDraw.Draw(self.grp)
        self.codes, self.parts, self.radii = ['.'], ['.'], [1]
        self.full = {}      # part -> its whole shape, hidden bits too (bosskit.py keeps these)
        self.soft = False   # smooth the ridge lines off wide parts (bosskit.py turns this on)
        self.part('base', 6)

    # ---------------------------------------------------------------- set-up
    def part(self, name, r=4):
        """Start a part (or go back to one). Later parts sit in front of earlier ones."""
        if name not in self.parts:
            self.parts.append(name); self.radii.append(r)
        self.g = self.parts.index(name)
        return self

    def _c(self, ch):
        if ch not in self.codes: self.codes.append(ch)
        return self.codes.index(ch)

    def _p(self, pts): return [(x + self.dx, y + self.dy) for x, y in pts]

    def _both(self, fn, *a, ch):
        getattr(self.dm, fn)(*a, fill=self._c(ch)); getattr(self.dg, fn)(*a, fill=self.g)

    # ---------------------------------------------------------------- shapes
    def poly(self, pts, ch): self._both('polygon', self._p(pts), ch=ch)
    def ell(self, b, ch): self._both('ellipse', self._p([(b[0], b[1]), (b[2], b[3])]), ch=ch)
    def rect(self, b, ch): self._both('rectangle', self._p([(b[0], b[1]), (b[2], b[3])]), ch=ch)
    def pt(self, pts, ch): self._both('point', self._p(pts), ch=ch)

    def line(self, pts, ch, w=1):
        getattr(self.dm, 'line')(self._p(pts), fill=self._c(ch), width=w)
        getattr(self.dg, 'line')(self._p(pts), fill=self.g, width=w)

    def limb(self, spine, ch, steps=3):
        """A tapering tube along points (x, y, radius): necks, tails, legs, horns, fingers."""
        for (x0, y0, r0), (x1, y1, r1) in zip(spine, spine[1:]):
            n = max(2, int(np.hypot(x1 - x0, y1 - y0)*steps))
            for t in np.linspace(0, 1, n):
                x, y, r = x0 + (x1 - x0)*t, y0 + (y1 - y0)*t, r0 + (r1 - r0)*t
                if r < .7: self.pt([(round(x), round(y))], ch)
                else: self.ell([x - r, y - r, x + r, y + r], ch)

    def wing(self, root, tips, ch, bone=None, scallop=2):
        """A bat wing: membrane from the root out to each finger tip, scalloped between them,
        with bones drawn as marks (or as real limbs in material `bone`)."""
        pts = [root] + list(tips)
        poly = [root]
        for a, b in zip(tips, tips[1:]):
            mx, my = (a[0] + b[0])/2, (a[1] + b[1])/2
            # pull the membrane edge in toward the root between fingers
            poly += [a, (mx + (root[0] - mx)*.22*scallop/2, my + (root[1] - my)*.22*scallop/2)]
        poly += [tips[-1]]
        self.poly(poly, ch)
        for t in tips:
            if bone: self.limb([(root[0], root[1], 1.6), (t[0], t[1], .6)], bone)
            else: self.mark([root, t], 2); self.mark([(root[0] + 1, root[1] + 1), (t[0] + 1, t[1] + 1)], -1)

    def feathers(self, arm, trail, ch, short=8, long=24, width=2.6, spacing=3.2):
        """A feathered wing. arm: the leading edge from shoulder to wing tip (2+ points).
        Feathers hang off it in direction `trail`, short at the shoulder and long at the tip,
        drawn from the shoulder out so the primaries sit on top. A covert band runs along the arm."""
        tx, ty = trail; tl = np.hypot(tx, ty); tx, ty = tx/tl, ty/tl
        pts = []
        for (x0, y0), (x1, y1) in zip(arm, arm[1:]):
            n = max(1, round(np.hypot(x1 - x0, y1 - y0)/spacing))
            pts += [(x0 + (x1 - x0)*i/n, y0 + (y1 - y0)*i/n) for i in range(n)]
        pts.append(arm[-1])
        N = len(pts)
        for i, (x, y) in enumerate(pts):
            t = i/(N - 1)
            L = short + (long - short)*t**1.3
            # the outer primaries swing round to point along the arm
            ax, ay = arm[-1][0] - arm[0][0], arm[-1][1] - arm[0][1]; al = np.hypot(ax, ay)
            k = max(0, t - .7)/.3*.55
            dx, dy = tx*(1 - k) + ax/al*k, ty*(1 - k) + ay/al*k
            dl = np.hypot(dx, dy); dx, dy = dx/dl, dy/dl
            ex, ey = x + dx*L, y + dy*L
            self.limb([(x, y, width), (x + dx*L*.6, y + dy*L*.6, width), (ex, ey, .7)], ch)
            self.mark([(x + dx*L*.35 + 1, y + dy*L*.35), (ex, ey)], -1)
        # coverts: a band along the arm, scalloped where it overlaps the flight feathers
        for i, (x, y) in enumerate(pts):
            t = i/(N - 1); r = 5.5 - 2.5*t
            self.ell([x + tx*2 - r, y + ty*2 - r, x + tx*2 + r, y + ty*2 + r], ch)
        for i, (x, y) in enumerate(pts[::2]):
            self.mark([(x + tx*5 - 2, y + ty*5), (x + tx*6.5, y + ty*6.5 + 1), (x + tx*5 + 2, y + ty*5)], -1)
        self.limb([(x, y, 2) for x, y in arm], ch)
        self.mark(list(arm), 1)

    def mark(self, pts, shift=-1, w=1):
        """Shift the shading along a line (negative darker), without changing shape or part."""
        im = Image.new('L', (self.w, self.h), 0)
        d = ImageDraw.Draw(im)
        if len(pts) == 1: d.point(self._p(pts), fill=1)
        else: d.line(self._p(pts), fill=1, width=w)
        self.det[np.array(im) > 0] = shift

    def dots(self, pts, shift=-1):
        for x, y in pts:
            self.det[int(y) + self.dy, int(x) + self.dx] = shift

    def scales(self, box, shift=-1, step=4, row=3):
        """Little u-shaped scale marks over a box (only where the creature is)."""
        x0, y0, x1, y1 = box
        for j, y in enumerate(range(int(y0), int(y1), row)):
            off = (step//2) if j % 2 else 0
            for x in range(int(x0) + off, int(x1), step):
                self.mark([(x, y), (x + 1, y + 1), (x + step - 2, y + 1), (x + step - 1, y)], shift)

    # ---------------------------------------------------------------- render
    def render(self, mats, outline=True, ambient=.16, alpha=255, rim=None):
        lab = np.array(self.mat); grp = np.array(self.grp)
        h, w = lab.shape
        flat = np.zeros_like(lab, bool)
        for i, ch in enumerate(self.codes):
            if ch in FLAT: flat |= lab == i
        solid = lab > 0
        # each part's height: distance to its own edge, capped at its radius, made round
        height = np.zeros((h, w)); occl = np.zeros((h, w), bool); seam = np.zeros((h, w), bool)
        for g in np.unique(grp[solid]):
            m = (grp == g) & solid
            R = self.radii[g]
            d = np.zeros((h, w)); cur = (np.array(self.full[g]) > 0) | m if g in self.full else m.copy()
            for k in range(R):
                e = cur.copy()
                e[1:] &= cur[:-1]; e[:-1] &= cur[1:]; e[:, 1:] &= cur[:, :-1]; e[:, :-1] &= cur[:, 1:]
                if k % 2:   # alternate with diagonals for rounder distance
                    e[1:, 1:] &= cur[:-1, :-1]; e[:-1, :-1] &= cur[1:, 1:]
                e[0] = e[-1] = False; e[:, 0] = e[:, -1] = False
                d += cur; cur = e
                if not cur.any(): break
            d += cur
            t = np.clip(d / (R + 1), 0, 1)
            hh = np.sqrt(1 - (1 - t)**2) * R
            if self.soft and R > 5:
                w8 = (hh > 0).astype(float); hh, w8 = blur(hh), blur(w8); hh = np.where(w8 > 0, hh/np.maximum(w8, 1e-6), 0)
            height[m] = hh[m]
            # parts in front of this one
            front = solid & (grp > g)
            near = np.zeros_like(front)
            for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                near |= shift(front, ox, oy)
            seam |= m & near
            sh = np.zeros_like(front)
            for k in (1, 2):
                sh |= shift(front, k, k)
            occl |= m & sh
        gy, gx = np.gradient(height)
        n = np.dstack([-gx*1.1, -gy*1.1, np.ones_like(height)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        lam = np.clip((n*LIGHT).sum(2), 0, 1)
        ys = np.arange(h)[:, None] / h
        v = ambient + (1 - ambient)*lam*1.12 - .1*ys
        v -= .2*occl
        idx = np.floor(v*4.4 - .35 + B4[np.arange(h)[:, None] % 4, np.arange(w)[None, :] % 4]*.45).astype(int)
        idx = idx + self.det
        idx[seam] = np.minimum(idx[seam], 0)
        idx = np.clip(idx, 0, 4)
        out = np.zeros((h, w, 4), np.uint8)
        for i, ch in enumerate(self.codes):
            if i == 0: continue
            m = lab == i
            if not m.any(): continue
            if ch in FLAT:
                out[m, :3] = FLAT[ch]
            else:
                ramp = np.array(M[mats[ch]] if isinstance(mats.get(ch, 'grey'), str) else mats[ch])
                out[m, :3] = ramp[idx[m]]
            out[m, 3] = alpha
        if outline:
            al = solid
            ol = np.zeros_like(al)
            for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ol |= shift(al, ox, oy)
            out[ol & ~al] = [*OUTLINE, alpha]
        return Image.fromarray(out)
