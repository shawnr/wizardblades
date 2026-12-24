"""The four festivals (js/festival.js puts these on every tower): the thing on the grass that people dance
round, and the bits that hang from the garlands. Drawn with the Big Bad kit, like the people.
`python3 tools/art/festivals.py out.png` writes a contact sheet."""
import math
from PIL import Image, ImageDraw
from bosskit import RAMPS
from foes_band import Foe
from px import ramp

ANCHOR = (30 + 48, 130 + 72)      # the grass under the middle of each one
RAMPS.setdefault('pine', ramp('#0a2a26', '#124438', '#1e6a4a', '#348c58', '#6cbc7c'))
RAMPS.setdefault('petal', ramp('#a03868', '#d4648e', '#f49abc', '#ffc8dc', '#fff0f6'))
RAMPS.setdefault('pumpkin', ramp('#7a2408', '#b8480c', '#ec7a1c', '#ffa844', '#ffd894'))


def new(): return Foe(60, 132, 0)


def maypole():
    """A striped pole with a crown of blossom on top. The ribbons run from its top to the dancers (js)."""
    p = new()
    p.next(3); p.ell([20, 125, 40, 131], 'earth'); p.next(2); p.ell([22, 124, 38, 129], 'grass')
    p.next(4); p.limb([(30, 127, 1.9), (30, 62, 1.7)], 'white')
    for y in range(66, 124, 8): p.mark([(28, y + 3), (32, y)], -2); p.next(1); p.line([(28, y + 3), (32, y)], '#e2608c', 2)
    p.next(4); p.ell([20, 60, 40, 68], 'grass')
    for i in range(9):
        a = i/9*2*math.pi; x, y = 30 + 9*math.cos(a), 64 + 3.4*math.sin(a); c = ('petal', 'white', 'star')[i % 3]
        p.next(2); p.ell([x - 2.2, y - 2.2, x + 2.2, y + 2.2], c)
    p.next(3); p.ell([27, 55, 33, 61], 'star')
    return p.go()


def bonfire(f):
    p = new(); s = (0, 1.6, -1.4)[f]
    for a, b in (((16, 129), (38, 121)), ((44, 129), (22, 121)), ((19, 130), (41, 128))): p.next(3); p.limb([(*a, 2.3), (*b, 2.1)], 'wood')
    p.next(5); p.poly([(18, 124), (17 + s, 112), (21, 104 + s), (23, 111), (27 + s, 90 + s), (32, 105), (36 - s, 98), (38, 110), (42 + s, 106 - s), (43, 116), (41, 124)], 'ray')
    p.next(4); p.poly([(22, 124), (22 + s, 115), (26, 108), (29 - s, 99 - s), (32, 111), (36 + s, 106), (38, 116), (37, 124)], 'sun')
    p.next(3); p.poly([(26, 124), (27, 117), (30 + s*.5, 109), (33, 116), (34, 124)], 'star')
    for x in (13, 21, 30, 39, 47): p.next(2); p.ell([x - 3.4, 127, x + 3.4, 131.6], 'grey')
    return p.go()


def supper():
    """A trestle table with a cloth, a pumpkin, a pie, a loaf and corn standing up behind."""
    p = new()
    for x, h in ((12, 96), (16, 92), (48, 93), (52, 97)): p.next(2); p.limb([(x, 118, 1), (x + (x - 30)*.06, h, 1)], 'custard'); p.next(2); p.ell([x - 2.4 + (x - 30)*.06, h - 5, x + 2.4 + (x - 30)*.06, h + 5], 'star')
    for x in (10, 50): p.next(2); p.limb([(x, 118, 1.6), (x, 130, 1.6)], 'wood')
    p.next(4); p.poly([(5, 113), (55, 113), (56, 124), (50, 121), (44, 125), (37, 121), (30, 125), (23, 121), (16, 125), (10, 121), (4, 124)], 'white')
    for x in range(10, 54, 9): p.next(1); p.rect([x, 115, x + 2, 117], '#d8443a')
    p.next(5); p.ell([19, 97, 41, 114], 'pumpkin'); [p.mark([(30 + d, 99), (30 + d*1.3, 105), (30 + d, 112)], -1) for d in (-6, 0, 6)]; p.next(2); p.limb([(30, 98, 1.5), (32, 93, 1.2)], 'grass')
    p.next(3); p.ell([42, 106, 54, 114], 'crust'); p.mark([(45, 108), (46, 110)], -1); p.mark([(49, 107), (50, 110)], -1)
    p.next(3); p.poly([(7, 110), (19, 110), (17, 114), (9, 114)], 'steel'); p.next(2); p.ell([7, 106, 19, 111.6], 'crust')
    p.next(2); p.ell([20, 109, 25, 114], 'cap'); p.next(2); p.ell([36, 109.6, 41, 114.4], 'grass')
    return p.go()


