"""The attackers that come alone (wb.foes, solo = true): about twice your wizard's height, two frames. See bosskit.py."""
import math
from bosskit import Boss, GROUND, RAMPS
import foes_band  # noqa: F401  (its colours)
from bosses_folk import drag_wing, torso
from px import ramp

RAMPS.update({
    'scale':  ramp('#5c0a2a', '#9a1c3c', '#dc3c4c', '#fa7664', '#ffb890'),
    'plume':  ramp('#4a2412', '#7c4420', '#b06c34', '#d89c58', '#f6cc90'),
    'clay':   ramp('#4a2c20', '#7a4c34', '#ac7450', '#d4a076', '#f4cca4'),
    'ink':    ramp('#4a0e4a', '#7e2078', '#b844a8', '#e47cd0', '#ffb8ec'),
    'sand':   ramp('#7a4a10', '#b47c20', '#e0ac40', '#f8d47c', '#fff0bc'),
    'flame':  ramp('#a01c08', '#e04a10', '#ff8a20', '#ffc44a', '#fff4a0'),
    'hydra':  ramp('#0c4048', '#187078', '#2ca8a4', '#64d8c4', '#b4fce4'),
    'lime':   ramp('#24500c', '#40801a', '#6cb42c', '#a4e050', '#dcfc9c'),
})


class Beast(Boss):
    """Mouths, chains and seams are drawn as clean lines at this size."""
    def limb(self, spine, ch, steps=3):
        w = max(r for _, _, r in spine)
        if w > 1.35: return super().limb(spine, ch, steps)
        for (x0, y0, _), (x1, y1, _) in zip(spine, spine[1:]): self.line([(round(x0), round(y0)), (round(x1), round(y1))], ch, 1 if w < 1 else 2)


def paw(p, x, m, w=11, n=3, claw='bone'):
    p.next(5); p.ell([x - w, 118, x + w, 131], m)
    for i in range(n): p.next(2); p.limb([(x - w*.4 + i*w*.55, 127, 2), (x - w*.4 + i*w*.55 + 3, 130, 1.2)], claw)


def dragon(f):
    """Has written a poem. It is about you. It is not finished."""
    p = Beast(120, 132, f); b = 2*f
    drag_wing(p, 60, 72, [(66, 34 - 6*f), (84, 24 - 6*f), (96, 40 - 4*f), (90, 62)], 'velvet', 'scale')
    p.next(7); p.limb([(38, 116, 11), (18, 124, 8), (0, 122, 6), (-10, 110, 4), (-8, 100 + 2*f, 2)], 'scale'); p.next(3); p.poly([(-8, 104 + b), (-18, 92 + b), (-8, 84 + b), (2, 94 + b)], 'star')
    p.next(12); p.ell([26, 72, 78, 130], 'scale'); p.next(7); p.ell([44, 78, 76, 128], 'custard'); [p.mark([(48, y), (60, y + 3), (74, y)], -1, 2) for y in (90, 100, 110, 119)]
    paw(p, 38, 'scale', 13); paw(p, 72, 'scale', 12)
    drag_wing(p, 38, 80, [(30, 42 - 8*f), (6, 34 - 8*f), (-12, 50 - 6*f), (-10, 72), (12, 88)], 'velvet', 'scale')
    p.next(9); p.limb([(56, 80, 13), (60, 60, 12)], 'scale'); p.next(3); [p.poly([(x - 5, y + 6), (x - 8, y - 6), (x + 6, y - 1)], 'star') for x, y in ((40, 72), (43, 58))]
    for s in (-1, 1): p.next(3); p.limb([(62 + s*12, 32 + b, 3.6), (62 + s*19, 20 + b, 2.8), (62 + s*15, 10 + b, 1)], 'bone')
    p.next(12); p.ell([40, 26 + b, 88, 66 + b], 'scale'); p.next(7); p.ell([58, 44 + b, 98, 68 + b], 'scale'); p.next(1); p.ell([88, 48 + b, 92, 52 + b], 'K'); p.ell([80, 47 + b, 84, 51 + b], 'K')
    p.eyes(70, 38 + b, 20, 8, (.5, .4), lid=.2, mat='scale', brow='sad', bw=1.8); p.next(2); p.drop(56, 53 + b, 2.6, 'comet'); p.smile(78, 60 + b, 18, -3, 1.2)
    p.next(5); p.ell([42, 14 + b, 86, 30 + b], 'curse'); p.next(3); p.limb([(62, 15 + b, 2), (60, 9 + b, 1.4)], 'curse')                      # a beret, for poetry
    p.arm([(74, 82), (90, 88), (98, 80)], 'scale', 'scale', 5, 5); p.next(3); p.poly([(88, 62), (120, 62), (120, 112), (126, 120), (94, 120), (88, 112)], 'crumb'); p.next(3); p.limb([(86, 62, 3.4), (122, 62, 3.4)], 'crumb'); p.next(1)
    [p.d_line(93, 114 - (i*7 % 13), 70 + i*5, '#8a7098') for i in range(8)]; p.next(1); p.star(108, 114, 4, '#e03c50')
    p.arm([(50, 84), (60, 100), (78, 98 - 3*f)], 'scale', 'scale', 5, 5); p.next(3); p.limb([(80, 106 - 3*f, 1), (88, 88 - 3*f, 2.4), (92, 74 - 3*f, 1)], 'white')
    return p.go()


