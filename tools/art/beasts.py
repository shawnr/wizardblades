"""The goose that moves into a tower and stays, sculpted from parts (sculpt.py)."""
from sculpt import Sculpt


def goose(f):
    """A goose who lives here now. Drawn facing right; figures.goose() mirrors it to face left."""
    p = Sculpt(28, 24)
    p.part('far_leg', 1)
    p.limb([(13, 18, 1), (12 + f, 22, 1)], 'O')
    p.part('tail', 2)
    p.poly([(2, 10), (7, 9), (6, 14)], 'W')
    p.part('body', 5)
    p.ell([3, 8, 21, 19], 'W')
    if f:   # honk: neck stretched out low, beak open
        p.limb([(18, 12, 3), (23, 11, 2.2), (26, 10, 2)], 'W')
        p.poly([(27, 9), (31, 8), (31, 9), (28, 10)], 'O'); p.poly([(27, 11), (31, 12), (28, 12)], 'O')
        p.pt([(25, 9)], 'K')
    else:
        p.limb([(17, 12, 3), (20, 6, 2), (20, 2, 2.2)], 'W')
        p.poly([(21, 1), (25, 2), (25, 3), (21, 4)], 'O')
        p.pt([(20, 1)], 'K')
    p.part('wing', 3)
    p.ell([5, 10, 17, 16], 'w'); p.mark([(7, 14), (15, 15)], -1)
    p.part('near_leg', 1)
    p.limb([(10, 18, 1), (10 - f, 22, 1)], 'O'); p.poly([(8 - f, 22), (13 - f, 22), (13 - f, 23), (8 - f, 23)], 'O')
    p.poly([(11 + f, 22), (15 + f, 22), (15 + f, 23), (11 + f, 23)], 'O')
    return p.render({'W': 'white', 'w': 'white', 'O': 'orange'})
