"""Characters: wizard layers, apprentices, minions, the goose and every attack foe.

Wizards and apprentices are built from layers that all share one frame and one
anchor (the feet), so the browser can stack any combination: staff, robe,
skin, beard, face shadow, hat, eyes. School colours are baked per layer (5
schools), so no recolouring happens in the browser.
"""
from PIL import Image
from px import M, Pen, shade, ramp
import beasts as B
import rabble as R
import hs as H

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


# ---------------------------------------------------------------- second-pass look (Dec 19)
# Characters are drawn as region maps with light hints (tools/art/hs.py): shadows slide toward
# violet and lights toward warm cream, seams where materials meet, and a coloured outline.
# Each layer is its own canvas, so the browser can still stack any mix in the same frame.
SCH_HEX = {'fire': '#c8343a', 'hedge': '#3e9a4a', 'seeing': '#3a62c8', 'trickery': '#7a44b4', 'weather': '#2a9aa0'}
TRIM_HEX = {'fire': '#f0b040', 'hedge': '#e8d070', 'seeing': '#e8e0ff', 'trickery': '#7ae8c8', 'weather': '#f4f0d0'}
SKIN_HEX = ['#f6d2b0', '#e0a678', '#c08058', '#8e5a3a', '#5e3a26']        # same order as SKINS
HAIR_HEX = ['#eeeaf4', '#a8a4b8', '#7a4e2c', '#2e2838', '#d86a32']        # same order as HAIRS
TUNIC_HEX = {'orange': '#d8782a', 'plum': '#a84a7a', 'navy': '#3a4a8a', 'moss': '#58743a', 'brown': '#7e5430', 'cream': '#d8c898'}
GLOW = (170, 255, 236)


def skin_ramp(skin): return H.hsramp(SKIN_HEX[SKINS.index(skin)], 5, dark=.45, light=.22, shift=.02)
def hair_ramp(hair): return H.hsramp(HAIR_HEX[HAIRS.index(hair)], 5, dark=.45, light=.3)


def _frame(im, w, h, dx, dy):
    """Put a rendered canvas into the shared frame, so its feet land on the anchor."""
    out = Image.new('RGBA', (w, h)); out.alpha_composite(im, (dx, dy)); return out


def _render(cv, mats, flat, face):
    """Render a layer. Its outline is left off over the face (an ellipse in art pixels), because
    the layers are outlined one by one and a hat brim's or a fringe's line would cover the eyes."""
    im = H.render(cv, mats, flat=flat or {}).copy()
    if face:
        bare = H.render(cv, mats, flat=flat or {}, outline=False).load()
        px = im.load(); x0, y0, x1, y1 = face; cx, cy, rx, ry = (x0 + x1)/2, (y0 + y1)/2, (x1 - x0)/2 + .5, (y1 - y0)/2 + .5
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if ((x - cx)/rx)**2 + ((y - cy)/ry)**2 <= 1 and bare[x + 1, y + 1][3] == 0: px[x + 1, y + 1] = (0, 0, 0, 0)
    return im


WIZ_FACE = (9, 12, 18, 21)
def wcanvas(): return H.Canvas(30, 48)
def wframe(cv, mats, flat=None, face=None):
    # art (x, y) lands at frame (x + 2, y + 1): boots end on the anchor row like before
    return _frame(_render(cv, mats, flat, face), WIZ_W + 2, WIZ_H + 2, 1, 0)


def wiz_staff(staff):
    cv = wcanvas()
    cv.line([(25, 9), (25, 46)], 'W')
    if staff == 'orb':
        cv.ell([22, 3, 28, 9], 'e'); cv.pt([(23, 4)], 'E'); cv.line([(23, 9), (27, 9)], 'G')
    elif staff == 'crystal':
        cv.poly([(25, 0), (28, 5), (25, 10), (22, 5)], 'e'); cv.pt([(24, 3)], 'E'); cv.line([(22, 10), (28, 10)], 'G')
    else:   # crook, with a little glow hanging from it
        cv.line([(25, 9), (25, 4), (27, 2), (29, 4), (29, 6)], 'W'); cv.pt([(29, 7)], 'e')
    return wframe(cv, {'W': H.hsramp('#8a5a32', 5), 'G': H.hsramp('#d8a030', 5)}, {'e': GLOW, 'E': (255, 255, 255)})