def griffin(f):
    """The book was due in the spring. The griffin knows which spring."""
    p = Beast(120, 132, f); u = -10*f
    p.next(4); p.limb([(18, 106, 4), (0, 112, 3.4), (-10, 98, 3), (-6, 88 + 2*f, 2)], 'sand'); p.next(4); p.ell([-14, 78 + 2*f, 0, 92 + 2*f], 'plume')
    p.next(12); p.ell([12, 78, 58, 128], 'sand'); p.next(10); p.ell([34, 66, 80, 122], 'snow'); [p.mark([(x, y), (x + 4, y + 4), (x + 8, y)], -1) for x, y in ((50, 88), (60, 88), (55, 96), (64, 98), (48, 104), (58, 107))]
    paw(p, 28, 'sand', 14); p.next(4); p.limb([(66, 112, 5), (68, 124, 4)], 'sun'); p.next(3); [p.limb([(68, 125, 2.4), (68 + d, 129, 1.8)], 'sun') for d in (-7, 2, 10)]
    p.next(3); p.feathers([(44, 80), (26, 54 + u*.5), (4, 42 + u), (-14, 44 + u)], (-.35, 1), 'plume', 14, 34, 3.4, 5)
    p.next(9); p.limb([(60, 78, 13), (64, 58, 13)], 'snow'); p.next(3); [p.poly([(48 - i*2, 34 + i*9), (36 - i, 30 + i*10), (46, 46 + i*9)], 'snow') for i in range(4)]
    p.next(12); p.ell([44, 24, 90, 64], 'snow'); [(p.next(3), p.poly([(x, 32), (x - 7, 12 - f), (x + 9, 26)], 'plume')) for x in (52, 76)]
    p.next(5); p.poly([(80, 40), (96, 42), (106, 50), (104, 62), (97, 55), (82, 56)], 'sun'); p.next(1); p.limb([(83, 52, .8), (97, 52, .8)], 'K'); p.ell([88, 45, 91, 48], 'K')
    p.eyes(70, 41, 20, 7, (.4, .4), lid=.35, mat='snow', brow='angry', bw=1.8); p.next(2); [p.limb([(x + 10*math.cos(a*.35), 42 + 10*math.sin(a*.35), 1.2) for a in range(19)], 'cap') for x in (60, 80)]; p.limb([(48, 40, .9), (42, 46, .9), (44, 60, .9)], 'gold')
    p.arm([(66, 84), (84, 92), (94, 86 - 3*f)], 'sun', 'sun', 4, 4.4)
    for i, (m, w) in enumerate((('sea', 34), ('velvet', 30), ('grass', 32))): y = 96 - i*8 - 3*f; p.next(3); p.rect([86 - (i % 2)*2, y - 7, 86 + w, y], m); p.next(1); p.d_line(90, 84 + w, y - 1, '#fff6d8')
    p.next(3); p.poly([(94, 70 - 3*f), (120, 66 - 3*f), (122, 54 - 3*f), (96, 58 - 3*f)], 'white'); p.text(109, 63 - 3*f, 'LATE', '#e03c30')
    return p.go()


def eagle(f):
    """House-hunting. Has questions about the roof."""
    p = Beast(120, 132, f); u = -12*f
    p.next(5); [p.poly([(26, 104), (2 + i*4, 122 + i*3), (12 + i*4, 126 + i*2)], 'white') for i in range(3)]
    p.next(12); p.poly([(28, 70), (66, 62), (78, 92), (62, 120), (32, 118), (20, 98)], 'plume'); [p.mark([(x, y), (x + 4, y + 5), (x + 8, y)], -1) for y in (82, 92, 102) for x in (44, 54, 64)]
    for x in (42, 60): p.next(3); p.limb([(x, 114, 5), (x, 124, 2.6)], 'sun'); p.next(3); [p.limb([(x, 125, 2.4), (x + d, 129, 1.8)], 'sun') for d in (-7, 2, 9)]
    p.next(3); p.feathers([(38, 76), (18, 54 + u*.5), (-4, 40 + u), (-20, 38 + u)], (-.3, 1), 'earth', 16, 40, 4, 5.5)
    p.next(9); p.poly([(40, 78), (46, 50), (78, 50), (76, 76), (68, 84), (62, 77), (55, 86), (48, 78)], 'snow')
    p.next(12); p.ell([38, 22, 86, 66], 'snow'); p.next(3); [p.poly([(46 - i*3, 28 + i*8), (30 - i*2, 22 + i*9), (44, 40 + i*7)], 'snow') for i in range(4)]
    p.next(6); p.poly([(76, 38), (94, 39), (106, 48), (105, 66), (97, 58), (78, 58)], 'sun'); p.next(1); p.limb([(79, 53, .8), (96, 54, .8)], 'K'); p.ell([87, 43, 90, 46], 'K')
    p.eyes(66, 40, 21, 7.5, (.5, .2), lid=.25, mat='snow', brow='angry', bw=2.2)
    p.next(5); p.ell([42, 10, 80, 30], 'sea'); p.next(3); p.ell([36, 22, 88, 30], 'sea'); p.next(1); p.d_line(44, 79, 21, '#ffe670'); p.d_line(44, 79, 22, '#ffe670')
    p.next(3); p.limb([(70, 82, 6), (86, 90, 5), (94, 86 - 4*f, 3.4)], 'earth'); p.pole(95, 128, 95, 56 - 4*f, 'wood', 1.8); p.next(3); p.rect([80, 48 - 4*f, 122, 74 - 4*f], 'white'); p.text(101, 55 - 4*f, 'NEST', '#e03c30'); p.text(101, 65 - 4*f, 'WTD', '#26305a')
    p.next(4); p.rect([2, 112, 22, 128], 'leath'); p.next(2); p.limb([(8, 112, 1.4), (8, 107, 1.4), (16, 107, 1.4), (16, 112, 1.4)], 'leath'); p.next(1); p.rect([10, 117, 14, 120], '#ffd36e')
    return p.go()


