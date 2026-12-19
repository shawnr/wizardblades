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
M['teal_far'] = ramp('#061e24', '#0c3a42', '#165a64', '#26808a', '#4aaaa8')


def dragon(f):
    """One big, embarrassed red dragon reading its epic poem through tiny spectacles."""
    up = -9 if f else 0
    p = Sculpt(122, 84)
    # far wing, behind everything
    p.part('far_wing', 2)
    p.wing((48, 34), [(40, -6 + up), (22, -4 + up), (8, 8 + up), (0, 24 + up), (14, 38)], 'W')
    # far legs
    p.part('far_legs', 3)
    p.limb([(40, 56, 6), (36, 66, 4), (38, 76, 3)], 'r')
    p.limb([(68, 54, 5), (72, 64, 3.5), (70, 76, 3)], 'r')
    p.poly([(33, 76), (44, 76), (45, 79), (32, 79)], 'r'); p.poly([(65, 76), (76, 76), (77, 79), (64, 79)], 'r')
    # tail, sweeping back and up into a spade
    p.part('tail', 4)
    p.limb([(36, 58, 8), (22, 64, 6), (10, 62, 4), (3, 52, 2.5), (3, 44, 1.5)], 'R')
    p.poly([(3, 46), (-1, 38), (3, 31), (7, 39)], 'S')
    # body
    p.part('body', 10)
    p.ell([28, 32, 80, 68], 'R')
    p.ell([58, 28, 86, 58], 'R')          # chest
    p.scales([32, 36, 60, 54], -1, 5, 4)
    # back spines
    p.part('spines', 2)
    for x, y in ((34, 34), (42, 31), (50, 29), (58, 28)):
        p.poly([(x - 3, y + 3), (x + 1, y - 5), (x + 4, y + 3)], 'S')
    # neck: an S-curve up to the head
    p.part('neck', 6)
    p.limb([(74, 40, 9), (80, 28, 7), (80, 18, 6), (84, 12, 6)], 'R')
    # belly plates, from the throat down the chest to the belly
    p.poly([(84, 18), (88, 18), (91, 32), (88, 48), (80, 60), (64, 68), (60, 64), (76, 54), (83, 42), (85, 30)], 'B')
    for k, (x, y) in enumerate(((84, 24), (86, 30), (86, 36), (85, 42), (82, 48), (78, 54), (72, 59), (66, 63))):
        p.mark([(x - 2, y - 1), (x + 4, y + 2)], -1)
    for x, y in ((72, 26), (73, 18)): p.poly([(x, y + 3), (x - 5, y - 1), (x + 1, y - 2)], 'S')
    # head
    p.part('head', 5)
    p.ell([76, 2, 98, 22], 'R')                              # skull
    p.poly([(92, 6), (110, 10), (113, 16), (94, 19)], 'R')   # snout
    p.poly([(92, 17), (110, 17), (106, 23), (92, 23)], 'R')  # jaw
    p.mark([(95, 18), (110, 17)], -3)                        # the mouth line
    p.pt([(100, 19), (105, 19)], 'X')                        # two little fangs
    p.pt([(110, 11)], 'K')                                   # nostril
    p.mark([(82, 6), (92, 7)], 2)                            # brow ridge catching the light
    p.part('horns', 2)
    p.limb([(82, 4, 2.5), (74, -2, 1.6), (64, -3, .6)], 'H')
    p.limb([(88, 3, 2), (84, -3, 1.2), (78, -6, .5)], 'H')
    p.poly([(78, 16), (70, 14), (76, 21)], 'H')              # cheek frill
    # eye behind round spectacles, and a blush
    p.ell([87, 7, 95, 15], 'g'); p.ell([88, 8, 94, 14], 'X'); p.pt([(92, 10), (92, 11)], 'K')
    p.line([(95, 11), (100, 10)], 'g')
    p.pt([(92, 17), (94, 17), (93, 16)], 'P')
    # near legs
    p.part('near_hind', 5)
    p.ell([30, 46, 52, 68], 'R')
    p.limb([(42, 62, 5), (45, 70, 4), (43, 76, 3)], 'R')
    p.poly([(36 - f, 75), (49 - f, 75), (51 - f, 79), (35 - f, 79)], 'R')
    p.dots([(37 - f, 78), (42 - f, 78), (47 - f, 78)], 3)
    p.part('near_fore', 3)
    p.limb([(72, 56, 5), (76, 66, 4), (74, 76, 3)], 'R')
    p.poly([(68 + f, 75), (80 + f, 75), (82 + f, 79), (66 + f, 79)], 'R')
    p.dots([(70 + f, 78), (75 + f, 78), (80 + f, 78)], 3)
    # the poem: a long scroll held out in front
    p.part('poem', 1)
    p.poly([(96, 28), (116, 30), (114, 70), (92, 66)], 'X2')
    p.limb([(95, 27, 2.5), (117, 29, 2.5)], 'Y'); p.limb([(91, 66, 2.5), (115, 70, 2.5)], 'Y')
    for y in range(34, 64, 4): p.mark([(97, y), (110, y + 1.5)], -2)
    p.part('arm', 3)
    p.limb([(76, 40, 5), (86, 46, 4), (96, 44, 3)], 'R')
    for i in range(3): p.limb([(96, 44, 1.6), (99, 40 + i*3, .8)], 'H')
    return p.render({'R': 'red', 'r': 'red_far', 'W': 'plum', 'H': 'cream', 'S': 'gold', 'B': 'gold', 'X2': 'paper',
                     'Y': 'paper', 'P': 'plum', 'g': 'gold'})


