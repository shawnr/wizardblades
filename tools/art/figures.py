"""Characters: wizard layers, apprentices, minions, the goose and every attack foe.

Wizards and apprentices are built from layers that all share one frame and one
anchor (the feet), so the browser can stack any combination: staff, robe,
skin, beard, face shadow, hat, eyes. School colours are baked per layer (5
schools), so no recolouring happens in the browser.
"""
from PIL import Image
from px import M, Pen, shade, ramp

# game look keys -> material ramps
SCHOOLS = {'fire': 'red', 'hedge': 'green', 'seeing': 'blue', 'trickery': 'purple', 'weather': 'teal'}
HATS = ['cone', 'bent', 'wide', 'hood', 'crown']
BEARDS = ['long', 'forked', 'short', 'none']
ROBES = ['bell', 'slim', 'cloak']
STAFFS = ['orb', 'crook', 'crystal']
# skin tones, light to deep, and hair/beard colours
M['skin0'] = ramp('#6a3e30', '#b07a5e', '#e2ae8a', '#f8d2b0', '#fff0dc')
M['skin4'] = ramp('#22120a', '#42241a', '#66402c', '#8a5c3e', '#ad7c54')
SKINS = ['skin0', 'skin', 'skin3', 'skin2', 'skin4']
HAIRS = ['white', 'grey', 'hairb', 'hairk', 'hairr']
TUNICS = ['orange', 'plum', 'navy', 'moss', 'brown', 'cream']
HAIR_STYLES = ['short', 'long', 'bun', 'curly']
MINION_TINTS = ['#7a6fb0', '#6fb08a', '#c07a4a', '#7fa8d0', '#b07ab0']   # js/towerart.js MINION_TINTS

# wizard frame: drawn in 30x48 art coordinates, shifted by 1 so outlines fit
WIZ_W, WIZ_H, WIZ_ANCHOR = 32, 50, (16, 48)


class OffPen(Pen):
    """A Pen that shifts everything by (dx, dy), so outlines have room at the edges."""
    def __init__(self, w, h, dx=1, dy=1):
        super().__init__(w, h); self.dx, self.dy = dx, dy
    def _p(self, pts): return [(x + self.dx, y + self.dy) for x, y in pts]
    def _b(self, b): return [b[0] + self.dx, b[1] + self.dy, b[2] + self.dx, b[3] + self.dy]
    def poly(self, pts, ch): super().poly(self._p(pts), ch)
    def rect(self, box, ch): super().rect(self._b(box), ch)
    def line(self, pts, ch, w=1): super().line(self._p(pts), ch, w)
    def ell(self, box, ch): super().ell(self._b(box), ch)
    def pt(self, pts, ch): super().pt(self._p(pts), ch)


def wpen(): return OffPen(WIZ_W, WIZ_H)


# ---------------------------------------------------------------- wizard layers
def wiz_staff(staff):
    p = wpen()
    p.line([(25, 7), (25, 47)], 'T')
    if staff == 'orb':
        p.ell([22, 2, 28, 8], 'e'); p.line([(22, 8), (28, 8)], 'Y')
    elif staff == 'crook':
        p.line([(25, 7), (25, 3)], 'T'); p.line([(25, 3), (27, 1), (29, 3), (29, 5)], 'T'); p.pt([(28, 6)], 'e')
    elif staff == 'crystal':
        p.poly([(25, 0), (28, 4), (25, 9), (22, 4)], 'e'); p.line([(22, 9), (28, 9)], 'Y')
    return shade(p, {'T': 'wood', 'Y': 'gold'})


def wiz_robe(robe, school, frame):
    """frame 0-1 idle (the hem sways), 2-3 walking (boots step)."""
    p = wpen()
    sway = 1 if frame == 1 else 0
    if robe == 'cloak':
        p.poly([(6, 19), (21, 19), (24 + sway, 46), (2 + sway, 46)], 'C')
        p.poly([(9, 20), (18, 20), (20 + sway, 46), (7 + sway, 46)], 'R')
        p.rect([8, 19, 19, 21], 'C')
    elif robe == 'slim':
        p.poly([(9, 20), (18, 20), (20 + sway, 46), (7 + sway, 46)], 'R')
        p.line([(13, 26), (13 + sway, 45)], 'C')
    else:   # bell
        p.poly([(8, 20), (19, 20), (23 + sway, 46), (4 + sway, 46)], 'C')
        p.poly([(9, 20), (18, 20), (21 + sway, 46), (6 + sway, 46)], 'R')
        p.line([(13, 30), (11 + sway, 45)], 'C'); p.line([(16, 32), (17 + sway, 45)], 'C')
    # sleeves and belt
    p.poly([(8, 21), (10, 22), (7, 33), (4, 32)], 'R')
    p.poly([(17, 21), (19, 21), (25, 28), (23, 30)], 'R')
    p.rect([8, 31, 20, 32], 'L'); p.rect([13, 31, 14, 32], 'Y')
    # boots
    l, r = {2: (-2, 1), 3: (1, -2)}.get(frame, (0, 0))
    p.rect([8 + l, 45, 11 + l, 46], 'L'); p.rect([15 + r, 45, 18 + r, 46], 'L')
    return shade(p, {'R': SCHOOLS[school], 'C': 'navy', 'L': 'leath', 'Y': 'gold'})


def wiz_skin(skin):
    p = wpen()
    p.rect([10, 13, 17, 20], 'S')              # head
    p.rect([4, 33, 7, 35], 'S'); p.rect([23, 26, 26, 29], 'S')   # hands
    return shade(p, {'S': skin})


def wiz_beard(beard, hair):
    p = wpen()
    if beard == 'long':
        p.poly([(9, 18), (18, 18), (17, 27), (14, 32), (11, 28)], 'W')
    elif beard == 'short':
        p.poly([(10, 18), (17, 18), (16, 22), (11, 22)], 'W')
    elif beard == 'forked':
        p.poly([(9, 18), (18, 18), (18, 26), (15, 30), (13, 25), (10, 30), (9, 26)], 'W')
    else:   # no beard: hair at the sides of the face
        p.rect([9, 13, 9, 19], 'W'); p.rect([18, 13, 18, 19], 'W')
    return shade(p, {'W': hair})


