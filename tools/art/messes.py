"""What attackers leave on the floor: a small heap for each kind of mess (wb.foes.mark), two versions of
each, 16 to 26 art pixels wide. js/play/pixelfloor.js scatters them and fades them as they are tidied.

python3 tools/art/messes.py out.png writes a contact sheet to look at.
"""
import random, sys
from PIL import Image
from decor import canvas, outline
from hs import hsramp

R = lambda c: [tuple(v) + (255,) for v in hsramp(c, 5, .7, .45)]
WATER, PAPER, WOOD, WHITE = R('#4a8edc'), R('#e8dcb8'), R('#8a5a30'), R('#dfe4f4')


def disc(d, x, y, rx, ry, r, k=2):
    d.ellipse([x - rx, y - ry, x + rx, y + ry], fill=r[k - 1]); d.ellipse([x - rx, y - ry, x + rx - 1, y + ry - 1], fill=r[k])


def puddle(d, v, r=WATER):
    disc(d, 12, 12, 11, 3, r); disc(d, 7 + v*8, 10, 5, 2, r)
    d.line([(5, 11), (10, 11)], fill=r[4]); d.line([(14, 13), (17, 13)], fill=r[3]); d.point([(21 - v*18, 8), (20 - v*16, 7)], fill=r[3])


def cup(d, x, y, tip=0, col='#e8e4f4'):
    r = R(col)
    if tip: d.rectangle([x, y - 4, x + 5, y], fill=r[3]); d.rectangle([x, y - 4, x, y], fill=r[1]); d.line([(x + 1, y), (x + 5, y)], fill=r[1]); d.point([(x + 3, y - 6), (x + 2, y - 5), (x + 4, y - 5)], fill=r[2])
    else: d.rectangle([x, y - 4, x + 5, y], fill=r[3]); d.line([(x + 5, y - 4), (x + 5, y)], fill=r[1]); d.line([(x + 1, y), (x + 4, y)], fill=r[1]); d.line([(x + 1, y - 4), (x + 4, y - 4)], fill=R('#a86420')[2]); d.point([(x + 6, y - 3), (x + 7, y - 2), (x + 6, y - 1)], fill=r[2])


def teacups(d, v):
    t = R('#b06a24'); disc(d, 13, 13, 9, 2, t); d.line([(8, 12), (13, 12)], fill=t[4])
    cup(d, 2 + v*12, 11, 1, '#e8e4f4'); cup(d, 13 - v*10, 9, 0, '#f0a8b8'); d.line([(17, 13), (23, 13)], fill=WHITE[4]); d.line([(18, 14), (22, 14)], fill=WHITE[1])


def coffee(d, v): puddle(d, v, R('#6a3c1a')); cup(d, 3 + v*11, 10, 1, '#58a088')