def wyvern(f):
    """Hic."""
    p = Beast(110, 132, f); b = -5*f; g = 3*f
    p.next(6); p.limb([(34, 114, 9), (14, 124, 7), (-4, 120, 5), (-12, 106, 3.4), (-6, 98, 1.6)], 'lime'); p.next(3); p.poly([(-10, 102), (-16, 90), (-2, 92)], 'cone')
    for x in (38, 58): p.next(5); p.limb([(x, 112 + b*.4, 7), (x + 2, 124, 5)], 'lime'); paw(p, x + 4, 'lime', 10)
    p.next(12); p.ell([24 - g*.5, 70 + b, 74 + g, 120 + b*.4], 'lime'); p.next(7); p.ell([40, 76 + b, 74 + g, 118 + b*.4], 'custard'); [p.mark([(44, y + b), (58, y + 3 + b), (72, y + b)], -1, 2) for y in (90, 99, 108)]
    drag_wing(p, 38, 82 + b, [(34, 46 - 9*f), (12, 34 - 9*f), (-8, 46 - 7*f), (-12, 66), (8, 86)], 'cone', 'lime')
    for x, y in ((38, 66), (34, 52)): p.next(3); p.poly([(x - 4, y + 7 + b), (x - 9, y - 6 + b), (x + 7, y - 1 + b)], 'cone')
    for s in (-1, 1): p.next(3); p.limb([(58 + s*13, 30 + b, 3.4), (58 + s*18, 18 + b, 2.4), (58 + s*22, 12 + b, 1)], 'bone')
    p.next(13); p.ell([32, 24 + b, 86, 74 + b], 'lime'); p.next(6); p.ell([36 - g, 48 + b, 56, 68 + b], 'lime'); p.ell([68, 48 + b, 90 + g, 68 + b], 'lime')                       # cheeks, full of hiccup
    p.eyes(63, 41 + b, 22, 9, (0, -.3 if f else .1), brow='up' if f else 'sad', bw=1.8, pupil=.34 if f else .5); p.blush(62, 60 + b, 40, 4)
    if f: p.next(1); p.ell([57, 56 + b, 70, 69 + b], 'K'); p.ell([59, 58 + b, 68, 67 + b], '#a01c30')
    else: p.next(1); p.limb([(56, 62 + b, 1.2), (60, 60 + b, 1.2), (64, 62 + b, 1.2), (68, 60 + b, 1.2)], 'K')
    r = 7 + 3*f; x, y = 99 + 6*f, 56 - 8*f; p.next(3); p.limb([(x + r*math.cos(a*.35), y + r*math.sin(a*.35), 2.4) for a in range(19)], 'cloud'); p.next(3); p.limb([(108 + 4.6*math.cos(a*.4), 32 - 6*f + 4.6*math.sin(a*.4), 1.6) for a in range(17)], 'cloud')     # smoke rings
    p.arm([(66, 84 + b), (84, 92 + b), (94, 88 + b)], 'lime', 'lime', 4, 4.4); p.next(4); p.poly([(88, 74 + b), (104, 74 + b), (101, 96 + b), (91, 96 + b)], 'foam'); p.next(1); p.poly([(89.6, 80 + b), (102.6, 80 + b), (100, 94 + b), (92, 94 + b)], '#54aee6'); p.d_line(90, 102, round(80 + b), '#ffffff')
    return p.go()


