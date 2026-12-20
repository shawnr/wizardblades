"""Giant Big Bads, each in several skins: one sculpt, rendered with different materials.

A Big Bad rolls its traits when it is forecast (wb.bigbad_variants.traits). Its colour picks
the skin here, so the Crimson Dragon and the Azure Dragon are the same drawing in different
paint. Sprites are named giant_<key>_<skin>_<frame>; the first skin in SKINS is the plain one
and also goes out as giant_<key>_<frame>, which js/figures.js falls back to.

Every giant faces right, stands on the bottom edge, and has two frames (0 and 1).
MOUTH says where a giant breathes from, in sprite pixels from its anchor (feet, middle).
"""
import math
from sculpt import Sculpt
from px import M, ramp
import beasts as B


def dim(r, k=.72):
    """The same ramp a step darker, for the far side of a creature."""
    return [tuple(int(c*k) for c in col) for col in r]


# ---------------------------------------------------------------- the dragon
DRAGON = {   # body, belly, wing membrane, horns and spines
    'crimson': (M['red'], M['gold'], ramp('#3a0a10', '#6a1420', '#9a2a2a', '#c8483a', '#e87a5a'), M['cream']),
    'azure':   (M['blue'], ramp('#2a4a6a', '#4a7a9a', '#7ab0c8', '#aad8e4', '#e0f6fa'), M['navy'], M['white']),
    'golden':  (M['gold'], M['cream'], M['orange'], M['brown']),
    'emerald': (M['green'], ramp('#4a4a14', '#7a7a24', '#aaa83c', '#d4d060', '#f4f09a'), M['moss'], M['cream']),
    'violet':  (M['purple'], M['plum'], ramp('#1a0a2a', '#32164e', '#4e2672', '#6e3e96', '#9666ba'), M['gold']),
}