def scrolls(d, v):
    for i, (x, y, w) in enumerate(((1, 13, 14), (9, 10, 13), (4, 7, 11))[:3 - v]):
        d.rectangle([x, y - 3, x + w, y], fill=PAPER[3]); d.line([(x, y), (x + w, y)], fill=PAPER[1]); d.line([(x, y - 3), (x + w, y - 3)], fill=PAPER[4]); d.rectangle([x, y - 3, x + 1, y], fill=PAPER[2]); d.point([(x, y - 2)], fill=PAPER[0]); d.line([(x + w//2, y - 3), (x + w//2, y)], fill=R('#c8343a')[2])
    if v: d.polygon([(14, 9), (24, 8), (25, 13), (15, 14)], fill=PAPER[4]); [d.line([(16, y), (22, y)], fill=PAPER[1]) for y in (10, 12)]


def notes(d, v):
    for i, (x, y) in enumerate(((1, 9), (9, 11), (16, 8), (7, 5))):
        d.polygon([(x, y - 4), (x + 7, y - 5), (x + 8, y + 1), (x + 1, y + 2)], fill=PAPER[4 - i % 2]); d.line([(x + 1, y + 2), (x + 8, y + 1)], fill=PAPER[1])
        for j in (0, 1): d.line([(x + 2, y - 2 + j*2), (x + 6, y - 3 + j*2)], fill=PAPER[2])
        d.point([(x + 3 + v, y - 1), (x + 3 + v, y - 2), (x + 5, y - 1)], fill=(30, 20, 60, 255))


def stamp(d, v):
    red = R('#d8343a')
    for x, y in ((1, 9), (13, 11), (8, 5)):
        d.polygon([(x, y - 4), (x + 9, y - 4), (x + 10, y + 2), (x + 1, y + 2)], fill=PAPER[4]); d.line([(x + 1, y + 2), (x + 10, y + 2)], fill=PAPER[1]); d.rectangle([x + 2, y - 2, x + 7, y], outline=red[2])
    x = 16 - v*14; d.rectangle([x, 1, x + 3, 5], fill=WOOD[3]); d.rectangle([x - 1, 6, x + 4, 7], fill=red[2])


def cones(d, v):
    o = R('#f07820')
    for x, y in ((6, 13), (17, 12)) if v else ((5, 12), (13, 14), (20, 12)):
        for i in range(10): h = i*.38; d.line([(x - h, y - 10 + i), (x + h, y - 10 + i)], fill=WHITE[4] if i in (4, 5) else o[2]); d.point([(x - h, y - 10 + i)], fill=o[4]); d.point([(x + h, y - 10 + i)], fill=o[1])
        d.line([(x - 5, y), (x + 5, y)], fill=o[1])


def feathers(d, v):
    for i, (x, y, f) in enumerate(((2, 13, 1), (10, 14, 1), (17, 12, -1), (7, 9, -1), (14, 7, 1), (20, 7, -1))[:6 - v]):
        r = R(('#f0ece0', '#c8ccdc', '#e8c890')[(i + v) % 3])
        for k in range(8): X = x + (k if f > 0 else 7 - k); Y = y - round(k*k/16); d.line([(X, Y - (1 if 1 < k < 7 else 0)), (X, Y)], fill=r[3 if k % 3 else 4]); d.point([(X, Y)], fill=r[1])


def glitter(d, v):
    rnd = random.Random(v + 3); disc(d, 12, 12, 10, 2, R('#b98ae0'), 2)
    for _ in range(34): x, y = rnd.gauss(12, 5), 13 - abs(rnd.gauss(0, 4)); d.point([(x, y)], fill=rnd.choice([(255, 240, 250, 255), (255, 170, 230, 255), (150, 230, 255, 255), (255, 220, 110, 255)]))
    for x, y in ((6 + v*9, 4), (18 - v*8, 7)): d.line([(x - 2, y), (x + 2, y)], fill=(255, 255, 255, 255)); d.line([(x, y - 2), (x, y + 2)], fill=(255, 255, 255, 255))


def heap(d, v, r, seed, bits=()):
    rnd = random.Random(seed + v)
    for i in range(7): y = 14 - i; w = 11 - i*1.5; d.line([(12 - w + v*i*.5, y), (12 + w*.9, y)], fill=r[1 + min(2, i//2)])
    for _ in range(26): x, y = rnd.gauss(11, 5), 14 - abs(rnd.gauss(0, 3)); d.point([(x, y)], fill=rnd.choice(r[1:]))
    for x, y in ((1, 14), (24, 13), (21, 14)): d.point([(x, y)], fill=r[3])


def sand(d, v): heap(d, v, R('#d0a860'), 5); d.rectangle([15 - v*8, 3, 18 - v*8, 7], fill=R('#d8443a')[3]); d.line([(16 - v*8, 0), (16 - v*8, 3)], fill=WOOD[3])
def soot(d, v): heap(d, v, R('#4a4458'), 9); d.point([(9, 10), (10, 10), (13, 10), (14, 10)], fill=(255, 255, 255, 255)); d.point([(10, 10), (14, 10)], fill=(20, 10, 30, 255))


def crumbs(d, v):
    r = R('#d89848')
    for i, (x, y) in enumerate(((3, 12), (18, 11), (11, 13), (8, 8), (22, 13), (14, 9), (1, 14), (15, 14))[:8 - v]): d.rectangle([x, y, x + 1 + i % 2, y + 1], fill=r[2 + i % 3])
    x = 6 + v*8; c = R('#c87c34'); d.ellipse([x, 6, x + 9, 13], fill=c[2]); d.ellipse([x + 1, 6, x + 7, 11], fill=c[3]); d.ellipse([x + 6, 5, x + 11, 9], fill=(0, 0, 0, 0)); d.point([(x + 2, 9), (x + 5, 11), (x + 4, 8)], fill=(70, 34, 20, 255))


def weeds(d, v):
    g = R('#4a9a3a')
    for i, (x, h, l) in enumerate(((3, 6, -2), (7, 11, -1), (11, 8, 2), (15, 13, 1), (19, 9, 2), (22, 5, 3))):
        for k in range(h): d.point([(x + round(l*k/h*1.6), 14 - k), (x + 1 + round(l*k/h*1.6), 14 - k)], fill=g[1 + min(3, k*4//h)])
        if h > 7: X = x + round(l*1.6); d.line([(X - 3, 16 - h), (X - 1, 15 - h)], fill=g[3]); d.line([(X + 2, 17 - h), (X + 4, 15 - h)], fill=g[2])
    x = 8 + v*9; d.ellipse([x - 2, 0, x + 2, 4], fill=(255, 214, 90, 255)); d.point([(x, 2)], fill=(180, 90, 30, 255))


def goose(d, v):
    m = R('#caa676')
    for i, (x, y) in enumerate(((2, 12), (10, 9), (17, 13), (22, 7))[:4 - v]):
        for a, b in ((-2, -3), (0, -4), (3, -3)): d.line([(x + 1, y), (x + 1 + a, y + b)], fill=m[2])
        d.line([(x - 1, y - 2), (x + 3, y - 2)], fill=m[1])
    if v: w = WHITE; d.ellipse([15, 6, 24, 13], fill=w[3]); d.arc([15, 6, 24, 13], 20, 160, fill=w[1])   # and an egg


def graffiti(d, v):
    c = [(255, 120, 200, 255), (120, 230, 255, 255)][v]
    d.arc([3, 0, 21, 14], 0, 360, fill=c); d.rectangle([8, 4, 9, 6], fill=c); d.rectangle([15, 4, 16, 6], fill=c); d.arc([7, 5, 17, 12], 20, 160, fill=c)
    d.line([(6, 8), (3, 7)], fill=c); d.line([(18, 8), (22, 6)], fill=c)
    d.line([(9, 9), (12, 8), (15, 9)], fill=(255, 220, 90, 255), width=1)


KINDS = {k: globals()[k] for k in 'coffee cones crumbs feathers glitter goose graffiti notes puddle sand scrolls soot stamp teacups weeds'.split()}
FLAT = ('goose', 'graffiti', 'glitter')   # marks on the floor, not things on it: no dark outline


def sprites():
    for k, fn in KINDS.items():
        for v in (0, 1):
            im, d = canvas(27, 17); fn(d, v); yield f'mess_{k}_{v}', im if k in FLAT else outline(im)


if __name__ == '__main__':
    s = Image.new('RGBA', (15*112//2 + 60, 4*76), (112, 76, 62, 255))
    for i, (n, im) in enumerate(sprites()): s.alpha_composite(im.resize((im.width*4, im.height*4), 0), (i % 8*112, i//8*76))
    s.save(sys.argv[1])