def pegasus(f):
    """Has made posters."""
    p = Beast(124, 132, f); u = -11*f; n = 2*f - 1
    p.next(4); [p.limb([(18, 86 + k*3, 5), (2 - k, 92 + k*4, 5), (-4 + k*2, 112 + k*3 + f, 2)], m) for k, m in enumerate(('comet', 'sea', 'comet'))]
    for x, l in ((30, 2*n), (62, -2*n)): p.next(4); p.limb([(x, 102, 6), (x + l, 124, 4.4)], 'cloud'); p.next(3); p.rect([x - 6 + l, 122, x + 6 + l, 130], 'gold')
    p.next(12); p.ell([14, 76, 74, 112], 'snow')
    for x, l in ((22, -2*n), (54, 2*n)): p.next(4); p.limb([(x, 100, 7), (x + l, 124, 4.6)], 'snow'); p.next(3); p.rect([x - 6 + l, 122, x + 7 + l, 130], 'gold')
    p.next(9); p.limb([(62, 90, 13), (70, 66, 11), (74, 50, 10)], 'snow')
    for k, (x, y) in enumerate(((60, 28), (52, 40), (50, 54), (48, 68))): p.next(5); p.ell([x - 9, y - 8, x + 8, y + 10], ('comet', 'sea')[k % 2])
    p.next(3); p.feathers([(44, 84), (28, 58 + u*.5), (8, 42 + u), (-10, 38 + u)], (-.35, 1), 'white', 14, 36, 3.8, 5)
    p.next(4); p.poly([(64, 26), (62, 8), (75, 21)], 'snow'); p.next(12); p.ell([56, 20, 96, 58], 'snow'); p.next(8); p.ell([74, 36, 108, 62], 'pinkish'); p.next(1); p.ell([98, 42, 101, 46], 'K'); p.ell([90, 41, 93, 45], 'K'); p.next(5); p.ell([58, 12, 82, 28], 'comet')
    p.eyes(79, 34, 20, 8, (.5, .4), lid=.15, mat='snow', brow='sad', bw=1.8); p.smile(94, 54, 14, -3, 1.2); p.next(2); p.drop(66, 49 + 3*f, 2.8, 'comet')
    p.next(3); p.limb([(58, 72, 2.2), (72, 78, 2.2), (82, 70, 2.2)], 'leath'); p.next(3); p.rect([68, 76, 112, 118], 'crumb'); p.text(90, 83, 'LOST', '#e03c30'); p.next(5); p.ell([82, 90, 98, 106], 'peach'); p.next(3); p.ell([78, 86, 102, 94], 'leath'); p.next(1); p.ell([86, 96, 88, 98], 'K'); p.ell([92, 96, 94, 98], 'K'); p.limb([(87, 102, .8), (90, 103, .8), (93, 102, .8)], 'K'); p.next(1); p.d_line(74, 105, 111, '#8a7098'); p.d_line(78, 101, 114, '#8a7098')
    return p.go()


def kraken(f):
    """A table for one, please. Eight chairs."""
    p = Beast(130, 132, f); n = 3*f
    for i, (x0, x1, x2, y2) in enumerate(((36, 12, -10, 112 - n), (84, 108, 128, 114 + n), (46, 26, 4, 126), (76, 98, 118, 127))): p.next(5); p.limb([(x0, 98, 9), (x1, 120, 7), (x2, y2, 3), (x2 + (-4 if i % 2 == 0 else 4), y2 - 9, 1.8)], 'ink')
    for x in (44, 60, 76): p.next(5); p.limb([(x, 104, 8), (x + (x - 60)*.4, 122, 7), (x + (x - 60)*.9 + 5, 128, 3)], 'ink'); [(p.next(1), p.ell([x + (x - 60)*.3 - 2, y - 2, x + (x - 60)*.3 + 2, y + 1], '#ffd0f0')) for y in (114, 121)]
    p.next(16); p.ell([22, 22, 98, 102], 'ink'); [(p.next(1), p.ell([x - r, y - r, x + r, y + r], '#d468c4')) for x, y, r in ((36, 44, 4), (46, 34, 2.6), (31, 58, 2.4))]
    p.eyes(66, 62, 28, 11, (.4, .1), lid=.3, mat='ink', brow='up', bw=2); p.smile(70, 82, 14, 2.4, 1.3); p.blush(67, 77, 48, 4)
    p.next(4); p.poly([(46, 90), (62, 96), (46, 104)], 'cap'); p.poly([(80, 90), (64, 96), (80, 104)], 'cap'); p.ell([58, 92, 68, 101], 'cap')
    p.tophat(56, 30, 30, 22, 'hairk', 'star', -2)
    p.next(5); p.limb([(90, 90, 8), (110, 84, 6), (116, 64 - n, 4), (108, 54 - n, 2.4)], 'ink'); p.next(3); p.rect([98, 30 - n, 126, 62 - n], 'velvet'); p.next(1); p.rect([101, 33 - n, 123, 59 - n], '#fff6e0'); p.text(112, 38 - n, 'MENU', '#8a1030'); [p.d_line(104, 120 - (i % 2)*4, 45 + i*4 - n, '#a08898') for i in range(4)]
    p.next(5); p.limb([(30, 90, 8), (8, 84, 6), (0, 66 + n, 4)], 'ink'); p.next(2); p.limb([(0, 72 + n, 1.6), (0, 52 + n, 1.8)], 'steel'); [p.limb([(d, 52 + n, 1), (d, 40 + n, 1)], 'steel') for d in (-5, -1.5, 2, 5)]; p.limb([(-5, 53 + n, 1.6), (5, 53 + n, 1.6)], 'steel')
    return p.go()


