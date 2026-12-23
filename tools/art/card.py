"""The card gate's pieces (js/pieces.js), and the wooden card they are placed on.

Every piece is drawn in a 50x50 box and shares the box's middle as its anchor, so frames of one
piece never jump about and any piece lands centred where it is dropped. Real ones and decoys get
the same size, light and care on purpose: nothing about the art may say which is which.
"""
import math
import numpy as np
from PIL import Image
from px import M, B4, ramp
from sculpt import Sculpt
import figures as F

BOX, ANCHOR = 52, (26, 26)   # the 50x50 box plus room for an outline
M['card_cat'] = ramp('#14101e', '#2a2244', '#443a6e', '#6a5c9c', '#9a8cc8')
M['card_froth'] = ramp('#4a4270', '#7a70a8', '#aaa0d0', '#d2caec', '#f6f2ff')
M['card_moonlit'] = ramp('#7a6a4a', '#b8a878', '#e0d4a4', '#f6eecc', '#fffdf0')
M['card_potion'] = ramp('#3a0e3a', '#6e1e6a', '#a8389c', '#dc68cc', '#ffb0f0')
M['card_glass'] = ramp('#3a4870', '#5a70a0', '#8aa4cc', '#bcd4ec', '#f0faff')
M['card_sand'] = ramp('#8a4e1c', '#c07a2c', '#e8a848', '#ffcf7a', '#fff0b8')
M['card_flame'] = ramp('#c8401c', '#ee7a24', '#ffb03a', '#ffe07a', '#fffbe0')
M['card_spot'] = ramp('#3a8a3a', '#66c050', '#a0ec78', '#d4ffac', '#fbffee')


def box(p, mats, **k):
    """Render a Sculpt and cut it to the shared box."""
    return p.render(mats, **k).crop((p.dx - 1, p.dy - 1, p.dx - 1 + BOX, p.dy - 1 + BOX))


