"""Tower decorations from the Odd Things shop, one or a few sprites each (js/decor.js places them).

These cost the player real Odd Things and say who lives in the tower, so each has to
read at a glance at 1x: a clear silhouette first, a dark outline against the sky, then detail.
A decoration is 14 to 60 art pixels, next to a floor about 50 wide and 30 tall and a wizard 50 tall.
"""
from PIL import Image, ImageDraw
from px import M, Pen, shade, ramp
from sculpt import Sculpt

HEDGE = ramp('#0c2a16', '#1b5226', '#2f8236', '#58b048', '#a4e070')
BRASS = ramp('#5a3408', '#a4691a', '#e8ac34', '#ffdc6a', '#fff8c8')
VERDI = ramp('#0c3a3c', '#1c6a68', '#36a29a', '#74d8c4', '#d0fff0')
IRON = ramp('#14121e', '#2a2838', '#444258', '#6a6884', '#9a98b4')
MARBLE = ramp('#4a4860', '#827e9c', '#b4b0c8', '#dcdae8', '#ffffff')
WATER = ramp('#12407a', '#1e6cb0', '#3a9cdc', '#80d0f6', '#e4fbff')
TEA = ramp('#4a1e08', '#84400e', '#c07020', '#e8a448', '#ffe0a0')
ORANGE = ramp('#7a2408', '#c0480e', '#f47a1c', '#ffae48', '#ffe49a')
OUT = (18, 10, 26, 255)


def canvas(w, h):
    im = Image.new('RGBA', (w, h)); return im, ImageDraw.Draw(im)


def outline(im, col=OUT):
    """A one-pixel dark outline round whatever is drawn."""
    a = im.getchannel('A').point(lambda v: 255 if v > 0 else 0)
    out = Image.new('RGBA', (im.width + 2, im.height + 2)); ink = Image.new('RGBA', im.size, col)
    for dx, dy in ((0, 1), (2, 1), (1, 0), (1, 2)): out.paste(ink, (dx, dy), a)
    out.alpha_composite(im, (1, 1))
    return out


class Small(Sculpt):
    """A Sculpt that takes its coordinates (and limb thickness) scaled by k."""
    def __init__(self, w, h, k): self.k = k; super().__init__(w, h)
    def _p(self, pts): return super()._p([(x*self.k, y*self.k) for x, y in pts])
    def limb(self, spine, ch, steps=3):
        k, self.k = self.k, 1
        super().limb([(x*k, y*k, r*k) for x, y, r in spine], ch, steps); self.k = k
    def dots(self, pts, shift=-1): super().dots([(x*self.k, y*self.k) for x, y in pts], shift)


# ---------------------------------------------------------------- weathervanes
# Each is a flat metal figure facing right on a rod. The anchor is where the rod meets the mast.
def vane_dragon():
    """Side on, like a dragon on a coat of arms: horned head, open jaws, S neck, one bat wing up,
    clawed feet, and a tail that ends in a spade."""
    p = Sculpt(52, 40)
    p.part('tail', 2)
    p.limb([(18, 24, 3), (11, 27, 2.2), (5, 24, 1.7), (4, 17, 1.2), (7, 13, 1)], 'G')
    p.poly([(7, 6), (3, 12), (7, 14), (12, 13)], 'G')
    p.part('wing', 2)
    p.poly([(22, 20), (15, 1), (19, 5), (24, 0), (26, 6), (33, 3), (31, 11), (30, 19)], 'W')
    for tip in ((15, 1), (24, 0), (33, 3)): p.mark([(25, 19), tip], 2)
    for a, b in (((20, 7), (24, 17)), ((26, 7), (26, 17))): p.mark([a, b], -1)
    p.part('body', 4)
    p.limb([(17, 23, 4), (25, 22, 5.2), (31, 20, 4)], 'G')
    p.limb([(31, 19, 3.6), (37, 16, 2.8), (37, 10, 2.5), (40, 7, 2.6)], 'G')
    p.part('legs', 2)
    p.limb([(19, 25, 2.6), (17, 30, 1.6), (21, 32, 1.2)], 'G'); p.limb([(30, 23, 2.2), (33, 27, 1.5), (37, 27, 1)], 'G')
    p.part('head', 3)
    p.ell([37, 3, 44, 10], 'G')
    p.poly([(42, 3), (51, 5), (51, 7), (42, 8)], 'G')
    p.poly([(41, 8), (48, 11), (47, 13), (39, 11)], 'G')
    p.limb([(39, 4, 1.3), (35, 0, .8), (32, 0, .6)], 'H')
    p.pt([(42, 5), (43, 5)], 'K')
    p.poly([(34, 12), (31, 9), (35, 8)], 'H'); p.poly([(34, 17), (30, 14), (34, 13)], 'H')
    return p.render({'G': BRASS, 'W': ORANGE, 'H': BRASS}, ambient=.34), (26 + 20, 33 + 20)


