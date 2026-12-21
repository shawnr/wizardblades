"""Scenery helpers: walls, floors, furniture, sky, ground."""
import math, random
import numpy as np
from PIL import Image, ImageDraw
from px import B4, M, rgb, ramp, Pen, shade, glow

def q(r, v, x, y, dith=.6):
    i = int(np.clip(np.floor(v*(len(r)-1) + .5 + B4[y % 4][x % 4]*dith), 0, len(r)-1))
    return r[i]

def fill(img, box, fn):
    a = np.array(img)
    x0, y0, x1, y1 = box
    for y in range(max(0, y0), min(a.shape[0], y1)):
        for x in range(max(0, x0), min(a.shape[1], x1)):
            c = fn(x, y)
            if c is not None:
                a[y, x, :3] = c; a[y, x, 3] = 255
    img.paste(Image.fromarray(a))

def sky(img, box, top='#0c0a2a', bot='#3a2a6a', stars=60, seed=1):
    x0, y0, x1, y1 = box
    r = [rgb(top), rgb('#141238'), rgb('#1e1a4a'), rgb('#2a2058'), rgb(bot)]
    fill(img, box, lambda x, y: q(r, (y - y0)/max(1, y1 - y0), x, y, .9))
    rng = random.Random(seed)
    a = np.array(img)
    for i in range(stars):
        x, y = rng.randrange(x0, x1), rng.randrange(y0, y1)
        b = rng.choice([(200, 200, 255), (255, 240, 200), (150, 150, 220)])
        a[y, x, :3] = b
        if rng.random() < .15 and x0 < x < x1-1 and y0 < y < y1-1:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a[y+dy, x+dx, :3] = (110, 110, 190)
    img.paste(Image.fromarray(a))