def griffin(f):
    """A griffin, eagle in front and lion behind, with a library book sixteen years overdue."""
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
    p.part('book', 2)
    p.poly([(80, 30), (100, 28), (102, 48), (82, 50)], 'U')     # a blue library book
    p.limb([(80, 30, 1.5), (82, 50, 1.5)], 'Y')
    p.rect([94, 22, 98, 32], 'X2')                        # the date-due card sticking out
    p.mark([(86, 38), (96, 37)], 2); p.mark([(86, 42), (94, 41)], 2)
    p.part('near_fore', 3)
    p.limb([(64, 44, 5), (76, 44, 3.5), (82, 40, 2.5)], 't')    # a talon holding the book
    for dy in (-3, 0, 3): p.limb([(82, 40, 1.6), (85, 40 + dy, .8)], 't')
    p.limb([(56, 56, 5), (58, 68, 3), (56, 76, 2.5)], 't')
    for dx in (-3, 0, 3): p.limb([(56 + f, 76, 1.5), (56 + f + dx*1.4, 79, .7)], 't')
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
    """A very large eagle with a twig in its beak, looking for somewhere to nest."""
    up = -10 if f else 0
    p = Sculpt(100, 82)
    p.part('far_wing', 2)
    p.feathers([(54, 26), (44, 4 + up), (30, -6 + up), (14, -12 + up)], (-.75, 1), 'q', 6, 24)
    p.part('tail', 2)
    for i in range(5):
        p.limb([(36, 56, 3), (16 + i*3, 74 - i*2, 2), (12 + i*3, 77 - i*2, .7)], 'T')
    p.part('body', 10)
    p.ell([30, 18, 74, 68], 'D')
    p.ell([52, 26, 76, 64], 'C')                       # pale speckled breast
    for y in range(32, 60, 5):
        for x in range(55 + (y % 2)*3, 72, 6): p.mark([(x, y), (x + 1, y + 1)], -2)
    p.part('legs', 3)
    for x in (52, 64):
        p.limb([(x, 60, 5.5), (x + 1, 68, 4)], 'C')
        p.limb([(x + 1, 68, 2), (x + 1, 75, 1.8)], 'Y')
    for x in (52, 64):
        o = f if x > 55 else -f
        for dx in (-4, 0, 4): p.limb([(x + 1 + o, 75, 1.6), (x + 1 + o + dx, 79, .7)], 'Y')
    p.part('folded_wing', 3)
    p.feathers([(62, 24), (48, 36), (40, 50)], (-.4, 1), 'W', 6, 12, 2.6)
    p.part('head', 6)
    p.ell([56, 0, 82, 26], 'H')                         # a white head
    p.limb([(58, 20, 6), (62, 26, 6), (68, 28, 4)], 'H')
    p.poly([(78, 6), (92, 8), (97, 14), (94, 22), (90, 17), (80, 18)], 'Y')   # hooked beak
    p.mark([(82, 14), (92, 14)], -3)
    p.mark([(68, 6), (71, 5), (79, 6)], -3); p.mark([(68, 7), (78, 8)], -2)   # a stern brow
    p.ell([71, 8, 76, 13], 'E'); p.pt([(74, 10), (74, 11)], 'K')
    p.part('twig', 1)
    p.limb([(76, 17, 1.1), (104, 22, .9)], 'w'); p.limb([(92, 19, .8), (98, 12, .6)], 'w')
    p.pt([(98, 11), (99, 12), (97, 10)], 'n')
    return p.render({'D': 'brown', 'C': 'cream', 'T': 'brown', 'Y': 'gold', 'H': 'white', 'W': 'brown', 'q': 'brown_far',
                     'w': 'wood', 'n': 'green'})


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
    """The Enormous Newt, up on its hind legs looking for a warm rock; frilly gills, one hand waving."""
    import math
    p = Sculpt(150, 134)
    w = -8 if f else 0
    p.part('far_arm', 3)
    p.limb([(66, 66, 6), (56, 78, 5), (54, 88, 4)], 'n')
    for dx in (-4, 0, 4): p.limb([(54, 88, 2), (54 + dx, 94, 1.5)], 'n')
    p.part('tail', 8)
    p.limb([(54, 104, 14), (32, 116, 11), (14, 120, 8), (2, 112, 5), (0, 100, 3)], 'O')
    p.mark([(50, 96), (30, 108), (12, 112)], 1)
    p.part('far_leg', 5)
    p.limb([(84, 108, 10), (88, 122, 7)], 'n'); p.ell([80, 120, 100, 130], 'n')
    p.part('gills', 3)
    for i, a in enumerate((-.75, -.25, .25)):
        x0, y0 = 66, 30 + i*10
        tip = (x0 - 24*math.cos(a), y0 + 24*math.sin(a))
        p.limb([(x0, y0, 3.5), (tip[0], tip[1], 2)], 'P')
        for k in range(1, 4):
            bx, by = x0 - k*6*math.cos(a), y0 + k*6*math.sin(a)
            p.limb([(bx, by, 1.4), (bx - 2, by - 5, .7)], 'P'); p.limb([(bx, by, 1.4), (bx - 4, by + 3, .7)], 'P')
    p.part('body', 14)
    p.ell([44, 44, 104, 122], 'O')
    p.ell([66, 54, 104, 118], 'B')           # a pale belly
    p.part('crest', 3)
    for i in range(7):
        y = 52 + i*9
        p.poly([(48 - i*.8, y), (40 - i*.8, y + 4), (48 - i*.8, y + 8)], 'C')
    p.part('near_leg', 6)
    p.ell([48, 88, 80, 122], 'O')
    p.limb([(62, 114, 8), (62, 124, 6)], 'O'); p.ell([50 - f*2, 122, 76 - f*2, 132], 'O')
    for x in (52, 59, 66, 73): p.ell([x - f*2 - 2, 128, x - f*2 + 3, 133], 'O')
    p.part('head', 12)
    p.ell([60, 2, 124, 54], 'O')
    p.ell([92, 16, 144, 50], 'O')            # a broad, flat snout
    p.mark([(102, 42), (116, 47), (130, 45), (142, 38)], -3)   # a wide content smile
    p.dots([(134, 28), (138, 28)], -3)
    p.dots([(120, 40), (121, 40), (122, 41)], 1)
    p.part('eye', 4)
    p.ell([88, 6, 110, 28], 'X'); p.ell([95, 10 - f, 108, 25 - f], 'K'); p.pt([(98, 13 - f), (99, 13 - f), (98, 14 - f)], 'X')
    p.part('spots', 1)
    for x, y in ((70, 16), (78, 38), (114, 12), (126, 22), (54, 70), (58, 98), (90, 60), (50, 84)):
        p.ell([x, y, x + 6, y + 5], 'S')
    p.part('near_arm', 4)
    p.limb([(92, 70, 7), (112, 76, 6), (130, 68 + w, 5)], 'O')
    for i in range(4):
        a = -2.1 + i*.5
        p.limb([(130, 68 + w, 2.4), (130 + 10*math.cos(a), 68 + w + 10*math.sin(a), 1.6)], 'O')
    return p.render({'O': 'orange', 'n': 'orange_far', 'B': 'gold', 'C': 'red', 'S': 'red', 'P': 'plum'})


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