def centred(im):
    """Stand a sprite from another sheet in the middle of the shared box."""
    im = im.crop(im.getbbox()); out = Image.new('RGBA', (BOX, BOX))
    out.alpha_composite(im, ((BOX - im.width)//2, (BOX - im.height)//2)); return out


# ---------------------------------------------------------------- characters
def wizard(f):
    """The wizard is taller than the box, so the piece shows them from the hat down to the belt, closed off with ink."""
    im = F.wizard_whole('seeing', 'cone', 'long', 'bell', 'orb', frame=f, face='lit'); im = im.crop(im.getbbox()).crop((0, 0, im.getbbox()[2] - im.getbbox()[0], BOX - 1))
    px = im.load(); y = im.height - 1
    for x in range(im.width):
        if px[x, y][3]: px[x, y] = (18, 10, 26, 255)
    return centred(im)


def cat(f):
    p = Sculpt(50, 50)
    p.part('tail', 2)
    p.limb([(33, 41, 2.6), (41, 40, 2.4), (44, 33, 2.2), (42 - f, 26, 1.8), (44 - f*3, 22, 1.4)], 'C')
    p.part('body', 7); p.ell([13, 21, 36, 45], 'C'); p.ell([10, 32, 38, 46], 'C')
    p.part('paws', 2); p.ell([15, 40, 23, 46], 'C'); p.ell([24, 40, 32, 46], 'C')
    p.part('head', 6)
    p.poly([(13, 14), (14, 3), (22, 10)], 'C'); p.poly([(34, 14), (33, 3), (25, 10)], 'C')
    p.ell([12, 8, 35, 26], 'C')
    p.mark([(15, 7), (18, 11)], -1); p.mark([(32, 7), (29, 11)], -1)
    p.ell([16, 14, 21, 19], 'G'); p.ell([26, 14, 31, 19], 'G')
    p.rect([18, 14, 19, 19], 'K'); p.rect([28, 14, 29, 19], 'K')
    p.pt([(23, 20), (24, 20)], 'N'); p.mark([(21, 23), (23, 22), (26, 23)], -2)
    p.mark([(9, 20), (15, 21)], 2); p.mark([(32, 21), (38, 20)], 2)
    return box(p, {'C': 'card_cat', 'G': 'card_spot', 'N': 'plum'})


def frog(f):
    p = Sculpt(50, 50); b = f
    p.part('back', 3); p.ell([3, 27, 18, 43], 'F'); p.ell([32, 27, 47, 43], 'F')
    p.part('body', 7); p.ell([9, 18 + b, 41, 43], 'F'); p.ell([15, 30 + b, 35, 43], 'L')
    p.part('feet', 1); p.poly([(4, 44), (8, 40), (18, 41), (18, 44)], 'F'); p.poly([(46, 44), (42, 40), (32, 41), (32, 44)], 'F')
    p.part('eyes', 3); p.ell([10, 12 + b, 20, 23 + b], 'F'); p.ell([30, 12 + b, 40, 23 + b], 'F')
    p.part('pupils', 2); p.ell([12, 14 + b, 18, 20 + b], 'W'); p.ell([32, 14 + b, 38, 20 + b], 'W')
    p.rect([14, 16 + b, 17, 18 + b], 'K'); p.rect([34, 16 + b, 37, 18 + b], 'K')
    p.part('body', 7); p.mark([(14, 27 + b), (18, 30 + b), (32, 30 + b), (36, 27 + b)], -3)
    p.pt([(23, 24 + b), (27, 24 + b)], 'K')
    p.part('crown', 2); p.poly([(18, 18 + b), (17, 7 + b), (21, 12 + b), (25, 5 + b), (29, 12 + b), (33, 7 + b), (32, 18 + b)], 'Y')
    p.pt([(25, 14 + b), (25, 15 + b)], 'R'); p.pt([(20, 15 + b), (30, 15 + b)], 'B')
    return box(p, {'F': 'green', 'L': 'goblin', 'W': 'card_moonlit', 'Y': 'gold', 'R': 'red', 'B': 'blue'})


def knight(f):
    p = Sculpt(50, 50); w = f
    p.part('plume', 3)
    p.limb([(25, 8, 1.6), (31, 3, 3), (39, 3 + w, 3.4), (44, 9 + w, 2.4), (44, 16 + w*2, 1)], 'R')
    p.part('shoulders', 5); p.ell([5, 32, 22, 47], 'm'); p.ell([28, 32, 45, 47], 'm')
    p.part('chest', 6); p.poly([(12, 34), (38, 34), (40, 47), (10, 47)], 'M'); p.rect([12, 45, 38, 47], 'Y')
    p.part('helm', 7)
    p.ell([13, 6, 37, 26], 'M'); p.poly([(13, 16), (37, 16), (36, 32), (25, 38), (14, 32)], 'M')
    p.part('visor', 2); p.poly([(12, 18), (38, 18), (37, 25), (25, 28), (13, 25)], 'M')
    p.rect([15, 20, 23, 22], 'K'); p.rect([27, 20, 35, 22], 'K')
    p.part('helm', 7)
    for x in (18, 21, 29, 32): p.mark([(x, 30), (x, 32)], -3)
    p.part('ridge', 1); p.rect([24, 5, 26, 34], 'Y')
    return box(p, {'M': 'metal', 'm': 'stone', 'R': 'red', 'Y': 'gold'})


def goose(f):
    """The goose, facing left like everywhere else in the Reaches."""
    p = Sculpt(50, 50)
    p.part('legs', 1); p.limb([(26, 38, 1), (26, 45, 1)], 'O'); p.limb([(33, 38, 1), (33, 45, 1)], 'O')
    p.poly([(20, 46), (27, 43), (27, 46)], 'O'); p.poly([(27, 46), (34, 43), (34, 46)], 'O')
    p.part('tail', 2); p.poly([(39, 26), (49, 20), (45, 33)], 'W')
    p.part('body', 7); p.ell([12, 21, 45, 41], 'W')
    p.part('neck', 4); p.limb([(19, 28, 5), (12, 21, 3.6), (13 - f, 12, 3), (14 - f*2, 8, 4)], 'W')
    p.part('beak', 1); p.poly([(11 - f*2, 6), (11 - f*2, 11), (2 - f*2, 10)], 'O')
    p.part('eye', 1); p.rect([13 - f*2, 6, 14 - f*2, 7], 'K')
    p.part('wing', 4); p.poly([(20, 26), (32, 23), (46, 29), (38, 36), (26, 36)], 'w')
    p.mark([(27, 31), (43, 30)], -1); p.mark([(28, 34), (39, 34)], -1)
    return box(p, {'W': 'white', 'w': 'white', 'O': 'orange'})


def ghost(f):
    p = Sculpt(50, 50); s = f
    p.part('body', 7)
    p.ell([11, 5, 39, 33], 'G'); p.rect([11, 19, 39, 40], 'G')
    for i in range(4): p.ell([11 + i*7 - .5, 36 + ((i + s) % 2)*2, 18 + i*7, 45 + ((i + s) % 2)*2], 'G')
    p.part('arms', 2); p.limb([(11, 26, 2.5), (6, 28 - s, 2)], 'G'); p.limb([(39, 26, 2.5), (43, 23 + s, 2)], 'G')
    p.part('face', 1)
    p.rect([18, 16, 20, 19], 'K'); p.mark([(20, 26), (23, 28), (27, 28), (29, 26)], -3)
    p.part('monocle', 1); p.ell([26, 12, 36, 22], 'Y'); p.ell([28, 14, 34, 20], 'g'); p.rect([30, 16, 32, 19], 'K')
    p.line([(35, 21), (38, 28), (36, 34)], 'Y')
    p.part('body', 7); p.mark([(20, 25), (22, 27), (26, 27), (28, 25)], -3)
    return box(p, {'G': 'card_froth', 'Y': 'gold', 'g': 'card_glass'})


# ---------------------------------------------------------------- weapons
def sword_at(p, x, y, a, length, name, w=2.6):
    """A straight sword: hilt at (x, y), blade `length` long, leaning by a radians."""
    s, c = math.sin(a), math.cos(a)
    at = lambda u, v: (x + u*c + v*s, y + u*s - v*c)      # u across the blade, v along it
    p.part(name + 'blade', 2); p.poly([at(-w, 0), at(-w, length - 5), at(0, length), at(w, length - 5), at(w, 0)], 'M')
    p.mark([at(0, 1), at(0, length - 6)], -1); p.mark([at(-1.4, 2), at(-1.4, length - 6)], 2)
    p.part(name + 'grip', 1); p.limb([(*at(0, 0), 1.3), (*at(0, -8), 1.3)], 'L')
    p.part(name + 'guard', 1); p.limb([(*at(-6.5, 0), 1.3), (*at(6.5, 0), 1.3)], 'Y')
    p.part(name + 'pommel', 2); q = at(0, -9.5); p.ell([q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2], 'Y')


STEEL = {'M': 'metal', 'L': 'leath', 'Y': 'gold'}
def blades(f):
    p = Sculpt(50, 50)
    sword_at(p, 18.5, 35, -.5, 31, 'l', 2.2); sword_at(p, 31.5, 35, .5, 31, 'r', 2.2); sword_at(p, 25, 37, 0, 35, 'm', 2.4)
    return box(p, STEEL)


def sword(f):
    p = Sculpt(50, 50); sword_at(p, 18, 36, .5, 38, 's', 3.2); return box(p, STEEL)


def wand(f):
    p = Sculpt(50, 50)
    p.part('stick', 2); p.limb([(9, 43, 2.6), (20, 30, 2), (33, 14, 1.4)], 'W')
    p.mark([(13, 36), (16, 39)], -2); p.mark([(16, 32), (19, 35)], -2)
    p.part('cap', 2); p.limb([(9, 43, 2.8), (12, 39.5, 2.6)], 'Y'); p.limb([(30, 17.5, 1.8), (32, 15, 1.8)], 'Y')
    p.part('star', 2); r = 8 if f else 7
    pts = []
    for i in range(10):
        a = -math.pi/2 + i*math.pi/5; k = r if i % 2 == 0 else r*.45; pts.append((36 + math.cos(a)*k, 10 + math.sin(a)*k))
    p.poly(pts, 'S')
    return box(p, {'W': 'brown', 'Y': 'gold', 'S': 'card_sand'})


def ladle(f):
    p = Sculpt(50, 50)
    p.part('handle', 2); p.limb([(45, 9, 1.5), (43, 4, 1.7), (38, 5, 1.9), (24, 34, 2.2)], 'M')
    p.part('bowl', 6); p.ell([4, 25, 30, 46], 'M'); p.poly([(4, 33), (30, 33), (30, 26), (4, 26)], 'M')
    p.part('mouth', 1); p.ell([3, 25, 31, 34], 'M'); p.part('soup', 1); p.ell([6, 27, 28, 32], 'S')
    p.pt([(12 + f, 29), (18, 30), (23 - f, 29)], 'G')
    return box(p, {'M': 'metal', 'S': 'orange', 'G': 'green'})


def axe(f):
    p = Sculpt(50, 50)
    p.part('haft', 2); p.limb([(12, 45, 2.2), (28, 6, 2)], 'W')
    p.part('wrap', 1); p.limb([(13, 42, 2.4), (15.5, 36, 2.4)], 'L')
    for y in (37, 40, 43): p.mark([(11, y), (18, y + 1)], -2)
    p.part('head', 4)
    p.poly([(22, 9), (31, 11), (40, 4), (45, 13), (44, 23), (37, 31), (30, 23), (19, 19)], 'M')
    p.mark([(41, 6), (44, 14), (43, 22), (38, 29)], 3); p.mark([(39, 8), (41, 14), (40, 21), (36, 27)], -1)
    p.part('band', 1); p.poly([(21, 9), (28, 11), (24, 21), (17, 19)], 'Y'); p.pt([(22, 15), (23, 15)], 'R')
    return box(p, {'M': 'metal', 'W': 'wood', 'L': 'leath', 'Y': 'gold', 'R': 'red'})


def bow(f):
    p = Sculpt(50, 50)
    p.part('string', 1); p.line([(15, 4), (15, 46)], 'C')
    p.part('arrow', 1); p.limb([(6, 25, .8), (41, 25, .8)], 'W')
    p.poly([(41, 21), (48, 25), (41, 29)], 'M'); p.poly([(4, 21), (11, 21), (13, 25), (11, 29), (4, 29), (7, 25)], 'R')
    p.part('bow', 2); p.limb([(13, 3, 1.4), (18, 4, 1.8), (27, 11, 2.3), (31, 20, 2.6), (31, 30, 2.6), (27, 39, 2.3), (18, 46, 1.8), (13, 47, 1.4)], 'W')
    p.part('grip', 2); p.limb([(31.5, 21, 3), (31.5, 29, 3)], 'L')
    return box(p, {'W': 'wood', 'C': 'cream', 'M': 'metal', 'R': 'red', 'L': 'leath'})


# ---------------------------------------------------------------- items
def hourglass(f):
    """Four frames: the sand runs down."""
    p = Sculpt(50, 50); k = f/3
    p.part('glass', 5)
    p.poly([(14, 8), (36, 8), (35, 16), (27, 24), (27, 26), (35, 34), (36, 42), (14, 42), (15, 34), (23, 26), (23, 24), (15, 16)], 'g')
    p.part('sand', 3); t = 12 + 5*k; half = 9 - 5*k
    p.poly([(25 - half, t), (25 + half, t), (26, 23), (24, 23)], 'S')
    p.poly([(16, 41), (34, 41), (25 + 5, 37 - 3*k), (25, 34 - 5*k), (20, 37 - 3*k)], 'S')
    p.rect([25, 24, 25, 36], 'S')
    p.part('shine', 1); p.line([(17, 11), (17, 15)], 'X'); p.line([(17, 36), (17, 39)], 'X')
    p.part('posts', 2)
    for x in (11, 39): p.limb([(x, 8, 1.6), (x, 42, 1.6)], 'W')
    p.part('caps', 2); p.rect([8, 3, 42, 8], 'W'); p.rect([8, 42, 42, 47], 'W')
    p.rect([8, 7, 42, 8], 'Y'); p.rect([8, 42, 42, 43], 'Y')
    return box(p, {'g': 'card_glass', 'S': 'card_sand', 'W': 'wood', 'Y': 'gold'})


def potion(f):
    p = Sculpt(50, 50)
    p.part('glass', 8); p.ell([9, 17, 41, 47], 'g'); p.rect([20, 9, 30, 22], 'g')
    p.part('brew', 7); p.poly([(12, 30), (38, 30), (38, 36), (33, 43), (25, 45), (17, 43), (12, 36)], 'P'); p.ell([12, 27, 38, 34], 'P')
    for x, y in (((18, 37), (30, 34), (25, 40)) if f == 0 else ((18, 34), (30, 31), (26, 37))): p.mark([(x, y), (x + 1, y)], 3); p.mark([(x, y + 1), (x + 1, y + 1)], 2)
    p.part('shine', 1); p.line([(14, 27), (17, 23)], 'X', 2)
    p.part('lip', 2); p.rect([18, 9, 32, 12], 'g'); p.part('cork', 3); p.rect([20, 3, 30, 9], 'W')
    p.part('tag', 1); p.line([(20, 16), (30, 16)], 'Y')
    return box(p, {'g': 'card_glass', 'P': 'card_potion', 'W': 'wood', 'Y': 'gold'})


def candle(f):
    p = Sculpt(50, 50)
    p.part('dish', 3); p.ell([8, 38, 42, 47], 'Y'); p.part('ring', 1); p.limb([(41, 41, 1.2), (47, 39, 1.2), (47, 44, 1.2), (42, 45, 1.2)], 'Y')
    p.part('wax', 5); p.rect([18, 20, 32, 42], 'C'); p.ell([18, 38, 32, 44], 'C')
    p.part('drips', 2); p.ell([17, 18, 33, 23], 'C'); p.limb([(19, 21, 1.6), (19, 29, 1.8)], 'C'); p.limb([(30, 21, 1.6), (30, 26, 1.8)], 'C')
    p.part('wick', 1); p.line([(25, 16), (25, 19)], 'K')
    p.part('flame', 4); s = 1 if f else -1
    p.poly([(25 + s, 2), (29, 9), (29, 14), (25, 17), (21, 14), (21, 9)], 'F'); p.ell([21, 8, 29, 17], 'F')
    return box(p, {'Y': 'gold', 'C': 'cream', 'F': 'card_flame'})


def key(f):
    p = Sculpt(50, 50)
    p.part('bow', 2)
    for a in range(0, 360, 6):
        x, y = 15 + 8*math.cos(math.radians(a)), 14 + 8*math.sin(math.radians(a)); p.ell([x - 2.4, y - 2.4, x + 2.4, y + 2.4], 'Y')
    p.part('shaft', 2); p.limb([(21, 20, 2.2), (42, 42, 2.2)], 'Y')
    p.part('teeth', 1); p.limb([(34, 34, 1.7), (28, 40, 1.7)], 'Y'); p.limb([(40, 40, 1.7), (33, 47, 1.7)], 'Y')
    p.part('collar', 1); p.limb([(20, 25, 1.7), (26, 19, 1.7)], 'Y')
    p.part('gem', 2); p.ell([12, 11, 18, 17], 'B')
    return box(p, {'Y': 'gold', 'B': 'teal'})


def teacup(f):
    p = Sculpt(50, 50)
    p.part('saucer', 3); p.ell([3, 37, 45, 47], 'C'); p.mark([(8, 43), (16, 45), (32, 45), (40, 43)], -1)
    p.part('handle', 2); p.limb([(36, 25, 1.6), (44, 24, 1.6), (45, 30, 1.6), (41, 34, 1.6), (34, 36, 1.6)], 'C')
    p.part('cup', 7); p.poly([(8, 22), (38, 22), (36, 33), (30, 41), (16, 41), (10, 33)], 'C')
    p.poly([(9, 28), (37, 28), (36, 31), (10, 31)], 'B')
    p.part('rim', 1); p.ell([7, 18, 39, 26], 'C'); p.part('tea', 1); p.ell([10, 20, 36, 25], 'T')
    p.part('steam', 1)
    for x, d in ((18, 1), (27, -1)):
        s = d if f == 0 else -d
        p.line([(x, 15), (x + s*2, 12), (x, 9), (x + s*2, 5)], 'S')
    return box(p, {'C': 'white', 'B': 'blue', 'T': 'orange', 'S': 'card_froth'})


def book(f):
    p = Sculpt(50, 50)
    p.part('cover', 3); p.poly([(2, 14), (25, 18), (48, 14), (48, 42), (25, 46), (2, 42)], 'U')
    p.part('left', 6); p.poly([(5, 11), (15, 9), (25, 14), (25, 42), (15, 38), (5, 39)], 'P')
    p.part('right', 6); p.poly([(45, 11), (35, 9), (26, 14), (26, 42), (35, 38), (45, 39)], 'P')
    for i in range(5):
        y = 17 + i*4; p.part('left'); p.mark([(9, y - 1), (15, y - 2), (21, y + 1)], -2)
        if i > 2: p.part('right'); p.mark([(30, y + 1), (36, y - 2), (41, y - 1)], -2)
    p.part('picture', 1); p.ell([32, 14, 40, 22], 'Y'); p.pt([(36, 18), (35, 18), (36, 17)], 'R')
    p.part('ribbon', 1); p.limb([(25, 14, 1), (26, 40, 1), (28, 48, 1)], 'R')
    return box(p, {'U': 'purple', 'P': 'paper', 'Y': 'gold', 'R': 'red'})


# ---------------------------------------------------------------- effects: no outline, they are light and air
def glow(f):
    p = Sculpt(50, 50); r = 9 if f else 8
    p.part('spot', 9); p.ell([25 - r, 25 - r, 25 + r, 25 + r], 'S')
    for a in range(8):
        q = r + 5 + (a % 2)*2; x, y = 25 + math.cos(a*math.pi/4)*q, 25 + math.sin(a*math.pi/4)*q
        p.rect([round(x), round(y), round(x) + 1, round(y) + 1], 'S')
    return box(p, {'S': 'card_spot'}, outline=False, ambient=.5)


def sparkle(f):
    p = Sculpt(50, 50)
    for i, (x, y, s) in enumerate(((19, 19, 13), (36, 31, 10), (17, 39, 8))):
        s = s - 2 if (i + f) % 2 else s
        k = s*.2; p.part(f's{i}', 3)
        p.poly([(x, y - s), (x + k, y - k), (x + s, y), (x + k, y + k), (x, y + s), (x - k, y + k), (x - s, y), (x - k, y - k)], 'S')
    return box(p, {'S': 'card_sand'}, outline=False, ambient=.45)


def smoke(f):
    p = Sculpt(50, 50); d = f
    for i, (x, y, r) in enumerate(((17, 33, 11), (33, 34, 10), (27 + d, 22, 12), (17 + d*2, 16, 7), (36 - d, 12, 5), (24 + d*2, 5, 3))):
        p.part(f'p{i}', 7); p.ell([x - r, y - r, x + r, y + r], 'S')
    return box(p, {'S': 'card_froth'})


def moon(f):
    p = Sculpt(50, 50)
    p.part('moon', 7); p.ell([7, 6, 43, 42], 'Y')
    for b, s in (([13, 18, 19, 24], -1), ([16, 30, 20, 34], -1)): p.mark([(b[0], b[3]), (b[0], b[1]), (b[2], b[1])], s)
    im = np.array(box(p, {'Y': 'card_moonlit'}, outline=False, ambient=.35))
    yy, xx = np.mgrid[0:BOX, 0:BOX]
    im[((xx - 35)**2 + (yy - 20)**2) < 15.5**2] = 0
    out = Image.fromarray(im)
    for x, y in ((35, 18), (41, 27 + f)):
        out.alpha_composite(star(x, y), (0, 0))
    return out


def star(x, y):
    im = Image.new('RGBA', (BOX, BOX)); px = im.load()
    for dx, dy, a in ((0, 0, 255), (1, 0, 210), (-1, 0, 210), (0, 1, 210), (0, -1, 210), (2, 0, 110), (-2, 0, 110), (0, 2, 110), (0, -2, 110)): px[x + dx, y + dy] = (255, 244, 200, a)
    return im


# the id the form files -> (how to draw it, how many frames). The ids are part of every sealed
# card, so they can never change.
PIECES = {
    'wizard': (wizard, 2), 'cat': (cat, 2), 'frog': (frog, 2), 'knight': (knight, 2), 'goose': (goose, 2), 'ghost': (ghost, 2),
    'blades': (blades, 1), 'sword': (sword, 1), 'wand': (wand, 2), 'ladle': (ladle, 2), 'axe': (axe, 1), 'bow': (bow, 1),
    'hourglass': (hourglass, 4), 'potion': (potion, 2), 'candle': (candle, 2), 'key': (key, 1), 'teacup': (teacup, 2), 'book': (book, 1),
    'glow': (glow, 2), 'sparkle': (sparkle, 2), 'smoke': (smoke, 2), 'moon': (moon, 2),
}


# ---------------------------------------------------------------- the card itself
WOOD = ramp('#2e190e', '#4a2a16', '#5e381e', '#724726', '#865832', '#9c6b40')
def slab(w=192, h=120):
    """One side of the wooden card: two boards of long grain with knots, a bevelled edge, scorched corners."""
    rng = np.random.default_rng(12)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    v = np.zeros((h, w))
    # the grain runs along the card and bends round the knots
    y = yy + 2.2*np.sin(xx/31 + 1) + 1.1*np.sin(xx/13)
    for kx, ky, r in ((52, 34, 13), (148, 82, 16), (108, 14, 8)):
        d = np.hypot((xx - kx)/2.1, yy - ky)
        y += np.sign(yy - ky)*r*.55*np.exp(-(d/r)**2)
        v -= 1.5*np.exp(-(d/(r*.22))**2); v += .35*np.cos(d*1.5)*np.exp(-(d/(r*.6))**2)
    lines = rng.normal(0, 1, h + 60); lines = (lines + np.roll(lines, 1)*.5)
    v += .42*lines[np.clip(np.floor(y).astype(int) + 20, 0, h + 59)] + .5*np.sin(y/9)
    v += .25 - .5*yy/h                                                    # lit from above
    edge = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy))
    v -= 1.4*np.exp(-edge/5)                                              # scorched toward the edges
    idx = np.clip(np.floor(3 + v + B4[yy.astype(int) % 4, xx.astype(int) % 4]*.7), 1, 5).astype(int)
    out = np.zeros((h, w, 4), np.uint8); out[..., :3] = np.array(WOOD)[idx]; out[..., 3] = 255
    # bevel: dark rim, light on the top and left lip, shadow on the bottom and right one
    lit, dark = np.array((178, 128, 78)), np.array(WOOD[0])
    out[1:3, 2:-2, :3] = lit; out[2:-2, 1:3, :3] = lit; out[-3:-1, 2:-2, :3] = dark; out[2:-2, -3:-1, :3] = dark
    out[0, :, :3] = out[-1, :, :3] = (18, 10, 14); out[:, 0, :3] = out[:, -1, :3] = (18, 10, 14)
    # stepped corners
    for i, n in enumerate((4, 2, 1, 1)):
        for ys in (i, h - 1 - i):
            out[ys, :n, 3] = 0; out[ys, w - n:, 3] = 0
            for x in (n, w - 1 - n): out[ys, x, :3] = (18, 10, 14)
    return Image.fromarray(out)
