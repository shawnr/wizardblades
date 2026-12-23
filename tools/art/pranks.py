"""Pranks other wizards play on your tower for a day, as sprites (js/pranks.js places them).

They are jokes, so the shape has to land at once: big, bright, dark-outlined, one gag each.
"""
import math
from PIL import Image, ImageDraw
from px import M, Pen, shade, ramp, text, tlen
from sculpt import Sculpt
from decor import canvas, outline, BRASS, ORANGE, HEDGE, MARBLE

YELLOW = ramp('#9a5c04', '#dc981a', '#ffc92c', '#ffe45c', '#fffbc4')
PINK = ramp('#7a1846', '#c23474', '#f65c9c', '#ff94c0', '#ffd6e6')
SHEET = ramp('#7c84b0', '#aab2d6', '#d6dcf0', '#f2f4fc', '#ffffff')
CROW = ramp('#08070e', '#15131f', '#262438', '#444868', '#7c88b4')
SNOW = ramp('#7c9cc8', '#a8c4e4', '#d2e4f6', '#f0f8ff', '#ffffff')
FROG = {'lime': ramp('#12380c', '#256614', '#46982a', '#78c83e', '#c4f07c'), 'teal': ramp('#0c3a34', '#176658', '#2a9a80', '#58ccaa', '#b4f4dc'),
        'gold': ramp('#4a3808', '#80661a', '#b8982a', '#e4cc4c', '#fff4a8')}


def duck():
    """A rubber duck as wide as the roof: fat body, tilted tail, round head, big orange bill, a glossy shine."""
    p = Sculpt(72, 64)
    p.part('tail', 4); p.poly([(12, 38), (0, 22), (18, 28)], 'Y')
    p.part('body', 11); p.ell([4, 28, 58, 60], 'Y')
    p.part('wing', 5); p.poly([(14, 38), (36, 36), (38, 44), (30, 52), (16, 50), (8, 42)], 'Y')
    p.mark([(14, 45), (30, 47)], -1); p.mark([(18, 49), (29, 51)], -1)
    p.part('head', 9); p.ell([32, 2, 62, 32], 'Y')
    p.part('bill', 3); p.poly([(57, 15), (70, 18), (71, 21), (57, 23)], 'O'); p.poly([(56, 22), (68, 24), (66, 28), (55, 27)], 'O')
    p.part('eye', 1); p.ell([48, 10, 54, 17], 'X'); p.ell([50, 11, 54, 16], 'K'); p.pt([(51, 12)], 'X')
    im = p.render({'Y': YELLOW, 'O': ORANGE}, ambient=.34)
    d = ImageDraw.Draw(im)
    for box in ((38 + 20, 7 + 20, 43 + 20, 10 + 20), (12 + 20, 33 + 20, 20 + 20, 35 + 20)): d.ellipse(box, fill='#fffef0')
    return im


def hat():
    """An enormous wizard's hat, three floors tall: bent at the tip, starred, belted, patched, with a wide curling brim."""
    p = Sculpt(124, 108)
    p.part('brim', 6); p.ell([2, 82, 120, 104], 'V')
    p.part('cone', 14)
    p.poly([(26, 92), (36, 60), (46, 34), (58, 14), (76, 6), (94, 12), (100, 22), (88, 19), (80, 24), (82, 44), (90, 68), (97, 92), (80, 97), (44, 97)], 'V')
    p.mark([(46, 38), (62, 42), (80, 38)], -1); p.mark([(58, 20), (68, 26), (80, 25)], -1); p.mark([(38, 60), (56, 66)], -1)
    p.part('band', 3); p.poly([(28, 80), (44, 86), (78, 86), (94, 80), (97, 91), (80, 96), (44, 96), (25, 91)], 'G')
    p.part('buckle', 2); p.rect([52, 82, 70, 99], 'W'); p.rect([56, 86, 66, 95], 'k')
    p.part('patch', 2); p.poly([(74, 58), (86, 56), (89, 69), (77, 71)], 'R')
    im = p.render({'V': ramp('#1c0c3e', '#3c1c78', '#6034b4', '#8a5ce0', '#c0a0ff'), 'G': ramp('#6a3408', '#b4640e', '#f09c20', '#ffc850', '#fff0a8'), 'W': BRASS, 'k': 'navy', 'R': 'teal'}, ambient=.28)
    d = ImageDraw.Draw(im)
    def star(x, y, r):
        pts = [(x + 20 + math.sin(i*math.pi/5)*(r if i % 2 == 0 else r*.42), y + 20 - math.cos(i*math.pi/5)*(r if i % 2 == 0 else r*.42)) for i in range(10)]
        d.polygon(pts, fill='#ffe27a')
    star(54, 54, 7); star(70, 38, 5); star(66, 70, 5); star(42, 72, 4)
    d.ellipse([96 + 20 - 1, 19 + 20, 104 + 20 - 1, 27 + 20], fill='#ffc850', outline='#120a1a')   # the bobble
    for x, y in ((75, 60), (80, 59), (85, 58), (78, 70), (84, 69)): d.line([(x + 20, y + 19), (x + 20, y + 22)], fill='#ffe9b0')
    return im