def wiz_faceshade():
    """The dark under the hat brim: the face is hidden, the beard fades in below it."""
    im = Image.new('RGBA', (WIZ_W, WIZ_H))
    px = im.load()
    for y in range(13, 27):
        a = int(240*max(0, 1 - (y - 13)/13)**1.3)
        for x in range(8, 21):
            px[x + 1, y + 1] = (12, 8, 22, a)
    return im


def wiz_face():
    """A lit face: a soft shadow under the brim, two eyes with dark pupils, a hint of a nose."""
    im = Image.new('RGBA', (WIZ_W, WIZ_H))
    px = im.load()
    for x in range(10, 18):
        px[x + 1, 14] = (12, 8, 22, 110)          # the brim's shadow on the brow
    for x, y, c in ((11, 16, (236, 230, 244, 255)), (12, 16, (26, 16, 34, 255)),
                    (15, 16, (236, 230, 244, 255)), (16, 16, (26, 16, 34, 255)),
                    (13, 18, (12, 8, 22, 70)), (14, 18, (12, 8, 22, 40))):
        px[x + 1, y + 1] = c
    return im


def wiz_eyes():
    im = Image.new('RGBA', (WIZ_W, WIZ_H))
    for x, y in ((11, 16), (12, 16), (15, 16), (16, 16)):
        im.putpixel((x + 1, y + 1), (255, 236, 150, 255))
    return im


def wiz_hat(hat, school):
    p = wpen()
    if hat == 'cone':
        p.poly([(4, 13), (23, 12), (22, 14), (5, 15)], 'A')
        p.poly([(8, 12), (19, 12), (16, 4), (14, 0), (10, 1), (13, 4)], 'A')
        p.rect([8, 10, 19, 11], 'Y')
    elif hat == 'bent':
        p.poly([(3, 13), (24, 12), (22, 15), (5, 15)], 'A')
        p.poly([(7, 12), (20, 12), (19, 5), (24, 2), (25, 6), (21, 9)], 'A')
        p.poly([(7, 12), (13, 3), (19, 5), (20, 12)], 'A')
        p.rect([7, 10, 20, 11], 'Y')
    elif hat == 'wide':
        p.poly([(0, 13), (27, 12), (25, 15), (2, 15)], 'A')
        p.poly([(8, 12), (19, 12), (17, 5), (10, 5)], 'A')
        p.rect([8, 10, 19, 11], 'Y')
    elif hat == 'hood':
        p.poly([(8, 9), (19, 9), (21, 16), (21, 22), (19, 22), (18, 14), (9, 14), (8, 22), (6, 22), (6, 16)], 'A')
        p.poly([(9, 9), (13, 3), (18, 9)], 'A')
    elif hat == 'crown':
        p.poly([(6, 13), (21, 13), (19, 15), (8, 15)], 'A')
        p.poly([(8, 13), (19, 13), (19, 6), (17, 9), (15, 4), (13.5, 8), (12, 4), (10, 9), (8, 6)], 'Y')
        p.pt([(13, 11)], 'e')
    return shade(p, {'A': SCHOOLS[school], 'Y': 'gold'})


def wizard_whole(school, hat, beard, robe, staff, skin='skin', hair='white', frame=0):
    """All layers stacked, the way the browser does it (used for foes and checks)."""
    im = Image.new('RGBA', (WIZ_W, WIZ_H))
    for layer in (wiz_staff(staff), wiz_robe(robe, school, frame), wiz_skin(skin), wiz_beard(beard, hair),
                  wiz_faceshade(), wiz_hat(hat, school), wiz_eyes()):
        im.alpha_composite(layer)
    return im


# ---------------------------------------------------------------- apprentices
APP_W, APP_H, APP_ANCHOR = 22, 34, (10, 33)


def apen(): return OffPen(APP_W, APP_H, 2, 1)


def app_body(tunic, frame):
    """frames 0-3: stand, left step, stand (bob), right step."""
    p = apen()
    bob = 1 if frame == 2 else 0
    p.rect([5, 15 + bob, 12, 25], 'T')
    p.poly([(5, 16 + bob), (3, 24), (5, 24), (6, 18 + bob)], 'T')
    p.poly([(12, 16 + bob), (14, 24), (12, 24), (11, 18 + bob)], 'T')
    p.rect([5, 22, 12, 22], 'L')
    l, r = {1: (-1, 1), 3: (1, -1)}.get(frame, (0, 0))
    p.rect([6 + l, 26, 8 + l, 29], 'P'); p.rect([9 + r, 26, 11 + r, 29], 'P')
    p.rect([5 + l, 30, 8 + l, 31], 'L'); p.rect([9 + r, 30, 12 + r, 31], 'L')
    return shade(p, {'T': tunic, 'L': 'leath', 'P': 'navy'})


def app_skin(skin):
    p = apen()
    p.rect([5, 6, 12, 14], 'S'); p.rect([3, 24, 5, 25], 'S'); p.rect([12, 24, 14, 25], 'S')
    p.pt([(7, 10), (10, 10)], 'K')
    return shade(p, {'S': skin})


def app_hair(style, hair):
    p = apen()
    if style == 'long':
        p.ell([4, 3, 13, 9], 'H'); p.rect([4, 6, 5, 15], 'H'); p.rect([12, 6, 13, 15], 'H')
    elif style == 'bun':
        p.ell([4, 4, 13, 9], 'H'); p.ell([6, 0, 11, 4], 'H')
    elif style == 'curly':
        for x, y in ((4, 5), (7, 3), (10, 3), (13, 5), (4, 8), (13, 8)):
            p.ell([x - 2, y - 2, x + 1, y + 1], 'H')
    else:
        p.ell([4, 3, 13, 9], 'H'); p.rect([4, 6, 5, 10], 'H'); p.rect([12, 6, 13, 8], 'H')
    return shade(p, {'H': hair})