def sphinx(f):
    """One more riddle. This one is good."""
    p = Beast(130, 132, f); b = f*2
    p.next(4); p.limb([(12, 110, 4), (-6, 112, 3.6), (-16, 98 - 3*f, 3), (-10, 88 - 3*f, 2)], 'sand'); p.next(4); p.ell([-16, 78 - 3*f, -2, 92 - 3*f], 'crust')
    p.next(13); p.ell([0, 78, 56, 130], 'sand'); p.next(12); p.poly([(20, 82), (76, 74), (90, 100), (88, 128), (20, 128)], 'sand'); p.next(9); p.ell([4, 92, 44, 131], 'sand')
    p.next(6); p.limb([(72, 118, 8), (100, 124, 7)], 'sand'); paw(p, 104, 'sand', 12, claw='white')
    p.next(8); p.poly([(34, 28 + b), (44, 12 + b), (84, 12 + b), (94, 28 + b), (102, 88 + b), (80, 92 + b), (48, 92 + b), (26, 88 + b)], 'sea')
    for i in range(6): p.next(2); y = 34 + i*10 + b; p.limb([(37 - i*2, y + 3, 2), (45, y, 2)], 'star'); p.limb([(84, y, 2), (92 + i*2, y + 3, 2)], 'star')
    p.next(12); p.ell([42, 22 + b, 88, 72 + b], 'umber'); p.next(5); p.poly([(42, 34 + b), (44, 18 + b), (86, 18 + b), (88, 34 + b), (66, 27 + b)], 'star'); p.next(4); p.limb([(66, 24 + b, 3.4), (68, 12 + b, 3), (73, 6 + b, 3.2)], 'grass'); p.next(1); p.pt([(74, 5 + b), (75, 5 + b)], 'X')
    p.eyes(69, 43 + b, 22, 8, (.5, .1), lid=.42, mat='umber', brow='up', bw=1.8); p.next(1); [p.limb([(x, 47 + b, 1), (x + d, 49 + b, 1)], 'K') for x, d in ((49, -4), (89, 3))]; p.next(4); p.ell([66, 48 + b, 75, 56 + b], 'umber')
    p.next(1); p.limb([(58, 61 + b, 1.2), (68, 64 + b, 1.2), (79, 59 + b, 1.2)], 'K'); p.next(4); p.rect([64, 70 + b, 73, 86 + b], 'star'); [p.mark([(64, y + b), (73, y + b)], -2) for y in (74, 78, 82)]
    p.next(5); p.poly([(44, 88 + b), (88, 88 + b), (84, 98 + b), (66, 104 + b), (48, 98 + b)], 'comet')
    p.next(9); p.puffs([(110, 40 - 3*f, 15), (124, 40 - 3*f, 13), (117, 32 - 3*f, 12), (118, 48 - 3*f, 12)], 'white', 6); p.next(3); p.ell([102, 60 - 2*f, 110, 67 - 2*f], 'white'); p.text(118, 40 - 3*f, '?', '#7a38c0', 'huge')
    return p.go()


def minotaur(f):
    """Between mazes. Has the boxes, and the lamp."""
    p = Beast(110, 132, f); b = 2*f
    for x, l in ((36, 3*f), (62, 3 - 3*f)): p.next(6); p.limb([(x, 98, 10), (x, 120 - l, 7)], 'suit'); p.next(4); p.poly([(x - 9, 130 - l), (x - 6, 119 - l), (x + 7, 119 - l), (x + 12, 130 - l)], 'hairk')
    torso(p, 49, 60 + b, 106, 32, 24, 'cap', 13); [p.mark([(x, 62 + b), (x, 104)], 1, 2) for x in (28, 40, 52, 64, 76)]; [p.mark([(18, y + b), (82, y + b)], -1, 2) for y in (72, 84, 96)]
    for s in (-1, 1): p.next(5); p.limb([(54 + s*20, 34 + b, 6), (54 + s*34, 30 + b, 5), (54 + s*38, 14 + b, 1.6)], 'bone'); p.next(4); p.ell([54 + s*24 - 9, 38 + b, 54 + s*24 + 9, 49 + b], 'fur')
    p.next(13); p.ell([30, 18 + b, 80, 66 + b], 'fur'); p.puffs([(46, 20 + b, 7), (56, 16 + b, 8), (66, 20 + b, 7)], 'earth', 5); p.next(8); p.ell([44, 44 + b, 88, 70 + b], 'crumb'); p.next(1); p.ell([56, 50 + b, 61, 55 + b], 'K'); p.ell([74, 50 + b, 79, 55 + b], 'K'); p.next(2); p.limb([(67 + 6*math.cos(a*.4), 57 + b + 6*math.sin(a*.4), 1.4) for a in range(0, 9)], 'gold')
    p.eyes(60, 36 + b, 22, 7.5, (.5, .3), lid=.4, mat='fur', brow='sad', bw=2); p.next(1); p.limb([(58, 66 + b, 1), (67, 64 + b, 1), (76, 66 + b, 1)], 'K')
    p.next(5); p.rect([60, 82 + b, 112, 116 + b], 'crust'); p.next(2); p.rect([82, 82 + b, 90, 116 + b], 'crumb')
    p.pole(100, 82 + b, 100, 62 + b, 'gold', 1.6); p.next(4); p.poly([(88, 64 + b), (112, 64 + b), (106, 48 + b), (94, 48 + b)], 'star'); p.next(4); p.ell([64, 72 + b, 80, 84 + b], 'grass'); p.next(3); p.poly([(66, 79 + b), (78, 79 + b), (76, 86 + b), (68, 86 + b)], 'cone')                      # everything it owns
    p.arm([(18, 70 + b), (22, 100 + b), (54, 112 + b)], 'cap', 'fur', 7, 7); p.arm([(80, 72 + b), (94, 94 + b), (88, 106 + b)], 'cap', 'fur', 6, 6)
    return p.go()