def vane_rooster():
    p = Sculpt(44, 40)
    p.part('tail', 2)
    for pts in ([(14, 20, 2.4), (6, 14, 2.2), (4, 5, 1)], [(14, 19, 2.4), (10, 10, 2.2), (11, 2, 1)], [(14, 22, 2.4), (4, 21, 2), (0, 14, 1)]):
        p.limb(pts, 'T')
    p.part('body', 5)
    p.limb([(14, 21, 5), (22, 22, 7), (29, 16, 4.5), (31, 9, 3.4)], 'G')
    p.part('wing', 2)
    p.poly([(14, 18), (25, 18), (24, 24), (15, 25), (10, 21)], 'T'); p.mark([(13, 22), (23, 21)], -1)
    p.part('head', 2)
    for x, y in ((28, 3), (31, 1), (34, 3)): p.ell([x - 2, y - 1, x + 1, y + 4], 'C')
    p.ell([28, 4, 35, 11], 'G'); p.poly([(35, 6), (41, 8), (35, 10)], 'B'); p.ell([32, 11, 35, 15], 'C')
    p.pt([(33, 7)], 'K')
    p.part('legs', 1)
    p.line([(20, 28), (20, 32)], 'B', 2); p.line([(25, 28), (25, 32)], 'B', 2)
    return p.render({'G': BRASS, 'T': VERDI, 'C': 'red', 'B': ORANGE}, ambient=.34), (22 + 20, 33 + 20)


def vane_fish():
    p = Sculpt(46, 34)
    p.part('tail', 2)
    p.poly([(13, 15), (1, 4), (5, 15), (1, 26)], 'F'); p.mark([(12, 15), (4, 8)], -1); p.mark([(12, 15), (4, 22)], -1)
    p.part('fins', 2)
    p.poly([(18, 8), (22, 0), (32, 3), (33, 8)], 'F'); p.poly([(22, 21), (20, 28), (29, 22)], 'F')
    for x in (23, 27): p.mark([(x, 2), (x, 8)], -1)
    p.part('body', 6)
    p.poly([(10, 15), (18, 8), (28, 5), (38, 9), (43, 15), (38, 21), (28, 24), (18, 22)], 'G')
    p.scales([15, 8, 32, 23], -1, 4, 3)
    p.mark([(34, 8), (32, 14), (34, 21)], -2)
    p.part('face', 1)
    p.ell([35, 10, 39, 14], 'X'); p.pt([(37, 12), (38, 12), (37, 13), (38, 13)], 'K'); p.line([(40, 18), (43, 17)], 'K')
    return p.render({'G': VERDI, 'F': BRASS}, ambient=.34), (25 + 20, 29 + 20)


def vane_mast():
    """The pole every vane turns on, with the compass arms, a letter-sized ball at each end."""
    p = Pen(25, 26)
    p.rect([11, 0, 13, 25], 'i')
    p.rect([2, 13, 22, 14], 'i'); p.ell([0, 11, 4, 16], 'g'); p.ell([20, 11, 24, 16], 'g'); p.ell([9, 10, 15, 17], 'g')
    return shade(p, {'i': IRON, 'g': BRASS})


