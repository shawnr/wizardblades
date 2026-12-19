"""Attackers and monsters, sculpted (see sculpt.py): bands, lone beasts and giant Big Bads.

Every creature faces right, stands with its feet on the bottom edge, and has two frames
(0 and 1) that the browser flips between. figures.foe() and figures.giant() call these.
"""
from sculpt import Sculpt
from px import M, ramp

# the far side of a creature, a step darker so near limbs read in front
M['red_far'] = ramp('#24060e', '#4a0e18', '#7a1a22', '#a42a2c', '#c8463a')
M['gold_far'] = ramp('#3a2408', '#6e4a14', '#a07020', '#c89838', '#e8c060')
M['brown_far'] = ramp('#140c08', '#2a1a0e', '#442c18', '#5e4026', '#7e5a38')
M['green_far'] = ramp('#08200f', '#12361c', '#1e5a2a', '#327c38', '#56a04e')
M['orange_far'] = ramp('#2a1206', '#58260a', '#8c4612', '#b86c20', '#e09a44')
M['axo'] = ramp('#6a4660', '#b07c9c', '#e0b0c8', '#f6d6e4', '#fff4fa')       # pastel axolotl pink-white
M['axo_far'] = ramp('#4a2c44', '#86587a', '#b888a4', '#d8b0c6', '#eed2e0')
M['gill'] = ramp('#5a1838', '#a03060', '#d85a8a', '#f08cb0', '#ffc4da')
M['fin'] = ramp('#6a5070', '#a88aac', '#d4bcd6', '#ecdcee', '#fffaff')
M['shim'] = ramp('#3a5a70', '#6a9ab0', '#9ad0d8', '#c4ecec', '#eefffc')       # a pearly blue-green sheen
M['teal_far'] = ramp('#061e24', '#0c3a42', '#165a64', '#26808a', '#4aaaa8')


def dragon(f):
    """One big, embarrassed red dragon, sitting up on its haunches and holding out its epic poem
    in both front claws, reading it through tiny spectacles. Four legs and two wings, like a dragon."""
    up = -9 if f else 0
    p = Sculpt(112, 88)
    # far wing, raised behind the back
    p.part('far_wing', 2)
    p.wing((50, 32), [(40, -6 + up), (22, -6 + up), (8, 6 + up), (2, 22 + up), (18, 38)], 'W')
    # tail, curled along the ground behind
    p.part('tail', 4)
    p.limb([(40, 74, 8), (24, 80, 6), (10, 80, 4), (2, 72, 2.5), (2, 64, 1.5)], 'R')
    p.poly([(2, 66), (-2, 58), (2, 51), (6, 59)], 'S')
    # far hind leg, its foot showing in front of the body
    p.part('far_hind', 3)
    p.limb([(60, 70, 6), (70, 78, 4), (78, 80, 3)], 'r')
    p.poly([(72, 78), (84, 78), (85, 84), (71, 84)], 'r')
    # body, sitting upright
    p.part('body', 11)
    p.limb([(46, 66, 16), (54, 48, 13), (60, 34, 10)], 'R')
    p.scales([34, 40, 54, 70], -1, 5, 4)
    for x, y in ((40, 40), (44, 32), (50, 25)):
        p.poly([(x - 4, y + 2), (x - 3, y - 6), (x + 3, y)], 'S')   # back spines
    # belly plates down the front
    p.poly([(60, 30), (68, 34), (66, 52), (62, 66), (54, 80), (46, 80), (54, 64), (58, 48)], 'B')
    for y in range(36, 80, 6): p.mark([(54 + (80 - y)*.2, y), (66 - (y - 36)*.25, y + 1)], -1)
    # neck curving forward and down to look at the poem
    p.part('neck', 6)
    p.limb([(58, 34, 8), (62, 22, 7), (70, 14, 6)], 'R')
    for x, y in ((56, 22), (60, 13)): p.poly([(x, y + 3), (x - 5, y - 1), (x + 1, y - 2)], 'S')
    # head
    p.part('head', 5)
    p.ell([64, 0, 86, 20], 'R')
    p.poly([(80, 6), (98, 10), (101, 17), (82, 18)], 'R')    # snout
    p.poly([(80, 16), (98, 17), (94, 22), (80, 22)], 'R')    # jaw
    p.mark([(83, 17), (98, 17)], -3)
    p.pt([(88, 18), (93, 18)], 'X')                           # two little fangs
    p.pt([(98, 11)], 'K')
    p.mark([(70, 4), (80, 5)], 2)                             # brow ridge
    p.part('horns', 2)
    p.limb([(70, 2, 2.5), (62, -4, 1.6), (52, -5, .6)], 'H')
    p.limb([(76, 1, 2), (72, -5, 1.2), (66, -8, .5)], 'H')
    p.poly([(66, 14), (58, 12), (64, 19)], 'H')               # cheek frill
    p.ell([75, 6, 83, 14], 'g'); p.ell([76, 7, 82, 13], 'X'); p.pt([(80, 10), (80, 11)], 'K')   # spectacles
    p.line([(83, 10), (88, 9)], 'g')
    p.pt([(80, 16), (82, 16), (81, 15)], 'P')                 # a blush
    # far front leg reaching to the top of the poem
    p.part('far_fore', 3)
    p.limb([(60, 40, 5), (72, 36, 3.5), (80, 30, 3)], 'r')
    # the poem, held out in front
    p.part('poem', 1)
    p.poly([(82, 28), (104, 30), (102, 72), (80, 68)], 'X2')
    p.limb([(81, 27, 2.5), (105, 29, 2.5)], 'Y'); p.limb([(79, 68, 2.5), (103, 72, 2.5)], 'Y')
    for y in range(34, 66, 4): p.mark([(84, y), (99, y + 1.5)], -2)
    p.part('far_claw', 1)
    for i in range(3): p.limb([(80, 30, 1.6), (83 + i, 26 + i*3, .8)], 'H')
    # near hind leg: a big haunch with the foot planted forward
    p.part('near_hind', 6)
    p.ell([32, 52, 62, 80], 'R')
    p.limb([(50, 74, 6), (60, 80, 4)], 'R')
    p.poly([(52 - f, 79), (68 - f, 79), (70 - f, 85), (50 - f, 85)], 'R')
    p.dots([(55 - f, 84), (60 - f, 84), (65 - f, 84)], 3)
    # near front leg holding the bottom of the poem
    p.part('near_fore', 3)
    p.limb([(58, 46, 5.5), (70, 54, 4), (80, 52, 3)], 'R')
    for i in range(3): p.limb([(80, 52, 1.6), (84, 48 + i*3, .8)], 'H')
    return p.render({'R': 'red', 'r': 'red_far', 'W': 'plum', 'H': 'cream', 'S': 'gold', 'B': 'gold', 'X2': 'paper',
                     'Y': 'paper', 'P': 'plum', 'g': 'gold'})


