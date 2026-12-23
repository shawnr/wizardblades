"""The attackers that come as a band (wb.foes, solo = false). Each is about as tall as your wizard,
has two frames and three looks (v = 0, 1, 2), so a band is a crowd of individuals. See bosskit.py.
"""
import math
from bosskit import Boss, GROUND, RAMPS
from px import ramp

RAMPS.update({
    'peach':  ramp('#7a4028', '#b87048', '#e8a878', '#fcd0a4', '#fff0d4'),
    'umber':  ramp('#3a1c10', '#6a3a20', '#9c6038', '#c48854', '#e8b480'),
    'deep':   ramp('#24100c', '#46241a', '#6e3e2a', '#965c40', '#bc805c'),
    'gob':    ramp('#17400f', '#2f6c1a', '#56a02a', '#86cc40', '#c4f074'),
    'gob2':   ramp('#3a4a0c', '#667c14', '#98b024', '#c4d848', '#ecf488'),
    'gob3':   ramp('#0c4030', '#1a6c4c', '#34a070', '#62cc94', '#a8f0c0'),
    'orc':    ramp('#1c3420', '#345a34', '#54844c', '#7cac68', '#acd490'),
    'troll':  ramp('#1c3446', '#325a70', '#54889c', '#80b4c0', '#b8e0e0'),
    'rock':   ramp('#2c2c40', '#4c4e68', '#747894', '#a0a6c0', '#d0d6e8'),
    'spook':  ramp('#5a70a8', '#90a8d8', '#c0d4f4', '#e4f0ff', '#ffffff'),
    'bone':   ramp('#6a5a44', '#a8946c', '#dccca0', '#f6ecce', '#fffdf2'),
    'imp':    ramp('#5c0a14', '#981820', '#d8342c', '#f8684a', '#ffac84'),
    'frog':   ramp('#165010', '#2a801a', '#50b42c', '#88dc48', '#ccf884'),
    'puddle': ramp('#1c3e64', '#30689a', '#5098c8', '#84c4e8', '#c8ecfc'),
    'pale':   ramp('#6a5a80', '#a494b8', '#d4c8e0', '#f0e8f6', '#ffffff'),
    'wolf':   ramp('#2e2230', '#52404e', '#7c6670', '#a89490', '#d4c4b4'),
    'rose':   ramp('#6a1030', '#a42048', '#dc4468', '#f87c90', '#ffbcc4'),
    'lilac':  ramp('#3c2a6c', '#6248a4', '#8e70d4', '#b89cf4', '#e4d0ff'),
    'mint':   ramp('#14504c', '#24807a', '#44b4a4', '#7ce0c8', '#c4fce8'),
    'suit':   ramp('#141a34', '#262e58', '#3e4a80', '#606ea8', '#8c9ad0'),
    'ginger': ramp('#6a2006', '#a83c0c', '#e06820', '#fc9644', '#ffc888'),
})
SKIN, GOB = ('peach', 'umber', 'deep'), ('gob', 'gob2', 'gob3')


class Foe(Boss):
    """The Big Bad kit at a quarter of the size: thin strokes stay thin, and brows sit right on the eyes."""
    def limb(self, spine, ch, steps=3):
        w = max(r for _, _, r in spine)
        if w > 1.35: return super().limb(spine, ch, steps)
        for (x0, y0, _), (x1, y1, _) in zip(spine, spine[1:]): self.line([(round(x0), round(y0)), (round(x1), round(y1))], ch, 1 if w <= 1 else 2)

    def eyes(self, x, y, gap=9, r=3.6, look=(.5, .1), lid=0, mat=None, brow=None, bm='K', bw=1.1, **k):
        super().eyes(x, y, gap, r, look, lid, mat, **k)
        if not brow: return
        out, inn = {'angry': (-1.4, 1.6), 'sad': (1.6, -1.2), 'up': (-1, -1.6), 'flat': (.4, .4)}[brow]
        for s in (-1, 1):
            cx, by = x + s*gap/2, y - r - 2.2
            self.next(1); self.limb([(cx + s*r, by + out, bw), (cx - s*r*.8, by + inn, bw)], bm)


# ================================================================ small bodies
def legs(p, f, x, mat, shoe='hairk', gap=8, top=118, r=2.6, foot=4.5):
    for s in (-1, 1):
        g = GROUND - (2 if (s > 0) == bool(f) else 0); cx = x + s*gap/2
        p.next(3); p.limb([(cx, top, r), (cx, g - 3, r)], mat)
        p.next(2); p.ell([cx - foot*.7, g - 4.5, cx + foot, g], shoe); p.rect([cx - foot*.5, g - 1.5, cx + foot*.8, g], shoe)


def body(p, x, top, bot, w0, w1, mat, r=6):
    p.next(r); p.poly([(x - w0, top + 4), (x - w0 + 3, top), (x + w0 - 3, top), (x + w0, top + 4), (x + w1, bot), (x - w1, bot)], mat)


def ball(p, x, y, rx, ry, mat, r=8): p.next(r); p.ell([x - rx, y - ry, x + rx, y + ry], mat)


def hand(p, pts, mat, skin, r=2.3, h=3): p.next(2); p.limb([(x, y, r) for x, y in pts], mat); x, y = pts[-1]; p.next(3); p.ell([x - h, y - h, x + h, y + h], skin)


def face(p, x, y, gap=9, r=3.6, look=(.5, .1), **k): p.eyes(x, y, gap, r, look, bw=k.pop('bw', 1.1), **k)


def sheet(p, x0, y0, x1, y1, lines=3, mat='white', ink='#8078a0'):
    p.next(2); p.rect([x0, y0, x1, y1], mat); p.next(1)
    for i in range(lines): p.d_line(x0 + 2, x1 - 2 - (i % 2)*2, round(y0 + 2.5 + i*3), ink)


def sign(p, x, y, w, h, top, mat='white', tilt=0):
    """A placard on a stick, (x, y) in the hand."""
    p.pole(x, y + 6, x + tilt, top + h, 'wood', 1.2); p.next(2); p.rect([x + tilt - w/2, top, x + tilt + w/2, top + h], mat); return x + tilt, top + h/2


def goblin_head(p, x, y, m, f, r=10):
    for s, e in ((-1, 17), (1, 15)):
        p.next(3); p.poly([(x + s*(r - 3), y - 4), (x + s*(r + e - 6), y - 9 + f*2), (x + s*(r - 2), y + 5)], m)
    ball(p, x, y, r, r - 1, m)


def goblin_nose(p, x, y, m): p.next(4); p.limb([(x + 1, y + 1, 2.6), (x + 7, y + 3, 2.2), (x + 11, y + 6, 1.4)], m)


# ================================================================ the first wave
def auditors(f, v):
    p = Foe(60, 132, f); m = GOB[v]; b = f
    legs(p, f, 28, 'suit'); body(p, 28, 103 + b, 121, 9, 9, ('suit', 'plum', 'tweed')[v]); p.next(2); p.poly([(26, 103 + b), (34, 103 + b), (31, 112)], 'white'); p.next(1); p.limb([(30, 105 + b, .9), (31, 112 + b, 1.2)], ('#e03c30', '#f8c42e', '#46a0ea')[v])
    goblin_head(p, 28, 92 + b, m, f); face(p, 30, 90 + b, 10, 4, (.6, .3), lid=.25, mat=m, brow='angry'); goblin_nose(p, 32, 94 + b, m)
    p.next(3); p.ell([18, 80 + b, 39, 87 + b], '#2a8a4c'); p.next(2); p.rect([20, 84 + b, 44, 86 + b], '#46c070')                                          # the eyeshade
    hand(p, [(35, 107 + b), (42, 112), (45, 108)], ('suit', 'plum', 'tweed')[v], m); p.next(2); p.poly([(43, 92), (54, 92), (54, 118), (57, 124), (53, 128), (46, 126), (43, 120)], 'white'); p.next(1)
    for i in range(7): p.d_line(45, 51 - (i % 3)*2, 95 + i*3, '#e03c30' if i == 5 else '#8078a0')
    hand(p, [(21, 107 + b), (15, 113), (19, 117)], ('suit', 'plum', 'tweed')[v], m); p.next(3); p.rect([10, 116, 23, 126], 'brown'); p.next(1); p.rect([15, 119, 18, 121], '#ffd36e')
    return p.go()


def choir(f, v):
    p = Foe(60, 132, f); m = SKIN[v]; r = ('velvet', 'curse', 'comet')[v]; o = 2*f
    p.next(7); p.poly([(20, 104), (38, 104), (44, 130), (14, 130)], r)
    for x in (22, 29, 36): p.mark([(29 + (x - 29)*.6, 110), (x, 129)], -1)
    p.next(4); p.poly([(18, 102), (40, 102), (43, 115), (15, 115)], 'white')
    ball(p, 29, 90, 11, 11, m); p.next(5)
    if v == 0: p.ell([17, 77, 41, 88], 'ginger'); p.ell([14, 82, 21, 96], 'ginger'); p.ell([37, 82, 44, 96], 'ginger')
    elif v == 1: p.puffs([(20, 83, 6), (29, 79, 7), (38, 83, 6)], 'hairk', 4)
    else: p.ell([18, 77, 40, 86], 'steel'); p.next(4); p.ell([25, 71, 34, 80], 'steel')
    p.shut(31, 87, 11, 3.4, up=True, w=.9); p.next(1); p.ell([25, 91 - o*.5, 36, 99 + o], 'K'); p.ell([26.4, 92 - o*.5, 34.6, 97.6 + o], '#a01c30'); p.ell([28, 96 + o*.5, 33, 98 + o], '#ff8a9a')
    p.next(3); p.puffs([(19, 103, 3.4), (25, 105, 3.4), (32, 105, 3.4), (39, 103, 3.4)], 'foam', 2)
    hand(p, [(19, 107), (22, 114), (27, 116)], 'white', m); hand(p, [(39, 107), (40, 113), (38, 116)], 'white', m)
    p.next(3); p.poly([(24, 110), (33, 113), (42, 110), (42, 119), (33, 122), (24, 119)], 'cap'); p.note(50, 84 - 3*f, ('#ffe08a', '#8affc0', '#ffb0e0')[v], .8)
    return p.go()


