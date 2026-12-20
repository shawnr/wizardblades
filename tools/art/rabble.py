"""The second wave of attackers (Dec 20 2026): bands and lone beasts, sculpted like beasts.py.

Every creature faces right, stands with its feet on the bottom edge, and has two frames (0 and 1)
that the browser flips between. figures.foe() calls these through BAND and SOLO at the bottom.
Band members are small (several walk together); lone beasts are big.
"""
import math
from sculpt import Sculpt
from px import M, ramp
import beasts  # noqa: F401  (its far-side ramps: red_far, brown_far ...)

M['orc'] = ramp('#16200e', '#2c3e1c', '#46602c', '#64843e', '#8aa85a')
M['bone'] = ramp('#4a4030', '#867a5e', '#c2b694', '#e6dcbc', '#fffbe8')
M['ghost'] = ramp('#4a5a7a', '#7e92b4', '#b4c6e0', '#dce8f6', '#ffffff')
M['troll'] = ramp('#16202a', '#2c3c48', '#4a5e66', '#6e8484', '#9aaca4')
M['pink'] = ramp('#4a1430', '#88305a', '#c45a8a', '#ee8ab4', '#ffc8e0')
M['lav'] = ramp('#2a2048', '#4a3c7a', '#7a68b0', '#a898d8', '#d8ccf6')
M['coffee'] = ramp('#140a06', '#2a160c', '#462614', '#663a20', '#8a5632')
M['frog'] = ramp('#0e2a0a', '#1e4c12', '#347a1c', '#56a82a', '#8ad44a')
M['shell'] = ramp('#3a1a10', '#6a3418', '#a0582a', '#cc8440', '#f0b46a')
M['slug'] = ramp('#3a3420', '#6a6038', '#9e9058', '#c8ba7c', '#ece0a8')
M['fur'] = ramp('#1a140e', '#34281c', '#54422e', '#786046', '#a08462')
M['yeti'] = ramp('#5a6878', '#8a9cb0', '#bccce0', '#e0ecf8', '#ffffff')
M['flame'] = ramp('#5a1008', '#a82a0c', '#e8601a', '#ffa83a', '#fff08a')
M['ink'] = ramp('#140c24', '#24183e', '#3a2a60', '#584488', '#7c66b0')
M['sea'] = ramp('#08242a', '#10424a', '#1c6a70', '#2e9a98', '#5ac8bc')
M['rose'] = ramp('#3a0a1a', '#701830', '#a82a48', '#d84a64', '#f48a94')
M['sky'] = ramp('#1a3a5a', '#2e5e8a', '#4a8cbc', '#7ab8e0', '#b4e0fa')


def walk(p, f, cx, ground, hip, legc, footc, r=2.5, foot=3, far=True):
    """Two legs from the hips to the ground, stepping on frame 1. The far one first."""
    s = f*2 - 1
    if far:
        p.part('far_leg', 2)
        p.limb([(cx - 2, hip, r), (cx - 2 + s, ground - 2, r*.8)], legc)
        p.rect([cx - 4 + s, ground - 2, cx - 1 + s + foot, ground], footc)
    p.part('near_leg', 2)
    p.limb([(cx + 2, hip, r), (cx + 2 - s, ground - 2, r*.8)], legc)
    p.rect([cx - s, ground - 2, cx + 3 - s + foot, ground], footc)


# ---------------------------------------------------------------- bands
def golfer(f):
    """One of the Frisbee Golf Enthusiasts: sun visor, polo shirt, shorts, tall socks, a disc ready to throw."""
    b = f
    p = Sculpt(32, 42)
    p.part('far_arm', 2)
    p.limb([(11, 19 + b, 2), (6, 23 + b, 1.8), (5, 27 + b, 1.6)], 'S')
    p.part('bag', 2)
    p.ell([3, 22, 10, 32], 'B'); p.mark([(4, 24), (9, 24)], 1)
    walk(p, f, 15, 41, 31, 'S', 'W')
    p.part('socks', 1)
    p.rect([12 + (f*2 - 1), 35, 14 + (f*2 - 1), 38], 'W'); p.rect([16 - (f*2 - 1), 35, 18 - (f*2 - 1), 38], 'W')
    p.part('shorts', 3)
    p.poly([(9, 27 + b), (21, 27 + b), (22, 34), (9, 34)], 'C'); p.mark([(15, 29 + b), (15, 34)], -1)
    p.part('body', 4)
    p.ell([8, 15 + b, 22, 30 + b], 'O')
    p.poly([(12, 15 + b), (15, 18 + b), (18, 15 + b)], 'W')    # a collar
    p.mark([(9, 9 + 18 + b), (11, 28 + b)], -1)
    p.line([(10, 16 + b), (18, 26 + b)], 'B')                  # the bag's strap
    p.part('head', 4)
    p.ell([9, 3 + b, 21, 15 + b], 'S')
    p.rect([8, 3 + b, 21, 5 + b], 'T'); p.poly([(18, 4 + b), (26, 6 + b), (26, 7 + b), (18, 6 + b)], 'T')   # sun visor
    p.rect([9, 1 + b, 19, 3 + b], 'H')
    p.ell([16, 7 + b, 19, 10 + b], 'X'); p.pt([(18, 8 + b), (18, 9 + b)], 'K')
    p.mark([(15, 12 + b), (17, 13 + b), (20, 12 + b)], -3)    # a big keen grin
    p.part('near_arm', 2)
    if f:   # winding up for the throw
        p.limb([(17, 19 + b, 2), (12, 22 + b, 1.8), (8, 20 + b, 1.6)], 'S')
        p.part('disc', 1); p.ell([1, 17 + b, 11, 21 + b], 'R'); p.mark([(3, 18 + b), (9, 18 + b)], 2)
    else:
        p.limb([(17, 19, 2), (22, 22, 1.8), (26, 21, 1.6)], 'S')
        p.part('disc', 1); p.ell([23, 18, 33, 22], 'R'); p.mark([(25, 19), (31, 19)], 2)
    return p.render({'S': 'skin3', 'O': 'orange', 'W': 'white', 'C': 'cream', 'B': 'blue', 'T': 'teal', 'H': 'hairb', 'R': 'red'})


def orc(f):
    """One of the Orcs Who Have Got Into Shares: tusks, bowler hat, waistcoat, a ticker tape held up in delight."""
    b = f
    p = Sculpt(40, 46)
    p.part('far_arm', 3)
    p.limb([(11, 21 + b, 3), (7, 27 + b, 2.6), (8, 32 + b, 2.4)], 'G')
    walk(p, f, 16, 45, 34, 'T', 'L', r=3.2, foot=4)
    p.part('body', 6)
    p.ell([6, 17 + b, 26, 38 + b], 'V')
    p.poly([(14, 18 + b), (20, 18 + b), (18, 34 + b), (16, 34 + b)], 'W')
    p.dots([(17, 24 + b), (17, 28 + b), (17, 32 + b)], 3)
    p.mark([(19, 27 + b), (23, 29 + b), (24, 27 + b)], 3)       # watch chain
    p.part('head', 5)
    p.ell([9, 4 + b, 25, 20 + b], 'G')
    p.ell([17, 11 + b, 28, 20 + b], 'G')                        # a heavy jaw
    p.poly([(24, 14 + b), (26, 9 + b), (27, 15 + b)], 'C'); p.poly([(20, 15 + b), (21, 11 + b), (23, 15 + b)], 'C')   # tusks
    p.mark([(18, 8 + b), (24, 9 + b)], -3)
    p.ell([20, 9 + b, 24, 12 + b], 'E'); p.pt([(22, 10 + b)], 'K')
    p.poly([(8, 11 + b), (3, 8 + b), (9, 14 + b)], 'G')         # an ear
    p.part('hat', 3)
    p.ell([6, 4 + b, 24, 8 + b], 'K2'); p.ell([10, -3 + b, 22, 7 + b], 'K2'); p.mark([(11, 3 + b), (21, 3 + b)], 2)
    p.part('near_arm', 3)
    up = -4 if f else 0
    p.limb([(20, 27 + b, 3), (27, 27 + b, 2.6), (32, 22 + b + up, 2.4)], 'G')
    p.part('tape', 1)
    p.poly([(31, 6 + up), (36, 7 + up), (35, 26), (38, 40), (34, 41), (31, 27)], 'P')
    for y in range(10, 38, 4): p.mark([(33, y), (35, y)], -2)
    return p.render({'G': 'orc', 'T': 'navy', 'L': 'leath', 'W': 'white', 'V': 'plum', 'C': 'cream', 'K2': 'soot', 'P': 'paper'})


def medusa(f):
    """One of the Medusas for Better Coffee: snakes for hair, dark spectacles worn as a courtesy,
    a long robe, and a cup of coffee she does not think much of."""
    b = f
    p = Sculpt(30, 46)
    p.part('robe', 4)
    p.poly([(9, 18 + b), (20, 18 + b), (24, 45), (5, 45)], 'R')
    p.mark([(12, 26 + b), (9, 44)], -1); p.mark([(17, 26 + b), (20, 44)], -1)
    p.rect([8, 26 + b, 21, 27 + b], 'Y')
    p.part('head', 4)
    p.ell([8, 5 + b, 20, 18 + b], 'S')
    p.part('snakes', 2)
    for k, (x, y, a) in enumerate(((9, 7, 3.6), (11, 4, 4.2), (15, 3, 4.8), (19, 5, 5.4), (8, 11, 3.2), (20, 9, 5.9))):
        a += .25*(f if k % 2 else -f)
        x1, y1 = x + 6*math.cos(a), y + b + 6*math.sin(a)
        p.limb([(x, y + b, 1.6), ((x + x1)/2 + math.sin(a)*1.5, (y + b + y1)/2, 1.3), (x1, y1, 1.1)], 'N')
        p.pt([(round(x1), round(y1))], 'E')
    p.part('face', 2)
    p.ell([13, 9 + b, 17, 12 + b], 'K'); p.ell([17, 9 + b, 21, 12 + b], 'K'); p.pt([(14, 10 + b), (18, 10 + b)], 'X')   # dark spectacles
    p.mark([(15, 15 + b), (18, 15 + b)], -3)                      # unimpressed
    p.part('near_arm', 2)
    p.limb([(15, 21 + b, 2), (19, 25 + b, 1.8), (23, 24 + b, 1.6)], 'R')
    p.part('cup', 1)
    p.rect([22, 20 + b, 26, 25 + b], 'W'); p.pt([(27, 22 + b)], 'W'); p.rect([22, 20 + b, 26, 20 + b], 'C')
    p.part('steam', 1)
    sx = 24 + f
    p.limb([(sx, 18 + b, .6), (sx - 1, 15 + b, .6), (sx + 1, 12 + b, .6)], 'G')
    return p.render({'R': 'teal', 'Y': 'gold', 'S': 'skin', 'N': 'green', 'W': 'white', 'C': 'coffee', 'G': 'grey'})