def griffin(f):
    """A griffin, eagle in front and lion behind, carrying a library book sixteen years overdue in its beak.
    Four legs: two lion legs behind, two taloned legs in front."""
    up = -9 if f else 0
    p = Sculpt(104, 80)
    p.part('far_wing', 2)
    p.feathers([(54, 32), (44, 8 + up), (30, -2 + up), (16, -8 + up)], (-.7, 1), 'q', 6, 22)
    p.part('far_legs', 3)
    p.limb([(26, 58, 6), (22, 68, 4), (24, 76, 3)], 'l')
    p.ell([18, 73, 30, 79], 'l')
    p.limb([(66, 56, 4), (70, 66, 2.5), (68, 76, 2)], 't')
    for dx in (-3, 0, 3): p.limb([(68, 76, 1.5), (68 + dx*1.4, 79, .7)], 't')
    p.part('tail', 3)
    p.limb([(20, 50, 4), (10, 52, 2.5), (4, 46, 2), (2, 38, 1.5)], 'L')
    p.ell([-3, 30, 6, 40], 'T')
    p.part('body', 9)
    p.ell([12, 36, 60, 66], 'L')                       # the lion's half
    p.ell([44, 26, 80, 62], 'F')                       # feathered chest
    for y in range(32, 60, 5):
        for x in range(54 + (y % 2)*3, 78, 6): p.mark([(x - 2, y), (x, y + 2), (x + 2, y)], -1)
    p.mark([(20, 44), (30, 42)], 1); p.mark([(16, 52), (22, 58)], -1)
    p.part('near_hind', 6)
    p.ell([14, 42, 40, 66], 'L')                       # a big haunch
    p.limb([(28, 60, 6), (34, 70, 4), (32, 76, 3.5)], 'L')
    p.ell([26 - f, 73, 40 - f, 79], 'L'); p.dots([(30 - f, 77), (34 - f, 77)], -2)
    p.part('neck', 6)
    p.limb([(70, 36, 10), (74, 24, 9), (76, 16, 9)], 'F')
    for y in (20, 26, 32): p.mark([(68, y), (71, y + 2), (74, y)], -1)
    p.part('head', 5)
    p.ell([64, 2, 90, 26], 'F')
    p.poly([(64, 6), (58, 0), (68, 4)], 'F'); p.poly([(66, 10), (58, 8), (66, 14)], 'F')   # ear tufts
    p.poly([(86, 8), (98, 10), (102, 18), (98, 24), (94, 18), (86, 18)], 'B')  # hooked beak
    p.mark([(88, 15), (96, 15)], -3)
    p.mark([(76, 6), (86, 7)], -3)                     # a stern brow
    p.ell([79, 8, 85, 14], 'E'); p.pt([(83, 10), (83, 11)], 'K')
    p.part('near_fore', 3)
    p.limb([(60, 54, 5), (62, 66, 3), (60, 76, 2.5)], 't')
    for dx in (-3, 0, 3): p.limb([(60 + f, 76, 1.5), (60 + f + dx*1.4, 79, .7)], 't')
    # the library book, held by one corner in the beak, with its date-due card sticking out
    p.part('book', 2)
    p.poly([(88, 18), (102, 16), (106, 38), (92, 42)], 'U')
    p.limb([(88, 18, 1.5), (92, 42, 1.5)], 'Y')
    p.rect([100, 10, 104, 20], 'X2')
    p.mark([(94, 26), (103, 24)], 2); p.mark([(95, 30), (102, 29)], 2)
    p.part('beak_tip', 2)
    p.poly([(92, 14), (98, 16), (96, 21), (92, 20)], 'B')
    p.part('near_wing', 2)
    p.feathers([(48, 36), (40, 14 + up), (26, 4 + up), (10, 0 + up)], (-.7, 1), 'Q', 8, 26)
    return p.render({'L': 'gold', 'l': 'gold_far', 'T': 'brown', 'F': 'white', 'B': 'gold', 't': 'orange', 'Q': 'brown',
                     'q': 'brown_far', 'U': 'blue', 'Y': 'gold', 'X2': 'paper'})


