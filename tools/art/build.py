"""Build the game's sprite sheets: art/<sheet>.png plus art/atlas.json.

Every sprite is drawn by code (px.py, scenery.py and friends) on a
transparent scratch canvas, cropped to what was drawn, and packed into one
PNG per sheet. atlas.json says where each sprite sits and where its anchor
is (by default the middle of its bottom edge, where it stands).

The browser (js/pixel.js) reads the atlas and draws sprites by name, so an
artist can later replace a PNG region without touching game code.

Run from the repo root:  python3 tools/art/build.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image

import scenery as S
from icons import icon, KINDS as ICONS
import figures as F
import bosses as G
import foes_band as FB
import foes_solo as FS
import card as C
import decor as D
import festivals as FE
import pranks as P
import rooms as RS, rooms2 as RS2, rooms3 as RS3, rooms4 as RS4
import messes as ME

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'art')
WIDTH = {}    # sheets with sprites too wide for 256
LAZY = set()  # sheets the browser fetches only when something on them is drawn
ALIAS = {}    # sprite -> the sprite it is another name for (same pixels, no second copy)
SHEETS = {}   # sheet -> [(name, image, (ax, ay))]


def add(sheet, name, img, anchor=None):
    """Register a finished sprite. anchor is in the sprite's own pixels."""
    box = img.getbbox()
    if not box:
        raise ValueError(f'{name} drew nothing')
    spr = img.crop(box)
    if anchor is None:
        anchor = (spr.width // 2, spr.height)
    else:
        anchor = (anchor[0] - box[0], anchor[1] - box[1])
    SHEETS.setdefault(sheet, []).append((name, spr, anchor))


def draw(sheet, name, fn, w=120, h=120, anchor=None):
    """Run fn(img) on a w x h transparent canvas and register what it drew."""
    img = Image.new('RGBA', (w, h))
    fn(img)
    add(sheet, name, img, anchor)


def props():
    """Outdoor and indoor props shared by several screens."""
    for i, leaf in enumerate(['green', 'green', 'teal']):
        draw('props', f'tree{i + 1}', lambda im, i=i, leaf=leaf: S.tree(im, 60, 110, 1.0 - i*.15, i + 1, leaf), 120, 120)
    draw('props', 'barrel', lambda im: S.barrel(im, 10, 40), 40, 50)
    draw('props', 'crate', lambda im: S.crate(im, 10, 40), 40, 50)
    draw('props', 'door', lambda im: S.door(im, 30, 50), 60, 60)
    draw('props', 'candle', lambda im: S.candle(im, 10, 20), 24, 30)
    draw('props', 'table', lambda im: S.table(im, 10, 40), 70, 50)
    draw('props', 'lectern', lambda im: S.lectern(im, 10, 40), 40, 50)
    draw('props', 'fireplace', lambda im: S.fireplace(im, 40, 60), 90, 70)
    draw('props', 'telescope', lambda im: S.telescope(im, 20, 50), 60, 60)
    draw('props', 'teapot', lambda im: S.teapot(im, 10, 20), 30, 30)
    draw('props', 'bookshelf', lambda im: S.bookshelf(im, 2, 2, 40, 48), 50, 56)
    draw('props', 'scaffold', S.scaffold, 40, 50)
    for col in ['red', 'blue', 'green', 'purple']:
        draw('props', f'banner_{col}', lambda im, col=col: S.banner(im, 4, 4, 16, 30, col), 30, 40)


def wizards():
    """Wizard layers. Every layer shares the wizard frame and its feet anchor, so any mix lines up.
    Stack order: staff, robe, skin, beard, shade, hat, eyes."""
    A = F.WIZ_ANCHOR
    for st in F.STAFFS: add('wizards', f'wiz_staff_{st}', F.wiz_staff(st), A)
    for robe in F.ROBES:
        for sc in F.SCHOOLS:
            for fr in range(4): add('wizards', f'wiz_robe_{robe}_{sc}_{fr}', F.wiz_robe(robe, sc, fr), A)
    for i, sk in enumerate(F.SKINS): add('wizards', f'wiz_skin_{i}', F.wiz_skin(sk), A)
    for b in F.BEARDS:
        for i, h in enumerate(F.HAIRS): add('wizards', f'wiz_beard_{b}_{i}', F.wiz_beard(b, h), A)
    add('wizards', 'wiz_shade', F.wiz_faceshade(), A)
    add('wizards', 'wiz_eyes', F.wiz_eyes(), A)
    for mood in F.MOODS: add('wizards', 'wiz_face' + (mood and '_' + mood), F.wiz_face(mood), A)
    for hat in F.HATS:
        for sc in F.SCHOOLS: add('wizards', f'wiz_hat_{hat}_{sc}', F.wiz_hat(hat, sc), A)


def folk():
    """Apprentices (layers like the wizard: body, skin, hair, prop), minions and the goose."""
    A = F.APP_ANCHOR
    for i, tu in enumerate(F.TUNICS):
        for fr in range(4): add('folk', f'app_body_{i}_{fr}', F.app_body(tu, fr), A)
    for i, sk in enumerate(F.SKINS): add('folk', f'app_skin_{i}', F.app_skin(sk), A); add('folk', f'app_shut_{i}', F.app_skin(sk, True), A); add('folk', f'app_skinup_{i}', F.app_skin(sk, up=True), A)
    for i, tu in enumerate(F.TUNICS):
        for po in ('sit', 'lean', 'up'): add('folk', f'app_{po}_{i}', F.app_pose(tu, po), A)
    for i, tu in enumerate(F.TUNICS): add('folk', f'app_nap_{i}', F.app_nap(tu), A)
    add('folk', 'app_pillow', F.app_pillow(), A)
    for style in F.HAIR_STYLES:
        for i, h in enumerate(F.HAIRS): add('folk', f'app_hair_{style}_{i}', F.app_hair(style, h), A)
    for item in F.APP_WEAR: add('folk', f'app_wear_{item}', F.app_wear(item), A)
    for item in F.APP_PROPS: add('folk', f'app_prop_{item}', F.app_prop(item), A)
    for t in range(len(F.MINION_TINTS)):
        for fr in range(3): add('folk', f'minion_{t}_{fr}', F.minion(F.MINION_TINTS[t], fr), A)
    geese = [F.goose(fr) for fr in range(2)]
    box = geese[0].getbbox()
    for fr, im in enumerate(geese): add('folk', f'goose_{fr}', im, ((box[0] + box[2])//2, box[3]))


def rooms():
    for k in F.STATIONS: add('rooms', f'st_{k}', F.station(k))
    for k in F.CARRIED: add('rooms', f'carry_{k}', F.carry(k))
    for name, im in ME.sprites(): add('rooms', name, im)


def sets():     # the rooms built round one big thing (js/roomset.js places them), on a sheet of their own
    WIDTH['sets'] = 512
    for name, im, anc in [*RS.sprites(), *RS2.sprites(), *RS3.sprites(), *RS4.sprites()]: add('sets', name, im, anc)


def foes():
    # every attacker: a band has three looks (foe_geese_0, foe_geese_b_0, foe_geese_c_0), a lone beast one. All frames share frame 0's feet, so a
    # flapping wing never shifts where the creature stands
    def pair(sheet, name, draw):
        ims = [draw(fr) for fr in range(2)]
        box = ims[0].getbbox()
        for fr, im in enumerate(ims): add(sheet, f'{name}_{fr}', im, ((box[0] + box[2])//2, box[3]))
        LAZY.add(sheet); WIDTH[sheet] = 1024
    for key, fn in FB.DRAW.items():
        for v, tag in enumerate(('', '_b', '_c')): pair('foes', f'foe_{key}{tag}', lambda fr, fn=fn, v=v: fn(fr, v))
    for key, fn in FS.DRAW.items(): pair('beasts', f'foe_{key}', fn)


def giants():
    # every Big Bad (bosses.py), a sheet for each kind; the first skin also goes out under the plain name
    for sheet, name, plain, im, anc in G.sprites():
        add(sheet, name, im, anc); LAZY.add(sheet); WIDTH[sheet] = 1024
        if plain: ALIAS[plain] = name


def card():
    # the card gate's pieces: every frame shares the middle of the box as its anchor
    for k, (fn, frames) in C.PIECES.items():
        for fr in range(frames): add('card', f'card_{k}_{fr}', fn(fr), C.ANCHOR)


def decor():
    # the Odd Things shop's decorations (js/decor.js places them)
    for name, im, anc in D.sprites(): add('decor', name, im, anc)
    # what the four festivals put up (js/festival.js)
    for name, im, anc in FE.sprites(): add('decor', name, im, anc)
    # and its pranks (js/pranks.js)
    for name, im, anc in P.sprites(): add('pranks', name, im, anc)


def ui():
    for k in ICONS:
        add('ui', f'icon_{k}', icon(k))


def pack(items, width=256, pad=1):
    """Shelf packing, tallest first. Returns (sheet image, {name: rect})."""
    items = sorted(items, key=lambda it: (-it[1].height, it[0]))
    x = y = shelf = 0
    rects = {}
    for name, spr, anc in items:
        if x + spr.width > width:
            x, y, shelf = 0, y + shelf + pad, 0
        rects[name] = (x, y, spr, anc)
        x += spr.width + pad
        shelf = max(shelf, spr.height)
    sheet = Image.new('RGBA', (width, y + shelf))
    out = {}
    for name, (x, y, spr, anc) in rects.items():
        sheet.alpha_composite(spr, (x, y))
        out[name] = {'x': x, 'y': y, 'w': spr.width, 'h': spr.height, 'ax': anc[0], 'ay': anc[1]}
    return sheet, out


def build():
    props()
    wizards()
    folk()
    foes()
    giants()
    rooms()
    sets()
    card()
    decor()
    ui()
    os.makedirs(OUT, exist_ok=True)
    C.slab().save(os.path.join(OUT, 'ui', 'slab.png'))   # a CSS background, so a file of its own
    atlas = {'sheets': {}, 'sprites': {}}
    for name in sorted(SHEETS):
        img, rects = pack(SHEETS[name], WIDTH.get(name, 256))
        file = f'{name}.png'
        if name in LAZY: img = img.quantize(256, dither=0)     # a palette PNG is a third of the size
        img.save(os.path.join(OUT, file), optimize=True) if name in LAZY else img.save(os.path.join(OUT, file))
        atlas['sheets'][name] = {'file': file, 'w': img.width, 'h': img.height, **({'lazy': 1} if name in LAZY else {})}
        for sname, r in rects.items():
            if sname in atlas['sprites']:
                raise ValueError(f'sprite {sname} is in two sheets')
            atlas['sprites'][sname] = dict(r, s=name)
    for a, target in ALIAS.items():
        if a in atlas['sprites']: raise ValueError(f'alias {a} is also a sprite')
        atlas['sprites'][a] = atlas['sprites'][target]
    with open(os.path.join(OUT, 'atlas.json'), 'w') as f:
        # one sprite per line keeps diffs readable
        j = lambda o: json.dumps(o, sort_keys=True, separators=(',', ':'))
        f.write('{"sheets":' + j(atlas['sheets']) + ',\n"sprites":{\n')
        f.write(',\n'.join(f'{json.dumps(k)}:{j(v)}' for k, v in sorted(atlas['sprites'].items())))
        f.write('\n}}\n')
    return atlas


if __name__ == '__main__':
    a = build()
    print(f"wrote {len(a['sheets'])} sheets, {len(a['sprites'])} sprites to art/")