def cloud(f):
    """A small, put-upon raincloud with a frown. f = 1: eyes shut, a flicker of lightning under it."""
    p = Sculpt(70, 40)
    p.part('back', 8); p.ell([22, 0, 48, 26], 'C'); p.ell([2, 10, 26, 32], 'C'); p.ell([44, 8, 68, 32], 'C')
    p.part('front', 8); p.ell([12, 10, 40, 34], 'C'); p.ell([32, 12, 58, 34], 'C'); p.rect([12, 24, 58, 33], 'C')
    im = p.render({'C': ramp('#56628e', '#8490b8', '#b4bedc', '#dce2f2', '#ffffff')}, ambient=.2)
    d = ImageDraw.Draw(im); o = 20
    ink = '#2a2648'
    for x in (27, 41):
        if f: d.line([(x + o - 2, 22 + o), (x + o + 2, 22 + o)], fill=ink)
        else: d.rectangle([x + o - 1, 20 + o, x + o + 1, 24 + o], fill=ink); d.point([(x + o - 1, 20 + o)], fill='#fff')
    d.line([(24 + o, 17 + o), (29 + o, 18 + o)], fill=ink); d.line([(39 + o, 18 + o), (44 + o, 17 + o)], fill=ink)
    d.arc([31 + o, 26 + o, 38 + o, 32 + o], 180, 360, fill=ink)
    for x in (23, 45): d.rectangle([x + o - 1, 26 + o, x + o + 1, 27 + o], fill='#e89ab8')
    return im


