"""Big pieces for the second group of room sets (js/rooms/set2.js places them): Menagerie, Ballroom,
Lost and Found, Laundry, Sauna, Armory, Pantry and Garden. Same rules and helpers as rooms.py.

python3 tools/art/rooms2.py out.png writes a contact sheet to look at.
"""
import math, random, sys
from PIL import Image, ImageDraw
from px import M, ramp
from sculpt import Sculpt
from hs import hsramp
from decor import BRASS, IRON, HEDGE, outline, canvas
import rooms as R
from rooms import tone, fill, put, tube, OAK, WALNUT, HONEY, FIELD, COPPER, CREAM, LINEN, CRUST, CABB, PUMP, NIGHT, CHINA

FUR = ramp('#2c1a58', '#4a3090', '#7450c4', '#a07ce8', '#d8c0ff')
BELLY = ramp('#7a4a7c', '#b87cae', '#e4acd0', '#f8d0e4', '#fff0f8')
STRAW = ramp('#6a4410', '#a8741c', '#dca838', '#f8d468', '#fff2b0')
WHITE = ramp('#6c7496', '#a4acc8', '#d8dcea', '#f4f4fa', '#ffffff')
BEAK = ramp('#8a3c08', '#c8640c', '#f49420', '#ffbe54', '#ffe6a0')
PINK = ramp('#7a1a3a', '#c03464', '#f4649a', '#ffa4c8', '#ffe0ee')
SKY = ramp('#1a3c6c', '#2c68a8', '#4c98d8', '#88c4f0', '#d0ecff')
STEEL = ramp('#262a44', '#4c5474', '#8088a8', '#b8c0d8', '#f0f4ff')
BLACK = ramp('#0e0c1a', '#1e1a30', '#343050', '#5c5880', '#a8a4cc')
MAHOG = ramp('#3a100c', '#6c2014', '#a03c20', '#cc6838', '#f4a868')
rgba = lambda r, i: tuple(r[i]) + (255,)


def paste(im, spr, x, y): im.alpha_composite(spr.crop(spr.getbbox()), (int(x), int(y)))


# ---------------------------------------------------------------- Menagerie
def beast():
    """The resident: something between a dragon and a cat, fast asleep on its straw. 96 wide."""
    im, d = canvas(104, 60); rng = random.Random(4)
    for i in range(150):       # the straw nest behind and under it
        a = rng.uniform(4, 98); y = 56 - rng.uniform(0, 11)*math.sin(a/102*math.pi); L = rng.uniform(5, 10); s = rng.choice((-1, 1))
        d.line([(a, y), (a + s*L, y - rng.uniform(0, 4))], fill=rgba(STRAW, rng.choice((1, 2, 2, 3))), width=1)
    p = Sculpt(104, 60)
    p.part('body', 13); p.ell([24, 8, 92, 56], 'f')
    p.part('wing', 4); p.poly([(56, 12), (72, 3), (92, 12), (98, 30), (88, 27), (82, 36), (74, 29), (64, 36), (60, 26)], 'w')
    for t in ((92, 12), (88, 27), (74, 29)): p.mark([(58, 14), t], 1)
    p.part('tail', 5); p.limb([(88, 44, 8), (74, 52, 7), (54, 54, 6), (36, 54, 4), (24, 53, 3)], 'f'); p.poly([(25, 53), (15, 47), (12, 54), (18, 58)], 'w')
    p.part('ear2', 2); p.poly([(33, 26), (37, 12), (43, 24)], 'f')
    p.part('head', 8); p.ell([8, 20, 46, 50], 'f'); p.part('muz', 4); p.ell([6, 34, 30, 50], 'b')
    p.part('ear', 2); p.poly([(13, 27), (14, 10), (24, 22)], 'f'); p.poly([(15, 24), (16, 15), (21, 22)], 'b')
    p.part('horn', 2); p.limb([(28, 22, 3), (29, 14, 2), (34, 8, 1)], 'h')
    p.part('nose', 1); p.ell([12, 34, 20, 38], 'n')
    p.part('paw', 4); p.ell([26, 46, 44, 56], 'f'); p.mark([(32, 50), (32, 55)], -2); p.mark([(37, 50), (37, 55)], -2)
    for x in (46, 54, 80, 86): p.mark([(x, 40 - (x % 5)), (x + 5, 43 - (x % 5))], -1)
    a = p.render({'f': FUR, 'b': BELLY, 'w': ramp('#7a1c4c', '#b43468', '#e8648c', '#ff9cb0', '#ffd8dc'), 'h': CREAM, 'n': PINK}, ambient=.34)
    im.alpha_composite(a.crop((19, 19, 123, 79)), (0, 0)); d = ImageDraw.Draw(im)
    I = (20, 10, 34, 255)          # shut eyes, a content mouth, one tooth
    for x in (19, 34): d.line([(x - 3, 31), (x - 1, 33), (x + 2, 33), (x + 4, 31)], fill=I)
    d.line([(17, 40), (17, 43), (20, 45), (25, 44)], fill=I); d.line([(16, 43), (12, 44)], fill=I); d.rectangle([22, 45, 23, 47], fill=(255, 255, 255, 255))
    for i in range(34):
        a = rng.uniform(8, 96); d.line([(a, 58 - rng.uniform(0, 3)), (a + rng.uniform(-7, 7), 58 - rng.uniform(0, 5))], fill=rgba(STRAW, rng.choice((2, 3, 4))))
    return outline(im)


def bird(c, c2):
    p = Sculpt(14, 16); p.part('t', 1); p.poly([(5, 9), (9, 9), (9, 15), (6, 15)], 'x'); p.part('b', 3); p.ell([2, 1, 11, 11], 'c'); p.part('w', 2); p.ell([6, 5, 12, 11], 'x')
    p.part('k', 1); p.poly([(0, 5), (3, 3), (3, 7)], 'k')
    s = p.render({'c': c, 'x': c2, 'k': BEAK}, ambient=.4); d = ImageDraw.Draw(s); b = s.getbbox(); d.rectangle([24, 24, 25, 25], fill=(255, 255, 255, 255)); d.point([(24, 25)], fill=(10, 6, 20, 255)); return s


def cage(kind):
    """A round brass birdcage, door open: they come and go as they like. Hangs from its ring."""
    im, d = canvas(32, 44); d.ellipse([13, 0, 18, 5], outline=rgba(BRASS, 3)); cx = 15.5
    d.line([(6, 27), (25, 27)], fill=rgba(WALNUT, 3))
    put(im, bird(*((M['teal'], PUMP) if kind == 'a' else (PINK, STRAW))), 15, 29)
    for i, u in enumerate((-1, -.62, -.22, .22, .62, 1)):
        if kind == 'a' and i == 1: continue
        for y in range(6, 39):
            r = 12*(math.sin(min(1, (y - 5)/12)*math.pi/2)); d.point([(round(cx + u*r), y)], fill=rgba(BRASS, 4 if u < -.3 else 3 if u < .5 else 1))
    fill(im, (2, 38, 30, 42), lambda x, y: tone(BRASS, .85 - (y - 38)*.2 - x*.012, x, y, .3)); d.line([(4, 19), (27, 19)], fill=rgba(BRASS, 2))
    return outline(im)


