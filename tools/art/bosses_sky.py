"""Big Bads that are weather, water, curses and things in the sky. See bosskit.py."""
import math, random
from bosskit import Boss, GROUND


# ================================================================ deluge
def soup_rain(f):
    """Tomato soup, risen in its own bowl, with a ladle and the good croutons."""
    p = Boss(150, 132, f); b = 3*f
    p.arm([(44, 70), (26, 62 + b), (18, 46 + b)], 'soup', 'soup', 5, 5)
    p.puffs([(74, 60 - b, 30), (74, 84, 38), (54, 46 - b, 14), (94, 48 - b, 15), (76, 32 - b, 15), (84, 20 - b, 8), (91, 12 - b, 4)], 'soup', 12)
    p.next(3)
    for x, y in ((50, 40 - b), (102, 70), (88, 30 - b)): p.ell([x - 6, y - 5, x + 6, y + 5], 'orange'); p.mark([(x - 3, y), (x + 3, y)], 1)
    for x, y in ((62, 28 - b), (104, 52), (46, 60)): p.ell([x - 3, y - 3, x + 3, y + 3], 'grass')
    p.eyes(80, 52 - b, 24, 9, (.6, .1), brow='angry', bw=2)
    p.mouth(82, 66 - b, 30, 13)
    p.next(7)      # the bowl
    p.poly([(22, 88), (128, 88), (118, 114), (98, 126), (52, 126), (32, 114)], 'white')
    p.poly([(24, 94), (126, 94), (124, 101), (26, 101)], 'blue')
    p.rect([56, 124, 94, 130], 'white')
    p.next(2); p.ell([18, 82, 132, 92], 'white'); p.ell([24, 84, 126, 90], 'soup')
    for x, h in ((40, 9), (68, 15), (110, 11)): p.next(2); p.limb([(x, 88, 3.4), (x, 88 + h, 3), (x, 90 + h, 3.6)], 'soup')
    p.next(3); p.limb([(122, 78, 2), (134, 40 - b*2, 2)], 'steel'); p.ell([124, 22 - b*2, 146, 40 - b*2], 'steel'); p.ell([128, 23 - b*2, 143, 31 - b*2], 'soup')
    p.arm([(108, 76), (124, 74 - b), (129, 60 - b)], 'soup', 'soup', 5, 5)
    return p.go()


def tide(f):
    """The tide, in from the coast with its luggage: a bucket, a spade and a crab with a view."""
    p = Boss(156, 132, f); b = 2*f
    p.next(16)
    p.poly([(4, 130), (8, 96), (22, 58), (48, 26 - b), (82, 14 - b), (112, 22 - b), (128, 42), (118, 40), (104, 40), (98, 54), (104, 80), (122, 104), (150, 118), (152, 130)], 'sea')
    for k in range(4): p.mark([(14 + k*13, 126), (20 + k*13, 92), (36 + k*11, 58), (60 + k*8, 36)], 1, 2)
    p.puffs([(56, 22 - b, 8), (72, 13 - b, 9), (90, 12 - b, 9), (107, 18 - b, 9), (121, 30 - b, 8), (128, 42, 7), (123, 52, 5), (112, 46, 5)], 'foam', 6)
    p.puffs([(8, 126, 6), (24, 127, 5), (112, 126, 6), (128, 124, 8), (144, 127, 7), (96, 128, 5)], 'foam', 5)
    p.eyes(74, 58, 26, 10, (.6, 0), brow='angry', bm='foam', bw=3)
    p.mouth(76, 74, 32, 16)
    p.arm([(100, 92), (120, 88), (134, 76 - b)], 'sea', 'foam', 6, 6)
    p.next(4); p.poly([(124, 72 - b), (150, 72 - b), (146, 94 - b), (128, 94 - b)], 'cap'); p.rect([123, 70 - b, 151, 75 - b], 'star')
    p.pole(140, 70 - b, 146, 48 - b, 'wood'); p.next(2); p.poly([(141, 50 - b), (152, 52 - b), (150, 36 - b), (145, 34 - b)], 'blue')
    p.next(4); x, y = 44, 16 - b                       # the crab
    for s in (-1, 1):
        for k in range(3): p.limb([(x + s*7, y + 3, 1.2), (x + s*(13 + k), y + 3 + k*2, 1)], 'cap')
        p.limb([(x + s*8, y, 1.6), (x + s*14, y - 7 - f*2, 1.6)], 'cap'); p.ell([x + s*15 - 4, y - 14 - f*2, x + s*15 + 4, y - 6 - f*2], 'cap')
    p.ell([x - 11, y - 5, x + 11, y + 7], 'cap'); p.eyes(x, y - 6, 8, 2.6, (.3, 0))
    p.smile(x, y + 1, 6, 2, .8)
    return p.go()


def custard(f):
    """A flood of custard that got this far and is no longer sure about it."""
    p = Boss(150, 132, f); b = 3*f
    p.puffs([(74, 104, 40), (40, 114, 24), (110, 114, 26), (20, 122, 12), (134, 122, 14)], 'custard', 12)
    p.next(14)
    p.poly([(40, 110), (46, 60 + b), (60, 34 + b), (82, 28 + b), (100, 42 + b), (106, 70), (112, 110)], 'custard'); p.ell([46, 24 + b, 104, 82 + b], 'custard')
    p.next(3)
    for x, y0, y1, r in ((52, 60, 92, 4), (62, 76, 104, 3), (98, 66, 98, 4)): p.limb([(x, y0 + b, r*.6), (x, y1 + b, r)], 'custard')
    for x, y in ((24, 118), (126, 116), (66, 118), (92, 122)): p.mark([(x - 7, y), (x, y - 2), (x + 7, y)], 2)
    p.eyes(80, 54 + b, 26, 9, (.2, .7), brow='sad', bm='brown', bw=2)
    p.next(1); p.limb([(68 + i*3, 74 + b + (i % 2)*3, 1.3) for i in range(9)], 'K')       # a wobbly mouth
    p.arm([(52, 86), (58, 98), (70, 96 - f)], 'custard', 'custard', 4, 4, aim=0); p.arm([(104, 88), (98, 100), (86, 97 - f)], 'custard', 'custard', 4, 4, aim=math.pi)
    p.pole(100, 34 + b, 122, 2 + b, 'steel', 2); p.next(3); p.ell([116, -12 + b, 132, 8 + b], 'steel'); p.mark([(120, -7 + b), (122, 2 + b)], 2)
    p.next(4); p.ell([62, 10 + b, 82, 29 + b], 'cap'); p.limb([(72, 12 + b, 1), (76, 2 + b, 1), (86, -4 + b, 1)], 'grass')
    p.next(1); p.ell([66, 13 + b, 70, 17 + b], 'X')
    p.drop(116, 58 + 4*f, 2.6, 'comet')
    return p.go()