def cushion(f):
    """A whoopee cushion as big as a cart. f = 0 puffed up; f = 1 squashed, its lips flapping."""
    sq = 6 if f else 0
    p = Sculpt(80, 44)
    p.part('neck', 3); p.poly([(54, 16 + sq), (66, 17 + sq), (66, 26 + sq), (54, 28 + sq)], 'P')
    p.part('lips', 2); p.poly([(64, 16 + sq), (74, 13 + sq - f*3), (75, 19 + sq - f*3), (65, 21 + sq)], 'P'); p.poly([(65, 22 + sq), (75, 23 + sq + f*3), (74, 29 + sq + f*3), (64, 27 + sq)], 'P')
    p.part('body', 12); p.ell([2 - f*3, -2 + sq, 58 + f*3, 41], 'P')
    p.mark([(5, 25 + sq//2), (18, 33 + sq//2), (42, 33 + sq//2), (55, 25 + sq//2)], -1)
    im = p.render({'P': PINK}, ambient=.32)
    d = ImageDraw.Draw(im)
    d.ellipse([11 + 20, 5 + 20 + sq, 25 + 20, 9 + 20 + sq], fill='#ffeaf2')
    text(im, (30 + 20, 12 + 20 + sq), 'POOT', fill=(255, 246, 210), f='big', shadow=True, anchor='ma')
    return im


def puff(n):
    im, d = canvas(20, 16)
    for x, y, r in (((6, 9, 3), (10, 7, 4), (14, 9, 3)), ((4, 9, 2), (10, 6, 3), (16, 10, 2)))[n]: d.ellipse([x - r, y - r, x + r, y + r], fill='#d8f0b0'); d.ellipse([x - r + 1, y - r, x + r - 2, y + r - 2], fill='#f6ffe0')
    return outline(im, (70, 100, 50, 255))


def ghost(f):
    """Somebody very polite in a bedsheet: eye holes, a blush, hands clasped, a hem that ripples."""
    p = Sculpt(36, 44)
    p.part('sheet', 9)
    hem = [(34, 38 - f), (29 - f*2, 34), (25 - f*3, 40), (19 - f*3, 35), (13 - f*3, 40), (8 - f*2, 35), (2, 38 + f)]
    p.ell([5, 0, 31, 28], 'S'); p.poly([(5, 13), (31, 13), (33, 26)] + hem + [(3, 26)], 'S')
    for x0, x1 in ((10, 8), (18, 18), (26, 28)): p.mark([(x0, 28), (x1, 36)], -1)
    p.part('hands', 3); p.limb([(6, 22, 3), (12, 26, 2.8), (17, 25, 2.6)], 'S'); p.limb([(30, 22, 3), (24, 26, 2.8), (19, 25, 2.6)], 'S')
    im = p.render({'S': SHEET}, ambient=.3)
    d = ImageDraw.Draw(im); o = 20
    for x in (13, 22):
        d.ellipse([x + o - 2, 9 + o, x + o + 1, 14 + o], fill='#231c44'); d.point([(x + o - 1, 10 + o)], fill='#fff')
        d.line([(x + o - 3, 7 + o - (x < 18)*0), (x + o + 1, 6 + o + (x > 18))], fill='#9aa2c8')
    for x in (9, 26): d.rectangle([x + o - 1, 15 + o, x + o + 1, 16 + o], fill='#ff9cb8')
    d.ellipse([16 + o, 16 + o, 18 + o, 18 + o], fill='#231c44')
    for x, y in ((9, 5), (20, 3), (28, 20), (8, 31), (24, 32)):     # it is a nice sheet, with flowers on
        d.point([(x + o - 1, y + o), (x + o + 1, y + o), (x + o, y + o - 1), (x + o, y + o + 1)], fill='#a8b8f4'); d.point([(x + o, y + o)], fill='#ffd66a')
    return im


def bubble(words, left=True):
    """A speech bubble in pixel lettering, its tail at the bottom."""
    w = tlen(words, 'big') + 9
    im, d = canvas(w, 19)
    d.rounded_rectangle([0, 0, w - 1, 13], 4, fill='#fffdf4')
    x = 7 if left else w - 8
    d.polygon([(x - 2, 13), (x + 3, 13), (x - 3 if left else x + 4, 18)], fill='#fffdf4')
    im = outline(im)
    text(im, (w//2 + 1, 0), words, fill=(50, 26, 84), f='big', shadow=False, anchor='ma')
    return im


def crow(f):
    """A crow side on, facing right: heavy beak, blue sheen, bright eye. f = 0 listening, 1 telling."""
    p = Sculpt(30, 26)
    p.part('tail', 2); p.poly([(8, 14), (-2, 20), (1, 23), (12, 19)], 'C')
    p.part('legs', 1); p.line([(12, 20), (12, 24)], 'L', 1); p.line([(16, 20), (16, 24)], 'L', 1); p.line([(11, 24), (14, 24)], 'L'); p.line([(15, 24), (18, 24)], 'L')
    p.part('body', 5); p.limb([(9, 16, 4.5), (15, 14, 5.6), (19, 9, 4)], 'C')
    p.part('wing', 3); p.poly([(8, 12), (17, 11), (17, 16), (11, 19), (3, 19)], 'w'); p.mark([(6, 17), (14, 15)], -1); p.mark([(9, 13), (16, 12)], 1)
    p.part('head', 4); p.ell([15, 1, 24, 10], 'C')
    p.part('beak', 2)
    if f: p.poly([(22, 3), (30, 1), (23, 6)], 'B'); p.poly([(22, 7), (29, 10), (21, 9)], 'B')
    else: p.poly([(22, 4), (31, 7), (22, 8)], 'B')
    im = p.render({'C': CROW, 'w': ramp('#0c0b18', '#1e2038', '#363c62', '#5a6896', '#96a8dc'), 'B': ORANGE, 'L': ORANGE}, ambient=.2)
    d = ImageDraw.Draw(im); d.rectangle([19 + 20, 4 + 20, 20 + 20, 5 + 20], fill='#fff6b0'); d.point([(20 + 20, 5 + 20)], fill='#120a1a')
    return im


def frog(col, f):
    """One of the choir, sitting and facing us: goggle eyes, bow tie. f = 1: mouth wide, throat puffed."""
    p = Sculpt(26, 22)
    p.part('legs', 3); p.ell([0, 9, 9, 19], 'G'); p.ell([16, 9, 25, 19], 'G')
    p.part('body', 7); p.ell([4, 4 - f, 21, 19], 'G')
    p.part('eyes', 3); p.ell([4, -1 - f, 11, 6 - f], 'G'); p.ell([14, -1 - f, 21, 6 - f], 'G')
    p.part('throat', 4); p.ell([7 - f, 11, 18 + f, 19], 'B')
    p.part('feet', 1); p.rect([1, 18, 8, 19], 'G'); p.rect([17, 18, 24, 19], 'G')
    im = p.render({'G': FROG[col], 'B': ramp('#7a7a30', '#b4b454', '#dce088', '#f4f6b8', '#ffffe8')}, ambient=.28)
    d = ImageDraw.Draw(im); o = 20
    for x in (7, 17):
        y = 0 - f + o; d.rectangle([x + o - 1, y, x + o + 2, y + 3], fill='#fff'); d.rectangle([x + o, y + 1, x + o + 1, y + 2], fill='#120a1a')
    if f: d.ellipse([8 + o, 5 + o, 17 + o, 12 + o], fill='#5a1024'); d.rectangle([10 + o, 10 + o, 15 + o, 11 + o], fill='#ff7a8a')
    else: d.line([(8 + o, 8 + o), (17 + o, 8 + o)], fill='#1a2a0c')
    d.polygon([(9 + o, 13 + o), (12 + o, 14 + o), (9 + o, 16 + o)], fill='#f04a5a'); d.polygon([(16 + o, 13 + o), (13 + o, 14 + o), (16 + o, 16 + o)], fill='#f04a5a'); d.point([(12 + o, 14 + o), (13 + o, 14 + o)], fill='#ffb0b8')
    return im


def chicken(f):
    """A rubber chicken hung by its feet from a string: neck flopping, beak agape, f swings it."""
    s = f - 1
    p = Sculpt(22, 44)
    x = lambda y: 10 + s*(y/12)**1.3
    p.part('cord', 1); p.line([(10, -1), (x(7), 7)], 'k')
    p.part('legs', 1); p.limb([(x(6) - 2, 6, 1), (x(14) - 2, 14, 1.2)], 'O'); p.limb([(x(6) + 2, 6, 1), (x(14) + 2, 14, 1.2)], 'O')
    p.part('body', 5); p.limb([(x(14), 14, 3.5), (x(20), 20, 6), (x(25), 25, 4), (x(31), 31, 2.4), (x(35), 35, 3.4)], 'Y')
    p.part('wing', 2); p.poly([(x(15) - 5, 16), (x(20) - 9, 25), (x(20) - 3, 23)], 'Y'); p.poly([(x(15) + 5, 16), (x(20) + 9, 25), (x(20) + 3, 23)], 'Y')
    p.part('head', 2); hx = round(x(36))
    p.poly([(hx - 3, 38), (hx - 2, 42), (hx, 39), (hx + 1, 43), (hx + 3, 38)], 'R')
    p.poly([(hx + 3, 32), (hx + 9, 32), (hx + 3, 35)], 'O'); p.poly([(hx + 3, 36), (hx + 8, 39), (hx + 2, 38)], 'O')
    im = p.render({'Y': YELLOW, 'O': ORANGE, 'R': 'red', 'k': 'cream'}, ambient=.34)
    d = ImageDraw.Draw(im); d.rectangle([hx + 20, 35 + 20, hx + 21, 36 + 20], fill='#fff'); d.point([(hx + 21, 35 + 20)], fill='#120a1a')
    return im


def googly(k):
    """One googly eye; the pupil rolls to one of eight places round the rim."""
    im, d = canvas(11, 11)
    d.ellipse([0, 0, 10, 10], fill='#d4d8ea'); d.ellipse([0, 0, 9, 9], fill='#ffffff')
    a = k*math.pi/4; x, y = 5 + math.cos(a)*2.3, 5 + math.sin(a)*2.3
    d.ellipse([round(x) - 2, round(y) - 2, round(x) + 2, round(y) + 2], fill='#120a1a'); d.point([(round(x) - 1, round(y) - 1)], fill='#ffffff')
    return outline(im)


NOTE = {'gold': '#ffd84a', 'pink': '#ff7ac0', 'cyan': '#5ae0ff', 'lime': '#a4f05a'}


def note(kind, col):
    im, d = canvas(15, 15); c = NOTE[col]
    if kind: d.ellipse([0, 10, 4, 13], fill=c); d.ellipse([8, 8, 12, 11], fill=c); d.rectangle([4, 2, 5, 11], fill=c); d.rectangle([12, 0, 13, 9], fill=c); d.polygon([(4, 2), (13, 0), (13, 3), (4, 5)], fill=c); d.point([(1, 11), (9, 9)], fill='#fff')
    else: d.ellipse([1, 9, 6, 13], fill=c); d.rectangle([6, 0, 7, 11], fill=c); d.polygon([(7, 0), (12, 4), (11, 8), (9, 5), (7, 4)], fill=c); d.point([(2, 10)], fill='#fff')
    return outline(im)


def soap(r):
    im, d = canvas(r*2 + 1, r*2 + 1)
    d.ellipse([0, 0, r*2, r*2], fill=(190, 230, 255, 70), outline=(236, 250, 255, 255))
    d.arc([0, 0, r*2, r*2], 20, 100, fill=(255, 168, 230, 255)); d.arc([0, 0, r*2, r*2], 130, 190, fill=(150, 240, 220, 255))
    q = max(1, r//3); d.rectangle([r - q - 1, q + 1, r - 1, q + 1 + (r > 4)], fill=(255, 255, 255, 255))
    return im


def chimney():
    """The chimney the bubbles come out of: a leaning brick stack with a tin pot, soapsuds over the rim."""
    p = Pen(18, 30)
    p.poly([(3, 9), (14, 9), (14, 29), (4, 29)], 'b'); p.rect([1, 8, 16, 11], 's'); p.rect([5, 2, 12, 8], 't'); p.rect([4, 1, 13, 2], 't')
    im = shade(p, {'b': ramp('#4a1814', '#7a2c22', '#aa4a34', '#cc6c4c', '#e89a74'), 's': 'stone', 't': 'metal'})
    d = ImageDraw.Draw(im)
    for y in range(15, 30, 4):
        d.line([(5, y), (14, y)], fill='#5a2018')
        for x in ((7, 12) if y % 8 == 3 else (9,)): d.line([(x, y - 3), (x, y - 1)], fill='#5a2018')
    for x, y, r in ((5, 2, 2), (9, 1, 3), (13, 3, 2), (4, 6, 1)): d.ellipse([x - r, y - r + 1, x + r, y + r + 1], fill='#e8f8ff'); d.point([(x - 1, y)], fill='#fff')
    return outline(im)


def snow_wizard():
    """What the apprentices built: a snowman in a wizard's hat, twig arms, carrot nose, a staff with a snowball."""
    p = Sculpt(40, 52)
    p.part('staff', 1); p.limb([(35, 18, 1.2), (34, 50, 1.2)], 'w'); p.ell([31, 10, 39, 18], 'S')
    p.part('base', 8); p.ell([4, 30, 30, 51], 'S')
    p.part('arms', 1); p.limb([(26, 28, 1), (34, 24, 1)], 'w'); p.limb([(8, 28, 1), (0, 21, .9)], 'w'); p.limb([(3, 24, .8), (-1, 25, .7)], 'w')
    p.part('mid', 6); p.ell([8, 19, 27, 36], 'S')
    p.part('scarf', 2); p.poly([(9, 21), (26, 21), (25, 25), (10, 25)], 'R'); p.poly([(11, 24), (16, 24), (14, 33), (10, 32)], 'R')
    p.part('head', 5); p.ell([10, 8, 25, 22], 'S')
    p.part('nose', 1); p.poly([(19, 14), (29, 16), (19, 17)], 'O')
    p.part('hat', 4); p.poly([(10, 10), (16, -8), (24, -10), (20, -4), (25, 10)], 'H'); p.ell([5, 7, 30, 12], 'H')
    im = p.render({'S': SNOW, 'w': 'brown', 'R': 'red', 'O': ORANGE, 'H': 'purple'}, ambient=.36)
    d = ImageDraw.Draw(im)
    for x, y in ((15, 13), (20, 13), (17, 29), (17, 33), (16, 41)): d.rectangle([x + 20, y + 20, x + 21, y + 21], fill='#1a1430')
    return im


def sparkle(r, col):
    im, d = canvas(r*2 + 1, r*2 + 1)
    for i in range(r + 1):
        w = 0 if i > r*.45 else 1 if r > 2 else 0
        d.line([(r - w*(i == 0), r - i), (r + w*(i == 0), r - i)], fill=col); d.line([(r, r + i), (r, r + i)], fill=col); d.point([(r - i, r), (r + i, r)], fill=col)
    if r > 2: d.rectangle([r - 1, r - 1, r + 1, r + 1], fill=col)
    d.point([(r, r)], fill='#ffffff'); 
    if r > 3: d.point([(r - 1, r), (r + 1, r), (r, r - 1), (r, r + 1)], fill='#ffffff')
    return im


def frame():
    """A gilt picture frame with an empty middle; the wizard's own face goes behind it (js/pranks.js)."""
    p = Pen(36, 38)
    p.rect([0, 2, 35, 37], 'g'); p.poly([(12, 2), (18, -2), (24, 2)], 'g'); p.rect([4, 6, 31, 33], 'd')
    im = shade(p, {'g': BRASS, 'd': 'brown'})
    d = ImageDraw.Draw(im)
    for x, y in ((3, 5), (32, 5), (3, 36), (32, 36)): d.rectangle([x, y - 1, x + 1, y], fill='#fff8c8')
    d.rectangle([6, 8, 31, 33], fill=(0, 0, 0, 0))
    return im


def moustache():
    """A magnificent moustache, waxed into curls. Ginger, so it shows on every wizard."""
    im, d = canvas(25, 10)
    for s in (-1, 1):
        pts = [(12, 4, 1), (12 + s*3, 5, 1.7), (12 + s*6, 6, 1.1), (12 + s*8, 5, .7), (12 + s*9, 3, .6), (12 + s*7, 1, .5)]
        for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
            for i in range(13):
                t = i/12; x, y, r = x0 + (x1 - x0)*t, y0 + (y1 - y0)*t, r0 + (r1 - r0)*t; d.ellipse([x - r, y - r, x + r, y + r], fill='#e8742a')
        d.line([(12 + s*2, 4), (12 + s*6, 5)], fill='#ffc070')
    return outline(im)


def bucket():
    """Whoever did the painting left the bucket and brush."""
    p = Pen(26, 20)
    p.poly([(2, 5), (17, 5), (15, 19), (4, 19)], 'm'); p.ell([2, 2, 17, 7], 'p'); p.poly([(4, 6), (8, 6), (8, 13), (6, 15), (4, 12)], 'p')
    p.line([(19, 18), (25, 6)], 'w', 2); p.rect([17, 15, 22, 19], 'p')
    return shade(p, {'m': 'metal', 'p': PINK, 'w': 'wood'})


def sprites():
    yield 'pr_duck', duck(), None
    yield 'pr_hat', hat(), None
    for f in (0, 1):
        yield f'pr_cloud_{f}', cloud(f), None
        yield f'pr_cushion_{f}', cushion(f), None
        yield f'pr_puff_{f}', puff(f), None
        yield f'pr_ghost_{f}', ghost(f), None
        yield f'pr_crow_{f}', crow(f), None
        for c in FROG: yield f'pr_frog_{c}_{f}', frog(c, f), None
    for f in range(3): yield f'pr_chicken_{f}', chicken(f), (30, 19)
    for k in range(8): yield f'pr_googly_{k}', googly(k), (6, 6)
    for c in NOTE:
        for k in (0, 1): yield f'pr_note_{k}_{c}', note(k, c), None
    for r in (2, 4, 6, 9): yield f'pr_soap_{r}', soap(r), None
    for r, c, n in ((2, '#fff2a8', 'gold'), (4, '#ffd23c', 'gold'), (6, '#ffdf6a', 'gold'), (2, '#ffc0ec', 'pink'), (4, '#ff86d8', 'pink'), (6, '#ff9ce0', 'pink'), (2, '#c8f4ff', 'blue'), (4, '#7ce0ff', 'blue'), (6, '#a4ecff', 'blue')):
        yield f'pr_spark_{r}_{n}', sparkle(r, c), (r, r)
    yield 'pr_chimney', chimney(), None
    yield 'pr_snow_wizard', snow_wizard(), None
    yield 'pr_frame', frame(), None
    yield 'pr_moustache', moustache(), None
    yield 'pr_bucket', bucket(), None
    yield 'pr_say_sorry', bubble('So sorry!'), None
    yield 'pr_say_psst', bubble('Psst!'), None
    yield 'pr_say_no', bubble('No!', False), None


if __name__ == '__main__':   # a contact sheet to look at: python3 tools/art/pranks.py out.png
    import sys
    S = Image.new('RGBA', (1400, 1300), (90, 140, 210, 255)); x = y = h = 4
    for n, im, a in sprites():
        im = im.crop(im.getbbox()); im = im.resize((im.width*3, im.height*3), 0)
        if x + im.width > S.width: x, y, h = 4, y + h + 8, 0
        S.alpha_composite(im, (x, y)); x += im.width + 8; h = max(h, im.height)
    S.crop((0, 0, 1400, y + h + 4)).save(sys.argv[1])