def wiz_robe(robe, school, frame):
    """frame 0-1 idle (the hem sways), 2-3 walking (boots step)."""
    cv = wcanvas(); sw = 1 if frame == 1 else 0; hem = 46
    R = H.hsramp(SCH_HEX[school]); mats = {'R': R, 'r': H.hsramp(SCH_HEX[school], 6, dark=.75)[:4], 'T': H.hsramp(TRIM_HEX[school], 5, light=.3),
                                           'C': H.hsramp('#3a4680', 5), 'B': H.hsramp('#5a3a28', 5), 'G': H.hsramp('#d8a030', 5), 'P': H.hsramp('#6a4a2a', 5)}
    if robe == 'cloak':     # a dark travelling cloak over a narrow robe in the school colour
        cv.poly([(7, 21), (20, 21), (24 + sw, hem), (2 + sw, hem)], 'C')
        cv.lit([(7, 21), (9, 21), (5 + sw, hem), (2 + sw, hem)], 160)
        cv.poly([(10, 22), (17, 22), (19 + sw, hem), (8 + sw, hem)], 'R')
        cv.lit([(10, 22), (12, 22), (10 + sw, hem), (8 + sw, hem)], 150)
        cv.poly([(8 + sw, hem - 2), (19 + sw, hem - 2), (19 + sw, hem - 1), (8 + sw, hem - 1)], 'T')
        cv.rect([8, 20, 19, 22], 'C'); cv.pt([(10, 22), (17, 22)], 'G')                 # collar and clasps
    elif robe == 'slim':
        cv.poly([(9, 21), (18, 21), (20 + sw, hem), (7 + sw, hem)], 'R')
        cv.lit([(9, 21), (11, 21), (9 + sw, hem), (7 + sw, hem)], 155)
        cv.lit([(17, 23), (18, 21), (20 + sw, hem), (18 + sw, hem)], 90)
        cv.line([(13, 23), (13 + sw, hem - 1)], 'T')                                     # a trim down the front
        cv.poly([(7 + sw, hem - 2), (20 + sw, hem - 2), (20 + sw, hem - 1), (7 + sw, hem - 1)], 'T')
    else:   # bell: shoulders, a flared bell with a lit left side, a trim band at the hem
        cv.poly([(9, 21), (19, 21), (21, 26), (24 + sw, hem), (3 + sw, hem), (7, 26)], 'R')
        cv.lit([(9, 21), (11, 21), (7, hem), (4 + sw, hem), (7, 26)], 150)
        cv.lit([(19, 23), (21, 26), (24 + sw, hem), (20 + sw, hem)], 90)
        cv.poly([(3 + sw, hem - 2), (24 + sw, hem - 2), (24 + sw, hem - 1), (3 + sw, hem - 1)], 'T')
        cv.line([(14, 25), (13 + sw, hem - 4)], 'r'); cv.line([(18, 28), (19 + sw, hem - 4)], 'r')
    # belt and pouch
    cv.rect([8, 30, 20, 31], 'B'); cv.rect([13, 30, 14, 31], 'G'); cv.rect([17, 31, 19, 34], 'P')
    # left sleeve hangs, right sleeve lifts to the staff; cuffs in trim
    cv.poly([(9, 21), (6, 25), (3, 34), (8, 35), (10, 26)], 'R'); cv.lit([(9, 21), (6, 25), (3, 34), (5, 34)], 170)
    cv.rect([3, 33, 8, 35], 'T')
    cv.poly([(18, 21), (21, 23), (25, 27), (23, 30), (18, 26)], 'R'); cv.rect([22, 26, 24, 30], 'T')
    l, r = {2: (-2, 1), 3: (1, -2)}.get(frame, (0, 0))
    cv.rect([8 + l, hem + 1, 11 + l, 47], 'B'); cv.rect([15 + r, hem + 1, 18 + r, 47], 'B')
    return wframe(cv, mats)


