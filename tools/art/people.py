"""The wizard, the apprentices and the minions, drawn with the attackers' kit (bosskit.Boss, foes_band.Foe)
so both sides of a battle share one hand: big readable faces, lit volumes, a dark seam where parts overlap.

They are still layers that share one frame and one anchor (the feet), so any mix of looks stacks:
wizard: staff, robe, skin, beard, face (or shade + eyes), hat. apprentice: body, skin, hair, prop.
Feet stand on y = 130, x = 30 is the middle, everyone looks right. A wizard is 58 tall, an apprentice 36.
"""
import math
from PIL import Image
from bosskit import Boss, GROUND, RAMPS
from foes_band import Foe, ball
from px import ramp

SCHOOLS = {'fire': 'red', 'hedge': 'green', 'seeing': 'blue', 'trickery': 'purple', 'weather': 'teal'}
HATS = ['cone', 'bent', 'wide', 'hood', 'crown']
BEARDS = ['long', 'forked', 'short', 'none']
ROBES = ['bell', 'slim', 'cloak']
STAFFS = ['orb', 'crook', 'crystal']
SKINS = ['skin0', 'skin', 'skin3', 'skin2', 'skin4']
HAIRS = ['white', 'grey', 'hairb', 'hairk', 'hairr']
TUNICS = ['orange', 'plum', 'navy', 'moss', 'brown', 'cream']
HAIR_STYLES = ['short', 'long', 'bun', 'curly']
MINION_TINTS = ['#7a6fb0', '#6fb08a', '#c07a4a', '#7fa8d0', '#b07ab0']   # js/towerart.js MINION_TINTS

RAMPS.update({
    # robes and hats, a school each, and the trim that goes with it
    's_fire':     ramp('#5a0a1c', '#9a1a24', '#d8382e', '#f46a44', '#ffa878'),
    's_hedge':    ramp('#0e3a2a', '#1c6838', '#38983e', '#6cc450', '#b0ec80'),
    's_seeing':   ramp('#141c5c', '#2438a0', '#3c64dc', '#6c98f8', '#acd0ff'),
    's_trickery': ramp('#2c0e54', '#521e90', '#8038c8', '#ac66ee', '#dca8ff'),
    's_weather':  ramp('#0a3650', '#14647c', '#24989c', '#54ccbc', '#a8f4dc'),
    't_fire':     ramp('#8a4e08', '#d08a14', '#f8c42e', '#ffe670', '#fffbd0'),
    't_hedge':    ramp('#7a6a1c', '#b8a43c', '#ecd86c', '#fff2a4', '#fffce0'),
    't_seeing':   ramp('#6a6ea8', '#a4a8d8', '#d8dcf8', '#f4f4ff', '#ffffff'),
    't_trickery': ramp('#127058', '#2cac84', '#5ce4b8', '#a0fcdc', '#e0fff4'),
    't_weather':  ramp('#8a8464', '#c4bc94', '#f0ead0', '#fffcec', '#ffffff'),
    'travel':     ramp('#141632', '#242a56', '#3c4680', '#5c6cac', '#8c9cd4'),
    'glowstone':  ramp('#2a8a90', '#5cd0c8', '#a4fce8', '#dcfff6', '#ffffff'),
    # skin, light to deep
    'k0': ramp('#8a4a40', '#c88468', '#f0b898', '#ffdcc0', '#fff4e4'), 'k1': ramp('#7a4028', '#b87048', '#e8a878', '#fcd0a4', '#fff0d4'),
    'k2': ramp('#5a2c18', '#92542e', '#c4824e', '#e4aa74', '#fcd4a4'), 'k3': ramp('#3a1c10', '#6a3a20', '#985c36', '#c08450', '#e4b07c'),
    'k4': ramp('#24100c', '#46241a', '#6e402c', '#965e42', '#be8460'),
    # hair and beards: white, grey, brown, black, red
    'h0': ramp('#6c6890', '#a8a4c8', '#dcdaee', '#f6f4ff', '#ffffff'), 'h1': ramp('#3e3c54', '#66647e', '#9290a8', '#b8b6cc', '#e0deee'),
    'h2': ramp('#1c0c08', '#3a1c10', '#5e3218', '#865028', '#b48048'), 'h3': ramp('#100c1c', '#221c34', '#38304e', '#584e74', '#8478a0'),
    'h4': ramp('#6a2006', '#a83c0c', '#e06820', '#fc9644', '#ffc888'),
    # tunics
    'u_orange': ramp('#6a2a08', '#a84a10', '#e07824', '#fca44c', '#ffd494'), 'u_plum': ramp('#4c1238', '#842858', '#c04a80', '#e87ca4', '#ffb8cc'),
    'u_navy': ramp('#141c48', '#283a7c', '#4460b0', '#7090dc', '#a8c4f8'), 'u_moss': ramp('#1e3414', '#3a5c20', '#648a34', '#94b454', '#c8dc8c'),
    'u_brown': ramp('#3a1e10', '#66381c', '#965c30', '#c0884c', '#e4b880'), 'u_cream': ramp('#7a6440', '#b89c68', '#e4cc98', '#f8ecc8', '#fffcec'),
    'trews': ramp('#161830', '#282c50', '#404878', '#6470a4', '#94a0cc'), 'boot': ramp('#24120c', '#44241a', '#6c3e28', '#96603e', '#c08a5c'),
})
CX, HY = 30, 97            # the middle, and the wizard's eye line
WIZ_ANCHOR = APP_ANCHOR = (CX + 48, GROUND + 72)
INK, WHITE = '#100a14', '#ffffff'