# ---------------------------------------------------------------- by the door
def topiary():
    """A dragon clipped out of hedge, sitting up in a long planter: horned head in profile, arched
    neck, folded leaf wing, a saw-tooth back and a curled tail. Smoke rises off its nose in decor.js."""
    p = Small(56, 58, .86)
    p.part('tail', 4)
    p.limb([(17, 40, 5), (8, 42, 4), (2, 37, 3), (3, 29, 2.2), (7, 26, 1.6)], 'L')
    p.poly([(5, 27), (6, 18), (14, 25)], 'l')
    p.part('wing', 3)
    p.poly([(23, 32), (6, 8), (13, 11), (18, 3), (22, 11), (30, 7), (31, 17), (33, 28)], 'w')
    for tip in ((6, 8), (18, 3), (30, 7)): p.mark([(26, 30), tip], 2)
    for a, b in (((13, 12), (23, 27)), ((22, 12), (26, 26))): p.mark([a, b], -1)
    p.part('body', 7)
    p.limb([(19, 37, 8.5), (27, 34, 9), (33, 27, 6.5)], 'L')
    p.part('neck', 4)
    p.limb([(33, 27, 6), (37, 19, 4.6), (37, 12, 4.2), (41, 8, 4)], 'L')
    p.part('haunch', 5)
    p.ell([12, 30, 27, 46], 'L'); p.poly([(18, 42), (31, 42), (32, 47), (16, 47)], 'L')
    p.part('foreleg', 3)
    p.limb([(33, 31, 4), (35, 39, 3.2), (35, 44, 3)], 'L'); p.poly([(32, 43), (41, 43), (42, 47), (32, 47)], 'L')
    p.part('head', 4)
    p.ell([36, 2, 47, 14], 'L')
    p.poly([(44, 4), (55, 6), (56, 10), (45, 11)], 'L')
    p.poly([(43, 12), (52, 14), (51, 17), (41, 16)], 'L')
    p.pt([(48, 11), (51, 11), (54, 11)], 'X')
    p.part('horns', 1)
    p.limb([(40, 3, 1.8), (36, -2, 1.3), (31, -4, .8)], 'l'); p.limb([(44, 2, 1.5), (42, -4, .9)], 'l')
    p.ell([43, 5, 46, 8], 'R'); p.pt([(45, 6)], 'X')
    p.part('spines', 1)
    for x, y in ((32, 9), (31, 15), (28, 22)): p.poly([(x + 3, y - 3), (x - 3, y - 1), (x + 3, y + 3)], 'l')
    # the leafy texture: little clipped tufts all over
    import random
    rng = random.Random(4)
    for _ in range(80):
        x, y = rng.randrange(0, 54), rng.randrange(0, 47)
        if 41 <= x <= 47 and 3 <= y <= 10: continue
        p.dots([(x, y)], 1); p.dots([(x + 1, y + 1)], -1)
    im = p.render({'L': HEDGE, 'w': ramp('#123c12', '#2a6a1c', '#4e982c', '#86c848', '#d0f088'), 'l': ramp('#2a4a10', '#4a7a1c', '#7eb434', '#b4e05a', '#ecffa0'), 'R': ORANGE}, ambient=.24)
    # the planter it grows from
    b = Pen(44, 8)
    b.rect([0, 0, 43, 1], 'c'); b.rect([2, 2, 41, 7], 't')
    for x in (12, 21, 30): b.rect([x, 2, x + 1, 7], 'c')
    pot = shade(b, {'t': ramp('#4a1c10', '#7e3620', '#b45a34', '#d8804e', '#f4ac7a'), 'c': ramp('#5a2414', '#964428', '#cc6c40', '#ee9a66', '#ffc89a')})
    out = Image.new('RGBA', (im.width, 80))
    out.alpha_composite(im); out.alpha_composite(pot, (20 - 2, 20 + 40))
    return out


def fountain(f, tea=False):
    """Two marble basins and a finial, water arcing between them; now and then it is tea."""
    im, d = canvas(48, 52)
    w = TEA if tea else WATER
    p = Pen(48, 52)
    p.rect([21, 24, 26, 42], 'm'); p.rect([19, 33, 28, 35], 'm')                 # the stem
    p.poly([(11, 20), (36, 20), (31, 26), (16, 26)], 'm'); p.rect([9, 18, 38, 20], 'm')   # the top basin
    p.rect([22, 12, 25, 18], 'm'); p.ell([20, 8, 27, 14], 'g')
    p.poly([(2, 41), (45, 41), (42, 50), (5, 50)], 'm'); p.rect([0, 38, 47, 41], 'm'); p.rect([3, 50, 44, 51], 'm')
    im.alpha_composite(shade(p, {'m': MARBLE, 'g': BRASS}).crop((1, 1, 49, 53)))
    d.rectangle([3, 38, 44, 39], fill=w[2]); d.rectangle([12, 18, 35, 18], fill=w[3])
    for x in range(4 + f*2, 44, 6): d.line([(x, 38), (x + 2, 38)], fill=w[4])
    # jets: up from the finial and over; then curtains from the rim down to the big basin
    for s in (-1, 1):
        for k in range(24):
            t = k/23; x = 23.5 + s*t*9; y = 9 - 9*4*t*(1 - t)*.95 + t*9
            c = w[4] if (k + f*2) % 6 < 2 else w[3]
            d.rectangle([round(x) - (s > 0), round(y), round(x) + (s < 0), round(y) + 1], fill=c)
        for j, x0 in enumerate((13, 10)):
            for k in range(20):
                t = k/19; x = 23.5 + s*(x0 + j*1 + 4*t**.6 + (2 if j else 0)); y = 19 + 19*t*t
                c = w[4] if (k + f*2 + j*3) % 6 < 2 else w[3 - j]
                d.rectangle([round(x) - (s > 0), round(y), round(x) + (s < 0), round(y) + 1], fill=c)
        d.point([(round(23.5 + s*16) + (f % 2), 36), (round(23.5 + s*20) - (f % 2), 35)], fill=w[4])
    return im