def wiz_skin(skin):
    cv = wcanvas()
    cv.ell([9, 12, 18, 21], 'S'); cv.pt([(14, 18)], 'S')
    cv.lit([(9, 12), (18, 12), (18, 14), (9, 14)], 60)          # the brim's shadow on the brow
    cv.lit([(13, 18), (14, 18)], 80)                             # the nose's shadow
    cv.rect([4, 36, 7, 37], 'S'); cv.rect([24, 27, 27, 30], 'S')   # hands
    return wframe(cv, {'S': skin_ramp(skin)})


def wiz_beard(beard, hair):
    cv = wcanvas()
    if beard == 'long':
        cv.poly([(9, 18), (18, 18), (18, 23), (16, 30), (14, 33), (12, 30), (9, 23)], 'H')
        for x in (11, 13, 15): cv.litline([(x, 21), (x + (1 if x > 13 else 0), 30)], 100)
        cv.lit([(9, 18), (11, 18), (11, 24), (10, 23)], 175)
    elif beard == 'forked':
        cv.poly([(9, 18), (18, 18), (18, 26), (16, 31), (14, 26), (12, 31), (9, 26)], 'H')
        cv.litline([(13, 21), (13, 27)], 96)
    elif beard == 'short':
        cv.poly([(9, 18), (18, 18), (17, 22), (10, 22)], 'H')
    else:   # no beard: hair at the sides of the face
        cv.rect([9, 14, 9, 19], 'H'); cv.rect([18, 14, 18, 19], 'H')
    cv.line([(12, 19), (15, 19)], 'H')     # a moustache
    return wframe(cv, {'H': hair_ramp(hair)}, face=WIZ_FACE)


def _over(pixels, size=(WIZ_W + 2, WIZ_H + 2)):
    im = Image.new('RGBA', size); px = im.load()
    for x, y, c in pixels: px[x + 2, y + 1] = c
    return im


def wiz_faceshade():
    """The dark under the hat brim: the face is hidden, the beard fades in below it."""
    return _over([(x, y, (12, 8, 22, int(240*max(0, 1 - (y - 12)/14)**1.3))) for y in range(12, 27) for x in range(8, 20)])


def wiz_face():
    """A lit face: eye whites with dark pupils looking a little to the right."""
    W, K = (240, 236, 248, 255), (30, 18, 34, 255)
    return _over([(11, 16, W), (12, 16, K), (15, 16, W), (16, 16, K)])


def wiz_eyes():
    return _over([(x, 16, (255, 236, 150, 255)) for x in (11, 12, 15, 16)])


def wiz_hat(hat, school):
    cv = wcanvas()
    if hat == 'cone':
        cv.ell([3, 11, 24, 15], 'A'); cv.lit([(3, 13), (24, 13), (24, 15), (3, 15)], 80)
        cv.poly([(8, 13), (19, 13), (17, 6), (15, 2), (13, 0), (11, 1), (13, 3), (11, 8)], 'A')
        cv.lit([(8, 13), (11, 8), (13, 3), (11, 1), (10, 13)], 175)
        cv.rect([8, 10, 19, 11], 'T'); cv.pt([(13, 10)], 'G')
    elif hat == 'wide':
        cv.ell([0, 11, 27, 15], 'A'); cv.lit([(0, 13), (27, 13), (27, 15), (0, 15)], 80)
        cv.poly([(8, 13), (19, 13), (17, 5), (10, 5)], 'A'); cv.rect([8, 10, 19, 11], 'T')
        cv.lit([(8, 13), (10, 5), (12, 5), (10, 13)], 175)
    elif hat == 'hood':
        cv.poly([(8, 9), (19, 9), (21, 16), (21, 23), (19, 23), (18, 14), (9, 14), (8, 23), (6, 23), (6, 16)], 'A')
        cv.poly([(9, 9), (13, 3), (18, 9)], 'A'); cv.lit([(6, 16), (8, 9), (9, 9), (8, 23), (6, 23)], 175)
    elif hat == 'crown':
        cv.ell([6, 12, 21, 15], 'A')
        cv.poly([(8, 13), (19, 13), (19, 6), (17, 9), (15, 4), (13.5, 8), (12, 4), (10, 9), (8, 6)], 'G'); cv.pt([(13, 10)], 'e')
    else:   # bent
        cv.ell([3, 11, 24, 15], 'A'); cv.poly([(7, 13), (20, 13), (19, 5), (24, 2), (25, 6), (21, 9)], 'A')
        cv.poly([(7, 13), (13, 3), (19, 5), (20, 13)], 'A'); cv.rect([7, 10, 20, 11], 'T')
        cv.lit([(7, 13), (13, 3), (14, 4), (9, 13)], 175)
    return wframe(cv, {'A': H.hsramp(SCH_HEX[school]), 'T': H.hsramp(TRIM_HEX[school], 5, light=.3), 'G': H.hsramp('#d8a030', 5)}, {'e': GLOW}, face=WIZ_FACE)