def dragon(f, skin='crimson'):
    """A great dragon rearing up on its hind legs, wings spread, chest out, jaws open to breathe
    on the towers. Four legs, two wings, a long tail curling along the ground behind."""
    body, belly, memb, horn = DRAGON[skin]
    up = -12 if f else 0        # the wings beat
    jaw = 3 if f else 0         # the jaw works
    p = Sculpt(196, 150)
    # far wing, raised high behind the back
    p.part('far_wing', 2)
    p.wing((84, 46), [(70, -4 + up), (48, -8 + up), (26, 2 + up), (12, 22 + up), (24, 48)], 'w', scallop=3)
    # tail, sweeping back along the ground and up at the tip
    p.part('tail', 6)
    p.limb([(70, 118, 13), (46, 130, 10), (24, 136, 7), (6, 132, 5), (-6, 120, 3), (-8, 108, 1.5)], 'R')
    for i, (x, y) in enumerate(((58, 112), (40, 122), (22, 128), (6, 124))):
        p.poly([(x - 4, y), (x - 1, y - 8 + i), (x + 4, y)], 'H')
    p.poly([(-8, 110), (-14, 98), (-4, 102)], 'H')
    # far hind leg
    p.part('far_hind', 5)
    p.limb([(92, 118, 10), (104, 132, 7), (102, 144, 5)], 'r')
    p.poly([(94, 142), (114, 142), (116, 148), (92, 148)], 'r')
    # far front leg, reaching forward
    p.part('far_fore', 4)
    p.limb([(112, 70, 7), (130, 76, 5), (142, 70 + jaw, 4)], 'r')
    for i in range(3): p.limb([(142, 70 + jaw, 2), (150, 64 + i*4 + jaw, 1)], 'H')
    # the body, rearing diagonally
    p.part('body', 14)
    p.limb([(76, 116, 22), (92, 90, 20), (106, 64, 15)], 'R')
    p.scales([58, 64, 100, 132], -1, 6, 5)
    for x, y in ((66, 90), (74, 76), (84, 62), (94, 50)):
        p.poly([(x - 5, y + 3), (x - 4, y - 9), (x + 4, y)], 'H')       # back spines
    # belly plates down the chest
    p.poly([(108, 56), (118, 64), (114, 88), (104, 112), (90, 132), (80, 128), (94, 106), (104, 80)], 'B')
    for y in range(64, 128, 7): p.mark([(92 + (128 - y)*.2, y), (114 - (y - 64)*.22, y + 1)], -1)
    # the neck, curving up and forward
    p.part('neck', 8)
    p.limb([(104, 64, 12), (112, 44, 10), (124, 30, 9), (138, 26, 8)], 'R')
    for x, y in ((104, 44), (112, 30), (124, 20)): p.poly([(x, y + 4), (x - 6, y - 2), (x + 2, y - 3)], 'H')
    p.poly([(116, 40), (128, 34), (138, 34), (124, 46)], 'B')
    # the head, jaws open
    p.part('head', 6)
    p.ell([130, 10, 160, 36], 'R')
    p.poly([(150, 14), (176, 18), (180, 26), (152, 28)], 'R')            # upper jaw
    p.poly([(150, 30), (172, 32 + jaw), (168, 38 + jaw), (148, 36)], 'R')   # lower jaw
    p.poly([(156, 28), (176, 28), (172, 32 + jaw), (154, 31)], 'K')       # the open mouth
    p.pt([(160, 28), (166, 28), (171, 28), (163, 32 + jaw)], 'X')        # teeth
    p.pt([(176, 19)], 'K')                                               # nostril
    p.mark([(138, 14), (152, 16)], 2)                                    # brow ridge
    p.ell([143, 16, 151, 23], 'E'); p.pt([(148, 19), (148, 20)], 'K')     # a bright eye
    p.part('horns', 2)
    p.limb([(138, 12, 3), (128, 2, 2), (114, -2, .7)], 'H')
    p.limb([(146, 11, 2.4), (142, 0, 1.4), (134, -6, .6)], 'H')
    p.poly([(134, 30), (122, 30), (130, 38)], 'H')                       # cheek frill
    # near hind leg: a big haunch, the foot planted
    p.part('near_hind', 8)
    p.ell([60, 96, 102, 136], 'R')
    p.limb([(84, 128, 9), (96, 140, 6)], 'R')
    p.poly([(84 - f, 141), (108 - f, 141), (110 - f, 149), (82 - f, 149)], 'R')
    for x in (88, 96, 104): p.limb([(x - f, 146, 1.6), (x + 3 - f, 150, .8)], 'H')
    # near front leg, claws up
    p.part('near_fore', 5)
    p.limb([(104, 80, 8), (124, 90, 6), (140, 82 - jaw, 5)], 'R')
    for i in range(3): p.limb([(140, 82 - jaw, 2.4), (150, 76 + i*4 - jaw, 1.2)], 'H')
    # near wing, spread up and back over the body
    p.part('near_wing', 3)
    p.wing((92, 58), [(88, 6 + up), (64, -2 + up), (40, 8 + up), (24, 30 + up), (40, 66)], 'W', bone='H', scallop=3)
    return p.render({'R': body, 'r': dim(body), 'B': belly, 'W': memb, 'w': dim(memb, .8), 'H': horn})


# ---------------------------------------------------------------- the island turtle
TURTLE = {   # shell, skin, what grows on the island
    'mossy':      (M['brown'], M['moss'], M['green']),
    'blossoming': (M['wood'], M['teal'], ramp('#5a1838', '#a03060', '#d85a8a', '#f08cb0', '#ffc4da')),
    'snowy':      (M['stone'], M['grey'], M['white']),
    'coral':      (M['orange'], M['teal'], ramp('#5a1a2a', '#a03a4a', '#e0646a', '#f8988a', '#ffd0bc')),
}