def damp(f, v):
    p = Foe(60, 132, f); m = ('puddle', 'mint', 'lilac')[v]; b = 2*f
    p.next(3); p.ell([6, 125, 54, 131], m)
    p.next(12); p.poly([(12, 128), (10, 108 + b), (16, 94 + b), (28, 88 + b), (41, 94 + b), (48, 108 + b), (47, 128)], m); p.ell([12, 88 + b, 46, 122 + b], m)
    for x, l in ((13, 6), (21, 3), (38, 5), (45, 2)): p.next(3); p.ell([x - 4, 122, x + 4, 128 + (l if f else 0)*.4], m)
    face(p, 32, 104 + b, 14, 5, (.4, .5), lid=.42, mat=m, brow='sad'); p.smile(33, 116 + b, 11, -3)
    if v == 1: p.next(4); p.ell([14, 84 + b, 44, 94 + b], 'cap'); p.next(4); p.poly([(18, 88 + b), (40, 88 + b), (36, 78 + b), (22, 78 + b)], 'cap')               # a rain hat
    else:
        s = ('giggle', 'star')[v//2]; p.next(4); p.limb([(20, 90 + b, 4), (32, 87 + b, 4.4), (42, 88 + b, 4)], s); p.limb([(42, 88 + b, 4), (47, 95 + b, 4)], s); p.mark([(24, 85 + b), (25, 93 + b)], 2, 2); p.mark([(31, 83 + b), (32, 91 + b)], 2, 2)     # somebody's sock
    for x, y in ((53, 104), (5, 112), (30, 126)): p.next(2); p.drop(x, y + 5*f, 1.8, 'comet')
    return p.go()


def geese(f, v):
    p = Foe(60, 132, f); w = 3*f
    for x, l in ((24, 2*f), (32, 2 - 2*f)): p.next(2); p.limb([(x, 118, 1.6), (x, 127 - l, 1.6)], 'cone'); p.next(2); p.poly([(x - 3, 130 - l), (x, 126 - l), (x + 7, 130 - l)], 'cone')
    p.next(9); p.poly([(6, 104), (18, 108), (14, 116)], 'snow'); p.ell([10, 101, 42, 123], 'snow')
    p.next(6); p.limb([(36, 110, 7), (40, 98, 4.6), (40, 86, 4.4)], 'snow'); ball(p, 41, 83, 7.5, 7, 'snow', 6)
    p.next(5); p.poly([(16, 104), (34, 106), (30, 116), (20, 118), (6, 113 - w), (2, 106 - w*2)], 'white'); p.mark([(10, 110 - w), (26, 113)], -1); p.mark([(8, 107 - w), (26, 109)], -1)
    p.next(3); p.poly([(46, 79), (59, 77 - f), (48, 84)], 'cone'); p.poly([(46, 85), (57, 89 + 2*f), (45, 89)], 'cone'); p.next(1); p.poly([(47, 84), (55, 84), (47, 87)], '#a01c30')
    face(p, 43, 80, 7, 3.2, (.5, .2), brow='angry', bw=1.2)
    if v == 0: p.next(3); p.ell([35, 93, 46, 98], 'cap'); p.poly([(38, 96), (31, 106 + f), (37, 107 + f)], 'cap')                             # a stolen scarf
    elif v == 1: p.next(3); p.poly([(33, 77), (48, 75), (39, 58)], 'curse'); p.next(2); p.ell([29, 73, 52, 79], 'curse'); p.next(1); p.star(40, 69, 3, '#ffe670')    # a stolen hat
    else: p.next(3); p.ell([34, 96, 46, 100], 'gold'); p.next(3); p.ell([39, 99, 46, 106], 'star'); p.next(1); p.d_line(41, 44, 103, 'K')           # a stolen bell
    return p.go()


def knights(f, v):
    p = Foe(60, 132, f); b = f; c = ('cap', 'comet', 'star')[v]
    legs(p, f, 28, 'steel', 'steel', 9, r=3.4, foot=6); body(p, 28, 103 + b, 121, 11, 9, 'steel'); p.next(2); p.poly([(20, 108 + b), (36, 108 + b), (38, 124), (18, 124)], c)
    p.next(4); p.limb([(28, 80 + b, 3), (22, 72 + b, 4.4), (12, 74 + b, 4), (7, 82 + b + 2*f, 2)], c)
    ball(p, 28, 90 + b, 13, 12.5, 'steel', 9); p.next(1); p.poly([(19, 84 + b), (42, 84 + b), (42, 94 + b), (19, 94 + b)], '#141022')
    face(p, 31, 89 + b, 10, 3.8, (.5, .1), lid=.4, mat='#141022'); p.next(1)
    for x in (24, 29, 34): p.limb([(x, 97 + b, .6), (x, 100 + b, .6)], '#141022')
    if v == 2: p.tache(33, 97 + b, 14, 4, 'ginger')
    hand(p, [(38, 107 + b), (46, 111), (48, 107)], 'steel', 'steel', 2.8, 3.4)
    if v == 1: p.next(4); p.poly([(41, 104), (57, 104), (51, 86), (47, 86)], 'cone'); p.next(1); p.poly([(44, 98), (54, 98), (52, 92), (46, 92)], '#ffffff')           # a cone
    else: x, y = sign(p, 48, 108, 1, 1, 90); p.next(2); p.star(48, 88, 10, 'cap', 8, .92, math.pi/8); p.text(49, 88, 'NO', 'X')
    p.next(5); p.poly([(8, 104 + b), (24, 104 + b), (24, 116 + b), (16, 125 + b), (8, 116 + b)], c); p.next(1); p.d_line(11, 21, 111 + b, '#ffffff'); p.d_line(11, 21, 112 + b, '#ffffff')
    return p.go()


def rivals(f, v):
    """The Second-Best Wizards, with everything a wizard needs but the magic."""
    p = Foe(60, 132, f); r = ('velvet', 'custard', 'mint')[v]; m = SKIN[(v + 1) % 3]; b = f
    p.pole(49, 129, 50, 80, 'gold', 1.4); p.next(4); p.star(50, 75, 8 + f, 'star'); p.spark(56, 66, 3 + f)
    p.next(7); p.poly([(20, 102), (38, 102), (46, 130), (12, 130)], r); p.next(3); p.poly([(27, 102), (34, 102), (38, 130), (26, 130)], 'curse')
    for x, y in ((18, 122), (22, 112), (42, 122)): p.next(1); p.star(x, y, 2.4, '#ffe670')
    ball(p, 29, 93 + b, 11, 10, m); face(p, 32, 91 + b, 10, 3.8, (.4, -.2), lid=.4, mat=m, brow='up')
    p.tache(33, 98 + b, 26, 6, ('hairk', 'ginger', 'cloud')[v])
    p.next(4); p.ell([8, 80 + b, 50, 88 + b], r); p.next(5); p.poly([(17, 83 + b), (41, 83 + b), (32, 60 + b), (22, 50 + b), (12, 54 + b), (22, 62 + b)], r); p.next(1); p.poly([(18, 80 + b), (40, 80 + b), (39, 76 + b), (20, 76 + b)], '#ffd36e'); p.star(28, 70 + b, 3.4, '#ffe670')
    hand(p, [(38, 107), (45, 110), (49, 106)], r, m); hand(p, [(20, 107), (14, 112), (19, 116)], r, m)
    p.next(3); p.ell([23, 105, 34, 116], 'steel'); p.poly([(25, 114), (23, 124), (28, 120), (32, 124), (32, 114)], 'comet'); p.text(29, 110, '2', 'K')          # the rosette
    return p.go()


def weeds(f, v):
    p = Foe(60, 132, f); s = 2*f - 1; petal = ('sun', 'curse', 'giggle')[v]
    p.next(3); [p.limb([(28, 124, 3), (28 + d*12, 130, 1.4)], 'earth') for d in (-1, 1)]
    p.next(5); p.limb([(28, 128, 4.4), (26, 114, 4), (29, 100, 3.6)], 'grass')
    for d in (-1, 1):                                                           # flexing
        p.next(4); p.limb([(28, 110, 2.6), (28 + d*12, 112, 5), (28 + d*20, 108, 3.4), (28 + d*19, 98 - s*d, 3)], 'grass'); p.next(3); p.ell([28 + d*19 - 4.6, 91 - s*d, 28 + d*19 + 4.6, 100 - s*d], 'grass')
    p.next(3)
    for i in range(12): a = i*math.pi/6 + f*.26; p.next(2); p.limb([(29 + 9*math.cos(a), 84 + 9*math.sin(a), 3.6), (29 + 15*math.cos(a), 84 + 15*math.sin(a), 2.8 if v != 1 else 1)], petal)
    ball(p, 29, 84, 11, 11, 'crust' if v == 0 else 'custard'); face(p, 31, 82, 10, 3.8, (.5, 0), lid=.3, mat='crust' if v == 0 else 'custard', brow='angry'); p.next(1); p.limb([(26, 90, 1), (31, 91.5, 1), (37, 88, 1)], 'K')
    return p.go()


# ================================================================ the second wave
def golfers(f, v):
    p = Foe(60, 132, f); m = SKIN[v]; b = f; sh = ('mint', 'giggle', 'custard')[v]
    legs(p, f, 28, m, 'white', 9, 116); p.next(4); p.poly([(18, 113), (38, 113), (39, 121), (30, 121), (28, 118), (26, 121), (17, 121)], 'beige')
    body(p, 28, 102 + b, 115, 10, 10, sh); p.next(1); [p.poly([(x, 104 + b), (x + 3, 108 + b), (x, 112 + b), (x - 3, 108 + b)], '#ffffff') for x in (23, 33)]
    ball(p, 28, 91 + b, 11, 10.5, m)
    if v == 1: p.next(4); p.limb([(20, 86 + b, 4), (14, 90 + b, 4), (11, 98 + b + f, 2.4)], 'hairk')
    if v == 2: p.next(4); p.puffs([(22, 99 + b, 4), (28, 101 + b, 4.6), (35, 99 + b, 4)], 'ginger', 4)
    p.next(4); p.poly([(17, 88 + b), (39, 88 + b), (37, 82 + b), (20, 82 + b)], 'cap' if v != 2 else 'sea'); p.next(2); p.ell([33, 84 + b, 48, 89 + b], 'cap' if v != 2 else 'sea')
    if v == 0: p.next(1); p.rect([25, 90 + b, 40, 95 + b], 'K'); p.rect([26, 91 + b, 31, 93 + b], '#46d0ff'); p.rect([34, 91 + b, 39, 93 + b], '#46d0ff')
    else: face(p, 32, 92 + b, 9, 3.4)
    p.next(1); p.limb([(28, 97 + b, 1), (32, 98.5 + b, 1), (36, 97 + b, 1)], 'K')
    p.next(2); p.limb([(20, 104 + b, 1), (36, 114, 1)], 'leath'); p.next(3); p.rect([10, 108, 20, 120], 'leath'); p.next(2); p.ell([9, 104, 21, 109], 'cone')
    hand(p, [(37, 106 + b), (46, 106), (50, 101 - 2*f)], sh, m); p.next(2); p.ell([44, 95 - 2*f, 60, 101 - 2*f], ('cone', 'sea', 'curse')[v]); p.mark([(47, 98 - 2*f), (57, 98 - 2*f)], 2)
    return p.go()


def orcs(f, v):
    p = Foe(60, 132, f); m = ('orc', 'gob2', 'gob3')[v]; b = f; s = ('suit', 'plum', 'tweed')[v]
    legs(p, f, 28, s, 'hairk', 11, r=3.4, foot=5.5); body(p, 28, 100 + b, 122, 14, 12, s, 8); p.next(3); p.poly([(23, 100 + b), (37, 100 + b), (31, 116)], 'white'); p.next(1); p.limb([(31, 102 + b, 1), (31, 113, 1.6)], '#e03c30')
    ball(p, 29, 89 + b, 13, 12, m, 9); p.next(4); p.ell([22, 91 + b, 44, 103 + b], m)
    face(p, 32, 86 + b, 11, 4, (.5, 0), lid=.25, mat=m, brow='angry', bw=1.4); p.next(1); p.limb([(25, 97 + b, 1), (33, 99 + b, 1), (42, 96 + b, 1)], 'K')
    for x in (26, 40): p.next(2); p.poly([(x - 1, 97 + b), (x + 1, 97 + b), (x, 92 + b)], 'X')
    p.next(5); p.ell([18, 71 + b, 40, 88 + b], 'hairk'); p.next(2); p.ell([13, 80 + b, 46, 85 + b], 'hairk')                    # the bowler
    hand(p, [(40, 106 + b), (47, 112), (49, 108)], s, m, 3, 3.6); p.next(2); p.rect([42, 90, 61, 107], 'white'); p.next(1); up = [(44, 104), (48, 99), (51, 102), (58, 93)] if v != 1 else [(44, 93), (48, 98), (51, 95), (58, 104)]
    p.limb([(x, y, .8) for x, y in up], '#2aa04a' if v != 1 else '#e03c30')
    hand(p, [(17, 106 + b), (11, 112), (15, 117)], s, m, 3, 3.6)
    p.next(3); p.poly([(8, 114), (20, 114), (18, 126), (10, 126)], 'white'); p.next(1); p.rect([10, 118, 18, 121], '#965018')
    return p.go()


def medusas(f, v):
    p = Foe(60, 132, f); m = ('mint', 'gob', 'lilac')[v]; h = ('grass', 'curse', 'cone')[v]; b = f; d = ('curse', 'velvet', 'night')[v]
    for i, (a, l) in enumerate(((-2.9, 17), (-2.4, 20), (-1.9, 21), (-1.35, 21), (-.8, 20), (-.3, 17))):       # each one has had no coffee
        k = 2*(1 if (i + f) % 2 else -1); x, y = 29 + l*math.cos(a), 88 + b + l*math.sin(a)
        p.next(3); p.limb([(29 + 8*math.cos(a), 88 + b + 8*math.sin(a), 2.8), (29 + (l*.7)*math.cos(a) + k, 88 + b + l*.7*math.sin(a) + k*.5, 2.6), (x, y, 3.4)], h); p.next(1); p.ell([x - 2, y - 2, x + 1, y + 1], 'X'); p.pt([(x, y), (x, y - 1)], 'K')
    p.next(7); p.poly([(21, 103 + b), (37, 103 + b), (43, 130), (15, 130)], d); p.next(2); p.poly([(19, 113), (39, 113), (40, 117), (18, 117)], 'gold')
    ball(p, 29, 91 + b, 11, 11, m); p.next(5); p.ell([18, 78 + b, 40, 87 + b], h)
    p.next(1); p.rect([20, 87 + b, 40, 89 + b], 'K'); p.ell([21, 86 + b, 30, 94 + b], 'K'); p.ell([31, 86 + b, 40, 94 + b], 'K'); p.line([(24, 88 + b), (26, 90 + b)], '#8ad8ff'); p.line([(34, 88 + b), (36, 90 + b)], '#8ad8ff')
    p.next(1); p.limb([(28, 98.6 + b, .9), (32, 97 + b, .9), (36, 98.6 + b, .9)], '#8a1030')
    hand(p, [(37, 107 + b), (45, 111), (48, 107)], m, m); p.next(3); p.ell([53, 101, 60, 108], 'white'); p.next(4); p.rect([44, 98, 56, 110], 'white'); p.next(2); p.ell([44, 96, 56, 100], 'earth'); p.next(1); p.limb([(48, 93 - f, .7), (50, 90 - f, .7), (48, 87 - f, .7)], '#e8e0f0'); p.limb([(53, 92, .7), (55, 89, .7), (53, 86, .7)], '#e8e0f0')
    hand(p, [(21, 107 + b), (14, 112), (20, 116)], m, m)
    return p.go()


def cyclopes(f, v):
    p = Foe(60, 132, f); m = ('peach', 'lilac', 'umber')[v]; b = f; s = ('suit', 'tweed', 'velvet')[v]
    legs(p, f, 28, s, 'hairk', 11, r=3.4, foot=5.5); body(p, 28, 102 + b, 122, 13, 13, s, 8); p.next(3); p.poly([(24, 102 + b), (36, 102 + b), (31, 114)], 'white'); p.next(2); p.poly([(26, 104 + b), (31, 106 + b), (26, 109 + b)], 'cap'); p.poly([(36, 104 + b), (31, 106 + b), (36, 109 + b)], 'cap')
    ball(p, 29, 87 + b, 15, 15, m, 10); p.eye(32, 84 + b, 8, (.4, .1), .2, m, pupil=.55); p.next(2); p.limb([(32 + 10*math.cos(a*.35), 84 + b + 10*math.sin(a*.35), 1.1) for a in range(19)], 'gold'); p.limb([(41, 89 + b, .7), (43, 100 + b, .7), (36, 108 + b, .7)], 'gold')
    p.next(1); p.limb([(24, 71 + b, 1.4), (33, 69.5 + b, 1.4), (41, 73 + b, 1.4)], 'K'); p.smile(32, 97 + b, 11, 1.5, .9)
    p.tophat(28, 74 + b, 20, 17, 'hairk', ('velvet', 'star', 'comet')[v])
    hand(p, [(40, 107 + b), (47, 112), (50, 109)], s, m, 3, 3.4); p.next(5); p.ell([42, 107, 60, 124], 'beige'); p.next(3); p.poly([(47, 108), (55, 108), (58, 102), (44, 102)], 'beige'); p.star(51, 116, 4.4, 'star')
    hand(p, [(17, 107 + b), (12, 114), (18, 117)], s, m, 3, 3.4)
    return p.go()


def makers(f, v):
    p = Foe(60, 132, f); m = GOB[(v + 1) % 3]; b = f
    legs(p, f, 28, 'brown', 'wood'); body(p, 28, 103 + b, 121, 9, 10, ('giggle', 'sea', 'cone')[v]); p.next(3); p.poly([(22, 106 + b), (35, 106 + b), (38, 122), (19, 122)], 'white'); p.next(1); p.ell([26, 111, 31, 116], '#ff6a8a'); p.ell([31, 113, 35, 117], '#ffd36e'); p.ell([22, 116, 26, 120], '#46a0ea')
    goblin_head(p, 28, 92 + b, m, f); face(p, 30, 90 + b, 11, 4.6, (.3, .1)); goblin_nose(p, 32, 95 + b, m); p.next(1); p.limb([(22, 98 + b, .8), (27, 100 + b, .8), (32, 99.5 + b, .8)], 'K')
    p.next(3); p.puffs([(19, 83 + b, 3), (24, 80 + b, 3), (30, 79 + b, 3), (36, 82 + b, 3)], 'foam', 2)                             # a doily, worn proudly
    hand(p, [(36, 107 + b), (43, 114), (47, 112)], m, m)
    if v == 2: p.next(5); p.ell([40, 98, 60, 114], 'star'); p.next(3); p.limb([(40, 104, 1.4), (50, 101, 1.4), (60, 107, 1.4)], 'cap'); p.limb([(42, 109, 1.4), (52, 105, 1.4)], 'cap')     # yarn
    else:
        w = ('sea', 'giggle')[v]; p.next(4); p.rect([42, 96, 58, 112], w); p.next(3); p.poly([(38, 98), (50, 84), (62, 98)], 'cap'); p.next(1); p.ell([46, 98, 54, 106], 'K'); p.ell([48.5, 100, 52, 104], 'X'); p.pt([(51, 102)], 'K')       # somebody lives there
    hand(p, [(20, 107 + b), (13, 110), (11, 105)], m, m); p.next(2); p.limb([(11, 108, 1.6), (11, 98, 1.8), (18, 97, 1.4)], 'curse'); p.spark(21, 95, 3 + f, '#ffe670'); p.spark(38, 126, 2 + 2*f, '#ff9ad8')
    return p.go()


def trolls(f, v):
    p = Foe(70, 132, f); m = ('troll', 'moss', 'rock')[v]; b = f
    legs(p, f, 28, m, m, 14, r=4.4, foot=7); p.next(12); p.ell([6, 92 + b, 50, 126], m); p.next(3); p.poly([(10, 112), (47, 112), (49, 123), (9, 123)], 'tweed')
    p.puffs([(12, 96 + b, 4), (19, 91 + b, 4.6), (26, 90 + b, 3.6)], 'grass', 3)
    ball(p, 38, 92 + b, 14, 12, m, 9); p.next(4); p.poly([(25, 86 + b), (12, 80 + b), (26, 95 + b)], m)
    face(p, 41, 88 + b, 10, 3.6, (.4, .2), lid=.35, mat=m, brow='flat', bw=1.8, bm='moss' if v != 1 else 'earth'); p.next(5); p.ell([40, 90 + b, 54, 101 + b], m); p.next(1); p.limb([(31, 100 + b, 1), (38, 102.5 + b, 1), (44, 102 + b, 1)], 'K'); p.next(2); p.limb([(34, 101 + b, 1.4), (34, 97 + b, .8)], 'white')
    p.next(3); p.ell([27, 78 + b, 46, 84 + b], 'suit'); p.rect([30, 74 + b, 44, 81 + b], 'suit'); p.next(1); p.rect([35, 76 + b, 39, 79 + b], '#ffd36e')                   # an official hat
    hand(p, [(13, 104 + b), (5, 114), (8, 122)], m, m, 4.4, 5); hand(p, [(44, 108), (54, 114), (60, 110)], m, m, 4, 4.4)
    x, y = sign(p, 60, 110, 25, 13, 78 + b, ('star', 'white', 'white')[v]); p.text(x + 1, y, ('TOLL', 'PAY', 'STOP')[v], 'K')
    return p.go()


def skeletons(f, v):
    p = Foe(60, 132, f); b = f; c = ('velvet', 'mint', 'custard')[v]
    legs(p, f, 28, 'bone', 'bone', 8, r=1.5, foot=4); p.next(3); p.ell([22, 115, 35, 121], 'bone'); body(p, 28, 103 + b, 117, 9, 8, c); p.next(2); p.poly([(26, 103 + b), (32, 103 + b), (32, 117), (26, 117)], 'bone'); p.next(1); [p.d_line(25, 33, y + b, 'K') for y in (107, 110, 113)]
    ball(p, 29, 90 + b, 13, 11.5, 'bone', 9); p.next(4); p.rect([24, 97 + b, 38, 103 + b + f], 'bone'); p.next(1); [p.limb([(x, 99 + b, .5), (x, 103 + b, .5)], 'K') for x in (27, 31, 35)]
    for x in (25, 37): p.next(1); p.ell([x - 5, 85 + b, x + 5, 95 + b], 'K'); p.ell([x - .5, 89 + b, x + 3, 92.5 + b], '#ffe670')
    p.next(2); [p.limb([(x + 5.4*math.cos(a*.4), 90 + b + 5.4*math.sin(a*.4), .8) for a in range(17)], 'gold') for x in (25, 37)]; p.next(1); p.poly([(31, 95 + b), (29.6, 98 + b), (32.6, 98 + b)], 'K')
    if v == 1: p.next(4); p.ell([22, 73 + b, 37, 84 + b], 'steel')
    if v == 2: p.next(3); p.ell([16, 78 + b, 41, 84 + b], 'plum'); p.next(4); p.ell([20, 72 + b, 40, 82 + b], 'plum')
    hand(p, [(37, 107 + b), (43, 114), (42, 112)], c, 'bone'); hand(p, [(20, 107 + b), (22, 115), (28, 116)], c, 'bone')
    p.next(3); p.poly([(28, 107), (38, 111), (38, 124), (28, 120)], 'cap' if v else 'sea'); p.poly([(38, 111), (50, 106), (50, 119), (38, 124)], 'cap' if v else 'sea'); p.next(1); p.rect([42, 112, 46, 114], '#ffe670')
    return p.go()


def gnomes(f, v):
    p = Foe(60, 132, f); b = f; h = ('cap', 'sea', 'grass')[v]
    legs(p, f, 26, 'suit', 'brown', 8, 122); body(p, 26, 108 + b, 125, 10, 10, ('sea', 'velvet', 'cone')[v])
    ball(p, 26, 103 + b, 11, 9, 'peach' if v != 1 else 'umber'); p.next(5); p.poly([(15, 103 + b), (38, 103 + b), (34, 116 + b), (27, 125 + b), (19, 116 + b)], ('white', 'ginger', 'cloud')[v]); [p.mark([(x, 108 + b), (26 + (x - 26)*.4, 121 + b)], -1) for x in (20, 26, 32)]
    face(p, 29, 99 + b, 9, 3.4, (.4, -.4), brow='angry', bm='white' if v != 1 else 'ginger', bw=1.4); p.next(4); p.ell([26, 100 + b, 34, 107 + b], 'rose')
    p.next(6); p.poly([(13, 96 + b), (39, 95 + b), (30, 72 + b), (17 - 2*f, 58 + b), (18, 74 + b)], h); p.next(2); p.limb([(13, 96 + b, 1.8), (26, 97 + b, 2), (39, 95 + b, 1.8)], h)
    hand(p, [(35, 112 + b), (43, 113), (47, 109)], ('sea', 'velvet', 'cone')[v], 'peach' if v != 1 else 'umber')
    x, y = sign(p, 47, 110, 18, 22, 72, 'crust'); p.mark([(x - 6, 76), (x + 6, 76), (x + 6, 90), (x - 6, 90), (x - 6, 76)], -1); p.next(3); p.ell([x + 1, 84, x + 7, 90], 'star'); p.next(1); p.limb([(x - 3, 76, .8), (x - 3, 86, .8)], '#e03c30'); p.limb([(x - 6, 83, .8), (x - 3, 87, .8), (x, 83, .8)], '#e03c30')        # the door, and which way the knob should go
    return p.go()


def ghosts(f, v):
    p = Foe(60, 132, f); m = ('spook', 'mint', 'pinkish')[v]; b = 3*f
    p.next(11); p.ell([12, 80 - b, 44, 112 - b], m); p.poly([(12, 96 - b), (44, 96 - b), (47, 122 - b), (41, 127 - b), (36, 121 - b), (30, 128 - b), (24, 121 - b), (17, 127 - b), (10, 122 - b)], m)
    face(p, 32, 95 - b, 13, 5, (.4, .1), brow='angry'); p.mouth(33, 103 - b, 9, 6, teeth=False, tongue=False, kind='wail')
    if v == 0: p.next(4); p.ell([18, 70 - b, 38, 84 - b], 'hairk'); p.next(2); p.ell([13, 79 - b, 43, 84 - b], 'hairk')
    elif v == 1: p.next(3); p.puffs([(16, 86 - b, 4), (21, 80 - b, 4), (28, 78 - b, 4), (35, 80 - b, 4), (40, 86 - b, 4)], 'cone', 3); [(p.next(2), p.ell([x - 3, y - 2 - b, x + 3, y + 3 - b], 'giggle')) for x, y in ((18, 80), (28, 76), (38, 80))]    # curlers
    else: p.next(3); p.poly([(26, 111 - b), (33, 114 - b), (26, 118 - b)], 'curse'); p.poly([(40, 111 - b), (33, 114 - b), (40, 118 - b)], 'curse')
    p.next(3); p.limb([(42, 108 - b, 4), (49, 108 - b, 3.4)], m); p.next(2); p.rect([47, 94 - b, 62, 114 - b], 'crumb'); p.next(1); [p.d_line(49, 59 - (i % 2)*3, 97 + i*3 - b, '#8078a0') for i in range(4)]; p.ell([55, 109 - b, 60, 113 - b], '#e03c30')
    p.next(3); p.limb([(14, 108 - b, 4), (7, 112 - b, 3.4)], m); p.next(3); p.rect([-3, 114 - b, 14, 126 - b], 'leath'); p.next(1); p.rect([4, 114 - b, 7, 117 - b], '#ffd36e')
    return p.go()


def vampires(f, v):
    p = Foe(60, 132, f); b = f; sh = ('cone', 'mint', 'giggle')[v]
    p.next(6); p.poly([(14, 98 + b), (42, 98 + b), (49, 128), (40, 124), (28, 129), (16, 124), (6, 128)], 'velvet'); legs(p, f, 28, 'night', 'hairk')
    body(p, 28, 103 + b, 121, 10, 9, sh); p.next(1); [p.star(x, y, 2.6, '#fff6b4', 5) for x, y in ((22, 108), (33, 113), (24, 118))]
    p.next(4); p.poly([(14, 104 + b), (10, 88 + b), (22, 100 + b)], 'night'); p.poly([(42, 104 + b), (47, 88 + b), (34, 100 + b)], 'night')
    ball(p, 28, 91 + b, 11, 11, 'pale'); [(p.next(2), p.poly([(28 + s*9, 88 + b), (28 + s*15, 84 + b), (28 + s*9, 95 + b)], 'pale')) for s in (-1, 1)]
    p.next(4); p.poly([(17, 88 + b), (18, 80 + b), (28, 77 + b), (39, 80 + b), (40, 88 + b), (34, 84 + b), (29, 89 + b), (23, 84 + b)], ('hairk', 'steel', 'ginger')[v])
    face(p, 31, 91 + b, 10, 3.4, (.5, .1), lid=.35, mat='pale'); p.next(1); p.poly([(25, 96 + b), (38, 96 + b), (35, 100.5 + b), (28, 100.5 + b)], '#8a1030'); p.poly([(26, 96 + b), (29, 96 + b), (27.5, 100 + b)], 'X'); p.poly([(34, 96 + b), (37, 96 + b), (35.5, 100 + b)], 'X')
    p.puffs([(20, 104 + b, 2.4), (24, 107 + b, 2.4), (29, 108 + b, 2.4), (34, 107 + b, 2.4), (37, 104 + b, 2.4)], ('giggle', 'sun', 'comet')[v], 2)                      # a welcome garland
    hand(p, [(37, 107 + b), (45, 110), (48, 105)], sh, 'pale'); p.next(2); p.rect([42, 88, 60, 104], 'white'); p.next(1); p.rect([44, 90, 58, 102], '#54aee6'); p.rect([44, 98, 58, 102], '#fcdc68'); p.ell([52, 91, 56, 95], '#ff8a30'); p.limb([(48, 99, .7), (48, 94, .7)], '#643818'); p.limb([(45, 94, .7), (48, 92, .9), (51, 94, .7)], '#3e943a')
    return p.go()


def bards(f, v):
    p = Foe(60, 132, f); m = SKIN[(v + 1) % 3]; t = ('sea', 'velvet', 'grass')[v]; b = f
    legs(p, f, 28, ('star', 'comet', 'curse')[v], 'leath'); p.next(3); p.poly([(18, 113), (38, 113), (40, 121), (16, 121)], t); body(p, 28, 103 + b, 116, 9, 9, t)
    ball(p, 28, 91 + b, 11, 11, m)
    if v == 0: p.next(5); p.ell([14, 84 + b, 23, 100 + b], 'custard'); p.ell([34, 84 + b, 41, 90 + b], 'custard')
    elif v == 1: p.next(3); p.poly([(26, 99 + b), (36, 99 + b), (31, 107 + b)], 'hairk')
    else: p.next(5); p.limb([(18, 88 + b, 4), (14, 98 + b, 3.4), (16, 108 + b, 2.4)], 'ginger')
    p.shut(31, 90 + b, 10, 3, up=True, w=.9); p.next(1); p.ell([28, 94 + b - f, 36, 100 + b + f], 'K'); p.ell([29.4, 95.4 + b - f, 34.6, 98.6 + b + f], '#dc4468')
    p.next(5); p.ell([13, 77 + b, 43, 87 + b], t); p.next(3); p.limb([(18, 80 + b, 1.6), (10, 72 + b, 2.6), (2 - f, 72 + b, 1)], 'white')
    p.next(3); p.limb([(36, 113, 2), (56, 101 - f, 1.8)], 'wood'); p.next(2); p.rect([54, 97 - f, 60, 102 - f], 'wood'); p.next(6); p.ell([18, 106, 40, 124], 'crust'); p.next(1); p.ell([26, 111, 33, 118], 'K'); p.limb([(24, 117, .5), (54, 101 - f, .5)], '#ffffff')
    hand(p, [(37, 106 + b), (47, 108), (48, 105)], t, m); hand(p, [(20, 107 + b), (17, 113), (27, 116 + 2*f)], t, m); p.note(52, 86 - 4*f, '#ffe08a', .8); p.note(8, 98 + 3*f, '#ff9ad8', .6)
    return p.go()


def witches(f, v):
    p = Foe(60, 132, f); m = ('gob', 'umber', 'lilac')[v]; b = f; d = ('curse', 'velvet', 'suit')[v]
    p.next(4); p.puffs([(18, 96 + b, 5), (16, 104 + b, 4.4), (40, 96 + b, 4)], ('cone', 'hairk', 'white')[v], 4)
    p.next(7); p.poly([(20, 103), (37, 103), (43, 130), (13, 130)], d); p.next(3); p.poly([(23, 108), (36, 108), (39, 126), (21, 126)], 'white'); p.next(1); p.rect([26, 116, 34, 121], '#ffb3c7')
    ball(p, 28, 92 + b, 11, 10.5, m); face(p, 31, 90 + b, 10, 3.8, (.5, .3)); p.next(4); p.limb([(33, 93 + b, 2.6), (39, 96 + b, 2), (41, 99 + b, 1)], m); p.smile(28, 98 + b, 9, 2.4, .9); p.next(1); p.pt([(38, 94 + b)], 'K')
    p.next(3); p.ell([6, 80 + b, 51, 87 + b], d); p.next(5); p.poly([(16, 83 + b), (41, 83 + b), (32, 64 + b), (20, 53 + b), (10, 58 + b), (21, 66 + b)], d); p.next(1); p.poly([(17, 80 + b), (40, 80 + b), (38, 76 + b), (20, 76 + b)], '#ffa030')
    hand(p, [(21, 108), (30, 114), (40, 112)], d, m); hand(p, [(37, 108), (42, 113), (48, 112)], d, m)
    p.next(3); p.poly([(36, 108), (60, 108), (56, 115), (40, 115)], 'steel'); p.next(4); p.ell([36, 99, 60, 111], 'crust'); p.next(1); [p.limb([(x, 102, .8), (x + 2, 106, .8)], '#8a1030') for x in (42, 47, 52)]
    [p.limb([(x, 97 - f, .7), (x + 2, 93 - f, .7), (x, 89 - f, .7)], '#f0e8ff') for x in (44, 52)]
    return p.go()


def pirates(f, v):
    """Lost inland, and dressed for the water."""
    p = Foe(60, 132, f); m = SKIN[v]; b = f; c = ('hairk', 'velvet', 'suit')[v]
    p.next(3); p.limb([(23, 118, 2.4), (23, 128 - 2*f, 2.2)], 'wood' if v == 0 else 'suit'); legs(p, f, 30, 'suit', 'hairk', 6)
    body(p, 28, 103 + b, 121, 10, 9, 'white'); [p.mark([(18, y + b), (38, y + b)], -2, 2) for y in (106, 110, 114)]
    ball(p, 28, 91 + b, 11, 11, m); p.next(5); p.poly([(18, 94 + b), (39, 94 + b), (36, 102 + b), (28, 107 + b), (21, 102 + b)], ('ginger', 'hairk', 'cloud')[v]); p.next(1); p.limb([(27, 98 + b, 1), (32, 99.5 + b, 1), (36, 98 + b, 1)], 'K')
    p.eye(35, 89 + b, 4, (.3, .3)); p.next(1); p.limb([(17, 85 + b, .7), (39, 83 + b, .7)], 'K'); p.ell([22, 85 + b, 30, 93 + b], 'K')
    p.next(5); p.poly([(8, 84 + b), (14, 74 + b), (28, 68 + b), (42, 74 + b), (49, 84 + b), (28, 81 + b)], c); p.next(1); p.ell([25, 72 + b, 32, 78 + b], '#ffffff'); p.pt([(27, 75 + b), (30, 75 + b), (27, 74 + b), (30, 74 + b)], 'K'); p.limb([(23, 80 + b, .6), (34, 78 + b, .6)], '#ffffff')
    p.next(5); p.ell([10, 110, 47, 124], 'star'); p.next(4); p.limb([(45, 114, 4), (49, 106, 3)], 'star'); p.ell([44, 97, 55, 107], 'star'); p.next(2); p.poly([(54, 101), (60, 103), (54, 105)], 'cone'); p.next(1); p.ell([49, 100, 52, 103], 'K')        # the duck knows the way
    hand(p, [(20, 107 + b), (11, 106), (9, 100)], 'white', m); p.next(2); p.poly([(-2, 86), (8, 89), (18, 86), (18, 101), (8, 104), (-2, 101)], 'crumb'); p.next(1); p.limb([(2, 98, .6), (6, 94, .6), (11, 97, .6)], '#643818'); p.limb([(12, 90, .7), (15, 93, .7)], '#e03c30'); p.limb([(15, 90, .7), (12, 93, .7)], '#e03c30')
    return p.go()


def dwarves(f, v):
    p = Foe(60, 132, f); h = ('ginger', 'hairk', 'white')[v]; m = SKIN[v]; b = f
    legs(p, f, 28, 'suit', 'leath', 12, 122, r=3.4, foot=6); body(p, 28, 104 + b, 126, 14, 13, ('sea', 'velvet', 'moss')[v], 8)
    ball(p, 28, 97 + b, 12, 10, m); p.next(7); p.poly([(15, 98 + b), (41, 98 + b), (43, 110 + b), (34, 122 + b), (28, 127 + b), (21, 122 + b), (13, 110 + b)], h); [p.mark([(x, 104 + b), (28 + (x - 28)*.5, 122 + b)], -1) for x in (18, 24, 31, 37)]
    face(p, 31, 94 + b, 10, 3.6, (.4, -.1), brow='flat', bm=h, bw=1.8); p.next(4); p.ell([28, 95 + b, 36, 102 + b], 'rose' if v != 2 else m)
    p.next(6); p.ell([13, 78 + b, 43, 98 + b - 6], 'star'); p.next(2); p.ell([10, 87 + b, 47, 92 + b], 'star'); p.next(3); p.rect([30, 78 + b, 37, 86 + b], 'white'); p.next(2); p.limb([(33, 77 + b, 1.4), (34, 72 + b - f, 1)], 'sun')            # a hard hat with a candle
    hand(p, [(41, 109 + b), (48, 113), (50, 109)], ('sea', 'velvet', 'moss')[v], m, 3, 3.6)
    if v == 1: p.pole(50, 130, 50, 82, 'white', 1.6); p.next(1); [p.rect([48, y, 52, y + 4], '#e03c30') for y in (86, 95, 114, 123)]
    else: p.pole(50, 128, 50, 90, 'wood', 1.6); p.next(3); p.limb([(38, 94, 1.4), (50, 88, 2.4), (61, 94, 1.4)], 'steel')
    hand(p, [(15, 109 + b), (9, 114), (13, 119)], ('sea', 'velvet', 'moss')[v], m, 3, 3.6)
    return p.go()


def imps(f, v):
    p = Foe(60, 132, f); m = ('imp', 'cone', 'giggle')[v]; b = f; s = ('suit', 'plum', 'mint')[v]
    p.next(3); p.limb([(20, 118, 2), (8, 120, 2), (4, 110 - 2*f, 1.6)], m); p.next(2); p.poly([(0, 111 - 2*f), (4, 102 - 2*f), (9, 111 - 2*f)], m)
    legs(p, f, 28, s, 'hairk'); body(p, 28, 104 + b, 121, 9, 9, s); p.next(2); p.poly([(25, 104 + b), (34, 104 + b), (30, 114)], 'white'); p.next(1); p.limb([(30, 106 + b, .9), (30, 112, 1.5)], '#f8c42e')
    for s_ in (-1, 1): p.next(3); p.limb([(28 + s_*7, 84 + b, 2.8), (28 + s_*11, 76 + b, 2.2), (28 + s_*8, 70 + b, .9)], 'bone'); p.next(3); p.poly([(28 + s_*10, 89 + b), (28 + s_*20, 86 + b + f), (28 + s_*10, 96 + b)], m)
    ball(p, 28, 92 + b, 12, 11, m); face(p, 31, 89 + b, 11, 4, (.5, .1), brow='up'); p.next(1); p.poly([(20, 95 + b), (39, 94 + b), (36, 100 + b), (30, 102 + b), (24, 100 + b)], 'K'); p.poly([(21.5, 96 + b), (37.5, 95 + b), (35, 98.5 + b), (24, 98.5 + b)], 'X'); [p.limb([(x, 95 + b, .4), (x, 99 + b, .4)], '#b0a8c8') for x in (25, 29, 33)]
    hand(p, [(36, 108 + b), (44, 110), (47, 103)], s, m); p.next(3); p.poly([(42, 88), (59, 88), (59, 122), (62, 128), (45, 128), (42, 120)], 'crumb'); p.next(1); [p.d_line(44, 57 - (i*5 % 4), 91 + i*2, '#a090b0') for i in range(13)]; p.next(1); p.d_line(45, 57, 122, '#e03c30'); p.limb([(46, 118, .7), (48, 121, .7), (52, 115, .7)], '#e03c30')
    hand(p, [(20, 108 + b), (14, 114), (20, 116)], s, m); p.next(2); p.limb([(20, 118, 1.2), (25, 109, 1.2)], 'star')
    return p.go()


def elves(f, v):
    p = Foe(60, 132, f); m = SKIN[v]; b = f; t = ('grass', 'mint', 'cone')[v]; h = ('custard', 'hairk', 'wool')[v]
    p.next(4); p.poly([(18, 78 + b), (38, 78 + b), (41, 106 + b), (15, 106 + b)], h); legs(p, f, 28, 'beige', 'leath', 6); p.next(6); p.poly([(21, 96 + b), (35, 96 + b), (39, 122), (17, 122)], t); p.next(2); p.rect([19, 109, 37, 112], 'leath')
    p.next(3); p.poly([(20, 84 + b), (3, 77 + b - f), (18, 91 + b)], m); p.poly([(37, 84 + b), (53, 76 + b - f), (39, 91 + b)], m)
    ball(p, 28, 86 + b, 10.5, 12, m); p.next(5); p.poly([(17, 86 + b), (18, 76 + b), (28, 72 + b), (38, 76 + b), (40, 86 + b), (29, 78 + b)], h)
    face(p, 31, 86 + b, 10, 3.8, (.4, .5), lid=.55, mat=m, brow='up', bm=h if v != 2 else 'K'); p.next(1); p.limb([(28, 94.6 + b, .9), (32, 93.4 + b, .9), (35, 94 + b, .9)], 'K')
    hand(p, [(21, 101 + b), (16, 110), (22, 113)], t, m); p.next(2); p.poly([(8, 104), (26, 107), (24, 124), (6, 121)], 'white'); p.next(1); [p.limb([(10, 109 + i*4, .5), (21 - i, 111 + i*4, .5)], '#8078a0') for i in range(3)]; p.limb([(9, 107, .8), (20, 118, .8)], '#e03c30'); p.limb([(20, 110, .8), (11, 119, .8)], '#e03c30')
    hand(p, [(36, 101 + b), (46, 104), (50, 97 - 3*f)], t, m); p.next(3); p.limb([(48, 103 - 3*f, .8), (52, 90 - 3*f, 1.4), (55, 82 - 3*f, 3.4), (61, 70 - 3*f, 1.4)], 'cap'); p.mark([(51, 94 - 3*f), (60, 72 - 3*f)], 2)
    return p.go()


def banshees(f, v):
    p = Foe(60, 132, f); m = ('spook', 'lilac', 'mint')[v]; h = ('wool', 'giggle', 'cone')[v]; b = 3*f; o = 2*f
    for i in range(5): y = 80 + i*7 - b; e = (i % 2)*4 + (o if i % 2 else -o); p.next(3); p.limb([(28, 84 - b + i*2, 5), (14, y, 4), (2 - e, y - 5 + i*3, 3), (-8 - e, y - 1 + i*3, 1.4)], h)
    p.next(8); p.poly([(20, 100 - b), (38, 100 - b), (42, 118 - b), (36, 128 - b), (32, 121 - b), (26, 129 - b), (22, 121 - b), (13, 127 - b), (16, 114 - b)], m)
    ball(p, 30, 92 - b, 12, 13, m); p.next(5); p.poly([(17, 94 - b), (18, 80 - b), (30, 76 - b), (42, 82 - b), (43, 92 - b), (36, 83 - b), (26, 84 - b)], h)
    p.shut(32, 88 - b, 11, 3.4, up=True, w=.9); p.next(1); p.ell([26, 90 - b - o*.5, 39, 104 - b + o], 'K'); p.ell([27.6, 91.6 - b - o*.5, 37.4, 102.4 - b + o], '#7a1238'); p.ell([29.6, 98 - b, 35.4, 102 - b + o], '#ff8a9a')
    p.blush(32, 95 - b, 20, 2)
    p.next(3); p.limb([(20, 106 - b, 2.8), (9, 104 - b, 2.4), (5, 97 - b, 2.4)], m); p.next(3); p.limb([(38, 106 - b, 2.8), (47, 104 - b, 2.4), (51, 98 - b, 2.4)], m)
    if v == 0: p.next(3); p.rect([42, 84 - b, 62, 98 - b], 'white'); p.mark([(43, 85 - b), (52, 92 - b), (61, 85 - b)], -2); p.next(2); p.ell([49, 89 - b, 55, 95 - b], 'cap')          # an invitation
    elif v == 1: p.next(5); [p.puffs([(52 + dx, 90 + dy - b, 4) for dx, dy in ((-4, 0), (4, 0), (0, -4), (0, 3))], c, 3) for c in ('rose',)]; p.next(2); p.poly([(49, 95 - b), (55, 95 - b), (52, 104 - b)], 'grass')      # a bouquet
    else: p.next(1); p.limb([(51, 96 - b, .6), (53, 82 - b, .6)], '#ffffff'); p.next(6); p.ell([45, 62 - b, 62, 83 - b], 'cap')              # a balloon
    return p.go()


def unicorns(f, v):
    p = Foe(70, 132, f); mane = (('cap', 'star', 'comet'), ('giggle', 'curse', 'mint'), ('mint', 'comet', 'curse'))[v]; n = 2*f - 1
    p.next(3); [p.limb([(12, 104 + k*2, 3), (3 - k, 110 + k*2, 3), (2 - f, 122 + k, 1.4)], mane[k]) for k in range(3)]
    for x, l in ((20, n), (38, -n)): p.next(3); p.limb([(x, 114, 3.6), (x + l, 126, 2.6)], 'cloud'); p.next(2); p.rect([x - 3 + l, 126, x + 3 + l, 130], 'rose')
    p.next(9); p.ell([9, 98, 45, 119], 'snow')
    for x, l in ((15, -n), (34, n)): p.next(3); p.limb([(x, 112, 4), (x + l, 126, 2.8)], 'snow'); p.next(2); p.rect([x - 3 + l, 126, x + 4 + l, 130], 'rose')
    p.next(7); p.limb([(38, 106, 8), (43, 94, 6.4), (45, 86, 6)], 'snow')
    for k, (x, y) in enumerate(((36, 78), (32, 86), (31, 94), (30, 102))): p.next(3); p.ell([x - 6, y - 5, x + 5, y + 6], mane[k % 3])
    p.next(3); p.poly([(39, 77), (38, 67), (45, 74)], 'snow'); ball(p, 46, 84, 10.5, 9.5, 'snow'); p.next(6); p.ell([48, 84, 62, 95], 'pinkish'); p.next(3); p.ell([38, 72, 49, 80], mane[0])
    p.next(3); p.limb([(48, 75, 2.6), (53, 60, .8)], 'star'); p.mark([(47, 71), (52, 71)], -1); p.mark([(49, 66), (53, 66)], -1)
    face(p, 48, 82, 10, 3.8, (.5, .1), lid=.4, mat='snow', brow='angry'); p.next(1); p.limb([(51, 92, .8), (55, 90.6, .8), (60, 92.4, .8)], 'K'); p.pt([(56, 87), (59, 87)], 'K')
    for i, (x, y) in enumerate(((8, 92), (22, 90), (60, 70), (66, 104), (50, 112))): p.spark(x, y - (i % 2)*3*f, 2 + 2*((i + f) % 2), ('#ffe670', '#ff9ad8', '#8ae0ff')[i % 3])     # there is no glitter
    return p.go()


def mimics(f, v):
    p = Foe(60, 132, f); o = 4*f
    legs(p, f, 28, 'earth', 'earth', 18, 122, r=2.4, foot=5)
    if v == 1:                                                                  # an armchair
        p.next(8); p.poly([(8, 114), (8, 88 - o*.5), (14, 80 - o*.5), (42, 80 - o*.5), (48, 88 - o*.5), (48, 114)], 'velvet'); p.next(1); [p.ell([x - 1.5, y - o*.5 - 1.5, x + 1.5, y - o*.5 + 1.5], '#ffd36e') for x, y in ((15, 86), (28, 84), (41, 86))]
        p.eyes(31, 94 - o*.5, 14, 5, (.5, .2), brow='flat', bw=1.4); p.next(1); p.rect([10, 102 - o*.5, 48, 113], '#2a0818'); [p.poly([(x, 102 - o*.5), (x + 5, 102 - o*.5), (x + 2.5, 107 - o*.5)], 'X') for x in range(13, 44, 7)]
        p.next(4); p.poly([(26, 108), (40, 108), (46, 122 + f), (36, 126 + f)], 'rose'); p.mark([(33, 109), (40, 122)], -1); p.next(5); p.ell([2, 100, 14, 124], 'velvet'); p.ell([43, 100, 55, 124], 'velvet'); p.next(5); p.rect([10, 114, 46, 124], 'velvet')
    else:
        a, c = (('crust', 'gold'), ('suit', 'steel'))[v//2]
        p.next(6); p.rect([6, 106, 50, 124], a); p.next(3); [p.rect([x, 106, x + 5, 124], c) for x in (8, 43)]; p.next(1); p.rect([8, 99 - o, 49, 107], '#2a0818'); [p.poly([(x, 107), (x + 5, 107), (x + 2.5, 101)], 'X') for x in range(11, 46, 7)]
        p.next(4); p.poly([(26, 103), (40, 103), (52, 112), (56, 124 + f), (46, 126 + f), (40, 114)], 'rose'); p.mark([(34, 105), (50, 122)], -1)
        p.next(7); p.poly([(5, 100 - o), (5, 90 - o), (12, 82 - o), (44, 82 - o), (51, 90 - o), (51, 100 - o)], a); p.next(3); [p.poly([(x, 100 - o), (x, 85 - o), (x + 5, 83 - o), (x + 5, 100 - o)], c) for x in (8, 43)]
        p.next(1); [p.poly([(x, 100 - o), (x + 5, 100 - o), (x + 2.5, 105 - o)], 'X') for x in range(14, 43, 7)]; p.eyes(30, 90 - o, 14, 5, (.5, .3), brow='angry' if v == 0 else 'up', bw=1.4)
    return p.go()


def merfolk(f, v):
    """In a bath on wheels, which should answer the question."""
    p = Foe(66, 132, f); m = ('umber', 'mint', 'deep')[v]; h = ('cap', 'curse', 'star')[v]; t = ('mint', 'sea', 'giggle')[v]; b = f
    p.next(4); p.limb([(16, 112, 4), (6, 104, 3.4), (2, 94 - 2*f, 2)], t); p.next(3); p.poly([(2, 96 - 2*f), (-9, 86 - 2*f), (1, 88 - 2*f), (9, 82 - 2*f), (7, 94 - 2*f)], t)
    p.next(5); p.limb([(20, 86 + b, 7), (15, 98 + b, 6), (17, 108 + b, 5)], h); body(p, 29, 99 + b, 116, 8, 8, m); p.next(3); p.ell([22, 102 + b, 29, 109 + b], 'curse' if v != 1 else 'cone'); p.ell([30, 102 + b, 37, 109 + b], 'curse' if v != 1 else 'cone')
    ball(p, 29, 88 + b, 10.5, 11, m); p.next(5); p.poly([(17, 90 + b), (18, 78 + b), (30, 74 + b), (41, 80 + b), (41, 87 + b), (33, 81 + b), (24, 84 + b)], h); p.next(2); p.star(22, 80 + b, 4, 'cone')
    face(p, 32, 88 + b, 10, 3.8, (.5, 0), brow='up'); p.smile(33, 95 + b, 7, 1.6, .9)
    p.next(5); p.poly([(8, 110), (54, 110), (49, 126), (13, 126)], 'white'); p.next(2); p.limb([(7, 110, 2), (55, 110, 2)], 'foam'); p.next(3); p.puffs([(14, 108, 3), (20, 106, 3), (44, 107, 3), (50, 108, 2.4)], 'foam', 2)
    for x in (18, 43): p.next(3); p.ell([x - 5, 120, x + 5, 130], 'hairk'); p.next(1); p.ell([x - 2, 123, x + 2, 127], '#ffd36e'); p.limb([(x - 3 if f else x, 125 if f else 122, .5), (x + 3 if f else x, 125 if f else 128, .5)], '#ffffff')
    hand(p, [(36, 104 + b), (46, 105), (50, 100)], m, m); p.next(2); p.rect([44, 83, 64, 100], 'comet'); p.next(1); p.poly([(47, 96), (61, 96), (61, 88)], '#ffffff'); p.rect([47, 97, 61, 97], '#ffffff')
    return p.go()


def fairies(f, v):
    p = Foe(60, 132, f); m = SKIN[v]; d = ('giggle', 'mint', 'star')[v]; b = 3*f; h = ('star', 'hairk', 'cap')[v]
    for s in (-1, 1): p.next(5); p.limb([(28 + s*5, 107 - b, 3), (28 + s*17, 98 - b - 3*f, 6.4)], 'foam'); p.next(4); p.limb([(28 + s*5, 111 - b, 2.4), (28 + s*14, 115 - b + 2*f, 4.6)], 'comet')
    for x in (25, 32): p.next(2); p.limb([(x, 118 - b, 2), (x + 1, 124 - b, 1.8)], m); p.next(2); p.ell([x - 2, 123 - b, x + 5, 128 - b], 'leath')
    p.next(5); p.poly([(22, 105 - b), (35, 105 - b), (41, 120 - b), (35, 118 - b), (28, 121 - b), (22, 118 - b), (16, 120 - b)], d)
    ball(p, 28, 96 - b, 10.5, 10, m); p.next(4); p.puffs([(18, 96 - b, 4), (38, 95 - b, 3)], h, 4); p.next(5); p.ell([17, 80 - b, 40, 98 - b - 6], 'star' if v != 2 else 'sea'); p.next(2); p.ell([14, 88 - b, 45, 92 - b], 'star' if v != 2 else 'sea')           # the hard hat of the working fairy
    face(p, 31, 97 - b, 9, 3.4, (.5, .1), lid=.2, mat=m, brow='angry'); p.next(1); p.limb([(28, 103.4 - b, .9), (32, 102.4 - b, .9), (35, 103.8 - b, .9)], 'K')
    hand(p, [(34, 108 - b), (43, 109 - b), (48, 105 - b)], d, m, 2, 2.6); x, y = sign(p, 48, 106 - b, 20, 20, 68 - b); p.next(1); q = '#5098c8'; p.ell([x - 7, y - 8, x + .5, y + 1], q); p.ell([x - .5, y - 8, x + 7, y + 1], q); p.poly([(x - 7, y - 3), (x + 7, y - 3), (x + 5, y + 8), (x + 2, y + 8), (x, y + 2), (x - 2, y + 8), (x - 5, y + 8)], q); p.ell([x - 5, y - 6, x + .5, y], 'X'); p.ell([x - .5, y - 6, x + 5, y], 'X'); p.poly([(x - 5, y - 3), (x + 5, y - 3), (x + 4, y + 5), (x + 2, y - 1), (x - 2, y - 1), (x - 4, y + 5)], 'X')
    hand(p, [(22, 108 - b), (15, 104 - b), (13, 99 - b)], d, m, 2, 2.8)
    return p.go()


def snails(f, v):
    p = Foe(70, 132, f); s = 3*f; c = ('ginger', 'curse', 'sea')[v]
    p.next(5); p.poly([(-2, 130), (4, 122), (44, 119), (58 + s, 122), (66 + s, 130)], 'custard'); p.next(6); p.limb([(50 + s, 124, 6), (55 + s, 112, 5), (54 + s, 104, 5)], 'custard'); ball(p, 56 + s, 102, 10, 9, 'custard')
    for x in (51, 62): p.next(3); p.limb([(x + s, 96, 2), (x + s, 84, 1.8)], 'custard')
    p.eye(51 + s, 80, 5.4, (.5, .2), .35, 'custard'); p.eye(63 + s, 80, 5.4, (.5, .2), .35, 'custard'); p.smile(59 + s, 104, 9, 2.4, .9)
    p.next(12); p.ell([4, 86, 44, 126], c); p.next(1); q = [(24 + (17 - i*.55)*math.cos(i*.42), 106 + (17 - i*.55)*math.sin(i*.42), .9) for i in range(29)]; p.limb(q, '#2a1020')
    p.next(4); p.poly([(48 + s, 96), (65 + s, 96), (63 + s, 88), (50 + s, 88)], 'suit'); p.next(2); p.ell([58 + s, 93, 72 + s, 97], 'hairk'); p.next(1); p.rect([55 + s, 90, 58 + s, 93], '#ffd36e')
    if v == 1: p.next(3); p.rect([10, 74, 34, 88], 'white'); p.mark([(11, 75), (22, 82), (33, 75)], -2); p.next(1); p.rect([29, 76, 32, 80], '#e03c30')
    else: p.next(4); p.rect([10, 70, 34, 88], 'crust'); p.next(2); p.rect([20, 70, 24, 88], 'cap'); p.rect([10, 77, 34, 80], 'cap'); p.next(3); p.ell([15, 65, 22, 71], 'cap'); p.ell([22, 65, 29, 71], 'cap')
    return p.go()


def centaurs(f, v):
    p = Foe(70, 132, f); m = SKIN[v]; c = ('fur', 'cloud', 'hairk')[v]; n = 3 if f else -3; h = ('cap', 'custard', 'mint')[v]
    p.next(3); p.limb([(8, 106, 3.4), (0, 110, 3.4), (-3, 121 + f, 1.4)], ('hairk', 'white', 'brown')[v])
    for x, l in ((18, n), (38, -n)): p.next(3); p.limb([(x, 114, 3.4), (x + l, 125, 2.4)], c); p.next(2); p.ell([x - 4 + l, 125, x + 6 + l, 130], 'comet')
    p.next(9); p.ell([5, 100, 44, 119], c)
    for x, l in ((12, -n), (35, n)): p.next(3); p.limb([(x, 113, 4), (x + l, 125, 2.8)], c); p.next(2); p.ell([x - 4 + l, 124, x + 7 + l, 130], 'white'); p.next(1); p.d_line(x + l, x + 4 + l, 127, '#e03c30')         # running shoes, all four
    body(p, 38, 94, 112, 8, 7, 'white'); p.next(1); p.text(39, 104, '1' if v == 0 else '7' if v == 1 else '4', '#e03c30')
    ball(p, 40, 84, 10.5, 10.5, m); p.next(5); p.poly([(29, 86), (29, 76), (38, 71), (49, 75), (51, 80), (38, 79)], ('hairk', 'white', 'brown')[v]); p.next(2); p.limb([(29, 80, 1.8), (40, 78.6, 1.8), (51, 80, 1.8)], h)
    face(p, 43, 85, 10, 3.8, (.4, 0), brow='up'); p.next(1); p.poly([(38, 90), (49, 90), (46, 94), (41, 94)], 'X'); p.limb([(38, 90, .6), (49, 90, .6)], 'K'); p.limb([(39, 92, .5), (43.5, 95, .5), (48, 92, .5)], 'K')
    hand(p, [(45, 98), (55, 98), (57, 89 - 2*f)], 'white', m); hand(p, [(32, 98), (24, 104), (30, 107)], 'white', m); p.next(3); p.ell([27, 104, 36, 112], 'star'); p.next(1); p.ell([29, 105.6, 34.4, 110.6], '#ffffff'); p.limb([(32, 108, .5), (32, 106, .5)], 'K')         # the stopwatch
    p.next(2); p.drop(24, 84 - 3*f, 1.8, 'comet')
    return p.go()


def gargoyles(f, v):
    p = Foe(66, 132, f); m = ('rock', 'beige', 'troll')[v]; b = f; w = 4*f
    for s in (-1, 1): p.next(4); p.poly([(28 + s*6, 106), (28 + s*18, 86 - w), (28 + s*30, 90 - w), (28 + s*25, 100 - w*.5), (28 + s*27, 108), (28 + s*17, 110), (28 + s*10, 118)], m)
    p.next(9); p.ell([12, 100 + b, 44, 129], m); p.next(5); p.ell([18, 107 + b, 38, 127], m)
    for s in (-1, 1): p.next(4); p.ell([28 + s*12 - 7, 120, 28 + s*12 + 7, 130], m); p.next(3); p.limb([(28 + s*8, 84 + b, 3), (28 + s*13, 75 + b, 2), (28 + s*11, 69 + b, .8)], m); p.next(3); p.poly([(28 + s*11, 90 + b), (28 + s*21, 86 + b), (28 + s*11, 97 + b)], m)
    ball(p, 28, 93 + b, 14, 12, m, 9); face(p, 31, 90 + b, 12, 4.4, (.4, .3), lid=.3, mat=m, brow='angry', bw=1.6, white='#fff0a0'); p.next(1); p.limb([(20, 101 + b, 1), (29, 98.5 + b, 1), (38, 101 + b, 1)], 'K'); [(p.next(2), p.limb([(x, 101 + b, 1.4), (x, 96.5 + b, .7)], 'white')) for x in (23, 35)]
    p.puffs([(17, 84 + b, 3), (21, 81.6 + b, 3)], 'grass', 2)
    hand(p, [(40, 108 + b), (47, 112), (50, 108)], m, m, 3, 3.6); p.next(4); p.ell([43, 100, 56, 113], 'star'); p.next(1); p.ell([47.6, 104.6, 51.4, 108.4], 'K'); p.next(2); p.poly([(50, 112), (64, 112 + 2*f), (64, 116 + 2*f), (50, 115)], 'custard'); p.next(1); [p.limb([(x, 113 + f, .4), (x, 114.6 + f, .4)], 'K') for x in (54, 57, 60)]
    return p.go()


def frogs(f, v):
    p = Foe(60, 132, f); m = ('frog', 'mint', 'gob2')[v]; b = 2*f; c = ('velvet', 'curse', 'sea')[v]
    p.next(5); p.poly([(14, 104 + b), (30, 104 + b), (24, 130), (2, 130)], c); p.next(8); p.ell([11, 102 + b, 41, 130], m); p.next(5); p.ell([19, 108 + b, 39, 128], 'custard')
    for x in (11, 41): p.next(5); p.ell([x - 8, 115 + b*.5, x + 8, 129], m); p.next(3); p.limb([(x - 3, 128, 2), (x + 8, 129, 1.6)], m)
    p.next(9); p.ell([8, 90 + b, 46, 112 + b], m); [(p.next(5), p.ell([x - 8, 82 + b, x + 8, 98 + b], m)) for x in (17, 38)]
    p.eye(17, 90 + b, 5.6, (.5, .1), .3, m); p.eye(38, 90 + b, 5.6, (.5, .1), .3, m); p.blush(28, 102 + b, 28, 2.4)
    p.next(3); p.ell([24, 100 + b, 36, 105 + b], 'rose'); p.ell([25, 103 + b, 35, 108 + b], 'rose'); p.next(1); p.d_line(26, 34, round(104 + b), 'K')                    # any moment now
    p.next(3); p.poly([(17, 84 + b), (15, 71 + b), (22, 77 + b), (27, 68 + b), (33, 77 + b), (39, 71 + b), (38, 84 + b)], 'star'); p.next(1); [p.ell([x - 1.4, 79 + b, x + 1.4, 82 + b], q) for x, q in ((21, '#e03c30'), (27.5, '#46a0ea'), (34, '#e03c30'))]
    if v == 0: p.next(2); p.limb([(46, 122, 1), (50, 108, 1)], 'grass'); p.next(3); p.ell([46, 99, 55, 109], 'rose'); p.mark([(48, 103), (51, 105), (53, 102)], -2)
    elif v == 1: p.next(1); x, y = 52, 92 - 4*f; p.ell([x - 5, y - 4, x, y + 1], '#ff5a80'); p.ell([x, y - 4, x + 5, y + 1], '#ff5a80'); p.poly([(x - 5, y - 1), (x + 5, y - 1), (x, y + 6)], '#ff5a80')
    return p.go()


def werewolves(f, v):
    p = Foe(66, 132, f); m = ('wolf', 'fur', 'cloud')[v]; b = f; n = 6*f
    p.next(5); p.limb([(12, 118, 5), (2, 110 - n, 5), (-3, 100 - n*1.5, 2)], m)
    p.next(9); p.ell([8, 102 + b, 42, 130], m); p.next(5); p.ell([20, 106 + b, 40, 128], 'crumb')
    for x in (18, 36): p.next(4); p.ell([x - 6, 122, x + 9, 130], m)
    [(p.next(4), p.poly([(x0, 86 + b), (x1, 66 + b), (x2, 82 + b)], m), p.next(2), p.poly([(x0 + 3, 84 + b), (x1 + 1, 73 + b), (x2 - 3, 82 + b)], 'pinkish')) for x0, x1, x2 in ((15, 17, 28), (32, 44, 46))]
    ball(p, 31, 92 + b, 14, 12, m, 9); [(p.next(3), p.poly([(31 + s*11, 92 + b), (31 + s*19, 98 + b), (31 + s*9, 102 + b)], m)) for s in (-1, 1)]
    p.next(6); p.ell([29, 91 + b, 50, 105 + b], 'crumb'); p.next(3); p.ell([44, 90 + b, 52, 96 + b], 'hairk'); face(p, 33, 88 + b, 12, 5, (.4, -.1), brow='up', bw=1.2, pupil=.62)
    p.next(1); p.limb([(34, 100 + b, .9), (41, 102.6 + b, .9), (48, 99 + b, .9)], 'K'); p.next(3); p.poly([(37, 101 + b), (45, 101 + b), (46, 111 + b + 2*f), (41, 114 + b + 2*f), (37, 110 + b)], 'rose'); p.mark([(41, 102 + b), (42, 111 + b)], -1)
    p.next(2); p.limb([(21, 105 + b, 2), (30, 109 + b, 2), (38, 107 + b, 1.6)], ('cap', 'comet', 'star')[v]); p.next(3); p.ell([27, 108 + b, 33, 114 + b], 'gold')
    hand(p, [(38, 112), (50, 112), (55, 106)], m, m, 3, 3.8); p.next(2); q = ('cap', 'comet', 'star')[v]
    if v == 2: p.next(5); p.ell([50, 92, 63, 105], 'gob2'); p.mark([(52, 95), (57, 99), (61, 96)], 2)                             # a ball
    else: p.limb([(56, 104, 1.2), (62, 112, 1.2), (57, 120, 1.2), (61, 127, 1.2)], q); p.limb([(55 + 4*math.cos(a*.5), 99 + 5*math.sin(a*.5), 1.2) for a in range(14)], q)            # their own lead
    return p.go()


DRAW = {k.__name__: k for k in (auditors, choir, damp, geese, knights, rivals, weeds, golfers, orcs, medusas, cyclopes, makers, trolls, skeletons, gnomes,
        ghosts, vampires, bards, witches, pirates, dwarves, imps, elves, banshees, unicorns, mimics, merfolk, fairies, snails, centaurs, gargoyles, frogs, werewolves)}


if __name__ == '__main__':
    import sys
    from PIL import ImageDraw, Image
    Z, W, H, N = 3, 230, 260, 9; only = sys.argv[2].split(',') if len(sys.argv) > 2 else list(DRAW)
    jobs = [(k, v, v % 2) for k in only for v in range(3)]
    s = Image.new('RGBA', (W*N, H*((len(jobs) + N - 1)//N)), (72, 80, 112, 255)); d = ImageDraw.Draw(s)
    for i, (k, v, f) in enumerate(jobs):
        im = DRAW[k](f, v); im = im.crop(im.getbbox()); im = im.resize((im.width*Z, im.height*Z), 0); x, y = i % N*W, i//N*H
        s.alpha_composite(im, (x + max(0, (W - im.width)//2), max(0, y + H - 6 - im.height))); d.text((x + 3, y + 1), f'{k} {im.width//Z}x{im.height//Z}', fill='white')
    s.save(sys.argv[1])