def tree():
    """The tree the room was built round: a fat trunk with a lit hollow, roots across the floor. 70 wide."""
    im, d = canvas(84, 132); bark = hsramp('#7c5434', 5, .8, .4)
    def half(y): return 19 + 13*max(0, (y - 104)/27)**2 + 7*max(0, (28 - y)/28)**1.5
    def fn(x, y):
        hw = half(y) + 1.6*math.sin(y*.21) + (3*math.sin(x*.55) if y > 122 else 0); u = (x - 41)/hw
        if abs(u) > 1: return None
        g = math.sin(u*9 + math.sin(y*.09)*1.6 + math.sin(y*.031)*2)
        return tone(bark, .66 - .34*u - (.3 if g > .86 else 0) + (.14 if .55 < g < .8 else 0), x, y, .35)
    fill(im, (0, 0, 84, 132), fn)
    for s, y0, y1 in ((-1, 30, 4), (1, 44, 16)):
        q = Sculpt(84, 60); q.part('b', 4); q.limb([(41 + s*14, y0, 6), (41 + s*26, y0 - 12, 4), (41 + s*39, y1, 2.4)], 'b'); im.alpha_composite(q.render({'b': bark}, ambient=.3).crop((19, 19, 103, 79)), (0, 0))
    # an owl's front room in the hollow
    fill(im, (27, 50, 56, 84), lambda x, y: (lambda q: None if q > 1.22 else tone(bark, .92 - (x - 27)*.012, x, y, .3) if q > 1 else tone(ramp('#2a1208', '#5c2a10', '#a85c1c', '#f0a43c', '#ffe08c'), .75 - .5*q - (.3 if y < 58 else 0), x, y, .4))(math.hypot((x - 41)/12, (y - 67)/14)))
    p = Sculpt(20, 22); p.part('b', 5); p.ell([2, 2, 16, 21], 'f'); p.poly([(3, 6), (3, 0), (8, 4)], 'f'); p.poly([(15, 6), (15, 0), (10, 4)], 'f'); p.part('t', 3); p.ell([5, 11, 13, 21], 'c'); p.part('e', 1); p.ell([3, 5, 9, 11], 'w'); p.ell([9, 5, 15, 11], 'w')
    o = p.render({'f': OAK, 'c': CREAM, 'w': WHITE}, ambient=.36); q = ImageDraw.Draw(o)
    for x in (26, 32): q.rectangle([x, 27, x + 1, 29], fill=(20, 10, 30, 255))
    q.polygon([(28, 31), (31, 31), (29, 34)], fill=rgba(BEAK, 2)); put(im, o, 41, 81)
    rng = random.Random(8)
    for i in range(46):       # moss on the lit side
        y = rng.uniform(86, 128); x = 41 - half(y)*rng.uniform(.5, .95); d.line([(x, y), (x + rng.randint(1, 3), y)], fill=rgba(HEDGE, rng.choice((2, 3, 4))))
    for x, y, r in ((68, 118, 5), (74, 123, 4), (13, 120, 4)):       # toadstools
        d.rectangle([x - 1, y, x + 1, y + 7], fill=rgba(CREAM, 3)); d.pieslice([x - r, y - r, x + r, y + r], 180, 360, fill=rgba(M['red'], 3)); d.point([(x - 2, y - 2), (x + 1, y - 3), (x + 3, y - 1)], fill=(255, 250, 240, 255))
    return outline(im)


def leaves(w=60, seed=1):
    """A bough of leaves hung from the beam, dark at the bottom edge."""
    im, d = canvas(w, 34); rng = random.Random(seed)
    for k in range(int(w*4.2)):
        x = rng.uniform(4, w - 5); m = 28*(1 - abs(x/w - .5)*1.5)**.6 if abs(x/w - .5) < .66 else 3; y = rng.uniform(0, 1)**.8*m
        c = HEDGE if k % 5 else CABB; i = 1 if k < w*1.6 else rng.choice((2, 2, 3)) if y > m*.4 else rng.choice((2, 3, 4)); d.ellipse([x - 3, y - 1, x + 2, y + 3], fill=rgba(c, i)); d.point([(x - 2, y)], fill=rgba(c, min(4, i + 1)))
    return outline(im)


def feed():
    """Near the viewer: a bucket of fish and a very well chewed ball."""
    im, d = canvas(48, 36)
    for x, a in ((10, -3), (17, 2), (22, -1)):
        p = Sculpt(12, 18); p.part('f', 3); p.ell([2, 4, 9, 17], 's'); p.poly([(5, 6), (0, 0), (10, 0)], 's'); im.alpha_composite(p.render({'s': SKY}, ambient=.4).crop((19, 19, 33, 38)), (x - 5, 0 + abs(a)))
    fill(im, (3, 12, 30, 34), lambda x, y: None if abs(x - 16) > 12.5 - (y - 12)*.16 else tone(IRON if (y - 12) % 8 < 2 else OAK, .72 - (x - 4)*.022 - (.25 if x % 6 == 0 else 0), x, y, .3))
    p = Sculpt(18, 18); p.part('b', 6); p.ell([0, 0, 15, 15], 'r'); p.mark([(2, 4), (8, 8), (14, 5)], -2); p.mark([(3, 12), (8, 8), (12, 13)], -2); put(im, p.render({'r': M['red']}, ambient=.3), 38, 34)
    return outline(im)


# ---------------------------------------------------------------- Ballroom
def chandelier():
    """Three tiers of candles and crystal. 84 wide, hangs from the ceiling rose."""
    im, d = canvas(92, 66); cx = 46
    for y in range(0, 20, 3): d.rectangle([cx - 1, y, cx, y + 1], fill=rgba(BRASS, 3))
    p = Sculpt(92, 60); p.part('s', 3); p.limb([(46, 10, 3), (46, 22, 2), (46, 30, 5), (46, 38, 2), (46, 46, 4), (46, 52, 1)], 'g'); im.alpha_composite(p.render({'g': 'gold'}, ambient=.3).crop((19, 19, 111, 79)), (0, 0)); d = ImageDraw.Draw(im)
    for w, y, n in ((38, 34, 7), (22, 22, 5)):
        for s in (-1, 1):
            for k in range(28):
                t = k/27; x = cx + s*w*t; yy = y + 10*math.sin(t*math.pi) - 4*t; d.rectangle([x, yy, x + 1, yy + 1], fill=rgba(BRASS, 3 if s < 0 else 2)); d.point([(x, yy)], fill=rgba(BRASS, 4))
        for i in range(n):
            u = -1 + 2*i/(n - 1); x = round(cx + u*w); yy = y - 4 + round(8*(1 - abs(u))) - 3
            d.rectangle([x - 2, yy + 2, x + 3, yy + 3], fill=rgba(BRASS, 4)); d.rectangle([x - 1, yy - 5, x + 1, yy + 1], fill=rgba(CREAM, 4)); d.line([(x + 1, yy - 5), (x + 1, yy + 1)], fill=rgba(CREAM, 2))
            d.ellipse([x - 1, yy - 10, x + 1, yy - 6], fill=(255, 196, 80, 255)); d.point([(x, yy - 8), (x, yy - 7)], fill=(255, 252, 214, 255))
            for k in range(3): d.point([(x, yy + 5 + k*2)], fill=(230, 246, 255, 255)); d.point([(x + 1, yy + 6 + k*2)], fill=(136, 180, 236, 255))
        for i in range(n - 1):       # swags of crystal
            for k in range(9): t = k/8; x = cx - w + (i + t)*2*w/(n - 1); yy = y + 7 + 5*math.sin(t*math.pi) + 6*(1 - abs(x - cx)/w); d.point([(x, yy)], fill=(240, 250, 255, 255) if k % 2 else (150, 190, 240, 255))
    return outline(im)


def piano():
    """A grand piano with its lid up. 74 wide."""
    im, d = canvas(82, 66)
    d.polygon([(12, 30), (22, 3), (72, 10), (76, 32)], fill=rgba(BLACK, 1)); d.polygon([(16, 29), (24, 7), (69, 13), (72, 31)], fill=rgba(MAHOG, 2)); d.line([(22, 3), (72, 10)], fill=rgba(BLACK, 4)); d.line([(24, 8), (68, 14)], fill=rgba(MAHOG, 4))
    for i in range(9): d.line([(24 + i*5, 28), (30 + i*4, 15)], fill=rgba(BRASS, 2 + i % 2))
    d.line([(60, 32), (56, 13)], fill=rgba(BLACK, 4))
    fill(im, (6, 30, 80, 44), lambda x, y: tone(BLACK, (.95 if y < 32 else .5 - (y - 32)*.02) - x*.003 + (.3 if 34 <= y < 36 and 34 < x < 66 else 0), x, y, .3))
    fill(im, (1, 38, 26, 43), lambda x, y: (250, 246, 232, 255) if y < 42 and x % 3 else (170, 164, 176, 255)); [d.rectangle([x, 38, x, 39], fill=(16, 10, 26, 255)) for x in (3, 6, 12, 15, 18, 24)]
    fill(im, (0, 43, 27, 47), lambda x, y: tone(BLACK, .7 - (y - 43)*.15, x, y, .3))
    for x in (6, 44, 72): fill(im, (x, 44, x + 5, 64), lambda X, Y: tone(BLACK, .7 - (X - x)*.12, X, Y, .3) if abs(X - x - 2) < 2.6 - (Y - 44)*.05 else None); d.rectangle([x + 1, 62, x + 3, 64], fill=rgba(BRASS, 3))
    d.polygon([(8, 29), (24, 29), (23, 20), (9, 20)], fill=rgba(CREAM, 4)); [d.line([(11, y), (21, y)], fill=rgba(CREAM, 1)) for y in (22, 24, 26)]
    for x, h in ((68, 8), (73, 6)): d.rectangle([x, 30 - h, x + 1, 29], fill=rgba(CREAM, 4)); d.point([(x, 28 - h), (x, 27 - h)], fill=(255, 200, 80, 255))
    return outline(im)


