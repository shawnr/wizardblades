# Pixel art tools

The game's pixel art is drawn by code, in Python with Pillow and numpy.

- `px.py` is the small engine: region-map sprites (`Pen`), colour ramps (`M`), `shade()` (light from the upper left, dark outline, dithering), glows and windows.
- `icons.py` draws the UI icons into `art/ui/` (14x14 PNGs for the HTML, shown with `image-rendering: pixelated`).
- `scenery.py` draws props, walls and furniture.
- `figures.py` draws the characters as stackable layers (wizard: staff, robe, skin, beard, face shadow, hat, eyes; apprentice: body, skin, hair, prop), plus minions, the goose and every attack foe. `js/figures.js` stacks them.
- `build.py` packs every sprite into `art/<sheet>.png` and writes `art/atlas.json` (position, size and anchor of each sprite). `js/pixel.js` reads it and draws sprites by name.

The page `/play/art.html` shows every sprite and runs a test scene on the pixel stage.

Run from the repo root: `python3 tools/art/icons.py && python3 tools/art/build.py`. Commit the PNGs and atlas it writes.