def hydra(f):
    """Lunch. Five heads, one bill."""
    p = Beast(134, 132, f)
    p.next(6); p.limb([(24, 114, 10), (2, 124, 7), (-14, 118, 4), (-18, 106, 1.8)], 'hydra')
    N = ((34, 88, 8, 58, 6, 34, 'giggle'), (46, 82, 32, 44, 34, 12, 'sun'), (60, 80, 64, 40, 66, 4, 'cap'), (74, 84, 94, 50, 98, 20, 'curse'), (84, 92, 114, 74, 122, 56, 'lime'))
    for i, (x0, y0, x1, y1, x2, y2, m) in enumerate(N):
        k = 3*(1 if (i + f) % 2 else -1); p.next(6); p.limb([(x0, y0, 9), (x1, y1, 7), (x2, y2 + 8 + k, 6.4)], 'hydra')
    p.next(14); p.ell([14, 72, 94, 130], 'hydra'); p.next(8); p.ell([40, 82, 92, 130], 'custard'); [p.mark([(46, y), (66, y + 4), (88, y)], -1, 2) for y in (94, 104, 114, 123)]
    paw(p, 30, 'hydra', 14); paw(p, 86, 'hydra', 13)
    for i, (x0, y0, x1, y1, x2, y2, m) in enumerate(N):
        k = 3*(1 if (i + f) % 2 else -1); y = y2 + k
        p.next(3); [p.poly([(x2 - 8 + j*6, y - 7), (x2 - 8 + j*6, y - 17), (x2 - 1 + j*6, y - 8)], m) for j in range(3)]
        p.next(9); p.ell([x2 - 13, y - 11, x2 + 13, y + 12], 'hydra'); p.next(6); p.ell([x2 - 4, y, x2 + 20, y + 14], 'hydra')
        p.eyes(x2 + 3, y - 3, 12, 5, ((.6, .2), (-.6, .1), (.1, -.6), (-.6, .3), (.6, .4))[i], brow=('angry', 'flat', 'up', 'angry', 'sad')[i], lid=(.2, .4, 0, .2, .3)[i], mat='hydra', bw=1.2)
        if i in (0, 3): p.next(1); p.poly([(x2 + 1, y + 6), (x2 + 17, y + 5), (x2 + 10, y + 13)], 'K'); p.poly([(x2 + 5, y + 8), (x2 + 14, y + 7.4), (x2 + 10, y + 12)], '#e84060')
        else: p.smile(x2 + 9, y + 8, 11, 2 if i == 2 else -2, 1)
    p.next(4); p.poly([(54, 78), (82, 78), (86, 100), (68, 108), (52, 100)], 'white'); p.next(1); p.ell([60, 90, 65, 95], '#dc5a1c'); p.ell([72, 86, 75, 89], '#dc5a1c')
    p.arm([(24, 92), (6, 98), (-2, 88)], 'hydra', 'hydra', 5, 5, fingers=0); p.next(2); p.limb([(-3, 96, 1.6), (-6, 72, 1.6)], 'steel'); p.next(3); p.ell([-11, 60, -1, 74], 'steel')
    p.arm([(92, 104), (108, 108), (118, 104)], 'hydra', 'hydra', 5, 5, fingers=0); p.next(3); p.ell([104, 94, 138, 102], 'white'); p.next(5); p.ell([112, 84, 130, 98], 'crust'); p.next(3); p.limb([(128, 88, 2.4), (136, 82, 2.4)], 'white')
    return p.go()


def golem(f):
    """Instructions: step one, go to the tower. (The rest of the page is missing.)"""
    p = Beast(110, 132, f); b = 2*f
    for x, l in ((34, 3*f), (66, 3 - 3*f)): p.next(6); p.rect([x - 11, 96, x + 10, 124 - l], 'clay'); p.next(5); p.poly([(x - 14, 130 - l), (x - 12, 117 - l), (x + 12, 117 - l), (x + 17, 130 - l)], 'clay')
    p.next(9); p.poly([(8, 62 + b), (18, 52 + b), (82, 52 + b), (92, 62 + b), (84, 106), (16, 106)], 'clay'); [p.mark(q, -2) for q in ([(16, 74 + b), (26, 78 + b), (24, 90 + b)], [(74, 60 + b), (80, 70 + b), (90, 70 + b)], [(30, 100), (36, 92), (46, 96)])]
    p.puffs([(14, 58 + b, 6), (24, 53 + b, 7), (34, 52 + b, 5)], 'grass', 4); p.next(2); p.limb([(24, 50 + b, 1.2), (22, 38 + b, 1.2)], 'grass'); p.next(3); p.star(21, 34 + b, 7, 'giggle', 5, .6); p.next(1); p.ell([19, 32 + b, 23, 36 + b], '#ffe670')
    p.next(9); p.poly([(30, 16 + b), (36, 10 + b), (76, 10 + b), (82, 16 + b), (80, 56 + b), (72, 60 + b), (40, 60 + b), (32, 56 + b)], 'clay'); p.next(4); p.rect([30, 20 + b, 84, 28 + b], 'clay'); p.next(3); p.rect([45, 12 + b, 71, 21 + b], 'crumb'); p.text(58, 17 + b, 'GO', 'K')
    p.next(1); p.rect([38, 28 + b, 80, 43 + b], '#22120e'); [p.ell([x - 6, 29 + b, x + 6, 42 + b], '#ffd84a') for x in (50, 69)]; [p.ell([x - 3 + 2, 32 + b, x + 3 + 2, 39 + b], '#fffbd0') for x in (50, 69)]
    p.next(1); p.rect([46, 48 + b, 74, 54 + b], '#22120e'); [p.rect([x, 48 + b, x + 1, 54 + b], '#7a4c34') for x in (53, 60, 67)]
    p.arm([(12, 66 + b), (0, 84), (2, 104)], 'clay', 'clay', 9, 9, fingers=0); p.arm([(90, 66 + b), (106, 78), (106, 66 - 3*f)], 'clay', 'clay', 8, 8, fingers=0)
    p.next(3); p.poly([(90, 30 - 3*f), (122, 30 - 3*f), (122, 52 - 3*f), (116, 48 - 3*f), (111, 55 - 3*f), (105, 49 - 3*f), (99, 56 - 3*f), (90, 50 - 3*f)], 'white'); p.text(97, 37 - 3*f, '1.', '#26305a'); p.next(1); p.d_line(103, 118, 37 - 3*f, '#8078a0'); p.d_line(94, 112, 43 - 3*f, '#8078a0')
    return p.go()


