"""Big Bads that lead an army, a committee or a carnival; plus the dragons, the turtles and the moth. See bosskit.py."""
import math
from bosskit import Boss, GROUND, RAMPS
from px import M


def torso(p, x, top, bot, w0, w1, mat, r=9):
    p.next(r); p.poly([(x - w0, top + 6), (x - w0 + 6, top), (x + w0 - 6, top), (x + w0, top + 6), (x + w1, bot), (x - w1, bot)], mat)


# ================================================================ the horde
def knitting_circle(f):
    """The Knitting Circle of Doom, in the chair. She has been expecting you."""
    p = Boss(160, 136, f); n = 5*f
    p.next(6); p.poly([(14, 40), (24, 4), (100, 4), (110, 40), (112, 116), (12, 116)], 'velvet'); p.next(1)
    for x, y in ((28, 16), (48, 10), (76, 10), (96, 16), (22, 40), (102, 40)): p.ell([x - 2, y - 2, x + 2, y + 2], 'star')
    p.next(3); p.limb([(4, 118 + 4*f, 2.6), (40, 129, 2.8), (90, 129, 2.8), (128, 118 - 4*f, 2.6)], 'wood')
    torso(p, 62, 58, 118, 34, 46, 'curse', 12)
    p.next(4); p.poly([(20, 92), (106, 92), (116, 122), (10, 122)], 'giggle')          # the blanket, in progress
    for k in range(5): p.mark([(14 + k*2, 97 + k*5), (108 + k*2, 97 + k*5)], (1, -1)[k % 2], 3)
    p.next(6); p.ell([4, 80, 32, 98], 'velvet'); p.ell([94, 80, 122, 98], 'velvet')
    p.puffs([(38, 30, 14), (86, 30, 14), (62, 14, 20), (62, -8, 12)], 'wool', 8)
    p.next(12); p.ell([34, 16, 92, 68], 'tan')
    p.puffs([(42, 24, 9), (54, 18, 9), (68, 17, 9), (82, 23, 9)], 'wool', 6)
    p.eyes(68, 40, 24, 8, (.5, .3), lid=.3, mat='tan', brow='angry', bm='wool', bw=2.6)
    p.next(2)
    for x in (56, 80): p.limb([(x + 11*math.cos(a), 40 + 11*math.sin(a), 1.4) for a in [i*.35 for i in range(19)]], 'gold')
    p.limb([(66, 38, 1.2), (70, 38, 1.2)], 'gold'); p.next(4); p.ell([65, 44, 75, 54], 'tan'); p.smile(70, 57, 18, 4, 1.5); p.blush(69, 54, 40, 4)
    p.pole(84, 100, 134 + n, 52 - n, 'steel', 2.2); p.pole(120, 98, 102 - n*.5, 46 - n, 'steel', 2.2); p.next(3); p.ell([129 + n, 46 - n, 139 + n, 56 - n], 'cap'); p.ell([97 - n*.5, 41 - n, 107 - n*.5, 51 - n], 'cap')
    p.arm([(34, 74), (52, 92), (88, 92 - n*.4)], 'curse', 'tan', 6, 5); p.arm([(92, 74), (118, 88), (112, 92 - n*.4)], 'curse', 'tan', 6, 5)
    p.next(3); p.limb([(100, 100, 1.4), (118, 116, 1.4), (132, 108, 1.4)], 'giggle')
    p.next(12); p.ell([120, 90, 162, 130], 'giggle')
    for k in range(5): p.mark([(124 + k*6, 96 - k), (132 + k*6, 110), (128 + k*6, 126)], -1); 
    for k in range(3): p.mark([(122, 104 + k*8), (140, 98 + k*9), (158, 104 + k*8)], 1)
    return p.go()


def grand_army(f):
    """The field marshal of the Grand Army of Mild Inconvenience. Stand exactly here, please. No, there."""
    p = Boss(160, 140, f); b = 2*f
    p.pole(130, 130, 136, -14, 'wood', 2); p.next(3); p.poly([(136, -14), (170, -8 + 4*f), (162, 6), (172, 18 - 4*f), (135, 20)], 'star'); p.text(151, 5, 'WAIT', 'K', 'big')
    for x, l in ((56, 3*f), (92, 3 - 3*f)): p.next(6); p.limb([(x, 92, 9), (x, 118 - l, 8)], 'steel'); p.next(4); p.ell([x - 10, 116 - l, x + 18, 130 - l], 'steel'); p.next(3); p.ell([x - 7, 98 - l, x + 9, 110 - l], 'gold')
    torso(p, 74, 52 + b, 104, 38, 30, 'steel', 14)
    p.next(3); p.poly([(44, 60 + b), (104, 94), (98, 102), (38, 70 + b)], 'cap'); p.next(3)
    for x, y, m in ((86, 64, 'gold'), (96, 66, 'steel'), (91, 78, 'soup')): p.next(3); p.ell([x - 5, y - 5 + b, x + 5, y + 5 + b], m)
    p.next(7); p.ell([24, 48 + b, 54, 76 + b], 'gold'); p.ell([96, 48 + b, 126, 76 + b], 'gold')
    p.next(12); p.ell([46, 8 + b, 108, 60 + b], 'steel'); p.next(3); p.rect([56, 24 + b, 110, 44 + b], '#141022')
    p.eyes(84, 34 + b, 22, 8, (.5, .1), lid=.35, mat='steel', brow='flat', bm='wool', bw=2.4)
    p.tache(88, 50 + b, 44, 11, 'wool')
    p.next(5); p.ell([44, 0 + b, 110, 14 + b], 'cone'); p.next(6); p.poly([(54, 6 + b), (100, 6 + b), (82, -42 + b), (72, -42 + b)], 'cone'); p.next(1); p.poly([(60, -10 + b), (94, -10 + b), (88, -24 + b), (66, -24 + b)], 'X')     # a cone, worn with pride
    p.arm([(116, 66 + b), (134, 78), (134, 92)], 'steel', 'white', 6, 6, fingers=0)
    p.arm([(34, 66 + b), (16, 80), (4, 70 - 4*f)], 'steel', 'white', 6, 6, fingers=1, aim=-2.4)
    p.next(3); p.rect([-8, 98, 24, 112], 'cap'); p.next(1); p.rect([-5, 101, 21, 109], 'X'); p.next(2); p.limb([(-4, 112, 2), (-10, 130, 2)], 'wood'); p.limb([(20, 112, 2), (26, 130, 2)], 'wood'); p.text(8, 105, 'NO', '#c02030')      # a small barrier
    return p.go()