def harp():
    im, d = canvas(42, 66)
    for i in range(9): x = 11 + i*3; d.line([(x, 12 + int(6*math.sin(i*.5))), (x, 56 - i*4)], fill=(226, 232, 250, 255) if i % 3 else rgba(PINK, 3))
    p = Sculpt(42, 66); p.part('a', 3); p.limb([(8, 60, 3), (6, 34, 2.6), (6, 8, 3.4)], 'g'); p.limb([(6, 8, 3), (14, 13, 2), (22, 16, 2), (30, 8, 2.4), (36, 10, 3)], 'g'); p.limb([(36, 10, 2.6), (32, 30, 3), (16, 58, 4)], 'g'); p.part('f', 3); p.poly([(2, 58), (24, 58), (27, 64), (0, 64)], 'g'); p.ell([2, 2, 11, 11], 'g')
    im.alpha_composite(p.render({'g': 'gold'}, ambient=.3).crop((19, 19, 61, 85))); return outline(im)


def punch():
    """Near the viewer: a round table with a bowl of something pink and too many glasses."""
    im, d = canvas(50, 46)
    fill(im, (1, 16, 49, 46), lambda x, y: None if (y < 22 and math.hypot((x - 25)/24, (y - 21)/5) > 1) or (y >= 22 and abs(x - 25) > 24 - (y - 22)*.1) else tone(CREAM, .95 if y < 22 else .62 + .2*math.sin(x*.8) - (x - 4)*.006, x, y, .3))
    p = Sculpt(26, 16); p.part('b', 5); p.ell([1, -8, 23, 13], 'c'); im.alpha_composite(p.render({'c': SKY}, ambient=.5).crop((19, 25, 47, 40)), (12, 6)); d.ellipse([13, 4, 35, 10], fill=rgba(PINK, 3)); d.ellipse([13, 4, 35, 10], outline=rgba(SKY, 4)); d.ellipse([20, 5, 23, 7], fill=rgba(STRAW, 3)); d.ellipse([27, 6, 30, 8], fill=rgba(M['red'], 3))
    for x in (6, 40, 45): d.rectangle([x, 12, x + 2, 16], fill=rgba(PINK, 3)); d.line([(x + 1, 17), (x + 1, 20)], fill=rgba(SKY, 4)); d.line([(x, 21), (x + 2, 21)], fill=rgba(SKY, 4))
    return outline(im)


# ---------------------------------------------------------------- Lost and Found
def goose():
    p = Sculpt(34, 34); p.part('b', 6); p.ell([4, 15, 29, 32], 'w'); p.poly([(26, 20), (33, 15), (29, 27)], 'w'); p.part('wg', 4); p.ell([12, 17, 29, 28], 'w'); p.mark([(16, 25), (26, 25)], -1); p.mark([(18, 22), (28, 21)], -1)
    p.part('n', 3); p.limb([(9, 21, 4), (7, 12, 3), (8, 6, 3)], 'w'); p.ell([3, 1, 12, 9], 'w'); p.part('k', 1); p.poly([(4, 4), (-3, 6), (4, 8)], 'k')
    s = p.render({'w': WHITE, 'k': BEAK}, ambient=.36); d = ImageDraw.Draw(s); d.rectangle([26, 24, 27, 25], fill=(16, 10, 26, 255)); d.line([(24, 22), (28, 23)], fill=(16, 10, 26, 255)); return s


