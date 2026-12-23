"""Big pieces for the last group of room sets (js/rooms/set4.js places them): Hall of Mirrors, Conjuring
Hall, Workshop, Scriptorium, Alchemy Lab, Music Room, Tea Room, Minion Nooks, Game Room, Workout Room, Joke
Shop, Portrait Gallery, Hat Room, Trophy Room and Rookery. Same rules and helpers as rooms.py.

python3 tools/art/rooms4.py out.png writes a contact sheet to look at.
"""
import math, random, sys
from PIL import Image, ImageDraw
from px import M, ramp
from sculpt import Sculpt
from hs import hsramp
from decor import BRASS, IRON, HEDGE, outline, canvas
import rooms as R
from rooms import tone, fill, put, tube, OAK, WALNUT, HONEY, FIELD, COPPER, CREAM, LINEN, CRUST, CABB, PUMP, NIGHT, CHINA, TEA
from rooms2 import FUR, BELLY, STRAW, WHITE, BEAK, PINK, SKY, STEEL, BLACK, MAHOG, rgba, paste, goose, sock, hat, boot, parcel
from rooms3 import TERRA, HOTR, bear

DARK = (22, 12, 30, 255)
GLOW = ramp('#0c5a50', '#189a80', '#3cd8a8', '#98ffd0', '#e8fff4')
VIOL = ramp('#2c0c58', '#5a20a0', '#9448e0', '#c890ff', '#f4e0ff')


def star(d, x, y, r, c, inner=.44): d.polygon([(x + q*math.sin(a*math.pi/5), y - q*math.cos(a*math.pi/5)) for a, q in zip(range(10), [r, r*inner]*5)], fill=c)


def glass(im, x, y, r, c, neck=8, w=3, level=.45):
    """A round flask standing on y, part full of something."""
    fill(im, (x - r - 1, y - r*2 - neck, x + r + 2, y + 1), lambda X, Y: (lambda q: tone(c, .85 - (X - x)/r*.25 - (.35 if q > .84 else 0), X, Y, .3) if q <= 1 and Y > y - r*2*(1 - level) else tone(SKY, .95 if q > .84 else .72, X, Y, .3) if q <= 1 or (abs(X - x) <= w and Y < y - r*1.6) else None)(math.hypot(X - x, Y - y + r)/r))
    d = ImageDraw.Draw(im); d.line([(x - w - 1, y - r*2 - neck), (x + w + 1, y - r*2 - neck)], fill=rgba(WHITE, 4)); d.rectangle([x - r*.5, y - r*1.5, x - r*.5 + 1, y - r*1.5 + 2], fill=(255, 255, 255, 255))


# ---------------------------------------------------------------- Hall of Mirrors
def mirror(kind):
    """A gilt mirror taller than anybody. Two of them tell the truth."""
    im, d = canvas(48, 96); cx = 24
    ins = (lambda x, y, m: math.hypot((x - cx)/(19 - m), min(0, y - 30)/(24 - m)) < 1 and y < 88 - m and abs(x - cx) < 19 - m) if kind != 'round' else (lambda x, y, m: math.hypot((x - cx)/(20 - m), (y - 44)/(26 - m)) < 1)
    if kind == 'fun': ins = lambda x, y, m: abs(x - cx - 4*math.sin(y*.09)) < 15 - m and 8 + m < y < 88 - m
    fill(im, (0, 0, 48, 96), lambda x, y: None if not ins(x, y, 0) else tone(BRASS, .8 - (x - cx)*.012 - (y - 40)*.002 + (.18 if (x + y) % 5 == 0 else 0) - (.3 if ins(x, y, 3) and not ins(x, y, 4) else 0), x, y, .35) if not ins(x, y, 4) else tone(ramp('#3a5a94', '#6a90c4', '#a4c8e8', '#d4ecf8', '#ffffff'), .5 - (y - 44)*.004 + (.35 if (x + y*.6) % 34 < 4 else .2 if (x + y*.6 + 28) % 34 < 2 else 0), x, y, .35))
    # who is looking back
    k = {'tall':(1, 1), 'fun':(.55, 1.7), 'round':(1.5, .62)}[kind]; p = Sculpt(30, 40); p.part('b', 5); p.poly([(8, 18), (20, 18), (25, 38), (3, 38)], 'r'); p.part('f', 4); p.ell([7, 5, 21, 20], 's'); p.part('h', 3); p.ell([1, 4, 27, 9], 'r'); p.poly([(7, 6), (21, 6), (16, -6), (12, -7)], 'r')
    g = p.render({'r': FUR, 's': HONEY}, ambient=.4).copy(); q = ImageDraw.Draw(g); q.rectangle([30, 32, 31, 34], fill=(20, 10, 30, 255)); q.rectangle([36, 32, 37, 34], fill=(20, 10, 30, 255)); g = g.crop(g.getbbox()); g = g.resize((int(g.width*k[0]), int(g.height*k[1])), 0); px = im.load(); ox, oy = cx - g.width//2 + (3 if kind == 'fun' else 0), (86 if kind != 'round' else 64) - g.height
    for y in range(g.height):
        for x in range(g.width):
            c = g.getpixel((x, y)); X, Y = ox + x, oy + y
            if c[3] and 0 <= X < 48 and 0 <= Y < 96 and ins(X, Y, 5): px[X, Y] = tuple(int(v*.72 + w*.28) for v, w in zip(c[:3], (190, 220, 245))) + (255,)
    if kind != 'round': p = Sculpt(28, 14); p.part('c', 3); p.ell([8, 2, 18, 12], 'g'); p.limb([(8, 8, 3), (1, 11, 2)], 'g'); p.limb([(18, 8, 3), (25, 11, 2)], 'g'); put(im, p.render({'g': 'gold'}, ambient=.3), cx, 14); d = ImageDraw.Draw(im); d.rectangle([4, 87, 44, 94], fill=rgba(BRASS, 2)); d.line([(4, 87), (44, 87)], fill=rgba(BRASS, 4))
    return outline(im)


def polish():
    im, d = canvas(48, 34); fill(im, (2, 8, 28, 33), lambda x, y: None if abs(x - 15) > 12 - (y - 8)*.12 else tone(STEEL, .85 - (x - 3)*.02 + (.2 if y in (9, 20) else 0), x, y, .3)); [d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=rgba(WHITE, 3)) or d.point([(x - 1, y - 2)], fill=rgba(WHITE, 4)) for x, y in ((9, 8), (16, 5), (22, 8), (13, 10))]; p = Sculpt(22, 12); p.part('c', 4); p.poly([(0, 10), (4, 2), (10, 5), (16, 0), (20, 10)], 'c'); put(im, p.render({'c': PINK}, ambient=.34), 38, 33); return outline(im)