def wizard_whole(school, hat, beard, robe, staff, skin='skin', hair='white', frame=0, face='shadow'):
    """All layers stacked, the way the browser does it (used for foes and checks)."""
    im = Image.new('RGBA', (WIZ_W + 2, WIZ_H + 2))
    looks = [wiz_faceshade(), wiz_hat(hat, school), wiz_eyes()] if face == 'shadow' else [wiz_face(), wiz_hat(hat, school)]
    for layer in [wiz_staff(staff), wiz_robe(robe, school, frame), wiz_skin(skin), wiz_beard(beard, hair)] + looks:
        im.alpha_composite(layer)
    return im


# ---------------------------------------------------------------- apprentices
APP_W, APP_H, APP_ANCHOR = 22, 34, (10, 33)


APP_FACE = (4, 3, 15, 14)
def acanvas(): return H.Canvas(20, 32)
def aframe(cv, mats, flat=None, face=None):
    # art (x, y) lands at frame (x + 2, y + 3): shoes end on the anchor row like before
    return _frame(_render(cv, mats, flat, face), APP_W + 2, APP_H + 2, 1, 2)


def app_body(tunic, frame):
    """frames 0-3: stand, left step, stand (bob), right step."""
    cv = acanvas(); bob = 1 if frame == 2 else 0
    l, r = {1: (-1, 1), 3: (1, -1)}.get(frame, (0, 0))
    cv.rect([6 + l, 24, 8 + l, 28], 'P'); cv.rect([10 + r, 24, 12 + r, 28], 'P')
    cv.rect([5 + l, 29, 8 + l, 30], 'B'); cv.rect([10 + r, 29, 13 + r, 30], 'B')
    cv.poly([(6, 14 + bob), (13, 14 + bob), (14, 18), (15, 25), (4, 25), (5, 18)], 'T')
    cv.lit([(6, 14 + bob), (8, 14 + bob), (6, 25), (4, 25), (5, 18)], 172)
    cv.poly([(7, 14 + bob), (12, 14 + bob), (11, 16 + bob), (8, 16 + bob)], 'C')     # collar
    cv.rect([4, 21, 15, 22], 'B'); cv.pt([(9, 21)], 'C')                              # belt
    cv.poly([(6, 15 + bob), (4, 17), (3, 23), (5, 23), (6, 18)], 'T')
    cv.poly([(13, 15 + bob), (15, 17), (16, 23), (14, 23), (13, 18)], 'T')
    return aframe(cv, {'T': H.hsramp(TUNIC_HEX[tunic]), 'P': H.hsramp('#3a3e5e', 5), 'B': H.hsramp('#5a3a28', 5), 'C': H.hsramp('#efe4c8', 4, light=.2)})


def app_skin(skin):
    """Head (a little big for the body, friendly), ears, eyes and hands."""
    cv = acanvas()
    cv.ell([4, 3, 15, 14], 'S'); cv.pt([(4, 9), (15, 9)], 'S')
    cv.pt([(7, 10), (12, 10)], 'k'); cv.pt([(9, 12), (10, 12)], 'S'); cv.litline([(9, 12), (10, 12)], 70)
    cv.rect([3, 23, 5, 24], 'S'); cv.rect([14, 23, 16, 24], 'S')
    return aframe(cv, {'S': skin_ramp(skin)}, {'k': (30, 18, 34)})