def new(f=0): return Foe(60, 132, f)
def paste(ims):
    out = Image.new('RGBA', ims[0].size)
    for im in ims: out.alpha_composite(im)
    return out


# ================================================================ the wizard
def wiz_staff(staff):
    p = new(); x = 46
    p.next(2); p.limb([(x, 129, 1.5), (x + .6, 112, 1.3), (x - .4, 98, 1.5), (x, 84, 1.3)], 'wood'); p.mark([(x + 1, 118), (x, 120)], -1); p.mark([(x, 104), (x - 1, 106)], -1)
    if staff == 'orb':
        p.next(2); p.limb([(x, 86, 1.4), (x - 4, 83, 1.2), (x - 5, 78, 1)], 'wood'); p.limb([(x, 86, 1.4), (x + 4, 83, 1.2), (x + 5, 78, 1)], 'wood')
        p.next(5); p.ell([x - 4, 74, x + 4, 82], 'glowstone'); p.next(1); p.rect([x - 2, 75.6, x - 1, 77], 'X')
    elif staff == 'crystal':
        p.next(2); p.poly([(x - 5, 84), (x + 5, 84), (x + 2, 88), (x - 2, 88)], 'gold')
        p.next(3); p.poly([(x, 71), (x + 4, 77), (x + 3, 84), (x - 3, 84), (x - 4, 77)], 'glowstone'); p.mark([(x, 73), (x, 83)], -1); p.mark([(x + 1, 75), (x + 1, 82)], -2); p.mark([(x + 2, 76), (x + 2, 82)], -1)
    else:       # crook, with a little lantern of glow hung in it
        p.next(2); p.limb([(x, 86, 1.4), (x - .5, 78, 1.5), (x + 1, 74, 1.5), (x + 4.5, 73, 1.4), (x + 6, 77, 1.2)], 'wood')
        p.next(3); p.ell([x + 3, 79, x + 8, 84], 'glowstone'); p.next(1); p.rect([x + 4, 80, x + 4.4, 80.4], 'X')
    return p.go()