def drizzle(f):
    """A drizzle in full waterproofs. It is not enjoying this either."""
    p = Boss(150, 132, f); b = 2*f
    p.pole(136, 100, 140, 16, 'wood', 1.8)                                  # a very small umbrella, off to one side
    y = 30 + 2*f
    p.next(9); p.ell([112, y - 24, 168, y + 22], 'velvet'); p.next(1); p.rect([110, y + 1, 170, y + 24], '.')
    for x in (119, 131, 149, 161): p.next(4); p.limb([(x, y - 1, 5.6), (x, y + .5, 5.6)], 'velvet')
    p.next(2); p.mark([(140, y - 22), (131, y - 10), (126, y + 2)], -1); p.mark([(140, y - 22), (149, y - 10), (154, y + 2)], -1); p.limb([(140, y - 24, 1.6), (140, y - 29, 1.2)], 'star')
    p.pole(136, 100, 139, y + 6, 'wood', 1.8)
    for i, (x, y) in enumerate(((22, 92), (38, 108), (110, 108), (126, 90), (98, 96), (52, 94), (136, 112), (14, 114))):
        p.next(2); p.drop(x, y + (6*f if i % 2 else -4*f), 2.6, 'comet')
    for x, l in ((60, 2*f), (90, 2 - 2*f)): p.leg(x, 80, l, 'cloud', 'star', 5, 16)
    for x, l in ((60, 2*f), (90, 2 - 2*f)): p.next(3); p.rect([x - 8, 106 - l, x + 8, 124 - l], 'star'); p.rect([x - 9, 105 - l, x + 9, 109 - l], 'orange')
    p.puffs([(74, 60 + b, 30), (42, 66 + b, 22), (108, 66 + b, 22), (24, 74 + b, 13), (126, 74 + b, 13), (58, 80 + b, 15), (92, 80 + b, 15)], 'cloud', 12)
    p.eyes(78, 62 + b, 28, 9, (.3, .5), lid=.5, mat='cloud', brow='sad', bw=2.2)
    p.smile(80, 84 + b, 24, -6, 1.6)
    p.next(5)   # the rain hat
    p.poly([(38, 44 + b), (50, 14 + b), (76, 6 + b), (104, 14 + b), (116, 44 + b)], 'star')
    p.next(4); p.ell([22, 36 + b, 134, 52 + b], 'star'); p.poly([(22, 44 + b), (10, 56 + b), (40, 50 + b)], 'star')
    p.mark([(76, 8 + b), (76, 36 + b)], -1); p.mark([(56, 14 + b), (48, 38 + b)], -1); p.mark([(98, 14 + b), (106, 38 + b)], -1)
    p.arm([(116, 78 + b), (128, 86), (134, 78)], 'cloud', 'cloud', 5, 5)
    return p.go()


def fountain(f):
    """A fountain with ideas: beret, brush, palette, and water going everywhere."""
    p = Boss(150, 134, f)
    p.next(4)
    for s in (-1, 1):
        for k, (dx, h) in enumerate(((30, 44), (50, 24))):
            top = 30 - h + (3 if f == k % 2 else 0)
            p.next(3); p.limb([(74 + s*(3 + dx*t), 30 - (30 - top)*4*t*(1 - t)*1.1 + 26*t*t, 3.4 - 1.6*t) for t in [i/10 for i in range(11)]], 'comet')
            for t in (.3, .62, .9): p.mark([(74 + s*dx*t, top + 6), (74 + s*(dx*t + 4), top + 4)], 2)
        for x, y in ((62, 34), (88, 42), (24, 22), (6, 30)): p.next(1); p.drop(74 + s*x*.9, y + (6*f if x % 4 else -4*f), 2, 'comet')
    p.next(5); p.poly([(8, 112), (142, 112), (130, 128), (20, 128)], 'cloud'); p.rect([14, 126, 136, 131], 'cloud')
    p.next(3); p.ell([4, 104, 146, 118], 'cloud'); p.ell([12, 106, 138, 114], 'sea')
    p.next(8); p.rect([54, 56, 94, 110], 'cloud'); p.poly([(50, 110), (98, 110), (92, 96), (56, 96)], 'cloud')
    p.next(4); p.poly([(26, 38), (122, 38), (104, 56), (44, 56)], 'cloud'); p.next(3); p.ell([22, 32, 126, 44], 'cloud'); p.ell([30, 34, 118, 41], 'sea')
    for x in (34, 60, 88, 112): p.next(2); p.limb([(x, 38, 2.4), (x, 48 + (x % 7) + 3*f, 2.6)], 'sea')
    p.eyes(76, 68, 22, 8, (.5, -.4), brow='up', bw=1.8)
    p.tache(78, 82, 24, 6, 'hairk'); p.smile(80, 90, 12, 3)
    p.next(5); p.ell([46, 10, 100, 34], 'cap'); p.ell([42, 18, 82, 36], 'cap'); p.limb([(72, 10, 1.6), (75, 3, 1.4)], 'cap')
    p.arm([(94, 84), (116, 86), (126, 70 - 4*f)], 'cloud', 'white', 4, 5)
    p.pole(120, 80 - 4*f, 138, 48 - 4*f, 'wood', 1.6); p.next(2); p.poly([(135, 50 - 4*f), (142, 53 - 4*f), (145, 38 - 4*f)], 'giggle')
    p.arm([(54, 84), (34, 92), (24, 82)], 'cloud', 'white', 4, 5)
    p.next(3); p.ell([0, 66, 34, 88], 'wood')
    for x, y, c in ((8, 74, '#ff5a5a'), (16, 71, '#ffd84a'), (25, 73, '#5ad4ff'), (12, 81, '#8aff7a'), (28, 80, '#d08aff')): p.next(1); p.ell([x - 3, y - 2, x + 3, y + 2], c)
    return p.go()