def turtle(f, skin='mossy'):
    """A turtle the size of a county, plodding right, with a whole island on its shell:
    hills, trees and one small cottage with its chimney going."""
    shell, skin_r, grow = TURTLE[skin]
    step = 4 if f else 0
    p = Sculpt(200, 132)
    p.part('far_legs', 6)
    p.limb([(60, 104, 12), (54 - step, 126, 10)], 'a'); p.ell([42 - step, 120, 66 - step, 132], 'a')
    p.limb([(146, 104, 12), (154 + step, 126, 10)], 'a'); p.ell([142 + step, 120, 166 + step, 132], 'a')
    p.part('tail', 4)
    p.limb([(30, 100, 7), (14, 108, 4), (4, 106, 2)], 'A')
    # the shell: a high dome with plates
    p.part('shell', 16)
    p.ell([20, 46, 180, 118], 'S')
    p.rect([22, 96, 178, 112], 'S')
    for x0, x1 in ((40, 70), (72, 104), (106, 138), (140, 166)):
        p.mark([(x0, 68), (x0 + 6, 58), (x1 - 6, 58), (x1, 68), (x1 - 4, 86), (x0 + 4, 86), (x0, 68)], -1)
    p.mark([(24, 100), (176, 100)], -2)
    p.part('rim', 3)
    p.rect([18, 104, 182, 114], 's')
    for x in range(26, 178, 12): p.mark([(x, 104), (x, 114)], -1)
    # the island on top
    p.part('hills', 10)
    p.ell([38, 28, 116, 62], 'G'); p.ell([84, 16, 160, 60], 'G')
    p.part('trees', 4)
    for x, y, r in ((52, 26, 8), (66, 18, 9), (140, 14, 8), (154, 26, 7), (124, 8, 7)):
        p.limb([(x, y + r + 4, 1.6), (x, y + r, 1.4)], 'T'); p.ell([x - r, y - r, x + r, y + r], 'L')
    p.part('cottage', 2)
    p.rect([92, 6, 110, 20], 'C'); p.poly([(88, 8), (101, -4), (114, 8)], 'R')
    p.rect([96, 12, 100, 20], 'K'); p.rect([104, 10, 108, 14], 'E')
    p.rect([106, -6, 110, 2], 'R')
    p.dots([(108 + f, -10), (110 + f, -13), (107 + f, -16)], 2)
    # the head, out front, calm and patient
    p.part('neck', 8)
    p.limb([(170, 94, 13), (188, 86, 12), (200, 80, 11)], 'A')
    p.part('head', 8)
    p.ell([186, 62, 222, 94], 'A')
    p.mark([(206, 86), (214, 88), (220, 84)], -2)       # a small content smile
    p.ell([200, 70, 208, 78], 'K'); p.pt([(202, 72)], 'X')
    p.mark([(198, 68), (208, 66)], -2)                  # a heavy, sleepy lid
    # near legs, stumpy and wrinkled
    p.part('near_legs', 7)
    p.limb([(76, 108, 14), (70 + step, 126, 12)], 'A'); p.ell([56 + step, 120, 84 + step, 132], 'A')
    p.limb([(160, 108, 14), (166 - step, 126, 12)], 'A'); p.ell([152 - step, 120, 180 - step, 132], 'A')
    for x in (60, 68, 76): p.dots([(x + step, 130)], -2)
    for x in (156, 164, 172): p.dots([(x - step, 130)], -2)
    for y in (112, 118): p.mark([(66 + step, y), (82 + step, y)], -1); p.mark([(156 - step, y), (172 - step, y)], -1)
    return p.render({'S': shell, 's': dim(shell, .85), 'A': skin_r, 'a': dim(skin_r), 'G': grow, 'L': dim(grow, .9),
                     'T': M['wood'], 'C': M['paper'], 'R': M['red']})


# ---------------------------------------------------------------- the saucer
SAUCER = {'silver': (M['metal'], M['teal']), 'copper': (M['orange'], M['green'])}


def saucer(f, skin='silver'):
    """A flying saucer hovering low, a glass dome on top with someone small waving inside,
    lights blinking round the rim. The browser draws its beam as light, underneath."""
    hull, glow = SAUCER[skin]
    p = Sculpt(170, 86)
    p.part('dome', 10)
    p.ell([52, 6, 118, 56], 'D')
    p.part('pilot', 3)
    p.ell([74, 20, 96, 44], 'P'); p.ell([79, 26, 85, 32], 'K'); p.ell([86, 26, 92, 32], 'K')
    p.pt([(81, 28), (88, 28)], 'X'); p.mark([(80, 38), (85, 40), (90, 38)], -2)
    p.limb([(94, 36, 2), (104, 26 - 4*f, 1.6)], 'P')         # a wave
    p.limb([(80, 20, 1), (76, 12, .7)], 'P'); p.limb([(90, 20, 1), (94, 12, .7)], 'P')
    p.ell([73, 9, 79, 15], 'g'); p.ell([91, 9, 97, 15], 'g')
    p.part('hull', 12)
    p.ell([6, 38, 164, 76], 'H')
    p.ell([34, 58, 136, 84], 'h')
    p.mark([(10, 58), (160, 58)], 2)
    p.part('lights', 1)
    for i, x in enumerate(range(18, 156, 14)):
        on = (i + f) % 2 == 0
        p.ell([x - 3, 54, x + 3, 60], 'g' if on else 'h')
    p.part('glass', 1)
    p.mark([(60, 20), (66, 12), (74, 9)], 2)
    return p.render({'H': hull, 'h': dim(hull, .8), 'D': ramp('#2a3a5a', '#4a6a8a', '#7aa2c0', '#b0d4e4', '#e8f8ff'),
                     'P': M['goblin'], 'g': glow})