def wyvern(f):
    """A green wyvern with the hiccups; every hic is a little smoke ring."""
    up = -10 if f else 0
    p = Sculpt(106, 80)
    p.part('far_wing', 2)
    p.wing((46, 30), [(40, -2 + up), (26, -2 + up), (14, 8 + up), (8, 22 + up), (20, 34)], 'w')
    p.part('far_leg', 3)
    p.limb([(54, 54, 6), (58, 64, 4), (54, 70, 3), (56, 77, 2.5)], 'g')
    p.poly([(50, 76), (62, 76), (63, 79), (49, 79)], 'g')
    p.part('tail', 4)
    p.limb([(34, 52, 8), (20, 58, 5.5), (8, 60, 3.5), (0, 56, 2), (-4, 50, 1)], 'G')
    p.poly([(-6, 48), (-2, 42), (0, 52)], 'S'); p.poly([(-4, 54), (-8, 58), (0, 58)], 'S')
    p.part('body', 9)
    p.ell([28, 32, 70, 64], 'G')
    p.poly([(56, 40), (70, 42), (64, 62), (46, 64)], 'B')
    for k in range(5): p.mark([(52 + k*3, 62 - k*4), (66 + k*0.5, 60 - k*4)], -1)
    p.scales([30, 36, 56, 54], -1, 5, 4)
    for x, y in ((36, 33), (44, 30), (52, 30)): p.poly([(x - 3, y + 3), (x, y - 4), (x + 3, y + 3)], 'S')
    p.part('neck', 5)
    p.limb([(62, 40, 8), (70, 28, 6), (74, 18, 5.5), (78, 12, 5.5)], 'G')
    p.limb([(68, 42, 3.5), (75, 30, 3), (79, 20, 2.5)], 'B')
    for x, y in ((64, 26), (68, 17)): p.poly([(x, y + 3), (x - 5, y - 2), (x + 1, y - 2)], 'S')
    p.part('head', 4)
    p.ell([70, 2, 90, 20], 'G')
    p.poly([(84, 5), (100, 9), (102, 15), (86, 17)], 'G')
    p.poly([(84, 15), (98, 16), (94, 21), (84, 21)], 'G')
    p.mark([(86, 16), (98, 16)], -3)
    p.pt([(99, 10)], 'K')
    p.limb([(74, 4, 2), (66, -2, 1), (60, -2, .5)], 'S')
    p.limb([(78, 3, 1.5), (74, -4, .8)], 'S')
    hic = 1 - f
    p.ell([80, 6 - hic, 87, 13 - hic], 'X'); p.pt([(85, 9 - hic), (85, 10 - hic)], 'K')   # surprised at every hic
    p.part('near_leg', 4)
    p.ell([36, 44, 56, 64], 'G')
    p.limb([(46, 60, 5), (52, 68, 3.5), (48, 74, 3), (50, 77, 2.5)], 'G')
    p.poly([(43 + f, 76), (56 + f, 76), (57 + f, 79), (42 + f, 79)], 'G')
    p.dots([(44 + f, 78), (49 + f, 78), (54 + f, 78)], 3)
    # the near wing is its arm: a thumb claw at the wrist
    p.part('near_wing', 2)
    p.wing((50, 34), [(46, 0 + up), (32, -2 + up), (18, 8 + up), (12, 22 + up), (24, 36)], 'W')
    p.limb([(46, 0 + up, 1.5), (50, -3 + up, .6)], 'S')
    # the hiccup: a smoke ring drifting up from the mouth
    p.part('smoke', 2)
    if f:
        p.ell([98, -6, 108, 4], 'M'); p.ell([101, -3, 105, 1], '.')
    else:
        p.ell([100, 14, 108, 22], 'M'); p.ell([103, 17, 105, 19], '.')
    return p.render({'G': 'green', 'g': 'green_far', 'B': 'moss', 'W': 'teal', 'w': 'teal_far', 'S': 'cream', 'M': 'grey'})


