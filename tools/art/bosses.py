"""Every Big Bad (wb.bigbad_variants), one sprite set each, named giant_<key>_<frame>.

The ones that roll a look (wb.bigbad_variants.traits: a dragon's colour, a pie's filling, who
comes through the rift) are drawn once per roll as giant_<key>_<skin>_<frame>; the first skin
also goes out under the plain name. js/figures.js holds the same keys and skins.

KINDS says which sheet each lands on. The browser fetches a sheet only when its Big Bad comes.

Contact sheet to look at:  python3 tools/art/bosses.py out.png [frame]
"""
import sys
from concurrent.futures import ProcessPoolExecutor
import bosses_sky as A, bosses_odd as O, bosses_folk as F

DRAW = {**A.DRAW, **O.DRAW, **F.DRAW}
KINDS = {
    'blight': ['leaf_blight'],
    'carnival': ['encore_carnival', 'giant_puppets', 'talent_show'],
    'colossus': ['island_turtle', 'late_tortoise', 'walking_hill'],
    'curse': ['backwards_tuesday', 'giggles', 'hiccups', 'odd_socks', 'rhymes'],
    'deluge': ['custard', 'drizzle', 'fountain', 'soup_rain', 'tide'],
    'developers': ['luxury_flats', 'parking_lords', 'strip_mall'],
    'dragon': ['bay_dragon', 'critic_dragon', 'hoard_dragon', 'nap_dragon'],
    'feast': ['bottomless_pie', 'cheese_wheel', 'risen_bread'],
    'horde': ['auditor_general', 'enormous_newt', 'grand_army', 'great_honking', 'knitting_circle', 'lost_parade'],
    'plainfolk': ['ordinary_society', 'sensible_march', 'sparkle_committee'],
    'recruiters': ['academy_open_day', 'careers_fair', 'nice_shoes'],
    'rift': ['crowded_rift', 'reflections', 'sock_portal'],
    'rustlers': ['baron_helpers', 'butterfly_nets', 'dust_guild'],
    'season': ['bee_strike', 'endless_summer', 'july_snow', 'lost_glacier'],
    'sky': ['eclipse', 'jelly_meteor', 'lost_comet', 'moon_nap', 'mountain_moth', 'star_shuffle'],
    'slumber': ['great_yawn', 'loose_dreams', 'loose_lullaby'],
    'tempest': ['gale', 'rearranging_wind', 'shy_thunder', 'teacups', 'tidy_tornado'],
    'visitors': ['hat_collectors', 'star_saucer', 'tall_visitors'],
    'wild': ['damp_portal', 'gravity_holiday', 'opinion_mushrooms', 'runaway_colours', 'talking_echoes'],
}
SKINS = {
    **{k: list(F.DRAGON) for k in KINDS['dragon']},
    'island_turtle': list(F.TURTLE), 'late_tortoise': list(F.TURTLE), 'mountain_moth': list(F.MOTH), 'enormous_newt': list(O.NEWT),
    'star_saucer': list(O.SAUCER), 'hat_collectors': list(O.SAUCER), 'bottomless_pie': list(O.PIE), 'crowded_rift': list(O.CREW),
}


def draw(job):
    key, skin, frame = job
    return DRAW[key](frame, skin) if skin else DRAW[key](frame)


def sprites():
    """[(sheet, name, plain name or None, image, anchor)], drawn on every core."""
    jobs = [(kind, key, skin, fr) for kind, keys in KINDS.items() for key in keys for skin in SKINS.get(key, [None]) for fr in (0, 1)]
    with ProcessPoolExecutor() as ex: ims = list(ex.map(draw, [j[1:] for j in jobs], chunksize=2))
    out, feet = [], None
    for (kind, key, skin, fr), im in zip(jobs, ims):
        if fr == 0: b = im.getbbox(); feet = ((b[0] + b[2])//2, b[3])      # both frames stand where frame 0 does
        name = f'giant_{key}_{skin}_{fr}' if skin else f'giant_{key}_{fr}'
        out.append((f'bb_{kind}', name, f'giant_{key}_{fr}' if skin and skin == SKINS[key][0] else None, im, feet))
    return out


if __name__ == '__main__':
    from PIL import Image, ImageDraw
    fr = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    jobs = [(k, s, fr) for keys in KINDS.values() for k in keys for s in SKINS.get(k, [None])]
    with ProcessPoolExecutor() as ex: ims = [im.crop(im.getbbox()) for im in ex.map(draw, jobs)]
    W, H, N = 230, 236, 9
    sheet = Image.new('RGBA', (W*N, H*((len(jobs) + N - 1)//N)), (52, 46, 58, 255)); d = ImageDraw.Draw(sheet)
    for i, ((k, s, _), im) in enumerate(zip(jobs, ims)):
        x, y = i % N*W, i//N*H
        sheet.alpha_composite(im, (x + (W - im.width)//2, max(0, y + H - 4 - im.height))); d.text((x + 3, y + 1), f'{k} {s or ""}', fill='white')
    sheet.save(sys.argv[1])