def tree():
    """A fir in a tub with a star on it. Its lights twinkle in js."""
    p = new()
    p.next(3); p.limb([(30, 128, 2.6), (30, 118, 2.4)], 'wood'); p.next(4); p.poly([(21, 121), (39, 121), (37, 131), (23, 131)], 'cap'); p.next(1); p.rect([21, 123, 38, 124], '#ffd36e')
    for y, w, h in ((120, 20, 20), (107, 16, 18), (95, 12, 16), (84, 8, 14)):
        p.next(5); p.poly([(30, y - h), (30 + w*.55, y - h*.35), (30 + w, y), (30 + w*.5, y - 1.6), (30 + w*.2, y + 1), (30 - w*.25, y - 1.2), (30 - w*.6, y + .6), (30 - w, y - .6), (30 - w*.55, y - h*.35)], 'pine')
        p.next(1); p.line([(30 - w + 2, y - 2), (30 - w*.55, y - h*.35)], '#eaf4ff'); p.line([(30 - 1, y - h + 4), (30 - 5, y - h + 10)], '#eaf4ff')
    p.next(2); p.star(30, 68, 5.4, 'star')
    return p.go()


BLOOMS = {'pink': ('#ff9ec4', '#fff0a0'), 'white': ('#ffffff', '#ffc84a'), 'lilac': ('#c8a0ff', '#fff0a0')}
OUT = (18, 10, 26, 255)


def bit(rows, pal):
    """A tiny picture from rows of letters, with a dark outline."""
    im = Image.new('RGBA', (len(rows[0]) + 2, len(rows) + 2)); px = im.load(); ins = [(x + 1, y + 1, c) for y, r in enumerate(rows) for x, c in enumerate(r) if c != '.']
    for x, y, _ in ins:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): px[x + dx, y + dy] = OUT
    for x, y, c in ins: px[x, y] = tuple(int(pal[c][i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    return im


def bits():
    """The garlands' ornaments; each hangs from its top middle."""
    for k, (a, b) in BLOOMS.items(): yield f'bloom_{k}', bit(['.aa.', 'abba', 'abba', '.aa.'], {'a': a, 'b': b})
    yield 'sun', bit(['..a..a..', 'a.bbbb.a', '.bccccb.', 'abcccdba', 'abcccdba', '.bcddcb.', 'a.bbbb.a', '..a..a..'], {'a': '#ff9a2c', 'b': '#ffc83c', 'c': '#ffec86', 'd': '#ffd85a'})
    yield 'daisy', bit(['.a.a.', 'aabaa', '.bbb.', 'aabaa', '.a.a.'], {'a': '#ffffff', 'b': '#ffb02c'})
    yield 'corn', bit(['g.a.g', 'gabag', 'gbabg', 'gabag', '.bab.', '.aba.', '..b..'], {'a': '#ffdc5a', 'b': '#f0aa28', 'g': '#a8b04a'})
    yield 'leaf_red', bit(['..a..', 'aabaa', '.aba.', 'aabaa', '..b..'], {'a': '#e04a2c', 'b': '#a02a1c'})
    yield 'leaf_gold', bit(['..a..', 'aabaa', '.aba.', 'aabaa', '..b..'], {'a': '#f4b030', 'b': '#c07818'})
    yield 'holly', bit(['g..g..g', 'ggg.ggg', '.ggrgg.', 'ggrrrgg', 'g..r..g'], {'g': '#2f8a4c', 'r': '#f04038'})
    for k, a, b in (('red', '#e83c3c', '#ffb0a0'), ('gold', '#f4b830', '#fff4b0'), ('blue', '#4a8cf0', '#d0e8ff')): yield f'bauble_{k}', bit(['.yy.', 'aaaa', 'abaa', 'aaaa', '.aa.'], {'y': '#d8a030', 'a': a, 'b': b})


def sprites():
    yield 'fest_maypole', maypole(), ANCHOR
    for f in range(3): yield f'fest_bonfire_{f}', bonfire(f), ANCHOR
    yield 'fest_supper', supper(), ANCHOR
    yield 'fest_tree', tree(), ANCHOR
    for name, im in bits(): yield f'fest_{name}', im, (im.width//2, 0)


if __name__ == '__main__':
    import sys
    S = Image.new('RGBA', (1500, 620), (110, 160, 110, 255)); x = y = h = 6
    for n, im, a in sprites():
        im = im.crop(im.getbbox()); im = im.resize((im.width*4, im.height*4), 0)
        if x + im.width > S.width: x, y, h = 6, y + h + 8, 0
        S.alpha_composite(im, (x, y)); x += im.width + 10; h = max(h, im.height)
    S.save(sys.argv[1])