def cyclops(f):
    """One of the Cyclops Investment Circle: big, one eye with a monocle, a good suit, a bag of gold to invest."""
    b = f
    p = Sculpt(38, 54)
    p.part('far_arm', 3)
    p.limb([(12, 24 + b, 3.4), (8, 31 + b, 3), (9, 37 + b, 2.8)], 'S')
    walk(p, f, 18, 53, 40, 'N', 'K2', r=3.6, foot=4)
    p.part('body', 7)
    p.ell([6, 19 + b, 30, 44 + b], 'N')
    p.poly([(15, 20 + b), (18, 26 + b), (21, 20 + b)], 'W'); p.poly([(17, 22 + b), (19, 22 + b), (19, 31 + b), (17, 31 + b)], 'R')   # shirt, tie
    p.mark([(14, 21 + b), (16, 36 + b)], -2); p.mark([(22, 21 + b), (20, 36 + b)], -2)
    p.part('head', 6)
    p.ell([9, 2 + b, 29, 22 + b], 'S')
    p.rect([10, 1 + b, 26, 4 + b], 'H')
    p.ell([15, 6 + b, 27, 16 + b], 'X'); p.ell([19, 8 + b, 25, 14 + b], 'B'); p.ell([21, 10 + b, 23, 12 + b], 'K')   # the one eye
    p.part('monocle', 1)
    p.limb([(14, 11 + b, .7), (16, 5 + b, .7), (22, 4 + b, .7), (28, 7 + b, .7), (28, 14 + b, .7), (22, 17 + b, .7), (16, 16 + b, .7), (14, 11 + b, .7)], 'Y')
    p.limb([(15, 16 + b, .5), (13, 24 + b, .5), (16, 28 + b, .5)], 'Y')
    p.mark([(20, 19 + b), (25, 19 + b)], -3)
    p.part('near_arm', 3)
    p.limb([(23, 25 + b, 3.4), (28, 31 + b, 3), (30, 36 + b, 2.8)], 'N')
    p.part('purse', 3)
    p.ell([26, 35 + b, 37, 46 + b], 'L'); p.rect([29, 33 + b, 34, 36 + b], 'L')
    p.dots([(31, 40 + b), (32, 41 + b)], 2); p.pt([(35, 32 + b), (36, 33 + b)], 'Y')
    return p.render({'S': 'skin3', 'N': 'navy', 'W': 'white', 'R': 'red', 'H': 'hairk', 'B': 'teal', 'Y': 'gold', 'L': 'leath', 'K2': 'soot'})


def maker(f):
    """One of the Goblin Craft Circle: goggles up, a leather apron, a glue pot, and a birdhouse nobody asked for."""
    b = f
    p = Sculpt(30, 38)
    p.part('far_arm', 2)
    p.limb([(10, 17 + b, 2), (6, 22 + b, 1.8), (7, 26 + b, 1.6)], 'G')
    p.part('glue', 1)
    p.rect([3, 24 + b, 8, 30 + b], 'W'); p.limb([(6, 24 + b, .6), (7, 20 + b, .6)], 'w')
    walk(p, f, 14, 37, 27, 'G', 'L')
    p.part('body', 4)
    p.ell([7, 14 + b, 20, 29 + b], 'T')
    p.poly([(9, 17 + b), (19, 17 + b), (20, 31 + b), (8, 31 + b)], 'L')    # apron
    p.rect([11, 22 + b, 16, 25 + b], 'l')
    p.part('head', 4)
    p.ell([6, 2 + b, 20, 15 + b], 'G')
    p.limb([(9, 6 + b, 3), (3, 3 + b, 1.8), (-2, 1 + b, .6)], 'G')
    p.limb([(18, 8 + b, 2.4), (23, 10 + b, 1.8), (25, 12 + b, 1)], 'G')
    p.ell([12, 6 + b, 17, 11 + b], 'E'); p.pt([(15, 8 + b), (15, 9 + b)], 'K')
    p.mark([(13, 12 + b), (16, 13 + b), (19, 12 + b)], -3)
    p.part('goggles', 1)
    p.rect([7, 2 + b, 19, 3 + b], 'L'); p.ell([10, 0 + b, 14, 4 + b], 'B'); p.ell([14, 0 + b, 18, 4 + b], 'B')
    p.part('near_arm', 2)
    p.limb([(15, 17 + b, 2), (19, 21 + b, 1.8), (22, 20 + b, 1.6)], 'G')
    p.part('birdhouse', 2)
    p.poly([(20, 14 + b), (25, 9 + b), (30, 14 + b)], 'R'); p.rect([21, 14 + b, 29, 22 + b], 'W2')
    p.ell([24, 16 + b, 26, 18 + b], 'K'); p.dots([(22, 21 + b), (28, 15 + b)], 2)
    p.part('glitter', 1)
    for x, y in ((21 + f*3, 26), (26 - f*2, 28), (2 + f, 33), (28, 31 - f)): p.pt([(x, y)], 'E')
    return p.render({'G': 'goblin', 'L': 'leath', 'l': 'brown', 'T': 'plum', 'W': 'white', 'w': 'white', 'B': 'sky', 'R': 'red', 'W2': 'wood'})


def troll(f):
    """One of the Trolls Reviewing Their Bridge Tolls: big, mossy, half-moon spectacles, a clipboard of fees."""
    b = f
    p = Sculpt(40, 48)
    p.part('far_arm', 4)
    p.limb([(12, 20 + b, 4), (7, 30 + b, 3.6), (6, 39 + b, 3.4)], 't')
    walk(p, f, 19, 47, 38, 'T', 'T', r=4, foot=5)
    p.part('body', 8)
    p.ell([6, 14 + b, 32, 42 + b], 'T')
    p.ell([12, 26 + b, 30, 42 + b], 'B')     # belly
    p.poly([(8, 36 + b), (30, 36 + b), (31, 42 + b), (7, 42 + b)], 'L')   # a loincloth-ish kilt
    for x, y in ((10, 16), (16, 14), (22, 15)): p.ell([x, y + b, x + 5, y + 3 + b], 'N')   # moss on the shoulders
    p.part('head', 5)
    p.ell([16, 2 + b, 34, 20 + b], 'T')
    p.ell([28, 8 + b, 38, 16 + b], 'T')       # a big nose
    p.mark([(20, 6 + b), (28, 7 + b)], -3)
    p.ell([24, 7 + b, 28, 11 + b], 'E'); p.pt([(26, 9 + b)], 'K')
    p.line([(23, 10 + b), (30, 10 + b)], 'Y')  # half-moon spectacles
    p.mark([(26, 17 + b), (32, 17 + b)], -3); p.pt([(28, 18 + b)], 'X')
    p.poly([(16, 4 + b), (12, -2 + b), (19, 3 + b)], 'N'); p.ell([18, 1 + b, 24, 4 + b], 'N')   # mossy scalp
    p.part('near_arm', 4)
    p.limb([(24, 22 + b, 4), (30, 28 + b, 3.4), (34, 26 + b, 3)], 'T')
    p.part('clipboard', 1)
    p.rect([32, 17 + b, 40, 29 + b], 'W2'); p.rect([33, 19 + b, 39, 28 + b], 'P'); p.rect([35, 16 + b, 37, 18 + b], 'M')
    for y in (21, 23, 25): p.mark([(34, y + b), (38, y + b)], -2)
    return p.render({'T': 'troll', 't': 'troll', 'B': 'stone', 'L': 'leath', 'N': 'moss', 'Y': 'gold', 'W2': 'wood', 'P': 'paper', 'M': 'metal'})


def skeleton(f):
    """A member of the Skeleton Book Club, reading this month's book. It has read the first chapter."""
    b = f
    p = Sculpt(26, 42)
    p.part('far_arm', 1)
    p.limb([(9, 17 + b, 1.2), (7, 22 + b, 1), (10, 26 + b, 1)], 'B')
    walk(p, f, 12, 41, 29, 'B', 'B', r=1.4, foot=2)
    p.part('pelvis', 2)
    p.ell([8, 27 + b, 16, 31 + b], 'B')
    p.part('spine', 1)
    p.limb([(12, 16 + b, 1.2), (12, 28 + b, 1.2)], 'B')
    p.part('ribs', 2)
    for k, y in enumerate((17, 20, 23)):
        p.limb([(8 + k*.5, y + b, 1), (12, y - 1 + b, 1), (16 - k*.5, y + b, 1)], 'B')
    p.part('cardigan', 2)
    p.poly([(7, 15 + b), (10, 15 + b), (10, 25 + b), (7, 24 + b)], 'R'); p.poly([(14, 15 + b), (17, 15 + b), (17, 24 + b), (14, 25 + b)], 'R')
    p.part('head', 4)
    p.ell([6, 3 + b, 18, 14 + b], 'B'); p.rect([9, 12 + b, 16, 16 + b], 'B')
    p.ell([9, 7 + b, 12, 10 + b], 'K'); p.ell([13, 7 + b, 16, 10 + b], 'K')
    p.pt([(12, 11 + b), (13, 11 + b)], 'K')
    for x in (10, 12, 14): p.mark([(x, 13 + b), (x, 15 + b)], -2)
    p.part('near_arm', 1)
    p.limb([(14, 17 + b, 1.2), (17, 21 + b, 1), (19, 20 + b, 1)], 'B')
    p.part('book', 2)
    p.poly([(15, 16 + b), (20, 18 + b), (25, 16 + b), (25, 23 + b), (20, 25 + b), (15, 23 + b)], 'P')
    p.mark([(20, 18 + b), (20, 25 + b)], -2)
    p.mark([(16, 19 + b), (19, 20 + b)], -1); p.mark([(21, 20 + b), (24, 19 + b)], -1)
    p.pt([(17, 14 - f), (18, 14 - f)], 'Y')   # a bookmark ribbon, waving
    return p.render({'B': 'bone', 'R': 'red', 'P': 'paper', 'Y': 'gold'})


def gnome(f):
    """One of the Gnomes Who Want the Doorknobs Lower, with a placard showing where the doorknob should be."""
    b = f
    p = Sculpt(26, 34)
    walk(p, f, 11, 33, 26, 'B', 'L', r=2, foot=2)
    p.part('body', 4)
    p.ell([5, 17 + b, 17, 29 + b], 'B')
    p.rect([5, 25 + b, 17, 26 + b], 'L')
    p.part('beard', 3)
    p.poly([(7, 12 + b), (17, 12 + b), (14, 25 + b), (11, 27 + b), (8, 22 + b)], 'W')
    p.mark([(11, 15 + b), (11, 24 + b)], -1)
    p.part('head', 3)
    p.ell([7, 6 + b, 17, 15 + b], 'S')
    p.ell([14, 10 + b, 18, 14 + b], 'S')
    p.pt([(14, 9 + b)], 'K'); p.mark([(12, 7 + b), (15, 8 + b)], -3)   # a determined brow
    p.part('hat', 3)
    p.poly([(6, 8 + b), (18, 8 + b), (10, -6 + b), (8, -8 + b)], 'R'); p.mark([(9, 0 + b), (12, 7 + b)], 1)
    p.part('stick', 1)
    p.limb([(19, 33, .8), (19, 4 + b, .8)], 'w')
    p.part('placard', 2)
    p.rect([14, -2 + b, 26, 8 + b], 'P')
    p.rect([17, 0 + b, 23, 7 + b], 'w'); p.pt([(18, 5 + b)], 'Y')   # a small door with its knob very low
    p.mark([(16, 6 + b), (19, 6 + b)], -2)
    p.part('near_arm', 2)
    p.limb([(13, 19 + b, 1.8), (17, 21 + b, 1.6), (19, 19 + b, 1.4)], 'S')
    return p.render({'B': 'blue', 'L': 'leath', 'W': 'white', 'S': 'skin', 'R': 'red', 'P': 'paper', 'w': 'wood', 'Y': 'gold'})