def wiz_robe(robe, school, frame):
    """frame 0-1 idle (the hem sways), 2-3 walking (boots step)."""
    p = new(); R, T = 's_' + school, 't_' + school; s = 1 if frame == 1 else 0; hem = 127
    l, r = {2: (-3, 2), 3: (2, -3)}.get(frame, (0, 0)); up = {2: (2, 0), 3: (0, 2)}.get(frame, (0, 0))
    for x, k in ((25 + l, up[0]), (35 + r, up[1])): p.next(3); p.ell([x - 4, 124 - k, x + 5, 130 - k], 'boot')
    def cloth(pts, m, rr=6): p.next(rr); p.poly(pts, m)
    def band(x0, x1, y): p.next(2); p.poly([(x0 + s, y - 3), (x1 + s, y - 3), (x1 + s, y), (x0 + s, y)], T)
    star = lambda x, y: (p.next(1), p.pt([(x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], RAMPS[T][3] and '#%02x%02x%02x' % tuple(RAMPS[T][3])))
    if robe == 'cloak':      # a dark travelling cloak thrown open over a robe in the school's colour
        cloth([(20, 104), (40, 104), (46 + s, hem), (12 + s, hem)], 'travel', 7); p.mark([(16, 114), (14 + s, 126)], -1); p.mark([(43, 114), (44 + s, 126)], -1)
        cloth([(24, 105), (36, 105), (39 + s, hem), (21 + s, hem)], R, 5); band(21, 39, hem)
    elif robe == 'slim':     # straight and buttoned down the front
        cloth([(22, 104), (38, 104), (41 + s, hem), (19 + s, hem)], R); band(19, 41, hem)
        p.next(2); p.poly([(29, 106), (32, 106), (33 + s, hem - 3), (28 + s, hem - 3)], T)
        p.next(1); [p.pt([(30 + (y > 118)*s, y)], INK) for y in (113, 119, 122)]
    else:                    # bell: a great flared skirt with folds and a few stars sewn on
        cloth([(22, 104), (38, 104), (42, 116), (47 + s, hem), (13 + s, hem), (18, 116)], R, 8)
        for a, b in ((25, 22), (31, 31), (37, 40)): p.mark([(a, 117), (b + s, 123)], -1)
        band(13, 47, hem); [star(x + s, y) for x, y in ((19, 121), (27, 120), (35, 121), (42, 122))]
    # the belt, its buckle and a pouch
    w = {'cloak': 6.5, 'slim': 9, 'bell': 10.5}[robe]
    p.next(2); p.rect([CX - w, 114, CX + w, 116], 'boot'); p.next(1); p.rect([29, 114, 32, 116], '#ffd36e'); p.pt([(30, 115), (31, 115)], INK)
    if robe != 'cloak': p.next(2); p.ell([34, 115, 39, 120], 'boot'); p.next(1); p.pt([(36, 117)], '#ffd36e')
    # wide sleeves: one hangs, one lifts to the staff
    A = 'travel' if robe == 'cloak' else R
    p.next(3); p.poly([(23, 105), (18, 106), (12, 118), (20, 121), (25, 111)], A); p.next(2); p.limb([(12.5, 118, 1.2), (19.5, 121, 1.2)], T)
    p.next(3); p.poly([(36, 105), (41, 106), (46, 106), (45, 115), (36, 113)], A); p.next(2); p.limb([(45.4, 106.5, 1.2), (44.6, 114.5, 1.2)], T)
    return p.go()


def wiz_skin(skin):
    p = new(); k = f'k{SKINS.index(skin)}'
    p.next(3); p.ell([14, 118, 19, 123], k)                         # the hand that hangs
    p.next(3); p.ell([44, 107, 50, 113], k); p.mark([(46, 110), (49, 110)], -1)     # the hand on the staff
    p.next(3); p.ell([17, 96, 22, 102], k); p.next(3); p.ell([39, 96, 44, 102], k)  # ears
    ball(p, 31, 98.4, 10.6, 9.6, k, 8)
    p.next(1); p.line([(27, 105), (29, 107), (33, 107), (35, 105)], INK)      # a smile, for those without a moustache
    p.next(3); p.ell([28.6, 99, 35, 104], k); p.mark([(30, 100), (31, 100)], 1)          # and a good big nose
    return p.go()


def wiz_beard(beard, hair):
    p = new(); h = f'h{HAIRS.index(hair)}'; X = CX + 1
    if beard == 'none':      # no beard: a good head of hair either side
        for s in (-1, 1): p.next(3); p.limb([(X + s*13, 94, 1.6), (X + s*13.6, 101, 2.2), (X + s*13, 107, 2.4), (X + s*13.6, 111, 1.2)], h); p.mark([(X + s*13.6, 99), (X + s*13.6, 107)], -1)
        return brows(p.go(), h)
    side = lambda y: [p.limb([(X + s*12.8, 96, 1), (X + s*11.6, 104, 2)], h) for s in (-1, 1)]
    p.next(6); side(0)
    if beard == 'long':
        p.poly([(21, 103), (27, 106), (35, 106), (41, 103), (40, 113), (36, 121), (33, 127), (30, 123), (24, 115)], h)
        [p.mark([(a, 108), (b, 119)], -1) for a, b in ((26, 29), (31, 32), (36, 34))]
    elif beard == 'forked':
        p.poly([(21, 103), (27, 106), (35, 106), (41, 103), (42, 113), (38, 122), (36, 122), (31, 112), (26, 122), (24, 122), (20, 112)], h)
        [p.mark([(a, 107), (b, 117)], -1) for a, b in ((26, 25), (36, 37))]
        for x in (25, 37): p.next(2); p.rect([x - 1.6, 117, x + 1.6, 118.4], 'gold')
    else:
        p.poly([(21, 102), (27, 106), (35, 106), (41, 102), (40, 109), (35, 114), (27, 114), (22, 109)], h); [p.mark([(a, 107), (a, 110)], -1) for a in (27, 31, 35)]
    # a moustache to be proud of, on top
    for s in (-1, 1): p.next(2); p.limb([(X + s*1.6, 105.6, 1.6), (X + s*5, 106.6, 1.9), (X + s*8.6, 105.2, 1.3), (X + s*11, 103, .8)], h)
    return brows(p.go(), h)


def brows(im, h):
    """Eyebrows in the hair's colour: two light arcs under the brim, high in the middle and low at the outside,
    so the resting face is open and kind. No outline, so they never touch the eyes."""
    im = im.copy(); px = im.load(); lo, mid, hi = RAMPS[h][1:4]
    for x0, up in ((23, (1, 0, 0, 0, 1)), (34, (1, 0, 0, 0, 1))):
        for i, d in enumerate(up): px[x0 + i + 48, 92 + d + 72] = (*(hi if i in (1, 2) else mid), 255)
    return im


EYE = ("..kkkk..",
       ".kWWPPk.",
       "kWWWPLPk",
       "kWWWPPPk",
       ".kWWPPk.",
       "..kkkk..")
# the same eyes for a moment: shut, delighted, fierce, and gone wide
MOODS = {
    '': EYE,
    'blink': ("........", "........", "........", "K......K", ".KKKKKK.", "........"),
    'joy': ("........", "..KKKK..", ".KK..KK.", "KK....KK", "........", "........"),
    'fierce': ("KK......", "kKKK....", "kWWKKK..", "kWWPPKKk", ".kWPPPk.", "..kkkk.."),
    'wow': (".kkkkkk.", "kWWWWWWk", "kWWPPWWk", "kWWPPWWk", ".kWWWWk.", "..kkkk.."),
}


def wiz_face(mood=''):
    """A lit face: big eyes under a dark lid, looking where the wizard looks. Placed pixel by pixel, because a
    ring all the way round reads as spectacles at this size."""
    im = Image.new('RGBA', new().go().size); px = im.load(); ink = {'K': (24, 12, 26, 255), 'k': (84, 50, 58, 255), 'W': (255, 255, 255, 255), 'P': (24, 14, 34, 255), 'L': (214, 210, 240, 255)}
    for x0 in (22, 33):
        # the far eye is the near one mirrored when the lid slants, so a frown meets in the middle
        for y, row in enumerate(MOODS[mood]):
            for x, c in enumerate(row[::-1] if mood == 'fierce' and x0 == 33 else row):
                if c != '.': px[x0 + x + 48, 94 + y + 72] = ink[c]
    return im


def wiz_eyes():
    """Two glowing eyes in the dark under the brim."""
    p = new(); p.next(1)
    for x in (26, 37): p.ell([x - 2, 95, x + 2, 99], '#ffd45a'); p.rect([x - 1, 96, x + 1, 98], '#fffbd8')
    return bare(p.go())


def bare(im):
    """Take the outline off (for marks that sit on a face)."""
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][:3] == (18, 10, 26): px[x, y] = (0, 0, 0, 0)
    return im