def plinth():
    """What the Statue of Yourself stands on (decor.js carves the wizard)."""
    p = Pen(36, 17)
    p.rect([2, 0, 33, 2], 'm'); p.rect([5, 3, 30, 12], 'm'); p.rect([0, 13, 35, 16], 'm'); p.rect([10, 5, 25, 10], 'g')
    im = shade(p, {'m': MARBLE, 'g': BRASS})
    d = ImageDraw.Draw(im)
    for y in (8, 10): d.line([(13, y), (24, y)], fill=BRASS[0] + (255,))
    return im


def duck():
    p = Sculpt(20, 16)
    p.part('body', 4); p.poly([(0, 6), (5, 8), (13, 8), (14, 12), (10, 14), (4, 14), (1, 11)], 'Y')
    p.part('wing', 2); p.ell([4, 8, 10, 12], 'Y')
    p.part('head', 3); p.ell([9, 1, 16, 8], 'Y'); p.poly([(16, 4), (19, 5), (16, 7)], 'O'); p.pt([(14, 4)], 'K')
    return p.render({'Y': ramp('#a06a08', '#dca01c', '#ffcc34', '#ffe66e', '#fffac0'), 'O': ORANGE}, ambient=.3)


# ---------------------------------------------------------------- on the walls
FLAGS = {'red': '#f04a4a', 'gold': '#ffc93c', 'teal': '#2ec4b6', 'purple': '#a45ae0'}


def pennant(col, f):
    """One bunting flag, swinging a pixel."""
    im, d = canvas(9, 11)
    r = [tuple(int(c*k) for c in Image.new('RGB', (1, 1), FLAGS[col]).getpixel((0, 0))) for k in (.62, 1)]
    dx = f - 1
    d.polygon([(0, 0), (6, 0), (3 + dx, 8)], fill=r[1]); d.line([(6, 0), (3 + dx, 8)], fill=r[0]); d.line([(0, 0), (6, 0)], fill=(255, 250, 230))
    return outline(im)