def bricks(img, box, r, bw=16, bh=8, seed=3, vign=True):
    x0, y0, x1, y1 = box
    rng = random.Random(seed)
    noise = {}
    def fn(x, y):
        row = (y - y0) // bh
        off = (bw // 2) * (row % 2)
        col = (x - x0 + off) // bw
        key = (row, col)
        if key not in noise:
            noise[key] = rng.uniform(-.07, .07)
        ly = (y - y0) % bh; lx = (x - x0 + off) % bw
        if ly == bh - 1 or lx == bw - 1:
            v = .22
        else:
            v = .48 + noise[key] + (.1 if ly == 0 else 0) + (.05 if lx == 0 else 0) - (.06 if ly == bh - 2 else 0)
        if vign:
            cx = (x - (x0 + x1)/2) / ((x1 - x0)/2)
            cy = (y - y0) / (y1 - y0)
            v -= .28*cx*cx + .12*(1 - cy)
        return q(r, v, x, y)
    fill(img, box, fn)

def planks(img, box, r=None):
    r = r or M['wood']
    x0, y0, x1, y1 = box
    def fn(x, y):
        ly = y - y0
        v = .62 - ly/(y1 - y0)*.4
        seam = ((x - x0) + (ly // 3)*13) % 23 == 0
        if ly == 0: v = .95
        if ly == 1: v = .2
        if seam: v -= .25
        return q(r, v, x, y)
    fill(img, box, fn)

def beam(img, y, x0, x1, h=8):
    """the floor slab between two rooms: wood beam on stone"""
    r = M['wood']; s = M['stone']
    def fn(x, yy):
        ly = yy - y
        if ly < 3:
            return q(r, .8 - ly*.25 + (.2 if (x // 16) % 2 == 0 and ly == 0 else 0), x, yy)
        if ly == 3: return (18, 10, 26)
        v = .5 - (ly - 4)/h*.4 + (-.3 if (x - (ly > 5)*6) % 12 == 0 else 0)
        return q(s, v, x, yy)
    fill(img, (x0, y, x1, y + h), fn)

def arch_window(img, cx, top, w, h, inner_fn, frame=None):
    frame = frame or M['stone']
    r = w // 2
    def inside(x, y, pad=0):
        rr = r - pad
        if y < top + r:
            return (x - cx)**2 + (y - (top + r))**2 <= rr*rr
        return abs(x - cx) <= rr and y < top + h - pad
    def fn(x, y):
        if inside(x, y, 2):
            return inner_fn(x, y)
        if inside(x, y):
            return q(frame, .7 if x < cx else .35, x, y)
        return None
    fill(img, (cx - r - 1, top - 1, cx + r + 2, top + h + 1), fn)

def night_window(img, cx, top, w, h, moon=True, seed=2):
    rng = random.Random(seed)
    stars = {(rng.randrange(cx - w//2, cx + w//2), rng.randrange(top, top + h)) for _ in range(w*h//40)}
    r = [rgb('#0a0a2a'), rgb('#141448'), rgb('#22286a'), rgb('#3a3a8a')]
    def inner(x, y):
        if moon and (x - (cx + 3))**2 + (y - (top + 9))**2 <= 12:
            return rgb('#fff6d8') if (x - (cx + 4))**2 + (y - (top + 8))**2 > 3 else rgb('#e8dcb0')
        if (x, y) in stars:
            return (220, 220, 255)
        if x == cx or y == top + h//2:
            return rgb('#3a2418')
        return q(r, (y - top)/h*.9 + .05, x, y)
    arch_window(img, cx, top, w, h, inner)

def bookshelf(img, x0, y0, w, h, seed=1):
    rng = random.Random(seed)
    spines = [M['red'], M['blue'], M['green'], M['purple'], M['orange'], M['teal'], M['cream'], M['plum']]
    shelf_h = 13
    books = {}
    for s in range((h - 4) // shelf_h):
        x = x0 + 3
        while x < x0 + w - 4:
            bw = rng.choice((2, 2, 3, 3, 4))
            bh = rng.randint(7, 10)
            lean = rng.random() < .06
            books[(s, x)] = (bw, bh, rng.choice(spines), lean)
            x += bw + (1 if rng.random() < .15 else 0)
    wood = M['wood']
    def fn(x, y):
        lx, ly = x - x0, y - y0
        if lx < 3 or lx >= w - 3 or ly < 3:
            return q(wood, .75 if lx < 2 else .45, x, y)
        s = (ly - 3) // shelf_h; sy = (ly - 3) % shelf_h
        if sy >= shelf_h - 2:
            return q(wood, .9 if sy == shelf_h - 2 else .3, x, y)
        for (ss, bx), (bw, bh, col, lean) in books.items():
            if ss == s and bx <= x < bx + bw and sy >= shelf_h - 2 - bh:
                v = .7 - (x - bx)/bw*.5
                if sy == shelf_h - 2 - bh + 2: return col[4] if bw > 2 else col[3]
                return q(col, v, x, y)
        return q(wood, .12, x, y)
    fill(img, (x0, y0, x0 + w, y0 + h), fn)

def rug(img, cx, y, w, h, r=None):
    r = r or M['red']
    def fn(x, yy):
        nx = (x - cx)/(w/2); ny = (yy - y)/(h/2)
        if nx*nx + ny*ny > 1: return None
        border = nx*nx + ny*ny > .62
        if border: return q(M['gold'], .55, x, yy)
        pat = (abs(x - cx) + abs(yy - y)*3) % 6 < 2
        return q(r, .6 if pat else .35, x, yy)
    fill(img, (cx - w//2, y - h//2, cx + w//2 + 1, y + h//2 + 1), fn)

def candle(img, x, y):
    a = np.array(img)
    a[y:y+4, x, :3] = rgb('#f2e6c0'); a[y+1:y+4, x+1, :3] = rgb('#c0aa78')
    a[y-1, x, :3] = rgb('#fff4b0'); a[y-2, x, :3] = rgb('#ffbe5a')
    a[y:y+4, x:x+2, 3] = 255; a[y-2:y, x, 3] = 255
    img.paste(Image.fromarray(a))

def chandelier(img, cx, y):
    d = ImageDraw.Draw(img)
    d.line([(cx, y - 30), (cx, y)], fill=(30, 22, 30))
    d.line([(cx - 14, y + 2), (cx + 14, y + 2)], fill=rgb('#9a6a1c'))
    d.line([(cx - 14, y + 3), (cx + 14, y + 3)], fill=rgb('#5a3a10'))
    d.line([(cx - 10, y + 4), (cx, y), (cx + 10, y + 4)], fill=rgb('#d8a030'))
    for dx in (-14, -7, 0, 7, 14):
        candle(img, cx + dx, y - 2)

def lectern(img, x, yfoot):
    p = Pen(16, 22)
    p.poly([(0, 2), (15, 0), (15, 4), (0, 6)], 'W')
    p.poly([(1, 1), (7, 0), (14, 0), (14, 1), (7, 2)], 'P')
    p.rect([6, 6, 9, 19], 'W'); p.rect([2, 19, 13, 21], 'W')
    img.alpha_composite(shade(p, {'W': 'wood', 'P': 'paper'}), (x, yfoot - 23))

def table(img, x, yfoot, w=40, cloth=None):
    p = Pen(w, 14)
    p.rect([0, 0, w - 1, 3], 'C' if cloth else 'W')
    if cloth: p.poly([(0, 3), (w - 1, 3), (w - 1, 8), (0, 8)], 'C')
    p.rect([2, 4, 4, 13], 'W'); p.rect([w - 5, 4, w - 3, 13], 'W')
    img.alpha_composite(shade(p, {'W': 'wood', 'C': cloth or 'cream'}), (x, yfoot - 15))

def teapot(img, x, y, col='teal'):
    p = Pen(12, 9)
    p.ell([2, 2, 9, 8], 'T'); p.rect([4, 0, 7, 2], 'T'); p.line([(9, 4), (11, 2)], 'T')
    p.line([(0, 3), (2, 5)], 'T')
    img.alpha_composite(shade(p, {'T': col}), (x, y))

def jar(img, x, y, col):
    p = Pen(6, 8)
    p.rect([1, 0, 4, 1], 'L'); p.rect([0, 2, 5, 7], 'J')
    img.alpha_composite(shade(p, {'L': 'leath', 'J': col}), (x, y))

def fireplace(img, cx, yfoot, w=48, h=40):
    p = Pen(w, h)
    p.rect([0, 0, w - 1, 6], 'S'); p.rect([0, 6, 6, h - 1], 'S'); p.rect([w - 7, 6, w - 1, h - 1], 'S')
    p.rect([7, 7, w - 8, h - 1], 'K')
    img.alpha_composite(shade(p, {'S': 'stone'}), (cx - w//2, yfoot - h))
    # fire
    a = np.array(img)
    rng = random.Random(5)
    for y in range(yfoot - 22, yfoot):
        for x in range(cx - 12, cx + 13):
            t = (yfoot - y)/22
            edge = abs(x - cx)/12
            v = 1 - t - edge*.8 + rng.uniform(-.25, .25)
            if v > .55: a[y, x, :3] = rgb('#fff4b0')
            elif v > .35: a[y, x, :3] = rgb('#ffbe5a')
            elif v > .15: a[y, x, :3] = rgb('#e0602a')
            elif v > .0: a[y, x, :3] = rgb('#8a2418')
    for x in range(cx - 14, cx + 14):
        a[yfoot - 3:yfoot, x, :3] = M['wood'][1 + (x % 5 == 0)]
    img.paste(Image.fromarray(a))
    # kettle on hook
    p = Pen(16, 14)
    p.ell([1, 3, 14, 13], 'K'); p.rect([5, 1, 10, 3], 'K'); p.line([(14, 6), (15, 3)], 'K')
    img.alpha_composite(shade(p, {'K': 'grey'}), (cx - 8, yfoot - 30))

def telescope(img, x, yfoot):
    p = Pen(44, 40)
    p.line([(6, 39), (20, 22)], 'W', 2); p.line([(34, 39), (20, 22)], 'W', 2); p.line([(20, 39), (20, 22)], 'W', 2)
    p.poly([(10, 24), (38, 4), (42, 9), (14, 29)], 'B')
    p.poly([(36, 2), (43, 0), (43, 12), (39, 11)], 'B')
    p.line([(18, 21), (22, 24)], 'Y', 2); p.line([(28, 13), (31, 17)], 'Y', 2)
    img.alpha_composite(shade(p, {'W': 'wood', 'B': 'gold', 'Y': 'orange'}), (x, yfoot - 41))

def orrery(img, cx, cy):
    d = ImageDraw.Draw(img)
    d.ellipse([cx - 14, cy - 5, cx + 14, cy + 5], outline=rgb('#9a6a1c'))
    d.ellipse([cx - 8, cy - 3, cx + 8, cy + 3], outline=rgb('#d8a030'))
    d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=rgb('#ffbe5a'))
    d.ellipse([cx + 12, cy + 1, cx + 15, cy + 4], fill=rgb('#4874d8'))
    d.ellipse([cx - 9, cy - 4, cx - 7, cy - 2], fill=rgb('#a8443e'))

def tree(img, x, yfoot, s=1.0, seed=1, leaf='green'):
    """round canopy tree, SNES style clusters"""
    rng = random.Random(seed)
    L = M[leaf]
    a = np.array(img)
    H, W = a.shape[:2]
    tw = max(2, int(3*s))
    th = int(14*s)
    for y in range(yfoot - th, yfoot):
        for tx in range(x - tw//2, x + tw//2 + 1):
            if 0 <= tx < W and 0 <= y < H:
                a[y, tx, :3] = M['wood'][2 if tx < x else 1]; a[y, tx, 3] = 255
    blobs = [(x + rng.uniform(-9, 9)*s, yfoot - th - rng.uniform(0, 14)*s, rng.uniform(6, 9)*s) for _ in range(7)]
    blobs.sort(key=lambda b: b[1])
    for bx, by, br in blobs:
        for y in range(int(by - br), int(by + br) + 1):
            for xx in range(int(bx - br), int(bx + br) + 1):
                d = math.hypot(xx - bx, y - by)
                if d <= br and 0 <= xx < W and 0 <= y < H:
                    lx = (xx - bx)/br; ly = (y - by)/br
                    v = .55 - lx*.3 - ly*.35 + (d > br - 1)*-.25
                    a[y, xx, :3] = q(L, v, xx, y, .8); a[y, xx, 3] = 255
    img.paste(Image.fromarray(a))


def banner(img, x, y, w, h, col, emblem='Y'):
    p = Pen(w, h + 3)
    p.rect([0, 0, w - 1, 1], 'W')
    p.poly([(1, 2), (w - 2, 2), (w - 2, h + 2), (w//2, h - 4), (1, h + 2)], 'C')
    p.ell([w//2 - 3, h//2 - 4, w//2 + 3, h//2 + 2], 'Y')
    img.alpha_composite(shade(p, {'W': 'wood', 'C': col, 'Y': 'gold'}), (x, y))

def frame_pic(img, x, y, w, h, scene='blue'):
    p = Pen(w, h)
    p.rect([0, 0, w - 1, h - 1], 'Y'); p.rect([2, 2, w - 3, h - 3], 'B')
    p.poly([(2, h - 3), (w//3, h//2), (w//2, h - 6), (2*w//3, h//3), (w - 3, h - 3)], 'G')
    img.alpha_composite(shade(p, {'Y': 'gold', 'B': scene, 'G': 'green'}), (x, y))

def door(img, cx, yfoot, w=26, h=40):
    p = Pen(w, h)
    p.ell([0, 0, w - 1, w - 1], 'S'); p.rect([0, w//2, w - 1, h - 1], 'S')
    p.ell([3, 3, w - 4, w - 4], 'W'); p.rect([3, w//2, w - 4, h - 1], 'W')
    for x in range(7, w - 4, 5):
        p.line([(x, 4), (x, h - 1)], 'D')
    p.rect([3, h//2, w - 4, h//2 + 1], 'K'); p.pt([(w - 8, h//2 + 5)], 'Y')
    img.alpha_composite(shade(p, {'S': 'stone', 'W': 'wood', 'D': 'brown', 'K': 'grey', 'Y': 'gold'}), (cx - w//2, yfoot - h))

def barrel(img, x, yfoot):
    p = Pen(14, 16)
    p.ell([0, 0, 13, 4], 'W'); p.rect([0, 2, 13, 15], 'W')
    p.rect([0, 4, 13, 5], 'M'); p.rect([0, 11, 13, 12], 'M')
    img.alpha_composite(shade(p, {'W': 'wood', 'M': 'grey'}), (x, yfoot - 17))

def crate(img, x, yfoot, s=14):
    p = Pen(s, s)
    p.rect([0, 0, s - 1, s - 1], 'W'); p.line([(1, 1), (s - 2, s - 2)], 'D'); p.rect([0, 0, s - 1, 1], 'D')
    img.alpha_composite(shade(p, {'W': 'wood', 'D': 'brown'}), (x, yfoot - s - 1))


def scaffold(img):
    """Where a tower is about to stand (choosing a plot on the Map): a first course of stone in poles and planks."""
    p = Pen(24, 34)
    p.rect([3, 22, 20, 32], 'S')
    for y in (25, 29): p.line([(3, y), (20, y)], 'D')
    for x, y in ((8, 22), (15, 22), (5, 26), (12, 26), (18, 26), (9, 30), (16, 30)): p.line([(x, y), (x, y + 2)], 'D')
    for x in (2, 11, 20): p.rect([x, 3, x + 1, 32], 'W')
    for y in (8, 16): p.rect([0, y, 23, y + 1], 'P')
    p.line([(4, 15), (10, 10)], 'W'); p.line([(13, 15), (19, 10)], 'W')
    p.poly([(13, 0), (20, 2), (13, 5)], 'R'); p.line([(12, 0), (12, 3)], 'W')
    img.alpha_composite(shade(p, {'S': 'stone', 'D': 'soot', 'W': 'wood', 'P': 'brown', 'R': 'gold'}), (6, 8))
