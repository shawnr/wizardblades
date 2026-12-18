# Pixel art tools

The game's pixel art is drawn by code, in Python with Pillow and numpy.

- `px.py` is the small engine: region-map sprites (`Pen`), colour ramps (`M`), `shade()` (light from the upper left, dark outline, dithering), glows and windows.
- `icons.py` draws the UI icons into `art/ui/` (14x14 PNGs, shown at 1x or 2x with `image-rendering: pixelated`).

Run from the repo root: `python3 tools/art/icons.py`. Commit the PNGs it writes.