def eagle(f):
    """A Very Large Eagle that is really more of a roc: a huge fantasy bird of no particular kind,
    blue-black plumes, a gold crest, long tail streamers, big talons, and a twig for its nest."""
    up = -10 if f else 0
    p = Sculpt(110, 86)
    p.part('far_wing', 2)
    p.feathers([(50, 34), (44, 10 + up), (30, -4 + up), (14, -12 + up)], (-.8, 1), 'q', 6, 24)
    # long tail streamers trailing behind
    p.part('tail', 2)
    w = 2 if f else 0
    for i, (dx, dy) in enumerate(((-40, 24), (-46, 10), (-36, 32))):
        p.limb([(30, 50, 3), (30 + dx*.5, 50 + dy*.3 + w, 2), (30 + dx, 50 + dy - w, 1.2)], 'T' if i != 1 else 'G')
    for x, y in ((-10, 59 - w), (-2, 73 - w)): p.ell([x, y, x + 5, y + 5], 'R')   # an eye-spot at each streamer's tip
    p.part('far_leg', 3)
    p.limb([(46, 60, 5), (44, 70, 3), (42, 80, 2.2)], 'y')
    for dx in (-5, 0, 5): p.limb([(42, 80, 1.6), (42 + dx, 84, .8)], 'y')
    p.part('body', 10)
    p.ell([24, 30, 74, 66], 'D')
    p.ell([50, 38, 78, 66], 'C')                       # a pale scaled breast
    for y in range(42, 64, 4):
        for x in range(54 + (y % 8 == 2)*3, 76, 6): p.mark([(x - 2, y), (x, y + 2), (x + 2, y)], -1)
    p.part('near_leg', 3)
    p.limb([(60, 60, 6), (62, 70, 3.5), (60 + f, 80, 2.4)], 'Y')
    for i in range(4): p.mark([(59, 70 + i*2), (64, 70 + i*2)], -1)
    for dx in (-6, 0, 6): p.limb([(60 + f, 80, 1.8), (60 + f + dx, 84, .9)], 'Y')
    p.limb([(60 + f, 80, 1.4), (55 + f, 82, .8)], 'Y')
    p.part('neck', 6)
    p.limb([(66, 40, 9), (74, 26, 8), (80, 18, 7.5)], 'D')
    for y in (24, 30, 36): p.mark([(70, y), (73, y + 2), (76, y)], -1)
    p.part('crest', 2)
    for i, (tx, ty) in enumerate(((60, -6), (54, 2), (64, -12))):
        p.limb([(78, 8, 2.5), ((78 + tx)/2, (8 + ty)/2 - 2, 2), (tx, ty, .8)], 'S' if i != 2 else 'R')
    p.part('head', 5)
    p.ell([72, 4, 94, 26], 'D')
    p.poly([(88, 8), (104, 10), (110, 18), (106, 28), (100, 22), (90, 22)], 'Y')   # a big hooked beak
    p.mark([(92, 17), (104, 18)], -3)
    p.poly([(78, 10), (92, 11), (92, 16), (80, 17)], 'K')   # a dark mask round the eye
    p.ell([83, 11, 89, 16], 'R'); p.pt([(87, 13), (87, 14)], 'K'); p.pt([(84, 12)], 'X')
    p.mark([(78, 9), (92, 9)], 2)
    p.part('twig', 1)
    p.limb([(92, 20, 1.1), (112, 28, .9)], 'w'); p.limb([(104, 24, .8), (108, 17, .6)], 'w')
    p.pt([(108, 16), (109, 17), (107, 15)], 'n')
    p.part('near_wing', 2)
    p.feathers([(48, 38), (40, 16 + up), (26, 4 + up), (8, -2 + up)], (-.8, 1), 'W', 8, 28)
    return p.render({'D': 'navy', 'C': 'cream', 'T': 'teal', 'G': 'gold', 'S': 'gold', 'R': 'red', 'Y': 'gold', 'y': 'gold_far',
                     'W': 'blue', 'q': 'navy', 'w': 'wood', 'n': 'green'})