def ghost(f):
    """One of the Ghosts Who Want Their Deposit Back, holding the original lease. See-through."""
    y = -f
    p = Sculpt(28, 36)
    p.part('shadow', 1)
    p.ell([4, 33, 22, 35], 'K2')
    p.part('sheet', 7)
    p.ell([3, 1 + y, 21, 20 + y], 'G')
    p.poly([(3, 10 + y), (21, 10 + y), (24, 30 + y), (20, 27 + y), (17, 31 + y), (13, 27 + y), (9, 31 + y), (5, 27 + y), (1, 30 + y)], 'G')
    p.ell([11, 7 + y, 14, 11 + y], 'K'); p.ell([16, 7 + y, 19, 11 + y], 'K')
    p.mark([(12, 15 + y), (17, 15 + y)], -3)
    p.mark([(6, 14 + y), (5, 26 + y)], -1); p.mark([(19, 15 + y), (21, 26 + y)], -1)
    p.part('arm', 3)
    p.limb([(16, 16 + y, 2.4), (22, 17 + y, 2)], 'G')
    p.part('lease', 1)
    p.poly([(21, 12 + y), (28, 13 + y), (27, 25 + y), (20, 24 + y)], 'P')
    for k in range(4): p.mark([(22, 15 + k*2 + y), (26, 16 + k*2 + y)], -2)
    p.mark([(22, 22 + y), (24, 21 + y), (26, 23 + y)], -3)   # a signature
    return p.render({'G': 'ghost', 'P': 'paper', 'K2': 'soot'}, alpha=200)


def vampire(f):
    """One of the Vampires With a Timeshare Offer: high collar, cape, a brochure. Waits to be invited in."""
    b = f
    p = Sculpt(30, 48)
    p.part('cape_back', 4)
    p.poly([(6, 14 + b), (18, 14 + b), (22, 46), (2, 46)], 'R')
    walk(p, f, 13, 47, 34, 'K2', 'K2', r=2.2)
    p.part('body', 4)
    p.ell([7, 15 + b, 19, 36 + b], 'K2')
    p.poly([(11, 15 + b), (13, 21 + b), (15, 15 + b)], 'W'); p.pt([(13, 19 + b)], 'R')
    p.part('cape', 4)
    p.poly([(5, 14 + b), (10, 14 + b), (9, 42 + b), (3, 45)], 'N')
    p.part('collar', 2)
    p.poly([(5, 15 + b), (4, 6 + b), (10, 12 + b)], 'N'); p.poly([(17, 12 + b), (22, 6 + b), (21, 15 + b)], 'N')
    p.part('head', 4)
    p.ell([8, 3 + b, 19, 15 + b], 'S')
    p.poly([(8, 7 + b), (10, 2 + b), (14, 4 + b), (19, 2 + b), (19, 6 + b), (14, 5 + b)], 'H')   # slick, with a widow's peak
    p.pt([(16, 8 + b)], 'R'); p.mark([(14, 7 + b), (18, 7 + b)], -3)
    p.mark([(14, 12 + b), (18, 12 + b)], -3); p.pt([(15, 13 + b), (17, 13 + b)], 'X')   # a salesman's smile, two fangs
    p.part('near_arm', 2)
    p.limb([(15, 18 + b, 2), (20, 22 + b, 1.8), (24, 20 + b, 1.6)], 'K2')
    p.part('brochure', 1)
    p.poly([(22, 14 + b), (29, 13 + b), (30, 22 + b), (23, 23 + b)], 'P')
    p.mark([(26, 14 + b), (26, 22 + b)], -2); p.rect([23, 15 + b, 25, 17 + b], 'B'); p.rect([27, 15 + b, 29, 17 + b], 'Y')
    return p.render({'R': 'red', 'K2': 'soot', 'W': 'white', 'N': 'navy', 'S': 'white', 'H': 'hairk', 'P': 'paper', 'B': 'sky', 'Y': 'gold'})


def bard(f):
    """One of the Bards Who Wrote You a Song: feathered cap, doublet, lute. The song is about you."""
    b = f
    p = Sculpt(32, 44)
    p.part('far_arm', 2)
    p.limb([(10, 19 + b, 2), (14, 24 + b, 1.8), (19, 23 + b, 1.6)], 'S')
    walk(p, f, 13, 43, 31, 'Y', 'L', r=2.2)
    p.part('body', 4)
    p.ell([7, 16 + b, 19, 32 + b], 'R'); p.mark([(13, 17 + b), (13, 31 + b)], -2)
    for y in (20, 24, 28): p.mark([(9, y + b), (17, y + b)], 1)
    p.part('head', 4)
    p.ell([8, 4 + b, 18, 16 + b], 'S')
    p.mark([(13, 9 + b), (15, 8 + b)], -3); p.mark([(16, 9 + b), (18, 8 + b)], -3)
    p.ell([15, 12 + b, 18, 15 + b - f], 'K')
    p.part('cap', 3)
    p.ell([6, 2 + b, 20, 7 + b], 'G'); p.limb([(9, 3 + b, 1), (5, -2 + b, .9), (2, -5 + b, .5)], 'W')
    p.part('lute', 3)
    p.ell([13, 22 + b, 23, 32 + b], 'w'); p.ell([17, 25 + b, 19, 27 + b], 'K')
    p.limb([(21, 25 + b, 1.2), (29, 17 + b, 1), (31, 14 + b, 1.4)], 'w')
    p.mark([(18, 27 + b), (29, 16 + b)], 2)
    p.part('near_arm', 2)
    p.limb([(13, 19 + b, 2), (17, 25 + b, 1.8), (19, 28 + b, 1.6)], 'S')
    p.part('note', 1)
    nx, ny = (24, 0) if f else (26, 4)
    p.ell([nx, ny + 5, nx + 3, ny + 8], 'Y'); p.limb([(nx + 3, ny + 7, .5), (nx + 3, ny, .5), (nx + 5, ny + 2, .5)], 'Y')
    return p.render({'S': 'skin2', 'Y': 'gold', 'L': 'leath', 'R': 'teal', 'G': 'green', 'W': 'white', 'w': 'wood'})


def witch(f):
    """One of the Witches Who Heard About a Bake Sale, carrying a pie to enter and a basket to fill."""
    b = f
    p = Sculpt(32, 50)
    p.part('far_arm', 2)
    p.limb([(10, 23 + b, 2), (6, 28 + b, 1.8), (7, 32 + b, 1.6)], 'D')
    p.part('basket', 2)
    p.ell([1, 30 + b, 12, 38 + b], 'w'); p.limb([(2, 32 + b, .7), (6, 26 + b, .7), (11, 32 + b, .7)], 'w')
    for x in (3, 6, 9): p.mark([(x, 32 + b), (x + 1, 37 + b)], -1)
    p.part('hair', 2)
    p.limb([(10, 12 + b, 2), (7, 20 + b, 2.4), (8, 26 + b, 1.4)], 'H')
    p.part('robe', 4)
    p.poly([(9, 20 + b), (19, 20 + b), (23, 49), (5, 49)], 'D'); p.mark([(13, 28 + b), (11, 48)], -1)
    p.part('head', 4)
    p.ell([9, 9 + b, 19, 20 + b], 'S')
    p.ell([17, 13 + b, 21, 17 + b], 'S')
    p.pt([(16, 13 + b)], 'K'); p.mark([(16, 18 + b), (19, 17 + b)], -3)
    p.part('hat', 3)
    p.ell([3, 6 + b, 25, 10 + b], 'D')
    p.poly([(9, 7 + b), (19, 7 + b), (15, -1 + b), (9, -9 + b), (4, -11 + b), (11, -5 + b)], 'D')
    p.rect([9, 4 + b, 19, 5 + b], 'G'); p.rect([13, 3 + b, 15, 6 + b], 'Y')
    p.part('near_arm', 2)
    p.limb([(15, 23 + b, 2), (20, 26 + b, 1.8), (24, 25 + b, 1.6)], 'D')
    p.part('pie', 2)
    p.ell([20, 21 + b, 32, 27 + b], 'O'); p.rect([20, 24 + b, 32, 27 + b], 'O')
    for x in (22, 25, 28): p.mark([(x, 22 + b), (x + 2, 23 + b)], 2)
    p.part('steam', 1)
    p.limb([(26, 19 + b, .6), (25 + f, 15 + b, .6), (27, 12 + b, .6)], 'G2')
    return p.render({'D': 'purple', 'S': 'green', 'H': 'hairr', 'G': 'green', 'Y': 'gold', 'O': 'orange', 'w': 'wood', 'G2': 'grey'})


def pirate(f):
    """One of the Pirates Who Are Lost Inland: tricorn, eyepatch, striped shirt, a sea chart held the wrong way up."""
    b = f
    p = Sculpt(32, 46)
    p.part('far_arm', 2)
    p.limb([(10, 20 + b, 2), (14, 24 + b, 1.8), (20, 22 + b, 1.6)], 'S')
    walk(p, f, 14, 45, 33, 'N', 'L', r=2.4)
    p.part('peg', 1)
    p.part('body', 4)
    p.ell([7, 17 + b, 21, 34 + b], 'W')
    for y in range(19, 34, 3): p.mark([(8, y + b), (20, y + b)], -2)
    p.rect([7, 30 + b, 21, 31 + b], 'R')
    p.part('head', 4)
    p.ell([8, 5 + b, 19, 17 + b], 'S')
    p.limb([(10, 13 + b, 2), (14, 18 + b, 2.4), (18, 15 + b, 2)], 'H')   # beard
    p.line([(12, 9 + b), (19, 8 + b)], 'K'); p.ell([15, 9 + b, 18, 12 + b], 'K')   # eyepatch
    p.mark([(12, 14 + b), (16, 14 + b)], -3)
    p.part('hat', 3)
    p.poly([(4, 7 + b), (13, 1 + b), (23, 6 + b), (13, 5 + b)], 'K2'); p.ell([8, 0 + b, 18, 6 + b], 'K2')
    p.pt([(13, 2 + b)], 'X')
    p.part('chart', 1)
    p.poly([(17, 13 + b), (30, 15 + b), (29, 27 + b), (16, 25 + b)], 'P')
    p.mark([(20, 23 + b), (24, 17 + b), (28, 19 + b)], -3); p.pt([(25, 22 + b)], 'R')   # the X is upside down too
    p.part('near_arm', 2)
    p.limb([(15, 21 + b, 2), (19, 24 + b, 1.8), (22, 25 + b, 1.6)], 'S')
    return p.render({'S': 'skin', 'N': 'navy', 'L': 'leath', 'W': 'white', 'R': 'red', 'H': 'hairr', 'K2': 'soot', 'P': 'paper'})


def dwarf(f):
    """One of the Dwarves Surveying for a Mine: a helmet with a candle, a great beard, a pick and a measuring rod."""
    b = f
    p = Sculpt(32, 36)
    p.part('rod', 1)
    p.limb([(4, 35, .8), (4, 4 + b, .8)], 'Y')
    for y in range(6, 34, 4): p.mark([(4, y + b), (4, y + 2 + b)], -3)
    p.part('far_arm', 3)
    p.limb([(11, 18 + b, 2.6), (7, 18 + b, 2.2), (5, 16 + b, 2)], 'S')
    walk(p, f, 15, 35, 29, 'B', 'L', r=2.8, foot=3)
    p.part('body', 6)
    p.ell([6, 14 + b, 24, 31 + b], 'R')
    p.rect([6, 26 + b, 24, 28 + b], 'L'); p.rect([13, 26 + b, 16, 28 + b], 'Y')
    p.part('beard', 3)
    p.poly([(9, 11 + b), (23, 11 + b), (21, 24 + b), (16, 29 + b), (11, 24 + b)], 'H')
    p.mark([(15, 14 + b), (15, 27 + b)], -1); p.mark([(18, 14 + b), (19, 24 + b)], -1)
    p.part('head', 3)
    p.ell([10, 4 + b, 22, 14 + b], 'S')
    p.ell([19, 8 + b, 24, 13 + b], 'S')
    p.pt([(18, 8 + b)], 'K'); p.mark([(16, 6 + b), (20, 7 + b)], -3)
    p.part('helmet', 3)
    p.ell([8, 1 + b, 23, 9 + b], 'M'); p.rect([8, 6 + b, 23, 7 + b], 'M')
    p.rect([14, -2 + b, 16, 2 + b], 'W'); p.pt([(15, -3 + b), (15, -4 + b)], 'E')   # a candle on the helmet
    p.part('near_arm', 3)
    p.limb([(19, 18 + b, 2.6), (24, 20 + b, 2.2), (26, 18 + b, 2)], 'S')
    p.part('pick', 2)
    p.limb([(26, 26 + b, 1), (26, 8 + b, 1)], 'w')
    p.limb([(20, 10 + b, .8), (26, 7 + b, 1.4), (32, 10 + b, .8)], 'M')
    return p.render({'S': 'skin3', 'B': 'brown', 'L': 'leath', 'R': 'blue', 'H': 'hairr', 'M': 'metal', 'W': 'white', 'Y': 'gold', 'w': 'wood'})


