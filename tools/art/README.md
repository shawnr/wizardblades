# Pixel art tools

The game's pixel art is drawn by code, in Python with Pillow and numpy.

- `px.py` is the small engine: region-map sprites (`Pen`), colour ramps (`M`), `shade()` (light from the upper left, dark outline, dithering), glows and windows.
- `icons.py` draws the UI icons into `art/ui/` (14x14 PNGs for the HTML, shown with `image-rendering: pixelated`).
- `emblem.py` draws the site emblem (wizard hat over a crossed sword and staff) and writes the favicons, home-screen icons and the 1200x630 link preview `icons/share.png`. Run it after changing the emblem, and bump `CACHE` in `sw.js`.
- `scenery.py` draws props, walls and furniture.
- `card.py` draws the card gate's pieces (`js/pieces.js`) and the wooden card (`art/ui/slab.png`). The piece ids are part of every sealed card: redraw them freely, never rename them.
- `figures.py` draws the characters as stackable layers (wizard: staff, robe, skin, beard, face shadow, hat, eyes; apprentice: body, skin, hair, prop), plus minions. `js/figures.js` stacks them.
- `foes_band.py` draws the attackers that come as a band (three looks each, so a band is a crowd of characters) and `foes_solo.py` the ones that come alone, both with the Big Bad kit (`bosskit.py`) at a smaller size. `python3 tools/art/foes_band.py out.png geese,knights` and `python3 tools/art/foes_solo.py out.png` make contact sheets.
- `beasts.py` draws the goose that stays with `sculpt.py`: creatures built from named parts (`part`, `limb`, `wing`, `feathers`, `mark`) that are lit as rounded volumes, with dark seams and short shadows where a part in front overlaps one behind. Use it for anything with anatomy; `px.shade()` still suits robes, furniture and walls.
- `bosses.py` lists every Big Bad and its skins; `bosses_sky.py`, `bosses_odd.py` and `bosses_folk.py` draw them with `bosskit.py` (faces, hands, signs, and any material by name). `python3 tools/art/bosses.py out.png` writes a contact sheet. Each kind of Big Bad has its own `bb_<kind>` sheet, marked `lazy` in the atlas, so a page fetches it only when that Big Bad comes.
- `decor.py` draws the Odd Things shop's tower decorations; `js/decor.js` places them. `python3 tools/art/decor.py out.png` writes a contact sheet to look at. Judge each one at normal size on a tower, not only zoomed in.
- `pranks.py` draws the pranks other wizards play; `js/pranks.js` places them. It makes a contact sheet the same way.
- `build.py` packs every sprite into `art/<sheet>.png` and writes `art/atlas.json` (position, size and anchor of each sprite). `js/pixel.js` reads it and draws sprites by name.

The page `/play/art.html` shows every sprite and runs a test scene on the pixel stage.

Run from the repo root: `python3 tools/art/icons.py && python3 tools/art/build.py`. Commit the PNGs and atlas it writes.