# ================================================================ tempest
def teacups(f):
    """A storm in, and of, a teapot, throwing the good china."""
    p = Boss(156, 132, f); b = 3*f
    p.puffs([(70, 104, 26), (36, 108, 20), (104, 108, 21), (16, 116, 12), (126, 116, 13), (54, 118, 15), (88, 118, 15)], 'storm', 9)
    p.next(3); p.poly([(44, 116), (56, 116), (50, 124), (58, 124), (40, 142), (46, 128), (38, 128)], 'star'); p.poly([(98, 114), (110, 114), (104, 122), (112, 122), (96, 140), (101, 126), (93, 126)], 'star')
    p.next(5); p.limb([(38, 50 - b, 4), (18, 48 - b, 4), (12, 66 - b, 4), (24, 82 - b, 4), (40, 82 - b, 4)], 'white')
    p.next(5); p.limb([(104, 80 - b, 10), (122, 66 - b, 7), (130, 46 - b, 5)], 'white'); p.ell([124, 38 - b, 138, 48 - b], 'white')
    p.next(16); p.ell([32, 32 - b, 114, 102 - b], 'white')
    p.next(1)
    for x, y in ((44, 84), (58, 92), (88, 92), (102, 82)): p.star(x, y - b, 5, 'blue', 6, .5); p.ell([x - 1.5, y - 1.5 - b, x + 1.5, y + 1.5 - b], 'star')
    p.next(4); p.ell([46, 24 - b - 4*f, 100, 42 - b - 4*f], 'white'); p.rect([48, 35 - b - 4*f, 98, 38 - b - 4*f], 'blue'); p.ell([67, 14 - b - 4*f, 79, 26 - b - 4*f], 'blue')
    p.eyes(76, 58 - b, 28, 10, (.6, .1), brow='angry', bw=2.6)
    p.mouth(78, 74 - b, 30, 13, lower=True)
    for i in range(3): p.next(2); p.puffs([(134 + i*6, 34 - b - i*11 - 3*f, 4 + i*1.6)], 'foam', 3)
    p.cup(20, 24 + 6*f, 1.1, 'white', 'cap', -.6); p.cup(118, 14 - 6*f, 1.1, 'white', 'grass', .7); p.cup(142, 86 + 6*f, 1, 'white', 'purple', .4)
    return p.go()


def tidy_tornado(f):
    """A tornado in a headscarf. It has a system."""
    p = Boss(150, 132, f); s = 1 if f else -1
    rows = [(130, 7), (118, 13), (106, 19), (94, 26), (81, 33), (67, 41), (51, 49), (33, 56)]
    for i, (y, w) in enumerate(rows):
        x = 74 + s*(3 if i % 2 else -3)*(1 - i/12)
        p.next(6); p.ell([x - w, y - 13, x + w, y + 3], 'wind')
        p.mark([(x - w*.7, y - 3), (x - w*.2, y), (x + w*.5, y - 1)], -1); p.mark([(x - w*.4, y - 9), (x + w*.3, y - 8)], 1)
    p.eyes(80, 48, 28, 10, (.4, .3), brow='flat', bm='brown', bw=2)
    p.smile(82, 66, 18, 4, 1.6); p.blush(80, 61, 48, 4)
    p.next(5); p.poly([(20, 30), (40, 6), (76, -4), (112, 6), (130, 30), (76, 24)], 'cap')      # the headscarf
    for x, y in ((44, 14), (62, 6), (82, 12), (102, 8), (112, 22), (56, 20), (34, 24)): p.next(1); p.ell([x - 2.4, y - 2.4, x + 2.4, y + 2.4], 'X')
    p.next(3); p.poly([(76, -2), (56, -16 + 2*f), (60, 2)], 'cap'); p.poly([(76, -2), (98, -16 - 2*f), (92, 2)], 'cap'); p.ell([70, -6, 82, 4], 'cap')
    p.next(3); p.poly([(56, 84), (98, 84), (92, 112), (62, 112)], 'white'); p.rect([68, 92, 86, 102], 'pinkish')     # a pinny
    p.arm([(108, 78), (126, 76), (134, 62 - 5*f)], 'wind', 'star', 4, 5)
    p.pole(130, 74 - 5*f, 138, 44 - 5*f, 'wood', 1.6)
    p.puffs([(138, 40 - 5*f, 6), (133, 32 - 5*f, 6), (144, 32 - 5*f, 6), (139, 24 - 5*f, 6)], 'giggle', 3)       # feather duster
    p.arm([(44, 80), (22, 82), (14, 66 + 4*f)], 'wind', 'star', 4, 5)
    p.pole(20, 92 + 4*f, 6, 40 + 4*f, 'wood', 1.6); p.next(2); p.poly([(-4, 42 + 4*f), (14, 36 + 4*f), (10, 14 + 4*f), (-12, 20 + 4*f)], 'custard'); p.mark([(0, 38 + 4*f), (-6, 20 + 4*f)], -1); p.mark([(6, 36 + 4*f), (2, 18 + 4*f)], -1)
    for x, y, a in ((116, 102 - 4*f, .7), (34, 108 + 4*f, -.6)):       # spoons, being filed
        p.next(2); p.limb([(x, y, 1), (x + 14*math.cos(a), y - 14*math.sin(a), 1)], 'steel'); p.ell([x - 5, y - 3, x + 3, y + 4], 'steel')
    return p.go()