def wiz_faceshade():
    im = Image.new('RGBA', new().go().size); px = im.load(); ox, oy = 48, 72
    for y in range(88, 109):
        for x in range(18, 45):
            v = ((x - 31)/13)**2 + ((y - 97)/11)**2
            if v <= 1: px[x + ox, y + oy] = (14, 8, 28, int(245*min(1, (108 - y)/7)*min(1, (1 - v)*5)))
    return im


def wiz_hat(hat, school):
    p = new(); R, T = 's_' + school, 't_' + school; X = 31
    TC = '#%02x%02x%02x' % tuple(RAMPS[T][3])
    def brim(w, y=90, h=2.2, m=R): p.next(2); p.limb([(X - w, y + .4, h*.6), (X - w*.5, y - .4, h*.9), (X + w*.5, y - .4, h*.9), (X + w, y + .4, h*.6)], m)
    if hat == 'hood':
        p.next(5); p.limb([(20, 109, 2.2), (16, 102, 2.6), (15.6, 94, 2.8), (23, 88, 3.6), (31, 86, 3.8), (40, 87, 3.4), (47.2, 94, 2.8), (47, 102, 2.6), (42, 109, 2.2)], R)
        p.poly([(20, 90), (24, 79), (17, 74), (28, 74), (37, 80), (43, 90), (31, 87)], R); p.mark([(25, 79), (30, 84)], -1); p.mark([(23, 78), (27, 77)], -1)
        p.next(1); p.line([(23, 91), (27, 89), (35, 89), (39, 91)], TC)
        return p.go()
    if hat == 'crown':       # a soft cap in the school's colour, squeezed into a gold crown
        p.next(6); p.ell([21, 75, 41, 92], R); p.next(3); p.ell([28, 72, 34, 77], R)
        p.next(3); p.poly([(20, 91), (42, 91), (44, 79), (38, 84), (35, 77), (31, 83), (27, 77), (24, 84), (18, 79)], 'star')
        p.next(2); p.rect([19.5, 88.6, 42.5, 91.6], 'star')
        for x, y, c in ((18, 78, '#ff7a90'), (27, 76, '#7ad8ff'), (35, 76, '#ff7a90'), (44, 78, '#7ad8ff')): p.next(2); p.ell([x - 1, y - 1, x + 1, y + 1], c)
        p.next(1); p.rect([30, 86, 32, 88], '#c43ae0')
        return p.go()
    if hat == 'wide':        # a low crown and a brim that needs its own doorway
        p.next(6); p.poly([(21, 90), (41, 90), (38, 78), (34, 76), (31, 78), (27, 75), (23, 78)], R); p.mark([(31, 79), (31, 83)], -1)
        band = [(21.4, 89), (40.8, 89), (40, 85), (22.2, 85)]
        p.next(2); p.poly(band, T); p.next(3); p.limb([(39, 85, 1.6), (43, 78, 2), (41, 73, 1)], T); p.mark([(40, 84), (43, 77)], -1)
        p.next(3); p.limb([(12, 88, 1.2), (18, 91, 1.8), (31, 90.4, 1.8), (44, 91, 1.8), (50, 88, 1.2)], R)
        return p.go()
    if hat == 'cone':        # tall and pointed, with a crease and a star
        p.next(6); p.poly([(20, 90), (42, 90), (37, 80), (35, 77), (30, 72), (28, 73), (27, 79), (24, 82)], R); p.mark([(27, 79), (32, 81)], -1); p.mark([(29, 80), (34, 82)], 1)
    else:                    # bent: flops over to one side, with a bobble on the end
        p.next(6); p.poly([(20, 90), (42, 90), (38, 81), (30, 74), (22, 74), (15, 80), (13, 84), (19, 82), (24, 81)], R); p.mark([(24, 80), (29, 83)], -1); p.mark([(23, 77), (27, 79)], -1)
        p.next(3); p.ell([10.6, 82, 16, 87], T)
    p.next(2); p.poly([(20.6, 89), (41.4, 89), (39.8, 85), (22.4, 85)], T)
    if hat == 'cone': p.next(1); p.star(32, 80.6, 2.6, TC); 
    p.next(2); p.rect([33, 84.4, 37, 88.6], 'gold'); p.next(1); p.rect([34.4, 86, 35.6, 87], INK)
    brim(16 if hat == 'cone' else 15)
    return p.go()


