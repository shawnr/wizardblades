// The sound files the game asks for are all there: every effect named in js/, both layers of
// every theme, every ambience layer, and an ambience mix for every floor kind.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const src = f => readFileSync(join(root, f), 'utf8');
const sound = src('js/sound.js');
const has = f => existsSync(join(root, 'audio', f));
function jsFiles(dir){ return readdirSync(join(root, dir), {withFileTypes: true}).flatMap(e => e.isDirectory() ? jsFiles(join(dir, e.name)) : e.name.endsWith('.js') ? [join(dir, e.name)] : []); }
// the object literal after `export const NAME =`, as JSON
const table = name => {
  const body = sound.match(new RegExp(`export const ${name} = (\\{[\\s\\S]*?\\});$`, 'm'))[1]
    .replace(/\/\/.*$/gm, '').replace(/([a-z_]+):/g, '"$1":').replace(/'/g, '"').replace(/(\d)?\.(\d)/g, (m, a, b) => (a || '0') + '.' + b);
  return JSON.parse(body);
};

test('every effect the game plays has a file', () => {
  const names = new Set();
  for (const f of jsFiles('js')){
    const s = src(f);
    for (const m of s.matchAll(/sfx\('([a-z_]+)'\)/g)) names.add(m[1]);
    for (const m of s.matchAll(/'((?:ui|gain|tap|attack|gate)_[a-z_]+|conjure_minion|kettle_brew|queue_add|floor_built|apprentice_chatter|prank|spell_cast|ward_up|mend|rout_fanfare|standoff|shenanigans|bigbad_forecast)'/g)) names.add(m[1]);
  }
  for (const m of src('play/index.html').matchAll(/data-sfx="([a-z_]+)"/g)) if (m[1] !== 'none' && m[1] !== 'own') names.add(m[1]);
  expect(names.size).toBeGreaterThan(25);
  expect([...names].filter(n => !has(`sfx/${n}.mp3`))).toEqual([]);
});

test('every theme has its base and Music Room layers, and every school has a theme', () => {
  const themes = Object.keys(table('THEMES')), schools = table('SCHOOL_THEME');
  expect(themes.flatMap(t => [`music/${t}_base.mp3`, `music/${t}_room.mp3`]).filter(f => !has(f))).toEqual([]);
  const SCH = [...src('js/art.js').match(/export const SCH = \{([\s\S]*?)\n\};/)[1].matchAll(/^\s+([a-z]+):/gm)].map(m => m[1]);
  expect(SCH.filter(s => !themes.includes(schools[s]))).toEqual([]);
  // loops stay small enough for phones
  for (const t of themes) expect(statSync(join(root, 'audio/music', `${t}_base.mp3`)).size).toBeLessThan(1.5e6);
});

test('every floor kind has an ambience mix, made of layers that exist', () => {
  const amb = table('AMB');
  const kinds = [...src('js/towerart.js').match(/export const KINDS = \{([\s\S]*?)\n\};/)[1].matchAll(/^\s+([a-z]+):\s+\{name:/gm)].map(m => m[1]);
  expect(kinds.length).toBeGreaterThan(30);
  expect(kinds.filter(k => !amb[k])).toEqual([]);
  const layers = new Set(Object.values(amb).flatMap(Object.keys));
  expect([...layers].filter(l => !has(`amb/${l}.mp3`))).toEqual([]);
  for (const mix of Object.values(amb)) for (const v of Object.values(mix)) expect(v).toBeGreaterThan(0);
});