def imp(f):
    """One of the Imps With an Extended Warranty: red, small, bat wings, a grin and a very long contract."""
    b = f
    p = Sculpt(28, 32)
    p.part('far_wing', 2)
    up = -3 if f else 0
    p.poly([(8, 15 + b), (2, 6 + up), (0, 12 + up), (-3, 13 + up), (3, 19 + b)], 'w')
    p.part('tail', 1)
    p.limb([(7, 24, 1.2), (2, 26, 1), (0, 22, .8)], 'R'); p.poly([(-2, 20), (2, 20), (0, 23)], 'R')
    walk(p, f, 11, 31, 25, 'R', 'K2', r=1.8, foot=2)
    p.part('body', 3)
    p.ell([6, 14 + b, 16, 26 + b], 'R')
    p.part('head', 4)
    p.ell([5, 3 + b, 17, 15 + b], 'R')
    p.limb([(8, 5 + b, 1.4), (6, 0 + b, 1), (7, -3 + b, .5)], 'C'); p.limb([(13, 4 + b, 1.4), (14, -1 + b, 1), (16, -3 + b, .5)], 'C')
    p.ell([11, 6 + b, 15, 10 + b], 'E'); p.pt([(13, 8 + b)], 'K')
    p.mark([(9, 12 + b), (12, 13 + b), (16, 11 + b)], -3); p.pt([(11, 12 + b), (14, 12 + b)], 'X')   # a toothy grin
    p.part('near_arm', 2)
    p.limb([(13, 17 + b, 1.6), (17, 19 + b, 1.4), (19, 17 + b, 1.2)], 'R')
    p.part('contract', 1)
    p.poly([(18, 12 + b), (25, 12 + b), (25, 22 + b), (27, 31), (21, 31), (19, 22 + b)], 'P')
    for y in range(14, 30, 3): p.mark([(20, y), (24, y)], -2)
    p.pt([(22, 29), (23, 29)], 'R')
    return p.render({'R': 'red', 'W': 'plum', 'w': 'purple', 'C': 'cream', 'K2': 'soot', 'P': 'paper'})


def elf(f):
    """One of the Elves Who Correct Your Calligraphy: tall, long hair, pointed ears, a quill dipped in red ink."""
    b = f
    p = Sculpt(28, 50)
    p.part('hair_back', 3)
    p.poly([(7, 6 + b), (13, 6 + b), (12, 26 + b), (6, 24 + b)], 'H')
    walk(p, f, 13, 49, 36, 'G', 'L', r=2)
    p.part('body', 4)
    p.poly([(9, 17 + b), (17, 17 + b), (19, 38 + b), (7, 38 + b)], 'G')
    p.rect([8, 26 + b, 18, 27 + b], 'Y'); p.mark([(13, 18 + b), (13, 37 + b)], -1)
    p.part('head', 4)
    p.ell([8, 4 + b, 17, 17 + b], 'S')
    p.limb([(9, 10 + b, 1.2), (5, 6 + b, .8), (3, 3 + b, .5)], 'S')   # a long ear
    p.pt([(14, 9 + b)], 'K'); p.mark([(13, 7 + b), (16, 6 + b)], -3)
    p.mark([(13, 14 + b), (16, 14 + b)], -3)
    p.poly([(7, 4 + b), (12, 1 + b), (17, 3 + b), (16, 6 + b), (10, 5 + b), (8, 9 + b)], 'H')
    p.part('near_arm', 2)
    p.limb([(14, 20 + b, 1.8), (19, 24 + b, 1.6), (22, 21 + b, 1.4)], 'G')
    p.part('page', 1)
    p.poly([(16, 27 + b), (26, 26 + b), (27, 36 + b), (17, 37 + b)], 'P')
    for y in (29, 32, 35): p.mark([(18, y + b), (25, y - 1 + b)], -2)
    p.limb([(19, 30 + b, .5), (24, 31 + b, .5)], 'R'); p.limb([(21, 33 + b, .5), (23, 35 + b, .5)], 'R')   # corrections
    p.part('quill', 1)
    q = 2*f
    p.limb([(22, 21 + b, .6), (26 + q, 12 + b, .8), (28 + q, 6 + b, 1.2)], 'W'); p.pt([(22, 22 + b)], 'R')
    return p.render({'H': 'cream', 'G': 'green', 'L': 'leath', 'Y': 'gold', 'S': 'skin', 'P': 'paper', 'R': 'red', 'W': 'white'})


def banshee(f):
    """One of the Banshees With Good News: a wailing, floating figure, delighted, holding a letter up. See-through."""
    y = -f*2
    p = Sculpt(30, 48)
    p.part('shadow', 1)
    p.ell([6, 46, 22, 48], 'K2')
    p.part('hair', 3)
    for k in range(4):
        p.limb([(10, 6 + y + k*2, 2), (4 - f + k, 14 + y + k*3, 1.6), (1 + k*2, 24 + y + k*2, .8)], 'H')
    p.part('gown', 6)
    p.poly([(9, 14 + y), (19, 14 + y), (22, 34 + y), (17, 44 + y), (14, 38 + y), (11, 44 + y), (6, 34 + y)], 'G')
    p.mark([(12, 20 + y), (11, 38 + y)], -1); p.mark([(17, 20 + y), (18, 36 + y)], -1)
    p.part('head', 4)
    p.ell([9, 3 + y, 19, 15 + y], 'G')
    p.ell([12, 7 + y, 14, 9 + y], 'K'); p.ell([16, 7 + y, 18, 9 + y], 'K')
    p.ell([13, 10 + y, 17, 15 + y], 'K')         # an open mouth, wailing with joy
    p.part('arm', 2)
    p.limb([(16, 17 + y, 1.8), (21, 12 + y, 1.6), (24, 6 + y, 1.4)], 'G')
    p.part('letter', 1)
    p.poly([(21, 0 + y), (29, 0 + y), (29, 6 + y), (21, 6 + y)], 'P'); p.mark([(21, 0 + y), (25, 3 + y), (29, 0 + y)], -2)
    p.pt([(25, 4 + y)], 'R')
    p.part('wail', 1)
    for k in range(2 + f):
        p.mark([(20 + k*2, 11 + y - k), (21 + k*2, 13 + y), (20 + k*2, 15 + y + k)], 2)
    return p.render({'H': 'ghost', 'G': 'ghost', 'P': 'paper', 'R': 'red', 'K2': 'soot'}, alpha=205)


def hooves(p, f, legs, ch, far_ch, r=1.8):
    """Four legs (x at the body, y at the body, foot y) trotting: diagonal pairs swap on frame 1."""
    for k, (x, y, g) in enumerate(legs):
        s = (f*2 - 1)*(1 if k in (0, 3) else -1)
        p.part('far_legs' if k < 2 else 'near_legs', 2)
        c = far_ch if k < 2 else ch
        p.limb([(x, y, r + .6), (x + s, y + (g - y)*.55, r), (x + s*1.5, g - 2, r*.8)], c)
        p.rect([x + s*1.5 - 1.5, g - 2, x + s*1.5 + 1.5, g], 'K2')


def unicorn(f):
    """One of the Unicorns With Notes on the Puppet Show: white, a rainbow mane, a horn,
    and a placard held in the teeth. They are not that sparkly, they would like it known."""
    b = f
    p = Sculpt(42, 40)
    p.part('tail', 2)
    for k, c in enumerate('RYB'):
        p.limb([(9, 18 + k, 1.6), (4, 22 + k*2, 1.4), (3 - f, 28 + k*2, .8)], c)
    hooves(p, f, [(13, 24, 39), (27, 24, 39), (11, 24, 39), (29, 24, 39)], 'W', 'w')
    p.part('body', 6)
    p.ell([7, 14 + b, 34, 29 + b], 'W')
    p.part('neck', 4)
    p.limb([(29, 20 + b, 5), (32, 12 + b, 4), (34, 7 + b, 3.6)], 'W')
    p.part('mane', 2)
    for k, c in enumerate('RYBU'):
        p.limb([(32 - k*.5, 2 + b + k*3, 1.5), (29 - k*.5, 5 + b + k*3, 1.3), (28 - k*.5, 8 + b + k*3, .7)], c)
    p.part('head', 4)
    p.ell([31, 2 + b, 40, 11 + b], 'W'); p.ell([35, 6 + b, 43, 13 + b], 'W')   # a long face
    p.pt([(37, 6 + b)], 'K'); p.mark([(35, 4 + b), (38, 5 + b)], -3)          # a cross brow
    p.poly([(31, 3 + b), (32, -1 + b), (34, 3 + b)], 'W')                       # ear
    p.part('horn', 1)
    p.limb([(36, 2 + b, 1.4), (39, -5 + b, 1), (41, -10 + b, .4)], 'Y')
    p.mark([(37, 0 + b), (39, -1 + b)], -2); p.mark([(38, -4 + b), (40, -5 + b)], -2)
    p.part('placard', 1)
    p.limb([(42, 12 + b, .7), (46, 2 + b, .7)], 'w2')
    p.rect([42, -8 + b, 52, 2 + b], 'P'); p.limb([(44, -5 + b, .5), (50, -1 + b, .5)], 'R'); p.limb([(44, -1 + b, .5), (50, -5 + b, .5)], 'R')   # a crossed-out star
    return p.render({'W': 'white', 'w': 'white', 'R': 'red', 'Y': 'gold', 'B': 'sky', 'U': 'purple', 'P': 'paper', 'w2': 'wood', 'K2': 'stone'})


