"""Draw the small pixel icons the game UI uses (art/ui/*.png).

Each icon is a 12x12 region map shaded by px.shade (light from the upper
left, dark outline). The page shows them at 2x with image-rendering:
pixelated. Run from the repo root:  python3 tools/art/icons.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from px import Pen, shade

KINDS = ['mana', 'lore', 'tea', 'odd', 'blade', 'tower', 'map', 'board', 'gear', 'heart']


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


if __name__ == '__main__':
    out = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'ui')
    os.makedirs(out, exist_ok=True)
    for k in KINDS:
        icon(k).save(os.path.join(out, k + '.png'))
    print('wrote', len(KINDS), 'icons to art/ui/')
