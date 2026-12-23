"""Big Bads that are wild magic, rifts, visitors, seasons, dinner and sleep. See bosskit.py."""
import math
from bosskit import Boss, GROUND


# ================================================================ wild
def runaway_colours(f):
    """All the colours, making a run for it, in the shape of the only animal they could agree on."""
    p = Boss(160, 132, f); s = 1 if f else -1
    R = ['cap', 'cone', 'star', 'grass', 'sea', 'curse']
    for i, m in enumerate(R):                                                      # a rainbow of a tail, dripping behind
        p.next(4); y = 52 + i*7
        p.limb([(66, y, 4.6), (36, y - 6 + 4*s*math.sin(i), 4.4), (10 + (i % 3)*6, y - 2 - 4*s*math.cos(i), 3)], m)
        p.next(2); p.drop(6 + (i % 3)*6, y + 12 + 3*s, 2.4, m)
    for x0, y0, x1, y1, m in ((66, 98, 48 + 10*s, 124, 'sea'), (80, 100, 88 - 12*s, 126, 'curse'), (104, 98, 100 + 12*s, 126, 'cap'), (114, 94, 126 - 10*s, 124, 'cone')):
        p.next(4); p.limb([(x0, y0, 7), ((x0 + x1)/2 + 4, (y0 + y1)/2, 6), (x1, y1 - 4, 5)], m); p.next(3); p.ell([x1 - 7, y1 - 7, x1 + 11, y1 + 3], m)
    p.next(16); p.ell([48, 46, 126, 108], 'star')
    for x0, x1, m in ((50, 64, 'curse'), (62, 76, 'sea'), (76, 90, 'grass'), (104, 126, 'cone')):      # it is, regrettably, plaid
        pts = []
        for y in range(47, 108):
            w = 39*math.sqrt(max(0, 1 - ((y - 77)/31)**2)); a, b = max(x0, 87 - w), min(x1, 87 + w)
            if a < b: p.line([(a, y), (b, y)], m)
    for y in (62, 78, 94): p.mark([(50, y), (124, y)], 1, 2)
    p.next(12); p.ell([92, 14, 142, 66], 'giggle'); p.next(6); p.ell([122, 36, 154, 62], 'giggle')
    for i, m in enumerate(R[:5]): p.next(3); p.limb([(98 + i*7, 22 - i % 2*2, 4), (90 + i*8, 4 + 3*s*(i % 2), 2)], m)
    p.eyes(120, 34, 24, 11, (.7, .2), brow='up', bw=1.8)
    p.mouth(134, 48, 24, 12)
    for x, y, m in ((146, 14, 'star'), (154, 26, 'sea'), (20, 30, 'grass'), (36, 22, 'cap')): p.next(2); p.drop(x, y - 3*s, 3, m)
    return p.go()