# job props, held in the right hand (around x 13-16, y 18-26 of the apprentice frame)
def app_prop(item):
    p = apen()
    mats = {'B': 'red', 'X': 'paper', 'W': 'wood', 'Y': 'gold', 'M': 'metal', 'G': 'green', 'L': 'leath', 'C': 'cream'}
    if item == 'book': p.rect([10, 18, 16, 22], 'B'); p.line([(10, 20), (16, 20)], 'X')
    elif item == 'scroll': p.rect([13, 14, 15, 25], 'X'); p.pt([(14, 13), (14, 26)], 'W')
    elif item == 'cup': p.rect([13, 20, 16, 23], 'X'); p.pt([(14, 19)], 'e')
    elif item == 'broom': p.line([(15, 4), (15, 26)], 'W'); p.poly([(13, 26), (17, 26), (18, 31), (12, 31)], 'Y')
    elif item == 'ladle': p.line([(14, 10), (14, 24)], 'M'); p.ell([12, 7, 17, 11], 'M')
    elif item == 'hammer': p.line([(14, 14), (14, 25)], 'W'); p.rect([11, 11, 17, 14], 'M')
    elif item == 'bellows': p.poly([(12, 18), (18, 16), (18, 24), (12, 22)], 'L'); p.line([(18, 20), (20, 20)], 'M')
    elif item == 'quill': p.line([(14, 24), (17, 14)], 'C'); p.pt([(17, 13), (18, 13), (16, 15)], 'C')
    elif item == 'pot': p.ell([11, 19, 18, 26], 'M'); p.rect([11, 19, 18, 20], 'M')
    elif item == 'basket': p.rect([11, 21, 18, 26], 'Y'); p.line([(11, 21), (14, 17), (18, 21)], 'W'); p.pt([(13, 20), (16, 20)], 'G')
    elif item == 'watering': p.rect([11, 20, 16, 25], 'M'); p.line([(16, 22), (19, 19)], 'M'); p.line([(11, 20), (13, 17), (16, 20)], 'M')
    elif item == 'telescope': p.line([(10, 24), (18, 14)], 'Y', 2); p.pt([(18, 13)], 'e')
    return shade(p, mats)


APP_PROPS = ['book', 'scroll', 'cup', 'broom', 'ladle', 'hammer', 'bellows', 'quill', 'pot', 'basket', 'watering', 'telescope']


