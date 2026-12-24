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

# ---------------------------------------------------------------- the 16x16 set: tabs and header.
# Drawn letter by letter, because at this size every pixel is a decision.
PAL = {'k':'#120a1a', '.':None,
 'P':'#3a1a5e','p':'#5e2e8e','q':'#8a4cbc','r':'#c08af0', 'S':'#36324a','s':'#5c5674','t':'#8a82a4','u':'#c2bad2',
 'G':'#9a6a1c','g':'#d8a030','h':'#f6d060','i':'#fff4b0', 'W':'#4e2c16','w':'#7a4a24','x':'#b0783e','y':'#d8a468',
 'C':'#a89464','c':'#d8c898','d':'#f2e6c0','e':'#fffbe8', 'R':'#8a1c26','o':'#d8443a','n':'#2a7438','m':'#5cb84a','b':'#2a48a8','a':'#6a9af0', 'z':'#f08ab4','Z':'#ffd0e2'}
ART = {
'tower': '''
.......kk.......
......krqk......
.....krqqpk.....
.....kqqppk.....
....krqqppPk....
...krqqqpppPk...
..kkkkkkkkkkkk..
...kutttssssk...
...kutkkkkssk...
...kutkihkssk...
...kutkhgkssk...
...kttkkkksSk...
..kuttttsssSSk..
..kuttkwxksSSk..
..kttskwwksSSk..
..kkkkkkkkkkkk..''',
'map': '''
................
.kkkk......kkkk.
.kedckkkkkkcddk.
.keddcCddcCdddk.
.kemmdCddcCddck.
.kemmmCddcCbbck.
.kedmmcddcCbbbk.
.kedddCdkckddbk.
.kekddCkokoddck.
.keddkCdkokddck.
.keddcokokckdck.
.kedddCdkcCddck.
.kedccCddcCcdck.
.kckkkkccCkkkCk.
.kk...kkkkk..kk.
................''',
'board': '''
......kkkk......
.....kkihkk.....
....kxkGGkxk....
...kxkk..kkxk...
kkkkkkkkkkkkkkkk
kyxxxxxxxxxxxxwk
kxkkkkkkkkkkkkwk
kxkeookkddddkkwk
kxkeddckdCCdkkwk
kxkdCCckddddkkwk
kxkedddkdCCckkwk
kxkdCCckkkkkkkwk
kxkeddckkkkkkkwk
kxkkkkkkkkkkkkwk
kwwwwwwwwwwwwwWk
kkkkkkkkkkkkkkkk''',
'gear': '''
......kkkk......
......kuuk......
..kkk.kutk.kkk..
.kuutkkttkkutsk.
.kuttttttttttsk.
..kttttkkttssk..
..kktkkkkkktkk..
kkkttkk..kkssskk
kutttkk..kksssSk
kkkttkk..kkssskk
..kktkkkkkkskk..
..ktttskkssssk..
.kuttssssssssSk.
.kttskksskksSSk.
..kkk.ksSk.kkk..
......kkkk......''',
'horn': '''
................
..........kkk...
.........kihk.k.
........kihhk..k
.kk....kihhgk...
khhkkkkihhhgk.kk
kihhhhhhhhggk...
kihhhhhhhhggk.kk
khggggggggGgk...
kGGkkkkgggGgk.kk
.kk....kggGGk...
........kgGGk..k
.........kGGk.k.
..........kkk...
................
................''',
'horn_off': '''
................
..........kkk...
.........kutk...
........kuttk...
.kk....kuttsk...
kttkkkkuttssk...
kuttttttttssk...
kuttttttttssk...
ktssssssssSsk...
kSSkkkkssssSk...
.kk....kssSSk...
........ksSSk...
.........kSSk...
..........kkk...
................
................''',
'moon': '''
...kkkkk....
..kiihgkk...
.kiihgk.....
kiihgk......
kiihgk......
kihhgk......
kihhgk....k.
kihhhgk..kgk
kghhhhgkkghk
.kghhhhhhgk.
..kggggggk..
...kkkkkk...''',
'sun': '''
.....kk.....
.kk..kk..kk.
.khkkkkkkhk.
..kkhiihkk..
..khiiiihk..
kkkiiiihhkkk
kkkiiihhhkkk
..khihhhgk..
..kkhhggkk..
.khkkkkkkhk.
.kk..kk..kk.
.....kk.....''',
'broom': '''
...........kkk
..........kyxk
.........kyxk.
........kyxk..
.......kyxk...
..kkkkkyxk....
..kookyxk.....
.khgooxk......
.khhgook......
khhhggok......
khhggggk......
khghgGgk......
kghgGgk.......
.kkkkk........''',
'tea': '''
.....u...u......
....u...u.......
.....u...u......
....u...u.......
................
.kkkkkkkkkk.....
kwxwxxwxwwwk....
kekkkkkkkkckkk..
keeeeeeeddckeck.
keoeeoeeddckkck.
kemmemmeddckkck.
keeeeeeeddcceck.
.keeeeeddcckkk..
..kkeedddckk....
kkkkkkkkkkkkkk..
.keeeeedddccck..
..kkkkkkkkkkk...''',
'raven': '''
................
....kkkk........
...ksSSSk.......
.kkSiSSSSk......
kggSkSSSSk......
kGgkSSSSSSk.....
.kkkSSssSSSk....
...kSSSssSSSk...
...kSSsSssSSSk..
...kSSSsSssSSSk.
....kSSSsSSSSSSk
....kcdSSSSSkSSk
...kedcdkkkkkkk.
...kdcddk.......
....kkkkg.......
......GGGG......''',
'snail': '''
................
.k..k...........
.kckck...kkkk...
..kckk.kkbabbkk.
..kddckkbakkbbk.
.kdkdckbakaakbbk
.kdddckbakbakabk
.kcdddkbakkakabk
..kkddkkbaaakbbk
....kddkbbbbbbk.
....kcdkkkkkkkk.
...kxyyxkdddddk.
...kxgixkddddddk
.kkkwxxwkddddccc
kccccccccccccccC
.kkkkkkkkkkkkkk.''',
'courier_goose': '''
.....kkk........
....keeek.......
.kkkekeek.......
kggkeeeck.......
.kkkkeeck.......
kook.keck.......
kdokkkeck.......
keedk.keckkkkkk.
kedekkeeeeeeeeck
.kkk.keeeceeccck
.....keeecccceck
.....kceeeeeeck.
......kcceecck..
.......kgkkgk...
.......kg.kg....
......kgg.kgg...''',
'paper_dragon': '''
............kk..
.k.........kek..
.kkk......kedk..
.kekk....keedk..
.kedkk..keedck..
..keedkkeedck...
..kekeekeedck...
kkeeeedkedck..k.
keeeedckddckkkek
kkkkkkdeeddddeck
...kkddddddcccck
..kdddkccccckkk.
.kdckk.kcck.....
.kckkk..kck.....
.kddck...k......
..kkk...........''',
'comet': '''
............kkk.
..........kkahk.
........kkaahk..
......kkbaahk...
.....kbbaahk....
....kbaaihk.....
...kkkaihk......
..khhhkhkk......
.khiihhkk.......
.kiiihhgk.......
.kiihhggk.......
.khhhhggk.......
..khgggk........
...kkkk.........''',
'flask': '''
.....kkkk.......
.....kxxk.......
.....kkkk.......
......ktk.......
.....kuusk......
.....kutsk......
.....kutsk......
....kuttssk.....
...kuttttssk....
...kmmmmmmnk....
..kmemmmmmnnk...
..kmmmemmmnnk...
.kmmmmmmmnnnnk..
.kmmmmmnnnnnnk..
..kkkkkkkkkkk...''',
'blossom': '''
....kkkk....
...kZZzzk...
.kkkZZzzkkk.
kZZzkzzkZZzk
kZZzzhhzZzzk
kzzzhiihzzzk
.kkzhiihzkk.
.kZZzhhzZzk.
kZZzzkkzZzzk
kZzzk..kzzzk
.kkk....kkk.
............''',
'sunflower': '''
...kk.kk.kk.
..khhkhhkhhk
..khhhhhhhhk
.kkhwwwwwhkk
khhwyxxxwwhh
.khwxxxwwwhk
khhwxxwwwwhh
.kkhwwwwwgkk
..khhhhhhggk
..kggkggkggk
...kkmnkk.k.
....kmnk....''',
'leaf': '''
.........kk.
......kkkok.
....kkhhook.
...khhhgook.
..khhhgooook
..khhgogook.
.khhgoggook.
.khgogooook.
.kgoggooRk..
.kooooRRk...
.wkkkkkk....
ww..........''',
'snowflake': '''
.....kk.....
..k.keek.k..
.kekkaakkek.
..kaekkeak..
.kkkeaaekkk.
keakaeeakaek
keakaeeakaek
.kkkeaaekkk.
..kaekkeak..
.kekkaakkek.
..k.keek.k..
.....kk.....''',
'maypole': '''
.....kk.....
...kkhhkk...
..kZZhhZZk..
.kkkkmkkkkk.
.kZ.kmk.kwk.
kZ..kmk..kwk
kZ..kmk..kwk
kk..kmk..kkk
....kmk.....
...kkmkk....
..knnnnnk...
..kkkkkkk...''',
'bonfire': '''
.....kk.....
....khk.....
....kwhk.k..
..k.kwwhkhk.
.khkwwwwhhk.
.khwwxxwwhk.
.khwxxxxwhk.
.khwxeexwhk.
..kkwxxwkk..
.knmkkkkmnk.
knnnmmmmnnnk
kkkkkkkkkkkk''',
'harvest': '''
......kk....
.....knk....
..kkkknkkk..
.khhkhhkhhk.
khwhkwhkhhhk
khwhkwhkhhhk
khwhkwhkhhhk
khhhkhhkhhgk
khhhkhhkhggk
.khhkhhkggk.
..kkkkkkkk..
............''',
'fir': '''
.....kk.....
....kxxk....
....kwwk....
....koook...
...koZook...
..kooooowk..
...kohook...
..kooooZook.
.kohooooooek
kooooZoohooo
kkkkkmmkkkkk
....kkkk....''',
'favhat': '''
................
.........kkkk...
.......kkqqqek..
......kqqppkek..
.....kqqppk.k...
.....kqqppk.....
....krqqppPk....
....krqqppPk....
....krqqppPk....
...krqqqpppPk...
...kihhhhhggk...
...khhhgggGGk...
.kkkqqqqppppkkk.
krrqqqqqppppppPk
.kkpppppppPPPkk.
...kkkkkkkkkk...''',
}

def letters(kind):
    from PIL import Image
    rows = ART[kind].strip('\n').split('\n')
    im = Image.new('RGBA', (len(rows[0]), len(rows)))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            h = PAL.get(ch)
            if h: im.putpixel((x, y), tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (255,))
    return im


if __name__ == '__main__':
    out = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'ui')
    os.makedirs(out, exist_ok=True)
    for k in KINDS:
        icon(k).save(os.path.join(out, k + '.png'))
    for k in [k for k in ART if k != 'favhat']:   # (favhat is the browser tab's, drawn by emblem.py) the hand-lettered set replaces tower, map, board, gear and tea
        letters(k).save(os.path.join(out, k + '.png'))
    print('wrote', len(set(KINDS) | set(ART)), 'icons to art/ui/')
