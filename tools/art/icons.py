"""Draw the small pixel icons the game UI uses (art/ui/*.png).

Each icon is a 12x12 region map shaded by px.shade (light from the upper
left, dark outline). The page shows them at 2x with image-rendering:
pixelated. Run from the repo root:  python3 tools/art/icons.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from px import Pen, shade

KINDS = ['mana', 'lore', 'tea', 'odd', 'blade', 'tower', 'map', 'board', 'gear', 'heart',
         # the Arsenal's six kinds of battlemage gear
         'g_swordstaff', 'g_wandsword', 'g_broom', 'g_carpet', 'g_tea', 'g_hat']


def icon(kind):
    p = Pen(12, 12)
    if kind == 'mana':
        p.poly([(5, 0), (10, 5), (5, 11), (0, 5)], 'B'); p.line([(5, 1), (5, 10)], 'L')
        return shade(p, {'B': 'blue', 'L': 'teal'})
    if kind == 'lore':
        p.rect([0, 2, 10, 10], 'R'); p.rect([1, 3, 9, 9], 'P'); p.line([(5, 2), (5, 10)], 'R')
        return shade(p, {'R': 'red', 'P': 'paper'})
    if kind == 'tea':
        p.rect([1, 4, 8, 10], 'C'); p.ell([7, 5, 11, 9], 'C'); p.rect([0, 10, 10, 11], 'C')
        p.pt([(3, 1), (5, 0), (5, 2), (3, 3)], 'S')
        return shade(p, {'C': 'white', 'S': 'grey'})
    if kind == 'odd':
        p.ell([0, 0, 10, 10], 'P'); p.ell([3, 3, 7, 7], 'Y'); p.pt([(5, 5)], 'K')
        return shade(p, {'P': 'plum', 'Y': 'gold'})
    if kind == 'blade':
        p.line([(1, 10), (9, 2)], 'M', 2); p.line([(0, 7), (4, 11)], 'Y', 2); p.pt([(10, 0), (11, 0)], 'M')
        return shade(p, {'M': 'metal', 'Y': 'gold'})
    if kind == 'tower':
        p.rect([2, 4, 9, 11], 'S'); p.rect([1, 2, 10, 4], 'S'); p.pt([(1, 1), (4, 1), (7, 1), (10, 1)], 'S')
        p.rect([5, 8, 6, 11], 'K')
        return shade(p, {'S': 'stone'})
    if kind == 'map':
        p.poly([(0, 2), (4, 0), (8, 2), (11, 0), (11, 9), (8, 11), (4, 9), (0, 11)], 'P')
        p.pt([(6, 4), (5, 5), (6, 6), (7, 5)], 'R')
        return shade(p, {'P': 'paper', 'R': 'red'})
    if kind == 'board':
        p.rect([1, 1, 10, 10], 'W'); p.rect([2, 2, 9, 9], 'C'); p.rect([3, 3, 7, 5], 'P'); p.pt([(5, 2)], 'R')
        return shade(p, {'W': 'wood', 'C': 'cream', 'P': 'paper', 'R': 'red'})
    if kind == 'gear':
        p.ell([1, 1, 10, 10], 'G'); p.rect([5, 0, 6, 11], 'G'); p.rect([0, 5, 11, 6], 'G'); p.ell([4, 4, 7, 7], 'K')
        return shade(p, {'G': 'grey'})
    if kind == 'heart':
        p.ell([0, 1, 5, 6], 'R'); p.ell([5, 1, 10, 6], 'R'); p.poly([(0, 4), (10, 4), (5, 10)], 'R')
        return shade(p, {'R': 'red'})

    # ---- Arsenal gear
    if kind == 'g_swordstaff':   # a wooden staff with a blade on top
        p.line([(1, 11), (7, 5)], 'W', 2); p.line([(7, 5), (10, 1)], 'M', 2); p.line([(5, 5), (8, 8)], 'Y', 1); p.pt([(11, 0)], 'M')
        return shade(p, {'W': 'wood', 'M': 'metal', 'Y': 'gold'})
    if kind == 'g_wandsword':    # a sword whose blade ends in a glowing wand tip
        p.line([(1, 10), (8, 3)], 'M', 2); p.line([(0, 8), (3, 11)], 'Y', 2); p.ell([8, 0, 11, 3], 'T')
        return shade(p, {'M': 'metal', 'Y': 'gold', 'T': 'teal'})
    if kind == 'g_broom':        # a battle broom with a strapped-on spike
        p.line([(10, 0), (4, 7)], 'W', 2); p.poly([(4, 5), (7, 8), (2, 11), (0, 9)], 'S'); p.line([(4, 6), (6, 8)], 'R', 1); p.pt([(11, 0)], 'M')
        return shade(p, {'W': 'wood', 'S': 'gold', 'R': 'red', 'M': 'metal'})
    if kind == 'g_carpet':       # a flying carpet mid-swoop, tassels flapping
        p.poly([(0, 6), (5, 3), (11, 5), (6, 9)], 'P'); p.line([(2, 6), (6, 4), (9, 5)], 'Y'); p.pt([(0, 8), (1, 9), (11, 7)], 'Y')
        return shade(p, {'P': 'purple', 'Y': 'gold'})
    if kind == 'g_tea':          # a black, steaming pot of dangerously bitter tea
        p.ell([1, 4, 9, 11], 'K'); p.rect([3, 3, 7, 4], 'K'); p.line([(9, 6), (11, 4)], 'K'); p.ell([3, 5, 7, 7], 'G')
        p.pt([(4, 0), (5, 1), (6, 0), (7, 1)], 'G')
        return shade(p, {'K': 'grey', 'G': 'green'})
    if kind == 'g_hat':          # a pointy battle hat with a steel band
        p.poly([(6, 0), (10, 8), (2, 8)], 'B'); p.rect([0, 8, 11, 10], 'B'); p.rect([2, 7, 9, 8], 'M')
        return shade(p, {'B': 'navy', 'M': 'metal'})


if __name__ == '__main__':
    out = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'ui')
    os.makedirs(out, exist_ok=True)
    for k in KINDS:
        icon(k).save(os.path.join(out, k + '.png'))
    print('wrote', len(KINDS), 'icons to art/ui/')