# ---------------------------------------------------------------- bands (several walk together)
def goblin(f):
    """A Goblin Auditor: spectacles, waistcoat, an open ledger and a quill behind one ear."""
    b = f   # a bob on the step
    p = Sculpt(30, 38)
    p.part('far_leg', 2)
    p.limb([(12, 26, 2.5), (11 + f*2 - 1, 33, 2)], 'g')
    p.rect([8 + f*2 - 1, 33, 13 + f*2 - 1, 35], 'L')
    p.part('far_arm', 2)
    p.limb([(10, 17 + b, 2), (6, 22 + b, 1.8), (8, 26 + b, 1.6)], 'g')
    p.part('body', 4)
    p.ell([7, 14 + b, 20, 29 + b], 'S')                  # shirt
    p.poly([(8, 16 + b), (12, 15 + b), (12, 28 + b), (8, 27 + b)], 'V')
    p.poly([(16, 15 + b), (20, 17 + b), (20, 27 + b), (16, 28 + b)], 'V')   # waistcoat
    p.dots([(14, 20 + b), (14, 23 + b)], 3)
    p.part('near_leg', 2)
    p.limb([(16, 27, 2.5), (17 - f*2 + 1, 33, 2)], 'G')
    p.rect([14 - f*2 + 1, 33, 20 - f*2 + 1, 35], 'L')
    p.part('head', 4)
    p.ell([6, 2 + b, 20, 15 + b], 'G')
    p.limb([(9, 6 + b, 3), (3, 3 + b, 1.8), (-2, 0 + b, .6)], 'G')      # a long ear, swept back
    p.mark([(7, 5 + b), (1, 2 + b)], -1)
    p.limb([(18, 8 + b, 2.4), (23, 10 + b, 1.8), (25, 12 + b, 1)], 'G')   # a long nose
    p.mark([(12, 5 + b), (16, 4 + b)], -3)                               # a fussy brow
    p.ell([12, 5 + b, 17, 10 + b], 'M'); p.ell([13, 6 + b, 16, 9 + b], 'E'); p.pt([(15, 7 + b), (15, 8 + b)], 'K')   # spectacles
    p.mark([(13, 12 + b), (19, 13 + b)], -3); p.pt([(17, 13 + b)], 'X')   # a prim mouth, one tooth
    p.limb([(6, 4 + b, .6), (10, -2 + b, .6)], 'C'); p.pt([(10, -3 + b), (11, -3 + b)], 'C')   # quill
    p.part('ledger', 1)
    p.poly([(18, 17 + b), (28, 16 + b), (28, 24 + b), (18, 25 + b)], 'P')
    p.mark([(23, 16 + b), (23, 24 + b)], -2)
    for y in (18, 20, 22): p.mark([(19, y + b), (22, y + b)], -1); p.mark([(24, y + b), (27, y + b)], -1)
    p.part('near_arm', 2)
    p.limb([(15, 17 + b, 2), (18, 22 + b, 1.8), (21, 22 + b, 1.6)], 'G')
    return p.render({'G': 'goblin', 'g': 'goblin', 'S': 'paper', 'V': 'plum', 'L': 'leath', 'M': 'gold', 'C': 'cream', 'P': 'paper'})


def knight(f):
    """A Knight of Mild Inconvenience: great helm, plume, tabard, shield and a very small sword."""
    b = f
    p = Sculpt(30, 46)
    p.part('far_leg', 2)
    p.limb([(11, 30, 3), (10 + f*2 - 1, 40, 2.5)], 'm')
    p.rect([7 + f*2 - 1, 40, 13 + f*2 - 1, 42], 'm')
    p.part('sword', 1)
    p.limb([(21, 24 + b, .8), (27, 16 + b, .8)], 'M'); p.mark([(23, 22 + b), (27, 16 + b)], 2)
    p.limb([(19, 23 + b, .8), (23, 26 + b, .8)], 'Y')
    p.part('body', 5)
    p.ell([6, 16 + b, 20, 32 + b], 'M')
    p.poly([(8, 19 + b), (18, 19 + b), (19, 34 + b), (7, 34 + b)], 'T')      # tabard
    p.rect([12, 21 + b, 13, 30 + b], 'Y'); p.rect([9, 24 + b, 16, 25 + b], 'Y')
    p.rect([7, 31 + b, 19, 32 + b], 'L')
    p.part('near_leg', 2)
    p.limb([(15, 32, 3), (16 - f*2 + 1, 40, 2.5)], 'M')
    p.rect([13 - f*2 + 1, 40, 19 - f*2 + 1, 42], 'M')
    p.part('helm', 4)
    p.limb([(10, 4 + b, 1.5), (6, -2 + b, 2.5), (2, 0 + b, 2), (0, 6 + b, 1)], 'R')   # the plume
    p.rect([7, 4 + b, 19, 17 + b], 'M'); p.ell([7, 1 + b, 19, 9 + b], 'M')
    p.rect([10, 9 + b, 19, 10 + b], 'K'); p.dots([(16, 13 + b), (17, 14 + b), (15, 14 + b)], -2)
    p.mark([(13, 2 + b), (13, 16 + b)], 1)
    p.part('arm', 2)
    p.limb([(15, 19 + b, 2.5), (19, 24 + b, 2)], 'M')
    p.part('shield', 3)
    p.poly([(2, 18 + b), (11, 18 + b), (11, 26 + b), (6, 32 + b), (2, 26 + b)], 'B')
    p.mark([(6, 19 + b), (6, 30 + b)], 2); p.mark([(3, 23 + b), (10, 23 + b)], 2)
    return p.render({'M': 'metal', 'm': 'stone', 'R': 'red', 'T': 'red', 'Y': 'gold', 'L': 'leath', 'B': 'blue'})