# ---------------------------------------------------------------- new colours for the first two giants
def _swap(draw, f, mats):
    """Draw one of beasts.py's giants with some of its materials swapped for this skin."""
    keep = {k: M[k] for k in mats}
    try:
        M.update(mats)
        return draw(f)
    finally:
        M.update(keep)


AXO = {   # axolotl colours: the plain pink, a golden albino, a dark melanoid and a wild olive
    'pink': {},
    'golden': {'axo': ramp('#6a4a1c', '#b08a3c', '#e8c464', '#f8e4a0', '#fffadc'), 'axo_far': ramp('#4a3010', '#86642a', '#b89448', '#d8bc78', '#eed8aa'),
               'gill': ramp('#6a2a10', '#b04a20', '#e07a3a', '#f8a868', '#ffd4a8'), 'fin': ramp('#6a5a30', '#a8925a', '#d8c48a', '#efe2b8', '#fffbe8')},
    'midnight': {'axo': ramp('#14121e', '#2a2638', '#423c58', '#5e5878', '#827c9e'), 'axo_far': ramp('#0c0a14', '#1c1828', '#2e2a3e', '#443e58', '#5e5878'),
                 'gill': ramp('#2a1040', '#4a1e6a', '#6e3698', '#9a5ac4', '#c48ae8'), 'fin': ramp('#1e1a2e', '#36304a', '#504a6a', '#6e688a', '#9490b0')},
    'olive': {'axo': ramp('#1e2412', '#3a4422', '#5a6a36', '#7e9050', '#a8b876'), 'axo_far': ramp('#12180a', '#262e16', '#3e4a26', '#58683a', '#788a54'),
              'gill': ramp('#3a1a1a', '#6a2e2a', '#9a4a3a', '#c46e54', '#e09a7a'), 'fin': ramp('#2a2e1e', '#4a5036', '#6e7650', '#949c70', '#bcc49a')},
}
MOTH = {   # the plain cream moth, a pale green luna moth and a pink and yellow rosy maple moth
    'pale': {},
    'luna': {'cream': ramp('#2a4a2a', '#4a7a44', '#7ab066', '#aad890', '#e0f8c8'), 'brown': ramp('#2a1430', '#4a2450', '#6e3a72', '#94588e', '#b880ac'),
             'white': ramp('#3a5a3a', '#6a906a', '#9ac49a', '#cce8c4', '#f4fff0')},
    'rosy': {'cream': ramp('#6a2a48', '#a84a74', '#e07aa4', '#f6aac8', '#ffd8ea'), 'brown': ramp('#6a5214', '#a88424', '#dcb43c', '#f4d866', '#fff4a8'),
             'white': ramp('#6a5a2a', '#a89048', '#e0c46a', '#f6e49a', '#fffbd4'), 'gold': ramp('#6a2a48', '#a84a74', '#e07aa4', '#f6aac8', '#ffd8ea')},
}


def newt(f, skin='pink'): return _swap(B.newt, f, AXO[skin])
def moth(f, skin='pale'): return _swap(B.moth, f, MOTH[skin])


DRAW = {'dragon': dragon, 'turtle': turtle, 'saucer': saucer, 'newt': newt, 'moth': moth}
SKINS = {'dragon': list(DRAGON), 'turtle': list(TURTLE), 'saucer': list(SAUCER), 'newt': list(AXO), 'moth': list(MOTH)}