def app_hair(style, hair):
    cv = acanvas()
    if style == 'long':
        cv.ell([3, 2, 16, 8], 'H'); cv.rect([3, 6, 5, 16], 'H'); cv.rect([14, 6, 16, 16], 'H')
    elif style == 'bun':
        cv.ell([4, 2, 15, 8], 'H'); cv.ell([7, -1, 12, 3], 'H')
    elif style == 'curly':
        for x, y in ((5, 4), (8, 2), (11, 2), (14, 4), (4, 7), (15, 7)): cv.ell([x - 2, y - 2, x + 1, y + 1], 'H')
    else:
        cv.ell([4, 2, 15, 8], 'H'); cv.poly([(5, 6), (9, 6), (7, 8), (5, 9)], 'H'); cv.rect([14, 5, 15, 8], 'H')
    cv.lit([(5, 3), (9, 2), (6, 5)], 180)
    return aframe(cv, {'H': hair_ramp(hair)}, face=APP_FACE)


# job props, held in the right hand (around x 13-17, y 18-26 of the apprentice art)
def app_prop(item):
    cv = acanvas()
    mats = {'B': H.hsramp('#a8342a', 5), 'X': H.hsramp('#e6d6a8', 4, light=.3), 'W': H.hsramp('#8a5a32', 5), 'Y': H.hsramp('#d8a030', 5),
            'M': H.hsramp('#8a96b2', 5), 'G': H.hsramp('#4a9a44', 5), 'L': H.hsramp('#6e4426', 5), 'C': H.hsramp('#efe4c8', 4, light=.2)}
    if item == 'book': cv.rect([12, 18, 18, 23], 'B'); cv.line([(12, 20), (18, 20)], 'X')
    elif item == 'scroll': cv.rect([14, 13, 16, 24], 'X'); cv.pt([(15, 12), (15, 25)], 'W')
    elif item == 'cup': cv.rect([14, 19, 17, 22], 'X'); cv.pt([(15, 18)], 'e')
    elif item == 'broom': cv.line([(16, 4), (16, 26)], 'W'); cv.poly([(14, 26), (18, 26), (19, 31), (13, 31)], 'Y')
    elif item == 'ladle': cv.line([(15, 12), (15, 24)], 'M'); cv.ell([13, 8, 18, 12], 'M')
    elif item == 'hammer': cv.line([(15, 13), (15, 24)], 'W'); cv.rect([12, 10, 18, 13], 'M')
    elif item == 'bellows': cv.poly([(13, 17), (19, 15), (19, 23), (13, 21)], 'L'); cv.line([(19, 19), (19, 19)], 'M')
    elif item == 'quill': cv.line([(15, 23), (18, 13)], 'C'); cv.pt([(18, 12), (19, 12), (17, 14)], 'C')
    elif item == 'pot': cv.ell([12, 18, 19, 25], 'M'); cv.rect([12, 18, 19, 19], 'M')
    elif item == 'basket': cv.rect([12, 20, 19, 25], 'Y'); cv.line([(12, 20), (15, 16), (19, 20)], 'W'); cv.pt([(14, 19), (17, 19)], 'G')
    elif item == 'watering': cv.rect([12, 19, 17, 24], 'M'); cv.line([(17, 21), (19, 18)], 'M'); cv.line([(12, 19), (14, 16), (17, 19)], 'M')
    elif item == 'telescope': cv.line([(11, 23), (19, 13)], 'Y', 2); cv.pt([(19, 12)], 'e')
    return aframe(cv, mats, {'e': GLOW})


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
    """The goose faces left (js/figures.js flips it), drawn by beasts.goose() facing right."""
    return B.goose(frame).transpose(Image.FLIP_LEFT_RIGHT)


BAND = {'auditors': B.goblin, 'knights': B.knight, 'choir': B.singer, 'damp': B.damp, 'weeds': B.weed, **R.BAND}
SOLO = {'dragon': B.dragon, 'griffin': B.griffin, 'wyvern': B.wyvern, 'eagle': B.eagle, **R.SOLO}


