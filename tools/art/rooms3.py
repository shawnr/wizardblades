"""Big pieces for the third group of room sets (js/rooms/set3.js places them): the Broom Loft, Hearth,
Library, Forge, Bathhouse, Bell Tower, Dormitory and Hedge Maze. Same rules and helpers as rooms.py.

python3 tools/art/rooms3.py out.png writes a contact sheet to look at.
"""
import math, random, sys
from PIL import Image, ImageDraw
from px import M, ramp
from sculpt import Sculpt
from hs import hsramp
from decor import BRASS, IRON, HEDGE, outline, canvas
import rooms as R
from rooms import tone, fill, put, tube, OAK, WALNUT, HONEY, FIELD, COPPER, CREAM, LINEN, CABB, PUMP, NIGHT, CHINA
from rooms2 import FUR, BELLY, STRAW, WHITE, BEAK, PINK, SKY, STEEL, BLACK, MAHOG, rgba, paste, goose, sock, hat, boot, parcel

BRICK = hsramp('#a8543c', 5, .8, .4)
HOTR = ramp('#3a0c08', '#8c2010', '#e4541c', '#ffa43c', '#fff0a8')
TERRA = ramp('#5a2010', '#94401f', '#cc6c3c', '#ee9a66', '#ffc89a')


def blocks(r, bw, bh, x, y, seed=0, k=.62):
    row = y//bh; X = x + (row % 2)*(bw//2); c = X//bw; v = k + (((c*73 + row*37 + seed*11) % 17)/17 - .5)*.22
    return v - .3 if y % bh == 0 or X % bw == 0 else v + (.13 if y % bh == 1 else 0)


def flames(w, h, f, n=6):
    im, d = canvas(w, h + 2); rng = random.Random(9); H = [(w*(i + .5)/n, h*rng.uniform(.55, 1)*(1 - abs((i + .5)/n - .5)*.8)) for i in range(n)]
    for col, k in (((206, 54, 22), 1), ((244, 116, 28), .76), ((255, 190, 66), .52), ((255, 246, 190), .27)):
        for i, (x, hh) in enumerate(H):
            hh = hh*k*(1 + .2*math.sin(f*2.1 + i*2.4)); q = w/n*.72*k + 1; sway = math.sin(f*2.1 + i)*2
            for y in range(int(hh) + 1):
                t = y/max(1, hh); ww = q*(1 - t**1.5)*(.8 + .3*math.sin(t*3)); xx = x + sway*t*t; d.line([(round(xx - ww), h - y), (round(xx + ww), h - y)], fill=col + (255,))
    return im