def wizard_whole(school, hat, beard, robe, staff, skin='skin', hair='white', frame=0, face='shadow'):
    """All layers stacked, the way the browser does it."""
    looks = [wiz_faceshade(), wiz_hat(hat, school), wiz_eyes()] if face == 'shadow' else [wiz_face(), wiz_hat(hat, school)]
    return paste([wiz_staff(staff), wiz_robe(robe, school, frame), wiz_skin(skin), wiz_beard(beard, hair)] + looks)


# ================================================================ apprentices
AY = 107      # the middle of the head


def app_body(tunic, frame):
    """frames 0-3: stand, left step, stand, right step."""
    p = new(); u = 'u_' + tunic; c = '#fff2d0' if tunic != 'cream' else '#c4584a'
    l, r = {1: (-3, 2), 3: (3, -2)}.get(frame, (0, 0)); up = {1: (0, 2), 3: (2, 0)}.get(frame, (0, 0))
    for x, d, k in ((26, l, up[0]), (33, r, up[1])):
        p.next(2); p.limb([(x, 122, 1.8), (x + d, 127 - k, 1.7)], 'trews'); p.next(2); p.ell([x + d - 2.6, 126.6 - k, x + d + 3.6, 130.4 - k], 'boot')
    p.next(3); p.limb([(24, 116, 1.8), (21.4, 119, 1.9), (21, 121.6, 1.8)], u)
    p.next(5); p.poly([(25, 113), (35, 113), (37, 124), (23, 124)], u); p.mark([(30, 121), (30, 124)], -1)
    p.next(2); p.rect([24, 119, 36, 120], 'boot'); p.next(1); p.rect([29, 119, 31, 120], '#ffd36e')
    p.next(2); p.poly([(25.6, 113), (34.6, 113), (31, 117.4), (29, 117.4)], c)      # a big collar
    p.next(3); p.limb([(35.4, 116, 1.8), (38, 119, 1.9), (39, 121, 1.7)], u)
    return p.go()


def app_pose(tunic, pose):
    """Bodies for standing still: sit (on a stool, cup in hand), lean (over the work), up (both arms in the air).
    The head, hair and hands go where js/figures.js POSE says."""
    p = new(); u = 'u_' + tunic; c = '#fff2d0' if tunic != 'cream' else '#c4584a'
    if pose == 'sit':
        for x in (22.6, 34): p.next(2); p.limb([(x, 126, 1), (x - (1 if x < 30 else -1), 130, 1)], 'wood')
        p.next(2); p.ell([19, 123.6, 37, 127.4], 'wood')
        for y, k in ((125, 0), (126.4, 1.4)): p.next(3); p.limb([(31, y, 2), (38.6, y + .4, 2), (40, 128, 1.7)], 'trews'); p.next(2); p.ell([38.6 + k, 127, 45 + k, 130.6], 'boot')
        p.next(3); p.limb([(24, 119, 1.8), (21.4, 122, 1.9), (21, 124.4, 1.8)], u); p.next(5); p.poly([(25, 116), (35, 116), (36, 126), (23, 126)], u)
        p.next(2); p.rect([24, 122, 35, 123], 'boot'); p.next(1); p.rect([29, 122, 31, 123], '#ffd36e'); p.next(2); p.poly([(25.6, 116), (34.6, 116), (31, 120.4), (29, 120.4)], c); p.next(3); p.limb([(35.4, 119, 1.8), (38, 122, 1.9), (39, 124, 1.7)], u)
        return p.go()
    d = 3 if pose == 'lean' else 0; e = 2 if d else 0
    for x in (26 - d, 33): p.next(2); p.limb([(x, 122, 1.8), (x, 127, 1.7)], 'trews'); p.next(2); p.ell([x - 2.6, 126.6, x + 3.6, 130.4], 'boot')
    if pose == 'up': p.next(3); p.limb([(25, 116, 1.8), (20, 114, 1.9), (17.4, 108, 1.8)], u); p.next(3); p.limb([(35, 116, 1.8), (40, 114, 1.9), (42.6, 108, 1.8)], u)
    else: p.next(3); p.limb([(24 + d, 116 + e, 1.8), (24, 120, 1.9), (24, 123.4, 1.8)], u)
    p.next(5); p.poly([(25 + d, 113 + e), (35 + d, 113 + e), (37, 124), (23 - d*.6, 124)], u); p.next(2); p.poly([(24, 119), (37, 119.6), (37, 121), (23.4, 120.4)], 'boot'); p.next(1); p.rect([29, 119, 31, 121], '#ffd36e')
    p.next(2); p.poly([(25.6 + d, 113 + e), (34.6 + d, 113 + e), (31 + d, 117.4 + e), (29 + d, 117.4 + e)], c)
    if pose == 'lean': p.next(3); p.limb([(38, 118, 1.8), (41, 121, 1.9), (42, 123, 1.7)], u)
    return p.go()