def gravity_holiday(f):
    """Gravity, on its day off. The furniture has noticed."""
    p = Boss(160, 134, f); b = 3*f
    p.next(4); p.curl(74, 70, 72, 72, 1, 'custard', 4, squash=.24, end=4)             # a rubber ring of an orbit
    p.next(18); p.ell([32, 24, 116, 108], 'sea')
    p.next(1)
    for q in ([(40, 46), (54, 34), (66, 38), (62, 52), (48, 60)], [(84, 28), (102, 36), (106, 50), (94, 48)], [(48, 84), (66, 80), (70, 92), (58, 102)], [(96, 84), (110, 74), (108, 90)]): p.poly(q, 'grass')
    p.next(4)
    for i in range(24):
        a = math.pi*i/23
        for m, lo, hi in (('cap', 0, 1),): 
            p.next(3); p.ell([74 + 72*math.cos(a) - 6, 78 + 20*math.sin(a) - 6, 74 + 72*math.cos(a) + 6, 78 + 20*math.sin(a) + 6], 'white' if i//3 % 2 else 'cap')
    p.next(3)                                                                         # sunglasses
    for x in (62, 92): p.ell([x - 13, 44, x + 13, 64], 'hairk'); p.rect([x - 13, 43, x + 13, 53], 'hairk')
    p.rect([72, 44, 82, 48], 'hairk'); p.mark([(54, 60), (62, 47)], 3, 2); p.mark([(84, 60), (92, 47)], 3, 2)
    p.smile(82, 72, 24, 6, 1.8)
    p.next(3); p.poly([(74, 26), (48, 10), (102, 10)], 'cap'); p.next(4); p.limb([(75, 26, 1.4), (75, 4, 1.4)], 'wood')
    for i, m in enumerate(('cap', 'white', 'cap', 'white')): p.next(2); p.poly([(75, 2), (46 + i*15, 20), (61 + i*15, 20)], m)
    p.arm([(112, 62), (128, 52), (136, 38 - b)], 'sea', 'sea', 4, 5)
    p.next(3); p.poly([(128, 16 - b), (148, 16 - b), (145, 38 - b), (131, 38 - b)], 'soup'); p.pole(142, 18 - b, 148, 2 - b, 'giggle', 1.2); p.next(2); p.ell([124, 11 - b, 134, 22 - b], 'star')
    y = 16 + 2*b                                                                      # a chair, a cat and a teacup, adrift
    p.next(3); p.poly([(6, y), (12, y - 2), (18, y + 18), (12, y + 20)], 'wood'); p.poly([(12, y + 18), (32, y + 12), (34, y + 17), (14, y + 23)], 'wood'); p.limb([(16, y + 22, 1.4), (20, y + 34, 1.4)], 'wood'); p.limb([(31, y + 17, 1.4), (35, y + 28, 1.4)], 'wood')
    p.cup(144, 112 - b, 1, 'white', 'purple', .9)
    y = 118 - 2*b; p.next(5); p.ell([12, y - 7, 36, y + 6], 'hairk'); p.ell([30, y - 13, 45, y + 1], 'hairk'); p.poly([(31, y - 9), (32, y - 17), (37, y - 12)], 'hairk'); p.poly([(39, y - 12), (43, y - 17), (44, y - 9)], 'hairk'); p.limb([(13, y - 2, 2), (4, y - 12, 1.6), (8, y - 20, 1.2)], 'hairk')
    for x in (18, 24, 30): p.limb([(x, y + 4, 1.8), (x + 2, y + 11, 1.6)], 'hairk')
    p.eyes(38, y - 6, 7, 2.4, (0, .5), white='E')
    return p.go()


def damp_portal(f):
    """A portal to somewhere damp, with what lives there leaning out to look."""
    p = Boss(150, 134, f); s = 3*f
    p.next(6)
    for i in range(22):
        a = i*math.pi/11
        p.next(4); p.ell([72 + 54*math.cos(a) - 10, 66 + 58*math.sin(a) - 9, 72 + 54*math.cos(a) + 10, 66 + 58*math.sin(a) + 9], 'stone' if i % 3 else 'moss')
    p.next(10); p.ell([26, 16, 118, 116], 'void')
    p.next(3); p.curl(72, 66, 40, 4, 2.2, 'curse', 3, start=f*1.2, squash=1.05, end=1.5)
    for x0, sw, m in ((44, -1, 'alien'), (104, 1, 'alien')):                            # tentacles over the sill
        p.next(5); p.limb([(72 + sw*20, 96, 8), (72 + sw*38, 104, 7), (72 + sw*56, 112 - s, 5.5), (72 + sw*64, 100 - s, 4), (72 + sw*58, 92 - s, 2.4)], m)
        for t in ((38, 109), (50, 114 - s), (60, 111 - s)): p.next(1); p.ell([72 + sw*t[0] - 2, t[1] - 2, 72 + sw*t[0] + 2, t[1] + 2], '#ffc4e2')
    p.next(14); p.ell([42, 46, 104, 108], 'alien'); p.next(8); p.ell([40, 34, 66, 62], 'alien'); p.ell([80, 34, 106, 62], 'alien')
    p.eyes(74, 48, 40, 10, (.5, .1), lid=.3, mat='alien')
    p.smile(74, 70, 44, 10, 1.8); p.blush(74, 72, 58, 4)
    p.next(3); p.limb([(88, 80, 4), (98, 86 + s, 4), (102, 94 + s, 3)], 'giggle')                       # tongue
    p.next(5); p.ell([50, 14, 98, 40], 'pinkish'); p.next(3); p.puffs([(48 + i*10, 34, 6) for i in range(6)], 'white', 3)      # a shower cap
    for x, y in ((24, 24), (120, 30), (36, 122), (112, 124), (132, 58)): p.next(2); p.drop(x, y + (6*f if x % 8 else 0), 3, 'comet')
    p.next(3); p.ell([18, 122, 134, 134], 'sea')
    return p.go()


def talking_echoes(f):
    """An echo with its own horn, mid-argument with itself."""
    p = Boss(160, 134, f); b = 3*f
    p.next(5); p.rect([22, 98, 90, 124], 'wood'); p.next(3); p.rect([16, 122, 96, 130], 'wood'); p.rect([18, 94, 94, 100], 'wood')
    p.next(2); p.ell([24, 86, 88, 98], 'hairk'); p.ell([46, 89, 66, 95], 'cap')
    p.eyes(56, 108, 24, 7, (.7, -.4), brow='angry', bw=2); p.smile(56, 118, 16, -2, 1.4)
    p.pole(92, 112, 104, 112, 'steel', 2); p.next(2); p.ell([100, 104 + b*2, 110, 114 + b*2], 'gold')
    p.next(6); p.limb([(52, 88, 5), (38, 74, 5), (38, 58, 7), (56, 48, 10), (76, 46 - b, 15)], 'gold')
    p.next(12); p.poly([(68, 34 - b), (112, 0 - b), (126, 20 - b), (128, 60 - b), (116, 84 - b), (72, 62 - b)], 'gold')
    p.next(6); p.ell([92, -4 - b, 142, 88 - b], 'gold'); p.next(5); p.ell([98, 3 - b, 137, 81 - b], 'velvet')
    for i in range(7):                                                                 # teeth round the bell
        for y, s in ((8 - b, 1), (76 - b, -1)): 
            x = 106 + i*4; k = abs(i - 3); p.next(2); p.poly([(x - 2.4, y + s*k*1.6), (x + 2.4, y + s*k*1.6), (x + 1.4, y + s*(k*1.6 + 7)), (x - 1.4, y + s*(k*1.6 + 7))], 'white')
    p.next(5); p.ell([106, 40 - b, 130, 70 - b], 'giggle'); p.limb([(118, 60 - b, 7), (134, 64 - b, 6), (142, 74 - b + b*2, 4)], 'giggle')
    p.eyes(98, -4 - b, 20, 8, (.5, .3), brow='angry', bw=2.2) 
    for i, r in enumerate((10, 18, 26)):
        p.next(2); p.limb([(142 + r*math.cos(a), 38 - b + r*1.4*math.sin(a), 1.8) for a in [j*.14 - .7 for j in range(11)]], ('glow', 'comet', 'star')[(i + f) % 3])
    p.text(20, 20 + b, 'NO.', '#a4e4fa', 'mid'); p.text(26, 42 - b, 'NO?', '#ffc4e2', 'big')
    return p.go()


def opinion_mushrooms(f):
    """Three mushrooms, and what they think."""
    p = Boss(156, 134, f); b = 3*f
    def shroom(x, y, w, h, cap, look, spots='X'):
        p.next(8); p.limb([(x, y + h*.2, w*.26), (x + 1, 112, w*.3), (x, 118, w*.3)], 'crumb')
        p.next(12); p.ell([x - w, y - h*.75, x + w, y + h*.75], cap); p.next(1)
        p.next(3); p.ell([x - w*.94, y + h*.16, x + w*.94, y + h*.62], 'cream')
        for k in range(-4, 5): p.mark([(x + k*w*.1, y + h*.24), (x + k*w*.2, y + h*.52)], -1)
        for dx, dy, r in ((-.5, -.25, .16), (.1, -.5, .2), (.6, -.15, .13), (-.1, -.02, .1)): p.next(1); p.ell([x + dx*w - r*w, y + dy*h - r*w*.8, x + dx*w + r*w, y + dy*h + r*w*.8], spots)
    shroom(30, 66 + b, 28, 30, 'curse', 0)
    p.eyes(32, 92 + b*.3, 15, 6, (.8, 0), lid=.4, mat='crumb', brow='flat', bw=1.6); p.smile(32, 104, 10, -3)
    p.arm([(20, 104), (6, 102), (2, 92 - b)], 'crumb', 'crumb', 3, 4, fingers=0, aim=-1.57)
    shroom(124, 74 - b, 28, 28, 'star', 0, '#c86a10')
    p.eyes(122, 98 - b*.3, 15, 6, (-.8, 0), brow='angry', bw=1.6); p.mouth(122, 108, 14, 6, kind='wail', tongue=False)
    shroom(78, 36, 46, 44, 'cap', 0)
    p.eyes(82, 74, 24, 9, (.5, -.2), lid=.25, mat='crumb', brow='up', bw=2)
    p.next(2); p.limb([(94 + 11*math.cos(a), 74 + 11*math.sin(a), 1.3) for a in [i*.4 for i in range(17)]], 'gold'); p.limb([(94, 85, .8), (98, 100, .8), (92, 112, .8)], 'gold')     # a monocle
    p.tache(82, 92, 24, 6, 'fur'); p.mouth(84, 96, 11, 7, teeth=False)
    p.arm([(94, 106), (106, 118), (118, 112 - 4*f)], 'crumb', 'crumb', 4, 5, fingers=1, aim=-1.2)
    p.next(4); p.ell([46, 122, 110, 134], 'grass'); p.ell([10, 124, 56, 134], 'grass'); p.ell([96, 124, 146, 134], 'grass')
    return p.go()


NEWT = {'pink': ('pinkish', 'giggle', 'foam'), 'golden': ('custard', 'cone', 'white'), 'midnight': ('storm', 'curse', 'cloud'), 'olive': ('moss', 'soup', 'crumb')}
def enormous_newt(f, skin='pink'):
    """The Enormous Newt, really an axolotl: far too big, delighted to be here, waving."""
    body, gill, belly = NEWT[skin]; far = 'gill_far'
    p = Boss(164, 140, f); w = 9*f
    p.next(9); p.limb([(56, 112, 17), (32, 118, 13), (12, 112, 9), (2, 96 - w*.5, 5), (4, 84 - w*.5, 2)], body)
    p.next(3); p.limb([(44, 98, 3), (24, 102, 5), (8, 96, 5), (-4, 84 - w*.5, 3)], gill)
    def gills(x, y, angs, L, m):
        for a in angs:
            a += .1*f; ca, sa = math.cos(a), math.sin(a); p.next(4)
            p.limb([(x, y, 5), (x + ca*L*.6, y + sa*L*.6, 4), (x + ca*L, y + sa*L, 2.4)], m)
            for k in range(3, 10):
                bx, by = x + ca*L*k/9, y + sa*L*k/9
                for sd in (-1, 1): p.limb([(bx, by, 1.6), (bx - sa*sd*7 + ca*4, by + ca*sd*7 + sa*4, 1)], m)
    gills(122, 26, (-.95, -.35, .2), 34, gill)
    p.next(16); p.ell([40, 62, 112, 130], body); p.next(6); p.ell([58, 74, 106, 128], belly)
    for y in range(86, 122, 9): p.mark([(62, y), (82, y + 3), (102, y)], -1)
    for x, l in ((52, 2*f), (98, 2 - 2*f)): p.next(8); p.ell([x - 16, 108 - l, x + 14, 130 - l], body); [p.ell([x - 14 + k*9, 124 - l, x - 4 + k*9, 132 - l], body) for k in range(3)]
    gills(50, 26, (-2.2, -2.8, 2.95), 34, gill)
    p.next(18); p.ell([38, 6, 134, 76], body)
    p.eyes(90, 34, 58, 9, (.3, .1), pupil=.86)
    p.next(1); p.limb([(90 + 34*t, 50 + 13*(1 - t*t), 1.6) for t in [i/8 - 1 for i in range(17)]], 'K')
    p.mouth(92, 61, 18, 8, teeth=False); p.blush(90, 50, 74, 6, '#ff7a9a')
    p.next(5); p.poly([(74, 10), (70, -8), (80, -1), (88, -12), (96, -1), (106, -8), (102, 10)], 'gold')       # nobody has the heart to say
    for x in (80, 88, 96): p.next(1); p.ell([x - 2, 2, x + 2, 6], '#e02848')
    p.arm([(108, 86), (128, 82), (142, 66 - w)], body, body, 7, 7, fingers=4, aim=-1.2)
    p.arm([(46, 88), (34, 96), (44, 104)], body, body, 6, 6, aim=.2)
    return p.go()


# ================================================================ blight
def leaf_blight(f):
    """The tea plant, after the blight: potted in its own teapot, and blaming you."""
    p = Boss(150, 134, f); b = 3*f
    def leaf(x, y, a, L, m, w=.3):
        ca, sa = math.cos(a), math.sin(a); p.next(3)
        pts = [(x + ca*L*t - sa*L*w*math.sin(math.pi*t)*s, y + sa*L*t + ca*L*w*math.sin(math.pi*t)*s) for s, T in ((1, [i/8 for i in range(9)]), (-1, [1 - i/8 for i in range(9)])) for t in T]
        p.poly(pts, m); p.mark([(x, y), (x + ca*L, y + sa*L)], -2)
        for t in (.35, .6): p.next(1); p.ell([x + ca*L*t - sa*L*.12 - 2, y + sa*L*t + ca*L*.12 - 2, x + ca*L*t - sa*L*.12 + 2, y + sa*L*t + ca*L*.12 + 2], '#4a2410')
    p.next(5); p.limb([(74, 100, 6), (68, 70, 6), (76, 40, 5)], 'fur')
    for x, y, a, L, m in ((68, 78, 2.6, 40, 'wilt'), (70, 70, .5, 42, 'wilt'), (72, 84, .15, 46, 'moss'), (68, 88, 3.0, 44, 'moss')): leaf(x, y, a + .08*f, L, m)
    for x, y, a, L, m in ((74, 44, -2.6, 46, 'wilt'), (78, 42, -.5, 46, 'wilt'), (74, 34, -2.0, 40, 'moss'), (78, 34, -1.1, 40, 'moss'), (76, 30, -1.57, 36, 'wilt')): leaf(x, y, a - .06*f, L, m)
    p.next(13); p.ell([48, 24, 106, 78], 'wilt')
    p.eyes(80, 46, 24, 9, (.6, .1), brow='angry', bm='#2a1408', bw=2.6, white='#f6ecb0')
    p.mouth(82, 60, 26, 10, kind='wail', tongue=False)
    p.next(1)
    for x, y, r in ((58, 60, 3), (62, 34, 3), (98, 66, 3)): p.ell([x - r, y - r, x + r, y + r], '#6a3416')
    p.next(5); p.limb([(36, 104, 3.6), (22, 100, 3.6), (22, 116, 3.6), (38, 120, 3.6)], 'sea'); p.next(5); p.limb([(108, 118, 7), (124, 108, 5), (132, 94, 4)], 'sea')
    p.next(12); p.ell([34, 88, 114, 134], 'sea'); p.next(3); p.ell([42, 84, 106, 98], 'sea'); p.ell([48, 86, 100, 95], 'earth')
    p.next(1)
    for x in (54, 74, 94): p.star(x, 114, 6, 'X', 6, .5); p.ell([x - 1.5, 112.5, x + 1.5, 115.5], 'star')
    for x, y in ((20, 126), (130, 128), (142, 118 + b)): p.next(2); p.ell([x - 7, y - 3, x + 7, y + 3], 'wilt'); p.mark([(x - 6, y), (x + 6, y)], -1)
    return p.go()


# ================================================================ colossus
def walking_hill(f):
    """A hill that had been meaning to go for a walk since the last ice age."""
    p = Boss(164, 134, f); s = 6*f
    for x, l in ((50, s), (104, 6 - s)):
        p.next(8); p.limb([(x, 92, 13), (x + 3, 118 - l, 12)], 'earth'); p.next(5); p.ell([x - 14, 116 - l, x + 24, 131 - l], 'stone')
        for k in range(3): p.next(3); p.ell([x + 6 + k*6, 119 - l, x + 14 + k*6, 130 - l], 'stone')
    p.next(18); p.poly([(8, 98), (16, 66), (36, 40), (62, 24), (90, 22), (116, 38), (136, 62), (146, 98), (120, 108), (76, 112), (34, 108)], 'earth')
    p.next(12); p.poly([(4, 70), (18, 44), (42, 24), (68, 10), (92, 9), (120, 24), (142, 48), (152, 70), (140, 66), (134, 76), (124, 64), (114, 68), (104, 58), (90, 62), (72, 57), (58, 66), (48, 60), (38, 74), (28, 64), (18, 78)], 'grass')
    p.eyes(92, 74, 32, 11, (.6, .2), lid=.35, mat='earth', brow='up', bm='grass', bw=3)
    p.next(5); p.ell([88, 78, 104, 94], 'stone')
    p.smile(96, 98, 40, 5, 2)
    p.next(3); p.limb([(38, 26, 3), (38, 10, 2.4)], 'wood')                              # one tree, hanging on
    p.puffs([(38, 0 + f, 11), (29, 8 + f, 8), (47, 8 + f, 8)], 'grass', 6)
    p.next(2); p.poly([(62, 0), (82, 0), (82, 13), (62, 13)], 'paper'); p.next(3); p.poly([(58, 2), (72, -12), (86, 2)], 'cap'); p.next(1); p.rect([69, 4, 75, 13], '#5a2e12'); p.rect([77, 4, 80, 7], 'E')
    p.puffs([(80, -16 - 2*f, 3), (86, -22 - 2*f, 4)], 'foam', 3)
    for x, y in ((112, 14), (130, 34)):                                                  # sheep, unbothered
        y -= 2*f; p.puffs([(x - 5, y, 5), (x + 2, y - 1, 6), (x - 1, y + 2, 5)], 'white', 3); p.next(2); p.ell([x + 5, y - 5, x + 12, y + 2], 'hairk'); p.next(1); p.ell([x + 8, y - 3, x + 10, y - 1], 'X')
        for k in (-4, 2): p.next(1); p.rect([x + k, y + 5, x + k + 1, y + 9], 'K')
    p.pole(22, 62, 22, 38, 'wood', 1.4); p.next(2); p.poly([(8, 34), (28, 34), (34, 39), (28, 44), (8, 44)], 'paper'); p.text(18, 39, 'SEA', 'K')
    return p.go()


# ================================================================ rifts
def tear(p, f, x=70):
    """A jagged rip in the world, glowing at the edges."""
    pts = [(x, -8), (x + 14, 14), (x + 10, 26), (x + 34, 44), (x + 28, 62), (x + 44, 84), (x + 28, 100), (x + 24, 130), (x - 22, 130), (x - 28, 104), (x - 44, 88), (x - 30, 64), (x - 38, 46), (x - 14, 28), (x - 18, 14)]
    for m, k in (('glow', 1.14), ('X', 1.05), ('void', .96)):
        p.next(3 if m != 'void' else 8); p.poly([(x + (a - x)*k + (2*f - 1)*(i % 2), 61 + (b - 61)*(k if b < 128 else 1)) for i, (a, b) in enumerate(pts)], m)
    for i, (a, b) in enumerate(((x - 12, 40), (x + 10, 52), (x + 22, 78), (x - 26, 82), (x + 2, 20), (x - 4, 96))): p.spark(a, b, 4 if (i + f) % 2 else 2, '#dca4ff')


def squid(p, x, y, s, f, m='pinkish'):
    p.next(6); p.poly([(x - 9*s, y), (x, y - 26*s), (x + 9*s, y)], m); p.ell([x - 11*s, y - 12*s, x + 11*s, y + 8*s], m)
    for i in range(5): p.next(2); p.limb([(x - 8*s + i*4*s, y + 6*s, 2.2*s), (x - 10*s + i*5*s, y + 14*s, 1.8*s), (x - 9*s + i*5*s + (2*f - 1)*(3 if i % 2 else -3), y + 21*s, 1.2*s)], m)
    p.eyes(x, y - 2*s, 10*s, 4*s, (.4, .1)); p.smile(x, y + 4*s, 6*s, 2)
    p.next(2); p.poly([(x - 6*s, y + 9*s), (x, y + 11*s), (x - 6*s, y + 14*s)], 'cap'); p.poly([(x + 6*s, y + 9*s), (x, y + 11*s), (x + 6*s, y + 14*s)], 'cap')


def lobster(p, x, y, s, f):
    for q in (-1, 1):
        p.next(3); p.limb([(x + q*7*s, y, 2.4*s), (x + q*15*s, y - 6*s, 2.4*s), (x + q*16*s, y - 14*s - 3*f, 2.4*s)], 'cap'); p.next(3); p.ell([x + q*16*s - 6*s, y - 26*s - 3*f, x + q*16*s + 6*s, y - 12*s - 3*f], 'cap'); p.next(1); p.poly([(x + q*16*s, y - 18*s - 3*f), (x + q*16*s - 3*s, y - 28*s - 3*f), (x + q*16*s + 3*s, y - 28*s - 3*f)], '#5a1ea0')
        for k in range(3): p.next(2); p.limb([(x + q*6*s, y + (4 + k*4)*s, 1.4), (x + q*13*s, y + (8 + k*4)*s, 1.2)], 'cap')
    p.next(6); p.ell([x - 9*s, y - 12*s, x + 9*s, y + 12*s], 'cap'); p.poly([(x - 7*s, y + 8*s), (x + 7*s, y + 8*s), (x + 9*s, y + 24*s), (x - 9*s, y + 24*s)], 'cap')
    for k in range(3): p.mark([(x - 8*s, y + (11 + k*4)*s), (x + 8*s, y + (11 + k*4)*s)], -2)
    p.eyes(x, y - 5*s, 9*s, 4*s, (.4, 0)); p.smile(x, y + 3*s, 7*s, 2)


def tiny_knight(p, x, y, s, f):
    p.next(3); p.rect([x - 5*s, y + 4*s, x + 5*s, y + 15*s], 'steel')
    for q in (-3, 3): p.next(2); p.rect([x + q*s - 2, y + 14*s, x + q*s + 2, y + 20*s - (2*f if q > 0 else 0)], 'steel')
    p.next(5); p.ell([x - 8*s, y - 10*s, x + 8*s, y + 7*s], 'steel'); p.next(1); p.rect([x - 5*s, y - 3*s, x + 8*s, y + 1*s], 'K'); p.ell([x - 1*s, y - 2.6*s, x + 1.6*s, y + .4*s], 'E'); p.ell([x + 4*s, y - 2.6*s, x + 6.6*s, y + .4*s], 'E')
    p.next(2); p.limb([(x - 1, y - 10*s, 2*s), (x - 7*s, y - 17*s, 2*s), (x - 12*s, y - 14*s, 1.4*s)], 'cap'); p.pole(x + 9*s, y + 12*s, x + 14*s, y - 12*s - 3*f, 'steel', 1.4)


def teapot(p, x, y, s, f, m='sea'):
    p.next(3); p.limb([(x - 9*s, y - 5*s, 2*s), (x - 16*s, y - 4*s, 2*s), (x - 15*s, y + 5*s, 2*s), (x - 9*s, y + 6*s, 2*s)], m); p.next(3); p.limb([(x + 9*s, y + 5*s, 4*s), (x + 16*s, y - 2*s, 2.6*s), (x + 18*s, y - 9*s, 2.2*s)], m)
    p.next(6); p.ell([x - 13*s, y - 11*s, x + 13*s, y + 12*s], m); p.next(3); p.ell([x - 8*s, y - 14*s - 3*f, x + 8*s, y - 7*s - 3*f], m); p.ell([x - 2*s, y - 18*s - 3*f, x + 2*s, y - 13*s - 3*f], 'star')
    p.eyes(x, y - 3*s, 10*s, 3.6*s, (.3, -.3)); p.mouth(x, y + 3*s, 8*s, 5*s, teeth=False); p.note(x + 20*s, y - 16*s - 4*f, '#ffe08a')


def small_cloud(p, x, y, s, f, m='cloud'):
    p.puffs([(x, y - 2*s, 11*s), (x - 11*s, y + 3*s, 8*s), (x + 11*s, y + 3*s, 8*s)], m, 6)
    p.eyes(x, y - 2*s, 11*s, 4*s, (.6, 0), lid=.35, mat=m, brow='angry', bw=1.4); p.mouth(x + 1, y + 5*s, 8*s, 4*s, kind='wail', teeth=False, tongue=False)
    p.next(3); p.ell([x + 12*s, y - 20*s - 2*f, x + 28*s, y - 8*s - 2*f], 'white'); p.text(x + 20*s, y - 14*s - 2*f, '!!', '#c02030')


CREW = {'polite_squids': squid, 'lobsters_in_hats': lobster, 'very_small_knights': tiny_knight, 'singing_teapots': teapot, 'opinionated_clouds': small_cloud}
def crowded_rift(f, skin='polite_squids'):
    """A rift, and everyone trying to come through it at once."""
    p = Boss(156, 138, f); tear(p, f, 72); C = CREW[skin]
    spots = [(76, 28, .72), (46, 62, .95), (98, 70, 1.05), (66, 100, 1.2), (122, 108, 1), (22, 110, .9)]
    for i, (x, y, s) in enumerate(spots):
        fr = (f + i) % 2; C(p, x, y - 2*fr, s, fr)
        if skin == 'lobsters_in_hats': p.tophat(x, y - 2*fr - 10*s, 16*s, 13*s, band=('velvet', 'star', 'grass')[i % 3])
        if skin == 'polite_squids' and i % 2: p.tophat(x, y - 2*fr - 20*s, 13*s, 9*s)
    return p.go()


def sock_portal(f):
    """Where the socks went. It turns out to be a washing machine. It was always a washing machine."""
    p = Boss(150, 134, f); s = 2 if f else -2
    p.next(8); p.poly([(20 + s, 8), (124 + s, 8), (122, 124), (22, 124)], 'white')
    for x in (32, 112): p.next(3); p.rect([x - 7, 122, x + 7, 130], 'steel')
    p.next(3); p.rect([24 + s, 12, 120 + s, 30], 'cloud')
    for x, m in ((34, 'cap'), (48, 'star')): p.next(2); p.ell([x + s - 5, 16, x + s + 5, 26], m)
    p.next(1); p.rect([84 + s, 15, 114 + s, 27], '#123a1c'); p.text(99 + s, 21, '99:99', '#8affa0')
    p.next(5); p.ell([26, 34, 118, 124], 'steel')
    p.next(10); p.ell([34, 42, 110, 116], 'void'); p.next(3); p.curl(72, 79, 34, 3, 2, 'glow', 3, start=f*2, end=1.5)
    p.eyes(74, 60, 34, 10, (.4, .4), brow='angry', bm='#f4b0ff', bw=2.4)
    for i in range(6): x = 46 + i*10; p.next(2); p.poly([(x - 4, 76), (x + 5, 76), (x + 1, 85)], 'white')
    def sk(x, y, a, m, n, L=1):
        ca, sa = math.cos(a), math.sin(a); T = lambda u, v: (x + (u*ca - v*sa)*L, y + (u*sa + v*ca)*L)
        p.next(5); P = [T(0, -16), T(0, 0), T(3, 7), T(13, 9)]
        p.limb([(*P[0], 5.4*L), (*P[1], 5.4*L), (*P[2], 5.6*L), (*P[3], 4.6*L)], m)
        for v in (-15, -7): q = T(0, v); p.next(2); p.limb([(*T(-4, v), 2*L), (*T(4, v), 2*L)], n)
        q = T(12, 9); p.next(2); p.ell([q[0] - 4*L, q[1] - 4*L, q[0] + 4*L, q[1] + 4*L], n)
    sk(60, 108 + s, .3, 'cap', 'white'); sk(88, 112 - s, -.3, 'grass', 'star', 1.1); sk(112, 104 + s, -1.1, 'sea', 'white'); sk(34, 116 - s, .9, 'star', 'cap')
    sk(134, 60 - 3*s, .5, 'giggle', 'white'); sk(12, 66 + 3*s, -.6, 'curse', 'star'); sk(128, 122, .1, 'cone', 'white', .9); sk(72, 0 + s, .8, 'sea', 'cap', .9)
    return p.go()


def reflections(f):
    """Your reflection, stepping out. It has better posture and it wants a word."""
    p = Boss(150, 138, f); s = 3*f
    p.next(5); p.ell([14, -4, 104, 128], 'gold'); p.next(3)
    for i in range(12): a = i*math.pi/6; p.next(4); p.ell([59 + 44*math.cos(a) - 7, 62 + 65*math.sin(a) - 7, 59 + 44*math.cos(a) + 7, 62 + 65*math.sin(a) + 7], 'gold')
    p.next(5); p.ell([22, 5, 96, 119], 'ice'); p.mark([(34, 88), (60, 16)], 2, 4); p.mark([(44, 98), (74, 22)], 2, 2)
    p.next(4); p.rect([26, 122, 92, 131], 'gold')
    for i in range(3): p.next(1); p.limb([(66 + 14*(i + 1)*math.cos(a)*.9, 76 + 14*(i + 1)*math.sin(a), .8) for a in [k*.4 for k in range(17)] if 66 + 14*(i + 1)*math.cos(a)*.9 < 94 and 10 < 76 + 14*(i + 1)*math.sin(a) < 116], '#ffffff')
    p.leg(104, 104, s, 'comet', 'steel', 6, 14)
    p.next(12); p.poly([(58, 58), (100, 56), (118, 118), (52, 116)], 'comet'); p.next(3); p.poly([(80, 60), (90, 60), (96, 118), (78, 118)], 'steel')
    p.next(9); p.ell([60, 26, 104, 66], 'ice')
    p.next(6); p.poly([(66, 56), (104, 54), (102, 78), (90, 94), (74, 76)], 'white')
    p.eyes(88, 42, 20, 7, (.6, 0), lid=.3, mat='ice', brow='up', bw=1.8); p.smile(92, 56, 14, 4, 1.6)
    p.next(8); p.poly([(62, 30), (72, -6), (58, -20 + s), (88, -14), (104, 28)], 'comet'); p.next(3); p.ell([46, 22, 120, 36], 'comet'); p.star(84, 12, 6, 'steel')
    p.arm([(108, 76), (126, 74), (134, 88 - s)], 'comet', 'ice', 6, 6, fingers=4, aim=.9)
    p.arm([(62, 74), (44, 78), (34, 66)], 'comet', 'ice', 6, 5)
    p.pole(30, 116, 36, 24, 'steel', 1.8); p.next(4); p.ell([28, 8, 46, 26], 'glow')
    for i, (x, y) in enumerate(((130, 30), (116, 14), (140, 58), (26, 112), (52, 14))): p.spark(x, y, 6 if (i + f) % 2 else 3)
    return p.go()


# ================================================================ visitors
def tall_visitors(f):
    """They came in peace. They came in through the clouds, mostly, and had to stoop."""
    p = Boss(140, 168, f)
    def one(x, top, m, hat, fr, look):
        b = 2*fr; g = 166; gy = g - 36
        for q in (-1, 0, 1): p.next(3); p.limb([(x + q*2, top + 62, 3), (x + q*9, (top + 62 + g)/2, 2.4), (x + q*13 + (2*fr if q else 0), g - 3, 2.4)], m); p.next(2); p.ell([x + q*13 - 5, g - 6, x + q*13 + 8, g], 'hairk')
        p.next(7); p.ell([x - 11, top + 38 + b, x + 11, top + 72], 'hairk'); p.next(2); p.poly([(x - 1, top + 42 + b), (x + 7, top + 42 + b), (x + 4, top + 58), (x + 1, top + 58)], 'white'); p.poly([(x + 2, top + 43 + b), (x + 5, top + 43 + b), (x + 4, top + 56)], 'cap')
        p.next(4); p.limb([(x, top + 44 + b, 3.6), (x + 2, top + 26 + b, 3.6)], m)
        p.next(10); p.ell([x - 15, top - 6 + b, x + 19, top + 28 + b], m)
        p.eye(x + 4, top + 9 + b, 10, look); p.smile(x + 5, top + 22 + b, 10, 3)
        hat(x + 2, top - 3 + b)
    bowler = lambda x, y: (p.next(5), p.ell([x - 11, y - 12, x + 11, y + 6], 'hairk'), p.next(2), p.ell([x - 17, y - 1, x + 17, y + 5], 'hairk'))
    one(34, 36, 'curse', lambda x, y: p.tophat(x, y + 2, 20, 16), 1 - f, (.6, .7))
    one(108, 26, 'comet', bowler, 1 - f, (-.2, .8))
    one(70, 0, 'alien', bowler, f, (.4, .8))
    p.arm([(80, 46), (98, 56), (92, 78 - 3*f)], 'alien', 'alien', 2.6, 4)
    p.next(3); p.rect([84, 84 - 3*f, 106, 100 - 3*f], 'fur'); p.rect([84, 90 - 3*f, 106, 92 - 3*f], 'star'); p.rect([92, 80 - 3*f, 98, 84 - 3*f], 'brown')
    p.arm([(24, 80), (12, 92), (8, 106)], 'curse', 'curse', 2.6, 4); p.pole(8, 110, 12, 164, 'wood', 1.4)
    return p.go()


SAUCER = {'silver': ('steel', 'alien'), 'copper': ('cone', 'star')}
def hats(p, f):
    """What the Star Folk have collected so far, strapped to the roof."""
    b = 2*f
    p.next(4); p.ell([58, -14, 114, 2], 'custard'); p.next(6); p.ell([70, -24, 102, -6], 'custard'); p.rect([69, -12, 103, -8], 'cap')
    p.next(5); p.poly([(68, -20 - b), (84, -52 - b), (94, -54 - b), (104, -20 - b)], 'curse'); p.next(3); p.ell([58, -24 - b, 114, -14 - b], 'curse'); p.star(86, -32 - b, 5, 'star')
    p.tophat(90, -48 - 2*b, 26, 20, tilt=5)
    p.next(3); p.poly([(18, 50), (32, 22), (46, 50)], 'sea'); p.next(3); p.ell([10, 45, 54, 54], 'sea'); p.next(6); p.ell([122, 26, 152, 54], 'hairk'); p.next(3); p.ell([114, 46, 160, 54], 'hairk')


def star_saucer(f, skin='silver', cargo=None):
    """A flying saucer with someone small and delighted at the wheel."""
    hull, lamp = SAUCER[skin]
    p = Boss(172, 100, f)
    p.next(3); p.ell([38, -6, 134, 72], '#1c3a5e'); p.next(10); p.ell([41, -3, 131, 70], 'navy')
    p.next(8); p.ell([62, 12, 110, 58], 'alien')
    for s in (-1, 1): p.next(2); p.limb([(86 + s*10, 14, 1.6), (86 + s*16, 4 + 2*f*s, 1.4)], 'alien'); p.next(3); p.ell([86 + s*16 - 4, -2 + 2*f*s, 86 + s*16 + 4, 6 + 2*f*s], 'star')
    p.eyes(88, 28, 24, 10, (.5, .3)); p.mouth(89, 42, 20, 9)
    p.arm([(108, 48), (118, 40), (120, 28 - 5*f)], 'alien', 'alien', 3, 4)
    p.next(1); p.limb([(49, 34, 1.2), (54, 18, 1.2), (64, 7, 1.2)], '#e8f8ff'); p.limb([(56, 34, .8), (60, 22, .8)], '#b0d4e4')
    p.next(9); p.ell([30, 66, 142, 98], 'steel' if skin != 'silver' else 'storm')
    p.next(13); p.ell([0, 44, 172, 88], hull); p.next(4); p.ell([28, 42, 144, 62], hull); p.mark([(8, 62), (60, 54), (112, 54), (164, 62)], 1)
    for i in range(9):
        x = 14 + i*18; y = 66 + 9*math.sin(math.pi*i/8); on = (i + f) % 2 == 0
        p.next(3); p.ell([x - 5, y - 5, x + 5, y + 5], lamp if on else 'cap')
    p.next(3); p.poly([(76, 94), (96, 94), (102, 101), (70, 101)], hull)
    if cargo: cargo(p, f)
    return p.go()


def hat_collectors(f, skin='silver'):
    """The same saucer, on the way home from the hat shop."""
    return star_saucer(f, skin, hats)


# ================================================================ seasons
def endless_summer(f):
    """Summer, who is not leaving, and has bought another ice cream."""
    p = Boss(160, 136, f)
    for k in range(16):
        a = k*math.pi/8 + .1; r = (76 if (k + f) % 2 else 64); p.next(4)
        p.poly([(74 + 40*math.cos(a - .2), 58 + 40*math.sin(a - .2)), (74 + r*math.cos(a), 58 + r*math.sin(a)), (74 + 40*math.cos(a + .2), 58 + 40*math.sin(a + .2))], 'ray')
    for x, l in ((58, 3*f), (90, 3 - 3*f)): p.leg(x, 94, l, 'sun', 'sea', 5, 13); p.next(2); p.limb([(x + 1, 124 - l, 1.4), (x + 6, 122 - l, 1.4)], 'star')
    p.next(18); p.ell([28, 12, 120, 104], 'sun')
    p.next(4)
    for x in (60, 94): p.ell([x - 15, 40, x + 15, 63], 'hairk'); p.rect([x - 15, 39, x + 15, 51], 'hairk')
    p.rect([72, 40, 82, 45], 'hairk'); p.mark([(52, 58), (60, 43)], 3, 2); p.mark([(57, 58), (65, 43)], 3, 1); p.mark([(86, 58), (94, 43)], 3, 2)
    p.smile(82, 80, 24, -7, 2); p.next(4); p.ell([75, 60, 85, 70], 'ray')
    p.next(1); p.limb([(70, 64, 2.4), (90, 64, 2.4)], '#ffffff')                       # zinc on the nose
    p.next(4); p.poly([(36, 80), (52, 96), (74, 103), (98, 97), (112, 82), (110, 98), (92, 110), (56, 110), (40, 98)], 'giggle')      # a holiday shirt collar
    for x, y in ((48, 97), (64, 105), (84, 106), (101, 98)): p.next(1); p.star(x, y, 3.6, '#ffe670', 5, .5)
    p.next(5); p.ell([42, -4, 106, 26], 'cheese'); p.rect([41, 14, 107, 20], 'cap'); p.next(3); p.ell([22, 14, 126, 28], 'cheese')
    p.arm([(114, 76), (132, 80), (138, 66 - 2*f)], 'sun', 'sun', 5, 6)
    y = 58 - 2*f; p.next(3); p.poly([(130, y - 8), (148, y - 8), (139, y + 16)], 'crust'); p.mark([(133, y - 4), (142, y + 8)], -1); p.mark([(145, y - 4), (137, y + 6)], -1)
    p.puffs([(134, y - 14, 8), (145, y - 13, 8)], 'pinkish', 5); p.puffs([(139, y - 25, 9)], 'foam', 6); p.next(3); p.limb([(132, y - 8, 2.4), (131, y + 6 + 5*f, 2.6)], 'pinkish'); p.limb([(147, y - 8, 2), (148, y + 1 + 3*f, 2.4)], 'pinkish'); p.next(3); p.ell([138, y - 39, 146, y - 31], 'cap')
    p.arm([(34, 78), (18, 84), (12, 98)], 'sun', 'sun', 5, 5)
    p.next(5); p.ell([-4, 98, 28, 130], 'cap'); p.next(1); p.poly([(12, 114), (2, 101), (12, 98), (22, 101)], 'X'); p.poly([(12, 114), (-3, 117), (0, 125)], '#ffd84a'); p.poly([(12, 114), (27, 117), (24, 125)], '#5ad4ff')      # beach ball
    p.drop(28, 38 + 6*f, 3, 'comet'); p.next(2); p.drop(124, 48 - 4*f, 3, 'comet')
    return p.go()


def july_snow(f):
    """It snowed in July, and it dressed for July."""
    p = Boss(150, 138, f); b = 2*f
    p.puffs([(26, 122, 9), (122, 122, 9), (12, 126, 5), (136, 126, 5)], 'snow', 7)
    p.next(16); p.ell([30, 66, 118, 131], 'snow')
    p.next(8); p.ell([18, 88, 130, 118], 'giggle'); p.next(6); p.ell([34, 86, 114, 104], 'snow')                 # a flamingo ring
    p.next(14); p.ell([42, 44 + b, 106, 100 + b], 'snow')
    p.next(5); p.poly([(44, 60 + b), (62, 52 + b), (74, 74 + b), (70, 98 + b), (44, 92 + b), (40, 74 + b)], 'sea'); p.poly([(104, 60 + b), (88, 52 + b), (78, 74 + b), (80, 98 + b), (104, 92 + b), (108, 74 + b)], 'sea')
    for x, y in ((52, 66), (60, 82), (50, 86), (96, 66), (90, 84), (101, 82)): p.next(1); p.star(x, y + b, 4.4, '#ffd84a', 5, .5); p.ell([x - 1, y - 1 + b, x + 1, y + 1 + b], '#e03c30')
    p.next(5); p.limb([(124, 98, 7), (140, 88, 5.4), (136, 70, 5), (142, 58 + b, 5)], 'giggle'); p.next(5); p.ell([134, 46 + b, 152, 62 + b], 'giggle'); p.next(3); p.poly([(149, 50 + b), (163, 57 + b), (150, 60 + b)], 'hairk'); p.eye(144, 52 + b, 2.6)
    p.next(14); p.ell([46, 0 + b, 106, 56 + b], 'snow')
    p.next(3)
    for x in (66, 90): p.ell([x - 11, 17 + b, x + 11, 33 + b], 'star'); p.next(2); p.ell([x - 8, 19 + b, x + 8, 31 + b], 'hairk'); p.mark([(x - 4, 28 + b), (x + 2, 21 + b)], 3); p.next(3)
    p.next(4); p.limb([(80, 34 + b, 4.4), (102, 38 + b, 2.4), (114, 40 + b, 1)], 'cone'); p.mark([(90, 34 + b), (92, 39 + b)], -1)
    for i in range(6): x = 64 + i*6; p.next(1); p.ell([x - 1.8, 43 + b + 4*math.sin(math.pi*i/5), x + 1.8, 46.6 + b + 4*math.sin(math.pi*i/5)], 'K')
    p.next(5); p.ell([54, -12 + b, 98, 12 + b], 'custard'); p.next(3); p.ell([38, 0 + b, 114, 13 + b], 'custard'); p.rect([54, -1 + b, 98, 3 + b], 'cap')
    p.next(2); p.limb([(44, 70 + b, 2.4), (24, 62, 2), (12, 44 - 5*f, 1.6)], 'fur'); p.limb([(18, 52 - 3*f, 1.4), (8, 52 - 4*f, 1.2)], 'fur'); p.limb([(12, 44 - 5*f, 1.6), (16, 34 - 5*f, 1.2)], 'fur')
    p.next(5); p.ell([-4, 20 - 5*f, 20, 42 - 5*f], 'wood'); p.next(2); p.ell([-2, 20 - 5*f, 18, 28 - 5*f], 'white'); p.pole(8, 26 - 5*f, 16, 8 - 5*f, 'cap', 1.2)
    for i, (x, y) in enumerate(((22, 10), (130, 20), (122, 6), (8, 76), (34, 34))): p.next(1); p.spark(x, y + 4*(f if i % 2 else 1 - f), 4)
    return p.go()


def lost_glacier(f):
    """A glacier on foot, with one bag, somewhere it should not be."""
    p = Boss(156, 136, f); b = 2*f
    p.next(4); p.ell([14, 118, 142, 134], 'sea')
    for x, l in ((56, 3*f), (92, 3 - 3*f)): p.next(5); p.ell([x - 14, 112 - l, x + 18, 128 - l], 'ice')
    p.next(12); p.poly([(20, 118), (24, 78 + b), (36, 58 + b), (44, 26 + b), (58, 34 + b), (74, 2 + b), (92, 26 + b), (104, 18 + b), (118, 56 + b), (128, 80 + b), (132, 118)], 'ice')
    for q in ([(44, 26), (50, 60), (36, 90)], [(74, 2), (70, 34), (56, 46)], [(104, 18), (100, 46), (114, 66)], [(92, 26), (96, 40)]): p.mark([(x, y + b) for x, y in q], 2, 2)
    p.mark([(28, 112), (36, 92), (50, 112)], -1); p.mark([(112, 112), (120, 90)], -1)
    p.next(5); p.poly([(44, 26 + b), (58, 34 + b), (74, 2 + b), (92, 26 + b), (104, 18 + b), (112, 40 + b), (102, 36 + b), (94, 46 + b), (84, 34 + b), (74, 44 + b), (64, 36 + b), (54, 48 + b), (42, 42 + b)], 'snow')
    p.eyes(84, 68 + b, 30, 11, (.4, -.4), brow='sad', bm='sea', bw=2.6, pupil=.62)
    p.smile(86, 92 + b, 22, -6, 2)
    for x, y in ((62, 82 + 8*f), (108, 92 - 6*f)): p.next(2); p.drop(x, y + b, 3.6, 'comet')
    for x, h in ((34, 12), (52, 8), (118, 13), (104, 8)): p.next(2); p.limb([(x, 108, 2.4), (x, 110 + h, 2.8)], 'sea')
    p.next(4); p.poly([(40, 100), (70, 108), (110, 106), (124, 98), (124, 107), (110, 115), (70, 117), (38, 109)], 'cap'); p.next(4); p.poly([(104, 110), (116, 108), (122, 128 - 3*f), (110, 130 - 3*f)], 'cap'); p.mark([(108, 124 - 3*f), (120, 122 - 3*f)], 2, 2)     # a scarf
    p.arm([(26, 92 + b), (12, 96), (8, 104)], 'ice', 'ice', 5, 5)
    p.next(5); p.rect([-8, 108, 22, 130], 'fur'); p.rect([-8, 116, 22, 119], 'brown'); p.next(1); p.rect([-3, 121, 7, 127], 'X'); p.rect([-1, 123, 5, 125], '#2a78c0')
    x, y = 116, 8 + b; p.next(5); p.ell([x - 9, y - 2, x + 9, y + 24], 'hairk'); p.next(4); p.ell([x - 5, y + 5, x + 8, y + 23], 'white'); p.next(5); p.ell([x - 8, y - 14, x + 9, y + 3], 'hairk'); p.eyes(x + 2, y - 7, 8, 3, (.5, 0)); p.next(2); p.poly([(x + 5, y - 5), (x + 15, y - 2), (x + 5, y)], 'cone'); p.next(3); p.limb([(x + 7, y + 7, 2.6), (x + 17, y + 2 - 5*f, 1.8)], 'hairk')
    return p.go()


def bee_strike(f):
    """The shop steward."""
    p = Boss(160, 136, f); b = 3*f
    for s, x in ((-1, 52), (1, 84)):
        p.next(4); up = -14 if f else 6
        p.poly([(x, 56 - b), (x - 26, 8 + up), (x - 8, -10 + up), (x + 14, 2 + up), (x + 16, 40)], 'foam'); p.mark([(x + 2, 50), (x - 8, -4 + up)], -1); p.mark([(x + 4, 46), (x + 10, 4 + up)], -1)
    for x in (52, 70, 88): p.next(2); p.limb([(x, 106 - b, 2.6), (x + 6, 118, 2.4), (x + 2, 128, 2.4)], 'hairk'); p.next(3); p.ell([x - 5, 122, x + 13, 131], 'fur')
    p.next(4); p.poly([(18, 74 - b), (0, 84 - b), (20, 92 - b)], 'hairk')
    p.next(18); p.ell([12, 42 - b, 108, 114 - b], 'star')
    for x0, x1 in ((26, 40), (54, 68)):
        for y in range(43, 114):
            w = 48*math.sqrt(max(0, 1 - ((y - 78)/36)**2)); a, c = max(x0, 60 - w), min(x1, 60 + w)
            if a < c: p.line([(a, y - b), (c, y - b)], 'hairk')
    p.next(12); p.ell([74, 26 - b, 134, 84 - b], 'star')
    p.eyes(110, 52 - b, 24, 10, (.6, .1), brow='angry', bw=2.8); p.mouth(112, 66 - b, 26, 11, kind='wail', lower=True)
    p.next(6); p.ell([76, 10 - b, 134, 52 - b], 'cone'); p.next(3); p.ell([70, 34 - b, 146, 44 - b], 'cone'); p.eyes(110, 52 - b, 24, 10, (.6, .1), brow='angry', bw=2.8)
    for s in (-1, 1): p.next(2); p.limb([(106 + s*10, 14 - b, 1.6), (108 + s*16, -2 - b, 1.4), (110 + s*22, -6 - b + 3*f, 1.4)], 'hairk'); p.ell([110 + s*22 - 3, -10 - b + 3*f, 110 + s*22 + 3, -4 - b + 3*f], 'hairk')
    p.arm([(100, 92 - b), (124, 98 - b), (138, 84 - b)], 'hairk', 'hairk', 3, 4)
    p.pole(136, 114 - b, 142, 26 - b*2, 'wood', 2)
    p.next(3); p.poly([(112, -18 - b*2), (166, -14 - b*2), (164, 26 - b*2), (110, 22 - b*2)], 'white'); p.text(138, -3 - b*2, 'MORE', '#c02030', 'big'); p.text(137, 12 - b*2, 'CLOVER', 'K', 'small')
    p.arm([(66, 96 - b), (84, 106 - b), (92, 96 - b)], 'hairk', 'hairk', 3, 4)
    p.next(4); p.ell([28, 60 - b, 50, 82 - b], 'cap'); p.next(1); p.ell([31, 63 - b, 47, 79 - b], 'X'); p.text(39, 71 - b, 'BZZ', '#c02030')
    return p.go()


# ================================================================ the feast
def cheese_wheel(f):
    """A wheel of cheese with places to be."""
    p = Boss(156, 132, f); a0 = .5 if f else 0
    for i in range(4): p.next(2); p.limb([(-6 + i*4, 58 + i*18, 1.4), (14 + i*2, 58 + i*18, 1.8)], 'foam')
    p.next(12); p.ell([18, 10, 118, 130], 'soup'); p.next(14); p.ell([32, 10, 138, 130], 'cap')
    p.next(12); p.ell([38, 16, 132, 124], 'cheese')
    for k, (r, q) in enumerate(((36, 9), (40, 6), (34, 7), (42, 5), (38, 8), (30, 4))):
        a = a0 + k*1.05; x, y = 85 + r*math.cos(a), 70 + r*1.15*math.sin(a)
        p.next(1); p.ell([x - q, y - q, x + q, y + q], '#a86a08'); p.ell([x - q + 2, y - q + 2.4, x + q, y + q], '#cc8812')
    p.eyes(90, 58, 30, 11, (.6, .1), brow='up', bw=2.2); p.mouth(92, 76, 40, 20)
    p.next(5); y = 8 - 3*f; p.ell([68, y - 18, 96, y + 4], 'grey'); p.next(4); p.ell([90, y - 24, 110, y - 6], 'grey'); p.next(3); p.ell([86, y - 32, 98, y - 20], 'grey'); p.next(1); p.ell([89, y - 29, 95, y - 23], '#ffb0c0')      # a mouse, driving
    p.eye(102, y - 17, 3, (.5, 0)); p.next(2); p.ell([108, y - 16, 113, y - 11], 'giggle'); p.limb([(70, y - 4, 1.4), (56, y - 10, 1.2), (54, y - 22, 1)], 'giggle')
    p.next(2); p.limb([(94, y - 4, 2), (104, y - 2, 1.8)], 'grey'); p.next(2); p.poly([(82, y - 8), (90, y - 6), (72, y + 2 - 8*f), (66, y - 6 - 8*f)], 'cap')
    p.arm([(44, 90), (28, 100), (20, 88 + 6*f)], 'cap', 'white', 4, 5); p.arm([(128, 86), (144, 82), (150, 66 - 6*f)], 'cap', 'white', 4, 5)
    return p.go()


def risen_bread(f):
    """It was only supposed to prove for an hour."""
    p = Boss(160, 136, f); b = 3*f
    p.next(5); p.poly([(20, 88), (140, 88), (130, 131), (30, 131)], 'steel'); p.next(3); p.rect([14, 84, 146, 92], 'steel')
    p.next(18); p.poly([(30, 88), (30, 60), (130, 60), (130, 88)], 'crust')
    p.ell([4, 26 - b, 76, 92], 'crust'); p.ell([42, 4 - b, 122, 86], 'crust'); p.ell([88, 28 - b, 156, 92], 'crust')
    p.next(5)
    for x0, y0, x1, y1 in ((34, 24, 46, 46), (62, 8, 74, 28), (94, 8, 106, 30), (124, 32, 134, 50)): p.next(4); p.limb([(x0, y0 - b, 2), ((x0 + x1)/2, (y0 + y1)/2 - b, 5), (x1, y1 - b, 2)], 'crumb')
    p.eyes(84, 52 - b, 34, 11, (.3, -.3), brow='sad', bw=2.4); p.mouth(86, 66 - b, 24, 16, teeth=False, kind='o'); p.blush(85, 66 - b, 62, 5, '#f08a5a')
    p.next(5); p.ell([54, 70, 72, 90], 'crust'); p.ell([110, 74, 126, 92], 'crust')
    p.next(6); p.limb([(30, 84, 7), (24, 100, 7), (26, 110 + b, 6)], 'crumb'); p.limb([(128, 86, 6), (136, 104 + b, 6)], 'crumb')              # dough over the side
    p.eyes(80, 108, 20, 5, (0, -.9), brow='up', bw=1.4); p.smile(80, 120, 14, -3, 1.4)      # the tin is worried too
    p.arm([(12, 60), (-4, 52), (-6, 36 - b)], 'crumb', 'crumb', 6, 7); p.arm([(148, 62), (162, 54), (164, 38 - b)], 'crumb', 'crumb', 6, 7)
    for x, y, r in ((18, 14, 2), (138, 12, 3), (128, 2, 2), (30, 4, 2)): p.next(2); p.ell([x - r, y - r - 4*f, x + r, y + r - 4*f], 'crumb')
    return p.go()


PIE = {'gooseberry': ('grass', 'grass'), 'treacle': ('fur', 'fur'), 'cheese_and_onion': ('custard', 'white'), 'mushroom': ('beige', 'cap'), 'rhubarb': ('giggle', 'pinkish')}
def bottomless_pie(f, skin='gooseberry'):
    """A pie with no bottom, a lid with no manners, and something looking out."""
    fill, bit = PIE[skin]; p = Boss(160, 134, f); b = 5*f
    p.next(8); p.poly([(14, 86), (142, 86), (122, 130), (34, 130)], 'steel')
    for x in range(30, 130, 12): p.mark([(x, 92), (78 + (x - 78)*.76, 128)], -1, 2)
    p.next(5); p.ell([8, 66, 148, 102], 'crust'); p.next(6); p.ell([20, 68, 136, 96], fill)
    p.next(8); p.ell([34, 56, 122, 92], 'night')
    p.eyes(80, 72, 34, 10, (.4, -.2), brow='angry', bm=fill, bw=2.4)
    for i in range(9):                                                                 # crimped crust, in front
        a = math.pi*(i + .5)/9; p.next(5); p.ell([78 + 66*math.cos(a) - 10, 84 + 15*math.sin(a) - 7, 78 + 66*math.cos(a) + 10, 84 + 15*math.sin(a) + 8], 'crust')
    p.next(9); p.poly([(18, 54 - b), (30, 26 - b), (60, 10 - b), (98, 8 - b), (128, 22 - b), (142, 48 - b), (122, 44 - b), (78, 40 - b), (40, 46 - b)], 'crust')      # the lid, lifted
    for i in range(6): x = 34 + i*18; p.next(3); p.poly([(x - 8, 46 - b), (x + 8, 44 - b), (x + 1, 58 - b)], 'crumb')
    for x in (54, 80, 104): p.next(1); p.limb([(x - 3, 30 - b, 1.6), (x + 5, 18 - b, 1.6)], '#5a2a0c')
    p.next(3); p.poly([(70, 12 - b), (58, -4 - b), (76, 0 - b)], 'crust'); p.poly([(82, 11 - b), (96, -6 - b), (92, 6 - b)], 'crust')
    for x, y, r in ((22, 108, 5), (60, 112, 5), (108, 110, 5)): p.next(4); p.limb([(x, 92, r), (x, y + b, r), (x, y + 6 + b, r + 1)], fill)
    def lump(x, y):
        if skin == 'mushroom': p.next(3); p.rect([x - 2, y, x + 2, y + 8], 'crumb'); p.next(4); p.ell([x - 8, y - 6, x + 8, y + 4], 'cap'); p.next(1); p.ell([x - 3, y - 4, x, y - 1], 'X')
        elif skin == 'rhubarb': p.next(3); p.limb([(x - 7, y + 5, 3.4), (x + 7, y - 5, 3.4)], 'giggle'); p.next(2); p.ell([x + 5, y - 9, x + 11, y - 3], 'grass')
        elif skin == 'cheese_and_onion': p.next(3); p.ell([x - 7, y - 7, x + 7, y + 7], 'curse'); p.next(2); p.ell([x - 5, y - 5, x + 5, y + 5], 'white'); p.next(2); p.ell([x - 2.5, y - 2.5, x + 2.5, y + 2.5], 'curse')
        else: p.next(5); p.ell([x - 7, y - 7, x + 7, y + 7], bit); p.mark([(x, y - 6), (x - 1, y + 6)], 1)
    for x, y in ((8, 40 + b), (146, 24 - b), (152, 66 + b), (20, 6 - b)): lump(x, y)
    p.arm([(136, 90), (152, 98), (156, 114 - b)], 'crust', 'crust', 5, 6); p.next(2)
    p.arm([(20, 92), (4, 100), (0, 86 - b)], 'crust', 'crust', 5, 6); p.pole(-2, 96 - b, 4, 66 - b, 'steel', 1.8); p.next(2)
    for k in (-4, 0, 4): p.limb([(4 + k, 66 - b, 1), (5 + k, 56 - b, 1)], 'steel')
    return p.go()


# ================================================================ sleep
def great_yawn(f):
    """A yawn, in its pyjamas. You are about to do one too."""
    p = Boss(156, 136, f); o = 6*f
    p.arm([(104, 84), (126, 92), (142, 80 - o)], 'sea', 'hippo', 8, 7)
    p.next(16); p.ell([24, 62, 116, 130], 'sea')
    for x in range(34, 112, 13): p.mark([(x + (70 - x)*.15, 64), (x, 96), (x + (70 - x)*.12, 130)], 2, 3)
    for x in (44, 90):
        p.next(6); p.ell([x - 14, 114, x + 26, 131], 'pinkish'); p.next(3); p.ell([x + 2, 100, x + 9, 119], 'pinkish'); p.ell([x + 11, 100, x + 18, 119], 'pinkish'); p.eyes(x + 11, 120, 8, 2, (.2, .1)); p.next(1); p.ell([x + 9, 124, x + 13, 127], '#a82272')      # bunny slippers
    p.next(11); p.poly([(52, 58), (60, 84 + o), (84, 96 + o), (124, 94 + o), (142, 82 + o), (138, 72 + o), (70, 60)], 'hippo'); p.ell([112, 68 + o, 146, 96 + o], 'hippo')       # lower jaw
    p.next(8); p.poly([(58, 34), (134, 26 - o), (140, 74 + o), (118, 82 + o), (74, 78 + o)], 'velvet'); p.next(7); p.ell([76, 58 + o, 128, 82 + o], 'giggle'); p.mark([(84, 70 + o), (118, 70 + o)], -1, 2); p.next(1); p.ell([68, 42, 86, 60 + o*.5], '#3a0410')
    p.next(5); p.limb([(66, 78 + o, 4), (90, 86 + o, 5), (120, 85 + o, 5), (140, 76 + o, 4)], 'hippo')
    for x, y in ((104, 84), (120, 83), (134, 77)): p.next(4); p.poly([(x - 5, y + o), (x - 4, y - 13 + o), (x + 4, y - 13 + o), (x + 5, y + o)], 'white')
    p.next(13); p.ell([32, 2 - o, 96, 64 - o*.4], 'hippo'); p.poly([(60, 6 - o), (128, -4 - o), (146, 8 - o), (144, 26 - o), (84, 44 - o*.6)], 'hippo'); p.ell([112, -8 - o, 150, 30 - o], 'hippo')
    for x, y in ((104, 34), (136, 27)): p.next(4); p.poly([(x - 5, y - 2 - o), (x + 5, y - 3 - o), (x, y + 13 - o)], 'white')
    for x in (126, 140): p.next(1); p.ell([x - 4, 0 - o, x + 4, 6 - o], '#3a2e52')
    p.next(5); p.ell([34, -4 - o, 50, 16 - o], 'hippo'); p.next(1); p.ell([38, 0 - o, 46, 12 - o], '#ffb0c0')
    p.shut(78, 16 - o, 26, 8, True, 1.8); p.next(2); p.drop(58, 30 - o, 3, 'comet')
    p.next(5); p.poly([(50, 4 - o), (78, 0 - o), (70, -22 - o), (44, -32 - o), (14, -14 + o), (42, -14 - o)], 'curse'); [p.next(1) and p.star(x, y - o, 3.4, '#ffe670') for x, y in ((62, -10), (48, -20))]; p.puffs([(12, -10 + o, 7)], 'white', 5); p.puffs([(48 + i*7, 4 - o - i*.8, 5) for i in range(5)], 'white', 3)
    p.arm([(34, 86), (14, 78), (4, 58 - o)], 'sea', 'hippo', 8, 7); p.zed(152, -26 - o, 8, '#fff4a8'); p.zed(134, -34 + o, 6, '#fff4a8')
    return p.go()


def loose_lullaby(f):
    """A lullaby, loose. Do not count it."""
    p = Boss(156, 134, f); b = 2*f
    for x, l in ((44, 3*f), (60, 3 - 3*f), (92, 3*f), (106, 3 - 3*f)): p.next(3); p.limb([(x, 96, 5), (x, 124 - l, 4)], 'hairk'); p.next(3); p.rect([x - 6, 122 - l, x + 7, 130 - l], 'hairk')
    p.puffs([(36, 72 + b, 20), (52, 54 + b, 20), (76, 48 + b, 22), (98, 58 + b, 20), (106, 80 + b, 18), (86, 92 + b, 20), (58, 94 + b, 20), (38, 88 + b, 17), (72, 72 + b, 30)], 'wool', 9)
    for x, y in ((40, 66), (62, 56), (84, 62), (54, 84), (78, 86), (30, 82)): p.next(1); p.curl(x, y + b, 7, 1, 1.2, '#aeaac4', 1, end=.8)
    p.next(10); p.ell([92, 34 + b, 138, 86 + b], 'hairk'); p.next(5); p.limb([(94, 48 + b, 6), (78, 58 + b, 5)], 'hairk'); p.limb([(134, 50 + b, 6), (148, 60 + b, 5)], 'hairk')
    p.puffs([(100, 36 + b, 9), (114, 30 + b, 11), (128, 36 + b, 9)], 'wool', 6)
    p.eyes(116, 56 + b, 20, 8, (.2, .6), lid=.62, mat='hairk'); p.smile(118, 74 + b, 14, 4, 1.5, '#ff9ac0')
    p.next(5); p.poly([(98, 28 + b), (112, 4 + b), (132, 2 + b), (150, 22 + 2*b), (134, 20 + b), (128, 30 + b)], 'curse'); p.puffs([(151, 26 + 2*b, 6)], 'white', 4)
    for x, y in ((116, 16), (128, 10), (138, 16)): p.next(1); p.star(x, y + b, 3, '#ffe670')
    p.next(2)                                                                             # the tune, wrapping round
    for k in range(4): p.next(1); p.limb([(-4 + t*3, 30 + k*5 - 14*math.sin(t/8 + f*.6), .8) for t in range(26)], '#c8a4ff')
    p.note(8, 36 - b, '#ffe08a', 1.3); p.note(32, 20 + b*2, '#8cd4ff', 1.2); p.note(58, 24 - b*2, '#ff9ae0', 1.4); p.note(140, 104 - b, '#8aff9a', 1.2)
    p.zed(20, 4 + b, 7, '#fff4a8'); p.zed(6, -8 - b, 5, '#fff4a8')
    return p.go()


def loose_dreams(f):
    """Somebody's dream, out in somebody's bed, going at quite a pace."""
    p = Boss(164, 138, f); s = 1 if f else -1
    for x, d in ((30, s), (48, -s), (112, s), (130, -s)): p.next(4); p.limb([(x, 98, 4), (x + d*9, 114, 3.6), (x + d*4, 126, 3.4)], 'wood'); p.next(3); p.ell([x + d*4 - 5, 121, x + d*4 + 10, 130], 'cap')
    p.next(5); p.rect([8, 50, 18, 104], 'wood'); p.ell([5, 42, 21, 56], 'gold'); p.next(5); p.rect([138, 70, 147, 104], 'wood'); p.ell([135, 63, 150, 76], 'gold')
    p.next(5); p.rect([14, 86, 142, 102], 'wood'); p.next(6); p.ell([16, 66, 54, 90], 'white')
    p.next(10); p.poly([(40, 74), (138, 78), (142, 100), (120, 108), (96, 100), (70, 110), (46, 100), (36, 90)], 'sea')
    for x, y in ((58, 88), (76, 96), (94, 88), (112, 96), (128, 88)): p.next(1); p.star(x, y, 5, '#ffe670')
    p.puffs([(56, 62, 4), (62, 52, 5)], 'foam', 3)
    p.puffs([(52, 24, 18), (76, 12, 20), (104, 14, 20), (124, 28, 17), (70, 36, 18), (100, 38, 19)], 'giggle', 10)
    p.eyes(94, 18, 30, 11, (.5 if f else -.5, -.2), brow='up', bw=1.8, r2=8); p.mouth(96, 32, 22, 11, teeth=False)
    y = 16 + 4*s; p.next(5); p.ell([4, y - 8, 28, y + 8], 'cone'); p.next(2); p.poly([(8, y), (-6, y - 9), (-6, y + 9)], 'cone'); p.eye(21, y - 2, 3); p.next(1); p.rect([12, y - 8, 15, y + 8], 'X')                # a fish, flying
    p.tophat(18, y - 6, 12, 9)
    y = 66 - 4*s; p.next(2); p.rect([136, y - 46, 160, y - 6], 'grass'); p.next(1); p.rect([139, y - 43, 157, y - 9], '#54aee6'); p.rect([139, y - 22, 157, y - 9], '#16488a'); p.next(2); p.poly([(139, y - 43), (128, y - 38), (128, y - 1), (139, y - 9)], 'cap'); p.next(1); p.ell([130, y - 24, 133, y - 21], 'star')      # a door onto the sea
    p.next(1); p.ell([146, y - 39, 154, y - 31], '#ffe670')
    return p.go()


DRAW = {k.__name__: k for k in (runaway_colours, gravity_holiday, damp_portal, talking_echoes, opinion_mushrooms, enormous_newt, leaf_blight, walking_hill,
        crowded_rift, sock_portal, reflections, tall_visitors, star_saucer, hat_collectors, endless_summer, july_snow, lost_glacier, bee_strike,
        cheese_wheel, risen_bread, bottomless_pie, great_yawn, loose_lullaby, loose_dreams)}