def auditor_general(f):
    """The Auditor General, who has found a discrepancy, and it is you."""
    p = Boss(160, 146, f); s = 14*f
    p.next(5)
    for i in range(6): p.next(3); p.rect([-4 + (i % 2)*3, 122 - i*9, 34 + (i % 3)*2, 130 - i*9], ('paper', 'white', 'crumb')[i % 3]); p.mark([(0, 126 - i*9), (30, 126 - i*9)], -1)
    for x in (66, 94): p.leg(x, 104, 0, 'night', 'hairk', 7, 16)
    torso(p, 80, 44, 116, 34, 32, 'storm', 13)
    for x in range(54, 110, 8): p.mark([(x, 48), (x, 114)], 1)
    p.next(3); p.poly([(70, 44), (98, 44), (86, 82)], 'white'); p.next(3); p.poly([(82, 48), (90, 48), (92, 74), (86, 82), (80, 74)], 'cap')
    for i, m in enumerate(('star', 'comet', 'grass', 'giggle')): p.next(2); p.rect([102 + (i % 2)*7 - 4, 56 + (i//2)*7, 107 + (i % 2)*7 - 4, 61 + (i//2)*7], m)
    p.next(12); p.poly([(56, -8), (108, -8), (112, 34), (98, 50), (68, 50), (54, 34)], 'beige')
    p.next(5); p.ell([48, -22, 114, 4], 'steel'); p.poly([(52, -10), (62, 8), (54, 20)], 'steel')
    p.next(4); p.rect([48, -12, 122, -4], '#2a7438'); p.next(3); p.ell([98, -14, 130, 0], '#46a04a')                 # a green eyeshade
    p.next(2)
    for x in (72, 98): p.rect([x - 12, 6, x + 12, 24], 'hairk')
    p.rect([82, 11, 88, 14], 'hairk')
    for x in (72, 98): p.next(1); p.rect([x - 9, 9, x + 9, 21], '#ffffff'); p.rect([x - 1 + 3, 13, x + 6, 19], 'K')
    p.next(1); p.limb([(60, 3, 2), (82, 5, 2)], 'K'); p.limb([(90, 5, 2), (110, 3, 2)], 'K')
    p.next(4); p.poly([(86, 20), (96, 32), (84, 34)], 'beige'); p.smile(88, 41, 24, -3, 1.6)
    p.arm([(112, 56), (134, 62), (140, 78 + s)], 'storm', 'beige', 7, 6, fingers=0)
    p.next(4); p.rect([134, 82 + s, 146, 94 + s], 'wood'); p.ell([134, 74 + s, 146, 86 + s], 'wood'); p.next(3); p.rect([124, 94 + s, 156, 104 + s], 'cap')
    p.next(4); p.rect([116, 120, 164, 131], 'paper'); 
    if f: p.next(1); p.limb([(122, 116, 1), (116, 110, 1)], '#ffe670'); p.limb([(158, 116, 1), (166, 110, 1)], '#ffe670')
    p.arm([(48, 56), (30, 70), (44, 88)], 'storm', 'beige', 7, 6)
    p.next(4); p.poly([(34, 76), (70, 84), (66, 114), (30, 106)], 'velvet'); p.next(1); p.poly([(37, 79), (67, 86), (64, 110), (34, 103)], '#f2e6c0')
    for i in range(4): p.next(1); p.limb([(40, 85 + i*5, .8), (60, 89 + i*5, .8)], '#5a5470')
    p.next(1); p.limb([(38, 98, 1.2), (60, 103, 1.2)], '#c02030')
    return p.go()


def lost_parade(f):
    """The drum major, forty minutes past the last turning, refusing to ask."""
    p = Boss(160, 142, f); b = 3*f
    p.next(8); p.limb([(34, 86, 7), (14, 78, 7), (10, 44, 6), (26, 16, 8)], 'gold'); p.next(8); p.ell([4, -18 - b, 62, 18 - b], 'gold'); p.next(4); p.ell([11, -14 - b, 55, 10 - b], '#5a3a10')     # the tuba
    p.note(18, -20 - b*2, '#ffc4e2', 1.2); p.note(52, -26 + b, '#a4e4fa', 1.2)
    for x, l in ((58, 9*f), (92, 9 - 9*f)): p.leg(x, 100, l, 'white', 'hairk', 7, 15)
    torso(p, 74, 50, 108, 30, 28, 'cap', 12)
    p.next(14); p.ell([44, 62, 106, 122], 'sea'); p.next(5); p.ell([50, 66, 108, 120], 'paper'); p.star(79, 93, 17, 'cap'); p.next(4)
    p.next(6); p.ell([34, 46, 54, 62], 'gold'); p.ell([94, 46, 114, 62], 'gold')
    for x in (38, 44, 50, 98, 104, 110): p.next(2); p.limb([(x, 58, 1.6), (x, 66 + b*.5, 1.6)], 'gold')
    p.next(12); p.ell([48, 14, 102, 60], 'tan')
    p.eyes(82, 34, 22, 8, (-.6 if f else .6, 0), brow='up', bw=2); p.tache(84, 46, 26, 6, 'fur'); p.next(1); p.ell([80, 51, 90, 57], '#5a0c1c'); p.drop(56, 30 + b, 3, 'comet')
    p.next(7); p.poly([(50, 24), (46, -26), (106, -26), (102, 24)], 'cap'); p.next(3); p.rect([48, 14, 106, 22], 'gold'); p.next(3); p.ell([52, 18, 112, 29], 'hairk'); p.next(3); p.star(77, -4, 12, 'gold')
    p.puffs([(76, -34 - b, 9), (80, -46 - b, 8), (74, -56 - b, 6)], 'white', 5)
    p.arm([(108, 58), (126, 66), (132, 52)], 'cap', 'white', 6, 6)
    p.pole(124, 82, 146, -4 - b, 'steel', 2.2); p.next(6); p.ell([137, -20 - b, 157, 0 - b], 'gold')
    p.arm([(40, 60), (28, 78), (30, 96)], 'cap', 'white', 6, 6)
    p.next(4); p.poly([(8, 90), (22, 95), (36, 88), (50, 95), (48, 124), (34, 117), (20, 124), (6, 118)], 'paper'); p.mark([(22, 95), (20, 124)], -2); p.mark([(36, 88), (34, 117)], -2); p.next(1); p.limb([(12, 104, 1), (24, 110, 1), (40, 102, 1)], '#c02030'); p.text(28, 114, '?', '#c02030')
    return p.go()


def great_honking(f):
    """The Great Goose. A thousand geese follow it. It is following you."""
    p = Boss(160, 142, f); o = 6*f
    for x in (56, 84): p.next(4); p.limb([(x, 104, 3.6), (x + 2, 124, 3.4)], 'cone'); p.next(3); p.poly([(x - 6, 124), (x + 6, 121), (x + 24, 127), (x + 14, 131), (x - 8, 131)], 'cone')
    p.next(8); p.poly([(26, 78), (-8, 56 - o), (-2, 72 - o), (-10, 78 - o), (4, 88 - o), (26, 98)], 'white')
    p.next(18); p.ell([10, 58, 110, 118], 'white')
    p.next(8); p.limb([(94, 84, 18), (104, 54, 12), (100, 30, 11), (104, 14, 13)], 'white')
    p.next(12); p.ell([86, -8, 130, 30], 'white')
    p.next(5); p.poly([(120, 2 - o*.5), (156, 2 - o), (160, 8 - o), (122, 15)], 'cone'); p.next(5); p.poly([(120, 16), (154, 18 + o), (150, 25 + o), (120, 24)], 'cone'); p.next(1); p.poly([(122, 13), (156, 8 - o + 1), (152, 18 + o), (122, 18)], '#5a0c1c')
    p.next(2); p.limb([(124, 16, 2), (140, 15 + o*.6, 2.2)], 'giggle')
    for i in range(4): p.next(1); p.poly([(132 + i*5, 11 - o*.7), (136 + i*5, 10.6 - o*.8), (134 + i*5, 14 - o*.7)], 'X')
    p.eye(108, 6, 8, (.6, .1)); p.next(1); p.limb([(98, -7, 2.4), (118, 0, 2.4)], 'K')
    p.next(5); p.poly([(88, -4), (84, -28), (96, -16), (104, -32), (112, -16), (124, -26), (120, -2)], 'gold'); 
    for x in (94, 104, 114): p.next(1); p.ell([x - 2.4, -10, x + 2.4, -5], '#e02848')
    p.next(8); p.poly([(28, 74), (70, 68), (96, 80), (88, 98), (60, 112), (44, 106), (50, 100), (30, 100), (38, 92), (18, 90), (28, 84)], 'cloud'); p.mark([(40, 92), (78, 84)], -1, 2); p.mark([(52, 101), (84, 92)], -1, 2)
    p.next(4); p.poly([(84, 68), (112, 60), (118, 70), (90, 80)], 'velvet'); p.next(4); p.ell([104, 66, 120, 82], 'gold'); p.star(112, 74, 5, 'cap')
    if f:
        for r in (0, 1): p.next(2); p.limb([(158 + r*8, 4 - r*4 + t*3, 1.4) for t in range(5 + r*3)], '#ffe670')
        p.text(134, -20, 'HONK', '#ffe670', 'mid')
    else: p.text(142, -6, 'honk', '#ffffff', 'big')
    return p.go()


# ================================================================ the plainfolk
def ordinary_society(f):
    """The Chair of the Society for Ordinary Things. It is a chair. That is the whole joke, and they do not see it."""
    p = Boss(150, 138, f); b = 2*f
    for x, l in ((40, 0), (104, 0), (54, 4*f), (90, 4 - 4*f)): p.next(4); p.limb([(x, 92, 4), (x - (4 if x < 72 else -4), GROUND - 3 - l, 3.4)], 'wood')
    p.next(8); p.rect([28, 2 + b, 116, 86], 'beige'); p.ell([28, -10 + b, 116, 26 + b], 'beige')
    p.next(3)
    for x, y in ((40, 12), (104, 12), (40, 66), (104, 66), (72, 2)): p.next(2); p.ell([x - 2.6, y - 2.6 + b, x + 2.6, y + 2.6 + b], 'tweed')
    p.next(9); p.poly([(20, 80), (124, 80), (132, 98), (12, 98)], 'beige'); p.mark([(16, 94), (128, 94)], -1, 2)
    p.eyes(76, 28 + b, 32, 9, (.1, .1), lid=.45, mat='beige', brow='flat', bm='tweed', bw=2.4)
    p.next(1); p.limb([(60, 54 + b, 1.8), (92, 54 + b, 1.8)], 'K')                      # a perfectly level mouth
    p.next(3); p.poly([(62, 62 + b), (76, 68 + b), (62, 74 + b)], 'tweed'); p.poly([(90, 62 + b), (76, 68 + b), (90, 74 + b)], 'tweed'); p.ell([72, 64 + b, 80, 72 + b], 'tweed')
    p.arm([(120, 66), (136, 70), (140, 56 - 4*f)], 'tweed', 'beige', 5, 5, fingers=1, aim=-1.5)
    p.arm([(26, 66), (8, 72), (4, 88)], 'tweed', 'beige', 5, 5)
    p.next(4); p.rect([-14, 92, 22, 118], 'cloud'); p.text(4, 101, 'TIDY', 'K'); p.text(4, 110, 'UP', 'K'); p.pole(4, 118, 4, 130, 'wood')
    p.next(4); p.ell([54, -22 + b, 92, -4 + b], 'tweed'); p.next(3); p.ell([46, -12 + b, 104, -3 + b], 'tweed')
    p.next(2); p.cup(134, 122, 1, 'beige', 'beige')
    return p.go()


def sensible_march(f):
    """A sensible shoe, size four hundred, on the march."""
    p = Boss(164, 136, f); l = 6*f
    p.next(5); p.poly([(8, 118 - l), (12, 100 - l), (150, 100), (156, 118), (150, 126), (8, 126 - l)], 'hairk'); p.next(2); p.rect([8, 120 - l, 44, 131 - l], 'hairk')
    p.next(16); p.poly([(12, 104 - l), (10, 44), (24, 32), (66, 34), (80, 62), (112, 70), (144, 80), (156, 104)], 'fur')
    p.next(7); p.poly([(112, 70), (144, 80), (157, 104), (116, 106), (104, 88)], 'fur'); 
    for i in range(7): p.next(1); p.ell([110 + i*4, 84 + i*2.6 - 1, 112.4 + i*4, 86.4 + i*2.6 - 1], '#e4b47c')
    p.next(5); p.ell([8, 24, 70, 46], 'fur'); p.next(3); p.ell([16, 28, 62, 42], '#24140c')
    p.next(6); p.limb([(38, 40, 16), (40, 16, 15), (40, -4, 14)], 'tweed'); p.next(2)
    for y in (-2, 12): p.rect([25, y, 55, y + 4], 'beige')
    p.next(4); p.poly([(58, 36), (82, 62), (98, 68), (90, 80), (66, 70)], 'fur')
    for i in range(3): p.next(3); p.limb([(62 + i*11, 46 + i*9, 2), (76 + i*10, 38 + i*10, 2)], 'crumb'); 
    p.next(3); p.ell([68, 26, 82, 40], 'crumb'); p.ell([82, 32, 96, 44], 'crumb'); p.next(2); p.ell([72, 30, 78, 36], '#3a1e0e'); p.ell([86, 35, 92, 40], '#3a1e0e')
    p.eyes(116, 80, 26, 9, (.6, .1), brow='angry', bw=2.6); p.smile(124, 98, 30, -3, 2)
    p.arm([(24, 62), (6, 66), (0, 50 - l)], 'tweed', 'white', 5, 6)
    p.pole(2, 76 - l, -2, 10 - l, 'wood', 2); p.next(4); p.rect([-26, -26 - l, 26, 12 - l], 'white'); p.text(0, -15 - l, 'PLEASE', 'K'); p.text(0, -5 - l, 'BEHAVE', 'K'); p.next(1); p.rect([-20, 3 - l, 20, 5 - l], '#c02030')
    for x, r in ((150, 6), (138, 4), (4, 4)): p.puffs([(x, 129, r), (x + 6, 127 - 3*f, r*.7)], 'beige', 3)
    return p.go()


def sparkle_committee(f):
    """The committee's vacuum cleaner. The bag is fuller than the committee has been told."""
    p = Boss(164, 138, f); b = 3*f
    p.next(5); p.limb([(56, 96, 5), (34, 52, 4), (22, 8, 4), (30, -12, 4), (44, -14, 4)], 'steel')
    p.next(18); p.ell([18 - b, 8 - b, 90 + b, 92], 'curse'); p.next(4); p.rect([44, 84, 72, 96], 'steel')           # the bag
    for i, (x, y) in enumerate(((34, 34), (52, 22), (72, 34), (40, 60), (66, 66), (54, 46), (80, 54), (28, 50))): p.spark(x, y, 5 if (i + f) % 2 else 3, ('#ffe670', '#ffffff', '#ffc4e2', '#a4e4fa')[i % 4])
    p.next(2); p.limb([(24 - b, 20, 1.6), (34, 26, 1.6), (30, 32, 1.6)], '#1e0c34')
    for i, (x, y, m) in enumerate(((8, 16, '#ffe670'), (0, 30, '#ffc4e2'), (12, 0, '#a4e4fa'), (-6, 8, '#8aff9a'))): p.spark(x - b, y - b, 6 if (i + f) % 2 else 4, m)     # a leak
    p.next(14); p.ell([30, 80, 104, 126], 'beige'); p.poly([(66, 92), (150, 104), (160, 128), (64, 128)], 'beige')
    for x in (44, 86): p.next(5); p.ell([x - 10, 112, x + 10, 131], 'hairk'); p.next(2); p.ell([x - 4, 118, x + 4, 126], 'steel')
    p.next(3); p.rect([96, 122, 162, 131], 'tweed')
    for i in range(8): p.next(1); p.poly([(100 + i*8, 124), (105 + i*8, 124), (102.5 + i*8, 130)], 'X')
    p.eyes(98, 90, 26, 10, (.6, .2), lid=.35, mat='beige', brow='angry', bm='tweed', bw=2.8)
    p.next(3); p.smile(110, 108, 26, -3, 2)
    for i, (x, y) in enumerate(((150, 92), (158, 104), (142, 80))): p.spark(x + 4*(1 - f), y, 5 if (i + f) % 2 else 3, '#ffe670')
    p.next(4); p.rect([54, 98, 78, 114], 'white'); p.text(66, 104, 'NO', '#c02030'); p.spark(66, 110, 3, '#c0a030')
    return p.go()


# ================================================================ the recruiters
def academy_open_day(f):
    """The Academy's mascot: a very proper crow, with a tote bag for everyone."""
    p = Boss(156, 146, f); b = 3*f
    p.next(6); p.poly([(34, 96), (2, 122), (12, 126), (6, 134), (44, 118)], 'navy')
    for x in (62, 88): p.next(3); p.limb([(x, 112, 3), (x + 1, 128, 2.6)], 'cone'); [p.limb([(x + 1, 128, 2.2), (x + 1 + d, 131, 1.8)], 'cone') for d in (-8, 5, 12)]
    p.next(16); p.ell([28, 44, 108, 122], 'navy'); p.next(6); p.poly([(56, 58), (96, 58), (92, 114), (60, 114)], 'curse')        # the gown, open
    p.next(5); p.poly([(68, 58), (90, 58), (84, 112), (72, 112)], 'white'); p.next(3); p.poly([(76, 60), (83, 60), (85, 90), (79, 98), (74, 90)], 'gold'); [p.mark([(74, y), (85, y - 4)], -2, 2) for y in (70, 80, 90)]
    p.next(14); p.ell([44, 4, 106, 60], 'navy')
    p.next(5); p.poly([(94, 22), (138, 34 - b), (140, 39 - b), (96, 42)], 'gold'); p.next(5); p.poly([(94, 42), (130, 42 + b), (126, 48 + b), (94, 48)], 'gold')
    p.eyes(82, 28, 26, 10, (.6, .1), lid=.25, mat='navy', brow='up', bm='#8aa0e0', bw=2)
    p.next(2); p.limb([(69 + 12*math.cos(a), 28 + 12*math.sin(a), 1.3) for a in [i*.35 for i in range(19)]], 'gold'); p.limb([(95 + 12*math.cos(a), 28 + 12*math.sin(a), 1.3) for a in [i*.35 for i in range(19)]], 'gold')
    p.next(5); p.rect([54, -2, 98, 10], 'hairk'); p.next(3); p.poly([(76, -22), (122, -8), (76, 6), (30, -8)], 'hairk'); p.next(2); p.limb([(76, -9, 1.4), (112, -4, 1.4), (116, 14 + b, 1.4)], 'star'); p.poly([(112, 12 + b), (120, 12 + b), (122, 26 + b), (110, 26 + b)], 'star')
    p.next(6); p.poly([(98, 62), (122, 70), (142, 62 - b*2), (136, 76 - b), (146, 78 - b), (132, 88 - b), (100, 92)], 'navy')     # a wing, presenting
    p.next(3); p.limb([(128, 80 - b, 1.4), (124, 92, 1.4)], 'white'); p.limb([(140, 78 - b, 1.4), (146, 92, 1.4)], 'white'); p.next(5); p.rect([116, 92, 156, 128], 'paper'); p.star(136, 104, 8, 'curse'); p.text(136, 120, 'JOIN', '#3a1060', 'small')
    p.next(6); p.poly([(40, 62), (14, 78), (10, 104 + b), (22, 100), (24, 110), (46, 96)], 'navy')
    p.next(3); p.limb([(58, 58, 1.4), (66, 84, 1.4), (76, 60, 1.4)], 'cap'); p.next(3); p.rect([58, 82, 76, 98], 'white'); p.text(67, 90, 'HI', '#c02030')
    return p.go()


def careers_fair(f):
    """The Travelling Careers Fair. It travels on foot. The leaflets are glossy."""
    p = Boss(160, 142, f); b = 2*f
    for x, l in ((34, 5*f), (120, 5 - 5*f)): p.leg(x, 104, l, 'cap', 'hairk', 5, 15)
    for x in (18, 134): p.next(4); p.rect([x - 4, 10, x + 4, 112], 'wood')
    p.next(8); p.rect([16, 36, 136, 82], 'night')
    p.eyes(78, 52, 40, 13, (.5, .2), brow='up', bm='star', bw=2.4); p.mouth(80, 68, 44, 12, kind='grin')
    p.next(6); p.rect([8, 80, 144, 114], 'wood'); p.next(4); p.rect([4, 76, 148, 86], 'wood'); p.next(4); p.rect([26, 90, 126, 110], 'star'); p.text(76, 100, 'JOBS JOBS', '#a8242a', 'big')
    for i in range(7):
        m = 'cap' if i % 2 == 0 else 'white'; x = 4 + i*21; p.next(4); p.poly([(20 + i*16.4, -8 + b), (36.4 + i*16.4, -8 + b), (x + 21, 26 + b), (x, 26 + b)], m); p.next(4); p.ell([x, 18 + b, x + 21, 36 + b], m)
    p.next(4); p.rect([20, -13 + b, 135, -6 + b], 'gold')
    for s, x0 in ((-1, 10), (1, 144)):
        p.arm([(x0, 70), (x0 + s*14, 66), (x0 + s*18, 48 - 6*(f if s > 0 else 1 - f))], 'cap', 'white', 5, 6)
        y = 34 - 6*(f if s > 0 else 1 - f)
        for k in range(3): p.next(2); a = -1.57 + (k - 1)*.45; cx, cy = x0 + s*18 + 12*math.cos(a), y + 6 + 12*math.sin(a); p.poly([(cx + 6*math.sin(a) - 8*math.cos(a), cy - 6*math.cos(a) - 8*math.sin(a)), (cx - 6*math.sin(a) - 8*math.cos(a), cy + 6*math.cos(a) - 8*math.sin(a)), (cx - 6*math.sin(a) + 8*math.cos(a), cy + 6*math.cos(a) + 8*math.sin(a)), (cx + 6*math.sin(a) + 8*math.cos(a), cy - 6*math.cos(a) + 8*math.sin(a))], ('comet', 'giggle', 'star')[k])
    for x, m in ((30, 'giggle'), (46, 'comet')): p.next(4); p.poly([(x - 5, 76), (x + 5, 76), (x + 4, 66), (x - 4, 66)], 'steel'); p.pole(x - 1, 66, x - 3, 56, m, 1.2); p.pole(x + 2, 66, x + 4, 57, 'star', 1.2)
    p.next(8); p.ell([60, -48 - b*2, 98, -16 - b*2], 'comet'); p.text(79, -32 - b*2, 'YOU!', 'X', 'big'); p.next(1); p.limb([(79, -15 - b*2, .9), (77, -8, .9)], '#ffffff')
    return p.go()


def nice_shoes(f):
    """The Recruiter. Do not look at the shoes. You looked at the shoes."""
    p = Boss(156, 146, f); b = 2*f
    for i, x in enumerate((50, 90)):
        l = (3*f, 3 - 3*f)[i]
        p.next(6); p.limb([(64 + i*14, 78, 7), (x + 2, 108 - l, 6)], 'storm')
        p.next(4); p.rect([x - 6, 100 - l, x + 10, 108 - l], 'giggle')
        p.next(12); p.poly([(x - 14, 130 - l), (x - 14, 104 - l), (x + 12, 104 - l), (x + 26, 114 - l), (x + 44, 116 - l), (x + 52, 126 - l), (x + 50, 130 - l)], 'cap'); p.next(3); p.rect([x - 14, 127 - l, x + 51, 131 - l], 'gold')
        p.next(1); p.limb([(x + 14, 112 - l, 1.6), (x + 30, 119 - l, 1.6)], '#ffb098'); p.limb([(x - 8, 110 - l, 1.6), (x - 9, 120 - l, 1.6)], '#ffb098')
        p.spark(x + 40, 112 - l, 9 if f != i else 5); p.spark(x - 2, 106 - l, 5 if f == i else 3)
    torso(p, 72, 34 + b, 86, 26, 18, 'storm', 10); p.next(3); p.poly([(62, 34 + b), (84, 34 + b), (74, 64)], 'white'); p.next(3); p.poly([(71, 38 + b), (78, 38 + b), (79, 56), (74, 62), (70, 56)], 'giggle'); p.next(2); p.poly([(86, 48 + b), (94, 46 + b), (92, 54 + b)], 'cap')
    p.next(12); p.ell([48, -14 + b, 102, 38 + b], 'tan')
    p.next(5); p.poly([(48, 10 + b), (46, -10 + b), (60, -24 + b), (90, -24 + b), (108, -14 + b), (90, -8 + b), (66, -4 + b), (56, 10 + b)], 'hairk'); p.mark([(60, -18 + b), (92, -18 + b)], 2, 2)
    p.eyes(82, 8 + b, 22, 8, (.5, .1), lid=.3, mat='tan', brow='up', bw=2); p.mouth(84, 20 + b, 28, 9); p.spark(94, 22 + b, 5 if f else 3)
    p.arm([(96, 46 + b), (118, 50), (128, 36 - 3*f)], 'storm', 'tan', 6, 5); p.next(3); p.poly([(122, 12 - 3*f), (150, 16 - 3*f), (148, 32 - 3*f), (120, 28 - 3*f)], 'white'); p.text(135, 22 - 3*f, 'HELLO', '#a82272')
    p.arm([(48, 46 + b), (26, 58), (18, 76)], 'storm', 'tan', 6, 5); p.next(5); p.rect([-4, 86, 36, 112], 'fur'); p.next(3); p.rect([8, 80, 24, 86], 'brown'); p.next(2); p.rect([12, 95, 20, 101], 'gold')
    return p.go()


# ================================================================ the rustlers
def butterfly_nets(f):
    """The great minion hunter. Has never caught one. Has caught a cold."""
    p = Boss(164, 144, f); b = 3*f
    p.pole(112, 96, 134, 6 - b, 'wood', 2.4)
    p.next(3); p.limb([(134 + 26*math.cos(a), -16 - b + 11*math.sin(a), 2) for a in [i*.3 for i in range(22)]], 'steel')
    p.next(5); p.poly([(109, -14 - b), (159, -14 - b), (166, 14 + b), (158, 40 + b), (146, 26 + b)], 'foam'); 
    for k in range(5): p.mark([(114 + k*10, -14 - b), (154 + k, 36 + b)], -2)
    for k in range(4): p.mark([(116 + k*9, -6 + k*10 - b), (162, -4 + k*10)], -2)
    for x, l in ((50, 4*f), (86, 4 - 4*f)): p.leg(x, 98, l, 'tan', 'fur', 6, 17); p.next(4); p.rect([x - 7, 108 - l, x + 7, 124 - l], 'fur')
    p.next(5); p.poly([(38, 84), (100, 84), (102, 106), (74, 104), (70, 96), (64, 104), (34, 106)], 'beige')
    torso(p, 69, 48, 90, 32, 33, 'beige', 12)
    for x in (52, 86): p.next(3); p.rect([x - 8, 62, x + 8, 76], 'beige'); p.next(1); p.rect([x - 8, 65, x + 8, 66], '#90795c')
    p.next(3); p.rect([36, 84, 102, 90], 'fur'); p.next(2); p.rect([64, 82, 74, 92], 'gold')
    p.next(12); p.ell([42, 8, 100, 58], 'tan'); p.eyes(78, 28, 26, 10, (-.5, .8) if not f else (.6, -.6), brow='up', bw=2.2); p.next(5); p.ell([76, 34, 90, 46], 'cap')      # that cold
    p.tache(82, 47, 40, 9, 'cone'); 
    p.next(9); p.poly([(42, 14), (48, -8), (64, -18), (84, -18), (98, -8), (104, 14)], 'beige'); p.next(3); p.rect([42, 6, 105, 12], 'fur'); p.next(4); p.ell([30, 9, 120, 21], 'beige'); p.next(3); p.ell([69, -24, 79, -14], 'beige')
    p.arm([(98, 58), (116, 68), (116, 82)], 'beige', 'tan', 6, 6); p.arm([(40, 58), (22, 70), (16, 84)], 'beige', 'tan', 6, 6)
    p.next(5); p.ell([4, 88, 32, 122], 'ice'); p.next(3); p.rect([8, 84, 28, 92], 'fur'); p.text(18, 107, 'NONE', 'K')      # an empty jar
    y = -22 + 3*b; p.next(6); p.ell([60, y - 10, 82, y + 10], 'soot')                    # one minion, on the hat, enjoying the view
    for a in range(10): p.limb([(71 + 9*math.cos(a*.63), y + 8*math.sin(a*.63), 1.4), (71 + 14*math.cos(a*.63), y + 13*math.sin(a*.63), .8)], 'soot')
    p.eyes(72, y - 1, 9, 3.6, (.3, .4))
    return p.go()


def dust_guild(f):
    """The Guild's prize bird: an ostrich made entirely of feather dusters."""
    p = Boss(156, 146, f); s = 7*f
    C = ('giggle', 'comet', 'star', 'curse', 'grass')
    for i, a in enumerate((-2.9, -2.55, -2.2, -1.85, -1.5)):
        a += .07*f; x, y = 48 + 20*math.cos(a), 74 + 14*math.sin(a); p.pole(x, y, x + 24*math.cos(a), y + 24*math.sin(a), 'wood', 1.8)
        p.puffs([(x + (30 + k*9)*math.cos(a), y + (30 + k*9)*math.sin(a), 8 - k) for k in range(3)], C[i], 5)
    for x, l, k in ((54, s, 0), (76, 7 - s, 1)): p.next(4); p.limb([(x, 100, 4), (x + 8, 116 - l*.6, 3.6), (x + 2, 126 - l, 3)], 'wood'); p.next(3); p.ell([x - 6, 122 - l, x + 20, 131 - l], 'cone')
    p.puffs([(42, 78, 18), (60, 68, 20), (78, 74, 18), (84, 86, 15), (66, 92, 18), (46, 92, 15)], 'pinkish', 9)
    for x, y in ((44, 72), (60, 62), (76, 72), (56, 86), (72, 90)): p.mark([(x - 6, y), (x, y + 4), (x + 6, y)], -1)
    p.next(5); p.limb([(88, 76, 7), (100, 52, 5), (96, 28, 5), (104, 10, 6)], 'pinkish')
    p.puffs([(92, 66, 6), (99, 69, 7), (106, 66, 6)], 'white', 4)
    p.next(11); p.ell([86, -12, 128, 24], 'pinkish'); p.next(4); p.poly([(120, 2), (150, 8), (148, 13), (120, 16)], 'cone'); p.mark([(122, 10), (148, 10)], -3)
    p.eyes(112, -4, 18, 9, (.6, .2), brow='angry', bw=2.2)
    for i in range(4): p.next(3); p.limb([(96 + i*5, -10, 2), (90 + i*7, -28 + 3*(f if i % 2 else 1 - f), 3)], C[i])
    p.next(5); p.poly([(30, 62), (56, 50), (78, 56), (72, 74), (34, 78)], 'steel'); p.next(3); p.limb([(72, 68, 1.4), (100, 26, 1.4)], 'brown')      # a saddle, and the guild's flag
    p.pole(54, 52, 54, 0, 'wood', 1.8); p.next(3); p.poly([(54, -2), (16, 4 + 3*f), (22, 12), (14, 22 - 3*f), (54, 20)], 'velvet'); p.text(36, 10, 'DUST', 'X')
    p.puffs([(126, 126, 7), (138, 127, 9), (149, 126, 6), (136, 118 - 3*f, 5)], 'beige', 4)
    return p.go()


def baron_helpers(f):
    """The Baron, who wanted a hundred helpers. He has a sack. The sack is winning."""
    p = Boss(160, 144, f); b = 3*f
    p.next(14); p.ell([-22, 46 - b, 52, 122], 'beige'); p.poly([(10, 52 - b), (44, 74), (54, 50), (38, 44)], 'beige'); p.next(5); p.poly([(40, 50), (52, 56), (66, 38), (54, 32), (44, 34)], 'beige'); p.next(3); p.limb([(38, 47, 3), (54, 59, 3)], 'cap'); p.next(2); p.rect([-14, 92, 4, 108], 'tweed'); p.mark([(-12, 94), (2, 94)], 1)
    for x, y in ((2, 66), (24, 84), (-8, 82), (28, 64), (14, 104)): p.next(1); p.ell([x - 6, y - 5 - b*.5, x + 6, y + 5 - b*.5], 'K'); p.ell([x - 4, y - 2 - b*.5, x - .5, y + 2 - b*.5], 'X'); p.ell([x + .8, y - 2 - b*.5, x + 4.3, y + 2 - b*.5], 'X')     # eyes in the holes
    for x, l in ((66, 3*f), (102, 3 - 3*f)): p.leg(x, 106, l, 'white', 'hairk', 6, 14)
    p.next(18); p.ell([42, 44, 128, 122], 'velvet'); p.next(8); p.ell([68, 54, 122, 118], 'custard')
    for y in (70, 84, 98): p.next(2); p.ell([92, y - 2.6, 98, y + 2.6], 'gold')
    p.next(4); p.puffs([(76, 54, 6), (86, 58, 7), (97, 58, 7), (107, 54, 6)], 'white', 4)
    p.next(12); p.ell([58, 4, 118, 60], 'tan'); p.next(5); p.ell([88, 28, 102, 42], 'cap')
    p.eyes(94, 24, 24, 9, (.6, .1), lid=.2, mat='tan', brow='angry', bw=2.4); p.next(2); p.limb([(106 + 11*math.cos(a), 24 + 11*math.sin(a), 1.4) for a in [i*.35 for i in range(19)]], 'gold'); p.limb([(114, 32, .8), (120, 50, .8), (112, 66, .8)], 'gold')
    p.next(4); 
    for s in (-1, 1): p.next(4); p.limb([(95 + s*2, 45, 5), (95 + s*16, 48, 5), (95 + s*28, 40, 3), (95 + s*31, 32, 2), (95 + s*26, 29, 1.4)], 'hairk')
    p.next(1); p.ell([88, 50, 102, 57], '#5a0c1c')
    p.tophat(86, 10, 48, 34, tilt=-3); p.next(4); p.ell([98, -14, 110, -2], 'gold')
    y = -28 - b; p.next(5); p.ell([74, y - 9, 92, y + 8], 'soot'); [p.limb([(83 + 8*math.cos(a*.63), y + 7*math.sin(a*.63), 1.4), (83 + 12*math.cos(a*.63), y + 11*math.sin(a*.63), .8)], 'soot') for a in range(10)]; p.eyes(84, y - 1, 8, 3.2, (.2, .6))
    p.arm([(58, 74), (46, 70), (48, 54)], 'velvet', 'white', 7, 6); p.arm([(120, 72), (140, 76), (148, 60 - b)], 'velvet', 'white', 7, 6, fingers=1, aim=-1)
    return p.go()


# ================================================================ the developers
def strip_mall(f):
    """The surveyor's instrument. It has measured you. You are in the way of a frozen yogurt shop."""
    p = Boss(156, 146, f); b = 3*f
    for x0, x1 in ((60, 22), (90, 128), (75, 82)): p.next(4); p.limb([(x0, 62, 5), ((x0 + x1)/2, 96, 4.4), (x1 + (3*f if x1 != 82 else -3*f), 126, 3.4)], 'star'); p.next(2); p.rect([(x0 + x1)/2 - 6, 90, (x0 + x1)/2 + 6, 96], 'hairk')
    p.next(5); p.rect([50, 54, 102, 66], 'steel')
    p.next(10); p.poly([(36, 12), (100, 12), (106, 20), (106, 50), (100, 56), (36, 56)], 'cone'); p.next(4); p.rect([40, 44, 78, 52], 'hairk'); p.text(59, 48, 'MINE', '#8affa0')
    p.next(8); p.poly([(98, 14), (132, 6), (136, 56), (98, 52)], 'steel'); p.next(5); p.ell([120, 4, 146, 58], 'hairk'); p.next(5); p.ell([124, 9, 143, 53], 'comet'); p.next(1); p.ell([130, 22, 142, 42], 'K'); p.ell([132, 24, 136, 30], 'X')      # one enormous lens
    p.eye(68, 28, 11, (.6, .1), lid=.3, mat='cone'); p.next(1); p.limb([(54, 14, 2.4), (82, 20, 2.4)], 'K')
    p.next(8); p.poly([(42, 10 - b), (48, -8 - b), (66, -16 - b), (84, -8 - b), (92, 10 - b)], 'star'); p.next(3); p.ell([36, 5 - b, 104, 14 - b], 'star'); p.next(3); p.limb([(66, -17 - b, 3), (68, 4 - b, 3)], 'star')
    p.arm([(38, 38), (18, 44), (8, 30 - b)], 'cone', 'white', 5, 6)
    p.next(4); p.poly([(-14, -20 - b), (32, -20 - b), (32, 18 - b), (-14, 18 - b)], 'sea'); p.next(1)
    for k in range(3): p.rect([-10 + k*14, 2 - b, 1 + k*14, 14 - b], '#a4e4fa'); p.rect([-10 + k*14, -2 - b, 1 + k*14, 2 - b], ('#ff8a9a', '#ffe670', '#8aff9a')[k])
    p.text(9, -11 - b, 'SOON', 'X')
    for x in (12, 142): p.next(4); p.poly([(x - 8, 126), (x + 8, 126), (x + 1.6, 100), (x - 1.6, 100)], 'cone'); p.next(3); p.rect([x - 12, 124, x + 12, 130], 'cone'); p.next(1); p.poly([(x - 5.4, 117), (x + 5.4, 117), (x + 3.6, 110), (x - 3.6, 110)], 'X')
    return p.go()


def parking_lords(f):
    """The Lord of the Parking Lot. You have eleven minutes left."""
    p = Boss(156, 150, f); b = 2*f
    p.next(9); p.poly([(40, 60), (108, 60), (134, 124), (128, 130), (20, 130), (14, 124)], 'velvet'); 
    for x0, x1 in ((54, 40), (94, 110)): p.mark([(x0, 64), (x1, 126)], -1, 2)
    p.puffs([(18 + i*11.6, 126, 6.4) for i in range(11)], 'white', 4); [p.pt([(20 + i*11.6, 125), (21 + i*11.6, 126), (20 + i*11.6, 127)], 'K') for i in range(11)]
    p.next(6); p.poly([(64, 66), (86, 66), (90, 122), (60, 122)], 'steel')
    p.puffs([(46 + i*9.6, 64, 7) for i in range(7)], 'white', 4)
    p.next(14); p.rect([44, 10 + b, 106, 60 + b], 'steel'); p.ell([44, -20 + b, 106, 40 + b], 'steel')
    p.next(4); p.poly([(52, 14 + b), (50, 0 + b), (62, -11 + b), (88, -11 + b), (100, 0 + b), (98, 14 + b)], 'ice'); 
    p.eyes(77, 2 + b, 22, 7.6, (.5, .1), brow='angry', bw=2.2)
    p.next(2); p.rect([54, 20 + b, 96, 31 + b], 'hairk'); p.text(75, 26 + b, 'EXPIRED' if f else '0:00', '#ff5a4a')
    p.next(2); p.rect([63, 38 + b, 91, 43 + b], 'hairk'); p.tache(77, 37 + b, 34, 6, 'wool')
    p.next(6); p.rect([46, -26 + b, 106, -14 + b], 'gold')
    for i in range(3): x = 54 + i*22; p.next(4); p.poly([(x - 9, -24 + b), (x + 9, -24 + b), (x + 2, -48 + b), (x - 2, -48 + b)], 'cone'); p.next(1); p.poly([(x - 6, -32 + b), (x + 6, -32 + b), (x + 4, -39 + b), (x - 4, -39 + b)], 'X')     # the crown
    p.arm([(108, 74), (126, 78), (134, 66)], 'velvet', 'white', 7, 6); p.pole(130, 126, 138, 12, 'gold', 2.4); p.next(7); p.ell([124, -20, 156, 12], 'sea'); p.text(140, -3, 'P', 'X', 'huge')
    p.arm([(42, 74), (22, 82), (12, 70 - 4*f)], 'velvet', 'white', 7, 6); p.next(3); p.poly([(-8, 38 - 4*f), (18, 42 - 4*f), (14, 66 - 4*f), (-12, 62 - 4*f)], 'star'); p.text(3, 47 - 4*f, 'FINE', 'K'); p.next(1); p.limb([(-6, 54 - 4*f, 1), (12, 57 - 4*f, 1)], '#5a5470')
    return p.go()


def luxury_flats(f):
    """Phase One. Every unit has a turret. No unit has a cupboard."""
    p = Boss(150, 156, f); b = 2*f
    for x, l in ((50, 5*f), (92, 5 - 5*f)): p.leg(x, 110, l, 'steel', 'hairk', 7, 17)
    p.next(8); p.rect([22, 6 + b, 122, 116], 'cloud'); p.next(4); p.rect([16, 0 + b, 128, 10 + b], 'steel'); p.rect([18, 108, 126, 118], 'steel')
    for i in range(3):
        for j in range(2):
            x, y = 32 + i*31, 62 + j*23; lit = (i + j + f) % 2; p.next(2); p.rect([x, y, x + 18, y + 14], '#ffe08a' if lit else '#2a3a5a'); p.next(1); p.rect([x + 8, y, x + 9, y + 14], '#5a6a8a'); p.next(3); p.rect([x - 3, y + 14, x + 21, y + 18], 'steel')
    p.next(5); p.poly([(34, 18 + b), (68, 18 + b), (64, 38 + b), (40, 38 + b)], 'hairk'); p.poly([(76, 18 + b), (110, 18 + b), (104, 38 + b), (80, 38 + b)], 'hairk'); p.rect([66, 19 + b, 78, 23 + b], 'hairk'); p.mark([(42, 34 + b), (50, 21 + b)], 3, 2); p.mark([(84, 34 + b), (92, 21 + b)], 3, 2)
    p.mouth(76, 44 + b, 52, 13); p.spark(94, 48 + b, 7 if f else 4)
    p.next(9); p.poly([(34, 0 + b), (58, -36 + b), (78, -50 + b), (104, -42 + b), (92, -32 + b), (114, 0 + b)], 'curse'); p.next(5); p.ell([14, -7 + b, 132, 9 + b], 'curse'); p.next(3); p.poly([(40, -10 + b), (108, -10 + b), (112, -3 + b), (36, -3 + b)], 'gold')
    for x, y in ((64, -22), (84, -30), (90, -16)): p.next(1); p.star(x, y + b, 5, '#ffe670')
    p.arm([(124, 66), (142, 70), (146, 52 - 4*f)], 'steel', 'white', 6, 7, fingers=0); p.next(3); p.limb([(146, 48 - 4*f, 3), (146, 38 - 4*f, 3)], 'white')
    p.arm([(20, 66), (4, 76), (-2, 92)], 'steel', 'white', 6, 6)
    p.next(4); p.rect([-24, 90, 18, 124], 'cap'); p.text(-3, 98, 'FROM', 'X'); p.text(-3, 107, 'ONLY', 'X'); p.text(-3, 116, '99999', '#ffe670')
    return p.go()


# ================================================================ the carnival
def encore_carnival(f):
    """The big top. It has said goodnight four times."""
    p = Boss(164, 150, f); b = 2*f
    for x, l in ((44, 6*f), (112, 6 - 6*f)): p.leg(x, 112, l, 'star', 'cap', 6, 18)
    n = 8
    for i in range(n):
        m = 'cap' if i % 2 else 'white'; p.next(5); p.poly([(20 + i*14.5, 44), (34.5 + i*14.5, 44), (36 + i*15 - 6, 118), (21 + i*15 - 6, 118)], m)
    p.next(8); p.poly([(56, 118), (58, 70), (68, 56), (90, 56), (100, 70), (102, 118)], '#2a0a18')
    p.next(5); p.ell([64, 92, 96, 124], 'giggle'); p.mark([(80, 98), (80, 118)], -2)
    p.next(4); p.poly([(56, 118), (58, 70), (74, 56), (68, 84), (58, 102)], 'star'); p.poly([(102, 118), (100, 70), (84, 56), (90, 84), (100, 102)], 'star')
    for i in range(5): x = 66 + i*7; p.next(2); p.poly([(x - 3.4, 58 - abs(i - 2)*-2.6), (x + 3.4, 58 - abs(i - 2)*-2.6), (x, 67 - abs(i - 2)*-2.6)], 'white')
    for i in range(n):
        m = 'white' if i % 2 else 'cap'; p.next(6); p.poly([(76 + (i - 3.5)*1.4 - 1, -20 + b), (76 + (i - 3.5)*1.4 + 1, -20 + b), (8 + (i + 1)*17.6, 42 + b), (8 + i*17.6, 42 + b)], m); p.next(4); p.ell([8 + i*17.6, 34 + b, 8 + (i + 1)*17.6, 54 + b], m)
    p.eyes(80, 26 + b, 38, 12, (.4, .3), brow='up', bw=2.6); p.blush(80, 40 + b, 70, 5)
    p.pole(76, -18 + b, 76, -44 + b, 'wood', 1.8); p.next(3); p.poly([(77, -44 + b), (108, -38 + 4*f), (77, -28 + b)], 'comet')
    for i in range(9): x = 10 + i*17; p.next(2); p.ell([x - 3, 53 + b + 4*math.sin(i*2), x + 3, 59 + b + 4*math.sin(i*2)], ('star', 'comet', 'giggle')[(i + f) % 3])
    p.arm([(138, 78), (154, 76), (158, 60 - 4*f)], 'cap', 'white', 6, 7); p.tophat(162, 44 - 4*f, 24, 18, tilt=3)
    p.arm([(18, 78), (2, 84), (-4, 98)], 'cap', 'white', 6, 7)
    p.next(5); p.poly([(-18, 104), (10, 104), (6, 131), (-14, 131)], 'white'); [p.rect([-15 + k*9, 105, -11 + k*9, 130], 'cap') for k in range(3)]; p.puffs([(-16, 102, 6), (-6, 98, 7), (4, 98, 7), (11, 103, 5), (-4, 91 - 4*f, 5)], 'custard', 4)
    return p.go()


def giant_puppets(f):
    """An enormous puppet. Nobody has seen who is holding the strings, and it would rather you did not ask."""
    p = Boss(150, 172, f); s = 6 if f else -6
    H = [(20, 60 + s), (132, 60 - s), (76, 40), (50, 136 - max(0, s)), (100, 136 + min(0, s))]
    p.next(4); p.limb([(20, -24 + s*.4, 3.4), (132, -24 - s*.4, 3.4)], 'wood'); p.next(4); p.limb([(76, -36, 3.4), (76, -12, 3.4)], 'wood')
    p.next(1)
    for (x, y), q in zip(H, (26, 126, 76, 48, 104)): p.limb([(q, -22, .8), (x, y, .8)], '#d8d6e8')
    for x, y in H[3:]:
        x0 = 64 if x < 76 else 90; p.next(4); p.limb([(x0, 118, 5), ((x0 + x)/2 + (-5 if x < 76 else 5), 132, 5)], 'crumb'); p.next(3); p.ell([(x0 + x)/2 - 5 + (-5 if x < 76 else 5), 127, (x0 + x)/2 + 5 + (-5 if x < 76 else 5), 137], 'fur'); p.next(4); p.limb([((x0 + x)/2 + (-5 if x < 76 else 5), 134, 4.4), (x, y + 16, 4.4)], 'crumb'); p.next(4); p.ell([x - 9, y + 12, x + 18, y + 26], 'grass')
    p.next(10); p.poly([(54, 80), (98, 80), (108, 124), (46, 124)], 'grass'); [p.mark([(52 + k*12, 84), (48 + k*14, 122)], 1, 3) for k in range(4)]; p.puffs([(50 + i*9, 124, 5) for i in range(7)], 'star', 3)
    for (x, y), sd in ((H[0], -1), (H[1], 1)):
        x0 = 76 + sd*22; mx, my = x0 + sd*18, 92; p.next(5); p.limb([(x0, 86, 5), (mx, my, 5)], 'grass'); p.next(3); p.ell([mx - 5, my - 5, mx + 5, my + 5], 'fur'); p.next(4); p.limb([(mx, my, 4.4), (x, y + 12, 4.4)], 'crumb'); p.next(4); p.ell([x - 8, y, x + 8, y + 16], 'crumb'); [p.limb([(x + k, y + 4, 2), (x + k*1.7, y - 5, 1.8)], 'crumb') for k in (-5, 0, 5)]
    p.puffs([(52 + i*8, 80, 6) for i in range(7)], 'white', 4)
    p.next(14); p.ell([40, 14, 112, 80], 'crumb'); p.next(7); p.limb([(80, 46, 6), (108, 42, 5), (122, 40, 5)], 'crumb'); p.next(3); p.ell([116, 34, 128, 46], 'cap')
    p.eyes(74, 38, 30, 11, (.6, -.7), brow='up', bw=2.4); p.blush(74, 56, 56, 6, '#f0647a')
    p.next(3); p.poly([(58, 58), (96, 58), (94, 76 + 3*f), (60, 76 + 3*f)], 'crumb'); p.next(1); p.limb([(58, 58, 1.2), (57, 78, 1.2)], 'K'); p.limb([(96, 58, 1.2), (97, 78, 1.2)], 'K'); p.mouth(77, 58, 34, 8 + 4*f)
    p.next(7); p.poly([(46, 26), (50, 2), (76, -8), (102, 2), (108, 26), (92, 18), (76, 14), (60, 18)], 'curse'); p.next(4); p.ell([70, -14, 84, 0], 'star')
    return p.go()


def talent_show(f):
    """Act fourteen. The bear can do two of these things."""
    p = Boss(156, 160, f); j = f
    p.next(5); p.ell([54, 98, 96, 140], 'hairk'); p.next(3); p.ell([60, 104, 90, 134], 'steel'); p.next(1)
    for k in range(4): a = k*math.pi/4 + f*.4; p.limb([(75 - 14*math.cos(a), 119 - 14*math.sin(a), .8), (75 + 14*math.cos(a), 119 + 14*math.sin(a), .8)], '#1a1430')
    p.pole(75, 119, 75, 92, 'cap', 2.4); p.next(3); p.ell([58, 86, 92, 95], 'cap')
    for s in (-1, 1): y = 119 + s*(6 if f else -6); p.next(6); p.limb([(75 + s*14, 84, 8), (75 + s*22, 100, 7), (75 + s*9, y - 3, 6)], 'fur'); p.next(4); p.ell([75 + s*9 - 8, y - 5, 75 + s*9 + 12, y + 5], 'fur')
    p.next(16); p.ell([44, 36, 106, 98], 'fur'); p.next(8); p.ell([58, 50, 98, 94], 'crumb')
    p.puffs([(56 + i*7.6, 90, 6) for i in range(6)], 'giggle', 4); p.puffs([(48 + i*8, 92, 5) for i in range(8)], 'giggle', 3)
    p.next(6); p.ell([44, -10, 62, 8], 'fur'); p.ell([92, -10, 110, 8], 'fur'); p.next(2); p.ell([49, -5, 58, 4], 'crumb'); p.ell([96, -5, 105, 4], 'crumb')
    p.next(14); p.ell([44, -8, 110, 48], 'fur'); p.next(7); p.ell([66, 16, 102, 44], 'crumb'); p.next(4); p.ell([79, 16, 93, 26], 'hairk')
    p.eyes(80, 9, 30, 9, (0, -.9), brow='sad', bw=2.2); p.next(1); p.limb([(74 + i*2.6, 34 + (i % 2)*2.6, 1.3) for i in range(9)], 'K'); p.drop(54, 14 + 5*f, 3, 'comet'); p.next(2); p.drop(112, 20 - 3*f, 3, 'comet')
    for i in range(3): p.next(4); p.poly([(72 + i*2, -8), (82 + i*2, -8), (78 + i, -20)], 'star') if i == 0 else None
    p.next(5); p.poly([(68, -6), (88, -6), (80, -30)], 'comet'); p.puffs([(80, -31, 4)], 'white', 3); p.next(1); p.star(78, -14, 4, '#ffe670')
    p.arm([(102, 56), (124, 60), (136, 44 - 6*f)], 'fur', 'fur', 7, 7); p.arm([(48, 56), (26, 60), (14, 50 - 6*(1 - f))], 'fur', 'fur', 7, 7)
    A = [(20, 20), (40, -26), (78, -48), (118, -30), (138, 14)]; O = [0, 1, 2, 3, 4]
    for i, (x, y) in enumerate(A):
        x, y = x + (6 if f else -3)*(1 if i < 2 else .6), y + (-5 if f else 4)
        if i == 0: p.next(6); p.ell([x - 9, y - 9, x + 9, y + 9], 'cap'); p.mark([(x - 8, y), (x + 8, y)], 2, 3)
        elif i == 1: p.cup(x, y, 1.2, 'white', 'blue', f*.8 - .4)
        elif i == 2: p.next(4); a = f*1.2 - 1.2; p.limb([(x - 12*math.cos(a), y - 12*math.sin(a), 3), (x + 4*math.cos(a), y + 4*math.sin(a), 5), (x + 14*math.cos(a), y + 14*math.sin(a), 3)], 'star')
        elif i == 3: p.next(5); p.ell([x - 10, y - 7, x + 8, y + 7], 'comet'); p.poly([(x - 8, y), (x - 19, y - 7), (x - 19, y + 7)], 'comet'); p.eye(x + 3, y - 1, 3)
        else: p.next(5); p.poly([(x - 9, y + 8), (x + 9, y + 8), (x, y - 14)], 'cheese'); p.next(1); p.ell([x - 3, y, x + 1, y + 4], '#a86a08')
    p.next(4); p.ell([-12, 96, 22, 130], 'gold'); p.next(2); p.ell([-8, 100, 18, 126], 'white'); p.text(6, 113, '2', '#c02030', 'mid')
    return p.go()


# ================================================================ the dragons
DRAGON = {   # body, belly, wing, horns
    'crimson': ('cap', 'custard', 'velvet', 'crumb'), 'azure': ('sea', 'ice', 'blue', 'white'), 'golden': ('cheese', 'crumb', 'cone', 'fur'),
    'emerald': ('grass', 'custard', 'moss', 'crumb'), 'violet': ('curse', 'giggle', 'plum', 'star')}


def drag_wing(p, x, y, pts, mem, bone, s=1):
    p.next(4); p.wing((x, y), pts, mem, scallop=1.6)
    for t in pts: p.next(3); p.limb([(x, y, 3.4), (t[0], t[1], 1)], bone)


def drag_head(p, x, y, skin, jaw=0, lid=0, brow='angry', look=(.6, .1), shut=False, mouth=True):
    """The big head, snout to the right, on (x, y)."""
    body, belly, wing, horn = DRAGON[skin]
    p.next(3)
    for s, (dx, q) in ((0, (-14, 1)), (1, (4, 1))): p.next(4); p.limb([(x + dx, y - 16, 5), (x + dx - 8, y - 32, 4), (x + dx - 20, y - 42, 1.4)], horn); p.mark([(x + dx - 8, y - 24), (x + dx - 2, y - 26)], -1)
    p.next(4); p.poly([(x - 22, y + 2), (x - 44, y - 8), (x - 34, y + 4), (x - 44, y + 14), (x - 20, y + 16)], wing)
    if mouth:
        p.next(6); p.poly([(x - 4, y + 12), (x + 44, y + 15 + jaw), (x + 48, y + 21 + jaw), (x + 40, y + 27 + jaw), (x, y + 24)], body)
        p.next(1); p.poly([(x + 6, y + 9), (x + 50, y + 8), (x + 44, y + 17 + jaw), (x + 6, y + 17)], '#5a0c1c'); p.next(3); p.limb([(x + 14, y + 15, 3), (x + 38, y + 14 + jaw*.8, 3)], 'giggle')
        for k in range(4): p.next(1); p.poly([(x + 18 + k*8, y + 15 + jaw*(.3 + k*.2)), (x + 22 + k*8, y + 15 + jaw*(.3 + k*.2)), (x + 20 + k*8, y + 9 + jaw*(.3 + k*.2))], 'X')
    p.next(14); p.ell([x - 26, y - 24, x + 24, y + 22], body); p.next(9); p.limb([(x + 6, y + 1, 13), (x + 34, y + 2, 9), (x + 46, y, 8)], body)
    for k in range(5 if mouth else 0): p.next(1); p.poly([(x + 16 + k*7, y + 9), (x + 21 + k*7, y + 9), (x + 18.5 + k*7, y + 15)], 'X')
    p.next(4); p.ell([x + 40, y - 10, x + 52, y], body); p.next(1); p.ell([x + 46, y - 7, x + 50, y - 3], '#1a0a14')
    if shut: p.shut(x + 4, y - 7, 24, 8, False, 1.8)
    else: p.eyes(x + 4, y - 9, 24, 10, look, lid=lid, mat=body, brow=brow, bw=2.6, white='#fff6c0')


def dragon_stand(f, skin, kind):
    """Sitting up like a very large cat that has decided something."""
    body, belly, wing, horn = DRAGON[skin]; up = -12*f; jaw = 5*f
    p = Boss(176, 156, f)
    drag_wing(p, 74, 60, [(82, 0 + up), (108, -14 + up), (128, 6 + up), (118, 40)], wing, wing)
    p.next(9); p.limb([(50, 112, 15), (24, 124, 12), (2, 122, 9), (-10, 106, 6), (-6, 90 + up*.4, 3)], body); p.next(3); p.poly([(-6, 96 + up*.4), (-18, 80 + up*.4), (-6, 72 + up*.4), (6, 82 + up*.4)], horn)
    for i, (x, y) in enumerate(((40, 104), (22, 111), (4, 111))): p.next(3); p.poly([(x - 7, y + 5), (x - 4, y - 9), (x + 7, y + 4)], horn)
    p.next(8); p.limb([(96, 112, 10), (106, 124, 8)], body); p.next(5); p.ell([94, 118, 124, 131], body)
    p.next(18); p.poly([(44, 126), (36, 104), (44, 76), (62, 54), (84, 48), (100, 62), (108, 92), (102, 122), (88, 130), (56, 130)], body)
    p.next(8); p.poly([(80, 56), (98, 62), (106, 92), (98, 124), (80, 128), (72, 110), (76, 80)], belly)
    for y in range(66, 126, 9): p.mark([(74, y + 2), (90, y + 4), (106, y)], -1, 2)
    p.next(11); p.ell([34, 88, 78, 130], body); p.next(6); p.ell([50, 116, 88, 131], body)
    for x in (68, 76, 84): p.next(2); p.limb([(x, 128, 2.4), (x + 5, 130, 1.4)], horn)
    for x in (108, 115, 122): p.next(2); p.limb([(x - 2, 128, 2.2), (x + 3, 130, 1.2)], horn)
    for x, y in ((46, 66), (58, 50), (68, 36)): p.next(3); p.poly([(x - 6, y + 8), (x - 9, y - 7), (x + 7, y)], horn)
    p.next(9); p.limb([(80, 64, 17), (84, 44, 14), (92, 26, 13)], body)
    return p, body, belly, wing, horn, up, jaw


def dragon_wing_near(p, wing, body, up): drag_wing(p, 58, 68, [(46, 4 + up), (18, -6 + up), (-8, 12 + up), (-18, 44 + up), (14, 78)], wing, body)


def hoard_dragon(f, skin='crimson'):
    """Sat on every spoon in the land. Would like the forks too."""
    p, body, belly, wing, horn, up, jaw = dragon_stand(f, skin, 'hoard')
    dragon_wing_near(p, wing, body, up); drag_head(p, 100, 8, skin, jaw)
    p.arm([(96, 74), (118, 82), (132, 70 - 4*f)], body, body, 6, 6); p.pole(130, 84 - 4*f, 140, 44 - 4*f, 'gold', 2.2); p.next(4); p.ell([131, 26 - 4*f, 151, 48 - 4*f], 'gold'); p.mark([(136, 32 - 4*f), (138, 42 - 4*f)], 2)
    p.puffs([(20, 128, 8), (40, 126, 11), (70, 129, 11), (104, 128, 11), (130, 127, 9), (148, 130, 6)], 'gold', 6)
    for i, (x, y, a) in enumerate(((14, 120, -2.2), (36, 114, -1.2), (58, 120, -.5), (92, 121, -2.4), (112, 116, -1.1), (136, 118, -.4), (76, 124, .2), (26, 128, .3), (120, 128, 2.9))):
        p.next(2); m = 'steel' if i % 2 else 'star'; p.limb([(x, y, 1.6), (x - 15*math.cos(a), y - 15*math.sin(a)*.5 + 4, 1.4)], m); p.next(2); p.ell([x - 5, y - 6, x + 5, y + 4], m)
    p.spark(44, 110, 6 if f else 3); p.spark(128, 112, 3 if f else 6)
    return p.go()


def critic_dragon(f, skin='crimson'):
    """One star. The star was for the bread."""
    p, body, belly, wing, horn, up, jaw = dragon_stand(f, skin, 'critic')
    dragon_wing_near(p, wing, body, up); drag_head(p, 100, 8, skin, jaw*.5, lid=.45, brow='up', look=(.6, .4))
    p.next(2); p.limb([(116 + 12*math.cos(a), -1 + 12*math.sin(a), 1.5) for a in [i*.35 for i in range(19)]], 'gold'); p.limb([(122, 9, .9), (128, 26, .9), (112, 44, .9)], 'gold')
    p.next(5); p.poly([(76, 38), (108, 38), (116, 66), (94, 88), (74, 66)], 'white'); p.next(4); p.poly([(76, 34), (108, 34), (106, 42), (78, 42)], 'white'); p.next(1); p.ell([88, 58, 95, 64], '#dc5a1c'); p.ell([99, 66, 103, 70], '#dc5a1c')
    p.arm([(98, 80), (120, 86), (134, 72 - 4*f)], body, body, 6, 6); p.pole(131, 88 - 4*f, 142, 40 - 4*f, 'steel', 2); p.next(3); p.limb([(134, 40 - 4*f, 1.8), (150, 42 - 4*f, 1.8)], 'steel'); [p.limb([(135 + k*7, 40 - 4*f + k*.7, 1.5), (137 + k*7, 25 - 4*f + k*.7, 1.2)], 'steel') for k in range(3)]
    p.arm([(80, 86), (96, 104), (114, 104)], body, body, 6, 6); p.next(4); p.poly([(108, 90), (150, 92), (148, 120), (106, 118)], 'white'); p.next(2); p.star(118, 104, 7, 'star')
    for k in range(2): p.next(2); p.star(130 + k*11, 105, 5.4, 'cloud')
    p.next(3); p.ell([126, 122, 170, 131], 'white'); p.next(4); p.ell([136, 112, 160, 126], 'moss'); p.next(1); p.limb([(146, 108 - 2*f, 1), (149, 102, 1), (146, 97, 1)], '#c0d0a0')
    return p.go()


def bay_dragon(f, skin='azure'):
    """Rose from the bay. Took the ferry some of the way."""
    p, body, belly, wing, horn, up, jaw = dragon_stand(f, skin, 'bay')
    dragon_wing_near(p, wing, body, up)
    drag_head(p, 100, 8, skin, 6 + jaw)
    p.next(4); p.limb([(70, 6, 4), (64, -20, 4), (62, -38, 4)], 'cone'); p.next(3); p.rect([57, -46, 67, -36], 'star')           # a snorkel
    for x, y0, l in ((78, 30, 26), (90, 34, 18), (60, 60, 34), (108, 84, 20)): p.next(3); p.limb([(x, y0, 2.6), (x + 3, y0 + l*.5, 3), (x - 1 + 2*f, y0 + l, 2)], 'moss')       # seaweed
    p.next(4); p.puffs([(84, -16, 7), (96, -18, 6), (74, -10, 6)], 'moss', 4); p.next(3); x, y = 98, -26 - 2*f; p.star(x, y, 10, 'cone'); p.eyes(x, y - 1, 6, 2.2, (.3, 0))
    p.arm([(96, 72), (120, 74), (138, 58 - 5*f)], body, body, 7, 7); p.arm([(84, 82), (108, 96), (130, 90 + 4*f)], body, body, 7, 7)
    p.next(5); p.ell([-20, 116, 180, 140], 'sea'); p.puffs([(-14, 124, 7), (6, 128, 8), (30, 124, 9), (54, 129, 8), (80, 126, 9), (106, 129, 8), (130, 124, 9), (152, 128, 8), (172, 124, 7)], 'foam', 5)
    p.next(5); y = 112 + 2*f; p.poly([(138, y), (174, y), (168, y + 12), (144, y + 12)], 'cap'); p.pole(156, y, 156, y - 22, 'wood', 1.4); p.next(3); p.poly([(158, y - 22), (158, y - 4), (172, y - 4)], 'white'); p.poly([(154, y - 18), (154, y - 4), (144, y - 4)], 'white')
    for x, y in ((112, 40), (140, 48), (40, 90)): p.next(2); p.drop(x, y + 7*f, 3, 'comet')
    return p.go()


def nap_dragon(f, skin='violet'):
    """Wanted a nap. Is having one. On you, if you do not move."""
    body, belly, wing, horn = DRAGON[skin]; b = 3*f
    p = Boss(180, 116, f)
    p.next(10); p.limb([(34, 92, 18), (8, 98, 14), (-6, 112, 11), (14, 122, 9), (46, 124, 7), (74, 124, 4)], body); p.next(3); p.poly([(72, 124), (84, 114), (94, 124), (84, 131)], horn)
    p.next(20); p.ell([8, 38 - b, 122, 130], body)
    for i, (x, y) in enumerate(((24, 58), (42, 43), (62, 36), (82, 38))): p.next(3); p.poly([(x - 8, y + 6 - b), (x - 5, y - 11 - b), (x + 8, y + 3 - b)], horn)
    drag_wing(p, 66, 62 - b, [(30, 34 - b), (0, 54 - b), (-4, 84 - b), (28, 104), (64, 100)], wing, body)
    p.next(9); p.ell([90, 100, 176, 131], 'white'); p.mark([(96, 118), (170, 118)], -1); p.puffs([(92, 116, 4), (174, 116, 4)], 'white', 3)       # the pillow
    p.next(6); p.ell([64, 108, 104, 131], body); [p.next(2) and p.limb([(x, 128, 2.4), (x + 6, 129, 1.4)], horn) for x in (86, 94, 102)]
    drag_head(p, 116, 88, skin, 0, shut=True, mouth=False)
    p.smile(144, 95, 26, 4, 1.6); p.next(1); p.poly([(150, 98), (156, 97), (153, 104)], 'X')
    p.next(7); p.poly([(100, 72), (134, 72), (124, 44), (100, 34), (76, 44 + b), (82, 50 + b), (98, 52)], 'comet')
    for x, y in ((104, 44), (116, 54), (108, 62), (122, 64)): p.next(1); p.star(x, y, 3.6, '#ffe670')
    p.puffs([(100 + i*7, 73, 5) for i in range(6)], 'white', 3); p.puffs([(75, 48 + b, 7)], 'white', 5)
    p.next(4); p.ell([162, 78 - 6*f, 162 + 12 + 8*f, 90 + 2*f], 'ice')                         # a snot bubble, growing
    p.next(4); p.ell([20, 104, 42, 130], 'fur'); p.ell([16, 90, 40, 112], 'fur'); p.ell([13, 87, 22, 97], 'fur'); p.ell([33, 87, 42, 97], 'fur'); p.next(2); p.ell([22, 101, 34, 110], 'crumb'); button(p, 23, 98, 2.6); button(p, 33, 98, 2.6)      # a bear, for the nap
    p.zed(146, 48 - b, 8, '#fff4a8'); p.zed(160, 28 + b, 10, '#fff4a8'); p.zed(144, 8 - b, 13, '#fff4a8')
    return p.go()


def button(p, x, y, r): p.next(1); p.ell([x - r, y - r, x + r, y + r], 'K'); p.ell([x - r*.5, y - r*.6, x, y], 'X')


# ================================================================ the turtles
TURTLE = {'mossy': ('grass', 'fur', 'moss'), 'blossoming': ('giggle', 'wood', 'alien'), 'snowy': ('snow', 'stone', 'comet'), 'coral': ('soup', 'plum', 'comet')}


def turtle_body(p, f, skin, far=True):
    grow, shell, sk = TURTLE[skin]; s = 5*f
    p.next(5); p.limb([(26, 104, 7), (8, 108, 5), (-4, 104, 2)], sk)
    for x, l in ((52, 5 - s), (124, s)): p.next(7); p.limb([(x, 100, 12), (x + 2, 120 - l, 11)], sk); p.next(4); p.ell([x - 11, 114 - l, x + 18, 131 - l], sk)
    p.next(18); p.poly([(12, 104), (16, 78), (36, 54), (64, 42), (98, 42), (126, 54), (146, 78), (150, 104)], shell)
    for x0, x1 in ((30, 58), (62, 98), (102, 132)): p.mark([(x0, 88), (x0 + 6, 66), (x1 - 6, 66), (x1, 88), (x1 - 8, 100), (x0 + 8, 100), (x0, 88)], -2, 2); p.mark([(x0 + 5, 86), (x0 + 9, 70), (x1 - 12, 70)], 1, 2)
    p.next(4); p.poly([(6, 100), (156, 100), (150, 112), (12, 112)], shell); [p.mark([(x, 101), (x - 2, 111)], -2) for x in range(20, 150, 13)]
    for x, l in ((36, s), (108, 5 - s)): p.next(8); p.limb([(x, 106, 13), (x + 3, 120 - l, 12)], sk); p.next(5); p.ell([x - 11, 115 - l, x + 21, 131 - l], sk); [p.next(2) and p.ell([x + 3 + k*7, 124 - l, x + 9 + k*7, 131 - l], 'crumb') for k in range(3)]
    p.next(9); p.limb([(142, 96, 15), (158, 84, 14), (164, 70, 14)], sk)
    p.next(14); p.ell([142, 34, 194, 82], sk); p.next(6); p.ell([170, 52, 202, 80], sk)
    return grow, shell, sk


def island_turtle(f, skin='mossy'):
    """A turtle with an island on its back. The island has a waiting list."""
    p = Boss(196, 136, f); grow, shell, sk = turtle_body(p, f, skin); b = f
    p.eyes(178, 50, 24, 9, (.4, .2), lid=.4, mat=sk); p.smile(184, 71, 24, 5, 1.8); p.blush(182, 66, 0, 4)
    p.next(4); p.ell([20, 46, 142, 68], 'sea'); p.puffs([(26 + i*11, 60 + 3*math.sin(i*1.3 + f), 4.4) for i in range(11)], 'foam', 3)
    p.next(10); p.ell([32, 36, 132, 62], 'crumb'); p.next(12); p.poly([(38, 50), (48, 28), (66, 14), (80, 22), (96, 2), (112, 18), (124, 50)], grow)
    p.next(5); p.poly([(88, 12), (96, 2), (104, 10), (100, 14), (96, 10), (92, 15)], 'soup' if skin != 'coral' else 'curse')      # a small volcano, simmering
    p.puffs([(97, -6 - 2*f, 5), (103, -14 - 3*f, 6), (97, -23 - 3*f, 5)], 'cloud', 4)
    for x, y in ((48, 24), (118, 28)):                                                  # palms
        p.next(3); p.limb([(x, y + 22, 2.6), (x + 3, y + 6, 2.2), (x + 1, y - 8, 2)], 'wood')
        for a in (-2.8, -2.1, -1.1, -.4, .2, 3.1): p.next(2); p.limb([(x + 1, y - 9, 2.6), (x + 1 + 9*math.cos(a), y - 11 + 6*math.sin(a), 2.8), (x + 1 + 16*math.cos(a), y - 6 + 5*math.sin(a) + b, 1)], grow if skin != 'snowy' else 'snow')
    p.next(3); p.rect([64, 34, 86, 50], 'paper'); p.next(4); p.poly([(58, 36), (75, 20), (92, 36)], 'cap'); p.next(1); p.rect([71, 40, 78, 50], '#5a2e12'); p.rect([81, 39, 85, 43], '#ffe08a')
    p.pole(140, 60, 140, 34, 'wood', 1.4); p.next(2); p.poly([(141, 33), (156, 37 + 2*f), (141, 43)], 'cap')
    p.next(3); p.poly([(22, 52), (38, 52), (35, 58), (25, 58)], 'wood'); p.next(2); p.poly([(30, 34), (30, 50), (20, 50)], 'white')
    return p.go()


def late_tortoise(f, skin='mossy'):
    """Set out last century. Would have written ahead, but is faster than the post."""
    p = Boss(196, 136, f); grow, shell, sk = turtle_body(p, f, skin); b = f
    p.eyes(178, 52, 24, 9, (.5, .1), lid=.5, mat=sk, brow='flat', bm='wool', bw=3); p.next(2); p.limb([(190 + 11*math.cos(a), 52 + 11*math.sin(a), 1.4) for a in [i*.35 for i in range(19)]], 'gold')
    p.smile(186, 71, 20, -3, 1.6); p.puffs([(172, 82, 7), (180, 88, 8), (188, 82, 7), (180, 97, 6), (179, 105, 4)], 'wool', 5)       # a century of beard
    p.tophat(166, 38, 32, 26, tilt=-4)
    p.next(6); p.poly([(40, 60), (56, 44), (100, 44), (122, 60), (124, 68), (36, 68)], grow); p.puffs([(42 + i*9, 68, 5) for i in range(10)], grow, 4)
    p.next(5); p.rect([38, 26, 82, 50], 'fur'); [p.next(2) and p.rect([x, 26, x + 4, 50], 'gold') for x in (46, 70)]; p.next(2); p.rect([54, 21, 66, 26], 'brown'); p.next(5); p.rect([50, 4, 82, 24], 'cap'); p.next(2); p.rect([63, 9, 72, 17], 'white'); p.next(5); p.ell([56, -14, 80, 5], 'comet'); p.next(3); p.ell([50, -5, 86, 5], 'comet')      # luggage, and a spare hat
    p.next(5); p.rect([86, 8, 108, 52], 'wood'); p.poly([(83, 10), (97, -6), (111, 10)], 'wood'); p.next(2); p.ell([88, 11, 106, 29], 'white'); p.next(1); p.limb([(97, 20, 1), (97, 13, 1)], 'K'); p.limb([(97, 20, 1), (102 - 9*f, 22, 1)], 'K'); p.next(2); p.rect([91, 33, 103, 49], '#1a0e08'); p.limb([(97, 33, 1), (94 + 6*f, 44, 1)], 'gold'); p.ell([91 + 6*f, 42, 97 + 6*f, 48], 'gold')
    p.pole(122, 60, 126, 30, 'velvet', 3); p.next(2); p.limb([(126, 30, 2), (130, 24, 2), (135, 28, 2)], 'wood')
    for x, y in ((24, 66), (134, 74)): p.next(3); p.curl(x, y, 7, 1, 1.4, 'crumb', 2.4, end=1.4)
    return p.go()


# ================================================================ the moth
MOTH = {'pale': ('crumb', 'fur', 'wool', 'gold'), 'luna': ('alien', 'curse', 'snow', 'star'), 'rosy': ('giggle', 'custard', 'custard', 'cap')}
def mountain_moth(f, skin='pale'):
    """The Moth the Size of a Mountain. It has seen your lamp. It has brought its own."""
    top, low, fluff, spot = MOTH[skin]; w = 13*f
    p = Boss(188, 140, f)
    for s in (-1, 1):
        X = lambda x: 94 + s*(x - w*x/90)
        p.next(8); p.poly([(X(4), 66), (X(48), 66), (X(68), 90), (X(66), 118), (X(56), 110), (X(50), 130), (X(40), 116), (X(24), 118), (X(8), 92)], low); p.next(3); p.ell([X(44) - 9, 86, X(44) + 9, 104], spot); p.next(1); p.ell([X(44) - 5, 90, X(44) + 5, 100], 'K'); p.ell([X(44) - 4, 91, X(44) - 1, 94], 'X')
        p.next(10); p.poly([(X(4), 60), (X(22), 24), (X(52), -4), (X(84), -10), (X(96), 6), (X(90), 24), (X(94), 44), (X(76), 60), (X(48), 74), (X(10), 78)], top)
        for q in ((86, -2), (88, 38), (60, 66)): p.mark([(X(8), 62), (X(q[0]), q[1])], -1)
        p.mark([(X(26), 34), (X(48), 40), (X(72), 34), (X(92), 24)], -2, 3); p.mark([(X(20), 56), (X(46), 62), (X(70), 54), (X(88), 44)], 1, 2)
        p.next(3); p.ell([X(58) - 15, 2, X(58) + 15, 34], spot); p.next(2); p.ell([X(58) - 11, 6, X(58) + 11, 30], 'X'); p.next(1); p.ell([X(58) - 6 + s*0, 12, X(58) + 8, 27], 'K'); p.ell([X(58) - 3, 14, X(58) + 1, 18], 'X')       # its wings are also looking at you
        for k in range(5): p.next(1); p.ell([X(80 + k*2) - 1.6, 8 + k*8, X(80 + k*2) + 1.6, 11 + k*8], '#ffffff')
    p.next(12); p.ell([78, 62, 110, 128], fluff); [p.mark([(80, y), (94, y + 3), (108, y)], -1, 2) for y in range(80, 126, 9)]
    p.puffs([(76, 60, 10), (88, 66, 11), (100, 66, 11), (112, 60, 10)], fluff, 6)
    for s in (-1, 1):
        p.next(3); pts = [(94 + s*8, 24), (94 + s*18, 6), (94 + s*32, -8 + 3*f)]; p.limb([(x, y, 1.8) for x, y in pts], low)
        for k in range(1, 8): x, y = 94 + s*(8 + k*3.2), 24 - k*4.2; p.limb([(x, y, 1.2), (x + s*7, y - 1, .8)], low); p.limb([(x, y, 1.2), (x - s*2, y - 8, .8)], low)
    p.next(13); p.ell([70, 18, 118, 62], fluff)
    p.eyes(95, 36, 24, 11, (.2, -.6), pupil=.72); p.mouth(95, 50, 12, 7, teeth=False)
    for s in (-1, 1): p.next(3); p.limb([(94 + s*16, 72, 2.6), (94 + s*20, 86, 2.4), (94 + s*7, 92, 2.4)], low)
    y = 88; p.next(4); p.ell([84, y, 104, y + 8], 'gold'); p.next(5); p.ell([86, y + 5, 102, y + 24], 'star'); p.next(1); p.ell([91, y + 9, 97, y + 18], 'X'); p.next(3); p.rect([85, y + 22, 103, y + 27], 'gold')      # the lamp
    return p.go()


DRAW = {k.__name__: k for k in (knitting_circle, grand_army, auditor_general, lost_parade, great_honking, ordinary_society, sensible_march, sparkle_committee,
        academy_open_day, careers_fair, nice_shoes, butterfly_nets, dust_guild, baron_helpers, strip_mall, parking_lords, luxury_flats,
        encore_carnival, giant_puppets, talent_show, hoard_dragon, critic_dragon, bay_dragon, nap_dragon, island_turtle, late_tortoise, mountain_moth)}
