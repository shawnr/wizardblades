"""Room sets: the big pieces that make a floor's inside look like one particular place (js/roomset.js
places them). A set is one large thing nobody could mistake (a tea cauldron in a stone hearth, a brass
telescope the size of a cart), a run of furniture around it, something hung from the beam, and one or
two dark shapes close to the viewer. An apprentice is about 36 art pixels tall, a minion 14.

python3 tools/art/rooms.py out.png writes a contact sheet to look at.
"""
import math, random, sys
import numpy as np
from PIL import Image, ImageDraw
from px import M, B4, Pen, shade, ramp
from sculpt import Sculpt
from hs import hsramp
from decor import BRASS, IRON, HEDGE, outline, canvas

OAK = hsramp('#9a6230', 5, .75, .4)
WALNUT = hsramp('#6a3e20', 5, .75, .35)
HONEY = hsramp('#c98f4c', 5, .7, .45)
FIELD = hsramp('#8c7f86', 5, .72, .4)
COPPER = ramp('#5a1e10', '#a0441c', '#dc7434', '#ffac64', '#ffe6b4')
CREAM = hsramp('#e8dcc0', 5, .55, .5)
LINEN = hsramp('#cdbb94', 5, .6, .5)
CRUST = ramp('#6a3008', '#a85a14', '#dc8c30', '#f6bc5c', '#ffe8a4')
CABB = ramp('#1c4420', '#3c7a2c', '#6cac40', '#a4d868', '#dcf8a8')
PUMP = ramp('#7a2408', '#bc4a0c', '#f07c1c', '#ffae48', '#ffe49a')
TEA = ramp('#4a1e08', '#84400e', '#c07020', '#e8a448', '#ffe0a0')
NIGHT = ramp('#0c1038', '#18205c', '#263488', '#3c54b4', '#6c8ce0')
CHINA = ramp('#5a628c', '#94a0c8', '#ccd4ec', '#eef2fc', '#ffffff')
INK = (18, 10, 26, 255)
D4 = lambda x, y: B4[int(y) % 4][int(x) % 4]


def tone(r, v, x, y, dith=.45): return tuple(r[int(np.clip(math.floor(v*(len(r) - 1) + .5 + D4(x, y)*dith), 0, len(r) - 1))]) + (255,)


def fill(im, box, fn):
    p = im.load()
    for y in range(max(0, box[1]), min(im.height, box[3])):
        for x in range(max(0, box[0]), min(im.width, box[2])):
            c = fn(x, y)
            if c is not None: p[x, y] = c