def app_skin(skin, shut=False, up=False):
    """Head, ears, face and hands. shut: just the head, fast asleep. up: both hands in the air."""
    p = new(); k = f'k{SKINS.index(skin)}'
    if up:
        for x in (16.6, 43.4): p.next(2); p.ell([x - 2, 102.6, x + 2, 106.8], k)
    elif not shut:
        p.next(2); p.ell([19, 121, 22.6, 124.4], k); p.next(2); p.ell([37.6, 120.6, 41.4, 124.2], k)
    for x in (21.4, 38.6): p.next(2); p.ell([x - 1.8, 106, x + 1.8, 110], k)
    ball(p, 30, AY, 8.6, 7.6, k, 7)
    p.next(1)
    for x in (24, 36): p.rect([x, 111, x + 1, 111], '#f07a7a' if skin not in ('skin2', 'skin4') else '#c4524a')
    if shut:
        p.next(1); [p.line([(x - 2, 108), (x - 1, 109), (x + 1, 109), (x + 2, 108)], INK) for x in (27, 34)]; p.pt([(30, 112), (31, 112)], INK)
    else:
        for x in (27, 34):
            p.next(1); p.rect([x - 1, 105, x + 1, 109], WHITE); p.pt([(x - 2, 106), (x - 2, 107), (x - 2, 108), (x + 2, 106), (x + 2, 107), (x + 2, 108)], WHITE)
            p.rect([x, 106, x + 1, 108], INK); p.pt([(x, 106)], WHITE)
        p.next(1); p.line([(29, 111), (30, 112), (32, 112), (33, 111)], INK)
    return p.go()


def app_hair(style, hair):
    p = new(); h = f'h{HAIRS.index(hair)}'
    if style == 'long':
        for s in (-1, 1): p.next(3); p.limb([(30 + s*8.4, 101, 2.4), (30 + s*9.8, 108, 2.4), (30 + s*9.6, 116, 1.8)], h); p.mark([(30 + s*9.6, 105), (30 + s*9.6, 114)], -1)
        p.next(4); p.limb([(22, 103, 1.6), (25, 98.6, 2.8), (30, 97.6, 3), (35, 98.6, 2.8), (38, 103, 1.6)], h); p.mark([(30, 95), (31, 100)], -1)
    elif style == 'bun':
        p.next(3); p.ell([26, 90.6, 34, 97], h); p.next(1); p.line([(27, 96), (33, 96)], '#ff7a90')
        p.next(4); p.limb([(21.6, 105, 1.2), (23, 101, 2), (26, 98.4, 2.6), (30, 97.6, 2.8), (34, 98.4, 2.6), (37, 101, 2), (38.4, 105, 1.2)], h)
        p.mark([(27, 97), (24, 101)], -1); p.mark([(33, 97), (36, 101)], -1)
    elif style == 'curly':
        p.next(4)
        for x, y, r in ((21, 107, 2.4), (20.6, 102.4, 3), (24, 98, 3.4), (30, 96, 3.6), (36, 98, 3.4), (39.4, 102.4, 3), (39, 107, 2.4)): p.next(3); p.ell([x - r, y - r, x + r, y + r], h)
        p.next(3); p.ell([26, 98, 30, 102], h); p.ell([31, 97.6, 35, 101.6], h)
    else:       # short: a mop swept to the right, with one bit that never lies flat
        p.next(4); p.limb([(21.4, 105.6, 1.3), (22.4, 101, 2.2), (26, 98, 3), (32, 97.6, 3.1), (37, 100, 2.6), (39, 104.6, 1.4)], h)
        p.poly([(24, 100), (36, 99), (38, 102), (33, 102.6), (27, 103)], h); p.limb([(28, 96, 1.4), (26, 92.6, .9), (23.6, 92, .8)], h); p.mark([(26, 98), (31, 101)], -1); p.mark([(32, 97), (36, 101)], -1)
    # hair never lies over the eyes (not even its outline)
    im = p.go().copy(); px = im.load(); ox, oy = 48, 72
    for ex in (27, 34):
        for y in range(105, 110):
            for x in range(ex - 2, ex + 3): px[x + ox, y + oy] = (0, 0, 0, 0)
    return im