def gale(f):
    """The wind off the corner of an old map, who has views on your hat."""
    p = Boss(164, 126, f); b = 2*f
    for x, y, r, t in ((22, 96, 17, 1.4), (46, 112, 14, 1.3), (12, 54, 14, 1.4)): p.next(4); p.curl(x, y, r + b, 3, t, 'wind', 5, start=.4, end=3)
    p.puffs([(62, 60, 40), (34, 48, 22), (40, 82, 22), (62, 24, 20), (84, 28, 18), (78, 92, 22), (30, 68, 20)], 'wind', 14)
    p.next(8); p.ell([82, 58, 116, 90], 'wind'); p.ell([48, 62, 78, 90], 'wind')      # puffed cheeks
    p.blush(82, 76, 46, 6, '#ffa8b4')
    p.next(5); p.ell([84, 46, 104, 62], 'wind')                                         # nose
    p.eyes(78, 40, 30, 9, (.7, -.1), brow='angry', bm='navy', bw=2.8)
    p.tache(92, 66, 34, 8, 'foam')
    p.next(2); p.ell([92, 74, 106, 87], 'K'); p.ell([95, 77, 103, 84], '#5a0c1c')
    p.next(2)                                                                           # the opinion itself
    for i, (y0, y1, l) in enumerate(((78, 66, 46), (81, 81, 54), (84, 96, 46))):
        l += 6*f if i % 2 else -4*f
        p.limb([(108, y0, 2.4), (108 + l*.6, (y0 + y1)/2, 2), (108 + l, y1, 1)], 'foam')
    p.tophat(140, 48 - 6*f, 20, 17, tilt=6)
    p.next(3); p.poly([(136, 114 + 4*f), (150, 88 + 4*f), (158, 112 + 4*f)], 'purple'); p.next(2); p.ell([128, 108 + 4*f, 166, 117 + 4*f], 'purple'); p.star(149, 104 + 4*f, 4, 'star')
    p.next(3); p.ell([110, 18 + 4*f, 128, 34 + 4*f], 'custard'); p.next(2); p.ell([102, 28 + 4*f, 136, 35 + 4*f], 'custard')
    return p.go()


def shy_thunder(f):
    """A thunderstorm with one line, which it has forgotten."""
    p = Boss(160, 134, f); b = 2*f
    p.next(3); p.rect([4, 122, 156, 131], 'wood')
    for x in range(16, 156, 14): p.mark([(x, 122), (x, 131)], -1)
    p.next(2); p.rect([10, 10, 150, 124], 'night')
    p.next(2); p.poly([(60, 10), (100, 10), (146, 124), (56, 124)], '#4a4468')          # a spotlight
    p.puffs([(92, 78 + b, 27), (68, 86 + b, 17), (118, 86 + b, 18), (82, 60 + b, 16), (106, 62 + b, 15), (80, 98 + b, 14), (106, 98 + b, 14)], 'storm', 10)
    p.next(3); p.poly([(96, 108 + b), (108, 108 + b), (102, 115), (110, 115), (96, 128), (100, 118), (92, 118)], 'star')
    p.eyes(94, 74 + b, 26, 10, (-.7 if f else .7, .2), brow='sad', bm='cloud', bw=2.4, pupil=.35)
    p.next(1); p.limb([(84 + i*2.6, 92 + b + (i % 2)*3, 1.3) for i in range(9)], 'K')
    p.drop(124, 66 + 5*f, 3, 'comet'); p.next(2); p.drop(68, 64 - 3*f, 2.4, 'comet')
    for s, x0, x1 in ((1, 8, 52), (-1, 152, 134)):     # the curtains; it has hold of one
        p.next(6); p.poly([(x0, 8), (x1 + s*12, 8), (x1, 60), (x1 + s*4, 126), (x0 - s*2, 126)], 'velvet')
        for k in range(1, 5): p.mark([(x0 + (x1 + s*10 - x0)*k/5, 14), (x0 + (x1 - x0)*k/5, 60), (x0 + (x1 + s*3 - x0)*k/5, 124)], -1 if k % 2 else 1, 2)
    p.next(5); p.rect([0, -2, 160, 14], 'velvet')
    for x in range(10, 160, 20): p.ell([x - 10, 6, x + 10, 24], 'velvet'); p.next(2); p.limb([(x, 24, 1.4), (x, 28, 2)], 'star'); p.next(5)
    p.next(2); p.rect([0, -5, 160, 1], 'star')
    p.arm([(72, 96 + b), (60, 100 + b), (52, 88 + b)], 'storm', 'storm', 4, 5, aim=math.pi)
    p.pole(140, 126, 134, 84, 'steel', 1.4); p.next(3); p.ell([126, 74, 139, 87], 'steel')
    return p.go()


def rearranging_wind(f):
    """A foreman of the winds: hard hat, clipboard, somebody's armchair."""
    p = Boss(160, 132, f); s = 4*f
    p.next(7); p.curl(76, 106, 44, 8, 1.6, 'wind', 9, start=0, squash=.5, end=5)
    p.next(12); p.limb([(74, 112, 14), (66, 90, 20), (76, 64, 27), (80, 52, 29)], 'wind')
    for y, w in ((108, 14), (96, 20), (84, 24)): p.mark([(72 - w, y - 3), (72, y + 2), (72 + w, y - 4)], -1); p.mark([(72 - w*.6, y - 8), (72 + w*.6, y - 8)], 1)
    p.eyes(86, 52, 24, 9, (.5, .4), lid=.3, mat='wind', brow='flat', bm='brown', bw=2.4)
    p.tache(90, 70, 26, 8, 'brown'); p.smile(90, 78, 10, -2)
    p.next(6); p.ell([48, 6, 116, 56], 'star'); p.rect([46, 34, 118, 40], 'star')
    p.next(3); p.ell([42, 30, 128, 42], 'star'); p.next(3); p.limb([(80, 4, 4), (82, 30, 4)], 'star')
    p.eyes(86, 52, 24, 9, (.5, .4), lid=.3, mat='wind')
    p.arm([(54, 78), (30, 74), (20, 54 - s)], 'wind', 'wind', 6, 6)                      # one armchair, held aloft
    y = 46 - s
    p.next(4); p.rect([2, y - 34, 36, y - 4], 'purple'); p.next(4); p.rect([-2, y - 18, 42, y], 'purple'); p.next(3); p.ell([-7, y - 24, 6, y - 8], 'purple'); p.rect([-7, y - 16, 6, y], 'purple'); p.ell([34, y - 24, 47, y - 8], 'purple'); p.rect([34, y - 16, 47, y], 'purple')
    for x in (0, 40): p.next(2); p.rect([x - 2, y, x + 2, y + 6], 'wood')
    p.next(3); p.rect([8, y - 16, 32, y - 9], 'giggle')
    p.arm([(100, 84), (122, 90), (132, 82)], 'wind', 'wind', 6, 5)
    p.next(3); p.rect([124, 54, 152, 90], 'wood'); p.next(1); p.rect([127, 58, 149, 87], 'paper'); p.rect([133, 52, 143, 58], 'steel')
    for i in range(4): p.next(1); p.limb([(130, 64 + i*6, .8), (133, 66 + i*6, .8), (136, 62 + i*6, .8)], '#c02030'); p.rect([138, 64 + i*6, 146, 65 + i*6], '#5a5470')
    p.next(3); p.poly([(126, 118 - s), (140, 118 - s), (133, 98 - s)], 'cone'); p.rect([122, 117 - s, 144, 121 - s], 'cone'); p.next(1); p.poly([(129, 110 - s), (137, 110 - s), (135, 105 - s), (131, 105 - s)], 'X')
    return p.go()