def mimic(f):
    """One of the Mimics Posing as Furniture: a treasure chest on little legs, lid up, tongue out, trying to look like a chest."""
    o = 4 if f else 0
    p = Sculpt(30, 28)
    p.part('legs', 1)
    for x in (6, 22): p.limb([(x, 22, 1.4), (x - 1 + f, 27, 1)], 'w')
    p.part('box', 4)
    p.rect([3, 13, 27, 24], 'W')
    for x in (4, 26): p.rect([x - 1, 13, x + 1, 24], 'Y')
    p.rect([3, 18, 27, 19], 'Y'); p.rect([13, 16, 17, 20], 'Y'); p.pt([(15, 18)], 'K')
    p.part('inside', 2)
    p.poly([(4, 13), (26, 13), (26, 10 - o), (4, 6 - o)], 'K')
    for x in range(6, 26, 3): p.poly([(x, 13), (x + 1.5, 10), (x + 3, 13)], 'X')
    p.part('tongue', 2)
    p.limb([(16, 12, 2), (24, 11 - o//2, 1.8), (28, 14 + f*2, 1.4)], 'R')
    p.part('lid', 4)
    p.poly([(2, 7 - o), (27, 10 - o), (27, 7 - o - 3), (2, 2 - o - 3)], 'W')
    for x in (3, 26): p.limb([(x, 3 - o - (0 if x < 10 else -3), 1), (x, 7 - o + (0 if x < 10 else 3), 1)], 'Y')
    p.ell([8, -1 - o, 12, 3 - o], 'X'); p.pt([(10, 1 - o)], 'K')   # one eye on the lid, looking innocent
    return p.render({'W': 'wood', 'w': 'wood', 'Y': 'gold', 'R': 'rose'})


def merfolk(f):
    """One of the Merfolk Asking About Ramps: upright on a curled tail, holding a plan of the tower with the ramps drawn in."""
    b = f
    p = Sculpt(30, 42)
    p.part('tail', 5)
    p.limb([(13, 24 + b, 5), (14, 32, 5), (18, 38, 4), (25, 39, 2.6), (28, 36, 1.6)], 'T')
    p.poly([(27, 37), (31, 31 - f), (30, 38), (31, 42 + f)], 'F')
    p.scales([9, 26, 22, 40], -1, 4, 3)
    p.part('body', 4)
    p.ell([7, 13 + b, 19, 27 + b], 'S')
    p.ell([8, 15 + b, 18, 21 + b], 'T')
    p.part('hair_back', 2)
    p.limb([(9, 6 + b, 2.4), (6, 14 + b, 2.2), (6, 22 + b, 1.2)], 'H')
    p.part('head', 4)
    p.ell([8, 2 + b, 18, 13 + b], 'S')
    p.poly([(8, 5 + b), (12, 1 + b), (18, 3 + b), (17, 6 + b), (11, 5 + b)], 'H')
    p.pt([(15, 7 + b)], 'K'); p.mark([(14, 10 + b), (17, 10 + b)], -3)
    p.poly([(9, 7 + b), (5, 5 + b), (8, 10 + b)], 'F')   # a fin for an ear
    p.part('near_arm', 2)
    p.limb([(14, 17 + b, 1.8), (19, 20 + b, 1.6), (22, 18 + b, 1.4)], 'S')
    p.part('plan', 1)
    p.poly([(19, 9 + b), (29, 9 + b), (29, 21 + b), (19, 21 + b)], 'P')
    p.rect([22, 11 + b, 26, 20 + b], 'w'); p.limb([(20, 20 + b, .5), (28, 12 + b, .5)], 'B')   # a tower, and a ramp
    return p.render({'T': 'sea', 'F': 'teal', 'S': 'skin2', 'H': 'hairk', 'P': 'paper', 'w': 'stone', 'B': 'blue'})


def fairy(f):
    """One of the Tooth Fairies on Strike: tiny, hovering, a picket sign and a very large tooth."""
    y = -2*f
    p = Sculpt(26, 34)
    p.part('shadow', 1)
    p.ell([7, 31, 17, 33], 'K2')
    p.part('far_wing', 2)
    p.ell([1, 2 + y, 10, 12 + y], 'w')
    p.part('body', 3)
    p.poly([(9, 12 + y), (14, 12 + y), (16, 22 + y), (7, 22 + y)], 'P')
    p.limb([(10, 22 + y, 1), (9, 27 + y, .8)], 'S'); p.limb([(13, 22 + y, 1), (14, 26 + y, .8)], 'S')
    p.part('head', 3)
    p.ell([8, 4 + y, 15, 12 + y], 'S')
    p.poly([(7, 6 + y), (11, 2 + y), (16, 5 + y), (15, 7 + y), (9, 6 + y)], 'H')
    p.pt([(13, 8 + y)], 'K'); p.mark([(12, 10 + y), (14, 10 + y)], -3)
    p.part('near_wing', 2)
    p.ell([3, 9 + y, 11, 17 + y], 'W')
    p.part('tooth', 2)
    p.ell([-1, 16 + y, 7, 23 + y], 'X2'); p.limb([(1, 22 + y, 1.4), (1, 26 + y, .8)], 'X2'); p.limb([(5, 22 + y, 1.4), (5, 26 + y, .8)], 'X2')
    p.part('sign', 1)
    p.limb([(16, 26 + y, .6), (19, 4 + y, .6)], 'w2')
    p.rect([15, -4 + y, 26, 4 + y], 'P2'); p.mark([(16, -2 + y), (25, -2 + y)], -3); p.mark([(17, 1 + y), (24, 1 + y)], -3)
    p.part('arm', 1)
    p.limb([(13, 14 + y, 1), (17, 15 + y, .8)], 'S')
    p.part('sparkle', 1)
    for x, yy in ((3 + f*2, 28), (20, 9 - f), (8 - f, 0)): p.pt([(x, yy + y)], 'E')
    return p.render({'P': 'pink', 'S': 'skin', 'H': 'gold', 'W': 'ghost', 'w': 'ghost', 'X2': 'white', 'w2': 'wood', 'P2': 'paper', 'K2': 'soot'}, alpha=235)


def snail(f):
    """One of the Snail Post: a large snail in a postal cap with a satchel, delivering a letter for the people before you."""
    s = f
    p = Sculpt(42, 32)
    p.part('foot', 4)
    p.limb([(4, 28, 2.5), (20, 28, 3.6), (32 + s, 27, 3.6), (36 + s, 22, 3.4), (38 + s, 14, 3.2)], 'S')
    p.part('shell', 8)
    p.ell([5, 4, 29, 28], 'H')
    for k, r in enumerate((10, 6.5, 3)):
        p.limb([(17 + math.cos(a)*r, 16 + math.sin(a)*r, .6) for a in [i*.4 for i in range(16)]], 'H')
        p.mark([(17 + math.cos(a)*r, 16 + math.sin(a)*r) for a in [i*.35 for i in range(18)]], -2)
    p.part('satchel', 2)
    p.rect([22, 18, 30, 26], 'L'); p.rect([22, 18, 30, 20], 'l'); p.line([(24, 12), (29, 18)], 'l')
    p.poly([(25, 15), (31, 15), (31, 19), (25, 19)], 'P')   # a letter sticking out
    p.part('head', 3)
    p.ell([34 + s, 8, 42 + s, 18], 'S')
    p.limb([(37 + s, 9, .8), (36 + s, 2, .7)], 'S'); p.ell([34 + s, 0, 38 + s, 4], 'S')
    p.limb([(40 + s, 9, .8), (42 + s, 3, .7)], 'S'); p.ell([40 + s, 1, 44 + s, 5], 'S')
    p.pt([(36 + s, 2), (42 + s, 3)], 'K')
    p.mark([(38 + s, 15), (41 + s, 14)], -3)
    p.part('cap', 2)
    p.rect([33 + s, 6, 41 + s, 9], 'B'); p.rect([39 + s, 8, 44 + s, 9], 'B'); p.pt([(37 + s, 7)], 'Y')
    return p.render({'S': 'slug', 'H': 'shell', 'L': 'leath', 'l': 'brown', 'P': 'paper', 'B': 'navy', 'Y': 'gold'})


def centaur(f):
    """One of the Centaurs Who Want You to Take Up Running: a sweatband, very good posture, jogging on the spot."""
    b = f
    p = Sculpt(42, 50)
    p.part('tail', 2)
    p.limb([(7, 30, 2), (2, 34 + f, 2), (1, 42 + f, .8)], 'H')
    hooves(p, f, [(12, 36, 49), (28, 36, 49), (10, 36, 49), (30, 36, 49)], 'B', 'b')
    p.part('horse', 6)
    p.ell([5, 26 + b, 34, 41 + b], 'B')
    p.part('torso', 4)
    p.limb([(29, 30 + b, 5), (30, 22 + b, 4.6), (30, 15 + b, 4.4)], 'S')
    p.ell([26, 16 + b, 35, 24 + b], 'T')   # a vest
    p.part('far_arm', 2)
    p.limb([(27, 17 + b, 1.8), (24, 22 + b, 1.6), (27, 25 + b, 1.4)], 'S')
    p.part('head', 4)
    p.ell([26, 3 + b, 36, 14 + b], 'S')
    p.limb([(27, 5 + b, 1.6), (24, 10 + b, 1.6), (25, 15 + b, 1)], 'H')
    p.rect([26, 4 + b, 36, 6 + b], 'R')   # sweatband
    p.pt([(33, 8 + b)], 'K'); p.mark([(31, 11 + b), (33, 12 + b), (35, 11 + b)], -3)   # a relentless smile
    p.part('near_arm', 2)
    sw = 3 if f else -3
    p.limb([(32, 18 + b, 1.8), (36, 22 + b + sw, 1.6), (39, 18 + b + sw, 1.4)], 'S')
    p.part('sweat', 1)
    p.pt([(37, 4 - f), (38, 6 - f)], 'B2')
    return p.render({'B': 'brown', 'b': 'brown_far', 'H': 'hairb', 'S': 'skin3', 'T': 'orange', 'R': 'red', 'B2': 'sky', 'K2': 'soot'})


def gargoyle(f):
    """One of the Gargoyles Wanting a Better Ledge: stone, crouched, stubby wings, holding a measuring tape."""
    b = f
    p = Sculpt(32, 34)
    p.part('far_wing', 2)
    p.wing((12, 12 + b), [(8, 0 - f*2), (2, 0 - f*2), (-2, 8 - f), (2, 16)], 'g')
    p.part('legs', 3)
    p.ell([5, 20, 17, 32], 'G'); p.rect([3, 30, 12, 33], 'G'); p.ell([12, 21, 24, 32], 'G'); p.rect([14, 30, 24, 33], 'G')
    p.dots([(5, 32), (8, 32), (16, 32), (19, 32), (22, 32)], -2)
    p.part('body', 5)
    p.ell([6, 10 + b, 22, 27 + b], 'G')
    p.part('head', 4)
    p.ell([12, 1 + b, 26, 14 + b], 'G')
    p.poly([(14, 3 + b), (12, -4 + b), (17, 2 + b)], 'G'); p.poly([(21, 2 + b), (23, -4 + b), (24, 4 + b)], 'G')   # horns
    p.ell([21, 6 + b, 28, 13 + b], 'G')   # snout
    p.ell([18, 4 + b, 22, 8 + b], 'E'); p.pt([(20, 6 + b)], 'K')
    p.mark([(21, 11 + b), (27, 11 + b)], -3); p.pt([(23, 12 + b)], 'X')
    p.mark([(14, 9 + b), (18, 12 + b)], -1)   # a crack
    p.part('arm', 2)
    p.limb([(16, 15 + b, 2), (22, 18 + b, 1.8), (26, 18 + b, 1.6)], 'G')
    p.part('tape', 1)
    p.ell([24, 15 + b, 31, 22 + b], 'Y'); p.ell([26, 17 + b, 29, 20 + b], 'Y'); p.pt([(27, 18 + b)], 'K')
    p.limb([(31, 20 + b, .6), (33, 28, .6), (30, 33, .6)], 'Y')
    for y in (23, 26, 29): p.mark([(32, y), (33, y)], -3)
    return p.render({'G': 'stone', 'g': 'stone', 'Y': 'gold'})


def frog(f):
    """One of the Frogs Who Are All Princes: small, green, a little crown, lips puckered and hopeful."""
    h = -3 if f else 0
    p = Sculpt(22, 20)
    p.part('far_leg', 2)
    p.limb([(6, 15 + h, 2.4), (3, 18 + h//2, 1.6), (6, 19, 1)], 'g')
    p.part('body', 5)
    p.ell([2, 6 + h, 18, 18 + h], 'G')
    p.ell([7, 11 + h, 18, 18 + h], 'B')
    p.part('eyes', 3)
    p.ell([5, 2 + h, 11, 8 + h], 'G'); p.ell([12, 2 + h, 18, 8 + h], 'G')
    p.ell([7, 3 + h, 10, 6 + h], 'X'); p.ell([13, 3 + h, 16, 6 + h], 'X'); p.pt([(9, 5 + h), (15, 5 + h)], 'K')
    p.part('lips', 1)
    p.ell([16, 9 + h, 20, 13 + h], 'R')
    p.part('crown', 1)
    p.poly([(8, 2 + h), (8, -2 + h), (10, 0 + h), (12, -3 + h), (14, 0 + h), (16, -2 + h), (16, 2 + h)], 'Y')
    p.pt([(12, 0 + h)], 'R')
    p.part('near_leg', 3)
    p.limb([(10, 16 + h, 2.6), (6, 19 + h//2, 1.8), (10, 19, 1.2)], 'G')
    p.limb([(16, 15 + h, 1.4), (18, 19, 1)], 'G')
    return p.render({'G': 'frog', 'g': 'frog', 'B': 'moss', 'R': 'rose', 'Y': 'gold'})


def werewolf(f):
    """One of the Werewolves Who Would Like a Walk: shaggy, hunched, tail wagging, holding its own lead."""
    b = f
    p = Sculpt(34, 44)
    p.part('tail', 3)
    wag = 4 if f else -2
    p.limb([(8, 28, 3), (3, 24 + wag, 2.6), (1, 18 + wag, 1.4)], 'F')
    walk(p, f, 15, 43, 32, 'F', 'f', r=3, foot=4)
    p.part('far_arm', 3)
    p.limb([(12, 19 + b, 2.6), (9, 26 + b, 2.2), (10, 31 + b, 2)], 'f')
    p.part('body', 6)
    p.ell([7, 14 + b, 25, 36 + b], 'F')
    p.ell([13, 18 + b, 25, 34 + b], 'C')
    for x, y in ((9, 16), (12, 14), (16, 13)): p.poly([(x, y + b), (x - 2, y - 3 + b), (x + 3, y + b)], 'F')   # shaggy shoulders
    p.part('head', 5)
    p.ell([14, 4 + b, 28, 17 + b], 'F')
    p.ell([24, 9 + b, 33, 16 + b], 'F')   # muzzle
    p.poly([(16, 6 + b), (15, -2 + b), (20, 4 + b)], 'F'); p.poly([(21, 5 + b), (23, -2 + b), (25, 6 + b)], 'F')   # ears
    p.pt([(32, 10 + b)], 'K'); p.ell([22, 7 + b, 26, 10 + b], 'E'); p.pt([(24, 8 + b)], 'K')
    p.limb([(29, 16 + b, 1.2), (30, 19 + b, 1)], 'R')   # tongue out
    p.part('near_arm', 3)
    p.limb([(20, 20 + b, 2.6), (24, 25 + b, 2.2), (28, 23 + b, 2)], 'F')
    p.part('lead', 1)
    p.limb([(28, 22 + b, .6), (31, 28, .6), (30, 35, .6), (27, 39 - f, .6)], 'R2')
    p.ell([24, 37 - f, 29, 41 - f], 'R2')
    return p.render({'F': 'fur', 'f': 'fur', 'C': 'cream', 'R': 'rose', 'R2': 'red'})


# ---------------------------------------------------------------- lone beasts
def pegasus(f):
    """A Pegasus Looking for Its Rider: a white winged horse, an empty saddle, reins trailing, looking about anxiously."""
    up = -10 if f else 0
    p = Sculpt(104, 84)
    p.part('far_wing', 2)
    p.feathers([(48, 34), (40, 12 + up), (28, 0 + up), (14, -6 + up)], (-.7, 1), 'q', 6, 22)
    p.part('tail', 3)
    p.limb([(16, 40, 4), (8, 46, 4), (4, 58, 3), (6, 68 + f, 1.5)], 'H')
    for k in (-2, 2): p.mark([(8 + k, 46), (5 + k, 64)], -1)
    for k, (x, g) in enumerate(((26, 83), (66, 83))):
        s = 2*f - 1
        p.part('far_legs', 4)
        p.limb([(x, 54, 5), (x + 2*s, 66, 3.4), (x + 3*s, 76, 3), (x + 3*s, 80, 3.2)], 'w')
        p.rect([x + 3*s - 3, 79, x + 3*s + 3, 83], 'K2')
    p.part('body', 10)
    p.ell([14, 32, 78, 62], 'W')
    p.mark([(24, 56), (70, 58)], -1)
    p.part('saddle', 3)
    p.poly([(36, 32), (54, 32), (56, 44), (34, 44)], 'L'); p.limb([(34, 33, 2), (38, 29, 1.6)], 'L'); p.limb([(54, 33, 2), (57, 30, 1.6)], 'L')
    p.rect([44, 44, 46, 56], 'l'); p.rect([42, 56, 48, 59], 'M')   # an empty stirrup
    p.part('neck', 7)
    p.limb([(70, 42, 9), (78, 28, 8), (82, 16, 7)], 'W')
    p.part('mane', 3)
    for k in range(5): p.limb([(74 - k, 8 + k*6, 2.2), (70 - k, 12 + k*6, 2), (67 - k + f, 18 + k*6, 1)], 'H')
    p.part('head', 6)
    p.ell([76, 4, 94, 22], 'W'); p.poly([(86, 10), (102, 18), (102, 26), (86, 26)], 'W')   # a long face
    p.ell([96, 20, 100, 24], 'K2')
    p.poly([(78, 6), (80, -4), (84, 5)], 'W'); p.poly([(84, 6), (88, -3), (90, 7)], 'W')   # ears up, alert
    p.ell([86, 8, 92, 14], 'X'); p.ell([88, 9, 91, 13], 'K'); p.pt([(88, 9)], 'X')
    p.mark([(84, 6), (92, 9)], -3)           # an anxious brow
    p.part('bridle', 1)
    p.limb([(88, 20, .7), (100, 20, .7)], 'L')
    p.limb([(98, 22, .7), (90, 36, .7), (80, 48, .7), (74, 50, .7)], 'L')   # the reins, hanging loose
    for k, (x, g) in enumerate(((32, 83), (72, 83))):
        s = 1 - 2*f
        p.part('near_legs', 4)
        p.limb([(x, 52, 6), (x + 2*s, 66, 3.6), (x + 3*s, 76, 3.2), (x + 3*s, 80, 3.4)], 'W')
        p.rect([x + 3*s - 3, 79, x + 3*s + 3, 83], 'K2')
    p.part('near_wing', 2)
    p.feathers([(46, 38), (38, 16 + up), (24, 4 + up), (8, -2 + up)], (-.8, 1), 'Q', 8, 26)
    return p.render({'W': 'white', 'w': 'white', 'H': 'sky', 'L': 'leath', 'l': 'leath', 'M': 'metal', 'Q': 'white', 'q': 'ghost', 'K2': 'stone'})


def kraken(f):
    """A Kraken Asking for Directions: up from the lake, mostly tentacles, holding a map the wrong way round."""
    p = Sculpt(110, 84)
    def tent(pts, ch, curl=1):
        n = len(pts)
        p.limb([(x, y, max(1, 7 - i*6/n)) for i, (x, y) in enumerate(pts)], ch)
        for i, (x, y) in enumerate(pts[1:-1]):
            if i % 2 == 0: p.ell([x - 1.5, y + 2, x + 1.5, y + 5], 'C')
    s = 3 if f else -3
    p.part('far_tents', 4)
    tent([(36, 60), (20, 70), (8, 78), (-2, 76 + s), (-4, 68 + s)], 't')
    tent([(70, 60), (84, 70), (96, 80), (106, 78 - s), (108, 70 - s)], 't')
    p.part('head', 14)
    p.ell([28, 2, 82, 62], 'T')
    p.ell([36, 36, 76, 70], 'T')
    for x, y in ((40, 14), (54, 8), (66, 18), (46, 28), (70, 34)): p.ell([x, y, x + 5, y + 4], 'S')   # spots
    p.ell([42, 30, 54, 42], 'X'); p.ell([60, 30, 72, 42], 'X')
    p.ell([45, 34, 51, 40], 'K'); p.ell([63, 34, 69, 40], 'K'); p.pt([(46, 35), (64, 35)], 'X')
    p.mark([(42, 28), (52, 30)], -3); p.mark([(62, 30), (72, 27)], -3)   # puzzled
    p.mark([(52, 52), (56, 50), (60, 52)], -3)
    p.part('near_tents', 5)
    tent([(40, 66), (34, 76), (24, 82), (14, 83)], 'T')
    tent([(56, 68), (56, 78), (62, 83), (72, 83)], 'T')
    tent([(70, 64), (80, 74), (92, 82), (100, 83)], 'T')
    tent([(30, 56), (18, 50), (12, 40), (14, 30 + s)], 'T')
    p.part('map_arm', 4)
    tent([(76, 54), (90, 48), (98, 38), (100, 28)], 'T')
    p.part('map', 2)
    p.poly([(88, 6), (110, 10), (108, 32), (86, 28)], 'P')
    p.mark([(92, 12), (96, 20), (104, 16), (106, 26)], -3); p.ell([90, 20, 96, 26], 'B')   # a lake, upside down
    p.pt([(102, 22)], 'R')
    return p.render({'T': 'plum', 't': 'purple', 'S': 'rose', 'C': 'pink', 'P': 'paper', 'B': 'sky', 'R': 'red'})


def sphinx(f):
    """A Sphinx With One More Riddle: a lion lying with its forepaws out and its chest up, wings folded
    along its back, a striped headdress framing a smug face, and the riddle on a scroll under one paw."""
    p = Sculpt(112, 76)
    t = 2 if f else 0
    # tail, curled up over the haunch, its tuft twitching
    p.part('tail', 3)
    p.limb([(16, 62, 3.4), (6, 60, 2.6), (2, 50, 2.2), (6, 42 - t, 1.8)], 'L')
    p.ell([3, 35 - t, 13, 44 - t], 'H')
    # far foreleg, stretched out along the ground
    p.part('far_fore', 4)
    p.limb([(64, 60, 6), (82, 66, 5), (96, 68, 4.4)], 'l')
    p.ell([90, 64, 104, 73], 'l')
    # body lying down
    p.part('body', 12)
    p.ell([10, 36, 76, 74], 'L')
    p.mark([(22, 70), (66, 72)], -1)
    # the haunch, hind paw tucked forward under it
    p.part('haunch', 9)
    p.ell([12, 42, 46, 74], 'L')
    p.ell([36, 66, 56, 75], 'L'); p.dots([(46, 73), (50, 73), (54, 73)], -2)
    p.mark([(20, 48), (32, 46)], 1)
    # wings folded along the back, pointing back over the tail
    p.part('wing', 3)
    p.feathers([(62, 34), (48, 30), (32, 30), (18, 34)], (-.25, 1), 'G', 4, 12, 2.2, 3)
    # chest held up, a mane-ish ruff under the headdress
    p.part('chest', 8)
    p.ell([56, 24, 88, 66], 'L')
    for y in (44, 50, 56): p.mark([(64, y), (70, y + 2), (78, y)], -1)
    # the headdress: a striped cloth behind the face, its two lappets hanging down onto the chest
    p.part('nemes', 4)
    p.poly([(64, 2), (92, 2), (98, 26), (96, 48), (88, 48), (88, 30), (68, 30), (68, 48), (60, 48), (58, 26)], 'B')
    for y in range(4, 48, 4):
        p.mark([(58, y), (67, y)], 3); p.mark([(89, y), (98, y)], 3)
    # the face, in front of the cloth
    p.part('face', 5)
    p.ell([67, 6, 89, 34], 'S')
    p.rect([66, 5, 90, 9], 'Y')                                 # gold brow band
    p.ell([76, 0, 80, 5], 'Y'); p.pt([(78, 1)], 'R')           # the little cobra on the band
    p.mark([(70, 15), (75, 14), (77, 16)], -3); p.mark([(80, 16), (82, 14), (87, 15)], -3)   # kohl lines, eyes half shut
    p.pt([(74, 16), (84, 16)], 'K')
    p.mark([(78, 18), (79, 24), (77, 25)], -2)                  # nose
    p.mark([(73, 28), (78, 30), (84, 27)], -3)                  # a pleased little smile
    p.part('beard', 2)
    p.limb([(78, 33, 2), (78, 40, 2.2), (78, 43, 1.6)], 'Y')
    for y in (36, 39, 42): p.mark([(77, y), (79, y)], -2)
    # near foreleg and the scroll under its paw
    p.part('near_fore', 5)
    p.limb([(66, 54, 7), (78, 62, 6), (92, 66, 5)], 'L')
    p.ell([88, 60 + (f and -2), 102, 70 + (f and -2)], 'L'); p.dots([(94, 68 + (f and -2)), (98, 68 + (f and -2))], -2)
    # the riddle, unrolled from under the paw
    p.part('scroll', 2)
    p.rect([98, 64, 110, 73], 'P'); p.ell([106, 63, 113, 74], 'P')
    for x in (101, 104): p.mark([(x, 66), (x, 71)], -2)
    p.pt([(108, 68)], 'R')
    return p.render({'L': 'gold', 'l': 'gold_far', 'H': 'brown', 'S': 'skin2', 'B': 'blue', 'Y': 'gold', 'G': 'cream', 'P': 'paper', 'R': 'red'})


def minotaur(f):
    """A Minotaur Between Mazes: a bull-headed giant carrying a packing crate and a ball of string, looking for somewhere to live."""
    b = f*2
    p = Sculpt(80, 96)
    p.part('far_arm', 5)
    p.limb([(26, 36 + b, 6), (18, 48 + b, 5), (20, 58 + b, 4.6)], 'f')
    for k, x0 in enumerate((32, 46)):
        s = (2*f - 1)*(1 if k == 0 else -1)
        p.part('far_leg' if k == 0 else 'near_leg', 5)
        p.limb([(x0, 66, 7), (x0 + s*2, 80, 5.4), (x0 + s*3, 90, 4.6)], 'F' if k else 'f')
        p.poly([(x0 + s*3 - 6, 89), (x0 + s*3 + 6, 89), (x0 + s*3 + 7, 95), (x0 + s*3 - 7, 95)], 'K2')
        p.mark([(x0 + s*3, 89), (x0 + s*3, 95)], -3)   # cloven hooves
    p.part('kilt', 4)
    p.poly([(24, 60 + b), (56, 60 + b), (60, 76 + b), (20, 76 + b)], 'L')
    for x in range(26, 58, 6): p.mark([(x, 62 + b), (x - 1, 75 + b)], -1)
    p.part('body', 10)
    p.ell([18, 28 + b, 60, 66 + b], 'F')
    p.mark([(38, 34 + b), (38, 50 + b)], -1); p.mark([(28, 42 + b), (36, 46 + b)], -1); p.mark([(40, 46 + b), (50, 42 + b)], -1)
    p.part('head', 8)
    p.ell([34, 6 + b, 62, 34 + b], 'F')
    p.ell([52, 16 + b, 72, 34 + b], 'C')     # muzzle
    p.ell([60, 22 + b, 64, 26 + b], 'K'); p.ell([66, 22 + b, 70, 26 + b], 'K')
    p.limb([(62, 30 + b, 1), (66, 34 + b, 1.2), (70, 30 + b, 1)], 'Y')    # a nose ring
    p.ell([48, 12 + b, 56, 20 + b], 'X'); p.pt([(53, 15 + b), (53, 16 + b)], 'K')
    p.mark([(46, 10 + b), (56, 13 + b)], -3)   # a weary brow
    p.part('horns', 3)
    p.limb([(40, 10 + b, 3), (30, 4 + b, 2.4), (26, -6 + b, 1.2)], 'H')
    p.limb([(54, 8 + b, 3), (60, 0 + b, 2.4), (58, -8 + b, 1.2)], 'H')
    p.poly([(36, 16 + b), (26, 14 + b), (34, 22 + b)], 'F')
    p.part('crate', 4)
    p.rect([46, 38 + b, 78, 62 + b], 'W')
    p.mark([(46, 50 + b), (78, 50 + b)], -2); p.mark([(62, 38 + b), (62, 62 + b)], -2)
    p.mark([(48, 40 + b), (76, 60 + b)], -1)
    p.ell([66, 26 + b, 78, 38 + b], 'R'); p.mark([(68, 30 + b), (76, 34 + b)], 2); p.mark([(68, 34 + b), (75, 28 + b)], -2)   # the ball of string
    p.limb([(66, 34 + b, .5), (60, 46 + b, .5), (64, 70, .5), (72, 94, .5)], 'R')                                            # trailing all the way back
    p.part('near_arm', 5)
    p.limb([(44, 38 + b, 6), (54, 50 + b, 5), (50, 60 + b, 4.6)], 'F')
    p.ell([44, 54 + b, 56, 64 + b], 'F')
    return p.render({'F': 'brown', 'f': 'brown_far', 'C': 'fur', 'H': 'cream', 'L': 'leath', 'W': 'wood', 'R': 'red', 'Y': 'gold', 'K2': 'soot'})


def hydra(f):
    """A Hydra Deciding on Lunch: one body, five heads, no agreement. One holds a menu."""
    p = Sculpt(112, 86)
    p.part('tail', 4)
    p.limb([(24, 70, 8), (10, 76, 6), (0, 72, 3.6), (-4, 62, 1.6)], 'G')
    p.part('far_legs', 4)
    p.limb([(36, 70, 6), (34, 80, 4)], 'g'); p.ell([26, 78, 40, 85], 'g')
    p.limb([(66, 70, 6), (70, 80, 4)], 'g'); p.ell([64, 78, 78, 85], 'g')
    heads = [(-.4, 46, 'X'), (-.15, 52, 'X'), (.15, 48, 'X'), (.42, 42, 'X'), (.7, 40, 'M')]
    for k, (a, L, mood) in enumerate(heads):
        a0 = -math.pi/2 + a*2.2 + (.06 if (k + f) % 2 else -.06)
        x0, y0 = 54, 46
        x1, y1 = x0 + math.cos(a0)*L, y0 + math.sin(a0)*L*.9
        mx, my = (x0 + x1)/2 - math.sin(a0)*6, (y0 + y1)/2 + 4
        p.part(f'neck{k}', 4)
        p.limb([(x0, y0, 6), (mx, my, 4.6), (x1, y1, 4)], 'G')
        p.limb([(x0 + 2, y0 + 2, 2.6), (mx + 2, my + 2, 2), (x1 + 1.5, y1 + 2, 1.6)], 'B')
        p.part(f'head{k}', 4)
        face = 1 if x1 >= 50 else -1          # the left heads look left, at the others
        p.ell([x1 - 7, y1 - 6, x1 + 7, y1 + 6], 'G')
        p.poly([(x1 + face*4, y1 - 3), (x1 + face*14, y1), (x1 + face*13, y1 + 5), (x1 + face*4, y1 + 5)], 'G')
        p.pt([(x1 + face*12, y1)], 'K')
        p.ell([x1 - 3 + face, y1 - 5, x1 + 2 + face, y1], 'E'); p.pt([(x1 + face*1.5, y1 - 3)], 'K')
        if (k + f) % 2: p.mark([(x1 + face*4, y1 + 3), (x1 + face*13, y1 + 3)], -3)                 # talking
        else: p.ell([x1 + min(face*6, face*12), y1 + 1, x1 + max(face*6, face*12), y1 + 6], 'K')                               # shouting over it
        p.mark([(x1 - 4*face, y1 - 6), (x1 + 3*face, y1 - 4)], -3)
        if mood == 'M':
            p.part('menu', 2)
            p.poly([(x1 + 10, y1 - 2), (x1 + 22, y1 - 4), (x1 + 24, y1 + 14), (x1 + 12, y1 + 16)], 'P')
            for yy in range(2, 13, 3): p.mark([(x1 + 13, y1 + yy), (x1 + 21, y1 + yy - 1)], -2)
    p.part('body', 12)
    p.ell([16, 42, 86, 80], 'G')
    p.ell([40, 54, 86, 80], 'B')
    p.scales([20, 44, 60, 62], -1, 5, 4)
    p.part('near_legs', 5)
    p.ell([20, 56, 46, 80], 'G'); p.limb([(32, 74, 6), (36, 82, 4)], 'G'); p.ell([28 - f, 80, 44 - f, 86], 'G')
    p.ell([58, 58, 82, 80], 'G'); p.limb([(70, 76, 6), (74, 82, 4)], 'G'); p.ell([66 + f, 80, 82 + f, 86], 'G')
    return p.render({'G': 'teal', 'g': 'teal_far', 'B': 'cream', 'P': 'paper'})


def golem(f):
    """A Golem With Incomplete Instructions: a stack of stone with one rune on its forehead, which only says DO."""
    b = f
    p = Sculpt(80, 96)
    p.part('far_arm', 6)
    p.ell([6, 26 + b, 24, 44 + b], 's'); p.rect([6, 40 + b, 20, 66 + b], 's'); p.ell([4, 62 + b, 22, 76 + b], 's')
    for k, x0 in enumerate((28, 48)):
        s = (2*f - 1)*(1 if k == 0 else -1)
        p.part('far_leg' if k == 0 else 'near_leg', 6)
        p.rect([x0 - 8, 70, x0 + 8, 86], 's' if k == 0 else 'S')
        p.rect([x0 - 10 + s, 84, x0 + 11 + s, 95], 's' if k == 0 else 'S')
    p.part('body', 10)
    p.poly([(14, 26 + b), (66, 24 + b), (64, 72 + b), (18, 74 + b)], 'S')
    p.mark([(20, 46 + b), (60, 44 + b)], -2); p.mark([(40, 26 + b), (38, 72 + b)], -1)
    p.part('moss', 3)
    for x, y in ((18, 26), (28, 24), (56, 24)): p.ell([x, y + b, x + 9, y + 5 + b], 'N')
    p.part('head', 8)
    p.rect([26, 2 + b, 58, 28 + b], 'S')
    p.rect([34, 4 + b, 50, 12 + b], 'P')    # the instruction tablet
    p.mark([(36, 6 + b), (36, 10 + b), (39, 10 + b), (39, 6 + b), (36, 6 + b)], -3); p.mark([(42, 6 + b), (45, 6 + b), (45, 10 + b), (42, 10 + b), (42, 6 + b)], -3)
    p.ell([34, 14 + b, 40, 20 + b], 'E'); p.ell([46, 14 + b, 52, 20 + b], 'E')
    p.mark([(38, 24 + b), (46, 24 + b)], -3)
    p.part('near_arm', 6)
    lift = -10 if f else -4
    p.ell([54, 26 + b, 72, 44 + b], 'S'); p.limb([(64, 40 + b, 7), (70, 52 + b + lift, 6), (74, 60 + b + lift, 6)], 'S')
    p.ell([66, 56 + b + lift, 82, 70 + b + lift], 'S')   # an open hand, waiting to be told
    p.part('cracks', 1)
    p.mark([(30, 32 + b), (34, 38 + b), (32, 44 + b)], -1); p.mark([(56, 56 + b), (52, 62 + b)], -1)
    return p.render({'S': 'stone', 's': 'stone', 'N': 'moss', 'P': 'paper'})


def giant(f):
    """A Giant Whose Ball Came Over the Wall: very tall, dungarees and a knitted cap, scratching the back
    of its head with one hand and holding the other out, palm up: has anyone seen a ball?"""
    b = f
    p = Sculpt(80, 104)
    # far arm: up behind the head, scratching
    p.part('far_arm', 4)
    p.limb([(30, 36 + b, 5.4), (22, 26 + b, 4.6)], 'R')
    p.limb([(22, 26 + b, 4.4), (26, 14 + b, 3.8)], 'S')
    p.ell([24, 6 + b + f, 33, 15 + b + f], 'S')
    for k, x0 in enumerate((32, 48)):
        s = (2*f - 1)*(1 if k == 0 else -1)
        p.part('far_leg' if k == 0 else 'near_leg', 5)
        p.limb([(x0, 66, 7), (x0 + s, 82, 6), (x0 + s*2, 95, 5)], 'D')
        p.poly([(x0 + s*2 - 7, 94), (x0 + s*2 + 11, 94), (x0 + s*2 + 12, 103), (x0 + s*2 - 7, 103)], 'L')
        p.mark([(x0 + s*2 - 6, 99), (x0 + s*2 + 11, 99)], -1)
    p.part('body', 10)
    p.ell([22, 30 + b, 62, 76 + b], 'R')
    for y in range(36, 56, 5): p.mark([(24, y + b), (60, y + b)], -1)   # a stripy jumper
    p.poly([(26, 46 + b), (58, 46 + b), (60, 76 + b), (24, 76 + b)], 'D')   # dungarees
    p.rect([29, 32 + b, 33, 47 + b], 'D'); p.rect([51, 32 + b, 55, 47 + b], 'D')
    p.dots([(31, 46 + b), (53, 46 + b)], 3)
    p.rect([35, 52 + b, 49, 62 + b], 'D'); p.mark([(35, 52 + b), (49, 52 + b)], 2)   # a front pocket
    p.part('neck', 4)
    p.rect([38, 26 + b, 50, 34 + b], 'S')
    p.part('head', 8)
    p.ell([32, 4 + b, 60, 32 + b], 'S')
    p.ell([33, 14 + b, 39, 22 + b], 'S'); p.mark([(35, 16 + b), (36, 20 + b)], -2)   # ear
    p.ell([55, 15 + b, 62, 21 + b], 'S')                                             # a big round nose
    p.ell([47, 11 + b, 54, 18 + b], 'X'); p.ell([49, 12 + b, 53, 17 + b], 'K'); p.pt([(50, 13 + b)], 'X')   # eye, looking about
    p.mark([(46, 9 + b), (54, 8 + b)], -3)                                           # eyebrows up, worried
    p.mark([(48, 26 + b), (53, 28 + b), (58, 26 + b)], -3)                           # an apologetic smile
    p.pt([(44, 22 + b), (45, 23 + b)], 'P')                                          # a little blush
    p.part('cap', 4)
    p.ell([30, 0 + b, 60, 14 + b], 'G'); p.rect([30, 8 + b, 60, 11 + b], 'G')
    for x in range(32, 60, 3): p.mark([(x, 9 + b), (x, 11 + b)], -2)                 # the ribbing
    p.ell([42, -4 + b, 48, 2 + b], 'W')                                              # a bobble
    p.part('hair', 2)
    p.limb([(32, 12 + b, 2), (31, 18 + b, 1.6)], 'H')
    # near arm: held out, palm up, asking
    p.part('near_arm', 5)
    ah = -3 if f else 0
    p.limb([(52, 36 + b, 5.6), (58, 52 + b, 4.8)], 'R')
    p.limb([(58, 52 + b, 4.4), (68, 50 + b + ah, 4)], 'S')
    p.ell([66, 45 + b + ah, 80, 53 + b + ah], 'S')
    for k in range(4): p.mark([(68 + k*3, 44 + b + ah), (69 + k*3, 46 + b + ah)], -2)  # fingers
    return p.render({'S': 'skin3', 'D': 'blue', 'R': 'red', 'L': 'leath', 'H': 'hairk', 'G': 'green', 'W': 'cream', 'P': 'rose'})


def yeti(f):
    """A Yeti on Holiday: shaggy and white, a sun hat, dark spectacles, a suitcase, melting a little."""
    b = f
    p = Sculpt(80, 90)
    p.part('far_arm', 5)
    p.limb([(22, 34 + b, 7), (14, 48 + b, 6), (14, 60 + b, 5)], 'y')
    p.part('suitcase', 4)
    p.rect([0, 56 + b, 22, 76 + b], 'L'); p.rect([8, 52 + b, 14, 56 + b], 'l')
    p.rect([3, 60 + b, 9, 64 + b], 'P'); p.rect([13, 66 + b, 19, 70 + b], 'R')   # travel stickers
    for k, x0 in enumerate((30, 48)):
        s = (2*f - 1)*(1 if k == 0 else -1)
        p.part('far_leg' if k == 0 else 'near_leg', 6)
        p.limb([(x0, 66, 9), (x0 + s, 80, 8)], 'y' if k == 0 else 'Y')
        p.ell([x0 + s - 12, 82, x0 + s + 12, 90], 'y' if k == 0 else 'Y')
    p.part('body', 12)
    p.ell([16, 22 + b, 64, 78 + b], 'Y')
    for y in range(30, 76, 6):
        for x in range(20 + (y % 12)//2, 62, 7): p.mark([(x, y + b), (x + 1, y + 3 + b)], -1)
    p.part('head', 9)
    p.ell([30, 2 + b, 62, 34 + b], 'Y')
    p.ell([42, 14 + b, 64, 32 + b], 'F')   # a blue-grey face
    p.rect([44, 14 + b, 64, 18 + b], 'K'); p.ell([44, 14 + b, 53, 21 + b], 'K'); p.ell([55, 14 + b, 64, 21 + b], 'K')   # dark spectacles
    p.pt([(46, 15 + b), (57, 15 + b)], 'X')
    p.mark([(50, 27 + b), (54, 28 + b), (58, 27 + b)], -3)
    p.part('hat', 3)
    p.ell([22, 4 + b, 72, 12 + b], 'S'); p.ell([34, -6 + b, 60, 8 + b], 'S')
    p.rect([34, 2 + b, 60, 4 + b], 'R')
    for x in range(26, 70, 4): p.mark([(x, 7 + b), (x + 2, 9 + b)], -1)
    p.part('near_arm', 5)
    p.limb([(54, 36 + b, 7), (62, 48 + b, 6), (72, 46 + b, 5)], 'Y')
    p.part('fan', 2)
    a = .3 if f else -.3
    for k in range(5):
        t = a + (k - 2)*.32
        p.limb([(74, 44 + b, .8), (74 + 14*math.sin(t), 44 + b - 14*math.cos(t), 2.4)], 'C')
    p.part('drip', 1)
    p.ell([36 + f*4, 80, 42 + f*4, 84], 'B'); p.ell([60, 74 + f*2, 63, 78 + f*2], 'B')
    return p.render({'Y': 'yeti', 'y': 'yeti', 'F': 'sky', 'S': 'cream', 'R': 'red', 'L': 'brown', 'l': 'leath', 'P': 'paper', 'C': 'pink', 'B': 'sky'})


def phoenix(f):
    """A Phoenix Having a Bad Week: a firebird half burned out, a bit singed, smoking, mid-sigh."""
    up = -10 if f else 0
    p = Sculpt(104, 84)
    p.part('far_wing', 2)
    p.feathers([(50, 34), (42, 10 + up), (28, -2 + up), (12, -8 + up)], (-.7, 1), 'q', 6, 22)
    p.part('tail', 3)
    for k in range(4):
        p.limb([(36, 50 + k*2, 2.4), (22, 52 + k*5, 1.8), (8 - f*2, 56 + k*7, 1.4), (-2 - f*2, 54 + k*8, .8)], 'O' if k % 2 else 'F')
        p.ell([-7 - f*2, 51 + k*8, -1 - f*2, 57 + k*8], 'Y')
    p.part('legs', 2)
    p.limb([(50, 60, 2.4), (48, 76, 1.8)], 'K2'); p.limb([(60, 60, 2.4), (62, 76, 1.8)], 'K2')
    for x0 in (48, 62):
        for dx in (-4, 0, 4): p.limb([(x0, 76, 1.4), (x0 + dx, 80, .7)], 'K2')
    p.part('body', 10)
    p.ell([32, 30, 76, 64], 'F')
    p.ell([52, 36, 76, 62], 'O')
    for y in range(38, 60, 5):
        for x in range(56 + (y % 2)*3, 74, 6): p.mark([(x - 2, y), (x, y + 2), (x + 2, y)], -1)
    p.part('soot', 2)
    for x, y in ((40, 40), (46, 52), (62, 46), (36, 56)): p.ell([x, y, x + 6, y + 4], 'A')   # burnt-out patches
    p.part('neck', 6)
    p.limb([(66, 36, 8), (72, 24, 7), (76, 16, 6)], 'F')
    p.part('head', 5)
    p.ell([66, 2, 90, 24], 'F')
    p.poly([(86, 10), (100, 14), (88, 20)], 'Y')
    p.mark([(88, 15), (98, 14)], -3)
    p.ell([78, 8, 84, 14], 'E'); p.mark([(78, 9), (84, 9)], -3); p.pt([(81, 12)], 'K')   # a heavy lid
    p.part('crest', 2)
    for k in range(4):
        p.limb([(70 + k*3, 4, 1.6), (64 + k*3, -6 + (k % 2)*3 - f, 1.2), (60 + k*4, -12 + (k % 2)*2, .5)], 'Y' if k % 2 else 'O')
    p.part('smoke', 2)
    for k in range(3):
        p.ell([62 + k*8 + f*2, -18 - k*6, 70 + k*8 + f*2, -10 - k*6], 'M')
    p.part('near_wing', 2)
    p.feathers([(48, 38), (40, 16 + up), (26, 4 + up), (8, -2 + up)], (-.8, 1), 'Q', 8, 26)
    for x, y in ((24, 20), (16, 24), (34, 30)): p.ell([x, y + up, x + 5, y + 3 + up], 'A')
    return p.render({'F': 'flame', 'O': 'orange', 'Y': 'gold', 'Q': 'flame', 'q': 'orange_far', 'A': 'soot', 'M': 'grey', 'K2': 'soot'})


# the foe key (wb.foes.key) each one draws
BAND = {'golfers': golfer, 'orcs': orc, 'medusas': medusa, 'cyclopes': cyclops, 'makers': maker, 'trolls': troll,
        'skeletons': skeleton, 'gnomes': gnome, 'ghosts': ghost, 'vampires': vampire, 'bards': bard, 'witches': witch,
        'pirates': pirate, 'dwarves': dwarf, 'imps': imp, 'elves': elf, 'banshees': banshee, 'unicorns': unicorn,
        'mimics': mimic, 'merfolk': merfolk, 'fairies': fairy, 'snails': snail, 'centaurs': centaur,
        'gargoyles': gargoyle, 'frogs': frog, 'werewolves': werewolf}
SOLO = {'pegasus': pegasus, 'kraken': kraken, 'sphinx': sphinx, 'minotaur': minotaur, 'hydra': hydra,
        'golem': golem, 'giant': giant, 'yeti': yeti, 'phoenix': phoenix}