def giant(f):
    """Its ball came over the wall. It is ever so sorry."""
    p = Beast(100, 132, f); b = 2*f
    for x, l in ((36, 0), (58, 0)): p.next(6); p.limb([(x, 104, 10), (x, 120, 8)], 'sea'); p.next(5); p.ell([x - 11, 118, x + 15, 131], 'leath')
    torso(p, 47, 66 + b, 104, 27, 24, 'star', 12); [p.mark([(22, y + b), (72, y + b)], -1, 3) for y in (74, 84)]; p.next(6); p.poly([(28, 80 + b), (66, 80 + b), (72, 110), (22, 110)], 'sea'); [(p.next(3), p.limb([(x, 82 + b, 2.6), (x + d, 68 + b, 2.6)], 'sea'), p.next(1), p.ell([x - 2, 82 + b, x + 2, 86 + b], '#ffe670')) for x, d in ((31, -3), (63, 3))]
    [(p.next(4), p.ell([48 + s*28 - 7, 34 + b, 48 + s*28 + 7, 50 + b], 'peach')) for s in (-1, 1)]
    p.next(14); p.ell([20, 10 + b, 78, 70 + b], 'peach'); p.puffs([(26, 24 + b, 8), (36, 14 + b, 9), (50, 10 + b, 10), (64, 15 + b, 9), (72, 24 + b, 7)], 'ginger', 6)
    p.eyes(54, 38 + b, 24, 9, (.4, .5), brow='sad', bm='ginger', bw=2.2); p.next(5); p.ell([50, 44 + b, 62, 54 + b], 'peach'); p.blush(54, 52 + b, 40, 5); p.next(1); p.limb([(46, 61 + b, 1.2), (51, 59 + b, 1.2), (56, 61 + b, 1.2), (61, 59 + b, 1.2)], 'K')
    p.next(5); p.ell([30, -4 + b, 72, 16 + b], 'cap'); p.next(3); p.ell([54, 6 + b, 84, 16 + b], 'cap'); p.next(3); p.ell([48, -8 + b, 54, -2 + b], 'star')
    p.arm([(24, 76 + b), (12, 92), (36, 98)], 'star', 'peach', 6, 6, fingers=0); p.arm([(70, 76 + b), (86, 90), (62, 98)], 'star', 'peach', 6, 6, fingers=0)                    # twisting its hands
    y = 116 - 14*f; p.next(8); p.ell([82, y - 14, 110, y + 14], 'cap'); p.next(1); p.star(96, y, 8, '#fff6b4'); p.next(1); p.d_line(84, 108, y - 9, '#ffffff')
    return p.go()


def yeti(f):
    """On holiday. It is a bit warm."""
    p = Beast(110, 132, f); b = 2*f
    for x in (34, 60): p.next(6); p.limb([(x, 104, 11), (x, 120, 9)], 'snow'); p.next(5); p.ell([x - 13, 117, x + 17, 131], 'comet')
    p.puffs([(26, 74 + b, 20), (68, 74 + b, 20), (47, 66 + b, 24), (47, 90 + b, 27)], 'snow', 14); [p.mark([(x, y), (x + 2, y + 6)], -1) for x, y in ((26, 82), (34, 92), (60, 88), (70, 80), (46, 98), (52, 78))]
    p.next(6); p.poly([(20, 98), (76, 98), (78, 116), (52, 116), (48, 110), (44, 116), (18, 116)], 'giggle'); p.next(1); [p.star(x, y, 4, '#ffe670', 5, .5) for x, y in ((28, 106), (44, 104), (60, 106), (72, 110))]
    p.puffs([(30, 34 + b, 14), (66, 34 + b, 14), (48, 26 + b, 18), (48, 46 + b, 20)], 'snow', 11); p.next(10); p.ell([30, 28 + b, 74, 62 + b], 'puddle'); p.next(1); p.rect([30, 33 + b, 78, 36 + b], 'K'); p.ell([32, 32 + b, 52, 47 + b], 'K'); p.ell([56, 32 + b, 76, 47 + b], 'K'); p.limb([(37, 36 + b, 1), (42, 41 + b, 1)], '#ff9ad8'); p.limb([(61, 36 + b, 1), (66, 41 + b, 1)], '#ff9ad8')
    p.mouth(55, 50 + b, 18, 8, tongue=True); p.next(6); p.ell([24, 2 + b, 74, 24 + b], 'custard'); p.next(4); p.ell([12, 16 + b, 86, 27 + b], 'custard'); p.next(3); p.limb([(26, 17 + b, 2), (48, 19 + b, 2), (73, 17 + b, 2)], 'cap')
    p.next(7); p.limb([(16, 76 + b, 9), (2, 92, 8), (4, 104, 7)], 'snow'); p.next(4); p.rect([-10, 106, 16, 126], 'leath'); p.next(1); p.star(-2, 114, 4, '#ffe670'); p.rect([6, 116, 12, 121], '#ff8ab8')
    p.next(7); p.limb([(78, 76 + b, 9), (94, 82, 8), (98, 70 - 3*f, 7)], 'snow'); p.next(4); p.poly([(91, 60 - 3*f), (107, 60 - 3*f), (99, 80 - 3*f)], 'crust'); p.puffs([(94, 56 - 3*f, 7), (104, 56 - 3*f, 7), (99, 48 - 3*f, 7)], 'giggle', 5); p.next(3); p.ell([97, 38 - 3*f, 103, 44 - 3*f], 'cap'); p.next(2); p.drop(108, 68 + 4*f, 2, 'giggle')
    for x, y in ((20, 48), (82, 44)): p.next(2); p.drop(x, y + 6*f, 2.6, 'comet')
    return p.go()