def app_nap(tunic):
    """Tucked up on the floor under a quilt: drawn over a sleeping head that has been laid down."""
    p = new(); u = 'u_' + tunic
    p.next(6); p.poly([(20, 122), (25, 119), (37, 118), (50, 120), (54, 124), (55, 130), (18, 130)], u); p.next(4); p.ell([47, 117, 56, 128], u)
    p.next(2); p.limb([(20, 122, 1.6), (28, 120.6, 1.7), (37, 119.6, 1.7)], 'white')
    for x, y, c in ((26, 126, '#fff2d0'), (33, 124, '#ffd36e'), (40, 126, '#fff2d0'), (46, 123, '#ffd36e')): p.next(1); p.rect([x - 1, y - 1, x + 1, y + 1], c)
    return p.go()


def app_pillow():
    p = new(); p.next(4); p.ell([14, 122, 42, 130], 'white'); p.ell([13, 126, 18, 130], 'white'); return p.go()


APP_WEAR = ['flowers_0', 'flowers_1', 'straw_0', 'straw_1', 'scarf_0', 'scarf_1', 'scarf_2', 'woolly_0', 'woolly_1', 'woolly_2']
KNITS = [('cap', '#ffe9a8'), ('comet', '#ffffff'), ('grass', '#ffb060')]


def app_wear(item):
    """What the season puts on them, over the hair: a flower crown, a straw hat, a scarf, a woolly hat."""
    p = new(); kind, i = item.split('_'); i = int(i)
    if kind == 'flowers':
        p.next(2); p.limb([(21.4, 102.6, 1), (25, 100, 1), (30, 99, 1), (35, 100, 1), (38.6, 102.6, 1)], 'grass')
        cols = (['#ff9ec4', '#ffffff', '#ffe670'], ['#c8a0ff', '#ffe670', '#ff8a7a'])[i]
        for j, (x, y) in enumerate(((21, 102), (25, 99), (30, 98), (35, 99), (39, 102))):
            c = cols[j % 3]; p.next(1); p.pt([(x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1), (x - 1, y - 1), (x + 1, y - 1)], c); p.pt([(x, y)], '#ffb030' if c != '#ffe670' else '#d86a2c')
    elif kind == 'straw':
        p.next(3); p.ell([16.6, 97.4, 43.4, 103], 'custard'); p.next(4); p.poly([(23, 100), (24.4, 92.6), (28, 91), (32, 91), (35.6, 92.6), (37, 100)], 'custard')
        p.next(2); p.poly([(22.8, 100.6), (23.4, 97.4), (36.6, 97.4), (37.2, 100.6)], ('cap', 'comet')[i]); p.next(1); [p.mark([(x, 93), (x, 96)], -1) for x in (27, 30, 33)]
    elif kind == 'scarf':
        u, c = KNITS[i]
        p.next(3); p.limb([(33.4, 117, 1.9), (35, 120.6, 2), (35.4, 124, 1.9)], u); p.next(1); p.rect([34, 122, 37, 122], c)
        p.next(3); p.limb([(23.4, 115, 1.7), (27, 116.8, 1.9), (33, 116.8, 1.9), (36.6, 115, 1.7)], u); p.next(1); p.rect([26, 115, 26, 118], c); p.rect([30, 116, 30, 118], c)
    else:
        u, c = KNITS[i]
        p.next(4); p.poly([(21, 102), (22, 97), (25.4, 93.6), (30, 92.4), (34.6, 93.6), (38, 97), (39, 102)], u); [p.mark([(x, 95), (x, 98)], -1) for x in (26, 30, 34)]
        p.next(2); p.limb([(21.4, 102, 1.5), (30, 100.6, 1.6), (38.6, 102, 1.5)], 'white'); p.next(3); p.ell([27, 87.6, 33, 93], 'white')
    return p.go()


APP_PROPS = ['book', 'scroll', 'cup', 'broom', 'ladle', 'hammer', 'bellows', 'quill', 'pot', 'basket', 'watering', 'telescope']