def singer(f):
    """One of the Off-Key Choir: cassock, ruff, hymn book, eyes shut, singing with feeling."""
    b = f
    p = Sculpt(26, 42)
    p.part('robe', 4)
    p.poly([(7, 14), (17, 14), (21, 40), (3, 40)], 'R')
    p.poly([(6, 15), (18, 15), (19, 24), (5, 24)], 'W')     # white surplice
    p.mark([(9, 26), (7, 39)], -1); p.mark([(15, 26), (17, 39)], -1)
    p.part('ruff', 2)
    p.ell([5, 11 + b, 19, 17 + b], 'W')
    for x in range(6, 19, 2): p.mark([(x, 12 + b), (x, 16 + b)], -1)
    p.part('head', 4)
    p.ell([7, 1 + b, 17, 13 + b], 'S')
    p.ell([6, 0 + b, 18, 4 + b], 'H'); p.rect([6, 2 + b, 8, 8 + b], 'H')
    p.mark([(9, 7 + b), (11, 8 + b)], -3); p.mark([(13, 8 + b), (15, 7 + b)], -3)   # eyes shut, singing
    p.ell([11, 9 + b - f, 14, 12 + b], 'K')                  # mouth open
    p.part('book', 2)
    p.poly([(10, 19), (19, 18), (19, 24), (10, 25)], 'B')
    p.mark([(14, 18), (14, 24)], -2)
    p.pt([(9, 22), (9, 23), (19, 22)], 'S')
    p.part('note', 1)
    nx, ny = (20, 0) if f else (22, 4)
    p.ell([nx, ny + 5, nx + 3, ny + 8], 'Y'); p.limb([(nx + 3, ny + 7, .5), (nx + 3, ny, .5), (nx + 5, ny + 2, .5)], 'Y')
    return p.render({'R': 'purple', 'W': 'white', 'S': 'skin', 'H': 'hairk', 'B': 'red', 'Y': 'gold'})


def damp(f):
    """The Damp: a soggy, worried little rain cloud. See-through."""
    p = Sculpt(38, 32)
    p.part('cloud', 7)
    y = f
    p.ell([2, 8 + y, 36, 24 + y], 'C'); p.ell([6, 2 + y, 20, 16 + y], 'C'); p.ell([16, 0 + y, 30, 14 + y], 'C'); p.ell([26, 6 + y, 37, 18 + y], 'C')
    p.mark([(6, 22 + y), (32, 22 + y)], -1)
    p.ell([12, 11 + y, 16, 15 + y], 'X'); p.ell([21, 11 + y, 25, 15 + y], 'X')
    p.pt([(14, 13 + y), (23, 13 + y)], 'K')
    p.mark([(11, 9 + y), (15, 10 + y)], -3); p.mark([(22, 10 + y), (26, 9 + y)], -3)   # worried brows
    p.mark([(16, 18 + y), (18, 17 + y), (20, 18 + y)], -3)
    p.part('rain', 1)
    for i, x in enumerate((6, 12, 19, 26, 31)):
        yy = 26 + ((i + f) % 2)*3
        p.limb([(x, yy, .7), (x - .5, yy + 2, 1)], 'B')
    return p.render({'C': 'grey', 'B': 'blue'}, alpha=190)


def weed(f):
    """A Weed of Unusual Size, marching on its roots, with a face in its flower."""
    sw = 1 if f else -1
    p = Sculpt(30, 52)
    p.part('roots', 2)
    p.limb([(14, 44, 2.5), (10 + f, 48, 1.5), (6 + f*2, 50, .7)], 'W')
    p.limb([(16, 44, 2.5), (20 - f, 48, 1.5), (24 - f*2, 50, .7)], 'W')
    p.part('stalk', 2)
    p.limb([(15, 46, 3.5), (14, 34, 3), (15 + sw, 22, 2.5), (15 + sw*2, 12, 2)], 'G')
    p.part('leaves', 2)
    p.limb([(14, 36, 1.5), (6, 32, 3.5), (0, 34 - sw, .8)], 'L')
    p.limb([(15, 28, 1.5), (23, 22, 3.5), (29, 22 + sw, .8)], 'L')
    p.limb([(15, 20, 1.2), (8, 16, 2.8), (3, 17 - sw, .7)], 'L')
    for a, c in (((4, 33), (12, 35)), ((18, 25), (26, 22)), ((6, 17), (13, 19))): p.mark([a, c], 1)
    p.part('flower', 4)
    cx = 15 + sw*2
    for k in range(8):
        import math
        a = k/8*math.tau
        p.limb([(cx, 7, 2), (cx + math.cos(a)*8, 7 + math.sin(a)*7, 2.6)], 'P')
    p.ell([cx - 5, 2, cx + 5, 12], 'F')
    p.pt([(cx - 2, 6), (cx + 2, 6)], 'K'); p.mark([(cx - 2, 9), (cx + 2, 9)], -3)
    return p.render({'W': 'brown', 'G': 'green', 'L': 'moss', 'P': 'gold', 'F': 'orange'})


