"""The goose that moves into a tower and stays: a cousin of the raiding geese (foes_band.geese), half
their size and far better pleased with itself. Drawn with the same kit."""
from foes_band import Foe, ball
INK, WHITE = '#100a14', '#ffffff'


def goose(f):
    """Drawn facing right; figures.goose() mirrors it to face left. 0 stands tall, 1 leans in and honks."""
    p = Foe(60, 132, f); dx, dy = (7, 9) if f else (0, 0)
    for x, l in ((22, 2*f), (29, 0)): p.next(2); p.limb([(x, 122, 1.2), (x, 128 - l, 1.2)], 'cone'); p.next(2); p.poly([(x - 2, 130 - l), (x, 127 - l), (x + 5, 130 - l)], 'cone')
    p.next(6); p.poly([(8, 109), (17, 112), (15, 118)], 'snow'); p.ell([11, 108, 34, 124], 'snow')
    p.next(5); p.limb([(29, 114, 4.4), (33 + dx*.5, 107 + dy*.6, 3.2), (33 + dx, 101 + dy, 3)], 'snow'); ball(p, 34 + dx, 98 + dy, 5, 4.8, 'snow', 5)
    p.next(4); p.poly([(13, 111), (27, 112), (24, 119), (17, 120), (6, 116 - 3*f)], 'white'); p.mark([(12, 115), (22, 117)], -1)
    x, y = 38 + dx, 98 + dy
    if f: p.next(2); p.poly([(x, y - 2), (x + 8, y - 4), (x + 1, y + 1)], 'cone'); p.poly([(x, y + 2), (x + 7, y + 5), (x - 1, y + 4)], 'cone')
    else: p.next(3); p.poly([(x, y - 2), (x + 8, y), (x + 7, y + 2), (x, y + 3)], 'cone')
    p.next(1); p.rect([x - 5, y - 3, x - 2, y], WHITE); p.rect([x - 3, y - 2, x - 2, y - 1], INK); p.pt([(x - 6, y - 2), (x - 6, y - 1), (x - 4, y - 4), (x - 3, y - 4)], INK)
    p.next(2); p.poly([(30 + dx*.4, 105 + dy*.5), (36 + dx*.6, 105 + dy*.5), (33 + dx*.5, 108 + dy*.5)], 'cap')      # a small red bow tie: this one is family
    return p.go()