def foe(key, frame):
    """One attacker: a band member (several are drawn together) or a lone beast. Sculpted in beasts.py."""
    if key in BAND: return BAND[key](frame)
    if key in SOLO: return SOLO[key](frame)
    if key == 'rivals':     # a rival guild wizard in dark red with a black hat
        return wizard_whole('fire', 'wide', 'short', 'cloak', 'crystal', 'skin3', 'hairk', frame=2 + frame)
    if key == 'geese':
        return goose(frame)
    raise ValueError(key)


FOES = sorted([*BAND, *SOLO, 'rivals', 'geese'])


# Big Bads that come as one enormous creature, drawn big so they tower over the towers.
def giant(key, frame):
    """Big Bads that come as one enormous creature, drawn big so they tower over the towers."""
    if key == 'newt': return B.newt(frame)
    if key == 'moth': return B.moth(frame)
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
    if kind == 'cubbies':    # a wall of round minion nooks, some with sleepy eyes glowing in them
        p = OffPen(40, 38); p.rect([0, 0, 38, 36], 'W')
        for r, y in enumerate((3, 14, 25)):
            for c, x in enumerate((3, 15, 27)):
                p.ell([x, y, x + 8, y + 8], 'K')
                if (r + c) % 2 == 0: p.pt([(x + 3, y + 5), (x + 5, y + 5)], 'e')
                else: p.ell([x + 1, y + 5, x + 7, y + 8], 'U')
        return shade(p, m)
    if kind == 'gametable':  # a card table with a board game, dice and a candle
        p = OffPen(36, 22); p.rect([0, 8, 34, 10], 'N'); p.rect([3, 11, 5, 21], 'W'); p.rect([29, 11, 31, 21], 'W')
        for i, x in enumerate(range(8, 24, 4)): p.rect([x, 5, x + 3, 7], 'CK'[i % 2])
        p.rect([26, 5, 28, 7], 'X'); p.pt([(27, 6)], 'K'); p.rect([4, 3, 5, 7], 'C'); p.pt([(4, 2)], 'E')
        return shade(p, {**m, 'X': 'white'})
    if kind == 'stove':      # a sauna stove: a stone stack of hot rocks with a bucket beside it
        p = OffPen(34, 30); p.rect([2, 10, 22, 28], 'M'); p.rect([6, 16, 18, 24], 'O')
        for x in (3, 8, 13, 18): p.ell([x, 4, x + 6, 10], 'S')
        p.poly([(25, 18), (32, 18), (31, 28), (26, 28)], 'W'); p.line([(25, 18), (28, 14), (32, 18)], 'M')
        return shade(p, m)
    if kind == 'weights':    # a rack of dumbbells and a skipping rope
        p = OffPen(34, 26); p.rect([0, 22, 32, 24], 'W'); p.rect([2, 8, 4, 22], 'W'); p.rect([28, 8, 30, 22], 'W')
        for y, sz in ((9, 3), (15, 4)):
            p.line([(8, y), (24, y)], 'M'); p.ell([5, y - sz, 5 + sz*2, y + sz], 'K2'); p.ell([27 - sz*2, y - sz, 27, y + sz], 'K2')
        p.line([(4, 2), (10, 6), (16, 2)], 'R')
        return shade(p, m)
    if kind == 'washtub':    # a washtub with suds, and a mangle
        p = OffPen(38, 26); p.poly([(0, 10), (20, 10), (18, 24), (2, 24)], 'W'); p.rect([1, 10, 19, 12], 'M')
        for x in (3, 8, 13): p.ell([x, 5, x + 6, 11], 'X')
        p.rect([24, 6, 36, 24], 'W'); p.ell([25, 6, 35, 11], 'M'); p.ell([25, 11, 35, 16], 'M'); p.line([(36, 8), (38, 4)], 'M')
        return shade(p, {**m, 'X': 'white'})
    if kind == 'jokebox':    # a jack-in-the-box, springs, and a stack of custard pies
        p = OffPen(32, 32); p.rect([0, 14, 16, 30], 'R'); p.rect([0, 14, 16, 16], 'G')
        p.line([(8, 14), (6, 11), (10, 9), (6, 7), (10, 5)], 'M'); p.ell([4, 0, 12, 7], 'C'); p.pt([(6, 3), (10, 3)], 'K'); p.rect([7, 5, 9, 5], 'R')
        for y in (26, 21, 16): p.ell([19, y, 31, y + 5], 'C'); p.ell([21, y - 1, 29, y + 2], 'X')
        return shade(p, {**m, 'X': 'white'})
    if kind == 'portrait':   # a gilt-framed portrait of a wizard on an easel
        p = OffPen(28, 40); p.line([(6, 22), (2, 38)], 'W'); p.line([(20, 22), (24, 38)], 'W'); p.line([(13, 22), (13, 38)], 'W')
        p.rect([0, 0, 26, 26], 'G'); p.rect([3, 3, 23, 23], 'B'); p.poly([(8, 23), (18, 23), (16, 14), (10, 14)], 'U')
        p.ell([9, 9, 17, 16], 'C'); p.poly([(8, 10), (18, 10), (13, 1)], 'U'); p.pt([(11, 12), (15, 12)], 'K')
        return shade(p, m)
    if kind == 'hatstand':   # a hat stand with far too many hats
        p = OffPen(28, 42); p.line([(13, 6), (13, 38)], 'W', 2); p.line([(6, 40), (13, 36), (20, 40)], 'W', 2)
        p.poly([(6, 8), (20, 8), (13, -6)], 'U'); p.rect([4, 8, 22, 9], 'U')
        p.ell([0, 14, 12, 19], 'R'); p.rect([3, 11, 9, 15], 'R')
        p.ell([15, 20, 27, 25], 'N'); p.rect([18, 16, 24, 21], 'N')
        p.ell([2, 26, 12, 30], 'O'); p.poly([(4, 27), (10, 27), (7, 22)], 'O')
        return shade(p, m)
    if kind == 'trophy':     # a big golden cup on a plinth
        p = OffPen(26, 34); p.rect([4, 24, 21, 32], 'S'); p.rect([8, 20, 17, 24], 'G'); p.rect([11, 14, 14, 20], 'G')
        p.poly([(3, 0), (22, 0), (19, 10), (6, 10)], 'G'); p.ell([5, 6, 20, 15], 'G')
        p.line([(3, 2), (0, 6), (4, 9)], 'G'); p.line([(22, 2), (25, 6), (21, 9)], 'G')
        return shade(p, m)
    if kind == 'perch':      # a crow perch, with a crow on it and a letter rack
        p = OffPen(30, 38); p.line([(10, 10), (10, 36)], 'W', 2); p.line([(2, 10), (22, 10)], 'W', 2); p.rect([5, 35, 16, 37], 'W')
        p.poly([(1, 8), (6, 4), (8, 8)], 'Q'); p.ell([4, 2, 15, 9], 'Q'); p.ell([11, -1, 17, 5], 'Q')
        p.poly([(16, 1), (21, 2), (16, 4)], 'K2'); p.pt([(14, 1)], 'C'); p.line([(9, 9), (9, 10)], 'K2'); p.line([(12, 9), (12, 10)], 'K2')
        p.rect([20, 18, 29, 30], 'W'); p.rect([21, 20, 28, 23], 'P'); p.rect([21, 25, 28, 28], 'P')
        return shade(p, {**m, 'Q': 'hairk'})
    if kind == 'hedge':      # a neatly clipped hedge in a box, part of the maze
        p = OffPen(34, 32); p.rect([0, 26, 32, 30], 'W'); p.rect([1, 6, 31, 26], 'N')
        for x in range(2, 30, 5): p.ell([x, 2, x + 7, 9], 'N')
        p.pt([(8, 14), (20, 18), (14, 11), (26, 13)], 'R')
        return shade(p, m)
    raise ValueError(kind)


STATIONS = ['anvil', 'barrel', 'bathtub', 'bed', 'bell', 'bellows', 'bookshelf', 'cage', 'cauldron', 'crate', 'crystal', 'desk', 'drum',
            'fireplace', 'lectern', 'logs', 'mirror', 'orrery', 'planter', 'rack', 'shelf', 'stand', 'table', 'teapot_table', 'telescope', 'vane',
            'cubbies', 'gametable', 'stove', 'weights', 'washtub', 'jokebox', 'portrait', 'hatstand', 'trophy', 'perch', 'hedge']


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