# ---------------------------------------------------------------- minions
def minion(tint, frame):
    """A soot sprite: dark fuzz whose tips catch its tint, two bright eyes. 3 float frames."""
    dark = '#120e1a'
    t = tint.lstrip('#'); tr, tg, tb = (int(t[i:i + 2], 16) for i in (0, 2, 4))
    mid = '#%02x%02x%02x' % ((0x12 + tr)//3, (0x0e + tg)//3, (0x1a + tb)//3)
    M['_mt'] = ramp('#08060c', dark, mid, tint, '#%02x%02x%02x' % (min(255, tr + 40), min(255, tg + 40), min(255, tb + 40)))
    p = OffPen(14, 15)
    p.ell([1, 4, 10, 12], 'D')
    fuzz = [((0, 7), (11, 8), (2, 3), (9, 4), (5, 3), (1, 11), (10, 11)),
            ((0, 8), (11, 7), (3, 3), (8, 3), (6, 2), (2, 12), (9, 12)),
            ((1, 6), (11, 9), (2, 4), (9, 3), (5, 2), (0, 10), (10, 12))][frame]
    for x, y in fuzz:
        p.pt([(x, y)], 'D')
    p.pt([(4, 7), (7, 7)], 'X'); p.pt([(4, 8), (7, 8)], 'X')
    p.pt([(4, 8), (7, 8)], 'K')
    p.line([(4, 12), (3, 13)], 'D'); p.line([(7, 12), (8, 13)], 'D')   # thin legs
    return shade(p, {'D': '_mt'})


# ---------------------------------------------------------------- goose and foes
def goose(frame=0):
    p = OffPen(21, 17, 3, 1)
    p.poly([(3, 8), (7, 6), (13, 6), (15, 9), (13, 12), (7, 13), (3, 11)], 'W')
    if frame == 0:
        p.poly([(3, 1), (5, 0), (6, 2), (6, 8), (4, 8), (4, 3)], 'W'); p.poly([(0, 2), (3, 1), (3, 3), (1, 3)], 'O'); p.pt([(4, 1)], 'K')
    else:   # honk: neck out low, beak open
        p.poly([(0, 6), (3, 5), (6, 7), (6, 9), (3, 8), (1, 8)], 'W'); p.pt([(-1, 5), (-2, 5), (-1, 7), (-2, 8)], 'O'); p.pt([(2, 6)], 'K')
    l = 1 if frame else 0
    p.line([(7, 13), (7 - l, 14)], 'O'); p.line([(10, 13), (10 + l, 14)], 'O')
    return shade(p, {'W': 'white', 'O': 'orange'})


def foe(key, frame):
    step = frame
    if key == 'auditors':   # goblins with ledgers and a quill behind the ear
        p = OffPen(26, 32)
        p.rect([6, 13 - step, 16, 22], 'L'); p.rect([8, 14 - step, 14, 19], 'B')
        p.line([(6, 14), (3, 21)], 'G', 2); p.line([(16, 14), (19, 19)], 'G', 2)
        p.rect([7, 23, 9, 27], 'G'); p.rect([13, 23, 15, 27], 'G')
        p.rect([5 - step, 27, 9 - step, 28], 'L'); p.rect([13 + step, 27, 17 + step, 28], 'L')
        p.ell([6, 3 - step, 16, 13 - step], 'G')
        p.poly([(0, 4), (7, 7), (7, 9)], 'G'); p.poly([(22, 4), (15, 7), (15, 9)], 'G')
        p.rect([8, 7, 9, 8], 'E'); p.rect([13, 7, 14, 8], 'E'); p.pt([(9, 8), (13, 8)], 'K')
        p.line([(9, 11), (13, 11)], 'K')
        p.rect([17, 13, 23, 21], 'X'); p.line([(18, 15), (22, 15)], 'K'); p.line([(18, 17), (22, 17)], 'K')
        p.line([(16, 2), (19, 0)], 'C')
        return shade(p, {'L': 'leath', 'B': 'brown', 'G': 'goblin', 'X': 'paper', 'C': 'cream'})
    if key == 'knights':    # armour, a plume, a very small sword
        p = OffPen(24, 40)
        p.ell([5, 0, 11, 10], 'P')
        p.rect([4, 8 - step, 16, 18 - step], 'M'); p.ell([4, 4 - step, 16, 14 - step], 'M'); p.rect([6, 9 - step, 14, 10 - step], 'K')
        p.rect([3, 18, 17, 31], 'M'); p.rect([3, 22, 17, 24], 'Y')
        p.rect([5, 31, 8, 37], 'M'); p.rect([12, 31, 15, 37], 'M')
        p.rect([4 - step, 37, 8 - step, 38], 'L'); p.rect([12 + step, 37, 16 + step, 38], 'L')
        p.line([(17, 26), (22, 20)], 'M'); p.line([(16, 25), (18, 27)], 'Y')
        return shade(p, {'M': 'metal', 'P': 'red', 'Y': 'gold', 'L': 'leath'})
    if key == 'damp':       # a soggy cloud with worried eyes; see-through
        p = OffPen(34, 24)
        p.ell([2, 6 + step, 31, 22], 'D'); p.ell([6, 2 + step, 18, 14 + step], 'D'); p.ell([15, 0 + step, 28, 13 + step], 'D')
        p.pt([(12, 12), (20, 12)], 'K')
        for x in (6, 14, 22, 28):
            p.pt([(x, 23 - step)], 'b')
        im = shade(p, {'D': 'grey', 'b': 'blue'})
        a = im.getchannel('A').point(lambda v: v*160//255)
        im.putalpha(a)
        return im
    if key == 'dragon':     # one big, embarrassed dragon holding its epic poem
        p = OffPen(108, 78)
        up = -6 if step else 0
        p.poly([(44, 34), (30, 4 + up), (22, 0 + up), (24, 14 + up), (12, 10 + up), (16, 24 + up), (4, 24 + up), (26, 40)], 'W')   # the far wing
        p.line([(42, 34), (24, 4 + up)], 'H', 2); p.line([(36, 36), (14, 14 + up)], 'H'); p.line([(32, 38), (8, 26 + up)], 'H')
        p.poly([(28, 52), (14, 58), (4, 56), (0, 62), (10, 66), (20, 62), (32, 60)], 'R')   # the tail
        p.poly([(0, 62), (-1, 54), (6, 58)], 'H')
        p.ell([22, 32, 76, 68], 'R')
        p.ell([40, 46, 74, 68], 'B')
        for x in (44, 52, 60, 68): p.line([(x, 49), (x - 2, 66)], 'A')
        p.rect([28, 60, 36, 74], 'R'); p.rect([58, 60, 66, 74], 'R')
        p.rect([26 - step, 73, 38 - step, 76], 'H'); p.rect([56 + step, 73, 68 + step, 76], 'H')
        p.poly([(60, 40), (72, 16), (82, 18), (72, 44)], 'R')   # the neck
        for i, y in enumerate((22, 28, 34)): p.poly([(66 - i*2, y), (62 - i*2, y - 4), (64 - i*2, y + 2)], 'H')
        p.ell([70, 4, 94, 24], 'R'); p.poly([(88, 8), (106, 12), (106, 20), (88, 22)], 'R')   # head and snout
        p.poly([(74, 6), (68, -1), (78, 4)], 'H'); p.poly([(82, 4), (80, -2), (86, 4)], 'H')
        p.pt([(103, 13)], 'K'); p.rect([84, 10, 86, 12], 'E'); p.pt([(85, 11)], 'K')
        p.line([(92, 20), (104, 20)], 'K')
        p.pt([(88, 16), (89, 17), (90, 16)], 'P')   # a blush
        p.poly([(52, 46), (70, 42), (74, 48), (58, 52)], 'R')   # an arm round the poem
        p.poly([(70, 34), (96, 30), (100, 62), (74, 66)], 'X'); p.ell([68, 32, 74, 38], 'Y'); p.ell([72, 62, 78, 68], 'Y')
        for y in range(38, 60, 4): p.line([(76, y + 1), (94, y - 2)], 'K')
        p.poly([(70, 48), (77, 46), (78, 52), (71, 54)], 'R')   # a claw holding it
        return shade(p, {'R': 'red', 'W': 'plum', 'H': 'cream', 'B': 'orange', 'A': 'red', 'X': 'paper', 'Y': 'paper', 'P': 'plum'})
    if key == 'griffin':    # a griffin with a library book sixteen years overdue
        p = OffPen(96, 72)
        up = -6 if step else 0
        p.poly([(40, 30), (28, 4 + up), (14, 2 + up), (18, 12 + up), (6, 14 + up), (14, 22 + up), (4, 28 + up), (24, 38)], 'Q')   # wing
        for i in range(4): p.line([(36 - i*6, 32), (22 - i*5, 8 + i*5 + up)], 'C')
        p.poly([(10, 44), (2, 40), (0, 46), (4, 50), (12, 50)], 'L')   # the lion's tail, with its tuft
        p.ell([-2, 38, 6, 46], 'T')
        p.ell([10, 34, 62, 62], 'L')
        p.rect([14, 54, 22, 68], 'L'); p.rect([28, 56, 36, 68], 'L')
        p.rect([12 - step, 67, 24 - step, 70], 'T'); p.rect([26 + step, 67, 38 + step, 70], 'T')
        p.ell([46, 20, 78, 56], 'F')   # feathered chest
        for y in (30, 38, 46): p.line([(54, y), (58, y + 3), (62, y)], 'C')
        p.rect([54, 52, 60, 68], 'G'); p.rect([66, 50, 72, 68], 'G')
        p.line([(52, 69), (62, 69)], 'G'); p.line([(64, 69), (74, 69)], 'G')
        p.ell([58, 2, 84, 28], 'F')   # head
        p.poly([(80, 10), (94, 14), (92, 22), (82, 20)], 'G'); p.line([(84, 18), (92, 17)], 'K')
        p.rect([72, 9, 74, 11], 'E'); p.pt([(73, 10)], 'K')
        p.poly([(62, 4), (58, -2), (66, 2)], 'F')
        p.poly([(72, 30), (90, 26), (92, 44), (74, 48)], 'B')   # the book
        p.line([(74, 31), (76, 46)], 'Y'); p.rect([80, 34, 86, 36], 'Y')
        p.poly([(66, 36), (76, 32), (78, 38), (68, 42)], 'F')
        return shade(p, {'L': 'gold', 'T': 'brown', 'Q': 'brown', 'C': 'cream', 'F': 'white', 'G': 'orange', 'B': 'blue', 'Y': 'gold'})
    if key == 'wyvern':     # a wyvern with the hiccups; each hic is a little smoke ring
        p = OffPen(104, 72)
        up = -8 if step else 0
        p.poly([(30, 50), (14, 56), (4, 54), (0, 60), (12, 64), (34, 58)], 'G')   # tail
        p.poly([(0, 60), (-1, 52), (6, 56)], 'S')
        p.poly([(44, 30), (36, 2 + up), (26, 0 + up), (20, 14 + up), (8, 16 + up), (12, 28 + up), (2, 32 + up), (30, 44)], 'W')   # wing-arm
        p.line([(44, 30), (30, 0 + up)], 'S', 2); p.line([(40, 34), (10, 16 + up)], 'S'); p.line([(36, 38), (4, 32 + up)], 'S')
        p.ell([24, 30, 66, 60], 'G'); p.ell([38, 40, 64, 60], 'B')
        p.rect([34, 56, 42, 68], 'G'); p.rect([50, 56, 58, 68], 'G')
        p.rect([32 - step, 67, 44 - step, 70], 'S'); p.rect([48 + step, 67, 60 + step, 70], 'S')
        p.poly([(54, 36), (66, 14), (76, 16), (64, 42)], 'G')   # neck
        p.ell([64, 6, 84, 24], 'G'); p.poly([(80, 10), (96, 14), (96, 22), (80, 22)], 'G')
        p.poly([(68, 8), (60, 2), (70, 6)], 'S'); p.poly([(74, 6), (70, 0), (76, 5)], 'S')
        p.rect([76, 10, 78, 12], 'E'); p.pt([(77, 11)], 'K'); p.pt([(94, 15)], 'K')
        p.ell([86, 20, 92, 24], 'K')   # a mouth mid-hic
        if step:
            p.ell([96, 8, 104, 16], 'M'); p.ell([98, 10, 102, 14], '.')
        else:
            p.ell([94, 20, 100, 26], 'M'); p.ell([96, 22, 98, 24], '.')
        return shade(p, {'G': 'green', 'B': 'moss', 'W': 'teal', 'S': 'cream', 'M': 'grey'})
    if key == 'eagle':      # a very large eagle, looking for somewhere to nest
        p = OffPen(100, 76)
        up = -8 if step else 0
        p.poly([(50, 28), (34, 4 + up), (16, 0 + up), (22, 10 + up), (6, 10 + up), (14, 20 + up), (0, 24 + up), (16, 32 + up), (34, 44)], 'W')
        for i in range(5): p.line([(46 - i*4, 30 + i*2), (30 - i*7, 6 + i*5 + up)], 'D')
        p.poly([(22, 50), (2, 58), (4, 64), (28, 58)], 'D')   # tail feathers
        p.ell([24, 26, 72, 64], 'B')
        p.ell([40, 36, 68, 62], 'C')
        for y in (42, 48, 54): p.line([(46, y), (50, y + 3), (54, y), (58, y + 3), (62, y)], 'B')
        p.rect([42, 60, 48, 70], 'Y'); p.rect([56, 60, 62, 70], 'Y')
        p.line([(38 - step, 71), (50 - step, 71)], 'Y', 2); p.line([(52 + step, 71), (64 + step, 71)], 'Y', 2)
        p.ell([58, 4, 86, 32], 'H')   # white head
        p.poly([(82, 12), (98, 16), (96, 24), (90, 28), (84, 24)], 'Y'); p.line([(86, 22), (94, 22)], 'K')
        p.poly([(68, 12), (80, 10), (80, 13), (70, 15)], 'K')   # a stern brow over a worried eye
        p.rect([74, 14, 76, 16], 'E'); p.pt([(75, 15)], 'K')
        p.line([(30, 64), (6, 70)], 'T', 2); p.line([(24, 66), (16, 60)], 'T')   # a twig for the nest
        return shade(p, {'W': 'brown', 'D': 'brown', 'B': 'brown', 'C': 'cream', 'Y': 'gold', 'H': 'white', 'T': 'wood'})
    if key == 'weeds':      # a weed of unusual size, with eyes
        p = OffPen(20, 44)
        sw = 1 if step else -1
        p.line([(10, 42), (9, 28), (10 + sw, 14), (10 + sw*2, 4)], 'G', 3)
        p.ell([1, 24, 10, 29], 'L'); p.ell([11, 16, 19, 21], 'L'); p.ell([2, 10, 9, 14], 'L')
        p.ell([6 + sw*2, 0, 15 + sw*2, 7], 'F')
        p.pt([(8 + sw*2, 3), (12 + sw*2, 3)], 'K')
        return shade(p, {'G': 'green', 'L': 'moss', 'F': 'gold'})
    if key == 'choir':      # robed singers, mouths open
        p = OffPen(20, 40)
        p.poly([(10, 8), (18, 38), (2, 38)], 'R'); p.ell([5, 1 - step, 15, 11 - step], 'S')
        p.rect([2, 20, 9, 26], 'X')
        p.ell([8, 6 - step, 11, 10 + step - step], 'K'); p.pt([(7, 4 - step), (12, 4 - step)], 'K')
        return shade(p, {'R': 'purple', 'S': 'skin3', 'X': 'paper'})
    if key == 'rivals':     # a rival guild wizard in dark red with a black hat
        im = wizard_whole('fire', 'wide', 'short', 'cloak', 'crystal', 'skin3', 'hairk', frame=2 + step)
        return im
    if key == 'geese':
        return goose(step)
    raise ValueError(key)


FOES = ['auditors', 'choir', 'damp', 'dragon', 'eagle', 'geese', 'griffin', 'knights', 'rivals', 'weeds', 'wyvern']


# Big Bads that come as one enormous creature, drawn big so they tower over the towers.
def giant(key, frame):
    step = frame
    if key == 'newt':       # the Enormous Newt, up on its hind legs, looking for a warm rock
        p = OffPen(150, 130)
        p.poly([(40, 96), (20, 110), (4, 112), (0, 120), (16, 124), (40, 118), (56, 108)], 'O')   # tail
        p.ell([34, 44, 96, 120], 'O')   # body, upright
        p.ell([48, 60, 92, 118], 'B')
        for i in range(6): p.poly([(40 + i*2, 50 + i*10), (30 + i*2, 54 + i*10), (40 + i*2, 58 + i*10)], 'C')   # a crest down its back
        p.rect([44, 112, 58, 126], 'O'); p.rect([72, 112, 86, 126], 'O')
        for x in (42, 50, 70, 78): p.ell([x + (step if x > 60 else -step), 122, x + 10 + (step if x > 60 else -step), 128], 'O')
        p.ell([56, 8, 116, 52], 'O')   # a big round head
        p.poly([(100, 20), (138, 26), (140, 40), (104, 46)], 'O')
        p.ell([72, 12, 90, 30], 'X'); p.ell([78, 16 - step, 88, 28 - step], 'K'); p.pt([(81, 19 - step)], 'X')   # big eye
        p.line([(104, 40), (114, 44), (126, 42), (136, 38)], 'K')   # a little smile
        p.pt([(132, 30), (128, 30)], 'K')
        for x, y in ((62, 34), (70, 44), (94, 14), (104, 30), (42, 70), (50, 92), (86, 72)): p.ell([x, y, x + 5, y + 5], 'S')
        p.poly([(86, 66), (112, 60 - step*4), (116, 66 - step*4), (90, 74)], 'O')   # a little arm, waving
        p.ell([110, 54 - step*4, 122, 66 - step*4], 'O')
        return shade(p, {'O': 'orange', 'B': 'gold', 'C': 'red', 'S': 'gold'})
    if key == 'moth':       # the Moth the Size of a Mountain, drawn to every lit window
        p = OffPen(160, 110)
        lift = 10 if step else 0
        p.poly([(80, 46), (40, 4 + lift), (8, 6 + lift), (0, 30 + lift), (20, 56), (70, 60)], 'W')    # far top wing
        p.poly([(80, 52), (30, 64), (14, 88 - lift//2), (34, 104 - lift//2), (76, 76)], 'V')       # far low wing
        p.poly([(84, 46), (120, 4 + lift), (152, 6 + lift), (160, 30 + lift), (140, 56), (90, 60)], 'W')
        p.poly([(84, 52), (130, 64), (146, 88 - lift//2), (126, 104 - lift//2), (88, 76)], 'V')
        for cx, cy in ((34, 28 + lift), (126, 28 + lift)):
            p.ell([cx - 10, cy - 10, cx + 10, cy + 10], 'C'); p.ell([cx - 5, cy - 5, cx + 5, cy + 5], 'K'); p.pt([(cx - 2, cy - 2)], 'X')
        for cx, cy in ((36, 84), (124, 84)): p.ell([cx - 6, cy - 6, cx + 6, cy + 6], 'C')
        p.ell([70, 30, 90, 96], 'F')   # fuzzy body
        for y in range(50, 92, 8): p.line([(72, y), (88, y)], 'D')
        p.ell([68, 18, 92, 42], 'F')   # head
        p.ell([72, 26, 79, 33], 'K'); p.ell([81, 26, 88, 33], 'K'); p.pt([(74, 28), (83, 28)], 'X')
        p.line([(74, 20), (62, 2), (54, 0)], 'D', 2); p.line([(86, 20), (98, 2), (106, 0)], 'D', 2)   # feathery antennae
        for i in range(4): p.line([(66 - i*3, 8 + i*0), (62 - i*3, 2 + i)], 'D'); p.line([(94 + i*3, 8), (98 + i*3, 2 + i)], 'D')
        return shade(p, {'W': 'cream', 'V': 'brown', 'C': 'gold', 'F': 'white', 'D': 'brown'})
    raise ValueError(key)


GIANTS = ['moth', 'newt']


# ---------------------------------------------------------------- room furniture (floor view)
# One piece per kind of work, so minions have a station to work at, plus what they carry.
def station(kind):
    """Furniture by the work done at it. Feet anchor at the bottom middle."""
    m = {'W': 'wood', 'M': 'metal', 'S': 'stone', 'G': 'gold', 'R': 'red', 'B': 'blue', 'N': 'green', 'P': 'paper',
         'C': 'cream', 'T': 'teal', 'U': 'purple', 'L': 'leath', 'O': 'orange', 'K2': 'grey'}
    if kind == 'cauldron':
        p = OffPen(28, 26); p.ell([2, 6, 25, 24], 'K'); p.rect([1, 6, 26, 8], 'M'); p.ell([5, 4, 22, 9], 'N')
        p.line([(5, 24), (3, 25)], 'K'); p.line([(22, 24), (24, 25)], 'K'); p.pt([(9, 5), (15, 4), (18, 6)], 'e')
        return shade(p, {**m, 'K': 'grey'})
    if kind == 'table':
        p = OffPen(38, 18); p.rect([0, 4, 36, 6], 'W'); p.rect([2, 7, 4, 17], 'W'); p.rect([32, 7, 34, 17], 'W')
        p.rect([6, 1, 12, 3], 'C'); p.ell([20, 0, 28, 4], 'P'); return shade(p, m)
    if kind == 'anvil':
        p = OffPen(24, 18); p.poly([(0, 3), (22, 3), (18, 7), (4, 7)], 'M'); p.rect([8, 7, 14, 13], 'M'); p.rect([5, 13, 17, 16], 'S')
        return shade(p, m)
    if kind == 'bellows':
        p = OffPen(30, 26); p.rect([2, 8, 20, 24], 'S'); p.rect([4, 10, 18, 18], 'O'); p.pt([(8, 12), (12, 14), (15, 11)], 'G')
        p.poly([(21, 12), (29, 8), (29, 18), (21, 16)], 'L'); p.line([(20, 14), (22, 14)], 'M'); return shade(p, m)
    if kind == 'bookshelf':
        p = OffPen(28, 40); p.rect([0, 0, 26, 38], 'W')
        for row, y in enumerate((3, 12, 21, 30)):
            for i, x in enumerate(range(2, 24, 3)): p.rect([x, y, x + 1, y + 6], 'RBNGU'[(row*3 + i) % 5])
        return shade(p, m)
    if kind == 'lectern':
        p = OffPen(18, 26); p.poly([(1, 4), (16, 0), (16, 4), (1, 8)], 'W'); p.rect([7, 6, 10, 22], 'W'); p.rect([3, 22, 14, 24], 'W')
        p.poly([(3, 2), (14, -1), (14, 2), (3, 5)], 'P'); return shade(p, m)
    if kind == 'planter':
        p = OffPen(26, 24); p.rect([2, 14, 23, 22], 'O')
        for i, x in enumerate(range(4, 22, 3)): p.line([(x, 14), (x + (i % 3) - 1, 6 - (i % 4))], 'N'); p.pt([(x, 5 - (i % 4))], 'RN'[i % 2])
        return shade(p, m)
    if kind == 'telescope':
        p = OffPen(30, 32); p.line([(4, 24), (26, 4)], 'G', 3); p.line([(15, 14), (8, 30)], 'W'); p.line([(15, 14), (22, 30)], 'W'); p.line([(15, 14), (15, 30)], 'W')
        p.pt([(27, 3)], 'e'); return shade(p, m)
    if kind == 'mirror':
        p = OffPen(20, 36); p.ell([1, 0, 18, 30], 'G'); p.ell([3, 2, 16, 28], 'T'); p.line([(6, 8), (9, 5)], 'X'); p.rect([6, 30, 13, 34], 'W')
        return shade(p, {**m, 'X': 'white'})
    if kind == 'barrel':
        p = OffPen(18, 22); p.ell([1, 0, 16, 20], 'W'); p.rect([1, 4, 16, 5], 'M'); p.rect([1, 15, 16, 16], 'M'); p.ell([3, 0, 14, 3], 'B')
        return shade(p, m)
    if kind == 'bathtub':
        p = OffPen(42, 20); p.poly([(0, 4), (40, 4), (36, 16), (4, 16)], 'X'); p.rect([2, 4, 38, 6], 'T'); p.rect([4, 16, 7, 18], 'G'); p.rect([33, 16, 36, 18], 'G')
        for x in (8, 16, 26): p.ell([x, 0, x + 5, 4], 'X')
        return shade(p, {**m, 'X': 'white'})
    if kind == 'desk':
        p = OffPen(32, 20); p.poly([(0, 6), (30, 2), (30, 6), (0, 10)], 'W'); p.rect([3, 9, 5, 19], 'W'); p.rect([26, 6, 28, 19], 'W')
        p.poly([(6, 5), (20, 3), (20, 5), (6, 7)], 'P'); p.line([(22, 0), (24, 4)], 'C'); return shade(p, m)
    if kind == 'bell':
        p = OffPen(30, 40); p.rect([0, 0, 28, 3], 'W'); p.rect([1, 3, 3, 38], 'W'); p.rect([25, 3, 27, 38], 'W')
        p.ell([7, 6, 21, 26], 'G'); p.rect([6, 22, 22, 25], 'G'); p.ell([12, 25, 16, 29], 'G'); p.line([(14, 29), (14, 36)], 'L')
        return shade(p, m)
    if kind == 'teapot_table':
        p = OffPen(30, 24); p.rect([0, 10, 28, 12], 'W'); p.rect([12, 13, 16, 23], 'W'); p.rect([6, 22, 22, 23], 'W')
        p.ell([8, 2, 18, 10], 'T'); p.line([(18, 5), (22, 3)], 'T'); p.ell([21, 6, 25, 9], 'X'); return shade(p, {**m, 'X': 'white'})
    if kind == 'bed':
        p = OffPen(42, 22); p.rect([0, 2, 3, 21], 'W'); p.rect([38, 8, 41, 21], 'W'); p.rect([3, 10, 38, 15], 'U'); p.rect([4, 7, 12, 10], 'X')
        p.rect([3, 15, 38, 17], 'W'); return shade(p, {**m, 'X': 'white'})
    if kind == 'cage':
        p = OffPen(26, 32); p.ell([2, 0, 23, 10], 'G'); p.rect([2, 5, 23, 28], 'G'); p.rect([0, 28, 25, 30], 'W')
        for x in range(5, 22, 3): p.line([(x, 5), (x, 27)], 'K')
        p.ell([8, 15, 17, 26], 'O'); p.pt([(11, 18), (14, 18)], 'K')
        im = shade(p, m)
        return im
    if kind == 'drum':
        p = OffPen(22, 20); p.ell([1, 0, 20, 6], 'C'); p.rect([1, 3, 20, 16], 'R'); p.ell([1, 13, 20, 19], 'R')
        for x in (3, 8, 13, 18): p.line([(x, 4), (x + 2, 16)], 'G')
        return shade(p, m)
    if kind == 'stand':      # a music stand with a horn hung on it
        p = OffPen(22, 32); p.poly([(2, 2), (18, 0), (18, 10), (2, 12)], 'P'); p.line([(10, 10), (10, 30)], 'M'); p.line([(4, 30), (16, 30)], 'M')
        p.line([(12, 18), (20, 14)], 'G', 2); p.ell([17, 10, 21, 17], 'G'); return shade(p, m)
    if kind == 'crystal':    # a glowing conjuring circle with a crystal
        p = OffPen(36, 26); p.ell([0, 18, 34, 24], 'U'); p.ell([4, 19, 30, 23], 'K'); p.poly([(17, 0), (22, 8), (17, 18), (12, 8)], 'e')
        return shade(p, m)
    if kind == 'fireplace':
        p = OffPen(36, 32); p.rect([0, 0, 34, 30], 'S'); p.rect([6, 10, 28, 30], 'K'); p.rect([-1, 0, 35, 3], 'S')
        p.poly([(10, 30), (14, 18), (17, 24), (20, 15), (24, 30)], 'O'); p.poly([(13, 30), (17, 22), (21, 30)], 'G')
        return shade(p, m)
    if kind == 'vane':       # a weathervane on a little mast, kites tied to it
        p = OffPen(24, 40); p.line([(11, 6), (11, 38)], 'M'); p.poly([(4, 4), (18, 4), (20, 6), (18, 8), (4, 8)], 'G'); p.rect([6, 36, 16, 38], 'W')
        p.poly([(15, 14), (22, 18), (15, 22), (12, 18)], 'R'); p.line([(15, 22), (11, 30)], 'C'); return shade(p, m)
    if kind == 'crate':
        p = OffPen(18, 18); p.rect([0, 0, 16, 16], 'W'); p.line([(0, 0), (16, 16)], 'L'); p.line([(16, 0), (0, 16)], 'L'); p.rect([0, 7, 16, 8], 'L')
        return shade(p, m)
    if kind == 'rack':       # a rack of blades or towels
        p = OffPen(28, 30); p.rect([0, 2, 26, 4], 'W'); p.rect([1, 4, 3, 28], 'W'); p.rect([23, 4, 25, 28], 'W'); p.rect([0, 26, 26, 28], 'W')
        for x in (6, 11, 16, 21): p.line([(x, 5), (x, 22)], 'M'); p.pt([(x, 23)], 'G')
        return shade(p, m)
    if kind == 'shelf':      # jars and flasks
        p = OffPen(30, 30); p.rect([0, 0, 28, 28], 'W'); p.rect([2, 2, 26, 26], 'K')
        for i, (x, y) in enumerate(((4, 6), (10, 6), (17, 5), (22, 6), (5, 17), (12, 16), (19, 17))):
            p.ell([x, y, x + 4, y + 7], 'NTUOB'[i % 5]); p.rect([x + 1, y - 1, x + 3, y], 'C')
        p.rect([2, 13, 26, 14], 'W'); return shade(p, m)
    if kind == 'logs':
        p = OffPen(26, 16)
        for x, y in ((0, 8), (8, 8), (16, 8), (4, 2), (12, 2)): p.ell([x, y, x + 8, y + 6], 'W'); p.ell([x + 6, y + 1, x + 8, y + 5], 'C')
        return shade(p, m)
    if kind == 'orrery':
        p = OffPen(26, 30); p.ell([9, 6, 15, 12], 'G'); p.ell([1, 3, 23, 15], 'G', ); p.ell([3, 5, 21, 13], 'K'); p.ell([9, 6, 15, 12], 'O')
        p.pt([(2, 9)], 'B'); p.pt([(20, 6)], 'R'); p.line([(12, 15), (12, 26)], 'G'); p.rect([6, 26, 18, 28], 'W')
        im = shade(p, m)
        return im
    raise ValueError(kind)


STATIONS = ['anvil', 'barrel', 'bathtub', 'bed', 'bell', 'bellows', 'bookshelf', 'cage', 'cauldron', 'crate', 'crystal', 'desk', 'drum',
            'fireplace', 'lectern', 'logs', 'mirror', 'orrery', 'planter', 'rack', 'shelf', 'stand', 'table', 'teapot_table', 'telescope', 'vane']


def carry(item):
    """What a minion carries over its head (about 8 px)."""
    p = OffPen(12, 9)
    if item == 'log': p.ell([0, 2, 9, 6], 'W'); p.ell([7, 2, 9, 6], 'C')
    elif item == 'plate': p.ell([0, 4, 9, 6], 'X'); p.ell([2, 1, 7, 5], 'O')
    elif item == 'book': p.rect([1, 1, 8, 6], 'R'); p.line([(1, 5), (8, 5)], 'P')
    elif item == 'pot': p.rect([2, 3, 7, 7], 'O'); p.line([(3, 3), (2, 0)], 'N'); p.line([(6, 3), (7, 0)], 'N')
    elif item == 'chart': p.rect([0, 1, 9, 6], 'P'); p.pt([(2, 3), (5, 2), (7, 4)], 'B')
    elif item == 'ingot': p.poly([(1, 6), (8, 6), (7, 3), (2, 3)], 'G')
    elif item == 'blade': p.line([(0, 6), (9, 1)], 'M'); p.line([(1, 4), (3, 7)], 'G')
    elif item == 'bucket': p.poly([(1, 2), (8, 2), (7, 7), (2, 7)], 'M'); p.line([(1, 2), (4, 0), (8, 2)], 'M'); p.line([(2, 3), (7, 3)], 'B')
    elif item == 'jar': p.ell([2, 1, 7, 7], 'T'); p.rect([3, 0, 6, 1], 'C')
    elif item == 'candle': p.rect([4, 2, 5, 7], 'C'); p.pt([(4, 1)], 'E'); p.rect([2, 7, 7, 7], 'G')
    elif item == 'chalk': p.rect([2, 4, 7, 6], 'X')
    elif item == 'gear': p.ell([1, 1, 8, 8], 'M'); p.pt([(4, 4)], 'K'); p.pt([(4, 0), (0, 4), (8, 4), (4, 8)], 'M')
    elif item == 'towel': p.rect([0, 2, 9, 6], 'X'); p.line([(0, 4), (9, 4)], 'T')
    elif item == 'flask': p.ell([1, 3, 8, 8], 'N'); p.rect([3, 0, 5, 3], 'X')
    elif item == 'pillow': p.ell([0, 2, 9, 7], 'U'); p.pt([(1, 2), (8, 2)], 'U')
    else: raise ValueError(item)
    return shade(p, {'W': 'wood', 'C': 'cream', 'X': 'white', 'O': 'orange', 'R': 'red', 'P': 'paper', 'N': 'green', 'B': 'blue',
                     'G': 'gold', 'M': 'metal', 'T': 'teal', 'U': 'purple'})


CARRIED = ['log', 'plate', 'book', 'pot', 'chart', 'ingot', 'blade', 'bucket', 'jar', 'candle', 'chalk', 'gear', 'towel', 'flask', 'pillow']