def put(im, spr, x, foot):
    """Stand a sprite on y = foot, centred on x."""
    s = spr.crop(spr.getbbox()); im.alpha_composite(s, (int(x - s.width//2), int(foot - s.height)))


def tube(im, a, b, r0, r1, r, t0=0, t1=1, lift=0):
    """A straight round tube from a to b, radius r0 to r1, lit from above. Works at any angle."""
    ax, ay = a; dx, dy = b[0] - ax, b[1] - ay; L = math.hypot(dx, dy); ux, uy = dx/L, dy/L
    nx, ny = (uy, -ux) if -ux < 0 else (-uy, ux)      # the normal that points up
    R = max(r0, r1) + 2
    def fn(x, y):
        s = (x + .5 - ax)*ux + (y + .5 - ay)*uy; t = s/L
        if t < t0 or t > t1: return None
        rr = (r0 + (r1 - r0)*t); d = ((x + .5 - ax)*nx + (y + .5 - ay)*ny)/rr
        if abs(d) > 1: return None
        v = .5 + .42*d - (.25 if d < -.72 else 0) + (.2 if .3 < d < .62 else 0) + lift
        return tone(r, v, x, y, .35)
    x0, x1 = sorted((ax, b[0])); y0, y1 = sorted((ay, b[1]))
    fill(im, (int(x0 - R), int(y0 - R), int(x1 + R + 1), int(y1 + R + 1)), fn)


# ---------------------------------------------------------------- small things that stand on shelves
def loaf():
    p = Sculpt(16, 9); p.part('l', 4); p.ell([0, 1, 14, 9], 'c'); p.rect([1, 6, 13, 8], 'c')
    for x in (4, 7, 10): p.mark([(x, 2), (x - 1, 5)], 2)
    return p.render({'c': CRUST}, ambient=.3)


def pie():
    p = Sculpt(18, 9); p.part('t', 2); p.poly([(1, 5), (16, 5), (14, 8), (3, 8)], 'm'); p.part('p', 3); p.ell([0, 1, 17, 6], 'c')
    for x in (4, 8, 12): p.mark([(x, 2), (x, 5)], -1)
    p.mark([(2, 4), (15, 4)], -1); p.pt([(6, 3), (10, 3), (13, 3)], 'j')
    return p.render({'c': CRUST, 'm': 'metal', 'j': 'plum'}, ambient=.34)


def cabbage():
    p = Sculpt(12, 11); p.part('c', 4); p.ell([0, 0, 11, 10], 'g'); p.mark([(6, 1), (4, 5), (5, 9)], 1); p.mark([(9, 3), (7, 6)], 1); p.mark([(1, 6), (3, 8)], -1)
    return p.render({'g': CABB}, ambient=.24)


def pumpkin(k=1.0):
    p = Sculpt(22, 18); w = 18*k
    p.part('s', 1); p.limb([(9*k, 3, 1.4), (11*k, 0, 1)], 'g')
    for i, (c, r) in enumerate(((2.5, 3.6), (15.5, 3.6), (5.6, 4.4), (12.4, 4.4), (9, 4.6))):
        p.part(f'r{i}', 3); p.ell([(c - r)*k, 3, (c + r)*k, 3 + 12*k], 'q')
    return p.render({'q': PUMP, 'g': CABB}, ambient=.26)


def teapot(col='teal'):
    p = Sculpt(22, 16)
    p.part('h', 1); p.limb([(3, 6, 1.2), (0, 8, 1.1), (3, 12, 1.2)], 't')
    p.part('sp', 1); p.limb([(15, 11, 1.8), (18, 8, 1.4), (20, 5, 1)], 't')
    p.part('b', 5); p.ell([3, 4, 16, 15], 't'); p.part('lid', 1); p.ell([6, 2, 13, 5], 't'); p.ell([8, 0, 11, 2], 'g')
    p.mark([(5, 10), (14, 10)], 2)
    return p.render({'t': col, 'g': BRASS}, ambient=.26)


def jar(col, h=9, w=7):
    p = Pen(w, h); p.rect([0, 2, w - 1, h - 1], 'j'); p.rect([1, 0, w - 2, 1], 'l')
    im = shade(p, {'j': col, 'l': WALNUT}); im.putpixel((2, 5), (255, 255, 255, 255)); im.putpixel((2, 6), tuple(col[4]) + (255,)); return im


def plates(n=4):
    im, d = canvas(16, 14)
    for i in range(n):
        y = 11 - i*2; d.line([(1, y), (14, y)], fill=CHINA[3] + (255,)); d.line([(2, y + 1), (13, y + 1)], fill=CHINA[1] + (255,)); d.point([(12, y), (13, y), (14, y)], fill=CHINA[2] + (255,))
    return outline(im)


def cup():
    p = Pen(9, 6); p.rect([0, 0, 5, 5], 'w'); p.pt([(6, 1), (7, 2), (7, 3), (6, 4)], 'w'); p.rect([1, 0, 4, 0], 't')
    return shade(p, {'w': CHINA, 't': TEA})


def books(cols, lean=False):
    im, d = canvas(24, 14); y = 12
    for i, (c, w, h) in enumerate(cols):
        x = 2 + (i*3) % 4; r = hsramp(c, 5)
        d.rectangle([x, y - h, x + w, y], fill=r[2]); d.line([(x, y - h), (x + w, y - h)], fill=r[3]); d.line([(x + w - 2, y - h + 1), (x + w, y - h + 1)], fill=CREAM[3])
        d.rectangle([x + 2, y - h, x + 3, y], fill=BRASS[3]); d.line([(x, y), (x + w, y)], fill=r[1]); y -= h + 1
    return outline(im)


def scroll(n=3):
    """Rolled charts standing in a tall basket."""
    im, d = canvas(24, 34)
    for i, (x, t, lean) in enumerate(((6, 4, -2), (15, 2, 2), (10, 0, 0), (18, 8, 3))):
        for y in range(t, 24):
            xx = x + round(lean*(20 - y)/20)
            for k in range(4): d.point([(xx + k, y)], fill=CREAM[[4, 3, 3, 1][k]] + (255,))
        d.ellipse([x + lean, t - 1, x + lean + 3, t + 1], fill=LINEN[1] + (255,)); d.line([(x + lean//2, 12), (x + lean//2 + 3, 12)], fill=(200, 60, 60, 255))
    fill(im, (2, 15, 23, 33), lambda x, y: tone(HONEY, .82 - (x - 2)/21*.6 + (.14 if (x//2 + y//2) % 2 else -.1), x, y, .2) if 2 + (y - 15)/9 < x < 22 - (y - 15)/9 else None)
    d.line([(2, 15), (22, 15)], fill=HONEY[4] + (255,)); d.line([(2, 16), (22, 16)], fill=HONEY[1] + (255,))
    return outline(im)


# ---------------------------------------------------------------- the kitchen
def hearth():
    """The kettle nook: a stone arch with a cauldron of tea hung in it, tag and all. 68 wide."""
    im, d = canvas(70, 78); rng = random.Random(5)
    cx, top, r = 35, 44, 19            # the opening: a round arch from y = 25, straight to the floor
    hv = {}
    def stone(x, y):
        dx, dy = x - cx, y - top
        rr = math.hypot(dx, dy) if dy < 0 else abs(dx)
        if rr < r: return None
        if rr < r + 7:                 # the ring of wedge stones
            k = math.floor((math.atan2(dy, dx) + math.pi)/(math.pi/9)) if dy < 0 else 50 + (y - top)//8 + (20 if dx > 0 else 0)
            f = (math.atan2(dy, dx) + math.pi)/(math.pi/9) % 1 if dy < 0 else ((y - top) % 8)/8
            v = hv.setdefault(k, rng.uniform(-.09, .09)) + .66 - .012*(x - 10) + (.12 if rr > r + 5.4 and dy < 0 else 0)
            if f < .12 or rr > r + 6.2: v = .1
            if rr < r + 1.2: v -= .2
            return tone(LINEN, v - .1, x, y, .35)
        row = (y - 20)//7; off = (row % 2)*6 + row*2; c = (x + off)//12
        v = hv.setdefault(('b', row, c), rng.uniform(-.13, .1)) + .6 - .006*x
        if (y - 20) % 7 == 0 or (x + off) % 12 == 0: v = .16
        elif (y - 20) % 7 == 1: v += .14
        return tone(FIELD, v, x, y, .35)
    fill(im, (3, 20, 67, 78), stone)
    # inside the chimney: soot at the top, embers low down
    HOT = ramp('#160a10', '#2c1014', '#561c14', '#94341a', '#d8602a')
    def inside(x, y):
        dx, dy = x - cx, y - top; rr = math.hypot(dx, dy) if dy < 0 else abs(dx)
        if rr >= r: return None
        br = (y % 5 == 0 or (x + (y//5 % 2)*4) % 8 == 0)
        v = max(0, 1 - math.hypot(dx*.8, y - 74)/40)*.95 - (.14 if br else 0) - (.3 if rr > r - 2 and dx < 0 else 0)
        return tone(HOT, v, x, y, .5)
    fill(im, (14, 24, 57, 78), inside)
    # the mantel: one great uneven beam on two corbels
    p = Pen(70, 10); p.poly([(0, 1), (69, 0), (69, 6), (0, 7)], 'w'); p.rect([6, 6, 11, 9], 'w'); p.rect([58, 6, 63, 9], 'w')
    m = shade(p, {'w': OAK}); im.alpha_composite(m.crop((1, 1, 71, 11)), (0, 14))
    for x0, x1, y in ((8, 26, 18), (30, 41, 17), (44, 62, 18)): d.line([(x0, y), (x1, y)], fill=OAK[1] + (255,))
    # what lives on it
    put(im, teapot('red'), 12, 16); put(im, jar(CABB, 9), 27, 16); put(im, jar(PUMP, 7), 35, 16); put(im, plates(3), 46, 16); put(im, jar(ramp(*['#2a1a50', '#4c3088', '#7c54c0', '#ac88e4', '#e0ccff']), 11), 59, 16)
    # logs
    for x, y in ((25, 73), (39, 73), (32, 69)):
        p = Sculpt(14, 6); p.part('l', 2); p.ell([0, 0, 12, 5], 'w'); p.part('e', 1); p.ell([9, 0, 13, 5], 'c'); im.alpha_composite(p.render({'w': WALNUT, 'c': HONEY}).crop((19, 19, 35, 28)), (x - 7, y - 1))
    # the cauldron on its hook
    for y in range(26, 40, 3): d.rectangle([cx - 1, y, cx, y + 1], fill=IRON[3] + (255,)); d.point([(cx, y + 2)], fill=IRON[1] + (255,))
    p = Sculpt(32, 26); p.part('bail', 1); p.line([(3, 9), (9, 2), (15, 0), (21, 2), (27, 9)], 'i')
    p.part('pot', 8); p.ell([2, 7, 28, 25], 'i'); p.part('rim', 1); p.rect([1, 8, 29, 10], 'i'); p.ell([3, 6, 27, 9], 't')
    p.dots([(7, 7), (12, 7), (18, 7), (22, 8)], 2)
    p.part('tag', 1); p.line([(22, 8), (22, 14)], 'c'); p.rect([19, 14, 25, 20], 'c'); p.rect([21, 16, 23, 18], 'n')
    pot = p.render({'i': ramp('#0e0c1a', '#241f34', '#443e5c', '#726a92', '#b4acd4'), 't': TEA, 'c': CREAM, 'n': CABB}, ambient=.2)
    b = pot.getbbox(); pot = pot.crop(b); im.alpha_composite(pot, (cx - pot.width//2, 38))
    # the fire's light on its belly
    a = im.load()
    for y in range(56, 38 + pot.height):
        for x in range(cx - 13, cx + 14):
            if pot.getpixel((x - cx + pot.width//2, y - 38))[3] and (y - 54)*1.6 + D4(x, y)*7 > 9 and a[x, y][0] < 150: a[x, y] = (178, 74, 38, 255) if (x + y) % 3 else (232, 122, 52, 255)
    # a hearth slab to stand it on
    fill(im, (0, 75, 70, 78), lambda x, y: tone(LINEN, .9 - (y - 75)*.3 - x*.004 - (.4 if x % 17 == 0 else 0), x, y, .3))
    return outline(im)


def fire(f):
    """The fire under the cauldron, three frames."""
    im, d = canvas(30, 20)
    H = [(4, 8), (9, 14), (14, 10), (19, 16), (25, 9)]
    for col, k in (((214, 58, 24), 1), ((248, 122, 30), .74), ((255, 196, 70), .5), ((255, 246, 190), .26)):
        for i, (x, h) in enumerate(H):
            hh = h*k*(1 + .22*math.sin(f*2.1 + i*2.4)); w = 4.4*k + 1; sway = math.sin(f*2.1 + i)*1.6
            for y in range(int(hh) + 1):
                t = y/max(1, hh); ww = w*(1 - t**1.5)*(.8 + .3*math.sin(t*3)); xx = x + sway*t*t
                d.line([(round(xx - ww), 19 - y), (round(xx + ww), 19 - y)], fill=col + (255,))
    return im


def counter(kind):
    """One bay of the kitchen worktop, 36 wide: a thick oak top with work on it, storage below."""
    im, d = canvas(38, 48); y0 = 20
    d.rectangle([1, y0 + 5, 36, 47], fill=WALNUT[0] + (255,))
    fill(im, (1, y0 + 5, 4, 48), lambda x, y: tone(OAK, .8 - x*.1, x, y, .3)); fill(im, (34, y0 + 5, 37, 48), lambda x, y: tone(OAK, .45 - (x - 34)*.1, x, y, .3))
    # the top: lit surface, then its thick front edge
    fill(im, (0, y0, 38, y0 + 3), lambda x, y: tone(HONEY, .92 - x*.006 - (.25 if (y == y0 + 1 and (x*7) % 23 < 7) else 0), x, y, .3))
    fill(im, (0, y0 + 3, 38, y0 + 6), lambda x, y: tone(OAK, .72 - (y - y0 - 3)*.22 - x*.004, x, y, .3))
    if kind == 'a':       # chopping: board, cabbage, a cleaver stuck in it; gingham curtain below
        d.rectangle([3, y0 - 1, 22, y0], fill=CREAM[2] + (255,)); d.line([(3, y0 - 1), (22, y0 - 1)], fill=CREAM[4] + (255,))
        put(im, cabbage(), 9, y0); put(im, loaf(), 29, y0 + 1)
        d.polygon([(16, y0 - 9), (22, y0 - 9), (22, y0 - 3), (16, y0 - 2)], fill=M['metal'][3] + (255,)); d.line([(16, y0 - 9), (22, y0 - 9)], fill=M['metal'][4] + (255,)); d.line([(23, y0 - 8), (28, y0 - 11)], fill=WALNUT[3] + (255,), width=2)
        def cloth(x, y):
            fold = .16*math.sin(x*1.05); a, b = (x//3) % 2, (y//3) % 2
            v = .68 + fold - (y - y0)*.006; r = M['red'] if a and b else (ramp('#6a2a34', '#a45058', '#dc8480', '#f4b4a4', '#ffd8c8') if a or b else CREAM)
            return tone(r, v, x, y, .2)
        fill(im, (4, y0 + 8, 34, 46), lambda x, y: cloth(x, y) if y < 45 + round(math.sin(x*1.05)) else None)
        d.line([(4, y0 + 7), (33, y0 + 7)], fill=BRASS[3] + (255,))
    elif kind == 'b':     # tea things; open shelves of pots and jars below
        put(im, teapot('teal'), 12, y0 + 1); put(im, cup(), 27, y0 + 1); put(im, cup(), 34, y0 + 1)
        fill(im, (4, y0 + 6, 34, 47), lambda x, y: tone(WALNUT, .22 + .1*(y > y0 + 16), x, y))
        d.rectangle([4, y0 + 16, 33, y0 + 17], fill=OAK[3] + (255,)); d.line([(4, y0 + 18), (33, y0 + 18)], fill=WALNUT[0] + (255,))
        for x, c in ((8, CABB), (16, PUMP), (24, M['teal']), (31, M['plum'])): put(im, jar(ramp(*['#%02x%02x%02x' % tuple(v) for v in c]), 7, 6), x, y0 + 16)
        put(im, pot_big(), 13, 47); put(im, pumpkin(.6), 27, 47)
    else:                 # washing up: a pie cooling, a stack of plates; drawers below
        put(im, pie(), 11, y0 + 1); put(im, plates(5), 29, y0 + 1)
        for j, y in enumerate((y0 + 7, y0 + 17)):
            for x in (5, 20):
                fill(im, (x, y, x + 13, y + 9), lambda X, Y: tone(OAK, .72 - (X - x)*.03 - (Y - y)*.02 + (.2 if Y == y or X == x else 0) - (.25 if Y == y + 8 or X == x + 12 else 0), X, Y, .3))
                d.rectangle([x + 5, y + 4, x + 7, y + 5], fill=BRASS[3] + (255,)); d.line([(x + 5, y + 6), (x + 7, y + 6)], fill=BRASS[0] + (255,))
    return outline(im)


def pot_big():
    p = Sculpt(18, 12); p.part('p', 3); p.rect([1, 2, 14, 10], 'c'); p.part('r', 1); p.rect([0, 1, 15, 3], 'c'); p.mark([(3, 2), (3, 9)], 1)
    return p.render({'c': COPPER}, ambient=.28)


def pans():
    """A rail of copper: three pans, a ladle and a string of garlic. 54 wide."""
    im, d = canvas(58, 36)
    d.rectangle([1, 2, 56, 3], fill=IRON[3] + (255,)); d.line([(1, 2), (56, 2)], fill=IRON[4] + (255,)); d.line([(1, 4), (56, 4)], fill=IRON[0] + (255,))
    for x, r in ((9, 7), (24, 5), (36, 4)):
        d.line([(x, 4), (x, 11)], fill=IRON[2] + (255,), width=2); d.point([(x, 5), (x, 7), (x, 9)], fill=IRON[4] + (255,))
        fill(im, (x - r - 1, 11, x + r + 2, 13 + r*2), lambda X, Y: (lambda q: None if q > 1 else tone(COPPER, .9 if q > .8 and X + Y < x + 11 + r else .56 - .26*(X - x)/r - .2*(Y - 11 - r)/r - (.3 if .62 < q < .8 else 0), X, Y, .3))(math.hypot(X - x, Y - 11 - r)/(r + .4)))
        d.point([(x - r//2, 11 + r//2), (x - r//2 + 1, 11 + r//2)], fill=(255, 250, 226, 255))
    for i, (dx, y) in enumerate(((0, 8), (-3, 12), (2, 14), (-3, 18), (2, 20), (0, 25))):
        x = 50 + dx; d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=CREAM[2] + (255,), outline=CREAM[0] + (255,)); d.point([(x - 1, y - 1), (x, y - 1), (x - 1, y)], fill=CREAM[4] + (255,)); d.line([(x, y - 3), (x, y - 2)], fill=CREAM[1] + (255,))
    d.line([(50, 4), (50, 6)], fill=LINEN[1] + (255,)); d.line([(43, 4), (43, 17)], fill=IRON[3] + (255,)); d.ellipse([41, 17, 45, 21], fill=IRON[2] + (255,)); d.point([(42, 18)], fill=IRON[4] + (255,))
    return outline(im)


def bundle(im, x, top, L, w, leaf, tip=None, seed=1):
    """One bunch hung upside down: tied at the top, fanning out, its tips a different colour if they flower."""
    d = ImageDraw.Draw(im); rng = random.Random(seed)
    shape = lambda t: w*(.22 + .9*math.sin(min(1, t*1.15)*math.pi/2)*(1 if t < .8 else 1 - (t - .8)*2.6))
    def fn(X, Y):
        t = (Y - top - 4)/L
        if not 0 <= t <= 1: return None
        hw = shape(t)/2 + ((X*7 + seed*3) % 3 - 1)*(.9 if t > .55 else 0); u = (X - x)/max(hw, .5)
        if abs(u) > 1: return None
        rib = math.sin((X - x)/max(.35, t)*1.5 + Y*.5)
        return tone(tip if tip and t > .42 + (X % 2)*.08 else leaf, .52 - .26*u + .2*rib - .1*t, X, Y, .5)
    fill(im, (x - w, top, x + w, top + L + 6), fn)
    d.rectangle([x - 1, top + 2, x + 1, top + 5], fill=LINEN[3] + (255,)); d.line([(x + 1, top + 2), (x + 1, top + 5)], fill=LINEN[1] + (255,)); d.line([(x, 0), (x, top + 2)], fill=LINEN[2] + (255,))


def herbs():
    """Rosemary and a string of chillies, drying. 24 wide, hangs from its top."""
    im, d = canvas(28, 34)
    bundle(im, 7, 0, 21, 11, HEDGE, seed=3)
    d.line([(20, 0), (20, 22)], fill=LINEN[1] + (255,)); r = M['red']
    for i, (dx, y) in enumerate(((-3, 4), (2, 6), (-3, 9), (3, 11), (-3, 14), (2, 16), (-2, 19), (1, 21))):
        s = 1 if dx > 0 else -1; x = 20 + dx
        d.point([(20 + s, y - 1), (20 + s*2, y - 1)], fill=CABB[3] + (255,)); d.line([(x - (s > 0), y), (x + s, y + 2)], fill=r[3] + (255,), width=2); d.point([(x + s, y + 4), (x + s, y + 3)], fill=r[2] + (255,)); d.point([(x, y)], fill=r[4] + (255,))
    return outline(im)


def lavender():
    im, d = canvas(16, 32); bundle(im, 7, 0, 22, 12, HEDGE, ramp('#3a2468', '#6444a4', '#9470d8', '#c4a4f4', '#f0e0ff'), seed=5); return outline(im)


WIN = (5, 5, 33, 40)     # the panes of the kitchen window, in its own pixels
def window():
    """A deep cottage window, panes left clear for the sky: gingham curtains, pots on the sill. 44 wide."""
    im, d = canvas(48, 56)
    ox = 5
    def frame(x, y):
        X, Y = x - ox, y - 4
        if not (0 <= X < 38 and 0 <= Y < 44): return None
        arch = math.hypot((X - 18.5)/19, max(0, 12 - Y)/12) > 1
        if arch: return None
        inner = 3 <= X < 35 and 3 <= Y < 41 and not math.hypot((X - 18.5)/16, max(0, 13 - Y)/10.5) > 1
        if inner and not (X in (18, 19) or Y in (16, 28)): return (0, 0, 0, 0)
        if inner: return tone(OAK, .74 if X == 18 or Y in (16, 28) and X < 18 else .5, x, y, .2)
        return tone(LINEN, .82 - X*.012 - (.35 if (X + Y) % 9 == 0 and Y > 12 and (X < 3 or X > 34) else 0), x, y, .3)
    fill(im, (0, 0, 48, 52), frame)
    # curtains, tied back
    def cur(x, y, side):
        X = x if side < 0 else 47 - x; Y = y - 6
        w = 13 - 7*math.sin(min(1, Y/26)*math.pi/2) if Y < 26 else 6 + (Y - 26)*.28
        if Y < 0 or Y > 37 or X > w + 1 or X < 1: return None
        a, b = (x//2) % 2, (y//2) % 2; v = .7 + .2*math.sin(X*1.4 + Y*.03) - (.12 if side > 0 else 0)
        if Y in (25, 26): return BRASS[3 - (X > 4)] + (255,)
        return tone(M['red'] if a and b else (ramp('#6a2a34', '#a45058', '#dc8480', '#f4b4a4', '#ffd8c8') if a or b else CREAM), v, x, y, .2)
    fill(im, (0, 6, 15, 46), lambda x, y: cur(x, y, -1)); fill(im, (33, 6, 48, 46), lambda x, y: cur(x, y, 1))
    d.rectangle([0, 4, 47, 5], fill=BRASS[2] + (255,)); d.line([(0, 4), (47, 4)], fill=BRASS[4] + (255,))
    # the sill and what grows on it
    fill(im, (3, 47, 46, 51), lambda x, y: tone(LINEN, .95 - (y - 47)*.22 - x*.005, x, y, .3))
    for x, c in ((15, CABB), (24, ramp('#7a1a3a', '#c03464', '#f4649a', '#ffa4c8', '#ffe0ee')), (33, HEDGE)):
        q = Pen(8, 6); q.rect([0, 0, 7, 1], 't'); q.poly([(1, 2), (6, 2), (5, 5), (2, 5)], 't'); put(im, shade(q, {'t': ramp('#5a2010', '#94401f', '#cc6c3c', '#ee9a66', '#ffc89a')}), x, 48)
        rng = random.Random(x)
        for i in range(16):
            a, b = rng.uniform(-4, 4), rng.uniform(0, 6); col = (c if i % 2 or c is not CABB and i % 3 else HEDGE)[rng.choice((2, 3, 4))]
            d.point([(x + round(a), 41 - round(b*(1 - abs(a)/7)))], fill=tuple(col) + (255,)); d.point([(x + round(a)*.7, 41 - round(b*.6))], fill=HEDGE[2] + (255,))
    return outline(im)


def dresser():
    """A tall plate dresser for wide screens. 46 wide, 72 tall."""
    im, d = canvas(48, 74)
    d.rectangle([3, 3, 44, 73], fill=WALNUT[1] + (255,))
    fill(im, (3, 3, 45, 74), lambda x, y: tone(OAK, .7 - (x - 3)*.01, x, y, .3) if x < 6 or x > 41 else None)
    fill(im, (0, 0, 48, 4), lambda x, y: tone(OAK, .9 - y*.15, x, y, .3))
    for k, y in enumerate((20, 38)):
        fill(im, (6, y - 14, 42, y), lambda X, Y: tone(WALNUT, .26, X, Y))
        for x in (12, 24, 36):
            col = NIGHT if (x + k) % 2 else M['teal']
            fill(im, (x - 6, y - 13, x + 7, y), lambda X, Y: (lambda q: None if q > 1 else tone(col if .55 < q < .82 else CHINA, .9 - .3*(X - x)/6 - .1*(Y - y + 6)/6, X, Y, .3))(math.hypot(X - x, Y - y + 7)/6.2))
        fill(im, (4, y, 44, y + 2), lambda x, Y: tone(HONEY, .85 - (Y - y)*.4, x, Y, .3))
    fill(im, (0, 44, 48, 48), lambda x, y: tone(HONEY, .95 - (y - 44)*.2 - x*.005, x, y, .3))
    put(im, teapot('red'), 13, 45); put(im, jar(PUMP, 9), 28, 45); put(im, loaf(), 38, 45)
    for x in (6, 25):
        fill(im, (x, 51, x + 17, 71), lambda X, Y: tone(OAK, .74 - (X - x)*.025 + (.16 if X == x or Y == 51 else 0) - (.3 if X == x + 16 or Y == 70 or (X - x in (3, 13) and 54 < Y < 68) or (Y in (54, 67) and 3 <= X - x <= 13) else 0), X, Y, .3))
    for x in (21, 26): d.rectangle([x, 60, x + 1, 62], fill=BRASS[3] + (255,))
    return outline(im)


def larder():
    """Close to the viewer: a basket of pumpkins and a sack of flour with a scoop in it. 60 wide."""
    im, d = canvas(64, 44)
    p = Sculpt(34, 40); p.part('s', 7); p.poly([(4, 12), (26, 12), (30, 26), (29, 38), (2, 38), (0, 26)], 'l'); p.part('t', 3); p.ell([3, 6, 27, 16], 'l'); p.part('f', 3); p.ell([5, 5, 25, 13], 'x')
    for a in ([(8, 17), (6, 30)], [(20, 16), (24, 27)], [(14, 18), (14, 24)]): p.mark(a, -1)
    p.part('sc', 2); p.limb([(18, 8, 2.4), (24, 1, 1.2), (27, -2, 1)], 'q')
    s = p.render({'l': LINEN, 'x': CREAM, 'q': OAK}, ambient=.26); im.alpha_composite(s.crop(s.getbbox()), (31, 3 - 2))
    put(im, pumpkin(1), 12, 30); put(im, pumpkin(.8), 26, 28); put(im, cabbage(), 19, 25)
    def weave(x, y):
        l, r = 2 + (y - 26)*.16, 36 - (y - 26)*.16
        if not l <= x <= r: return None
        return tone(HONEY, .84 - (x/36)*.55 + (.14 if ((x//3) + (y//2)) % 2 else -.12), x, y, .15)
    fill(im, (0, 26, 40, 43), weave); d.line([(1, 26), (37, 26)], fill=HONEY[4] + (255,)); d.line([(1, 27), (37, 27)], fill=HONEY[2] + (255,)); d.line([(2, 28), (36, 28)], fill=HONEY[0] + (255,))
    return outline(im)


def stool():
    """Close to the viewer: a three-legged stool with a cooling pie. 28 wide."""
    im, d = canvas(32, 40)
    p = Sculpt(30, 26); p.part('l', 1)
    for a, b in (((6, 4), (2, 25)), ((22, 4), (26, 25)), ((14, 4), (14, 23))): p.limb([(a[0], a[1], 1.8), (b[0], b[1], 1.3)], 'w')
    p.part('t', 2); p.ell([0, 0, 28, 7], 'h'); im.alpha_composite(p.render({'w': WALNUT, 'h': HONEY}, ambient=.3).crop((19, 19, 50, 47)), (1, 12))
    q = pie().resize((1, 1)); put(im, pie(), 16, 17)
    return im


# ---------------------------------------------------------------- the observatory
SCOPE = ramp('#5a3408', '#9c6218', '#d49a30', '#f0c458', '#ffe8a0')


def telescope():
    """A brass telescope as long as a cart, on a geared oak turntable with steps. 96 wide, 100 tall."""
    im, d = canvas(110, 106)
    a, b = (90, 74), (14, 16)          # eyepiece end, sky end
    at = lambda t: (a[0] + (b[0] - a[0])*t, a[1] + (b[1] - a[1])*t)
    def part(fn, base=im):
        t = Image.new('RGBA', im.size); fn(t); o = outline(t).crop((1, 1, im.width + 1, im.height + 1)); base.alpha_composite(o)
    # the turntable and legs
    def base(t):
        fill(t, (34, 98, 100, 106), lambda x, y: tone(OAK, .9 - (y - 98)*.1 - (x - 34)*.004 - (.4 if y == 102 else 0), x, y, .3) if (y >= 102 or 40 <= x < 94) else None)
        D = ImageDraw.Draw(t)
        for x in range(44, 92, 9): D.rectangle([x, 99, x + 1, 100], fill=SCOPE[3] + (255,))
        for f in ((46, 98), (86, 98)): tube(t, (66, 56), f, 3, 3.6, WALNUT)
        tube(t, (66, 50), (66, 98), 5, 7, OAK)
        for y in (62, 90): fill(t, (58, y, 75, y + 3), lambda x, Y: tone(SCOPE, .85 - (x - 58)*.035, x, Y, .3))
    part(base)
    # a great cog with a crank, on the near side of the post
    def cog(t):
        cx, cy = 66, 76
        def fn(x, y):
            dx, dy = x - cx, y - cy; r = math.hypot(dx, dy); an = math.atan2(dy, dx)
            R = 14.6 if math.cos(an*10) > 0 else 12
            if r > R: return None
            if 4.4 < r < 9 and abs(math.sin(an*2)) > .34: return None
            v = .62 - .3*(dx + dy)/16 + (.2 if 9 < r < 10.4 else 0) - (.25 if 11 < r < 12 else 0)
            return tone(SCOPE, v, x, y, .35)
        fill(t, (48, 58, 84, 94), fn); D = ImageDraw.Draw(t); D.ellipse([64, 74, 68, 78], fill=IRON[2] + (255,)); D.point([(65, 75)], fill=IRON[4] + (255,))
    part(cog)
    part(lambda t: (tube(t, (66, 76), (78, 85), 1.6, 1.6, IRON), tube(t, (78, 81), (78, 90), 2, 2, M['red'])))
    # the barrel: three sleeves, each a size up, with bright collars
    def barrel(t):
        tube(t, at(-.1), at(.02), 3.4, 3.4, IRON); tube(t, at(-.12), at(-.09), 5, 5, SCOPE)
        tube(t, at(0), at(.36), 6, 6.4, SCOPE); tube(t, at(.34), at(.7), 8.6, 9, NIGHT); tube(t, at(.68), at(.98), 11.4, 12, SCOPE)
    part(barrel)
    def rings(t):
        for k, r in ((.02, 7.4), (.17, 7.4), (.35, 10), (.68, 13), (.83, 12.8)): tube(t, at(k), at(k + .03), r, r, SCOPE, lift=.1)
        tube(t, at(.95), at(1.01), 14.4, 14.4, SCOPE, lift=.12)
        D = ImageDraw.Draw(t)
        for k, s in ((.45, 2), (.52, -2), (.6, 3)):       # gold stars on the blue sleeve
            x, y = at(k); x, y = round(x), round(y + s)
            for ox, oy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): D.point([(x + ox, y + oy)], fill=(255, 226, 130, 255))
    part(rings)
    # the big lens, seen a little from the side, catching the sky
    def lens(t):
        ux, uy = (b[0] - a[0]), (b[1] - a[1]); L = math.hypot(ux, uy); ux, uy = ux/L, uy/L; cx, cy = at(1.012)
        def fn(x, y):
            s, n = (x - cx)*ux + (y - cy)*uy, (x - cx)*-uy + (y - cy)*ux; q = (s/4.6)**2 + (n/12)**2
            if q > 1: return None
            return (232, 252, 255, 255) if n*(1 if uy < 0 else 1) > 2 and .25 < q < .6 else tone(ramp('#143a6c', '#2468a4', '#48a4dc', '#90dcf8', '#e4fcff'), .5 + n/22, x, y, .5)
        fill(t, (0, 0, 40, 44), fn)
    part(lens)
    # the little finder scope on top
    part(lambda t: (tube(t, (60, 32), (30, 9), 2.6, 2.6, SCOPE), tube(t, (32, 10), (28, 7), 3.8, 3.8, SCOPE), tube(t, (52, 27), (50, 36), 1.2, 1.2, IRON)))
    # a stool at the eyepiece
    part(lambda t: (tube(t, (93, 98), (91, 86), 1.4, 1.4, WALNUT), tube(t, (99, 98), (100, 86), 1.4, 1.4, WALNUT), fill(t, (88, 83, 104, 87), lambda x, y: tone(M['red'], .9 - (y - 83)*.2, x, y, .3))))
    return im


def chart_desk():
    """A slanted drawing desk with a star chart running off the edge, a candle, an inkwell. 50 wide."""
    im, d = canvas(56, 54); y0 = 26
    for x in (6, 44): fill(im, (x, y0 + 4, x + 4, 53), lambda X, Y: tone(WALNUT, .75 - (X - x)*.15, X, Y, .3))
    fill(im, (8, 44, 46, 47), lambda x, y: tone(WALNUT, .7 - (y - 44)*.2, x, y, .3)); put(im, books([('#a83a3a', 17, 3), ('#3a6a9a', 14, 3), ('#c89030', 15, 2)]), 26, 45)
    fill(im, (1, y0, 53, y0 + 4), lambda x, y: tone(HONEY, .95 - (y - y0)*.14 - x*.005, x, y, .3)); fill(im, (1, y0 + 4, 53, y0 + 10), lambda x, y: tone(OAK, .7 - (y - y0 - 4)*.05 - (.4 if x in (18, 35) else 0), x, y, .3))
    for x in (10, 27, 44): d.rectangle([x - 1, y0 + 6, x + 1, y0 + 7], fill=BRASS[3] + (255,))
    # the chart: propped up at the back and rolling down over the front edge
    def chart(x, y):
        X = x - 10 - (y0 - y)*.25
        if not 0 <= X < 28: return None
        edge = X < 1 or X >= 27 or y == y0 - 18
        return CREAM[3] + (255,) if edge else tone(NIGHT, .42 + .12*math.sin(x*.2), x, y, .4)
    fill(im, (8, y0 - 18, 46, y0 + 2), chart)
    pts = [(17, 21), (22, 14), (29, 17), (33, 12), (31, 23), (25, 22)]
    d.line(pts + [pts[2]], fill=NIGHT[4] + (255,))
    for x, y in pts: d.point([(x, y)], fill=(255, 244, 190, 255)); d.point([(x + 1, y)], fill=(255, 210, 110, 255))
    fill(im, (12, y0 + 2, 40, y0 + 15), lambda x, y: tone(LINEN, .82 - (x - 12)*.01 - (.3 if y > y0 + 12 else 0), x, y, .3))
    for x, y in ((17, y0 + 6), (25, y0 + 9), (33, y0 + 5)): d.line([(x, y), (x + 4, y)], fill=NIGHT[2] + (255,)); d.point([(x + 2, y + 2)], fill=(200, 60, 50, 255))
    # candle and quill
    p = Pen(7, 13); p.rect([0, 10, 6, 12], 'g'); p.rect([2, 2, 4, 9], 'c'); put(im, shade(p, {'g': BRASS, 'c': CREAM}), 48, y0 + 1); d.point([(48, y0 - 14), (48, y0 - 13)], fill=(255, 190, 80, 255)); d.point([(48, y0 - 12)], fill=(255, 250, 210, 255))
    p = Pen(6, 5); p.rect([0, 1, 5, 4], 'i'); put(im, shade(p, {'i': NIGHT}), 5, y0 + 1); d.line([(5, y0 - 5), (9, y0 - 14)], fill=CHINA[3] + (255,), width=2); d.line([(6, y0 - 6), (9, y0 - 13)], fill=CHINA[1] + (255,))
    return outline(im)


def globe():
    """A star globe in a brass ring, on an oak stand. 34 wide, 46 tall."""
    im, d = canvas(38, 50); cx, cy, r = 18, 18, 13
    for a, b in (((18, 34), (7, 49)), ((18, 34), (30, 49))): tube(im, a, b, 1.8, 2.2, WALNUT)
    tube(im, (18, 30), (18, 46), 2.4, 3, OAK)
    fill(im, (0, 0, 38, 38), lambda x, y: (lambda R: tone(BRASS, .7 - (x + y - 36)/50, x, y, .3) if r + 2 <= R < r + 4.6 else None)(math.hypot(x - cx, y - cy)))
    def ball(x, y):
        X, Y = (x - cx)/r, (y - cy)/r; q = X*X + Y*Y
        if q > 1: return None
        z = math.sqrt(1 - q); return tone(NIGHT, .1 + .85*max(0, -.5*X - .55*Y + .67*z), x, y, .45)
    fill(im, (4, 4, 33, 33), ball)
    pts = [(11, 13), (15, 10), (20, 13), (24, 11), (26, 17)]; d.line(pts, fill=NIGHT[4] + (255,)); d.line([(12, 22), (17, 25), (23, 22)], fill=NIGHT[4] + (255,))
    for x, y in pts + [(12, 22), (17, 25), (23, 22), (20, 18)]: d.point([(x, y)], fill=(255, 240, 180, 255))
    for k in range(-14, 15):
        x, y = cx + k, cy + round(k*.42 + 3.2*math.cos(k/14*math.pi/2)); d.point([(x, y)], fill=BRASS[3 if k < 2 else 2] + (255,)); d.point([(x, y + 1)], fill=BRASS[1] + (255,))
    d.point([(12, 9), (13, 9), (12, 10)], fill=(220, 236, 255, 255))
    return outline(im)


def planet(kind):
    """Planets on strings, hung from the beam. Anchored at the top of the string."""
    im, d = canvas(40, 40); cx, cy = 19, 22
    r, R = {'ring': (8, PUMP), 'sea': (6, M['teal']), 'plum': (4, ramp('#5a1a44', '#94346c', '#d45c98', '#f898c4', '#ffdcee'))}[kind]
    d.line([(cx, 0), (cx, cy - r)], fill=LINEN[2] + (255,))
    def ring(front):
        for k in range(200):
            t = k/200*math.tau; x, y = cx + math.cos(t)*15, cy + math.sin(t)*3.6 - math.cos(t)*3
            if (math.sin(t) > 0) == front:
                d.point([(round(x), round(y))], fill=BRASS[4 if x < cx else 3] + (255,)); d.point([(round(x), round(y) + 1)], fill=BRASS[2] + (255,))
    if kind == 'ring': ring(False)
    def ball(x, y):
        X, Y = (x - cx)/r, (y - cy)/r; q = X*X + Y*Y
        if q > 1.05: return None
        z = math.sqrt(max(0, 1 - q)); v = .14 + .85*max(0, -.5*X - .55*Y + .67*z) + (.16*math.sin(Y*7 + X) if kind != 'sea' else (.2 if math.sin(X*4 + 1)*math.cos(Y*5) > .4 else 0))
        return tone(R, v, x, y, .4)
    fill(im, (0, 0, 40, 40), ball)
    if kind == 'ring': ring(True)
    return outline(im)


def moon():
    """The moon through the dome: a sleepy crescent in a nightcap would be too much, so just asleep. 44 px."""
    im, d = canvas(40, 40); R = ramp('#8a744c', '#b89c68', '#d4b87e', '#e2ca92', '#ecd8a6')
    def fn(x, y):
        if math.hypot(x - 19, y - 19) > 18.4: return None
        if math.hypot(x - 28.5, y - 14) < 14.5: return None
        return tone(R, .95 - math.hypot(x - 10, y - 14)/40 + (-.12 if math.hypot(x - 8, y - 26) < 3 or math.hypot(x - 20, y - 33) < 2.2 else 0), x, y, .4)
    fill(im, (0, 0, 40, 40), fn)
    # profile: closed eye, a rosy cheek, a smile
    e = (74, 44, 60, 255); d.line([(5, 16), (6, 18), (10, 18), (11, 16)], fill=e); d.line([(6, 17), (10, 17)], fill=e); d.point([(5, 19), (8, 20), (11, 19)], fill=e)
    d.line([(11, 26), (13, 28), (16, 28), (18, 26)], fill=e); d.rectangle([5, 22, 8, 24], fill=(240, 150, 120, 255))
    return im


def pigeonholes():
    """A tall case of rolled charts, for wide screens. 44 wide, 70 tall."""
    im, d = canvas(46, 72)
    fill(im, (1, 2, 45, 72), lambda x, y: tone(OAK, .7 - x*.007, x, y, .3)); fill(im, (0, 0, 46, 3), lambda x, y: tone(HONEY, .95 - y*.2, x, y, .3))
    rng = random.Random(3)
    for j in range(5):
        for i in range(4):
            x, y = 4 + i*10, 6 + j*12; d.rectangle([x, y, x + 8, y + 9], fill=WALNUT[0] + (255,)); d.line([(x, y + 9), (x + 8, y + 9)], fill=OAK[4] + (255,))
            for k in range(rng.randrange(1, 5)):
                X, Y = x + (k % 2)*4 + 1, y + 5 - (k//2)*4; d.ellipse([X, Y, X + 3, Y + 3], fill=CREAM[3 - (k % 2)] + (255,)); d.point([(X + 1, Y + 1), (X + 2, Y + 2)], fill=LINEN[1] + (255,))
    d.rectangle([4, 66, 42, 71], fill=OAK[1] + (255,))
    return outline(im)


def star_books():
    """Close to the viewer: a wobbly pile of star books with a mug of tea on top. 34 wide."""
    im, d = canvas(34, 40)
    put(im, books([('#7a44b4', 20, 4), ('#2a8a80', 17, 3), ('#c8343a', 19, 3)]), 17, 40); put(im, books([('#d89a30', 18, 3), ('#3a62c8', 15, 4)]), 18, 27); put(im, cup(), 17, 19)
    return im


SPRITES = {
    'kit_hearth': (hearth, None), 'kit_fire_0': (lambda: fire(0), None), 'kit_fire_1': (lambda: fire(1), None), 'kit_fire_2': (lambda: fire(2), None),
    'kit_counter_a': (lambda: counter('a'), None), 'kit_counter_b': (lambda: counter('b'), None), 'kit_counter_c': (lambda: counter('c'), None),
    'kit_pans': (pans, 'top'), 'kit_herbs': (herbs, 'top'), 'kit_lavender': (lavender, 'top'), 'kit_window': (window, 'top'), 'kit_dresser': (dresser, None), 'kit_larder': (larder, None), 'kit_stool': (stool, None),
    'obs_telescope': (telescope, None), 'obs_desk': (chart_desk, None), 'obs_globe': (globe, None), 'obs_moon': (moon, 'top'), 'obs_case': (pigeonholes, None),
    'obs_planet_ring': (lambda: planet('ring'), 'top'), 'obs_planet_sea': (lambda: planet('sea'), 'top'), 'obs_planet_plum': (lambda: planet('plum'), 'top'),
    'obs_scrolls': (scroll, None), 'obs_books': (star_books, None),
}


NEAR = ('kit_larder', 'kit_stool', 'obs_scrolls', 'obs_books')


def finish(table):
    """name, picture, anchor for each sprite of a table {name: (draw, 'top' | 'near' | None)}."""
    for name, (fn, anc) in table.items():
        im = fn(); im = im.crop(im.getbbox())
        if name in NEAR or anc == 'near':       # close to the viewer and away from the lamps: a step darker and cooler
            r, g, b, a = im.split(); im = Image.merge('RGBA', (r.point(lambda v: int(v*.7)), g.point(lambda v: int(v*.66)), b.point(lambda v: int(v*.8)), a))
        yield name, im, (im.width//2, 0) if anc == 'top' else None


def sprites(): return finish(SPRITES)


def sheet(items, out, k=3):
    S = [i.resize((i.width*k, i.height*k), 0) for _, i, _ in items]
    im = Image.new('RGBA', (1700, 2600), (92, 76, 84, 255)); x = y = h = 0
    for i in S:
        if x + i.width > 1700: x, y, h = 0, y + h + 12, 0
        im.alpha_composite(i, (x, y)); x += i.width + 12; h = max(h, i.height)
    im.crop((0, 0, 1700, min(2600, y + h))).save(out)


if __name__ == '__main__': sheet(sprites(), sys.argv[1])