def sock(c, c2):
    p = Sculpt(14, 18); p.part('s', 3); p.limb([(5, 2, 3), (5, 11, 3), (10, 14, 3)], 'c'); im = p.render({'c': c}, ambient=.36).copy(); d = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if d[x, y][3] and (y // 3) % 2: d[x, y] = rgba(c2, 3 if x < 25 else 2)
    return im


def boot(c):
    p = Sculpt(20, 20); p.part('b', 4); p.rect([2, 1, 10, 14], 'c'); p.ell([2, 10, 18, 18], 'c'); p.part('s', 1); p.rect([2, 17, 18, 19], 'k'); p.part('c', 1); p.rect([1, 1, 11, 4], 'l'); return p.render({'c': c, 'k': WALNUT, 'l': CREAM}, ambient=.3)


def hat(c):
    p = Sculpt(34, 26); p.part('b', 2); p.ell([0, 17, 31, 24], 'c'); p.part('t', 4); p.poly([(7, 20), (24, 20), (18, 7), (23, 1), (13, 3)], 'c'); p.part('r', 1); p.poly([(7, 20), (24, 20), (23, 16), (8, 16)], 'g'); return p.render({'c': c, 'g': 'gold'}, ambient=.3)


def brolly(c, open_=True):
    if not open_:
        p = Sculpt(12, 46); p.part('h', 1); p.line([(5, 26), (5, 40), (8, 43), (10, 40)], 'w', 2); p.part('b', 2); p.poly([(5, 0), (9, 26), (2, 26)], 'c'); p.mark([(5, 4), (6, 25)], -1); return p.render({'c': c, 'w': OAK}, ambient=.34)
    im, d = canvas(52, 44)
    d.line([(26, 14), (26, 38)], fill=rgba(OAK, 3), width=2); d.arc([20, 34, 27, 42], 0, 180, fill=rgba(OAK, 3), width=2)
    def fn(x, y):
        dx = x - 26; h = math.sqrt(max(0, 1 - (dx/25)**2))*20
        if y < 22 - h or y > 22 - 3*abs(math.sin((dx + 25)/50*math.pi*5)): return None
        k = int((dx + 25)/10); return tone(c if k % 2 else CREAM, .78 - .012*(dx + 12) - (22 - y < 5)*.12, x, y, .3)
    fill(im, (0, 0, 52, 23), fn); d.line([(26, 0), (26, 3)], fill=rgba(BRASS, 3)); return outline(im)


def parcel(w=22, h=16):
    im, d = canvas(w + 2, h + 6); fill(im, (1, 5, w + 1, h + 5), lambda x, y: tone(HONEY, .76 - (x - 1)*.012 - (y - 5)*.012, x, y, .3)); r = M['red']
    d.line([(w//2, 5), (w//2, h + 4)], fill=rgba(r, 3), width=2); d.line([(1, 5 + h//2), (w, 5 + h//2)], fill=rgba(r, 3), width=2); d.ellipse([w//2 - 5, 1, w//2, 5], outline=rgba(r, 4)); d.ellipse([w//2 + 1, 1, w//2 + 6, 5], outline=rgba(r, 3)); return outline(im)


def pile():
    """The mountain of everything anybody ever left behind, with a goose on top who claims it. 108 wide."""
    im, d = canvas(120, 112); rng = random.Random(12)
    cols = [M['red'], M['teal'], PUMP, FUR, PINK, STRAW, NIGHT, CABB, SKY, CREAM, M['plum']]
    top = lambda x: 111 - 72*max(0, 1 - abs((x - 60)/56)**1.6)
    # crumpled cloth, laid from the back up to the front
    items = sorted([(rng.uniform(6, 114), rng.random()) for _ in range(120)], key=lambda q: q[1])
    for i, (x, t) in enumerate(items):
        y0 = top(x); y = y0 + (111 - y0)*t; r = rng.uniform(7, 12); c = cols[i*7 % len(cols)]
        if y - y0 < 4 and i % 3: y += 5
        p = Sculpt(30, 22); p.part('c', 4); p.ell([4, 4, 4 + r*1.9, 4 + r*1.05], 'c'); p.mark([(7, 9), (6 + r*1.2, 7), (3 + r*1.7, 10)], -1); p.mark([(8, 5), (6 + r, 11)], 1)
        s = p.render({'c': c}, ambient=.2 + .1*t); b = s.getbbox(); s = s.crop(b); im.alpha_composite(s, (max(0, min(119 - s.width, int(x - s.width/2))), max(0, min(111 - s.height, int(y - s.height/2)))))
    um = brolly(M['red']).rotate(24, expand=True, resample=0); paste(im, um, 2, 26)
    put(im, hat(FUR), 92, 72); put(im, boot(M['teal']), 74, 106); put(im, sock(PINK, CREAM), 56, 92); put(im, sock(CABB, STRAW), 28, 108); put(im, boot(MAHOG), 100, 109)
    paste(im, brolly(NIGHT, False).rotate(-28, expand=True, resample=0), 84, 34)
    put(im, sock(STRAW, NIGHT), 42, 70); put(im, sock(PUMP, SKY), 84, 92)
    put(im, parcel(26, 17), 58, 52); put(im, goose(), 60, 35)
    d = ImageDraw.Draw(im)
    d.rectangle([44, 76, 64, 88], fill=rgba(BRASS, 1)); d.ellipse([47, 75, 61, 89], fill=rgba(BRASS, 3), outline=rgba(BRASS, 0)); d.ellipse([49, 77, 59, 87], fill=rgba(CREAM, 4)); d.line([(54, 82), (54, 78)], fill=(20, 10, 30, 255)); d.line([(54, 82), (57, 83)], fill=(20, 10, 30, 255))
    return outline(im)


def cubbies():
    """Labelled pigeonholes, each with one odd thing in it. 52 wide, 72 tall."""
    im, d = canvas(56, 76)
    fill(im, (0, 0, 56, 76), lambda x, y: tone(OAK, .72 - x*.004, x, y, .3))
    things = [lambda: sock(PINK, CREAM), lambda: bird(SKY, STRAW), lambda: R.teapot('red'), lambda: boot(MAHOG), lambda: R.jar(CABB, 11), lambda: sock(CABB, PUMP), lambda: R.books([('#a83040', 12, 3), ('#2c8c84', 14, 3), ('#7040a0', 11, 2)]), lambda: R.cabbage(), lambda: R.pumpkin(.55)]
    for j in range(3):
        for i in range(3):
            x, y = 3 + i*17, 4 + j*24
            fill(im, (x, y, x + 15, y + 20), lambda X, Y: tone(WALNUT, .3 - (Y - y < 4)*.2 - (X - x < 2)*.15, X, Y, .3))
            s = things[j*3 + i](); s = s.crop(s.getbbox())
            if s.width > 14 or s.height > 17: k = min(14/s.width, 17/s.height); s = s.resize((max(1, int(s.width*k)), max(1, int(s.height*k))), 0)
            put(im, s, x + 7, y + 20); d.line([(x, y + 20), (x + 14, y + 20)], fill=rgba(HONEY, 4)); d.rectangle([x + 4, y + 21, x + 10, y + 22], fill=rgba(CREAM, 4))
    return outline(im)


def desk_found():
    """The claims desk: a bell, a ledger, a ticket spike. 46 wide."""
    im, d = canvas(50, 46)
    fill(im, (0, 14, 50, 18), lambda x, y: tone(HONEY, .95 - (y - 14)*.2 - x*.004, x, y, .3)); fill(im, (2, 18, 48, 45), lambda x, y: tone(OAK, .66 - x*.006 - (.3 if (x - 2) % 11 == 0 else 0), x, y, .3))
    d.rectangle([13, 24, 36, 34], fill=rgba(CREAM, 4)); d.rectangle([13, 24, 36, 34], outline=rgba(WALNUT, 1))
    [d.rectangle([x, 26, x + 3, 27], fill=(150, 40, 60, 255)) or d.rectangle([x + 3, 27, x + 4, 29], fill=(150, 40, 60, 255)) or d.rectangle([x + 1, 29, x + 2, 30], fill=(150, 40, 60, 255)) or d.rectangle([x + 1, 32, x + 2, 32], fill=(150, 40, 60, 255)) for x in (16, 23, 30)]       # "???"
    p = Sculpt(14, 10); p.part('b', 4); p.ell([0, 1, 12, 14], 'g'); im.alpha_composite(p.render({'g': 'gold'}, ambient=.3).crop((19, 19, 35, 28)), (4, 6)); d.rectangle([9, 4, 11, 6], fill=rgba(BRASS, 4)); d.rectangle([3, 13, 18, 14], fill=rgba(WALNUT, 1))
    d.polygon([(22, 13), (38, 13), (40, 9), (25, 9)], fill=rgba(CREAM, 4)); d.line([(31, 9), (30, 13)], fill=rgba(CREAM, 1)); d.line([(44, 13), (44, 2)], fill=rgba(IRON, 4)); [d.rectangle([42, y, 47, y + 1], fill=rgba(c, 3)) for y, c in ((10, PINK), (8, STRAW), (6, SKY))]
    return outline(im)


def stand():
    """Near the viewer: an elephant-foot-free umbrella stand."""
    im, d = canvas(34, 62)
    for x, c, a in ((9, M['red'], 8), (17, CABB, -3), (24, STRAW, -12)): paste(im, brolly(c, False).transpose(1).rotate(a, expand=True, resample=0), x - 7, 0 if a else 2)
    fill(im, (4, 30, 30, 61), lambda x, y: tone(NIGHT if 38 < y < 52 else CHINA, .74 - (x - 4)*.022 + (.2 if y == 30 else 0), x, y, .35) if abs(x - 17) < 12.6 - 2*math.sin((y - 30)/31*math.pi) else None)
    [d.point([(x, 45 + (x // 2) % 3)], fill=rgba(CHINA, 4)) for x in range(8, 27)]; return outline(im)


# ---------------------------------------------------------------- Laundry
def garment(kind):
    im, d = canvas(40, 40)
    if kind == 'robe':
        p = Sculpt(38, 38); p.part('b', 3); p.poly([(12, 1), (25, 1), (32, 36), (5, 36)], 'c'); p.poly([(12, 1), (0, 16), (5, 20), (14, 10)], 'c'); p.poly([(25, 1), (37, 16), (32, 20), (23, 10)], 'c'); p.part('n', 1); p.poly([(14, 1), (23, 1), (18, 7)], 'g'); p.part('h', 1); p.rect([5, 33, 32, 36], 'g')
        for x in (12, 18, 24): p.mark([(x, 14), (x + (x - 18)*.3, 32)], -1)
        for x, y in ((13, 22), (22, 18), (20, 27)): p.mark([(x, y), (x + 1, y)], 2)
        return p.render({'c': FUR, 'g': STRAW}, ambient=.36)
    if kind == 'long':      # one piece, buttoned, with a flap
        p = Sculpt(32, 40); p.part('b', 3); p.poly([(8, 1), (22, 1), (22, 22), (8, 22)], 'c'); p.limb([(9, 4, 3), (3, 18, 2.4)], 'c'); p.limb([(21, 4, 3), (27, 18, 2.4)], 'c'); p.limb([(11, 20, 3.6), (9, 36, 2.6)], 'c'); p.limb([(19, 20, 3.6), (21, 36, 2.6)], 'c')
        p.dots([(15, 5), (15, 9), (15, 13), (15, 17)], 2); return p.render({'c': M['red']}, ambient=.36)
    if kind == 'sheet':
        fill(im, (0, 1, 38, 36), lambda x, y: tone(CREAM if (x // 6) % 2 else SKY, .84 + .14*math.sin(x*.5 + y*.05), x, y, .25) if y < 33 + 2*math.sin(x*.5) else None); return im
    if kind == 'goose':     # a jumper for somebody with a very long neck
        p = Sculpt(30, 36); p.part('b', 4); p.ell([2, 14, 27, 34], 'c'); p.part('n', 2); p.rect([11, 0, 18, 18], 'c'); p.part('r', 1); p.rect([10, 0, 19, 3], 'g'); [p.mark([(4, y), (26, y)], 1) for y in (20, 25, 30)]; return p.render({'c': CABB, 'g': CREAM}, ambient=.36)
    return sock(*kind)


def line_of(kinds, w=104):
    """A line of washing, sagging in the middle. Pegged, dripping, hung from its two ends."""
    im, d = canvas(w + 4, 62); sag = lambda x: 3 + 9*math.sin(x/w*math.pi); x = 5
    for k in kinds:
        g = garment(k); g = g.crop(g.getbbox()); x1 = x + g.width
        if x1 > w: break
        y = sag(x + g.width/2); im.alpha_composite(g, (int(x), int(y))); [d.rectangle([a, y - 2, a + 1, y + 2], fill=rgba(HONEY, 4)) for a in (x + 3, x1 - 5)] if g.width > 14 else d.rectangle([x + g.width/2 - 2, y - 2, x + g.width/2 - 1, y + 2], fill=rgba(HONEY, 4)); x = x1 + 4
    [d.point([(a, round(sag(a)) - 1)], fill=rgba(CREAM, 3)) for a in range(w)]; [d.point([(a, round(sag(a)))], fill=rgba(LINEN, 1)) for a in range(w) if im.getpixel((a, round(sag(a))))[3] == 0]
    im = im.crop((0, 0, w + 4, 62)); return outline(im)


def boiler():
    """The copper: a boiler the size of a cottage, foaming over. 64 wide."""
    im, d = canvas(74, 86); rng = random.Random(3)
    fill(im, (52, 0, 62, 40), lambda x, y: tone(COPPER, .8 - (x - 52)*.07 + (.2 if y % 13 == 0 else 0), x, y, .3))
    fill(im, (4, 26, 68, 70), lambda x, y: None if math.hypot((x - 36)/31, max(0, y - 46)/25) > 1 else tone(COPPER, .8 - (x - 6)*.0105 - max(0, y - 52)*.012 + (.22 if y in (34, 35) else 0) - (.2 if y == 36 else 0) + (.18 if 12 < x < 17 and 38 < y < 58 else 0), x, y, .35))
    [d.point([(x, 35)], fill=rgba(COPPER, 0)) for x in range(8, 66, 5)]
    fill(im, (8, 68, 64, 85), lambda x, y: None if abs(x - 36) > 25 else tone(FIELD, .62 - (x - 10)*.006 - (.3 if (y - 68) % 6 == 0 or (x + ((y - 68)//6 % 2)*5) % 11 == 0 else 0), x, y, .3)); d.pieslice([27, 71, 45, 97], 180, 360, fill=(40, 12, 16, 255))
    for x, h in ((31, 7), (36, 10), (41, 6)): d.polygon([(x - 3, 84), (x, 84 - h), (x + 3, 84)], fill=(250, 130, 36, 255)); d.polygon([(x - 1, 84), (x, 86 - h), (x + 1, 84)], fill=(255, 226, 120, 255))
    for i in range(46):      # suds
        x = rng.uniform(3, 68); y = 26 - 12*math.sin(x/72*math.pi)*rng.random() + (rng.random() < .16)*rng.uniform(4, 20); r = rng.uniform(2.5, 5.5); c = WHITE
        d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(c, 2)); d.ellipse([x - r, y - r, x + r - 1.6, y + r - 1.6], fill=rgba(c, 3)); d.point([(x - r*.4, y - r*.5), (x - r*.4 + 1, y - r*.5)], fill=rgba(c, 4)); i % 5 == 0 and d.point([(x + r*.4, y + r*.2)], fill=rgba(PINK, 3))
    tube(im, (24, 24), (12, 2), 2, 2, OAK); d.ellipse([40, 9, 46, 13], fill=rgba(M['red'], 3)); d.rectangle([42, 5, 44, 9], fill=rgba(M['red'], 3)); return outline(im)


def mangle():
    """The wringer: two fat rollers and a wheel, halfway through a pair of long johns. 46 wide."""
    im, d = canvas(56, 62)
    for x in (4, 36): fill(im, (x, 6, x + 5, 60), lambda X, Y: tone(M['teal'], .75 - (X - x)*.1, X, Y, .3))
    d.rectangle([2, 58, 43, 61], fill=rgba(M['teal'], 1)); d.rectangle([4, 40, 40, 42], fill=rgba(M['teal'], 3))
    g = garment('long'); g = g.crop(g.getbbox()); im.alpha_composite(g.resize((22, 30), 0), (12, 26))
    for y in (13, 21): fill(im, (8, y, 37, y + 7), lambda X, Y: tone(HONEY, .9 - (Y - y)*.11, X, Y, .3))
    im2 = Image.new('RGBA', (26, 26)); q = ImageDraw.Draw(im2); q.ellipse([0, 0, 25, 25], outline=rgba(M['red'], 3), width=3); [q.line([(12.5 + 11*math.cos(a), 12.5 + 11*math.sin(a)), (12.5 - 11*math.cos(a), 12.5 - 11*math.sin(a))], fill=rgba(M['red'], 2), width=2) for a in (.3, 1.35, 2.4)]; q.ellipse([10, 10, 15, 15], fill=rgba(BRASS, 3)); im.alpha_composite(im2, (29, 6))
    d.rectangle([20, 3, 22, 12], fill=rgba(IRON, 3)); d.rectangle([14, 1, 28, 3], fill=rgba(BRASS, 3)); return outline(im)


def hamper():
    """Near the viewer: a wicker basket of folded things, and a bar of soap."""
    im, d = canvas(52, 44)
    for i, (c, y) in enumerate(((SKY, 15), (PINK, 10), (CREAM, 5), (CABB, 1))): fill(im, (6 + i, y, 38 - i, y + 6), lambda X, Y: tone(c, .85 - (Y - y)*.09 - X*.005, X, Y, .3))
    fill(im, (1, 19, 44, 43), lambda x, y: None if abs(x - 22) > 21 - (y - 19)*.14 else tone(HONEY, .9 if y < 22 else .52 + .22*(((x // 3) + (y // 3)) % 2) - (x - 2)*.006, x, y, .25))
    fill(im, (38, 36, 51, 43), lambda x, y: tone(PINK, .8 - (y - 36)*.07, x, y, .3)); return outline(im)


# ---------------------------------------------------------------- Sauna
def stove():
    """A great iron stove heaped with hot stones. 58 wide."""
    im, d = canvas(66, 78); rng = random.Random(6)
    fill(im, (28, 0, 38, 30), lambda x, y: tone(BLACK, .8 - (x - 28)*.07 + (.2 if y % 12 == 0 else 0), x, y, .3))
    stones = [(rng.uniform(9, 56), rng.uniform(0, 1)) for _ in range(34)]
    for x, t in sorted(stones, key=lambda q: q[1]):
        y = 34 - 13*(1 - abs(x - 33)/27)*(1 - t) - 1; r = rng.uniform(4, 6.4); hot = t > .5
        p = Sculpt(16, 14); p.part('s', 3); p.ell([2, 2, 2 + r*2, 2 + r*1.6], 's'); s = p.render({'s': ramp('#4a1410', '#8c2c18', '#d45a28', '#ff9c4c', '#ffe0a0') if hot and rng.random() < .55 else FIELD}, ambient=.26); put(im, s, x, y + r*.8)
    fill(im, (4, 34, 62, 74), lambda x, y: tone(BLACK, (.95 if y < 36 else .62) - (x - 4)*.008 - (.25 if y == 38 else 0) + (.2 if x in (8, 57) else 0), x, y, .35))
    fill(im, (16, 43, 50, 67), lambda x, y: tone(BLACK, .35, x, y) if x < 18 or x > 47 or y < 45 or y > 64 else tone(ramp('#3a0c08', '#8c2010', '#e4541c', '#ffa43c', '#fff0a8'), .35 + (y - 45)*.032 + .16*math.sin(x*.9 + y*.3), x, y, .5) if (x - 18) % 6 > 1 else rgba(BLACK, 1))
    d.rectangle([51, 52, 54, 57], fill=rgba(BRASS, 3)); [d.rectangle([x, 73, x + 6, 77], fill=rgba(BLACK, 2)) for x in (6, 53)]; return outline(im)


def benches():
    """Two steps of pine benches with towels, a hat and somebody's rubber duck. 72 wide."""
    im, d = canvas(80, 64); PINE = hsramp('#d8a868', 5, .7, .4)
    for x0, y0, x1 in ((0, 18, 80), (6, 40, 80)):
        fill(im, (x0, y0, x1, y0 + 6), lambda x, y: tone(PINE, (.95 if y < y0 + 3 else .6) - x*.003 - (.2 if x % 26 == 5 else 0), x, y, .3)); fill(im, (x0 + 2, y0 + 6, x1 - 2, 63 if y0 > 30 else 40), lambda x, y: tone(PINE, .34 - (.2 if (x - x0) % 9 < 2 else 0), x, y, .3))
    [d.rectangle([x, 46, x + 4, 63], fill=rgba(PINE, 2)) for x in (8, 72)]
    for x, y, c in ((8, 19, M['red']), (56, 41, SKY)): [fill(im, (x, y - 4*k - 4, x + 18, y - 4*k), lambda X, Y: tone(c if k % 2 else CREAM, .85 - (Y % 4)*.1 - (X - x)*.01, X, Y, .2)) for k in range(3)]
    fill(im, (34, 14, 52, 38), lambda x, y: tone(M['teal'] if (y // 4) % 2 else CREAM, .8 - (x - 34)*.015 + .1*math.sin(x), x, y, .2) if y < 36 + math.sin(x*.9) else None)
    p = Sculpt(16, 14); p.part('b', 4); p.ell([0, 5, 14, 13], 'y'); p.ell([0, 0, 8, 8], 'y'); p.part('k', 1); p.poly([(1, 4), (-3, 5), (1, 7)], 'k'); s = p.render({'y': STRAW, 'k': BEAK}, ambient=.4); ImageDraw.Draw(s).point([(23, 23), (23, 24)], fill=(16, 8, 24, 255)); put(im, s, 28, 41); put(im, hat(CABB), 66, 19); return outline(im)


def pail():
    """Near the viewer: a pine pail and ladle, and a bunch of birch twigs."""
    im, d = canvas(50, 46); PINE = hsramp('#d8a868', 5, .7, .4)
    d.arc([5, 4, 31, 36], 180, 360, fill=rgba(IRON, 3), width=2); tube(im, (12, 24), (32, 2), 1.4, 1.4, OAK)
    fill(im, (4, 19, 33, 45), lambda x, y: None if abs(x - 18) > 13.5 - (y - 19)*.1 else tone(IRON if y in (24, 25, 39, 40) else SKY if y < 21 and abs(x - 18) < 11 else PINE, .8 - (x - 4)*.018 - (.2 if x % 5 == 0 else 0), x, y, .3))
    s = Image.new('RGBA', (22, 40)); R.bundle(s, 10, 0, 30, 15, HEDGE, seed=9); paste(im, s.rotate(180).rotate(-14, expand=True, resample=0), 28, 8); return outline(im)


# ---------------------------------------------------------------- Armory
def suit(goose_=False):
    """A suit of armour on a plinth, plume and all. The small one was made to measure for a goose."""
    if goose_:
        im, d = canvas(44, 58); p = Sculpt(44, 46); p.part('b', 6); p.ell([6, 18, 34, 38], 's'); p.poly([(30, 24), (41, 17), (36, 32)], 's'); p.mark([(12, 24), (32, 26)], -1); p.mark([(11, 30), (32, 32)], -1); p.part('n', 3); p.limb([(12, 25, 5), (9, 14, 3.6), (10, 8, 3.6)], 's'); [p.mark([(5, y), (14, y)], -2) for y in (13, 17, 21)]; p.part('h', 3); p.ell([4, 1, 15, 11], 's'); p.part('v', 1); p.poly([(5, 5), (-4, 8), (5, 10)], 'g'); p.part('l', 1); [p.rect([x, 37, x + 3, 44], 's') for x in (15, 24)]; p.part('pl', 2); p.limb([(11, 2, 2), (18, -3, 3), (23, 2, 1.5)], 'r')
        im.alpha_composite(p.render({'s': STEEL, 'g': 'gold', 'r': M['red']}, ambient=.28).crop((15, 13, 59, 65)), (0, 0)); d = ImageDraw.Draw(im); d.line([(12, 11), (17, 12)], fill=(16, 10, 26, 255)); y0 = 50
    else:
        im, d = canvas(44, 92); p = Sculpt(44, 82)
        p.part('legs', 3); p.limb([(15, 50, 5), (14, 64, 4), (13, 78, 3.6)], 's'); p.limb([(27, 50, 5), (28, 64, 4), (29, 78, 3.6)], 's'); p.ell([7, 76, 18, 82], 's'); p.ell([24, 76, 35, 82], 's'); [p.mark([(x - 4, 64), (x + 4, 64)], 2) for x in (14, 28)]
        p.part('sk', 2); p.poly([(11, 42), (31, 42), (34, 54), (8, 54)], 'g'); p.part('tor', 6); p.poly([(9, 24), (33, 24), (31, 44), (11, 44)], 's'); p.mark([(21, 26), (21, 43)], 2); p.mark([(12, 38), (30, 38)], -1); p.part('arm', 3); p.limb([(7, 28, 5), (4, 40, 3.4), (12, 48, 3.4)], 's'); p.limb([(35, 28, 5), (38, 40, 3.4), (30, 48, 3.4)], 's'); p.ell([0, 21, 13, 31], 's'); p.ell([29, 21, 42, 31], 's')
        p.part('hd', 4); p.ell([12, 5, 30, 24], 's'); p.part('vis', 1); p.poly([(12, 13), (30, 13), (28, 20), (21, 23), (14, 20)], 's'); p.part('pl', 3); p.limb([(21, 6, 2.6), (24, 0, 4), (33, 1, 4), (38, 9, 1.6)], 'r')
        im.alpha_composite(p.render({'s': STEEL, 'g': M['red'], 'r': M['red']}, ambient=.28).crop((19, 16, 63, 102)), (0, 0)); d = ImageDraw.Draw(im); d.line([(15, 18), (27, 18)], fill=(16, 10, 26, 255)); [d.point([(x, 22)], fill=(16, 10, 26, 255)) for x in (17, 20, 23, 26)]
        tube(im, (21, 84), (21, 50), 2, 2, STEEL); d.rectangle([13, 54, 29, 56], fill=rgba(BRASS, 3)); d.rectangle([20, 45, 22, 54], fill=rgba(M['red'], 1)); d.ellipse([19, 42, 23, 46], fill=rgba(BRASS, 4)); y0 = 84
    fill(im, (2, y0, 42, y0 + 8), lambda x, y: tone(FIELD, (.95 if y < y0 + 2 else .6) - x*.006, x, y, .3)); return outline(im)


def shield(c, c2, kind):
    im, d = canvas(30, 34)
    def fn(x, y):
        u = (x - 14.5)/13.5; h = 32 - 15*u*u if y > 12 else 99; e = min(1 - abs(u), (y - 1)/14 + .02, (h - y)/14)
        if abs(u) > 1 or y < 1 or y > h: return None
        if e < .13: return tone(BRASS, .8 - x*.015, x, y, .3)
        q = c if (kind == 'quarter' and (x < 15) == (y < 15)) or (kind == 'bar' and (x + y) // 7 % 2) or kind == 'star' else c2
        return tone(q, .72 - .2*u, x, y, .3)
    fill(im, (0, 0, 30, 34), fn)
    if kind == 'star': d.polygon([(15 + r*math.sin(a*math.pi/5), 15 - r*math.cos(a*math.pi/5)) for a, r in zip(range(10), [8, 3.4]*5)], fill=rgba(STRAW, 3))
    return outline(im)


def sword(L=52, c=None, w=5):
    im, d = canvas(20, L + 2); fill(im, (0, 14, 20, L), lambda x, y: tone(STEEL, .95 if x < 9 else .5 if x > 9 else .3, x, y, .2) if abs(x - 9) < w/2 + .3 and y < L - abs(x - 9)*2.4 else None)
    d.rectangle([2, 11, 16, 13], fill=rgba(BRASS, 3)); d.line([(2, 11), (16, 11)], fill=rgba(BRASS, 4)); fill(im, (8, 3, 11, 11), lambda x, y: tone(c or M['red'], .8 - (y % 2)*.3, x, y)); d.ellipse([7, 0, 11, 4], fill=rgba(BRASS, 4)); return outline(im)


def trophy():
    """The wall piece: a fan of swords behind a goose-crested shield. 78 wide."""
    im, d = canvas(96, 80)
    for a in (-66, 66, -33, 33, 0):
        s = Image.new('RGBA', (120, 120)); w = sword(56, NIGHT if abs(a) == 33 else M['red']); s.alpha_composite(w, (50, 0)); s = s.rotate(a, resample=0, center=(59, 62)); im.alpha_composite(s.crop((11, 14, 107, 94)), (0, 0))
    sh = shield(FUR, STRAW, 'star').resize((40, 46), 0); im.alpha_composite(shield(FUR, NIGHT, 'none').resize((40, 46), 0), (28, 26)); g = goose(); g = g.crop(g.getbbox()); im.alpha_composite(g, (34, 34)) if g.width < 34 else im.alpha_composite(g.resize((28, 26), 0), (34, 34)); return outline(im)


def rack():
    """A long rack of polearms, no two sane. 58 wide, 78 tall."""
    im, d = canvas(66, 84)
    for i, x in enumerate((8, 20, 32, 44, 56)):
        tube(im, (x, 78), (x, 12), 1.4, 1.4, OAK); S = lambda *p, i=3, r=STEEL: d.polygon(list(p), fill=rgba(r, i))
        if i == 0: S((x, 0), (x + 4, 12), (x - 3, 12)); d.line([(x, 1), (x, 12)], fill=rgba(STEEL, 1))
        if i == 1: S((x + 1, 4), (x + 9, 1), (x + 10, 18), (x + 1, 14)); d.line([(x + 9, 1), (x + 10, 18)], fill=rgba(STEEL, 4))
        if i == 2: [d.line([(x + k, 2), (x + k, 11)], fill=rgba(STEEL, 4), width=1) for k in (-4, 0, 4)]; d.line([(x - 4, 11), (x + 4, 11)], fill=rgba(STEEL, 3), width=2)
        if i == 3: d.ellipse([x - 6, 2, x + 6, 14], fill=rgba(BLACK, 3)); [d.point([(x + 7*math.cos(a), 8 + 7*math.sin(a))], fill=rgba(STEEL, 4)) for a in (0, .8, 1.6, 2.4, 3.2, 4, 4.8, 5.6)]; d.point([(x - 2, 5), (x - 3, 6)], fill=rgba(BLACK, 4))
        if i == 4: fill(im, (x - 6, 2, x + 8, 16), lambda X, Y: tone(STRAW, .8 - (X % 3)*.2, X, Y) if abs(X - x) < 3 + (16 - Y)*.35 else None); d.line([(x - 3, 15), (x + 4, 15)], fill=rgba(M['red'], 3), width=2)
    for y in (34, 66): fill(im, (1, y, 65, y + 5), lambda X, Y: tone(WALNUT, .95 - (Y - y)*.17, X, Y, .3))
    fill(im, (0, 76, 66, 83), lambda X, Y: tone(WALNUT, .9 - (Y - 76)*.1, X, Y, .3)); return outline(im)


def helmets():
    """Near the viewer: a shield left leaning on a chest of helmets."""
    im, d = canvas(58, 44); 
    for x in (14, 28): p = Sculpt(18, 16); p.part('h', 5); p.ell([0, 0, 15, 18], 's'); p.part('b', 1); p.rect([0, 9, 15, 11], 'g'); put(im, p.render({'s': STEEL, 'g': 'gold'}, ambient=.28), x, 24)
    fill(im, (3, 19, 41, 43), lambda x, y: tone(IRON if x in (3, 4, 12, 13, 30, 31, 39, 40) or y < 22 else WALNUT, .85 - (y - 19)*.014 - x*.006, x, y, .3)); d.rectangle([19, 21, 24, 27], fill=rgba(BRASS, 3)); im.alpha_composite(shield(M['red'], CREAM, 'bar').rotate(-12, expand=True, resample=0), (24, 5)); return outline(im)


# ---------------------------------------------------------------- Pantry
def cheese():
    """A wheel of cheese taller than an apprentice, one enormous slice gone. 68 wide."""
    im, d = canvas(78, 70); RIND = ramp('#7a3004', '#b45408', '#e88818', '#ffb840', '#ffe28c'); PASTE = ramp('#b47c10', '#e0a828', '#f8d048', '#ffe880', '#fff8c8'); cx, cy, r = 40, 32, 31
    def fn(x, y):
        dx, dy = x - cx, y - cy; q = math.hypot(dx, dy)
        if math.hypot(dx - 5, dy) > r and q > r: return None
        if q > r: return tone(RIND, .42 - dy*.006, x, y, .3)
        a = math.degrees(math.atan2(dy, dx))
        if -62 < a < -8 and q > 2: return tone(PASTE, .3 + (.2 if a > -14 or a < -57 else 0), x, y, .3) if q < r - 1 else None
        return tone(RIND, .9 - q*.002 - (dx + dy)*.004, x, y, .3) if q > r - 3 else tone(PASTE, .78 - (dx + dy)*.006, x, y, .3)
    fill(im, (0, 0, 78, 66), fn)
    for x, y, s in ((24, 20, 5), (34, 44, 6), (20, 38, 3), (50, 50, 4), (30, 11, 3), (56, 40, 3), (42, 34, 2)): d.ellipse([x - s, y - s, x + s, y + s], fill=rgba(PASTE, 1)); d.arc([x - s, y - s, x + s, y + s], 20, 160, fill=rgba(PASTE, 4)); d.ellipse([x - s + 1, y - s + 1, x + s - 2, y + s - 2], fill=rgba(PASTE, 0))
    p = Sculpt(14, 12); p.part('m', 3); p.ell([0, 4, 10, 11], 'g'); p.ell([5, 1, 11, 7], 'g'); p.part('e', 1); p.ell([5, 0, 8, 3], 'p'); s = p.render({'g': FIELD, 'p': PINK}, ambient=.4); ImageDraw.Draw(s).point([(29, 24)], fill=(0, 0, 0, 255)); put(im, s, 54, 28)
    [fill(im, (x, 58, x + 9, 69), lambda X, Y: tone(OAK, .8 - (Y - 58)*.05, X, Y, .3)) for x in (14, 54)]; fill(im, (6, 62, 72, 67), lambda x, y: tone(OAK, .85 - (y - 62)*.12, x, y, .3)); return outline(im)


def tun():
    """A cask on its side with a tap and a drip. 48 wide."""
    im, d = canvas(56, 60); cx, cy = 27, 27
    def fn(x, y):
        q = math.hypot(x - cx, (y - cy))
        if q > 25: return None
        if q > 22: return tone(IRON, .75 - (x + y - 54)*.012, x, y, .3)
        if q > 19.5: return tone(OAK, .8 - (x + y - 54)*.012, x, y, .3)
        return tone(HONEY, .66 - (x + y - 54)*.008 - (.3 if x % 7 == 0 else 0), x, y, .3)
    fill(im, (0, 0, 56, 54), fn); d.rectangle([10, 24, 44, 28], fill=rgba(OAK, 3)); d.line([(10, 24), (44, 24)], fill=rgba(OAK, 4)); d.rectangle([24, 37, 29, 40], fill=rgba(BRASS, 3)); d.rectangle([25, 33, 28, 37], fill=rgba(BRASS, 4)); d.rectangle([25, 40, 27, 43], fill=rgba(BRASS, 2)); d.point([(26, 46), (26, 47)], fill=rgba(TEA2, 3))
    [fill(im, (x, 48, x + 10, 59), lambda X, Y: tone(WALNUT, .85 - (Y - 48)*.04, X, Y, .3)) for x in (5, 39)]; fill(im, (2, 53, 52, 57), lambda x, y: tone(WALNUT, .9 - (y - 53)*.14, x, y, .3)); return outline(im)


TEA2 = R.TEA


def hams():
    """Sausages, a ham and a cheese in a net, hanging. 48 wide."""
    im, d = canvas(56, 48); 
    d.line([(12, 0), (12, 8)], fill=rgba(LINEN, 2)); p = Sculpt(24, 34); p.part('h', 6); p.poly([(8, 0), (13, 0), (21, 18), (17, 28), (5, 28), (1, 18)], 'm'); p.ell([1, 10, 21, 30], 'm'); p.part('f', 2); p.ell([5, 14, 17, 26], 'p'); p.ell([9, 18, 12, 21], 'c'); p.part('b', 1); p.rect([9, -4, 12, 2], 'c'); im.alpha_composite(p.render({'m': MAHOG, 'p': PINK, 'c': CREAM}, ambient=.3).crop((19, 15, 43, 51)), (1, 5))
    x, y = 32, 2; d.line([(32, 0), (32, 4)], fill=rgba(LINEN, 2)); p = Sculpt(20, 46); 
    for i in range(5): p.part(f's{i}', 3); p.limb([(8 + (i % 2)*3, 3 + i*8, 3), (9 - (i % 2)*3, 8 + i*8, 3)], 'm')
    im.alpha_composite(p.render({'m': M['red']}, ambient=.36).crop((19, 19, 39, 64)), (24, 3)); d.line([(47, 0), (47, 9)], fill=rgba(LINEN, 2)); p = Sculpt(14, 20); p.part('c', 4); p.ell([0, 0, 12, 17], 'c'); p.mark([(1, 5), (11, 12)], -2); p.mark([(11, 5), (1, 12)], -2); im.alpha_composite(p.render({'c': STRAW}, ambient=.3).crop((19, 19, 35, 39)), (40, 8)); return outline(im)


def jars(seed):
    """A length of shelf stock, 40 wide, stands on a shelf."""
    im, d = canvas(44, 22); rng = random.Random(seed); x = 1; C = [CABB, PUMP, M['red'], M['teal'], M['plum'], STRAW, PINK, CREAM]
    while x < 36:
        k = rng.random(); s = R.jar(rng.choice(C), rng.randint(9, 15), rng.choice((5, 6, 7))) if k < .8 else R.loaf() if k < .85 else R.pie() if k < .89 else R.teapot('red') if k < .92 else R.pumpkin(.6) if k < .96 else R.cabbage(); s = s.crop(s.getbbox())
        if x + s.width > 43: break
        im.alpha_composite(s, (x, 21 - s.height)); x += s.width + 1
    return outline(im)


def sacks():
    """Flour, sugar, and one that says NO. 50 wide."""
    im, d = canvas(58, 40)
    for x, y, c, w in ((40, 2, CREAM, 24), (15, 6, LINEN, 27), (30, 13, HONEY, 22)):
        p = Sculpt(34, 40); p.part('s', 7); p.poly([(5, 8), (w - 5, 8), (w, 22), (w - 2, 38 - y), (2, 38 - y), (0, 22)], 'c'); p.ell([0, 10, w, 40 - y], 'c'); p.part('t', 2); p.poly([(5, 8), (2, 1), (w//2, 4), (w - 3, 0), (w - 6, 8)], 'c'); p.mark([(5, 9), (w - 5, 9)], -2); s = p.render({'c': c}, ambient=.34); s = s.crop(s.getbbox()); im.alpha_composite(s, (max(0, x - s.width//2), 39 - s.height))
    d = ImageDraw.Draw(im); [d.line(q, fill=(110, 40, 40, 255)) for q in ([(24, 31), (24, 26), (28, 31), (28, 26)], [(31, 26), (34, 26), (34, 31), (31, 31), (31, 26)])]; return outline(im)


# ---------------------------------------------------------------- Garden
def snapper():
    """Gerald: a flower twice the size of the gardener, very pleased to see everybody. 70 wide."""
    im, d = canvas(80, 104)
    p = Sculpt(80, 104); p.part('st', 3); p.limb([(40, 88, 4), (46, 70, 3.4), (36, 54, 3), (40, 40, 3)], 'g')
    for a, b, c in (((44, 74), (66, 62), (76, 74)), ((40, 62), (18, 54), (4, 68)), ((42, 82), (62, 82), (70, 92)), ((40, 80), (18, 78), (8, 88))): p.part(str(a), 3); p.limb([(*a, 1.4), (*b, 6), (*c, .8)], 'g'); p.mark([a, b, c], 1)
    cx, cy = 40, 27
    for i in range(10): a = i*math.pi/5; p.part(f'p{i}', 3); p.ell([cx + 18*math.cos(a) - 9, cy + 16*math.sin(a) - 9, cx + 18*math.cos(a) + 9, cy + 16*math.sin(a) + 9], 'k' if i % 2 else 'y')
    p.part('face', 7); p.ell([cx - 16, cy - 15, cx + 16, cy + 15], 'c')
    p.part('pot', 6); p.poly([(22, 86), (58, 86), (54, 102), (26, 102)], 't'); p.part('rim', 2); p.rect([19, 83, 61, 88], 't')
    im.alpha_composite(p.render({'g': CABB, 'k': PINK, 'y': PUMP, 'c': STRAW, 't': ramp('#5a2010', '#94401f', '#cc6c3c', '#ee9a66', '#ffc89a')}, ambient=.32).crop((19, 19, 99, 123)), (0, 0)); d = ImageDraw.Draw(im)
    for x in (33, 46): d.ellipse([x - 3, 19, x + 3, 27], fill=(255, 255, 255, 255)); d.rectangle([x, 22, x + 1, 25], fill=(20, 10, 30, 255)); 
    d.chord([34, 26, 46, 37], 0, 180, fill=(140, 40, 40, 255)); d.rectangle([38, 35, 42, 36], fill=rgba(PINK, 3)); [d.ellipse([x - 2, 28, x + 2, 30], fill=rgba(PINK, 3)) for x in (28, 53)]; return outline(im)


def bed(kind):
    """A raised bed of something growing. 44 wide."""
    im, d = canvas(50, 46); rng = random.Random(ord(kind))
    if kind == 'a':       # tulips, in rows like a choir
        for i in range(26):
            x = 5 + (i*13 % 41); y = 10 + (i // 9)*5 + rng.randint(0, 3); c = (PINK, STRAW, M['red'], FUR)[i % 4]; d.line([(x, y), (x, 34)], fill=rgba(HEDGE, 3)); d.line([(x - 2, 26), (x, 32)], fill=rgba(CABB, 3)); d.rectangle([x - 2, y - 4, x + 2, y], fill=rgba(c, 2)); d.point([(x - 2, y - 5), (x, y - 5), (x + 2, y - 5)], fill=rgba(c, 3)); d.line([(x - 1, y - 4), (x - 1, y - 1)], fill=rgba(c, 4))
    if kind == 'b':       # cabbages, of which the wizard is proud
        [put(im, R.cabbage(), x, y) for x, y in ((8, 28), (20, 27), (32, 28), (43, 28), (14, 35), (26, 36), (38, 35))]
    if kind == 'c':       # beans up a wigwam
        [d.line([(24, 0), (x, 34)], fill=rgba(OAK, 3)) for x in (8, 18, 30, 40)]
        for i in range(90): y = rng.uniform(3, 34); x = 24 + rng.uniform(-1, 1)*y*.5; d.ellipse([x - 2, y - 1, x + 1, y + 2], fill=rgba(HEDGE if i % 3 else CABB, rng.choice((1, 2, 3, 3)))); i % 7 == 0 and d.rectangle([x, y, x + 1, y + 1], fill=rgba(M['red'], 3))
    fill(im, (1, 32, 49, 45), lambda x, y: rgba(WALNUT, 0) if y < 34 else tone(OAK, .84 - ((y - 34) % 6)*.07 - x*.005 - (.25 if (y - 34) % 6 == 5 else 0), x, y, .3)); [d.rectangle([x, 31, x + 3, 45], fill=rgba(HONEY, 3)) for x in (1, 45)]; return outline(im)


def basket():
    im, d = canvas(34, 40); rng = random.Random(2); [d.line([(16, 0), (x, 16)], fill=rgba(BRASS, 2)) for x in (4, 28)]
    p = Sculpt(28, 14); p.part('b', 5); p.ell([0, -8, 25, 11], 'b'); im.alpha_composite(p.render({'b': HONEY}, ambient=.3).crop((19, 26, 47, 34)), (3, 17))
    for i in range(90): x = 16 + rng.uniform(-14, 14); y = 15 + rng.uniform(-6, 4) + (abs(x - 16) > 9)*rng.uniform(0, 20); d.ellipse([x - 1, y - 1, x + 1, y + 1], fill=rgba(HEDGE if i % 4 else (PINK if i % 8 else STRAW), rng.choice((2, 3, 4)))); 
    return outline(im)


def can():
    """Near the viewer: a watering can among ferns."""
    im, d = canvas(56, 48)
    for i, a in enumerate((-2.7, -2.3, -1.9, -1.5, -1.1, -.7)):
        for t in range(26): x = 38 + math.cos(a)*t*.95; y = 46 + math.sin(a)*t*1.4 + t*t*.022; w = 5*(1 - t/27); d.line([(x - w, y + w*.4), (x, y), (x + w, y + w*.4)], fill=rgba(HEDGE, 2 + (t % 3 == 0) + (i % 2)*(t % 3 == 1)))
    p = Sculpt(46, 34); p.part('sp', 2); p.limb([(12, 24, 2.4), (4, 12, 1.8), (0, 8, 1.6)], 'm'); p.part('r', 1); p.poly([(-4, 5), (2, 3), (4, 9), (-1, 12)], 'm'); p.part('b', 6); p.rect([12, 11, 32, 31], 'm'); p.ell([12, 28, 32, 34], 'm'); p.part('h', 1); p.line([(31, 14), (39, 14), (40, 24), (32, 27)], 'm', 2); p.line([(14, 11), (18, 4), (26, 4), (30, 11)], 'm', 2); p.mark([(13, 16), (31, 16)], 1)
    im.alpha_composite(p.render({'m': M['teal']}, ambient=.3).crop((14, 19, 64, 56)), (0, 10)); return outline(im)


SPRITES = {
    'men_beast': (beast, None), 'men_tree': (tree, None), 'men_cage_a': (lambda: cage('a'), 'top'), 'men_cage_b': (lambda: cage('b'), 'top'), 'men_leaves': (lambda: leaves(72, 1), 'top'), 'men_leaves_b': (lambda: leaves(50, 5), 'top'), 'men_feed': (feed, 'near'),
    'bal_chandelier': (chandelier, 'top'), 'bal_piano': (piano, None), 'bal_harp': (harp, None), 'bal_punch': (punch, 'near'),
    'lost_pile': (pile, None), 'lost_cubbies': (cubbies, None), 'lost_desk': (desk_found, None), 'lost_stand': (stand, 'near'), 'lost_parcel': (parcel, None),
    'lau_line_a': (lambda: line_of(['robe', 'long', (PINK, CREAM), 'goose', (CABB, STRAW)], 122), 'top'), 'lau_line_b': (lambda: line_of(['sheet', (STRAW, FUR), 'robe', (SKY, CREAM), (SKY, CREAM)], 112), 'top'), 'lau_boiler': (boiler, None), 'lau_mangle': (mangle, None), 'lau_hamper': (hamper, 'near'),
    'sau_stove': (stove, None), 'sau_benches': (benches, None), 'sau_pail': (pail, 'near'),
    'arm_suit': (suit, None), 'arm_goose': (lambda: suit(True), None), 'arm_fan': (trophy, None), 'arm_rack': (rack, None), 'arm_shield_a': (lambda: shield(M['red'], CREAM, 'bar'), None), 'arm_shield_b': (lambda: shield(NIGHT, STRAW, 'quarter'), None), 'arm_shield_c': (lambda: shield(CABB, CREAM, 'star'), None), 'arm_helmets': (helmets, 'near'),
    'pan_cheese': (cheese, None), 'pan_tun': (tun, None), 'pan_hams': (hams, 'top'), 'pan_jars_a': (lambda: jars(3), None), 'pan_jars_b': (lambda: jars(8), None), 'pan_jars_c': (lambda: jars(14), None), 'pan_sacks': (sacks, 'near'),
    'gar_snapper': (snapper, None), 'gar_bed_a': (lambda: bed('a'), None), 'gar_bed_b': (lambda: bed('b'), None), 'gar_bed_c': (lambda: bed('c'), None), 'gar_basket': (basket, 'top'), 'gar_can': (can, 'near'),
}


def sprites(): return R.finish(SPRITES)


if __name__ == '__main__': R.sheet(sprites(), sys.argv[1])
