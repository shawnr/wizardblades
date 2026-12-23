// The pixel art atlas (art/atlas.json, built by tools/art/build.py): every sprite sits inside
// its sheet, sheets match their PNGs, and the UI icons the page links to exist.
import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const atlas = JSON.parse(readFileSync(new URL('art/atlas.json', root), 'utf8'));
// width and height from a PNG's IHDR chunk
const pngSize = file => { const b = readFileSync(new URL(`art/${file}`, root)); return {w: b.readUInt32BE(16), h: b.readUInt32BE(20)}; };

test('each sheet is a PNG of the size the atlas says', () => {
  expect(Object.keys(atlas.sheets).length).toBeGreaterThan(0);
  for (const [name, s] of Object.entries(atlas.sheets)){
    expect(s.file).toBe(`${name}.png`);
    expect(pngSize(s.file)).toEqual({w: s.w, h: s.h});
  }
});

// layered sprites (wizard and apprentice parts) share the figure's feet as anchor, so a hat's
// anchor sits below the hat itself; it must still be near the sprite
test('every sprite sits inside its sheet with its anchor near it', () => {
  for (const [name, p] of Object.entries(atlas.sprites)){
    const s = atlas.sheets[p.s];
    expect(s, `${name} names a sheet`).toBeTruthy();
    expect(p.w > 0 && p.h > 0, `${name} has a size`).toBe(true);
    expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= s.w && p.y + p.h <= s.h, `${name} fits its sheet`).toBe(true);
    expect(Number.isInteger(p.ax) && Number.isInteger(p.ay) && Math.abs(p.ax - p.w/2) <= 40 && p.ay >= -8 && p.ay <= p.h + 56, `${name} anchor`).toBe(true);
    // (a creature that floats can bob a few pixels clear of its spot)
    if (!/^(wiz|app)_/.test(name)) expect(p.ax >= 0 && p.ax <= p.w && p.ay >= 0 && p.ay <= p.h + (/^(giant|foe)_/.test(name) ? 6 : 0), `${name} anchor on the sprite`).toBe(true);
  }
});

test('the sprites the first screens need are there', () => {
  for (const n of ['tree1', 'tree2', 'tree3', 'barrel', 'crate', 'candle', 'door', 'banner_red', 'scaffold'])
    expect(atlas.sprites[n], n).toBeTruthy();
  for (const k of ['mana', 'lore', 'tea', 'odd', 'blade', 'tower', 'map', 'board', 'gear']){
    expect(atlas.sprites[`icon_${k}`], k).toBeTruthy();
    expect(existsSync(new URL(`art/ui/${k}.png`, root)), `art/ui/${k}.png`).toBe(true);
  }
});

// the ids are written into every sealed card, so changing one would lock its members out
test('every piece on the card gate has a sprite, and the piece ids never change', () => {
  const src = readFileSync(new URL('js/pieces.js', root), 'utf8');
  const ids = [...src.slice(src.indexOf('DRAWERS'), src.indexOf('];\n')).matchAll(/\['([a-z]+)','/g)].map(m => m[1]);
  expect(ids).toEqual(['wizard', 'cat', 'frog', 'knight', 'goose', 'ghost', 'blades', 'sword', 'wand', 'ladle', 'axe', 'bow',
    'hourglass', 'potion', 'candle', 'key', 'teacup', 'book', 'glow', 'sparkle', 'smoke', 'moon']);
  for (const id of ids) expect(atlas.sprites[`card_${id}_0`]?.s, id).toBe('card');
});