def banner(school):
    """A long swallow-tailed banner on a gilt pole: the school's colour, gold edges, a wand and stars."""
    c = {'fire': 'red', 'hedge': 'green', 'seeing': 'blue', 'trickery': 'purple', 'weather': 'teal'}[school]
    p = Pen(19, 66)
    p.rect([3, 3, 15, 53], 'g'); p.poly([(3, 53), (15, 53), (15, 63), (9, 57), (3, 63)], 'g')
    p.rect([5, 3, 13, 52], 'c'); p.poly([(5, 52), (13, 52), (13, 59), (9, 54), (5, 59)], 'c')
    p.rect([0, 1, 18, 2], 'w'); p.ell([0, 0, 2, 3], 'w'); p.ell([16, 0, 18, 3], 'w')
    im = shade(p, {'g': BRASS, 'c': c, 'w': BRASS})
    d = ImageDraw.Draw(im); hi, lo = (255, 244, 190, 255), BRASS[2] + (255,)
    # a wizard's hat, the Wizard Blades way, over a sword
    d.polygon([(10, 9), (6, 18), (14, 18)], fill=hi); d.line([(6, 19), (14, 19)], fill=lo); d.point([(10, 14)], fill=lo)
    d.rectangle([9, 23, 10, 38], fill=hi); d.line([(11, 23), (11, 38)], fill=lo); d.line([(7, 39), (13, 39)], fill=hi); d.line([(10, 40), (10, 43)], fill=lo)
    for x, y in ((7, 47), (13, 47), (10, 50)): d.point([(x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], fill=hi)
    return im


LANTERN = {'red': ramp('#7a1410', '#c02c1c', '#f4542c', '#ff9450', '#ffe0a0'), 'gold': ramp('#8a4408', '#d07c12', '#ffb42c', '#ffd868', '#fffac8'),
           'teal': ramp('#0a4a50', '#148484', '#2cc4b4', '#7cf0d4', '#e8fff0')}


def lantern(col):
    """A round paper lantern on a cord, ribbed, with a tassel. Lit in decor.js at night."""
    p = Pen(13, 22)
    p.rect([6, 0, 6, 3], 'k'); p.rect([4, 3, 8, 4], 'k'); p.ell([0, 5, 12, 15], 'p'); p.rect([4, 16, 8, 17], 'k'); p.rect([6, 18, 6, 21], 't')
    im = shade(p, {'k': IRON, 'p': LANTERN[col], 't': BRASS})
    d = ImageDraw.Draw(im)
    for x in (4, 7, 10): d.line([(x, 8), (x, 14)], fill=LANTERN[col][1 if x > 7 else 2] + (255,))
    d.rectangle([5, 9, 6, 13], fill=LANTERN[col][4] + (255,))
    return im


BLOOM = [('#ff5a9a', '#ffc0dc'), ('#ffcf3a', '#fff6b0'), ('#ff6a3a', '#ffc898'), ('#b478ff', '#e8d0ff')]


def window_box():
    """A planter spilling over with flowers, wide enough to frame a window."""
    im, d = canvas(20, 15)
    import random
    rng = random.Random(9)
    for x in range(1, 19):
        h = rng.randrange(2, 6)
        d.line([(x, 8 - h), (x, 8)], fill=HEDGE[2 + rng.randrange(2)])
    for x, l in ((1, 5), (4, 3), (9, 2), (14, 4), (18, 5)): d.line([(x, 8), (x, 8 + l)], fill=HEDGE[3])
    d.rectangle([1, 8, 18, 12], fill=M['wood'][3]); d.line([(1, 8), (18, 8)], fill=M['wood'][4]); d.line([(1, 12), (18, 12)], fill=M['wood'][1])
    for x, l in ((1, 5), (9, 2), (18, 5)): d.line([(x, 8), (x, 8 + l)], fill=HEDGE[3])
    for i, (x, y) in enumerate(((2, 4), (6, 2), (10, 4), (14, 2), (17, 5), (4, 7), (12, 7))):
        a, b = BLOOM[i % 4]
        d.point([(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], fill=a); d.point([(x, y)], fill=b)
    return outline(im)


def ivy(v):
    """A strip of ivy one floor tall that hugs a left-hand wall (x = 3 is the wall's edge): thick at the
    edge, ragged where it creeps in. Three to alternate."""
    import random, math
    rng = random.Random(20 + v)
    im, d = canvas(24, 40)
    d.line([(4, 40), (5, 28), (3, 16), (5, 0)], fill=M['brown'][3])
    for y in range(39, -1, -1):
        reach = 8 + 5*math.sin(y/6.4 + v*2) + rng.uniform(-2, 2)
        for x in range(0, int(reach)):
            if rng.random() < .3 + .35*(1 - x/max(1, reach)): 
                k = 3 if rng.random() < .35 else 2 if rng.random() < .6 else 1
                d.point([(x, y)], fill=HEDGE[k]); d.point([(x + 1, y)], fill=HEDGE[min(4, k + 1)]); d.point([(x, y + 1), (x + 1, y + 1)], fill=HEDGE[max(0, k - 1)])
    for y in range(4 + v*3, 40, 13): d.point([(7, y), (9, y), (8, y - 1), (8, y + 1)], fill=(236, 226, 255)); d.point([(8, y)], fill=(255, 220, 120))
    return im


def chimes(f):
    """Wind chimes on a bracket: a wooden disc, five tuned pipes and a star that catches the wind."""
    s = (0, 1, 0, -1)[f]
    im, d = canvas(24, 36)
    d.line([(3, 2), (22, 2)], fill=IRON[3]); d.line([(3, 3), (22, 3)], fill=IRON[1]); d.line([(22, 3), (15, 9)], fill=IRON[2]); d.rectangle([22, 0, 23, 9], fill=IRON[2])
    d.line([(9, 4), (9, 6)], fill=M['paper'][3]); d.rectangle([2, 7, 16, 9], fill=M['wood'][3]); d.line([(2, 7), (16, 7)], fill=M['wood'][4])
    for i, n in enumerate((13, 17, 0, 16, 12)):
        x = 2 + i*3 + (1 if i > 2 else 0)
        if i == 2: continue
        k = s*(1 if i % 2 else -1) if f % 2 else 0
        d.line([(x + 1, 10), (x + 1 + k, 11)], fill=M['paper'][2])
        d.rectangle([x + k, 12, x + k + 1, 12 + n], fill=M['metal'][4]); d.line([(x + k + 1, 13), (x + k + 1, 12 + n)], fill=M['metal'][2])
    d.line([(9, 10), (9 + s, 26)], fill=M['paper'][3])
    x, y = 9 + s*2, 29
    d.polygon([(x, y - 4), (x + 1, y - 1), (x + 4, y), (x + 1, y + 1), (x, y + 4), (x - 1, y + 1), (x - 4, y), (x - 1, y - 1)], fill=BRASS[3]); d.point([(x, y)], fill=BRASS[4])
    return outline(im)


def stained(lit=False):
    """A tall gothic window for the ground floor: a sun over a sword on blue, panes in leaded colours.
    The lit copy is glass only, drawn over the top after dark."""
    W, H = 19, 29
    im, d = canvas(W, H)
    cx, r = 9, 9
    glass = ['#ff3f62', '#ffb52e', '#38c86a', '#3a8cff', '#b45cff', '#ff7a3a']
    def inside(x, y, pad):
        rr = r - pad
        if y < 9: return (x - cx)**2/(rr*rr) + (y - 9)**2/(rr*rr) <= 1
        return abs(x - cx) <= rr and y < H - pad
    for y in range(H):
        for x in range(W):
            if inside(x, y, 2):
                d2 = (x - cx)**2 + (y - 9)**2
                if d2 <= 6: c = '#fff2a0'
                elif 9 <= d2 <= 42 and y < 16:
                    import math
                    a = int((math.atan2(y - 9, x - cx) + math.pi)/(math.pi/4) + .5) % 8
                    c = glass[a % 6]
                elif abs(x - cx) <= 1 and y >= 16: c = '#f4fbff'
                else: c = glass[((y - 16)//4*2 + (x > cx)) % 6] if y >= 16 else '#2a5ae0'
                lead = 6 < d2 < 9 or (y >= 16 and ((y - 16) % 4 == 3 and abs(x - cx) > 1 or abs(x - cx) == 2)) or y == 16 and abs(x - cx) > 1
                if lead:
                    if not lit: d.point([(x, y)], fill=(34, 22, 48))
                else: d.point([(x, y)], fill=c)
            elif inside(x, y, 0) and not lit: d.point([(x, y)], fill=MARBLE[3 if x < cx else 2] if inside(x, y, 1) else MARBLE[2 if x < cx else 1])
    if lit: 
        out = Image.new('RGBA', (W + 2, H + 2)); out.alpha_composite(im, (1, 1)); return out
    return outline(im)


def gargoyle(blink=False):
    """A gargoyle squatting on a ledge, facing out so its features read: bat wings spread wide behind it
    in dark slate, a pale stone body, big ears and horns, glowing eyes under a scowl, a fanged jaw, and
    clawed hands gripping the edge. Wings, body and face each have their own tone, so nothing blurs."""
    p = Sculpt(56, 46)
    for s in (-1, 1):
        X = lambda x: 28 + s*x
        p.part(f'wing{s}', 2)
        p.poly([(X(6), 24), (X(10), 12), (X(20), 2), (X(28), 6), (X(27), 15), (X(24), 13), (X(22), 23), (X(18), 20), (X(14), 31), (X(6), 32)], 'w')
        for a, b in (((8, 23), (20, 3)), ((8, 24), (27, 14)), ((8, 26), (21, 22))): p.mark([(X(a[0]), a[1]), (X(b[0]), b[1])], 2)
    p.part('body', 7); p.ell([17, 21, 39, 44], 'S')
    p.part('belly', 5); p.ell([22, 25, 34, 43], 'B')
    for y in (32, 36, 40): p.mark([(24, y), (32, y)], -1)
    for s in (-1, 1):
        X = lambda x: 28 + s*x
        p.part(f'knee{s}', 4); p.ell([min(X(6), X(15)), 29, max(X(6), X(15)), 42], 'S')
        p.part(f'arm{s}', 2); p.limb([(X(9), 25, 2.8), (X(6), 33, 2.4), (X(5), 40, 2.4)], 'S')
        p.part(f'claw{s}', 1); p.rect([min(X(2), X(8)), 41, max(X(2), X(8)), 43], 'S')
        for k in (2, 5, 8): p.rect([X(k), 43, X(k), 45], 'h')
        p.part(f'ear{s}', 1); p.poly([(X(9), 13), (X(17), 8), (X(10), 19)], 'S')
        p.part(f'horn{s}', 1); p.limb([(X(6), 9, 2.4), (X(9), 4, 1.7), (X(7), -1, .9)], 'h')
    p.part('head', 6); p.ell([17, 6, 39, 26], 'S')
    p.part('brow', 2); p.poly([(18, 10), (27, 15), (29, 15), (38, 10), (37, 14), (28, 18), (19, 14)], 'S')
    p.part('muzzle', 3); p.ell([21, 17, 35, 27], 'B')
    im = p.render({'S': ramp('#4a4660', '#77738e', '#a5a2b8', '#cdcad8', '#f0eef6'), 'B': ramp('#6a6478', '#9c96a6', '#c8c2cc', '#e6e2e6', '#ffffff'),
                   'w': ramp('#1c1a34', '#2f2d52', '#474676', '#6a6aa0', '#9a9cd0'), 'h': ramp('#5a4a34', '#94805c', '#ccb888', '#eedfb4', '#fffbe4')}, ambient=.3)
    d = ImageDraw.Draw(im); o = 20; ink = (26, 18, 40, 255)
    for x, y0 in ((21, 14), (31, 14)):
        if blink: d.rectangle([x + o, y0 + o, x + o + 4, y0 + o + 2], fill='#8f8ba4'); d.line([(x + o, y0 + o + 3), (x + o + 4, y0 + o + 3)], fill=ink); continue
        d.rectangle([x + o, y0 + o, x + o + 4, y0 + o + 3], fill=ink)
        d.rectangle([x + o + 1, y0 + o + 1, x + o + 3, y0 + o + 2], fill='#ffb02c'); d.point([(x + o + 2, y0 + o + 1)], fill='#fff6c0')
    d.point([(26 + o, 19 + o), (30 + o, 19 + o)], fill=ink)
    d.rectangle([22 + o, 22 + o, 34 + o, 23 + o], fill=ink); d.point([(21 + o, 21 + o), (35 + o, 21 + o)], fill=ink)
    for x in (24, 32): d.rectangle([x + o, 22 + o, x + o, 24 + o], fill='#ffffff')
    return im


def clock():
    """A clock dormer for the roof: a little gable of its own, gilt rim, big dark numerals' ticks.
    decor.js draws the hands. The anchor is the middle of the face."""
    p = Pen(35, 41)
    p.rect([4, 14, 30, 40], 'w'); p.poly([(17, 0), (0, 15), (34, 15)], 'r'); p.rect([1, 15, 33, 16], 'g')
    p.ell([4, 13, 30, 39], 'g'); p.ell([7, 16, 27, 36], 'f')
    im = shade(p, {'w': 'stone', 'r': 'plum', 'g': BRASS, 'f': ramp('#d8c898', '#f0e4c0', '#fff6dc', '#fffcf0', '#ffffff')})
    d = ImageDraw.Draw(im); import math
    for h in range(12):
        a = h*math.pi/6; big = h % 3 == 0
        for r in ((7, 8, 9) if big else (9,)):
            x, y = 18 + math.sin(a)*r, 27 - math.cos(a)*r; d.point([(round(x), round(y))], fill=(40, 24, 60, 255))
    d.ellipse([16, 5, 19, 8], fill=BRASS[3] + (255,))
    return im, (18, 27)


def balloon():
    """A striped balloon with a scalloped skirt, ropes, and a basket with somebody's hat in it."""
    im, d = canvas(46, 70)
    import math
    cols = [M['red'], M['cream'], M['teal'], M['cream']]
    cx, cy, rx, ry = 22.5, 22, 22, 22
    for y in range(0, 53):
        # round on top, drawn in to a neck below
        t = (y - cy)/ry
        half = rx*math.sqrt(max(0, 1 - t*t)) if y <= cy + 6 else max(5, rx*math.sqrt(1 - (6/ry)**2) - (y - cy - 6)*.72 - max(0, 6 - (y - cy - 6))*.0)
        if y > 50: break
        if half < 1: continue
        for x in range(math.ceil(cx - half), math.floor(cx + half) + 1):
            u = (x - cx)/half; g = int((math.asin(max(-1, min(1, u)))/math.pi + .5)*8 - .0001)
            v = .82 - .42*u - .3*max(0, t) - .5*max(0, abs(u) - .75)
            v += ((x + y) % 2)*.08
            c = cols[g % 4][max(0, min(4, int(v*4.6)))]
            if 24 <= y <= 27 and g % 2 == 0 or (25 <= y <= 26): c = BRASS[max(1, min(4, int(v*4.6)))]
            d.point([(x, y)], fill=c)
    for x0, x1 in ((17, 17), (28, 28), (22, 22)): d.line([(x0, 50), (x1, 58)], fill=M['cream'][3])
    d.polygon([(20, 57), (25, 57), (23, 52)], fill=M['purple'][3]); d.line([(18, 57), (26, 57)], fill=M['purple'][4])   # a hat peeping over
    d.rectangle([15, 58, 30, 67], fill=M['wood'][3]); d.rectangle([15, 58, 30, 59], fill=M['wood'][4])
    for y in range(61, 68, 2):
        for x in range(15 + (y//2) % 2*2, 31, 4): d.line([(x, y), (min(30, x + 1), y)], fill=M['wood'][1])
    d.line([(30, 60), (30, 67)], fill=M['wood'][1])
    return outline(im)


def teapot_flag():
    """The flag itself, flat; decor.js ripples it on its pole. A fat white teapot on teal."""
    im, d = canvas(30, 20)
    d.rectangle([0, 0, 29, 19], fill=M['teal'][2]); d.rectangle([0, 0, 29, 1], fill=BRASS[3]); d.rectangle([0, 18, 29, 19], fill=BRASS[2])
    w, s = (255, 250, 236), (206, 196, 214)
    d.ellipse([9, 7, 20, 16], fill=w); d.arc([18, 8, 25, 14], -110, 110, fill=w, width=2)
    d.polygon([(10, 13), (4, 7), (6, 6), (11, 9)], fill=w); d.rectangle([12, 5, 17, 6], fill=w); d.rectangle([14, 3, 15, 4], fill=w); d.line([(11, 7), (18, 7)], fill=s)
    d.line([(12, 16), (17, 16)], fill=s); d.point([(13, 11), (16, 11)], fill=M['teal'][0]); d.line([(14, 13), (15, 13)], fill=M['teal'][0])
    return im


def fern():
    """A fern in a painted pot, fronds arching well past its windowsill."""
    im, d = canvas(24, 20)
    import math
    for k in (-3, 3, -2, 2, -1, 1, 0):
        n = 13; pts = []
        for i in range(n):
            t = i/(n - 1); pts.append((11.5 + k*3.5*t, 12 - 12*t + (t*t)*(4 + abs(k)*3.6)))
        for i, (x, y) in enumerate(pts):
            c = HEDGE[3 if abs(k) % 2 else 2]
            d.point([(round(x), round(y))], fill=HEDGE[4])
            if i > 2: d.point([(round(x), round(y) + 1), (round(x) + (1 if k >= 0 else -1), round(y) + 1 + i % 2)], fill=c)
            if i > 2 and i % 2: d.point([(round(x), round(y) - 1)], fill=HEDGE[3])
    d.rectangle([7, 12, 16, 13], fill='#ff9a6a'); d.polygon([(8, 14), (15, 14), (14, 19), (9, 19)], fill='#cc5a34'); d.line([(14, 14), (14, 19)], fill='#8a3420')
    d.line([(8, 16), (14, 16)], fill='#ffe0a0')
    return outline(im)


SCHOOLS = ['fire', 'hedge', 'seeing', 'trickery', 'weather']


def sprites():
    """Every decoration sprite: (name, image, anchor or None for bottom middle)."""
    for k, fn in (('dragon', vane_dragon), ('rooster', vane_rooster), ('fish', vane_fish)):
        im, a = fn(); yield f'dec_vane_{k}', im, a
    yield 'dec_vane_mast', vane_mast(), None
    yield 'dec_topiary', topiary(), None
    for f in range(3):
        yield f'dec_fountain_{f}', fountain(f), None
        yield f'dec_fountain_tea_{f}', fountain(f, True), None
    yield 'dec_plinth', plinth(), None
    yield 'dec_duck', duck(), None
    for c in FLAGS:
        for f in range(3): yield f'dec_pennant_{c}_{f}', pennant(c, f), (4, 0)
    for s in SCHOOLS: yield f'dec_banner_{s}', banner(s), (10, 0)
    for c in LANTERN: yield f'dec_lantern_{c}', lantern(c), (7, 0)
    yield 'dec_window_box', window_box(), (11, 9)
    for v in range(3): yield f'dec_ivy_{v}', ivy(v), (3, 40)
    for f in range(4): yield f'dec_chimes_{f}', chimes(f), (24, 0)
    yield 'dec_stained', stained(), (10, 31)
    yield 'dec_stained_lit', stained(True), (10, 28)   # drawn 3 higher: it has no frame
    yield 'dec_gargoyle_0', gargoyle(), None
    yield 'dec_gargoyle_1', gargoyle(True), None
    im, a = clock(); yield 'dec_clock', im, a
    yield 'dec_balloon', balloon(), None
    yield 'dec_teapot_flag', teapot_flag(), (0, 0)
    yield 'dec_fern', fern(), None


if __name__ == '__main__':   # a contact sheet to look at: python3 tools/art/decor.py out.png
    import sys
    S = Image.new('RGBA', (300*4, 250*4), (90, 140, 210, 255)); x = y = h = 4
    for n, im, a in sprites():
        im = im.crop(im.getbbox()); im = im.resize((im.width*4, im.height*4), 0)
        if x + im.width > S.width: x, y, h = 4, y + h + 8, 0
        S.alpha_composite(im, (x, y)); x += im.width + 8; h = max(h, im.height)
    S.save(sys.argv[1])