# ================================================================ curses
def curse_body(p, b, mat, x=74, top=30, w=34):
    """A curse: a ghostly head with a wisp of tail."""
    p.next(14)
    p.ell([x - w, top + b, x + w, top + w*2 + b], mat)
    p.poly([(x - w, top + w + b), (x + w, top + w + b), (x + w*.8, top + w*2.1 + b), (x + w*.1, 122 + b), (x - w*.7, 128), (x - w*1.3, 116), (x - w*.7, 116), (x - w*.8, top + w*2 + b)], mat)


def hiccups(f):
    """A curse with the hiccups. Every spell it casts goes off early."""
    p = Boss(150, 134, f); b = -9 if f else 0
    curse_body(p, b, 'curse', 70, 34, 38)
    p.next(4); p.poly([(44, 48 + b), (28, 22 + b), (56, 38 + b)], 'curse'); p.poly([(96, 46 + b), (110, 18 + b), (82, 38 + b)], 'curse')
    p.next(8); p.ell([84, 66 + b, 112, 90 + b], 'curse'); p.ell([32, 66 + b, 58, 90 + b], 'curse')
    p.blush(72, 78 + b, 52, 6, '#ff8ad0')
    if f: p.eyes(74, 60 + b, 28, 12, (.2, -.2), brow='up', bw=2, pupil=.3); p.mouth(76, 76 + b, 12, 13, False, False, 'o')
    else: p.eyes(74, 60, 28, 9, (.3, .4), brow='sad', bw=2); p.next(1); p.limb([(66 + i*3, 82 + (i % 2)*2, 1.4) for i in range(7)], 'K')
    p.arm([(94, 98 + b), (104, 104 + b), (96, 92 + b) if not f else (112, 88 + b)], 'curse', 'curse', 5, 5)
    p.arm([(44, 98 + b), (28, 96 + b), (20, 82 + b)], 'curse', 'curse', 5, 5)
    if f:
        p.next(3); p.star(122, 28, 27, 'star', 9, .66); p.text(123, 28, 'HIC!', 'K', 'big')
        for x, y in ((16, 40), (8, 60)): p.spark(x, y, 6, 'glow')
    else:
        p.next(2)
        for x, y, r in ((112, 60, 4), (120, 48, 3), (126, 38, 2)): p.ell([x - r, y - r, x + r, y + r], 'glow')
    return p.go()


def backwards_tuesday(f):
    """Tuesday, walking away from you while facing you, with a clock that has given up."""
    p = Boss(150, 134, f)
    for x, l in ((52, 5*f), (88, 5 - 5*f)): p.next(3); g = GROUND - l; p.limb([(x, 100, 4), (x + 3, g - 4, 4)], 'purple'); p.next(3); p.ell([x - 14, g - 8, x + 7, g], 'hairk')
    p.arm([(24, 74), (8, 84), (0, 72 + 4*f)], 'purple', 'white', 4, 5)
    p.next(5); p.rect([22, 18, 116, 110], 'paper'); p.poly([(116, 98), (104, 110), (116, 110)], 'paper')
    p.next(2); p.poly([(104, 110), (104, 97), (117, 97)], 'white')
    p.next(5); p.rect([20, 14, 118, 40], 'velvet')
    p.text(69, 28, 'TUESDAY', 'X', 'mid', flip=True)
    p.next(2)
    for x in (34, 54, 84, 104): p.limb([(x, 6, 2.2), (x, 20, 2.2)], 'steel')
    p.eyes(70, 60, 34, 11, (-.7, 0), brow='angry', bw=2.6)
    p.mouth(70, 77, 36, 16, kind='wail')
    p.arm([(114, 72), (128, 62), (132, 50 - 3*f)], 'purple', 'white', 4, 5)
    p.next(5); p.ell([112, 6 - 3*f, 154, 48 - 3*f], 'gold'); p.next(2); p.ell([117, 11 - 3*f, 149, 43 - 3*f], '#fff8e4')
    cx, cy = 133, 27 - 3*f
    p.next(1)
    for k in range(12): a = k*math.pi/6; p.pt([(round(cx + 13*math.cos(a)), round(cy + 13*math.sin(a)))], 'K')
    a = -2.2 - f*1.6; p.limb([(cx, cy, 1.2), (cx + 11*math.cos(a), cy + 11*math.sin(a), .8)], 'K'); p.limb([(cx, cy, 1.4), (cx + 7*math.cos(a*.6), cy + 7*math.sin(a*.6), 1)], '#c02030')
    p.next(2); p.limb([(142 - 28*f, -6, 1.4), (132, -9, 1.4), (122 + 22*f, -6, 1.4)], 'glow'); p.poly([(126, -14), (118, -7), (127, -2)], 'glow')
    return p.go()


def rhymes(f):
    """A long poem in a ruff. It has a second verse. It has a ninth."""
    p = Boss(150, 134, f)
    p.next(4); p.limb([(20, 122, 7), (40, 126, 7), (62, 124, 7), (80, 126, 6)], 'paper'); p.ell([6, 110, 32, 132], 'paper'); p.curl(19, 121, 9, 1, 1.3, 'brown', 1, end=.8)
    p.next(5); p.poly([(38, 24), (112, 20), (108, 60), (114, 92), (104, 124), (44, 126), (50, 92), (40, 60)], 'paper')
    p.next(5); p.ell([28, 8, 122, 28], 'paper'); p.ell([24, 9, 40, 27], 'crumb'); p.ell([110, 9, 126, 27], 'crumb')
    p.eyes(78, 44, 26, 9, (.5, -.3), lid=.35, mat='paper', brow='up', bw=1.8)
    p.next(4); p.limb([(80, 50, 3), (84, 57, 4)], 'paper')
    p.mouth(82, 62, 20, 11, tongue=True, kind='o'); p.tache(83, 60, 20, 4, 'hairk')
    for i, s in enumerate(('A SPOON', 'THE MOON', 'A PRUNE')): p.text(79, 87 + i*11, s, '#3a1060', 'small')
    p.next(4)
    for i in range(9): p.ell([40 + i*8, 73 + (i % 2)*2, 51 + i*8, 82 + (i % 2)*2], 'white')
    p.arm([(108, 86), (126, 88), (136, 72 - 5*f)], 'purple', 'white', 5, 5)
    p.next(3); p.limb([(130, 82 - 5*f, 1), (146, 36 - 5*f, 1)], 'white'); p.poly([(136, 62 - 5*f), (134, 36 - 5*f), (150, 12 - 5*f), (152, 34 - 5*f), (142, 62 - 5*f)], 'giggle'); p.mark([(138, 62 - 5*f), (149, 18 - 5*f)], 2)
    p.arm([(46, 86), (26, 80), (14, 62 + 3*f)], 'purple', 'white', 5, 5)
    p.note(16, 34 - 4*f, '#c58aff', 1.2); p.note(2, 48 + 4*f, '#ffe08a', 1)
    p.next(3); p.ell([54, -6, 104, 12], 'purple'); p.ell([48, 2, 90, 15], 'purple'); p.limb([(92, 0, 2), (112, -8, 4), (124, -2 + 2*f, 2)], 'white')
    return p.go()