def phoenix(f):
    """Has burst into flames twice today, and it is only Tuesday."""
    p = Beast(120, 132, f); u = -8*f; k = 3*f
    for i, (x, y) in enumerate(((-14, 122), (-18, 108), (-10, 94))): p.next(4); p.limb([(30, 104, 6), (10, (104 + y)/2 + 2, 6), (x - (i % 2)*k, y, 3), (x - 5, y - 8 - k, 1)], ('ray', 'flame', 'sun')[i])
    for x in (44, 60): p.next(3); p.limb([(x, 114, 4), (x, 125, 2.4)], 'hairk'); p.next(3); [p.limb([(x, 126, 2), (x + d, 129, 1.6)], 'hairk') for d in (-6, 2, 8)]
    p.next(13); p.poly([(28, 78), (44, 64), (68, 64), (80, 86), (72, 114), (52, 122), (34, 116), (24, 98)], 'flame'); p.next(7); p.ell([46, 76, 78, 116], 'star')
    p.next(3); p.feathers([(38, 80), (20, 66 + u*.4), (2, 60 + u), (-10, 66 + u)], (-.1, 1), 'ray', 14, 30, 4, 5.5); p.next(3); [p.limb([(x, y + u*.6, 3), (x - 2, y - 9 + u*.6 - k, .9)], 'sun') for x, y in ((4, 60), (14, 62), (26, 68))]
    p.next(5); [p.limb([(50 + j*7, 22, 5), (47 + j*8 - k*(j % 2), 8 - (j % 2)*5, 3.4), (50 + j*8 + k, -4 - (j % 2)*7 - k, .9)], ('sun', 'ray', 'flame')[j % 3]) for j in range(4)]
    p.next(13); p.ell([36, 18, 86, 66], 'flame'); p.next(5); p.poly([(78, 40), (96, 43), (102, 52), (80, 58)], 'star'); p.next(1); p.limb([(81, 53, .9), (92, 50, .9), (99, 53, .9)], 'K')
    p.eyes(65, 41, 21, 8, (.4, .5), lid=.5, mat='flame', brow='flat', bw=2.2, bm='velvet'); p.next(1); [p.limb([(x - 5, 51, .8), (x, 52.4, .8), (x + 5, 51, .8)], '#a01c08') for x in (55, 76)]
    p.next(6); p.ell([38, 10, 64, 28], 'comet'); p.next(3); p.ell([47, 6, 55, 13], 'steel'); p.next(1); p.star(51, 20, 5, '#ffffff', 6, .3)                               # an ice pack
    p.next(4); p.limb([(70, 82, 6), (86, 92, 5), (94, 88, 4)], 'ray'); p.next(4); p.ell([108, 80, 118, 92], 'white'); p.next(5); p.rect([92, 74, 112, 96], 'white'); p.next(3); p.ell([92, 71, 112, 78], 'earth'); p.text(103, 87, 'NO', '#e03c30'); p.next(1); [p.limb([(x, 66 - k, 1), (x + 3, 61 - k, 1), (x, 56 - k, 1)], '#e8e0f0') for x in (97, 105)]
    p.next(2); p.puffs([(18, 128, 6), (30, 129, 5), (74, 129, 5), (84, 128, 4)], 'hairk', 3)
    return p.go()


DRAW = {k.__name__: k for k in (dragon, griffin, eagle, wyvern, pegasus, kraken, sphinx, minotaur, hydra, golem, giant, yeti, phoenix)}


if __name__ == '__main__':
    import sys
    from PIL import ImageDraw, Image
    s = Image.new('RGBA', (7*290, 4*300), (72, 80, 112, 255)); d = ImageDraw.Draw(s)
    for i, (k, f) in enumerate([(k, f) for f in (0, 1) for k in DRAW] ):
        i += f; im = DRAW[k](f); im = im.crop(im.getbbox()); d.text((i % 7*290 + 3, i//7*300 + 1), f'{k} {im.width}x{im.height}', fill='white'); im = im.resize((im.width*2, im.height*2), 0)
        im = im if im.width <= 288 else im.crop((0, 0, 288, im.height)); s.alpha_composite(im, (i % 7*290 + (290 - im.width)//2, max(0, i//7*300 + 296 - im.height)))
    s.save(sys.argv[1])