def app_prop(item):
    """Tools of the job, held in the right hand (40, 122) and a bit too big for the person."""
    p = new()
    if item == 'book': p.next(2); p.rect([36, 115, 47, 124], 'cap'); p.next(1); p.rect([38, 123, 47, 124], '#f8ecc8'); p.rect([37, 115, 37, 124], '#6a0c14'); p.star(43, 119, 2.2, '#ffe670')
    elif item == 'scroll':
        p.next(2); p.poly([(38, 109), (48, 109), (48, 125), (38, 125)], 'crumb'); p.next(2); p.rect([37, 107, 49, 109.6], 'crumb'); p.next(2); p.rect([37, 124, 49, 126.6], 'crumb'); p.next(1); [p.d_line(40, 46 - (i % 2)*2, 112 + i*3, '#7a5a34') for i in range(4)]
    elif item == 'cup': p.cup(43, 119, .62, 'white', '#ff7a90'); p.next(1); p.pt([(41, 112), (42, 111), (41, 110), (44, 111), (45, 110), (44, 109)], '#e8f0ff')
    elif item == 'broom':
        p.next(2); p.limb([(42, 101, 1), (42, 122, 1)], 'wood'); p.next(3); p.poly([(39.6, 121), (44.4, 121), (48, 130), (36, 130)], 'custard'); [p.mark([(42 + d*.5, 123), (42 + d, 130)], -1) for d in (-3, 0, 3)]; p.next(1); p.rect([39.6, 121, 44.4, 122], '#e03c30')
    elif item == 'ladle': p.next(2); p.line([(42, 123), (42, 108)], 'steel'); p.next(3); p.ell([41, 101, 49, 108], 'steel'); p.next(1); p.ell([43, 102, 47, 103], '#6ac24e')
    elif item == 'hammer': p.next(2); p.limb([(41, 124, 1.1), (45, 109, 1.1)], 'wood'); p.next(3); p.rect([41, 103, 51, 109], 'steel'); p.mark([(43, 103), (43, 109)], -1); p.mark([(49, 103), (49, 109)], -1)
    elif item == 'bellows':
        p.next(3); p.poly([(38, 119), (49, 112), (52, 116), (52, 122), (49, 126)], 'cap'); [p.mark([(a, b), (a, c)], -1) for a, b, c in ((43, 116, 122), (46, 114, 124), (49, 112, 126))]; p.next(2); p.limb([(38, 119, 1.2), (34, 118.6, .9)], 'star')
    elif item == 'quill': p.next(2); p.limb([(40, 123, .9), (43, 112, .9)], 'white'); p.next(2); p.poly([(41, 117), (41, 108), (47, 99), (48, 106), (45, 114)], 'comet'); p.mark([(42, 116), (47, 102)], 1); p.mark([(43, 112), (41, 110)], -1)
    elif item == 'pot': p.next(5); p.ell([36, 115, 49, 126], 'steel'); p.next(2); p.ell([36, 113, 49, 117], 'steel'); p.next(1); p.ell([38, 114, 47, 115.6], '#ff9ee8'); p.pt([(41, 110), (44, 108), (43, 112)], '#ffc4e2')
    elif item == 'basket':
        p.next(2); p.limb([(37, 118, 1), (39, 111, 1), (46, 111, 1), (48, 118, 1)], 'crust'); p.next(3); p.ell([38, 113, 43, 118], 'cap'); p.next(3); p.ell([42.6, 113, 47.4, 118], 'grass'); p.next(3); p.poly([(35.6, 117), (49.4, 117), (47, 126), (38, 126)], 'crust'); [p.mark([(a, 118), (a, 125)], -1) for a in (39, 42, 45)]; p.mark([(37, 121), (48, 121)], -1)
    elif item == 'watering':
        p.next(2); p.limb([(46, 122, 1.2), (52, 114, 1)], 'comet'); p.next(2); p.poly([(50, 112), (54, 115), (53, 117), (49, 113)], 'comet'); p.next(4); p.rect([37, 115, 47, 125], 'comet'); p.next(2); p.limb([(38, 115, 1), (40, 110, 1), (45, 110, 1), (46, 115, 1)], 'comet')
    elif item == 'telescope':
        p.next(3); p.limb([(37, 122, 1.6), (42, 116, 1.8)], 'star'); p.next(3); p.limb([(42, 116, 2.4), (47, 110, 2.8)], 'star'); p.next(2); p.limb([(47, 110, 3.2), (48, 109, 3.2)], 'steel'); p.next(1); p.ell([48, 106, 50, 109], '#a4fce8')
    return p.go()


# ================================================================ minions
def minion(tint, frame):
    """A round soot mote: soft dark fluff that catches its tint, two big keen eyes and a pair of small feet."""
    c = tuple(int(tint[i:i + 2], 16) for i in (1, 3, 5)); mix = lambda k, b=(20, 14, 34): '#%02x%02x%02x' % tuple(int(b[i]*(1 - k) + c[i]*k) for i in range(3))
    RAMPS['_soot'] = ramp(mix(.1), mix(.3), mix(.52), mix(.82), mix(1)); RAMPS['_feet'] = ramp(mix(.3), mix(.5), mix(.7), mix(.9), mix(1))
    p = new(); up = (0, 1, 0)[frame]; y = 122 - up; step = (0, 1, -1)[frame]
    for s in (-1, 1): p.next(1); p.ell([30 + s*2.6 - 1.6 + step*.6, 128, 30 + s*2.6 + 1.8 + step*.6, 130], '_feet')
    p.next(6); p.ell([24, y - 5.4, 35, y + 5.6], '_soot')
    for i in range(7):      # tufts, not spikes: they lean about as it moves
        a = math.pi*(1 + i/6) + (frame - 1)*.12; p.ell([29.5 + 5.4*math.cos(a) - 1.1, y + 5.4*math.sin(a) - 1.1, 29.5 + 5.4*math.cos(a) + 1.1, y + 5.4*math.sin(a) + 1.1], '_soot')
    for x in (26, 31):      # round: white all about a dark middle, corners off
        p.next(1); p.rect([x, y - 3, x + 1, y], WHITE); p.rect([x - 1, y - 2, x + 2, y - 1], WHITE); p.rect([x, y - 2, x + 1, y - 1], INK)
    p.next(1); p.line([(28, y + 2), (29, y + 3), (30, y + 3), (31, y + 2)], INK)
    return p.go()