def sock(p, pts, cols, band=9):
    """A sock-creature's neck: a thick tube in stripes."""
    p.next(8)
    L = []
    for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0)))
        L += [(x0 + (x1 - x0)*i/n, y0 + (y1 - y0)*i/n, r0 + (r1 - r0)*i/n) for i in range(n)]
    for i, (x, y, r) in enumerate(L): p.ell([x - r, y - r, x + r, y + r], cols[(i//band) % len(cols)])


def button(p, x, y, r, col):
    p.next(2); p.ell([x - r - 1, y - r - 1, x + r + 1, y + r + 1], 'K'); p.ell([x - r, y - r, x + r, y + r], col)
    p.next(1); d = r*.35
    for dx, dy in ((-d, -d), (d, -d), (-d, d), (d, d)): p.ell([x + dx - 1, y + dy - 1, x + dx + 1, y + dy + 1], 'K')


def odd_socks(f):
    """Two socks, not a pair, rising from the laundry. They do not get on."""
    p = Boss(156, 134, f); b = 4*f
    p.puffs([(40, 122, 14), (70, 118, 18), (104, 120, 16), (128, 124, 9), (22, 126, 8)], 'sea', 7)
    p.next(5); p.ell([54, 108, 84, 124], 'giggle'); p.ell([90, 112, 114, 126], 'star'); p.ell([26, 116, 48, 128], 'grass')
    sock(p, [(52, 118, 15), (40, 88, 15), (42, 58 + b, 16), (54, 38 + b, 17)], ['cap', 'white'])
    p.next(9); p.ell([36, 14 + b, 74, 48 + b], 'cap'); p.limb([(60, 30 + b, 13), (80, 28 + b, 10)], 'cap')
    p.next(4); p.limb([(56, 46 + b, 7), (78, 49 + b, 6)], 'cap'); p.next(1); p.poly([(58, 38 + b), (90, 35 + b), (86, 44 + b), (60, 43 + b)], 'K'); p.poly([(66, 41 + b), (92, 48 + b), (72, 46 + b)], '#f0647a')
    button(p, 58, 23 + b, 7, 'star'); button(p, 72, 20 + b, 5, 'blue')
    p.next(3); p.ell([34, 32 + b, 48, 46 + b], 'white')
    sock(p, [(96, 120, 15), (110, 98 - b, 15), (106, 80 - b, 15), (114, 68 - b, 15)], ['grass'])
    p.next(2)
    for x, y in ((98, 108), (112, 100 - b), (98, 90 - b), (114, 84 - b), (106, 116)): p.ell([x - 3.4, y - 3.4, x + 3.4, y + 3.4], 'star')
    p.next(9); p.ell([96, 46 - b, 132, 78 - b], 'grass'); p.limb([(120, 60 - b, 12), (142, 60 - b, 9)], 'grass')
    p.next(1); p.limb([(118, 68 - b, 1.6), (134, 66 - b, 1.6), (149, 69 - b, 1.6)], 'K')
    button(p, 116, 54 - b, 6, 'X'); button(p, 132, 52 - b, 7, 'giggle')
    p.next(2)
    for i in range(5): p.limb([(98 + i*5, 48 - b - (i % 2)*2, 1.4), (94 + i*5, 36 - b - (i % 3)*3, 1.4)], 'cone')      # a tuft of wool
    p.next(2); p.ell([92, 56 - b, 102, 66 - b], 'grass'); p.ell([94, 58 - b, 100, 64 - b], '#ffd0a8')                        # a hole, and a toe
    return p.go()


def giggles(f):
    """It started with one snort. It has feathers now and nobody is safe."""
    p = Boss(150, 134, f); b = 4*f
    p.next(6)                                                                       # a jester's cap
    for pts, m in (([(52, 44, 12), (30, 26 + b, 9), (12, 34 + b, 4)], 'purple'), ([(98, 44, 12), (122, 24 - b, 9), (142, 32 - b, 4)], 'star'), ([(75, 40, 14), (76, 14 + b, 9), (86, -4 + b, 4)], 'cap')):
        p.next(6); p.limb(pts, m); p.next(3); x, y, _ = pts[-1]; p.ell([x - 5, y - 2, x + 5, y + 8], 'gold'); p.pt([(x, y + 5)], 'K')
    p.next(16); p.ell([30, 34, 120, 118], 'giggle'); p.poly([(56, 112), (96, 112), (84, 130), (66, 130)], 'giggle')
    p.next(3); p.poly([(32, 58), (42, 40), (75, 34), (108, 40), (118, 58), (96, 48), (75, 54), (54, 48)], 'purple')
    p.shut(76, 66, 36, 9, True, 2)
    p.mouth(77, 74, 58, 32 + 3*f, lower=False)
    for s in (-1, 1): p.next(2); p.drop(77 + s*36, 80 + 7*f, 4, 'comet'); p.drop(77 + s*44, 66 - 3*f, 3, 'comet')
    for s, x in ((-1, 34), (1, 118)):
        ex, ey = x + s*22, 92 - s*8*(f*2 - 1)
        p.arm([(x, 96), (x + s*12, 104), (ex, ey)], 'giggle', 'white', 4, 5)
        p.next(3); p.limb([(ex, ey, 1), (ex + s*10, ey - 32, 1)], 'white'); p.poly([(ex + s*2, ey - 10), (ex - s*2, ey - 26), (ex + s*10, ey - 44), (ex + s*16, ey - 26), (ex + s*8, ey - 10)], 'wind'); p.mark([(ex + s*3, ey - 8), (ex + s*10, ey - 40)], 2)
    p.text(18, 58 + 6*f, 'HA', '#ffc4e2', 'big'); p.text(136, 56 - 6*f, 'HEE', '#ffe670', 'big')
    return p.go()


# ================================================================ the sky
def eclipse(f):
    """The eclipse, which came for the afternoon and has unpacked."""
    p = Boss(156, 134, f)
    p.next(3)
    for k in range(20):
        a = k*math.pi/10; r = (62 if (k + f) % 2 else 52)
        p.poly([(76 + 44*math.cos(a - .15), 60 + 44*math.sin(a - .15)), (76 + r*math.cos(a), 60 + r*math.sin(a)), (76 + 44*math.cos(a + .15), 60 + 44*math.sin(a + .15))], 'ray' if k % 2 else 'sun')
    p.next(3); p.ell([28, 12, 124, 108], 'sun')
    p.next(18); p.ell([33, 17, 119, 103], 'night')
    for x, y, r in ((52, 34, 5), (104, 78, 6), (48, 80, 4)): p.next(2); p.ell([x - r, y - r, x + r, y + r], '#120e20')
    p.eyes(82, 54, 30, 11, (.3, .3), lid=.5, mat='night', brow='up', bm='sun', bw=2)
    p.smile(84, 78, 26, 5, 1.8, '#ffd44a')
    p.arm([(114, 78), (130, 84), (138, 70 - 2*f)], 'night', 'sun', 5, 6)
    p.next(4); p.rect([128, 48 - 2*f, 150, 68 - 2*f], 'white'); p.next(2); p.limb([(150, 52 - 2*f, 2), (157, 56 - 2*f, 2), (150, 64 - 2*f, 2)], 'white'); p.star(139, 58 - 2*f, 6, 'star')
    for i in range(2): p.next(2); p.limb([(134 + i*9, 43 - 2*f, 1.6), (137 + i*9 - 3*f, 36, 1.8), (134 + i*9, 29, 1.2)], 'foam')
    p.arm([(40, 86), (24, 92), (20, 102)], 'night', 'sun', 5, 5)                    # a suitcase, unpacked
    p.next(5); p.rect([0, 106, 44, 130], 'fur'); p.rect([0, 114, 44, 118], 'cap'); p.next(2); p.rect([18, 100, 28, 106], 'brown'); p.rect([8, 120, 20, 127], 'star')
    p.next(3); p.ell([54, 118, 78, 130], 'cap'); p.ell([68, 122, 88, 130], 'cap'); p.next(3); p.ell([92, 118, 114, 130], 'cap'); p.ell([104, 122, 124, 130], 'cap')      # slippers
    p.puffs([(58, 120, 5), (96, 120, 5)], 'white', 3)
    return p.go()


def jelly_meteor(f):
    """Strawberry, by the look of it, and coming in at an angle."""
    p = Boss(156, 134, f); w = 3*f
    p.next(4)
    for pts, m in (([(70, 60, 32), (34, 28 - w, 18), (2, -4, 3)], 'ray'), ([(80, 56, 26), (50, 18 + w, 14), (28, -12, 2)], 'ray'), ([(60, 78, 26), (22, 56 + w, 13), (-10, 36, 2)], 'ray'), ([(74, 64, 28), (44, 38, 15), (16, 14 + w, 2)], 'sun'), ([(76, 66, 24), (54, 48, 12), (36, 34, 2)], 'star')): p.next(4); p.limb(pts, m)
    p.next(12)
    top, bot = 38 + w, 122
    p.poly([(56 - w, bot), (60, 74), (72, top + 6), (112, top + 6), (124, 74), (132 + w, bot)], 'jelly'); p.ell([70, top, 114, top + 18], 'jelly'); p.ell([52 - w, 110, 136 + w, 130], 'jelly')
    for x0, x1 in ((66, 60), (80, 76), (104, 108), (118, 126)): p.mark([(x0 + 8 if x0 < 90 else x0 - 4, top + 10), (x0, 80), (x1, 122)], -1, 2)
    p.mark([(74, top + 12), (68, 78), (64, 100)], 2, 2)
    p.eyes(98, 74 + w, 26, 10, (.5, .5), brow='up', bw=2)
    p.mouth(99, 90 + w, 26, 14)
    p.next(3); p.puffs([(92, top + 1, 11), (80, top + 5, 7), (104, top + 5, 7), (92, top - 8, 7)], 'foam', 5); p.next(4); p.ell([86, top - 26, 100, top - 12], 'cap'); p.limb([(93, top - 24, 1), (100, top - 33, 1)], 'grass')
    p.next(2); p.ell([40, 124, 148, 133], 'white'); p.next(2); p.ell([52 - w, 120, 136 + w, 130], 'jelly')
    return p.go()


def lost_comet(f):
    """It has been past this tower twice already."""
    p = Boss(160, 126, f); b = 3*f
    for pts, m in (([(100, 66, 34), (44, 44 - b, 18), (0, 20, 3)], 'sea'), ([(96, 78, 28), (42, 78 + b, 14), (-6, 74, 2)], 'sea'), ([(100, 60, 28), (58, 24 + b, 12), (26, -4, 2)], 'sea'), ([(100, 68, 28), (56, 58, 14), (18, 48 + b, 2)], 'comet'), ([(100, 70, 22), (66, 68, 10), (40, 66, 2)], 'foam')): p.next(5); p.limb(pts, m)
    p.next(14); p.ell([70, 32, 138, 100], 'comet')
    for x, y, r in ((84, 48, 5), (80, 78, 6), (120, 90, 4)): p.next(2); p.ell([x - r, y - r*.8, x + r, y + r*.8], 'sea')
    p.eyes(110, 58, 26, 10, (.2, .8), brow='sad', bw=2.2)
    p.next(1); p.limb([(100, 80, 1.6), (108, 76, 1.6), (116, 79, 1.6), (122, 77, 1.6)], 'K')
    p.next(3); p.poly([(80, 92 + b), (102, 100 + b), (124, 90 + b), (146, 98 + b), (148, 126 + b), (126, 118 + b), (104, 128 + b), (82, 120 + b)], 'paper'); p.mark([(102, 100 + b), (104, 128 + b)], -2, 2); p.mark([(124, 90 + b), (126, 118 + b)], -2, 2)
    p.next(1); p.limb([(88, 108 + b, 1), (98, 114 + b, 1), (110, 108 + b, 1), (118, 112 + b, 1)], '#c02030'); p.limb([(134, 102 + b, 1), (140, 109 + b, 1)], '#c02030'); p.limb([(140, 102 + b, 1), (134, 109 + b, 1)], '#c02030')
    for x, y in ((92, 100), (112, 118), (130, 114)): p.next(1); p.ell([x - 2, y - 2 + b, x + 2, y + 2 + b], '#3e943a')
    p.next(3); p.ell([74, 98 + b, 86, 110 + b], 'comet'); p.ell([142, 102 + b, 154, 114 + b], 'comet')
    p.text(138, 22 - b, '?', '#ffe670', 'huge'); p.text(152, 38 + b, '?', '#a4e4fa', 'mid')
    p.next(3); p.ell([78, 22, 120, 42], 'fur'); p.next(2); p.ell([72, 36, 138, 45], 'fur')         # a travelling cap
    return p.go()


def moon_nap(f):
    """The moon, off duty, in the good nightcap."""
    p = Boss(150, 134, f); b = 2*f
    p.puffs([(74, 116, 26), (40, 120, 18), (110, 120, 18), (20, 124, 9), (130, 124, 9)], 'storm', 8)
    p.next(14)
    out = [(76 + 50*math.cos(a), 62 + b + 50*math.sin(a)) for a in [math.radians(d) for d in range(50, 311, 8)]]
    inn = [(104 + 40*math.cos(a), 58 + b + 40*math.sin(a)) for a in [math.radians(d) for d in range(286, 75, -8)]]
    p.poly(out + inn, 'moon')
    p.next(4); p.poly([(62, 50 + b), (84, 60 + b), (66, 70 + b)], 'moon')                       # nose in profile
    for x, y, r in ((42, 46, 5), (36, 70, 6), (52, 92, 5), (46, 30, 3)): p.next(2); p.ell([x - r, y - r + b, x + r, y + r + b], 'moon'); p.mark([(x - r, y + b), (x, y - r + b), (x + r, y + b)], -1)
    p.next(1); p.limb([(50 + i*2.2, 54 + b + 4*math.sin(i*.52), 1.5) for i in range(7)], 'K')
    p.next(2); p.ell([65, 76 + b, 73 + b, 85 + 2*b], 'K'); p.blush(56, 72 + b, 0, 5, '#f8a88a')
    p.next(6); p.poly([(42, 34 + b), (62, 2 + b), (94, -2 + b), (124, 14 + b), (136, 38 + 2*b), (124, 36 + b), (106, 26 + b), (90, 28 + b)], 'blue')
    for x, y in ((66, 18), (84, 10), (102, 14), (120, 24)): p.next(1); p.star(x, y + b, 4, '#ffe670')
    p.puffs([(40, 36 + b, 6), (50, 31 + b, 6), (61, 28 + b, 6), (72, 26 + b, 6), (83, 26 + b, 6), (93, 28 + b, 6)], 'white', 4); p.puffs([(134, 44 + 2*b, 8)], 'white', 5)
    p.next(6); p.poly([(20, 92), (50, 88 + b), (92, 98 + b), (128, 96), (132, 118), (90, 124), (22, 120)], 'velvet')       # a blanket
    for x in range(30, 128, 16): p.mark([(x, 92), (x + 2, 122)], 1, 3)
    p.mark([(22, 106), (130, 108)], 1, 3)
    p.zed(100, 70 - b, 6, '#fff4a8'); p.zed(114, 54 + b, 8, '#fff4a8'); p.zed(132, 60 - b, 10, '#fff4a8') if f else p.zed(130, 58, 9, '#fff4a8')
    return p.go()


def star_shuffle(f):
    """Gerald, a constellation, moving some stars about until it looks right."""
    p = Boss(156, 134, f); b = 2*f
    L = [(18, 26), (34, 12 + b), (52, 20), (40, 36), (56, 56)]                     # the Spoon
    p.next(1)
    for a, c in zip(L, L[1:]): p.limb([(*a, 1), (*c, 1)], '#a4b4fa')
    p.limb([(*L[3], 1), (*L[0], 1)], '#a4b4fa')
    for i, (x, y) in enumerate(L): p.next(2); p.star(x, y, 8 if (i + f) % 2 else 6, 'comet')
    for x, l in ((72, 3*f), (98, 3 - 3*f)): p.leg(x, 98, l, 'star', 'cap', 5, 12)
    p.next(10); p.star(86, 66, 52, 'star', 5, .56)
    p.eyes(88, 58, 24, 9, (.5, -.5), brow='flat', bm='brown', bw=2.4)
    p.tache(90, 74, 40, 10, 'brown'); p.smile(90, 84, 12, 3, 1.4)
    p.next(4); p.poly([(76, 86), (90, 92), (76, 98)], 'cap'); p.poly([(104, 86), (90, 92), (104, 98)], 'cap'); p.ell([86, 88, 94, 96], 'cap')
    p.next(3); p.star(142, 32 - 3*b, 15, 'giggle')
    p.eyes(142, 31 - 3*b, 8, 2.4, (0, .5)); p.smile(142, 37 - 3*b, 5, -1.6, .8)
    p.next(3); p.ell([126, 40 - 3*b, 138, 52 - 3*b], 'white'); p.next(3); p.ell([22, 58, 36, 70], 'white')
    p.next(2); p.limb([(29, 64, 1.4), (20, 90, 1.4)], 'wood'); p.rect([12, 88, 30, 92], 'wood')       # a paintbrush for the sky
    p.poly([(12, 92), (30, 92), (27, 106 + b), (15, 104)], 'sea')
    return p.go()


DRAW = {k.__name__: k for k in (soup_rain, tide, custard, drizzle, fountain, teacups, tidy_tornado, gale, shy_thunder, rearranging_wind,
        hiccups, backwards_tuesday, rhymes, odd_socks, giggles, eclipse, jelly_meteor, lost_comet, moon_nap, star_shuffle)}