# ---------------------------------------------------------------- Conjuring Hall
def orb():
    """The crystal ball everyone conjures at: something small and pleased is forming in it. 58 wide."""
    im, d = canvas(66, 80); cx, cy, r = 33, 27, 26
    fill(im, (0, 0, 66, 56), lambda x, y: (lambda q, a: None if q > r else tone(VIOL, .62 - (x + y - 60)*.009 + .16*math.sin(a*3 + q*.32) + (.25 if q > r - 2 else 0), x, y, .5))(math.hypot(x - cx, y - cy), math.atan2(y - cy, x - cx)))
    d.ellipse([26, 24, 41, 38], fill=(44, 34, 74, 255)); [d.ellipse([x - 3, 27, x + 2, 32], fill=(255, 255, 255, 255)) or d.rectangle([x - 1, 29, x, 31], fill=DARK) for x in (31, 38)]; [d.line([(x, 38), (x, 40)], fill=(44, 34, 74, 255)) for x in (30, 36)]
    d.ellipse([15, 9, 23, 15], fill=(255, 246, 255, 255)); d.rectangle([13, 18, 14, 20], fill=(255, 246, 255, 255)); [star(d, x, y, 2.6, (255, 240, 190, 255)) for x, y in ((46, 16), (20, 38), (45, 40), (34, 10))]
    p = Sculpt(50, 34); p.part('c', 4); p.ell([4, 0, 40, 10], 'g'); p.part('s', 3); p.limb([(22, 8, 5), (22, 20, 3), (22, 26, 6)], 'g'); p.part('f', 3); [p.limb([(22, 25, 3), (x, 30, 3)], 'g') for x in (4, 40, 22)]; s = p.render({'g': 'gold'}, ambient=.3); s = s.crop(s.getbbox()); im2 = Image.new('RGBA', im.size); im2.alpha_composite(s, (33 - s.width//2, 79 - s.height)); im2.alpha_composite(im); return outline(im2)


def tome():
    """A spell book on a stone lectern, open at the good part. 54 wide."""
    im, d = canvas(62, 66)
    fill(im, (20, 28, 42, 60), lambda x, y: tone(FIELD, .75 - (x - 20)*.018, x, y, .35)); fill(im, (12, 56, 50, 65), lambda x, y: tone(FIELD, (.95 if y < 58 else .6) - (x - 12)*.006, x, y, .3)); fill(im, (8, 24, 54, 31), lambda x, y: tone(FIELD, (.95 if y < 26 else .6) - (x - 8)*.005, x, y, .3))
    d.polygon([(2, 14), (31, 20), (60, 14), (60, 24), (31, 29), (2, 24)], fill=rgba(M['plum'], 2)); d.polygon([(4, 8), (18, 7), (31, 17), (31, 26), (18, 20), (4, 21)], fill=rgba(CREAM, 4)); d.polygon([(58, 8), (44, 7), (31, 17), (31, 26), (44, 20), (58, 21)], fill=rgba(CREAM, 3)); [d.line([(7, 11 + i*3), (17, 10 + i*3), (26, 16 + i*3)], fill=rgba(LINEN, 1)) for i in range(3)]; star(d, 46, 14, 4, rgba(VIOL, 2)); d.line([(31, 17), (31, 27)], fill=rgba(LINEN, 1)); d.polygon([(33, 26), (37, 25), (37, 36), (35, 34), (33, 36)], fill=rgba(M['red'], 3)); return outline(im)


def candles():
    """A crowd of candles that have been at it all night. 44 wide."""
    im, d = canvas(50, 52)
    for x, h, w in ((25, 34, 5), (10, 20, 4), (40, 24, 4), (17, 28, 3), (33, 16, 4), (4, 10, 3), (46, 12, 3)):
        fill(im, (x - w, 50 - h, x + w + 1, 51), lambda X, Y: tone(CREAM, .9 - (X - x)/w*.24 - (.0 if Y > 53 - h else -.1), X, Y, .3)); d.rectangle([x - w, 50 - h, x - w + 1, 50 - h//2], fill=rgba(CREAM, 4)); d.line([(x, 49 - h), (x, 47 - h)], fill=DARK); d.ellipse([x - 2, 40 - h, x + 2, 47 - h], fill=(255, 178, 66, 255)); d.rectangle([x, 42 - h, x, 46 - h], fill=(255, 250, 200, 255))
    return outline(im)


# ---------------------------------------------------------------- Workshop
def gear(r, c, teeth=10, hole=.3):
    im, d = canvas(r*2 + 6, r*2 + 6); m = r + 2
    fill(im, (0, 0, r*2 + 6, r*2 + 6), lambda x, y: (lambda q, a: None if q > r*(1 if (a*teeth/(2*math.pi)) % 1 < .5 else .82) or q < r*hole else tone(c, .7 - (x + y - 2*m)/r*.16 + (.18 if q > r*.72 else 0) - (.22 if r*.58 < q < r*.68 else 0), x, y, .3))(math.hypot(x - m, y - m), math.atan2(y - m, x - m) + 9)); return outline(im)


def machine():
    """The gadget: gears, a bellows of steam, a hand that pours tea, no known purpose. 92 wide."""
    im, d = canvas(102, 104)
    for x, w in ((20, 9), (80, 7)): fill(im, (x, 6, x + w, 50), lambda X, Y: tone(COPPER, .85 - (X - x)*.07 + (.2 if Y in (12, 30) else 0), X, Y, .3))
    d.pieslice([14, 0, 34, 14], 180, 360, fill=rgba(COPPER, 3)); fill(im, (6, 44, 96, 98), lambda x, y: tone(M['teal'], .74 - (x - 6)*.003 - (.3 if x in (7, 94) or y in (45, 96) else 0) + (.2 if y == 44 else 0), x, y, .3)); [d.point([(x, y), (x + 1, y)], fill=rgba(BRASS, 4)) for x in range(10, 94, 9) for y in (48, 94)]
    paste(im, gear(19, BRASS, 12), 8, 50); paste(im, gear(12, COPPER, 9), 42, 46); paste(im, gear(9, STEEL, 8), 38, 72)
    d.ellipse([62, 52, 86, 76], fill=rgba(BRASS, 2)); d.ellipse([64, 54, 84, 74], fill=rgba(CREAM, 4)); [d.line([(74 + 8*math.cos(a), 64 + 8*math.sin(a)), (74 + 9*math.cos(a), 64 + 9*math.sin(a))], fill=DARK) for a in [i*math.pi/6 for i in range(12)]]; d.line([(74, 64), (80, 59)], fill=rgba(M['red'], 3), width=2)
    for x, c in ((60, M['red']), (70, CABB), (80, STRAW)): d.ellipse([x, 82, x + 6, 88], fill=rgba(c, 3)); d.point([(x + 2, 83)], fill=(255, 255, 255, 255))
    tube(im, (52, 44), (52, 26), 2.4, 2.4, STEEL); tube(im, (52, 26), (66, 18), 2.2, 2.2, STEEL); put(im, R.teapot('red'), 62, 30); fill(im, (2, 98, 100, 103), lambda x, y: tone(WALNUT, .8 - (y - 98)*.1, x, y, .3)); return outline(im)


def bench():
    """The workbench: a vice, a saw, half a clockwork goose. 78 wide."""
    im, d = canvas(88, 60)
    fill(im, (0, 26, 88, 32), lambda x, y: tone(HONEY, .95 - (y - 26)*.14 - x*.002 - (.2 if (x*5 + y) % 29 == 0 else 0), x, y, .3)); [fill(im, (x, 32, x + 7, 59), lambda X, y: tone(OAK, .75 - (X - x)*.07, X, y, .3)) for x in (4, 77)]; fill(im, (11, 44, 77, 48), lambda x, y: tone(OAK, .85 - (y - 44)*.15, x, y, .3)); put(im, parcel(20, 9), 26, 44); put(im, gear(6, BRASS, 8), 56, 44)
    g = goose(); put(im, g, 58, 27); d = ImageDraw.Draw(im); paste(im, gear(6, BRASS, 8, .25), 56, 12); d.line([(74, 14), (82, 10)], fill=rgba(BRASS, 3), width=2); d.ellipse([80, 6, 86, 13], outline=rgba(BRASS, 4))
    d.rectangle([6, 14, 12, 26], fill=rgba(M['red'], 2)); d.rectangle([18, 14, 23, 26], fill=rgba(M['red'], 3)); d.rectangle([4, 19, 27, 21], fill=rgba(STEEL, 3)); d.polygon([(28, 25), (46, 20), (46, 25)], fill=rgba(STEEL, 3)); return outline(im)


def cogs():
    im, d = canvas(56, 40); paste(im, gear(15, COPPER, 11), 0, 6); paste(im, gear(11, STEEL, 9), 26, 13); paste(im, gear(7, BRASS, 8), 20, 0); paste(im, gear(5, BRASS, 7), 45, 26); return outline(im)


# ---------------------------------------------------------------- Scriptorium
def writing():
    """A writing desk with a page on it that is mostly gold leaf and one snail. 52 wide."""
    im, d = canvas(60, 72)
    fill(im, (6, 40, 54, 70), lambda x, y: tone(OAK, .7 - (x - 6)*.005 - (.25 if x in (12, 48) or y in (46, 64) else 0) + (.15 if x in (13, 49) else 0), x, y, .3)); d.polygon([(2, 40), (8, 14), (52, 14), (58, 40)], fill=rgba(HONEY, 3)); d.line([(8, 14), (52, 14)], fill=rgba(HONEY, 4)); fill(im, (1, 39, 59, 44), lambda x, y: tone(HONEY, .8 - (y - 39)*.15, x, y, .3))
    d.polygon([(16, 37), (20, 17), (42, 17), (45, 37)], fill=rgba(CREAM, 4)); d.rectangle([21, 19, 28, 26], fill=rgba(M['red'], 3)); star(d, 24.5, 22.5, 3, rgba(STRAW, 3)); [d.line([(31, y), (40, y)], fill=rgba(WALNUT, 2)) for y in (20, 23, 26)]; [d.line([(20, y), (41, y)], fill=rgba(WALNUT, 2)) for y in (29, 32)]; d.line([(18, 35), (43, 35)], fill=rgba(CABB, 2)); d.ellipse([33, 31, 37, 35], fill=rgba(PUMP, 3))
    d.rectangle([50, 8, 56, 14], fill=rgba(NIGHT, 2)); d.line([(53, 8), (57, 0)], fill=rgba(WHITE, 3), width=2); d.rectangle([4, 8, 7, 14], fill=rgba(CREAM, 4)); d.ellipse([4, 2, 7, 7], fill=(255, 190, 80, 255)); return outline(im)


def great_book():
    """The book that is too big to put away. 62 wide."""
    im, d = canvas(70, 86); C = hsramp('#8c2c3c', 5, .8, .4)
    fill(im, (4, 2, 62, 80), lambda x, y: tone(C, .74 - (x - 4)*.005 - (y - 2)*.001 - (.3 if x in (12, 13) else 0), x, y, .3)); fill(im, (60, 5, 67, 82), lambda x, y: tone(CREAM, .85 - (.25 if y % 3 == 0 else 0), x, y, .3)); fill(im, (6, 79, 66, 84), lambda x, y: tone(CREAM, .8 - (.25 if x % 3 == 0 else 0), x, y, .3))
    for x, y in ((14, 2), (54, 2), (14, 72), (54, 72)): d.rectangle([x, y, x + 7, y + 7], fill=rgba(BRASS, 3)); d.rectangle([x + 2, y + 2, x + 4, y + 4], fill=rgba(BRASS, 4))
    d.ellipse([22, 22, 54, 56], outline=rgba(BRASS, 3), width=3); star(d, 38, 39, 12, rgba(BRASS, 4)); d.ellipse([34, 35, 42, 43], fill=rgba(SKY, 3)); [d.rectangle([x, 63, x + 4, 65], fill=rgba(BRASS, 3)) for x in (24, 31, 38, 45)]; fill(im, (58, 34, 69, 42), lambda x, y: tone(BRASS, .85 - (y - 34)*.07, x, y)); return outline(im)


def pages():
    """Pages hung up to dry. 70 wide."""
    im, d = canvas(78, 34); [d.point([(x, 2 + round(4*math.sin(x/77*math.pi)))], fill=rgba(LINEN, 3)) for x in range(78)]
    for i, x in enumerate((4, 23, 42, 61)):
        y = 5 + (3 if i in (1, 2) else 0); d.rectangle([x, y, x + 13, y + 20], fill=rgba(CREAM, 4)); d.line([(x + 13, y), (x + 13, y + 20)], fill=rgba(CREAM, 2)); d.rectangle([x + 2, y + 2, x + 6, y + 6], fill=rgba((M['red'], NIGHT, CABB, M['plum'])[i], 3)); [d.line([(x + 2, q), (x + 11, q)], fill=rgba(LINEN, 1)) for q in range(y + 9, y + 19, 3)]; d.rectangle([x + 6, y - 2, x + 7, y + 1], fill=rgba(HONEY, 3))
    return outline(im)


def inks():
    im, d = canvas(54, 40)
    for x, c, h in ((8, M['red'], 13), (24, NIGHT, 17), (40, CABB, 12)): fill(im, (x - 7, 39 - h, x + 8, 39), lambda X, Y: tone(c, .85 - (X - x)*.03 - (Y - 39 + h)*.02, X, Y, .3)); d.rectangle([x - 3, 35 - h, x + 3, 39 - h], fill=rgba(WALNUT, 2)); d.rectangle([x - 4, 43 - h, x + 4, 48 - h], fill=rgba(CREAM, 4))
    [d.line([(a, 20), (b, 1)], fill=rgba(c, 3), width=3) for a, b, c in ((23, 30, WHITE), (26, 40, PINK))]; return outline(im)


# ---------------------------------------------------------------- Alchemy Lab
def still():
    """The still: two flasks, a very long way round, one drip an hour. 100 wide."""
    im, d = canvas(110, 86)
    fill(im, (0, 58, 110, 63), lambda x, y: tone(HONEY, .92 - (y - 58)*.16 - x*.001, x, y, .3)); [fill(im, (x, 63, x + 6, 85), lambda X, y: tone(OAK, .75 - (X - x)*.08, X, y, .3)) for x in (4, 100)]; fill(im, (10, 74, 100, 77), lambda x, y: tone(OAK, .7, x, y, .3)); put(im, R.jar(M['red'], 9), 24, 74); put(im, R.jar(CABB, 11), 36, 74); put(im, R.books([('#3a62b8', 15, 3), ('#a83040', 12, 3)]), 74, 75)
    glass(im, 20, 47, 13, CABB, 6, 3, .55); d.rectangle([12, 47, 28, 49], fill=rgba(IRON, 3)); d.line([(12, 49), (10, 57)], fill=rgba(IRON, 3), width=2); d.line([(28, 49), (30, 57)], fill=rgba(IRON, 3), width=2); d.polygon([(16, 57), (20, 50), (24, 57)], fill=(255, 150, 50, 255)); d.polygon([(18, 57), (20, 53), (22, 57)], fill=(255, 240, 150, 255))
    pts = [(20, 14), (20, 6), (34, 4), (44, 12)]; d.line(pts, fill=rgba(SKY, 4), width=3, joint='curve')
    for i in range(5): d.arc([40 + i*6, 8 + i*5, 56 + i*6, 24 + i*5], 0, 360, fill=rgba(SKY, 3 + i % 2), width=2)
    d.line([(80, 38), (86, 34), (90, 40)], fill=rgba(SKY, 4), width=2); glass(im, 91, 57, 9, PINK, 3, 3, .5); glass(im, 52, 57, 7, STRAW, 4, 2, .6); glass(im, 68, 57, 5, VIOL, 5, 2, .5); d = ImageDraw.Draw(im); [d.ellipse([x, y, x + 2, y + 2], fill=rgba(CABB, 4)) for x, y in ((15, 40), (23, 37), (19, 33))]; return outline(im)


def cauldron():
    """The big one, bubbling over in green. 60 wide."""
    im, d = canvas(70, 66); rng = random.Random(2); p = Sculpt(66, 54); p.part('p', 10); p.ell([4, 6, 58, 50], 'i'); p.part('f', 3); [p.limb([(x, 46, 4), (x + e, 52, 3)], 'i') for x, e in ((16, -4), (46, 4))]; p.part('r', 2); p.rect([2, 8, 60, 13], 'i'); im.alpha_composite(p.render({'i': BLACK}, ambient=.34).crop((19, 19, 85, 73)), (3, 11)); d.ellipse([7, 14, 62, 24], fill=rgba(GLOW, 2)); d.ellipse([10, 15, 58, 21], fill=rgba(GLOW, 3))
    for i in range(18): x = rng.uniform(12, 58); r = rng.uniform(2, 5.5); y = 17 - rng.random()*8; d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(GLOW, 2)); d.ellipse([x - r + 1, y - r + 1, x + r - 1, y + r - 1], fill=rgba(GLOW, 3)); d.point([(x - 1, y - r + 2)], fill=(255, 255, 255, 255))
    [d.line([(x, 22), (x, 22 + h)], fill=rgba(GLOW, 3), width=3) for x, h in ((14, 9), (20, 5), (50, 12))]; tube(im, (44, 16), (58, 0), 1.6, 1.6, OAK); return outline(im)


def croc():
    """A stuffed crocodile on two strings: no alchemist can work without one. 72 wide."""
    im, d = canvas(82, 34); [d.line([(x, 0), (x, 12)], fill=rgba(LINEN, 2)) for x in (24, 54)]; p = Sculpt(82, 26); p.part('t', 4); p.limb([(48, 9, 6), (64, 11, 4), (80, 6, 1.4)], 'g'); p.part('b', 6); p.limb([(26, 10, 6), (50, 10, 7)], 'g'); p.part('u', 2); p.ell([24, 12, 54, 19], 'y'); p.part('h', 4); p.limb([(24, 9, 5), (14, 10, 4), (3, 12, 2.6)], 'g'); p.part('l', 2); [p.limb([(x, 15, 3), (x - 3, 21, 2)], 'g') for x in (30, 50)]; [p.poly([(x, 4), (x + 3, -1), (x + 5, 4)], 'g') for x in range(28, 70, 7)]
    im.alpha_composite(p.render({'g': CABB, 'y': STRAW}, ambient=.34).crop((19, 17, 101, 45)), (0, 6)); d = ImageDraw.Draw(im); d.rectangle([18, 11, 21, 14], fill=(255, 255, 255, 255)); d.rectangle([19, 12, 20, 14], fill=DARK); [d.point([(x, 19)], fill=(255, 255, 255, 255)) for x in range(4, 18, 2)]; d.line([(56, 20), (60, 23)], fill=rgba(M['red'], 3)); return outline(im)


def potions(seed):
    im, d = canvas(48, 24); rng = random.Random(seed); C = [CABB, PINK, STRAW, VIOL, GLOW, PUMP, SKY]; x = 5
    while x < 43: r = rng.randint(3, 5); glass(im, x, 23, r, rng.choice(C), rng.randint(2, 6), 1, rng.uniform(.45, .8)); x += r*2 + 2 + rng.randint(0, 1)
    return outline(im)


def crate():
    im, d = canvas(54, 46); [glass(im, x, 28, 6, c, n, 2, .6) for x, c, n in ((11, PINK, 6), (26, GLOW, 9), (41, STRAW, 5))]; fill(im, (1, 22, 53, 45), lambda x, y: tone(OAK, .8 - ((y - 22) % 8)*.05 - x*.004 - (.28 if (y - 22) % 8 == 7 else 0), x, y, .3)); [d.rectangle([x, 22, x + 3, 45], fill=rgba(HONEY, 3)) for x in (1, 49)]; d.rectangle([19, 28, 35, 38], fill=rgba(CREAM, 4)); d.line([(27, 30), (27, 34)], fill=rgba(M['red'], 3), width=2); d.rectangle([27, 36, 28, 37], fill=rgba(M['red'], 3)); return outline(im)


# ---------------------------------------------------------------- Music Room
def organ():
    """The pipe organ. 96 wide."""
    im, d = canvas(106, 122)
    for i in range(11):
        u = abs(i - 5); x = 6 + i*8.7; top = 6 + (5 - u)*-1 + u*u*1.1 + (4 if i % 2 else 0); fill(im, (int(x), int(top), int(x) + 8, 74), lambda X, y: tone(BRASS, .92 - abs(X - x - 2.4)*.13 - (.4 if 60 < y < 66 and abs(X - x - 3.5) < 2 else 0), X, y, .25))
        d.ellipse([x, top - 2, x + 7, top + 2], fill=rgba(BRASS, 1))
    fill(im, (2, 72, 104, 119), lambda x, y: tone(MAHOG, .66 - (x - 2)*.002 - (.25 if y in (80, 116) or x in (10, 95) else 0) + (.2 if y < 75 else 0), x, y, .3)); fill(im, (0, 34, 6, 119), lambda x, y: tone(MAHOG, .8 - x*.06, x, y, .3)); fill(im, (100, 34, 106, 119), lambda x, y: tone(MAHOG, .6 - (x - 100)*.06, x, y, .3)); [d.ellipse([x - 5, 26, x + 5, 35], fill=rgba(BRASS, 3)) for x in (4, 102)]
    for k, y in enumerate((84, 90)): d.rectangle([22 - k*2, y, 84 + k*2, y + 4], fill=(252, 248, 236, 255)); [d.line([(x, y), (x, y + 4)], fill=(150, 140, 150, 255)) for x in range(24 - k*2, 84 + k*2, 4)]; [d.rectangle([x, y, x + 1, y + 2], fill=DARK) for x in range(26 - k*2, 82 + k*2, 4) if (x//4) % 7 not in (2, 6)]
    fill(im, (16, 95, 90, 99), lambda x, y: tone(MAHOG, .9 - (y - 95)*.18, x, y, .3)); [d.ellipse([x, 86, x + 3, 89], fill=rgba(BRASS, 4)) for x in (13, 17, 87, 91)]; d.polygon([(40, 82), (66, 82), (64, 72), (42, 72)], fill=rgba(CREAM, 4)); [d.line([(44, y), (62, y)], fill=rgba(LINEN, 1)) for y in (74, 77, 80)]; [d.rectangle([x, 104, x + 5, 114], fill=rgba(WALNUT, 1)) for x in range(30, 74, 8)]; return outline(im)


def drums():
    """Kettle drums, a pair. 54 wide."""
    im, d = canvas(62, 46)
    for x, r in ((17, 16), (44, 14)): fill(im, (x - r, 8, x + r + 1, 44), lambda X, Y: None if math.hypot((X - x)/r, (Y - 14)/24) > 1 or Y < 12 else tone(COPPER, .85 - (X - x)/r*.32 - (Y - 12)*.008 + (.2 if -.6 < (X - x)/r < -.4 else 0), X, Y, .35)); d.ellipse([x - r, 6, x + r, 16], fill=rgba(CREAM, 3)); d.arc([x - r, 7, x + r, 18], 0, 180, fill=rgba(IRON, 3), width=2); d.line([(x - 8, 34), (x - 11, 45)], fill=rgba(IRON, 3), width=2); d.line([(x + 8, 34), (x + 11, 45)], fill=rgba(IRON, 3), width=2)
    for a, b in (((20, 10), (34, 1)), ((38, 10), (52, 0))): d.line([a, b], fill=rgba(HONEY, 3)); d.ellipse([a[0] - 3, a[1] - 3, a[0] + 2, a[1] + 1], fill=rgba(M['red'], 3))
    return outline(im)


def tuba():
    im, d = canvas(46, 64); p = Sculpt(46, 64); p.part('c', 4); p.limb([(14, 20, 3), (12, 48, 4), (20, 57, 4), (30, 54, 4), (32, 34, 5), (28, 16, 7)], 'g'); p.part('v', 2); [p.rect([x, 26, x + 3, 42], 'g') for x in (17, 21, 25)]; p.part('b', 5); p.poly([(10, 2), (44, 2), (36, 18), (22, 18)], 'g'); p.part('i', 2); p.ell([9, -2, 45, 7], 'd'); im.alpha_composite(p.render({'g': 'gold', 'd': BRASS}, ambient=.3).crop((19, 16, 65, 80)), (0, 0)); return outline(im)


def case():
    im, d = canvas(60, 38); p = Sculpt(56, 24); p.part('c', 5); p.limb([(12, 13, 10), (30, 13, 7), (44, 13, 8)], 'k'); put(im, p.render({'k': MAHOG}, ambient=.3), 30, 37); d = ImageDraw.Draw(im); [d.rectangle([x, 24, x + 3, 27], fill=rgba(BRASS, 3)) for x in (16, 40)]; d.polygon([(20, 14), (38, 10), (40, 0), (22, 3)], fill=rgba(CREAM, 4)); [d.line([(23, 6 + i*3), (37, 3 + i*3)], fill=rgba(LINEN, 1)) for i in range(3)]; return outline(im)


# ---------------------------------------------------------------- Tea Room
def big_pot():
    """The pot. A ladder goes up to the lid. 108 wide."""
    im, d = canvas(120, 92); p = Sculpt(120, 92); C = 'c'
    p.part('h', 4); p.limb([(86, 30, 5), (104, 34, 5), (106, 54, 5), (88, 66, 5)], C); p.part('s', 5); p.limb([(34, 60, 9), (18, 48, 6), (10, 28, 4.4)], C); p.part('b', 16); p.ell([26, 20, 94, 84], C); p.part('l', 5); p.ell([36, 14, 84, 32], C); p.part('k', 4); p.ell([54, 3, 66, 15], 'g'); p.part('f', 3); p.rect([40, 82, 80, 87], 'g')
    im.alpha_composite(p.render({'c': ramp('#7a1c48', '#b83468', '#ec6890', '#ffa4b8', '#ffe4e4'), 'g': 'gold'}, ambient=.32).crop((19, 19, 139, 111)), (0, 0)); d = ImageDraw.Draw(im)
    for x, y, r in ((44, 52, 6), (62, 44, 5), (76, 56, 6), (56, 66, 5), (72, 72, 4)):
        for a in range(5): d.ellipse([x + r*.7*math.cos(a*1.257) - r*.42, y + r*.7*math.sin(a*1.257) - r*.42, x + r*.7*math.cos(a*1.257) + r*.42, y + r*.7*math.sin(a*1.257) + r*.42], fill=rgba(WHITE, 4))
        d.ellipse([x - 2, y - 2, x + 1, y + 1], fill=rgba(STRAW, 3))
    d.arc([36, 26, 84, 38], 10, 170, fill=rgba(BRASS, 4), width=2); [d.rectangle([x, 34, x + 1, 90], fill=rgba(HONEY, 3)) for x in (86, 96)]; [d.rectangle([86, y, 97, y + 1], fill=rgba(HONEY, 4)) for y in range(38, 90, 7)]; return outline(im)


def tea_table():
    """Tea for a dozen: cloth, cakes, a queue of cups. 78 wide."""
    im, d = canvas(88, 54)
    fill(im, (0, 22, 88, 53), lambda x, y: tone(CREAM if ((x // 6) + (y // 6)) % 2 else ramp('#6a5a94', '#9888c4', '#c4b8e8', '#e4dcf8', '#ffffff'), (.92 if y < 27 else .68 + .15*math.sin(x*.55)) - x*.0016, x, y, .25) if y < 48 + 3*math.sin(x*.4) else None)
    for y, w in ((21, 13), (12, 9), (5, 5)): d.line([(44 - w, y), (44 + w, y)], fill=rgba(WHITE, 4), width=2); [d.rectangle([x, y - 4, x + 3, y - 1], fill=rgba((PINK, STRAW, M['red'], CABB)[(x + y) % 4], 3)) or d.point([(x + 1, y - 5)], fill=rgba(M['red'], 3)) for x in range(44 - w + 1, 44 + w - 3, 5)]
    d.line([(44, 0), (44, 21)], fill=rgba(BRASS, 3)); put(im, R.teapot('teal'), 16, 24); [put(im, R.cup(), x, 24) for x in (28, 60, 69, 78)]; return outline(im)


def cakes():
    im, d = canvas(50, 44); fill(im, (4, 12, 44, 32), lambda x, y: tone(PINK if y < 17 + 2*math.sin(x*.9) else CREAM if 22 < y < 25 else CRUST, .85 - (x - 4)*.007, x, y, .3) if not (28 < x < 44 and y < 32 and (x - 28) > (32 - y)*.0 + 9) else tone(CRUST, .5, x, y, .4) if y > 14 else None); [d.ellipse([x - 3, 7, x + 2, 12], fill=rgba(M['red'], 3)) for x in (9, 18, 27)]; fill(im, (0, 32, 50, 35), lambda x, y: tone(CHINA, .95 - (y - 32)*.2, x, y)); fill(im, (20, 35, 30, 43), lambda x, y: tone(CHINA, .8 - (x - 20)*.03, x, y)); return outline(im)


# ---------------------------------------------------------------- Game Room
def piece(kind, dark=False):
    """Chess pieces the size of players. 34 wide."""
    im, d = canvas(42, 74); C = {'c': NIGHT if dark else CREAM}; p = Sculpt(40, 74); p.part('f', 3); p.ell([2, 60, 36, 71], 'c'); p.rect([4, 60, 34, 66], 'c'); p.part('b', 5)
    if kind == 'knight': p.poly([(10, 60), (30, 60), (31, 34), (26, 14), (20, 6), (17, 12), (4, 24), (3, 31), (10, 33), (17, 30), (12, 44)], 'c'); p.part('m', 2); p.limb([(20, 7, 2), (29, 18, 3), (32, 36, 3)], 'c'); [p.mark([(24 + i, 12 + i*6), (32, 14 + i*6)], -2) for i in range(4)]
    if kind == 'rook': p.poly([(11, 60), (27, 60), (26, 26), (12, 26)], 'c'); p.part('t', 3); p.rect([7, 14, 31, 27], 'c'); [p.rect([x, 8, x + 5, 15], 'c') for x in (7, 16, 26)]
    if kind == 'queen': p.poly([(11, 60), (27, 60), (23, 28), (15, 28)], 'c'); p.part('t', 3); p.poly([(9, 27), (29, 27), (34, 8), (26, 17), (19, 5), (12, 17), (4, 8)], 'c'); p.part('o', 2); [p.ell([x - 2, y - 2, x + 2, y + 2], 'g') for x, y in ((4, 7), (19, 4), (34, 7))]
    s = p.render({**C, 'g': 'gold'}, ambient=.34); im.alpha_composite(s.crop((18, 18, 60, 92)), (0, 0)); d = ImageDraw.Draw(im)
    if kind == 'knight': d.rectangle([14, 20, 16, 22], fill=rgba(M['red'], 3) if dark else DARK)
    return outline(im)


def cards():
    """A round card table. Someone has an ace up a sleeve that is not there. 60 wide."""
    im, d = canvas(68, 46); fill(im, (0, 10, 68, 26), lambda x, y: (lambda q: None if q > 1 else tone(CABB, .62 - (x - 34)*.003, x, y, .4) if q < .82 else tone(OAK, .85 - (x - 34)*.004, x, y, .3))(math.hypot((x - 34)/33.5, (y - 17)/7.5))); fill(im, (1, 18, 67, 29), lambda x, y: tone(OAK, .5, x, y, .3) if im.getpixel((x, y))[3] == 0 and math.hypot((x - 34)/33.5, (y - 21)/7.5) < 1 else None); fill(im, (30, 27, 38, 42), lambda x, y: tone(OAK, .7 - (x - 30)*.06, x, y, .3)); fill(im, (18, 41, 50, 45), lambda x, y: tone(OAK, .8 - (y - 41)*.15, x, y, .3))
    for x, y, c in ((14, 16, M['red']), (22, 19, DARK), (44, 14, M['red']), (50, 18, DARK)): d.polygon([(x, y), (x + 5, y - 2), (x + 7, y + 1), (x + 2, y + 3)], fill=rgba(WHITE, 4)); d.point([(x + 3, y)], fill=rgba(c, 3) if not isinstance(c, tuple) or len(c) != 4 else c)
    for i, c in enumerate((M['red'], STRAW, SKY)): [d.rectangle([30 + i*5 - 2, 15 - k*2, 33 + i*5, 16 - k*2], fill=rgba(c, 3 + k % 2)) for k in range(3 + i % 2*2)]
    return outline(im)


def darts():
    im, d = canvas(46, 46)
    fill(im, (0, 0, 46, 46), lambda x, y: (lambda q, a: None if q > 22 else tone(WALNUT, .6, x, y) if q > 19 else rgba(M['red'], 3) if q < 2.6 else rgba(CABB, 3) if q < 5 else rgba((M['red'] if a % 2 else CABB) if 11 < q < 13 or q > 17 else (CREAM if a % 2 else BLACK), 3 if a % 2 or 11 < q < 13 or q > 17 else 1))(math.hypot(x - 22.5, y - 22.5), int((math.atan2(y - 22.5, x - 22.5) + math.pi)/(math.pi/8)))); [d.line([(x, y), (x + 8, y - 5)], fill=rgba(BRASS, 4), width=1) or d.polygon([(x + 7, y - 8), (x + 12, y - 8), (x + 9, y - 3)], fill=rgba(c, 3)) for x, y, c in ((23, 25, PINK), (30, 14, SKY))]; return outline(im)


def dice():
    im, d = canvas(52, 36)
    for x, y, s, c, n in ((2, 12, 21, M['red'], ((6, 6), (15, 15), (10, 10))), (27, 5, 19, CREAM, ((5, 5), (13, 5), (5, 13), (13, 13)))): fill(im, (x, y, x + s, y + s), lambda X, Y: tone(c, .8 - (X - x)*.012 - (Y - y)*.012 + (.15 if X == x or Y == y else 0), X, Y, .3)); d.polygon([(x + s, y), (x + s + 5, y - 4), (x + s + 5, y + s - 5), (x + s, y + s)], fill=rgba(c, 1)); d.polygon([(x, y), (x + 5, y - 4), (x + s + 5, y - 4), (x + s, y)], fill=rgba(c, 4)); [d.rectangle([x + a, y + b, x + a + 2, y + b + 2], fill=(255, 255, 255, 255) if c is not CREAM else DARK) for a, b in n]
    return outline(im)


# ---------------------------------------------------------------- Workout Room
def barbell():
    """A barbell nobody has moved since it was delivered, on its rack. 104 wide."""
    im, d = canvas(114, 66); [fill(im, (x, 20, x + 5, 65), lambda X, Y: tone(M['red'], .8 - (X - x)*.09, X, Y, .3)) for x in (30, 78)]; [fill(im, (x - 8, 61, x + 14, 65), lambda X, Y: tone(M['red'], .6, X, Y, .3)) for x in (30, 78)]; tube(im, (2, 22), (112, 22), 1.8, 1.8, STEEL)
    for x, r, c in ((10, 21, BLACK), (17, 17, M['teal']), (23, 12, STRAW), (98, 21, BLACK), (92, 17, M['teal']), (86, 12, STRAW)): fill(im, (x, 22 - r, x + 6, 23 + r), lambda X, Y: tone(c, .9 - (X - x)*.11 - abs(Y - 22)/r*.12, X, Y, .3) if abs(Y - 22) < r - (1 if X in (x, x + 5) else 0) else None)
    return outline(im)


def bag():
    """A punching bag with a face that has forgiven everybody. 26 wide."""
    im, d = canvas(34, 80); [d.point([(16, y), (17, y + 1)], fill=rgba(IRON, 4)) for y in range(0, 18, 2)]; fill(im, (3, 16, 31, 78), lambda x, y: None if abs(x - 17) > 13 - max(0, 20 - y)*1.2 - max(0, y - 73)*1.2 else tone(M['red'], .78 - (x - 4)*.018 - (.3 if y in (26, 66) else 0), x, y, .35)); d.rectangle([4, 27, 30, 29], fill=rgba(CREAM, 3)); [d.arc([x - 3, 40, x + 3, 46], 180, 360, fill=DARK, width=2) for x in (11, 22)]; d.arc([10, 46, 24, 56], 10, 170, fill=DARK, width=2); d.line([(25, 34), (30, 38)], fill=rgba(CREAM, 4), width=3); d.line([(25, 38), (30, 34)], fill=rgba(CREAM, 4), width=3); return outline(im)


def horse():
    """A vaulting horse, with a mane someone knitted for it. 54 wide."""
    im, d = canvas(66, 50); [fill(im, (x, 24, x + 5, 49), lambda X, Y: tone(OAK, .8 - (X - x)*.1, X, Y, .3)) for x in (14, 46)]; p = Sculpt(60, 30); p.part('b', 7); p.limb([(16, 16, 8), (50, 16, 8)], 'c'); p.part('n', 4); p.limb([(12, 16, 5), (7, 5, 4), (1, 8, 3)], 'k'); p.part('m', 2); p.limb([(10, -1, 2), (15, 8, 3)], 'r'); im.alpha_composite(p.render({'c': HONEY, 'k': LINEN, 'r': M['plum']}, ambient=.32).crop((13, 13, 79, 49)), (0, 2)); d = ImageDraw.Draw(im); d.rectangle([11, 12, 12, 13], fill=DARK); [d.rectangle([x, 10, x + 2, 18], fill=rgba(OAK, 2)) for x in (30, 44)]; return outline(im)


def small_weights():
    im, d = canvas(56, 30)
    for x, y, c in ((2, 14, M['red']), (20, 18, SKY), (36, 13, CABB)): d.rectangle([x + 4, y + 4, x + 13, y + 6], fill=rgba(STEEL, 3)); [fill(im, (a, y, a + 5, y + 11), lambda X, Y: tone(c, .85 - (X - a)*.08, X, Y, .3)) for a in (x, x + 12)]
    fill(im, (6, 2, 30, 13), lambda x, y: tone(CREAM if (x // 3) % 4 else M['red'], .85 - (y - 2)*.03, x, y, .3)); return outline(im)


# ---------------------------------------------------------------- Joke Shop
def jack():
    """A jack-in-the-box, out of the box, delighted. 66 wide."""
    im, d = canvas(78, 112)
    for i in range(7): y = 74 - i*5; d.arc([24, y - 4, 50, y + 5], 0, 360, fill=rgba(STEEL, 3 if i % 2 else 2), width=3)
    p = Sculpt(74, 60); p.part('c', 4); p.poly([(14, 36), (58, 36), (64, 46), (54, 42), (46, 50), (36, 43), (26, 50), (18, 42), (8, 46)], 'y'); p.part('h', 9); p.ell([18, 10, 54, 40], 's'); p.part('l', 4); p.limb([(26, 16, 7), (12, 10, 6), (6, 24, 3)], 'r'); p.part('q', 4); p.limb([(46, 16, 7), (60, 10, 6), (66, 24, 3)], 'g'); p.part('m', 4); p.limb([(36, 15, 8), (36, 2, 5), (40, -6, 3)], 'y'); p.part('b', 2); [p.ell([x - 3, y - 3, x + 3, y + 3], 'o') for x, y in ((6, 28), (66, 28), (41, -9))]; p.part('n', 3); p.ell([31, 23, 40, 31], 'r')
    im.alpha_composite(p.render({'y': STRAW, 's': ramp('#8a5a4a', '#c08c6c', '#ecc4a0', '#ffe2c8', '#fff4e8'), 'r': M['red'], 'g': CABB, 'o': 'gold'}, ambient=.36).crop((19, 6, 93, 79)), (2, 0)); d = ImageDraw.Draw(im)
    for x in (31, 47): d.ellipse([x - 4, 30, x + 3, 38], fill=(255, 255, 255, 255)); d.rectangle([x - 1, 33, x, 36], fill=DARK)
    d.chord([28, 38, 49, 52], 5, 175, fill=(130, 24, 48, 255)); d.rectangle([32, 45, 45, 46], fill=(255, 255, 255, 255))
    fill(im, (8, 78, 70, 111), lambda x, y: tone((M['red'], STRAW, M['teal'], M['plum'])[((x - 8)//16) % 4], .8 - (x - 8)*.004 - (y - 78)*.005, x, y, .3) if 82 < y < 107 else tone(BRASS, .8 - (y % 4)*.12, x, y, .3)); [star(d, 16 + i*16, 95, 5, rgba(CREAM, 4)) for i in range(4)]; d.line([(70, 96), (76, 96), (76, 88)], fill=rgba(BRASS, 4), width=2); return outline(im)


def pies():
    """The counter: custard pies, a rubber chicken, a tin that says NUTS. 72 wide."""
    im, d = canvas(82, 62); fill(im, (0, 26, 82, 31), lambda x, y: tone(HONEY, .95 - (y - 26)*.16, x, y, .3)); fill(im, (2, 31, 80, 61), lambda x, y: tone(PINK if ((x - 2)//10) % 2 else CREAM, .74 - x*.002 - (.3 if (x - 2) % 10 == 0 else 0), x, y, .3))
    for x in (12, 30): fill(im, (x - 9, 20, x + 9, 26), lambda X, Y: tone(CRUST, .8 - (Y - 20)*.07, X, Y, .3) if abs(X - x) < 9 - (Y - 20)*.6 else None); [d.ellipse([x + a - 4, 13 + abs(a)//3, x + a + 4, 20 + abs(a)//4], fill=rgba(WHITE, 3)) for a in (-5, 5, 0)]; d.ellipse([x - 2, 9, x + 2, 13], fill=rgba(M['red'], 3))
    fill(im, (44, 10, 57, 26), lambda x, y: tone(CABB, .85 - (x - 44)*.03, x, y, .3)); d.rectangle([44, 14, 56, 20], fill=rgba(CREAM, 4)); d.line([(46, 18), (48, 16), (50, 18), (52, 16), (54, 18)], fill=DARK); p = Sculpt(20, 24); p.part('b', 4); p.limb([(12, 18, 4), (9, 10, 3), (8, 4, 2.6)], 'y'); p.part('k', 1); p.poly([(5, 3), (0, 5), (5, 6)], 'k'); p.poly([(6, 1), (8, -2), (11, 1)], 'r'); p.part('l', 1); p.limb([(12, 20, 1.4), (17, 24, 1)], 'k'); put(im, p.render({'y': STRAW, 'k': BEAK, 'r': M['red']}, ambient=.36), 70, 27); return outline(im)


def peel():
    im, d = canvas(58, 32); p = Sculpt(30, 18); p.part('a', 3); [p.limb([(14, 4, 3), (x, 14, 3), (x + e, 16, 1.6)], 'y') for x, e in ((4, -4), (12, 0), (24, 5))]; p.limb([(14, 5, 2.4), (15, -1, 1.4)], 'k'); put(im, p.render({'y': STRAW, 'k': WALNUT}, ambient=.36), 16, 31); p = Sculpt(26, 16); p.part('w', 5); p.ell([0, 3, 19, 14], 'r'); p.part('n', 2); p.poly([(18, 6), (26, 3), (26, 13), (18, 10)], 'r'); put(im, p.render({'r': PINK}, ambient=.34), 44, 31); return outline(im)


# ---------------------------------------------------------------- Portrait Gallery
def portrait(kind):
    """A portrait in a gilt frame. The eyes do follow you."""
    W, H = {'wizard':(54, 70), 'goose':(46, 56), 'beast':(62, 48), 'minion':(32, 36)}[kind]; im, d = canvas(W, H); BG = {'wizard':hsramp('#3c5a48', 5), 'goose':hsramp('#7a3444', 5), 'beast':hsramp('#4a5a8c', 5), 'minion':hsramp('#b08a4c', 5)}[kind]
    fill(im, (0, 0, W, H), lambda x, y: (lambda e: tone(BRASS, .92 - (x/W + y/H)*.22 - (.3 if e in (2, 6) else 0) + (.12 if (x + y) % 6 < 2 and 3 <= e <= 5 else 0), x, y, .3) if e < 7 else tone(BG, .6 - math.hypot(x - W*.4, y - H*.4)/H*.5, x, y, .5))(min(x, y, W - 1 - x, H - 1 - y)))
    if kind == 'wizard':
        p = Sculpt(40, 56); p.part('r', 6); p.poly([(2, 54), (8, 36), (32, 36), (38, 54)], 'p'); p.part('f', 5); p.ell([11, 16, 29, 36], 's'); p.part('b', 4); p.poly([(10, 28), (30, 28), (26, 46), (20, 52), (14, 46)], 'w'); p.part('h', 4); p.ell([4, 14, 36, 21], 'p'); p.poly([(10, 17), (30, 17), (24, 0), (16, 2)], 'p'); s = p.render({'p': FUR, 's': HONEY, 'w': WHITE}, ambient=.36)
    elif kind == 'goose': s = goose()
    cl = Image.new('RGBA', (W, H)); q = ImageDraw.Draw(cl)
    if kind == 'wizard': b = s.crop(s.getbbox()); cl.alpha_composite(b, (W//2 - b.width//2, H - 7 - b.height)); [q.ellipse([x - 2, 31, x + 2, 35], fill=(255, 255, 255, 255)) or q.rectangle([x, 32, x + 1, 34], fill=DARK) for x in (22, 31)]
    if kind == 'goose': b = s.crop(s.getbbox()); cl.alpha_composite(b, (W//2 - b.width//2, H - 9 - b.height)); q.rectangle([W//2 - 11, 13, W//2 - 4, 15], fill=DARK); q.rectangle([W//2 - 10, 8, W//2 - 5, 13], fill=DARK)
    if kind == 'beast': q.ellipse([14, 12, 48, 44], fill=rgba(FUR, 2)); q.polygon([(16, 20), (12, 8), (24, 14)], fill=rgba(FUR, 3)); q.polygon([(46, 20), (50, 8), (38, 14)], fill=rgba(FUR, 1)); q.ellipse([21, 26, 41, 40], fill=rgba(BELLY, 3)); q.ellipse([28, 26, 34, 30], fill=rgba(PINK, 2)); [q.ellipse([x - 3, 19, x + 3, 25], fill=(255, 255, 255, 255)) or q.rectangle([x, 21, x + 1, 24], fill=DARK) for x in (24, 38)]; q.line([(27, 34), (31, 36), (35, 34)], fill=DARK)
    if kind == 'minion': q.ellipse([9, 11, 22, 25], fill=(48, 38, 78, 255)); [q.ellipse([x - 2, 14, x + 2, 19], fill=(255, 255, 255, 255)) or q.rectangle([x, 16, x + 1, 18], fill=DARK) for x in (13, 19)]; q.rectangle([10, 9, 21, 11], fill=rgba(M['red'], 3)); q.rectangle([13, 5, 18, 9], fill=rgba(M['red'], 2))
    px = im.load(); c = cl.load()
    for y in range(7, H - 7):
        for x in range(7, W - 7):
            if c[x, y][3]: px[x, y] = c[x, y]
    return outline(im)


def rope():
    """A velvet rope between brass posts. 70 wide."""
    im, d = canvas(80, 42); [d.line([(6 + t*66/40, 12 + 14*math.sin(t/40*math.pi)), (6 + t*66/40, 15 + 14*math.sin(t/40*math.pi))], fill=rgba(M['red'], 3 if t % 4 < 2 else 2), width=2) for t in range(41)]
    for x in (6, 73): fill(im, (x - 1, 8, x + 3, 38), lambda X, Y: tone(BRASS, .9 - (X - x + 1)*.18, X, Y)); d.ellipse([x - 3, 2, x + 4, 9], fill=rgba(BRASS, 3)); d.point([(x - 1, 4)], fill=(255, 255, 230, 255)); fill(im, (x - 6, 37, x + 8, 41), lambda X, Y: tone(BRASS, .85 - (Y - 37)*.16, X, Y))
    return outline(im)


def bust():
    """The founder, in marble, wearing somebody's scarf. 36 wide."""
    im, d = canvas(44, 82); fill(im, (6, 44, 38, 81), lambda x, y: tone(FIELD, (.95 if y < 47 or y in (76, 77) else .66) - (x - 6)*.008 - (.2 if y in (47, 75) else 0), x, y, .3)); p = Sculpt(40, 48); p.part('s', 5); p.poly([(4, 44), (10, 32), (28, 32), (34, 44)], 'm'); p.part('h', 6); p.ell([9, 10, 29, 32], 'm'); p.part('b', 4); p.poly([(9, 24), (29, 24), (24, 40), (19, 42), (14, 40)], 'm'); p.part('t', 4); p.ell([3, 9, 35, 16], 'm'); p.poly([(10, 12), (28, 12), (20, -4)], 'm'); p.part('c', 2); p.limb([(9, 34, 3), (19, 37, 3), (30, 34, 3)], 'r'); p.limb([(26, 36, 3), (29, 46, 2.4)], 'r'); im.alpha_composite(p.render({'m': WHITE, 'r': M['teal']}, ambient=.3).crop((17, 14, 61, 68)), (0, 0)); d = ImageDraw.Draw(im); [d.line([(x, 25), (x + 3, 25)], fill=rgba(WHITE, 0)) for x in (14, 22)]; return outline(im)


# ---------------------------------------------------------------- Hat Room
def big_hat():
    """The hat. Nobody knows whose head. 100 wide."""
    im, d = canvas(112, 112); p = Sculpt(112, 104); p.part('t', 12); p.poly([(26, 74), (86, 74), (74, 40), (66, 26), (82, 8), (58, 6), (44, 20), (34, 46)], 'h'); p.part('band', 4); p.poly([(26, 74), (86, 74), (82, 60), (30, 60)], 'g'); p.part('brim', 5); p.ell([2, 66, 108, 88], 'h'); p.part('bk', 2); p.rect([48, 58, 64, 74], 'y'); p.rect([52, 62, 60, 70], 'g')
    [p.mark(q, -2) for q in ([(66, 26), (56, 34)], [(74, 42), (52, 48)], [(36, 48), (52, 54)])]; im.alpha_composite(p.render({'h': FUR, 'g': M['red'], 'y': 'gold'}, ambient=.32).crop((19, 19, 131, 123)), (0, 0)); d = ImageDraw.Draw(im); [star(d, x, y, r, rgba(STRAW, 3)) for x, y, r in ((44, 48, 5), (62, 40, 4), (54, 20, 4), (70, 54, 4))]; fill(im, (48, 88, 64, 106), lambda x, y: tone(OAK, .8 - (x - 48)*.03, x, y, .3)); fill(im, (28, 105, 84, 111), lambda x, y: tone(OAK, .9 - (y - 105)*.12, x, y, .3)); return outline(im)


def hat_shelf(seed):
    """A length of shelf, all hats. 74 wide."""
    im, d = canvas(82, 28); C = [M['red'], CABB, FUR, M['teal'], PUMP, SKY, PINK, NIGHT]; [put(im, hat(C[(seed*3 + i*5) % 8]), 14 + i*27, 27) for i in range(3)]; return im


def boxes():
    im, d = canvas(52, 46)
    for x, y, w, h, c in ((4, 26, 40, 19, PINK), (9, 11, 30, 15, SKY)): fill(im, (x, y, x + w, y + h), lambda X, Y: tone(CREAM if ((X - x)//4) % 2 else c, .8 - (X - x)/w*.3, X, Y, .3)); fill(im, (x - 2, y - 2, x + w + 2, y + 3), lambda X, Y: tone(c, .9 - (Y - y + 2)*.1 - (X - x)/w*.2, X, Y, .3)); d.rectangle([x + w//2 - 1, y - 2, x + w//2 + 2, y + h - 1], fill=rgba(M['red'], 3))
    d.ellipse([15, 1, 23, 9], outline=rgba(M['red'], 3), width=2); d.ellipse([25, 1, 33, 9], outline=rgba(M['red'], 3), width=2); return outline(im)


# ---------------------------------------------------------------- Trophy Room
def big_cup():
    """First place. It is not clear in what. 82 wide."""
    im, d = canvas(92, 106); p = Sculpt(92, 84); p.part('h', 3); p.limb([(20, 12, 4), (4, 14, 4), (8, 36, 4), (26, 42, 4)], 'g'); p.limb([(70, 12, 4), (86, 14, 4), (82, 36, 4), (64, 42, 4)], 'g'); p.part('b', 12); p.poly([(16, 4), (74, 4), (72, 30), (60, 50), (45, 56), (30, 50), (18, 30)], 'g'); p.part('r', 3); p.ell([13, 0, 77, 10], 'g'); p.part('s', 4); p.limb([(45, 54, 5), (45, 66, 4), (45, 72, 6)], 'g'); p.part('f', 3); p.rect([26, 72, 64, 79], 'g'); im.alpha_composite(p.render({'g': 'gold'}, ambient=.3).crop((19, 19, 111, 103)), (0, 0)); d = ImageDraw.Draw(im)
    d.ellipse([17, 2, 73, 8], fill=rgba(BRASS, 1)); star(d, 45, 28, 13, rgba(BRASS, 1)); star(d, 44, 27, 13, rgba(BRASS, 4)); d.rectangle([22, 12, 24, 30], fill=(255, 250, 214, 255)); fill(im, (14, 80, 76, 105), lambda x, y: tone(MAHOG, (.95 if y < 84 else .62) - (x - 14)*.004, x, y, .3)); d.rectangle([30, 89, 60, 98], fill=rgba(BRASS, 3)); [d.rectangle([x, 92, x + 3, 95], fill=rgba(BRASS, 1)) for x in range(33, 57, 6)]; return outline(im)


def cup_small(c, w=16):
    im, d = canvas(24, 26); p = Sculpt(22, 24); p.part('h', 1); p.limb([(5, 5, 1.4), (1, 7, 1.4), (6, 12, 1.4)], 'g'); p.limb([(15, 5, 1.4), (20, 7, 1.4), (14, 12, 1.4)], 'g'); p.part('b', 4); p.poly([(4, 2), (16, 2), (14, 11), (10, 14), (6, 11)], 'g'); p.part('s', 1); p.rect([9, 13, 11, 18], 'g'); p.rect([5, 18, 15, 21], 'w'); return p.render({'g': c, 'w': WALNUT}, ambient=.32)


def case_():
    """A glass case, three shelves of cups and one second-place ribbon. 58 wide."""
    im, d = canvas(66, 90); fill(im, (0, 0, 66, 90), lambda x, y: tone(MAHOG, .72 - x*.003, x, y, .3) if x < 5 or x > 60 or y < 6 or y > 78 else tone(NIGHT, .42 - (y - 6)*.002, x, y, .4))
    for k, y in enumerate((29, 53, 77)): fill(im, (5, y, 61, y + 3), lambda x, Y: tone(HONEY, .85 - (Y - y)*.25, x, Y)); [put(im, cup_small((BRASS, STEEL, COPPER)[(k + i) % 3]), x, y) for i, x in enumerate((14, 33, 52)) if (k, i) != (1, 1)]
    d.ellipse([28, 36, 38, 46], fill=rgba(SKY, 3)); d.polygon([(30, 45), (28, 53), (33, 49), (38, 53), (36, 45)], fill=rgba(SKY, 2)); [d.line([(8 + a, 26), (24 + a, 8)], fill=(120, 150, 214, 255)) for a in (0, 3)]; d.rectangle([0, 0, 65, 2], fill=rgba(MAHOG, 4)); return outline(im)


def polishing():
    im, d = canvas(56, 40); s = cup_small(BRASS); s = s.crop(s.getbbox()); im.alpha_composite(s.resize((s.width*2 - 6, s.height*2 - 8), 0).crop((0, 0, 40, 38)), (2, 3)); p = Sculpt(22, 12); p.part('c', 4); p.poly([(0, 10), (4, 2), (10, 5), (16, 0), (20, 10)], 'c'); put(im, p.render({'c': SKY}, ambient=.34), 44, 39); return outline(im)


# ---------------------------------------------------------------- Rookery
def crow(kind):
    im, d = canvas(34, 32); p = Sculpt(34, 32); p.part('t', 2); p.poly([(20, 16), (32, 24), (28, 27), (18, 22)], 'k'); p.part('b', 5); p.ell([6, 8, 24, 26], 'k'); p.part('w', 3); p.ell([12, 11, 26, 23], 'k'); p.mark([(16, 20), (25, 20)], 1); p.part('h', 4); p.ell([3, 1, 16, 13], 'k'); p.part('be', 1); p.poly([(4, 5), (-4, 9), (5, 10)], 'y'); p.part('l', 1); [p.rect([x, 25, x + 1, 29], 'y') for x in (12, 17)]; im.alpha_composite(p.render({'k': BLACK, 'y': BEAK}, ambient=.4).crop((15, 19, 49, 51)), (0, 0)); d = ImageDraw.Draw(im); d.rectangle([10, 5, 12, 7], fill=(255, 255, 255, 255)); d.point([(10, 6), (11, 6)], fill=DARK)
    if kind == 'mail': d.rectangle([0, 9, 9, 16], fill=rgba(CREAM, 4)); d.line([(0, 9), (4, 13), (9, 9)], fill=rgba(LINEN, 1)); d.rectangle([4, 12, 5, 13], fill=rgba(M['red'], 3))
    if kind == 'cap': d.rectangle([5, 0, 17, 3], fill=rgba(NIGHT, 3)); d.rectangle([2, 3, 11, 4], fill=rgba(NIGHT, 1)); d.rectangle([9, 1, 11, 2], fill=rgba(BRASS, 4))
    return outline(im)


def roost():
    """The roost: a dead tree full of nests, crows and one lost glove. 100 wide."""
    im, d = canvas(112, 118); p = Sculpt(112, 118); W = 'w'; p.part('t', 6); p.limb([(56, 116, 11), (54, 84, 8), (58, 54, 6), (54, 26, 4), (58, 6, 2)], W); p.part('a', 4); p.limb([(55, 80, 6), (30, 64, 4), (6, 62, 2)], W); p.limb([(57, 60, 5), (84, 46, 4), (108, 46, 2)], W); p.limb([(55, 38, 4), (34, 26, 3), (14, 28, 1.6)], W); p.limb([(38, 66, 3), (28, 50, 1.6)], W); [p.mark([(50 + i*4, 114), (52 + i*2, 70)], -2) for i in range(4)]
    im.alpha_composite(p.render({'w': LINEN}, ambient=.28).crop((19, 19, 131, 137)), (0, 0)); rng = random.Random(3); d = ImageDraw.Draw(im)
    for x, y in ((24, 62), (90, 45)): [d.line([(x + rng.uniform(-13, 13), y - rng.uniform(-1, 7)), (x + rng.uniform(-13, 13), y - rng.uniform(-1, 7))], fill=rgba(STRAW, rng.choice((1, 2, 3)))) for _ in range(40)]
    d.ellipse([84, 32, 90, 40], fill=rgba(SKY, 3)); d.ellipse([91, 33, 97, 40], fill=rgba(SKY, 4)); put(im, crow('mail'), 26, 56); put(im, crow('plain').transpose(Image.FLIP_LEFT_RIGHT), 32, 27); put(im, crow('cap'), 66, 18 + 14); d = ImageDraw.Draw(im); d.rectangle([100, 48, 104, 56], fill=rgba(M['red'], 3)); [d.line([(x, 56), (x, 59)], fill=rgba(M['red'], 3)) for x in (100, 102, 104)]; return outline(im)


def sorting():
    """Pigeonholes, for crows: letters for everywhere. 62 wide."""
    im, d = canvas(72, 70); fill(im, (0, 0, 72, 70), lambda x, y: tone(OAK, .72 - x*.003, x, y, .3)); rng = random.Random(6)
    for j in range(3):
        for i in range(4):
            x, y = 4 + i*17, 4 + j*17; d.rectangle([x, y, x + 13, y + 13], fill=rgba(WALNUT, 0)); [d.line([(x + 1 + k*3, y + 13), (x + 2 + k*3 + rng.randint(-1, 2), y + rng.randint(3, 7))], fill=rgba((CREAM, CREAM, PINK, SKY)[rng.randrange(4)], 4), width=2) for k in range(rng.randint(1, 4))]
    fill(im, (0, 55, 72, 60), lambda x, y: tone(HONEY, .95 - (y - 55)*.16, x, y, .3)); put(im, R.scroll(2), 58, 56) if hasattr(R, 'scroll') else None; return outline(im)


def bag_():
    im, d = canvas(50, 46); p = Sculpt(46, 44); p.part('b', 9); p.ell([2, 12, 40, 42], 's'); p.part('t', 3); p.poly([(8, 16), (4, 6), (22, 10), (38, 4), (34, 16)], 's'); im.alpha_composite(p.render({'s': LINEN}, ambient=.3).crop((19, 19, 65, 63)), (0, 2)); d = ImageDraw.Draw(im); [d.polygon([(x, 14), (x + 3, 3), (x + 13, 6), (x + 10, 16)], fill=rgba(c, 4)) for x, c in ((8, CREAM), (17, PINK), (25, SKY))]; d.rectangle([13, 24, 30, 35], outline=rgba(M['red'], 2)); d.line([(13, 24), (21, 30), (30, 24)], fill=rgba(M['red'], 2)); return outline(im)


SPRITES = {
    'mir_tall': (lambda: mirror('tall'), None), 'mir_fun': (lambda: mirror('fun'), None), 'mir_round': (lambda: mirror('round'), None), 'mir_polish': (polish, 'near'),
    'hal_orb': (orb, None), 'hal_tome': (tome, None), 'hal_candles': (candles, None),
    'wor_machine': (machine, None), 'wor_bench': (bench, None), 'wor_cogs': (cogs, 'near'),
    'scr_desk': (writing, None), 'scr_book': (great_book, None), 'scr_pages': (pages, 'top'), 'scr_inks': (inks, 'near'),
    'alc_still': (still, None), 'alc_cauldron': (cauldron, None), 'alc_croc': (croc, 'top'), 'alc_potions_a': (lambda: potions(3), None), 'alc_potions_b': (lambda: potions(11), None), 'alc_crate': (crate, 'near'),
    'mus_organ': (organ, None), 'mus_drums': (drums, None), 'mus_tuba': (tuba, None), 'mus_case': (case, 'near'),
    'tea_pot': (big_pot, None), 'tea_table': (tea_table, None), 'tea_cakes': (cakes, 'near'),
    'gam_knight': (lambda: piece('knight'), None), 'gam_rook': (lambda: piece('rook', True), None), 'gam_queen': (lambda: piece('queen', True), None), 'gam_cards': (cards, None), 'gam_darts': (darts, None), 'gam_dice': (dice, 'near'),
    'gym_barbell': (barbell, None), 'gym_bag': (bag, 'top'), 'gym_horse': (horse, None), 'gym_small': (small_weights, 'near'),
    'jok_jack': (jack, None), 'jok_pies': (pies, None), 'jok_peel': (peel, 'near'),
    'gal_wizard': (lambda: portrait('wizard'), None), 'gal_goose': (lambda: portrait('goose'), None), 'gal_beast': (lambda: portrait('beast'), None), 'gal_minion': (lambda: portrait('minion'), None), 'gal_rope': (rope, None), 'gal_bust': (bust, None),
    'hat_big': (big_hat, None), 'hat_row_a': (lambda: hat_shelf(1), None), 'hat_row_b': (lambda: hat_shelf(4), None), 'hat_boxes': (boxes, 'near'),
    'tro_cup': (big_cup, None), 'tro_case': (case_, None), 'tro_polish': (polishing, 'near'),
    'roo_roost': (roost, None), 'roo_sort': (sorting, None), 'roo_crow': (lambda: crow('plain'), None), 'roo_bag': (bag_, 'near'),
}


def sprites(): return R.finish(SPRITES)


if __name__ == '__main__': R.sheet(sprites(), sys.argv[1])