def goose(f):
    """A goose with opinions. Drawn facing right; figures.goose() mirrors it to face left."""
    p = Sculpt(28, 24)
    p.part('far_leg', 1)
    p.limb([(13, 18, 1), (12 + f, 22, 1)], 'O')
    p.part('tail', 2)
    p.poly([(2, 10), (7, 9), (6, 14)], 'W')
    p.part('body', 5)
    p.ell([3, 8, 21, 19], 'W')
    if f:   # honk: neck stretched out low, beak open
        p.limb([(18, 12, 3), (23, 11, 2.2), (26, 10, 2)], 'W')
        p.poly([(27, 9), (31, 8), (31, 9), (28, 10)], 'O'); p.poly([(27, 11), (31, 12), (28, 12)], 'O')
        p.pt([(25, 9)], 'K')
    else:
        p.limb([(17, 12, 3), (20, 6, 2), (20, 2, 2.2)], 'W')
        p.poly([(21, 1), (25, 2), (25, 3), (21, 4)], 'O')
        p.pt([(20, 1)], 'K')
    p.part('wing', 3)
    p.ell([5, 10, 17, 16], 'w'); p.mark([(7, 14), (15, 15)], -1)
    p.part('near_leg', 1)
    p.limb([(10, 18, 1), (10 - f, 22, 1)], 'O'); p.poly([(8 - f, 22), (13 - f, 22), (13 - f, 23), (8 - f, 23)], 'O')
    p.poly([(11 + f, 22), (15 + f, 22), (15 + f, 23), (11 + f, 23)], 'O')
    return p.render({'W': 'white', 'w': 'white', 'O': 'orange'})


# ---------------------------------------------------------------- giants (Big Bads that come as one creature)
def newt(f):
    """The Enormous Newt, really an axolotl: pastel pink-white with a pearly sheen, big frilly gills
    fanning from its head, a soft fin down its back and tail. Up on its hind legs, one hand waving."""
    import math
    p = Sculpt(150, 134)
    w = -8 if f else 0

    def gills(stalks, mat, r=2.6):
        # each stalk (root x, root y, angle, length), fringed with filaments both sides
        for x0, y0, a, length in stalks:
            a += .07*f   # the gills sway
            ca, sa = math.cos(a), math.sin(a)
            p.limb([(x0, y0, r + 1), (x0 + ca*length, y0 + sa*length, r*.5)], mat)
            for k in range(2, 9):
                bx, by = x0 + ca*length*k/9, y0 + sa*length*k/9
                for side in (-1, 1):
                    nx, ny = -sa*side, ca*side
                    p.limb([(bx, by, 1), (bx + nx*6 + ca*3, by + ny*6 + sa*3, .5)], mat)
    p.part('far_gills', 2)
    gills([(74, 10, -2.0, 30), (70, 14, -2.45, 32)], 'g')
    p.part('far_arm', 3)
    p.limb([(66, 66, 6), (56, 78, 5), (54, 88, 4)], 'a')
    for dx in (-4, 0, 4): p.limb([(54, 88, 2), (54 + dx, 94, 1.5)], 'a')
    p.part('tail', 8)
    p.limb([(54, 104, 14), (32, 116, 11), (14, 120, 8), (2, 112, 5), (0, 100, 3)], 'A')
    p.part('tail_fin', 2)
    p.limb([(42, 98, 2), (24, 104, 4), (8, 104, 4), (-4, 94, 2)], 'F')
    p.part('far_leg', 5)
    p.limb([(84, 108, 10), (88, 122, 7)], 'a'); p.ell([80, 120, 100, 130], 'a')
    p.part('back_fin', 3)
    p.limb([(54, 40, 2), (44, 56, 5), (42, 76, 5), (46, 96, 3)], 'F')
    for y in range(50, 94, 6): p.mark([(40, y), (48, y + 2)], -1)
    p.part('body', 14)
    p.ell([44, 44, 104, 122], 'A')
    p.ell([66, 56, 104, 118], 'B')           # a paler belly
    for y in range(66, 116, 8): p.mark([(68, y), (98, y + 2)], -1)
    p.part('near_leg', 6)
    p.ell([48, 88, 80, 122], 'A')
    p.limb([(62, 114, 8), (62, 124, 6)], 'A'); p.ell([50 - f*2, 122, 76 - f*2, 132], 'A')
    for x in (52, 59, 66, 73): p.ell([x - f*2 - 2, 128, x - f*2 + 3, 133], 'A')
    p.part('head', 12)
    p.ell([58, 4, 126, 56], 'A')
    p.ell([92, 18, 144, 50], 'A')            # a broad, flat face
    p.mark([(100, 42), (114, 48), (130, 46), (142, 38)], -3)   # a wide, content smile
    p.dots([(136, 28), (140, 28)], -2)
    p.ell([110, 34, 118, 40], 'P'); p.ell([111, 35, 117, 39], 'P')   # rosy cheek
    p.part('eye', 3)
    p.ell([96, 12, 110, 26], 'K'); p.pt([(99, 15), (100, 15), (99, 16)], 'X'); p.pt([(106, 22 - f)], 'X')
    p.part('near_gills', 2)
    gills([(66, 18, -2.55, 34), (62, 30, -3.0, 36), (64, 42, 2.75, 32)], 'G')
    p.part('near_arm', 4)
    p.limb([(92, 70, 7), (112, 76, 6), (130, 68 + w, 5)], 'A')
    for i in range(4):
        a = -2.1 + i*.5
        p.limb([(130, 68 + w, 2.4), (130 + 10*math.cos(a), 68 + w + 10*math.sin(a), 1.6)], 'A')
    # a pearly sheen: soft blue-green glints over the skin
    p.part('sheen', 1)
    for x, y in ((64, 20), (84, 8), (118, 10), (52, 62), (58, 82), (90, 100), (76, 112), (30, 112), (14, 116)):
        p.limb([(x, y, .8), (x + 4, y - 1, .8)], 'S')
    return p.render({'A': 'axo', 'a': 'axo_far', 'B': 'fin', 'F': 'fin', 'G': 'gill', 'g': 'gill', 'S': 'shim', 'P': 'gill'})