# ---------------------------------------------------------------- Broom Loft
def broom(L=62, c='red', w=13):
    """One broom, bristles up, as they are parked."""
    im, d = canvas(w + 6, L + 2); cx = (w + 6)//2; tube(im, (cx, L), (cx, 22), 1.3, 1.3, OAK)
    fill(im, (0, 0, w + 6, 25), lambda x, y: (lambda hw: None if abs(x - cx) > hw else tone(STRAW, .62 - (x - cx)/w*.5 + (.2 if (x*3 + y//5) % 4 == 0 else 0) - (.2 if (x + y//7) % 3 == 0 else 0), x, y, .3))(w/2*min(1, .35 + (24 - y)/14) - (max(0, 3 - y) if (x % 3) else 0)))
    d.rectangle([cx - 2, 20, cx + 2, 23], fill=rgba(M[c], 3)); d.line([(cx - 2, 20), (cx + 2, 20)], fill=rgba(M[c], 4)); return outline(im)


def rack():
    """The broom rack: five parked, one slot empty with a little sign. 76 wide."""
    im, d = canvas(86, 80); P = hsramp('#6a8c94', 5, .8, .4)
    fill(im, (0, 26, 86, 32), lambda x, y: tone(WALNUT, .35, x, y))
    for i, c in enumerate(('red', 'teal', None, 'plum', 'red', 'teal')):
        x = 9 + i*13.6
        if c: paste(im, broom(68 - (i % 3)*4, c, 12), x - 8, 4 + (i % 3)*4)
        else: d.line([(x, 34), (x, 38)], fill=rgba(LINEN, 2)); d.rectangle([x - 6, 38, x + 6, 47], fill=rgba(CREAM, 4), outline=rgba(WALNUT, 1)); d.line([(x - 3, 41), (x + 3, 41)], fill=rgba(M['red'], 3)); d.line([(x - 3, 44), (x + 1, 44)], fill=rgba(M['red'], 3))
    for y in (34, 66): fill(im, (0, y, 86, y + 5), lambda x, Y: tone(P, .95 - (Y - y)*.17 - x*.002, x, Y, .3)) if y > 40 else [fill(im, (int(9 + i*13.6) + 3, y, int(9 + i*13.6) + 11, y + 3), lambda x, Y: tone(P, .9 - (Y - y)*.2, x, Y, .3)) for i in range(-1, 6)]
    for x in (0, 81): fill(im, (x, 22, x + 5, 79), lambda X, Y: tone(P, .8 - (X - x)*.1, X, Y, .3))
    fill(im, (0, 73, 86, 79), lambda x, y: tone(P, .7 - (y - 73)*.08, x, y, .3)); return outline(im)


def launcher():
    """The big one: a cargo broom on its launching ramp, saddle, lantern and a net of parcels. 104 wide."""
    im, d = canvas(114, 70)
    fill(im, (4, 40, 110, 69), lambda x, y: tone(WALNUT, .5 + (.3 if (x + y) % 26 < 4 else 0) - x*.002, x, y, .3) if (y > 64 or (x in range(8, 13)) or (x in range(98, 103)) or abs((y - 44) - (x - 12)*.24) < 2.5 or abs((y - 44) - (100 - x)*.24) < 2.5) else None)
    fill(im, (2, 40, 112, 45), lambda x, y: tone(HONEY, .95 - (y - 40)*.16 - x*.003, x, y, .3))
    fill(im, (56, 14, 113, 40), lambda x, y: (lambda t: None if t < 0 or abs(y - 28 + t*2) > 3 + 9*min(1, t*2.2) - max(0, t - .86)*30*((y*7 % 5)/5) else tone(STRAW, .74 - (y - 18)*.024 + (.2 if (y*3 + x//6) % 5 == 0 else 0) - (.2 if (y + x//9) % 3 == 0 else 0), x, y, .3))((x - 72)/38))
    tube(im, (3, 32), (78, 29), 2.4, 2.4, OAK)
    for x in (72, 77): fill(im, (x, 20, x + 3, 36), lambda X, y: tone(M['red'], .85 - (y - 20)*.03, X, y, .3))
    p = Sculpt(34, 14); p.part('s', 3); p.limb([(4, 3, 3), (12, 6, 3), (24, 6, 3), (30, 2, 3)], 's'); s = p.render({'s': M['plum']}, ambient=.34); put(im, s, 36, 32); d.line([(28, 31), (26, 38)], fill=rgba(IRON, 3)); d.rectangle([23, 38, 29, 39], fill=rgba(BRASS, 4))
    d.line([(6, 31), (6, 24)], fill=rgba(IRON, 3)); d.rectangle([3, 16, 9, 24], fill=rgba(BRASS, 2)); d.rectangle([4, 18, 8, 22], fill=(255, 224, 130, 255)); d.rectangle([4, 14, 8, 15], fill=rgba(BRASS, 4))
    put(im, parcel(18, 12), 61, 29); put(im, parcel(12, 8), 58, 15); return outline(im)


def kite():
    im, d = canvas(40, 66)
    fill(im, (0, 0, 36, 40), lambda x, y: (lambda a: None if a > 1 else tone((PINK if x < 18 else STRAW) if y < 15 else (SKY if x < 18 else M['red']), .8 - x*.008, x, y, .25))(abs(x - 18)/16 + (abs(y - 15)/(15 if y < 15 else 24))))
    d.line([(18, 0), (18, 38)], fill=rgba(OAK, 3)); d.line([(2, 15), (34, 15)], fill=rgba(OAK, 3))
    for i, c in enumerate((M['teal'], PINK, STRAW, FUR)):
        x, y = 18 + 5*math.sin(i*1.4 + .8), 42 + i*6; d.polygon([(x - 4, y - 2), (x, y), (x - 4, y + 2)], fill=rgba(c, 3)); d.polygon([(x + 4, y - 2), (x, y), (x + 4, y + 2)], fill=rgba(c, 4))
    return outline(im)


def vane():
    """A weathervane shaped like a wizard on a broom, on its post by the rail."""
    im, d = canvas(54, 62); V = COPPER
    d.line([(26, 22), (26, 60)], fill=rgba(IRON, 3), width=2); d.line([(12, 34), (40, 34)], fill=rgba(IRON, 4)); d.ellipse([24, 28, 29, 33], fill=rgba(BRASS, 4))
    for x, w in ((10, 'W'), (42, 'E')): d.rectangle([x - 2, 31, x + 2, 37], fill=rgba(BRASS, 3))
    p = Sculpt(54, 26); p.part('b', 2); p.line([(3, 17), (40, 17)], 'v', 2); p.poly([(38, 17), (51, 12), (50, 23)], 'v'); p.part('r', 3); p.poly([(20, 17), (24, 7), (31, 8), (34, 19)], 'v'); p.ell([20, 4, 28, 11], 'v'); p.part('h', 2); p.poly([(17, 6), (31, 6), (27, 3), (33, -5), (22, 1)], 'v'); im.alpha_composite(p.render({'v': V}, ambient=.3).crop((19, 14, 73, 46)), (0, 1)); return outline(im)


def windsock():
    im, d = canvas(48, 40); d.line([(4, 2), (4, 38)], fill=rgba(OAK, 3), width=2)
    fill(im, (6, 2, 46, 22), lambda x, y: tone(M['red'] if (x // 7) % 2 == 0 else CREAM, .85 - (y - 4)*.03, x, y, .3) if abs(y - 8 - (x - 6)**1.4*.05) < 6 - (x - 6)*.09 else None); return outline(im)


def cargo():
    """Near the viewer: parcels waiting for the next broom, and a pair of goggles."""
    im, d = canvas(60, 48); put(im, parcel(34, 22), 20, 46); put(im, parcel(20, 14), 48, 46); put(im, parcel(24, 13), 18, 22)
    for x in (43, 53): d.ellipse([x - 5, 22, x + 4, 31], fill=rgba(BRASS, 2)); d.ellipse([x - 3, 24, x + 2, 29], fill=rgba(SKY, 4))
    d.line([(37, 27), (34, 31)], fill=rgba(WALNUT, 3), width=2); return outline(im)


# ---------------------------------------------------------------- Hearth
def fireplace():
    """The fire the whole tower grew up around: a stone mouth, a mantel, stockings. 108 wide."""
    im, d = canvas(118, 98); cx = 59
    def stone(x, y):
        dx = abs(x - cx)
        if dx > 53 or y < 20: return None
        if (dx < 31 and y > 52) or math.hypot(dx/31, (y - 54)/19) < 1 and y <= 54:
            return tone(ramp('#120810', '#241018', '#441814', '#7c2c16', '#c05024'), max(0, 1 - math.hypot(dx*.7, y - 96)/54)*.95 - (.12 if y % 6 == 0 or (x + (y//6 % 2)*5) % 10 == 0 else 0), x, y, .5)
        arch = math.hypot(dx/38, (y - 54)/26) < 1 if y <= 54 else dx < 38
        if arch: a = math.atan2(y - 54, x - cx); return tone(LINEN, .7 - (x - 20)*.003 - (.4 if y <= 54 and (a*7.2) % 1 < .14 or y > 54 and (y - 54) % 9 == 0 else 0), x, y, .3)
        return tone(FIELD, blocks(FIELD, 14, 8, x, y, 3, .66 - x*.0014), x, y, .35)
    fill(im, (0, 20, 118, 97), stone); fill(im, (0, 14, 118, 22), lambda x, y: tone(OAK, .95 - (y - 14)*.09 - x*.002, x, y, .3)); fill(im, (4, 22, 114, 25), lambda x, y: tone(OAK, .3, x, y))
    put(im, R.teapot('red'), 16, 15); put(im, R.plates(4), 36, 15); put(im, hat(FUR), 100, 15); [d.rectangle([x, 15 - h, x + 2, 14], fill=rgba(CREAM, 4)) or d.rectangle([x, 11 - h, x + 1, 13 - h], fill=(255, 200, 80, 255)) for x, h in ((52, 7), (74, 9))]
    d.rectangle([58, 3, 68, 14], fill=rgba(WALNUT, 2)); d.ellipse([59, 4, 67, 12], fill=rgba(CREAM, 4)); d.line([(63, 8), (63, 5)], fill=(20, 10, 30, 255)); d.line([(63, 8), (65, 9)], fill=(20, 10, 30, 255))
    for x, c, e in ((14, M['red'], CREAM), (28, CABB, STRAW), (91, SKY, CREAM), (104, PINK, FUR)): put(im, sock(c, e), x, 45)
    for x, y in ((46, 92), (62, 92), (74, 91), (54, 86), (67, 86)): p = Sculpt(20, 8); p.part('l', 3); p.ell([0, 0, 18, 7], 'w'); p.part('e', 1); p.ell([13, 0, 18, 7], 'c'); put(im, p.render({'w': WALNUT, 'c': HONEY}), x, y + 4)
    fill(im, (0, 94, 118, 97), lambda x, y: tone(LINEN, .9 - (y - 94)*.25 - (.4 if x % 19 == 0 else 0), x, y, .3)); return outline(im)


def armchair(c=None):
    """A wing chair that has given up its shape to somebody. 44 wide."""
    im, d = canvas(50, 56); p = Sculpt(50, 56); c = c or M['teal']
    p.part('back', 7); p.poly([(8, 8), (14, 2), (34, 2), (40, 8), (40, 36), (8, 36)], 'c'); p.part('w', 4); p.limb([(8, 12, 4), (6, 28, 4)], 'c'); p.limb([(41, 12, 4), (43, 28, 4)], 'c'); p.part('seat', 5); p.poly([(8, 32), (41, 32), (42, 44), (7, 44)], 'c'); p.part('arm', 4); p.limb([(5, 30, 5), (5, 46, 4)], 'c'); p.limb([(44, 30, 5), (44, 46, 4)], 'c'); p.part('cu', 4); p.ell([14, 20, 35, 35], 'k'); p.part('l', 1); p.rect([5, 48, 9, 53], 'w'); p.rect([40, 48, 44, 53], 'w')
    for x, y in ((18, 9), (25, 9), (32, 9), (21, 15), (28, 15)): p.mark([(x, y)], -3)
    im.alpha_composite(p.render({'c': c, 'k': STRAW, 'w': WALNUT}, ambient=.32).crop((19, 19, 69, 75)), (0, 0)); return outline(im)


def cat():
    im, d = canvas(34, 18); p = Sculpt(34, 18); p.part('b', 6); p.ell([4, 3, 30, 17], 'g'); p.part('t', 2); p.limb([(29, 13, 2.4), (18, 16, 2.4), (10, 15, 2)], 'g'); p.part('h', 4); p.ell([1, 5, 13, 16], 'g'); p.poly([(2, 7), (3, 1), (7, 6)], 'g'); p.poly([(8, 6), (12, 1), (13, 8)], 'g'); [p.mark([(x, 4), (x + 1, 9)], -2) for x in (17, 21, 25)]
    im.alpha_composite(p.render({'g': PUMP}, ambient=.36).crop((19, 19, 53, 37)), (0, 0)); d = ImageDraw.Draw(im); d.line([(4, 11), (5, 11)], fill=(20, 8, 20, 255)); d.line([(9, 11), (10, 11)], fill=(20, 8, 20, 255)); d.point([(7, 13)], fill=rgba(PINK, 2)); return outline(im)


def logs():
    im, d = canvas(50, 40)
    for x, y in ((13, 14), (25, 12), (36, 15), (19, 6), (31, 5)): d.ellipse([x - 7, y - 6, x + 7, y + 8], fill=rgba(WALNUT, 2)); d.ellipse([x - 5, y - 4, x + 5, y + 6], fill=rgba(HONEY, 3)); d.arc([x - 3, y - 2, x + 3, y + 4], 0, 360, fill=rgba(OAK, 2)); d.point([(x, y + 1)], fill=rgba(OAK, 1))
    fill(im, (2, 18, 48, 39), lambda x, y: None if abs(x - 25) > 23 - (y - 18)*.12 else tone(HONEY, .9 if y < 21 else .5 + .22*(((x // 3) + (y // 3)) % 2) - (x - 2)*.005, x, y, .25)); return outline(im)


# ---------------------------------------------------------------- Library
def ladder():
    """A rolling ladder, as tall as two shelves, with somebody's lunch on the third rung. 34 wide."""
    im, d = canvas(44, 124)
    for a, b in (((8, 122), (16, 0)), ((30, 122), (36, 0))): tube(im, a, b, 1.7, 1.7, HONEY)
    for i in range(12): y = 114 - i*10; x = 8 + i*.68; fill(im, (int(x), y, int(x + 22), y + 3), lambda X, Y: tone(OAK, .95 - (Y - y)*.25, X, Y, .3))
    for x in (8, 30): d.ellipse([x - 3, 117, x + 3, 123], fill=rgba(BRASS, 3)); d.point([(x, 120)], fill=rgba(BRASS, 0))
    put(im, R.loaf(), 22, 85); put(im, R.books([('#3a62b8', 13, 3), ('#a83040', 11, 3)]), 23, 55); return outline(im)


def bookworm():
    """The resident bookworm: glasses, scarf, halfway through a very large book. 54 wide."""
    im, d = canvas(64, 56); G = CABB
    p = Sculpt(64, 56); p.part('t', 5); p.limb([(58, 44, 4), (50, 48, 6), (40, 44, 7), (30, 48, 8)], 'g'); p.part('n', 6); p.limb([(28, 46, 8.5), (24, 34, 8), (26, 24, 8)], 'g'); p.part('h', 8); p.ell([14, 4, 38, 26], 'g'); [p.mark([(x, 40), (x + 1, 52)], -1) for x in (38, 45, 52)]; p.part('s', 3); p.limb([(17, 28, 3.4), (26, 31, 3.4), (34, 28, 3.4)], 'r'); p.limb([(32, 30, 3), (36, 40, 2.6)], 'r'); [p.part(f'a{x}', 1) or p.limb([(x, 5, 1), (x + e, -2, 1)], 'g') or p.ell([x + e - 2, -5, x + e + 2, -1], 'y') for x, e in ((21, -3), (31, 3))]
    im.alpha_composite(p.render({'g': G, 'r': M['red'], 'y': STRAW}, ambient=.34).crop((19, 13, 83, 75)), (0, 0)); im2 = im; d = ImageDraw.Draw(im2)
    for x in (19, 30): d.ellipse([x - 5, 15, x + 4, 24], fill=(255, 255, 255, 255), outline=rgba(BRASS, 1)); d.rectangle([x - 2, 19, x - 1, 22], fill=(20, 10, 30, 255))
    d.line([(23, 19), (25, 19)], fill=rgba(BRASS, 1)); d.line([(22, 27), (27, 27)], fill=rgba(CABB, 0))
    d.polygon([(0, 36), (13, 40), (26, 36), (26, 52), (13, 55), (0, 52)], fill=rgba(M['plum'], 2)); d.polygon([(2, 35), (13, 39), (13, 53), (2, 50)], fill=rgba(CREAM, 4)); d.polygon([(24, 35), (13, 39), (13, 53), (24, 50)], fill=rgba(CREAM, 3)); [d.line([(4, y), (11, y + 2)], fill=rgba(LINEN, 1)) or d.line([(15, y + 2), (22, y)], fill=rgba(LINEN, 1)) for y in (39, 42, 45, 48)]; return outline(im2)


def readdesk():
    """A reading table with a green lamp and too many books. 58 wide."""
    im, d = canvas(66, 58)
    fill(im, (0, 30, 66, 35), lambda x, y: tone(HONEY, .95 - (y - 30)*.17 - x*.003, x, y, .3)); [fill(im, (x, 35, x + 5, 57), lambda X, y: tone(OAK, .72 - (X - x)*.1, X, y, .3)) for x in (4, 57)]; fill(im, (9, 35, 57, 41), lambda x, y: tone(OAK, .5, x, y, .3)); d.rectangle([29, 37, 36, 38], fill=rgba(BRASS, 3))
    put(im, R.books([('#3a62b8', 18, 4), ('#a83040', 15, 3), ('#2c8c54', 17, 4)]), 14, 31); put(im, R.books([('#7040a0', 16, 3), ('#d0902c', 13, 3)]), 34, 31)
    d.rectangle([50, 14, 51, 29], fill=rgba(BRASS, 3)); d.rectangle([46, 28, 55, 29], fill=rgba(BRASS, 4)); d.pieslice([41, 6, 60, 24], 180, 360, fill=rgba(CABB, 2)); d.arc([42, 7, 58, 23], 200, 280, fill=rgba(CABB, 4)); d.line([(42, 15), (59, 15)], fill=(255, 240, 170, 255)); return outline(im)


# ---------------------------------------------------------------- Forge
def furnace():
    """The furnace: a brick belly, a copper hood going up through the ceiling. 88 wide."""
    im, d = canvas(98, 132); cx = 49
    fill(im, (0, 0, 98, 72), lambda x, y: (lambda hw: None if abs(x - cx) > hw else tone(COPPER, .72 - (x - cx)/hw*.36 + (.2 if y in (28, 62) else 0) - (.25 if y in (30, 64) else 0) + (.2 if -.62 < (x - cx)/hw < -.5 else 0), x, y, .35))(13 if y < 30 else 13 + (y - 30)**1.12*.62))
    fill(im, (6, 66, 92, 131), lambda x, y: None if (abs(x - cx) < 22 and y > 84 and math.hypot((x - cx)/22, min(0, y - 104)/20) < 1 and y < 118) else tone(BRICK, blocks(BRICK, 12, 7, x, y, 5, .66 - (x - 6)*.003), x, y, .35))
    fill(im, (26, 82, 73, 118), lambda x, y: None if not (math.hypot((x - cx)/22, min(0, y - 104)/20) < 1) else tone(HOTR, .25 + (y - 84)*.024 + .14*math.sin(x*.7 + y*.4), x, y, .5))
    fill(im, (24, 80, 75, 119), lambda x, y: tone(IRON, .75 - (x - 24)*.008, x, y, .3) if 1 <= math.hypot((x - cx)/22, min(0, y - 104)/20) < 1.14 else None); [fill(im, (x, y, x + 5, y + 5), lambda X, Y: tone(HOTR, .8, X, Y)) for x, y in ((31, 111), (38, 113), (46, 111), (54, 113), (62, 112))]
    fill(im, (18, 118, 80, 123), lambda x, y: tone(IRON, .9 - (y - 118)*.15, x, y, .3)); [d.ellipse([x, 90, x + 4, 94], fill=rgba(IRON, 3)) for x in (11, 83)]; d.rectangle([40, 125, 58, 130], fill=(40, 16, 20, 255)); return outline(im)


def anvil():
    """The anvil on its stump, with something red hot and important lying on it. 58 wide."""
    im, d = canvas(66, 60)
    fill(im, (14, 34, 50, 59), lambda x, y: tone(OAK, .7 - (x - 14)*.012 - (.25 if (x*3 + y//9) % 7 == 0 else 0), x, y, .35)); fill(im, (14, 40, 50, 43), lambda x, y: tone(IRON, .8 - (x - 14)*.012, x, y, .3))
    p = Sculpt(58, 28); p.part('a', 4); p.poly([(0, 3), (14, 2), (46, 2), (46, 9), (36, 13), (33, 20), (40, 24), (14, 24), (20, 20), (18, 13), (8, 10)], 'i'); im.alpha_composite(p.render({'i': STEEL}, ambient=.24).crop((19, 19, 77, 47)), (4, 12))
    fill(im, (6, 9, 60, 14), lambda x, y: (lambda t: tone(HOTR, .98 - t*.5, x, y, .3) if t < .66 else tone(IRON, .5, x, y))((60 - x)/54) if x > 9 or 10 < y < 13 else None); [d.point([(x, y)], fill=(255, 236, 150, 255)) for x, y in ((52, 5), (57, 2), (47, 3), (61, 6), (55, 7), (43, 6))]; return outline(im)


def bellows():
    """Bellows with a face, whether anyone meant it or not. 54 wide."""
    im, d = canvas(64, 50); p = Sculpt(64, 50); p.part('l', 7); p.poly([(8, 10), (44, 6), (56, 20), (44, 36), (8, 34)], 'm'); [p.mark([(x, 9), (x + 2, 34)], -2) or p.mark([(x + 2, 9), (x + 4, 34)], 1) for x in (14, 22, 30, 38)]; p.part('b', 2); p.poly([(4, 6), (46, 2), (59, 19), (57, 21), (45, 7), (5, 11)], 'w'); p.poly([(4, 33), (45, 35), (57, 21), (59, 23), (46, 41), (4, 39)], 'w'); p.part('n', 2); p.limb([(56, 21, 3), (63, 22, 1.6)], 'g'); p.part('h', 2); p.limb([(5, 8, 2), (0, 2, 2)], 'w')
    im.alpha_composite(p.render({'m': MAHOG, 'w': OAK, 'g': 'gold'}, ambient=.3).crop((19, 19, 83, 69)), (0, 0)); [fill(im, (x, 38, x + 4, 49), lambda X, Y: tone(WALNUT, .7, X, Y, .3)) for x in (10, 40)]; return outline(im)


def tools():
    """A rail of hammers and tongs. 60 wide."""
    im, d = canvas(66, 34); fill(im, (0, 1, 66, 5), lambda x, y: tone(WALNUT, .9 - (y - 1)*.2, x, y, .3))
    for x, k in ((7, 'h'), (19, 't'), (31, 'H'), (44, 'h'), (57, 's')):
        d.line([(x, 5), (x, 24)], fill=rgba(OAK, 3), width=2)
        if k in 'hH': w = 4 if k == 'h' else 7; fill(im, (x - w, 22, x + w + 1, 29 if k == 'h' else 32), lambda X, Y: tone(STEEL, .85 - (Y - 22)*.08 - (X - x)*.03, X, Y, .3))
        if k == 't': d.line([(x, 6), (x - 3, 16), (x + 2, 28)], fill=rgba(IRON, 3), width=2); d.line([(x, 6), (x + 4, 16), (x - 1, 28)], fill=rgba(IRON, 4), width=2)
        if k == 's': d.polygon([(x - 3, 10), (x + 3, 10), (x + 1, 32), (x, 33), (x - 1, 32)], fill=rgba(STEEL, 3)); d.line([(x, 11), (x, 30)], fill=rgba(STEEL, 4))
    return outline(im)


def quench():
    """Near the viewer: a barrel of swords that did not make the cut (they are slightly bent)."""
    im, d = canvas(44, 60)
    for x, a in ((12, -10), (20, 4), (29, 12)): s = Image.new('RGBA', (16, 44)); q = ImageDraw.Draw(s); q.rectangle([6, 14, 9, 43], fill=rgba(STEEL, 3)); q.line([(6, 14), (6, 43)], fill=rgba(STEEL, 4)); q.rectangle([2, 11, 13, 13], fill=rgba(BRASS, 3)); q.rectangle([7, 3, 8, 11], fill=rgba(M['red'], 3)); q.rectangle([6, 0, 9, 3], fill=rgba(BRASS, 4)); im.alpha_composite(s.rotate(-a, resample=0), (x - 8, 1))
    fill(im, (3, 28, 38, 59), lambda x, y: None if abs(x - 20) > 14.5 + 2.4*math.sin((y - 28)/31*math.pi) else tone(IRON if y in (33, 34, 52, 53) else OAK, .78 - (x - 4)*.016 - (.25 if x % 6 == 0 else 0), x, y, .3)); return outline(im)


# ---------------------------------------------------------------- Bathhouse
def tub():
    """A bath the size of a pond, claw feet and all, with the duck that goes with it. 124 wide."""
    im, d = canvas(134, 92); rng = random.Random(5)
    p = Sculpt(60, 54); p.part('b', 9); p.ell([10, 22, 50, 54], 'y'); p.poly([(44, 34), (56, 24), (50, 46)], 'y'); p.part('w', 5); p.ell([24, 30, 46, 46], 'y'); p.part('h', 8); p.ell([4, 2, 30, 28], 'y'); p.part('k', 2); p.poly([(8, 13), (-5, 17), (8, 21)], 'k'); s = p.render({'y': STRAW, 'k': BEAK}, ambient=.4); q = ImageDraw.Draw(s); q.rectangle([33, 29, 35, 32], fill=(16, 8, 24, 255)); q.point([(33, 29)], fill=(255, 255, 255, 255)); put(im, s, 80, 58)
    fill(im, (0, 44, 134, 84), lambda x, y: (lambda u: None if u > 1 else tone(CHINA, .92 - (x - 6)*.0036 - max(0, y - 60)*.012 + (.1 if y < 49 else 0) - (.3 if y == 50 else 0), x, y, .35))(math.hypot((x - 67)/(65 if y < 50 else 60), max(0, y - 56)/27)))
    fill(im, (12, 66, 122, 70), lambda x, y: tone(M['teal'], .7 - x*.002, x, y, .3) if (x // 5 + y) % 2 and math.hypot((x - 67)/60, max(0, y - 56)/27) < .95 else None)
    for x in (24, 104): p = Sculpt(16, 14); p.part('f', 3); p.limb([(7, 1, 4), (6, 7, 3), (4, 11, 3.4)], 'g'); put(im, p.render({'g': 'gold'}, ambient=.3), x, 91)
    for i in range(60):
        x = rng.uniform(6, 126); y = 45 - rng.random()**2*12*(1 if x < 56 or x > 104 else .3) + (rng.random() < .12)*rng.uniform(3, 14); r = rng.uniform(2.4, 5.4); d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(WHITE, 2)); d.ellipse([x - r, y - r, x + r - 1.6, y + r - 1.6], fill=rgba(WHITE, 3)); d.point([(x - r*.4, y - r*.5), (x - r*.4 + 1, y - r*.5)], fill=rgba(WHITE, 4)); i % 6 == 0 and d.point([(x + r*.3, y + r*.2)], fill=rgba(SKY, 3))
    return outline(im)


def pipes():
    """Copper plumbing that ends in a dragon's head, which is the tap. 46 wide."""
    im, d = canvas(52, 84); tube(im, (44, 83), (44, 10), 3, 3, COPPER); tube(im, (44, 8), (18, 8), 3, 3, COPPER); d.ellipse([39, 3, 49, 13], fill=rgba(COPPER, 2)); d.ellipse([40, 4, 46, 9], fill=rgba(COPPER, 4))
    [fill(im, (40, y, 49, y + 3), lambda X, Y: tone(BRASS, .9 - (Y - y)*.25, X, Y)) for y in (30, 60)]; d.ellipse([34, 40, 54, 50], outline=rgba(M['red'], 3), width=2)
    p = Sculpt(26, 26); p.part('h', 5); p.limb([(19, 4, 5), (12, 8, 6), (6, 15, 4)], 'g'); p.part('e', 1); p.poly([(14, 2), (20, -5), (19, 4)], 'g'); im.alpha_composite(p.render({'g': 'gold'}, ambient=.3).crop((19, 13, 45, 45)), (0, 1)); d = ImageDraw.Draw(im); d.rectangle([10, 11, 11, 12], fill=(20, 10, 30, 255)); [d.rectangle([5 + (y % 3 == 0), y, 7, y + 1], fill=rgba(SKY, 3 + y % 2)) for y in range(26, 60, 2)]; return outline(im)


def towels():
    """A rail of striped towels and a bathrobe with stars on. 48 wide."""
    im, d = canvas(56, 50); fill(im, (0, 2, 56, 5), lambda x, y: tone(BRASS, .95 - (y - 2)*.3, x, y))
    for x, c, h in ((3, M['red'], 26), (20, M['teal'], 32), (37, FUR, 42)): fill(im, (x, 3, x + 15, 3 + h), lambda X, Y: tone(CREAM if (Y // 4) % 3 == 0 and c is not FUR else c, .8 - (X - x)*.02 + .1*math.sin(X*1.1), X, Y, .25))
    [d.point([(x, y), (x + 1, y), (x, y + 1)], fill=rgba(STRAW, 4)) for x, y in ((40, 14), (47, 20), (42, 28), (48, 36))]; return outline(im)


def soap():
    """Near the viewer: a stool with a brush, soap and a shell."""
    im, d = canvas(50, 44); tube(im, (8, 16), (36, 4), 2, 2, OAK); fill(im, (0, 12, 16, 21), lambda x, y: tone(CREAM if y > 16 else OAK, .85 - (x % 2)*.3, x, y)); d.rounded_rectangle([26, 12, 42, 21], 3, fill=rgba(PINK, 3)); d.line([(28, 13), (39, 13)], fill=rgba(PINK, 4))
    fill(im, (0, 21, 50, 26), lambda x, y: tone(HONEY, .95 - (y - 21)*.16, x, y, .3)); [fill(im, (x, 26, x + 5, 43), lambda X, Y: tone(OAK, .7 - (X - x)*.1, X, Y, .3)) for x in (5, 40)]; fill(im, (8, 32, 42, 35), lambda x, y: tone(OAK, .5, x, y)); return outline(im)


# ---------------------------------------------------------------- Bell Tower
def bell():
    """One bell, far too big, hung from its yoke. 96 wide."""
    im, d = canvas(106, 112); cx = 53
    fill(im, (0, 2, 106, 14), lambda x, y: tone(OAK, .9 - (y - 2)*.06 - x*.002 - (.2 if (x*2 + y*5) % 31 == 0 else 0), x, y, .3)); [fill(im, (x, 0, x + 6, 22), lambda X, Y: tone(IRON, .8 - (X - x)*.09, X, Y, .3)) for x in (38, 62)]
    hw = lambda y: 9 + 13*min(1, max(0, (y - 18)/9))**.6 + 8*((y - 24)/50 if y > 24 else 0) + (17*((y - 68)/26)**2 if y > 68 else 0)
    fill(im, (0, 18, 106, 98), lambda x, y: (lambda w: None if abs(x - cx) > w else tone(BRASS, .7 - (x - cx)/w*.36 + (.24 if -.66 < (x - cx)/w < -.5 else 0) + (.18 if y in (36, 38, 76, 78, 94) else 0) - (.24 if y in (37, 77, 95, 96) else 0) - (.12 if (x - cx)/w > .7 else 0), x, y, .35))(hw(y)))
    fill(im, (14, 94, 92, 100), lambda x, y: tone(BRASS, .16, x, y) if math.hypot((x - cx)/38, (y - 95)/5) < 1 else None); d.ellipse([46, 92, 60, 107], fill=rgba(IRON, 2)); d.ellipse([48, 93, 55, 100], fill=rgba(IRON, 4))
    G = goose(); G = G.crop(G.getbbox()); px = im.load()       # a goose, cast in relief
    for y in range(G.height):
        for x in range(G.width):
            if G.getpixel((x, y))[3]: lit = not (y and x and G.getpixel((x - 1, y - 1))[3]); px[38 + x, 42 + y] = rgba(BRASS, 4 if lit else 1)
    return outline(im)


def bats():
    """Three bats, asleep, one in a nightcap. 44 wide, hang from their toes."""
    im, d = canvas(50, 32)
    for i, x in enumerate((8, 24, 40)):
        p = Sculpt(16, 26); p.part('b', 4); p.poly([(4, 2), (11, 2), (14, 12), (10, 18), (5, 18), (1, 12)], 'c'); p.mark([(7, 4), (7, 17)], -2); p.part('h', 3); p.ell([3, 14, 12, 23], 'c'); p.poly([(3, 20), (2, 26), (6, 22)], 'c'); p.poly([(12, 20), (13, 26), (9, 22)], 'c'); s = p.render({'c': (FUR, BLACK, M['plum'])[i]}, ambient=.36); q = ImageDraw.Draw(s); [q.line([(20 + a, 38), (21 + a, 38)], fill=(255, 255, 255, 255)) for a in (5, 8)]; im.alpha_composite(s.crop((19, 19, 37, 47)), (x - 8, 1))
        if i == 1: d.polygon([(x - 5, 23), (x + 4, 23), (x + 1, 30)], fill=rgba(M['red'], 3)); d.line([(x - 5, 22), (x + 4, 22)], fill=rgba(CREAM, 4), width=2)
    return outline(im)


def ropes():
    """The wheel and ropes that ring it, and a stool to stand on. 40 wide."""
    im, d = canvas(48, 120); 
    for x in (12, 32): [d.rectangle([x, y, x + 2, y + 1], fill=rgba(LINEN, 3 if (y // 2) % 2 else 1)) for y in range(0, 96, 2)]; fill(im, (x - 2, 74, x + 5, 92), lambda X, Y: tone(M['red'] if (Y // 4) % 2 else CREAM, .8 - (X - x)*.06, X, Y, .2)); d.polygon([(x - 2, 96), (x + 4, 96), (x + 1, 102)], fill=rgba(LINEN, 3))
    fill(im, (4, 106, 44, 110), lambda x, y: tone(HONEY, .9 - (y - 106)*.18, x, y, .3)); [fill(im, (x, 110, x + 4, 119), lambda X, Y: tone(OAK, .7, X, Y, .3)) for x in (8, 36)]; return outline(im)


def coil():
    """Near the viewer: a coil of rope and an oil can."""
    im, d = canvas(52, 34)
    for k in range(4):       # each turn of rope a little higher, its strands showing
        for a in range(0, 360, 3):
            x, y = 18 + (16 - k)*math.cos(math.radians(a)), 25 - k*5 + 6*math.sin(math.radians(a)); d.rectangle([x - 1, y - 2, x + 1, y + 1], fill=rgba(LINEN, (3 if a % 12 < 6 else 2) if a < 180 else 1))
    p = Sculpt(18, 26); p.part('b', 4); p.poly([(2, 12), (14, 12), (16, 25), (0, 25)], 'c'); p.part('s', 1); p.limb([(8, 12, 2), (8, 6, 1), (12, 0, .8)], 'c'); put(im, p.render({'c': COPPER}, ambient=.3), 42, 33); return outline(im)


# ---------------------------------------------------------------- Dormitory
def bunks(v=0):
    """Three bunks high, quilts in every colour, one occupant's feet. 72 wide."""
    im, d = canvas(82, 112); Q = [(M['red'], CREAM), (SKY, STRAW), (CABB, PINK)] if not v else [(FUR, STRAW), (PUMP, CREAM), (M['teal'], PINK)]
    for i in range(3):
        y = 14 + i*32; fill(im, (4, y - 10, 78, y + 18), lambda x, Y: tone(NIGHT, .28, x, Y) if Y < y + 8 else None)
        a, b = Q[i]; fill(im, (22, y + 1, 76, y + 15), lambda x, Y: tone(a if ((x - 22)//7 + (Y - y)//6) % 2 else b, .84 - (Y - y)*.03 - (x - 22)*.003 + .05*math.sin(x*.6), x, Y, .25) if Y > y + 3 - 3*math.sin((x - 22)/54*math.pi) else None)
        p = Sculpt(18, 10); p.part('p', 4); p.ell([0, 1, 16, 9], 'w'); put(im, p.render({'w': WHITE}, ambient=.4), 14, y + 11); fill(im, (2, y + 14, 80, y + 19), lambda x, Y: tone(HONEY, .95 - (Y - y - 14)*.15, x, Y, .3))
    d.ellipse([64, 52 - 5 + 32, 69, 88 - 5], fill=rgba(BELLY, 3)); d.ellipse([70, 79, 75, 83], fill=rgba(BELLY, 3))
    for x in (0, 77): fill(im, (x, 2, x + 5, 111), lambda X, Y: tone(OAK, .82 - (X - x)*.1, X, Y, .3)); d.ellipse([x - 1, 0, x + 5, 5], fill=rgba(BRASS, 3))
    for y in range(24, 108, 9): fill(im, (30, y, 44, y + 2), lambda x, Y: tone(HONEY, .95 - (Y - y)*.3, x, Y))
    for x in (29, 44): fill(im, (x, 16, x + 2, 111), lambda X, Y: tone(HONEY, .8 - (X - x)*.2, X, Y))
    put(im, bear() if not v else goose().resize((37, 37), 0), 62, 48 if not v else 47); return outline(im)


def bear():
    p = Sculpt(16, 18); p.part('b', 4); p.ell([2, 8, 13, 17], 'c'); p.part('h', 4); p.ell([2, 1, 13, 11], 'c'); p.ell([1, 0, 5, 4], 'c'); p.ell([10, 0, 14, 4], 'c'); s = p.render({'c': HONEY}, ambient=.36); q = ImageDraw.Draw(s); q.point([(25, 25), (30, 25), (27, 28), (28, 28)], fill=(20, 8, 20, 255)); return s


def mobile():
    """A paper moon and stars on strings. 50 wide."""
    im, d = canvas(60, 58); d.line([(6, 6), (52, 6)], fill=rgba(OAK, 3), width=2); d.line([(29, 0), (29, 6)], fill=rgba(LINEN, 2))
    for x, y in ((8, 22), (50, 26), (18, 40)): d.line([(x, 7), (x, y - 5)], fill=rgba(LINEN, 2)); d.polygon([(x + r*math.sin(a*math.pi/5), y - r*math.cos(a*math.pi/5)) for a, r in zip(range(10), [6, 2.6]*5)], fill=rgba(STRAW, 3)); d.point([(x - 1, y - 2)], fill=rgba(STRAW, 4))
    d.line([(34, 7), (34, 18)], fill=rgba(LINEN, 2)); fill(im, (22, 16, 48, 46), lambda x, y: tone(CREAM, .85 - (x - 24)*.012, x, y, .3) if math.hypot(x - 35, y - 30) < 12.5 and math.hypot(x - 41, y - 27) > 10 else None); d.line([(26, 30), (28, 31)], fill=(60, 40, 80, 255)); return outline(im)


def trunk():
    """A travelling trunk with a candle and an alarm clock on it. 44 wide."""
    im, d = canvas(50, 46); fill(im, (1, 18, 49, 45), lambda x, y: tone(IRON if x in (1, 2, 12, 13, 36, 37, 47, 48) or y in (18, 29) else M['teal'], .82 - (y - 18)*.012 - x*.004, x, y, .3)); d.rectangle([22, 27, 27, 33], fill=rgba(BRASS, 3))
    d.ellipse([5, 4, 19, 17], fill=rgba(M['red'], 3)); d.ellipse([7, 6, 17, 15], fill=rgba(CREAM, 4)); d.line([(12, 11), (12, 8)], fill=(20, 10, 30, 255)); d.line([(12, 11), (15, 11)], fill=(20, 10, 30, 255)); d.ellipse([5, 2, 9, 5], fill=rgba(BRASS, 3)); d.ellipse([15, 2, 19, 5], fill=rgba(BRASS, 3)); d.rectangle([34, 8, 38, 17], fill=rgba(CREAM, 4)); d.rectangle([31, 16, 41, 18], fill=rgba(BRASS, 3)); d.rectangle([35, 3, 37, 7], fill=(255, 206, 90, 255)); return outline(im)


def slippers():
    """Near the viewer: bunny slippers and a book left open."""
    im, d = canvas(54, 32)
    for x in (4, 22): p = Sculpt(18, 26); p.part('s', 5); p.ell([0, 10, 16, 25], 'p'); p.part('e', 2); p.limb([(4, 12, 2), (2, 2, 2)], 'p'); p.limb([(11, 12, 2), (13, 3, 2)], 'p'); s = p.render({'p': PINK}, ambient=.38); q = ImageDraw.Draw(s); q.point([(25, 35), (31, 35), (28, 37)], fill=(30, 10, 30, 255)); im.alpha_composite(s.crop((19, 19, 38, 46)), (x, 4))
    d.polygon([(40, 30), (47, 20), (54, 30)], fill=rgba(M['teal'], 2)); return outline(im)


# ---------------------------------------------------------------- Hedge Maze
def leafy(shape, w, h, seed=1, r=CABB):
    """Clipped box hedge in any shape: fn(x, y) says what is inside."""
    im, d = canvas(w, h); rng = random.Random(seed); N = [[rng.random() for _ in range(w//2 + 2)] for _ in range(h//2 + 2)]
    def fn(x, y):
        if not shape(x, y): return None
        up = shape(x - 2, y - 3); v = .5 + (.0 if up else .28) - x/w*.16 - y/h*.14 + (N[y//2][x//2] - .5)*.5 - (.22 if not shape(x + 2, y + 2) else 0); return tone(HEDGE if N[y//2][x//2] > .35 else r, v, x, y, .4)
    fill(im, (0, 0, w, h), fn); return im


def topiary_goose():
    """A goose, in box hedge, larger than any gardener would advise. 72 wide."""
    def S(x, y): return math.hypot((x - 44)/28, (y - 62)/18) < 1 or (abs(x - 22 - max(0, y - 40)*.24) < 6.5 and 14 < y < 60) or math.hypot((x - 20)/10, (y - 14)/9) < 1 or (62 < x < 78 and abs(y - 54 + (x - 62)*.7) < 9 - (x - 62)*.5)
    im = leafy(S, 82, 100, 4); d = ImageDraw.Draw(im); d.polygon([(10, 11), (0, 15), (10, 18)], fill=rgba(BEAK, 3)); d.rectangle([16, 11, 18, 13], fill=(20, 10, 24, 255)); [d.rectangle([x, 78, x + 2, 86], fill=rgba(WALNUT, 2)) for x in (38, 50)]
    fill(im, (22, 84, 66, 99), lambda x, y: tone(TERRA, .8 - (x - 22)*.008 + (.15 if y < 87 else 0), x, y, .3) if abs(x - 44) < 22 - max(0, y - 87)*.3 else None); return outline(im)


def topiary_ball():
    def S(x, y): return math.hypot(x - 15, y - 14) < 13.5 or math.hypot(x - 15, y - 36) < 9 or abs(x - 15) < 2 and y < 50
    im = leafy(S, 32, 62, 7); fill(im, (5, 48, 26, 61), lambda x, y: tone(TERRA, .8 - (x - 5)*.014 + (.15 if y < 51 else 0), x, y, .3) if abs(x - 15) < 10 - max(0, y - 51)*.24 else None); return outline(im)


def signpost():
    """Every arrow says MIDDLE, no two agree. 48 wide."""
    im, d = canvas(56, 84); tube(im, (27, 83), (27, 2), 2, 2, OAK)
    for y, s, c in ((6, 1, CREAM), (20, -1, STRAW), (34, 1, SKY), (48, -1, PINK)):
        P = [(8, y), (44, y), (52, y + 5), (44, y + 10), (8, y + 10)]; P = P if s > 0 else [(54 - a, b) for a, b in P]; d.polygon(P, fill=rgba(c, 3)); d.line([P[0], P[1]], fill=rgba(c, 4)); x0 = 13 if s > 0 else 15; [d.rectangle([x0 + i*5, y + 4, x0 + i*5 + (2 if i % 2 else 3), y + 6], fill=(70, 36, 50, 255)) for i in range(5)]
    return outline(im)


def fountain():
    """A small stone fountain with a frog that takes the job seriously. 58 wide."""
    im, d = canvas(66, 66); fill(im, (0, 38, 66, 60), lambda x, y: tone(FIELD, .92 - (y - 38)*.03 - x*.003 - (.3 if (x + 3) % 15 == 0 and y > 44 else 0), x, y, .35) if abs(x - 33) < 32 - max(0, y - 46)*.8 else None); fill(im, (4, 36, 62, 43), lambda x, y: tone(SKY, .7 + .16*math.sin(x*.5 + y), x, y, .4) if math.hypot((x - 33)/28, (y - 39)/3.4) < 1 else None)
    fill(im, (28, 22, 39, 39), lambda x, y: tone(FIELD, .8 - (x - 28)*.03, x, y, .3)); p = Sculpt(24, 18); p.part('b', 5); p.ell([2, 5, 20, 17], 'g'); p.ell([4, 1, 9, 7], 'g'); p.ell([13, 1, 18, 7], 'g'); s = p.render({'g': CABB}, ambient=.34); q = ImageDraw.Draw(s); q.point([(26, 23), (26, 24), (35, 23), (35, 24)], fill=(10, 8, 20, 255)); q.line([(27, 30), (35, 30)], fill=rgba(CABB, 0)); put(im, s, 33, 24)
    for a in (-1, 1): [d.rectangle([33 + a*t*22, 12 - math.sin(t*2.4)*11 + t*t*24, 34 + a*t*22, 13 - math.sin(t*2.4)*11 + t*t*24], fill=rgba(SKY, 4)) for t in [i/16 for i in range(17)]]
    return outline(im)


def barrow():
    """Near the viewer: a wheelbarrow of clippings with the shears stuck in."""
    im, d = canvas(66, 46); im.alpha_composite(leafy(lambda x, y: math.hypot((x - 26)/22, (y - 18)/12) < 1, 54, 24, 3), (8, 2)); d = ImageDraw.Draw(im); d.line([(30, 16), (42, 0)], fill=rgba(M['red'], 3), width=3); d.line([(36, 16), (30, 0)], fill=rgba(M['red'], 3), width=3)
    d.polygon([(8, 18), (62, 18), (52, 34), (18, 34)], fill=rgba(M['teal'], 2)); d.line([(8, 18), (62, 18)], fill=rgba(M['teal'], 4)); tube(im, (52, 32), (65, 24), 1.5, 1.5, OAK); d.ellipse([10, 30, 25, 45], fill=rgba(IRON, 2)); d.ellipse([14, 34, 21, 41], fill=rgba(OAK, 3)); d.rectangle([50, 34, 52, 45], fill=rgba(IRON, 3)); return outline(im)


SPRITES = {
    'loft_rack': (rack, None), 'loft_big': (launcher, None), 'loft_kite': (kite, 'top'), 'loft_vane': (vane, None), 'loft_sock': (windsock, None), 'loft_cargo': (cargo, 'near'), 'loft_broom': (lambda: broom(60, 'red', 13), 'top'),
    'hea_place': (fireplace, None), 'hea_chair': (armchair, None), 'hea_chair_b': (lambda: armchair(M['plum']), None), 'hea_cat': (cat, None), 'hea_logs': (logs, 'near'), **{f'hea_fire_{f}': (lambda f=f: flames(52, 34, f), None) for f in range(3)},
    'lib_ladder': (ladder, None), 'lib_worm': (bookworm, None), 'lib_desk': (readdesk, None),
    'for_furnace': (furnace, None), 'for_anvil': (anvil, None), 'for_bellows': (bellows, None), 'for_tools': (tools, None), 'for_quench': (quench, 'near'), **{f'for_fire_{f}': (lambda f=f: flames(36, 22, f, 5), None) for f in range(3)},
    'bat_tub': (tub, None), 'bat_pipes': (pipes, None), 'bat_towels': (towels, 'top'), 'bat_soap': (soap, 'near'),
    'bel_bell': (bell, 'top'), 'bel_bats': (bats, 'top'), 'bel_ropes': (ropes, None), 'bel_coil': (coil, 'near'),
    'dor_bunks': (bunks, None), 'dor_bunks_b': (lambda: bunks(1), None), 'dor_mobile': (mobile, 'top'), 'dor_trunk': (trunk, None), 'dor_slippers': (slippers, 'near'),
    'maz_goose': (topiary_goose, None), 'maz_ball': (topiary_ball, None), 'maz_sign': (signpost, None), 'maz_fountain': (fountain, None), 'maz_barrow': (barrow, 'near'),
}


def sprites(): return R.finish(SPRITES)


if __name__ == '__main__': R.sheet(sprites(), sys.argv[1])