def moth(f):
    """The Moth the Size of a Mountain, drawn to every lit window. Seen from the front."""
    lift = 10 if f else 0
    p = Sculpt(164, 116)
    for side in (-1, 1):
        X = lambda x: 82 + side*x
        p.part(f'low{side}', 6)
        p.poly([(X(4), 56), (X(54), 64), (X(70), 92), (X(52), 110), (X(20), 100), (X(6), 76)], 'V')
        p.ell([X(40) - 7, 84 - 7, X(40) + 7, 84 + 7], 'C')
        p.mark([(X(10), 66), (X(50), 98)], -1)
        p.part(f'top{side}', 8)
        p.poly([(X(4), 52), (X(30), 10 + lift), (X(64), 0 + lift), (X(82), 14 + lift), (X(78), 44 + lift//2), (X(56), 62), (X(8), 64)], 'W')
        cx, cy = X(50), 28 + lift
        p.ell([cx - 12, cy - 12, cx + 12, cy + 12], 'C'); p.ell([cx - 7, cy - 7, cx + 7, cy + 7], 'R'); p.ell([cx - 3, cy - 3, cx + 3, cy + 3], 'K')
        for k in range(4):
            p.mark([(X(10), 56 - k*2), (X(36 + k*12), 12 + lift + k*4)], -1)
        p.mark([(X(64), 4 + lift), (X(80), 16 + lift), (X(76), 42 + lift//2)], 1)
        p.dots([(X(70), 30 + lift), (X(72), 34 + lift), (X(66), 40 + lift)], 2)
        p.mark([(X(20), 40 + lift//2), (X(34), 44 + lift//2), (X(50), 46 + lift//2), (X(66), 42 + lift//2), (X(78), 34 + lift)], -2, 2)   # a wavy band
        p.mark([(X(16), 72), (X(30), 80), (X(46), 96), (X(56), 104)], 1)
    p.part('body', 9)
    p.ell([70, 34, 94, 104], 'F')
    for y in range(52, 100, 7): p.mark([(72, y), (82, y + 2), (92, y)], -1)
    p.part('fuzz', 6)
    p.ell([66, 30, 98, 56], 'F')
    for x in range(68, 98, 4): p.dots([(x, 32 + (x % 3)), (x + 1, 54 - (x % 3))], 1)
    p.part('head', 6)
    p.ell([70, 16, 94, 40], 'F')
    p.ell([71, 22, 80, 32], 'K'); p.ell([84, 22, 93, 32], 'K'); p.pt([(73, 24), (74, 24), (86, 24), (87, 24)], 'X')
    p.mark([(80, 35), (82, 36), (84, 35)], -2)
    p.part('antennae', 2)
    for side in (-1, 1):
        pts = [(82 + side*4, 18), (82 + side*14, 4), (82 + side*26, -2)]
        p.limb([(x, y, 1) for x, y in pts], 'D')
        for k in range(1, 6):
            x, y = 82 + side*(4 + k*4), 18 - k*3.6
            p.limb([(x, y, .6), (x + side*2, y - 4, .5)], 'D'); p.limb([(x, y, .6), (x - side*3, y - 3, .5)], 'D')
    return p.render({'W': 'cream', 'V': 'brown', 'C': 'gold', 'R': 'orange', 'F': 'white', 'D': 'brown'})
