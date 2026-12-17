// Drop 1: towers grow in two lanes (apprentices and floors), by hand first, then on their own.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot, LOOK } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request, look = LOOK){
  const w = await makeWizard(request, undefined, look);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
// pretend time passed: move the tower's clocks back
const rewind = (id, minutes) => sql(`update wb.towers set settled_at = settled_at - make_interval(mins => $2), click_at = click_at - make_interval(mins => $2) where wizard_id = $1`, [id, minutes]);
const tower = (request, w, id) => call(request, 'wb_tower', {spell: w.spell, id});
const act = (request, w, args) => call(request, 'wb_act', {spell: w.spell, ...args});

test('a new tower has a Hearth, one named apprentice and some Mana', async ({request}) => {
  const w = await towerFor(request);
  const t = await tower(request, w);
  expect(t.you).toBe(true);
  expect(t.floors.map(f => f.kind)).toEqual(['hearth']);
  expect(t.apprentices).toHaveLength(1);
  expect(t.apprentices[0].quirk.length).toBeGreaterThan(3);
  expect(t.mana).toBeGreaterThanOrEqual(40);
  expect(t.hands).toBe(0);
  expect(t.stats).toEqual({might: 1, wisdom: 2, mending: 4, mischief: 0});   // Nature, cone hat, long beard, bell robe, orb staff
  expect(t.affinity).toBe('garden');
  const chron = await sql(`select text from wb.chronicle where kind = 'apprentice' order by id desc limit 1`);
  expect(chron[0].text).toContain(t.apprentices[0].name);
});

test('recruiting by hand: Wisdom helps, beds cap it, clicks are limited to a few a second', async ({request}) => {
  const w = await towerFor(request);
  await rewind(w.id, 1);
  let t = await act(request, w, {act: 'recruit', n: 5});
  expect(t.hands).toBeCloseTo(5 * 1.16 - 1, 1);   // Wisdom 2 -> +16% per click; at 5 hands one is promoted to a named apprentice
  // a huge batch right after is trimmed to what a person could click
  t = await act(request, w, {act: 'recruit', n: 1000});
  expect(t.hands).toBeLessThan(5 * 1.16 + 10);
  // beds: the yard (10) plus 10 per floor, minus named apprentices
  await rewind(w.id, 10);
  t = await act(request, w, {act: 'recruit', n: 120});
  expect(t.hands).toBeLessThanOrEqual(t.beds);
  expect(t.beds).toBe(10 + 10 - t.apprentices.length);   // named apprentices take beds too
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'recruit'})).error).toMatch(/Every bed is taken/);
});

test('building a floor costs Mana and stones; laying the last stone raises it', async ({request}) => {
  const w = await towerFor(request);
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'dungeon'})).error).toMatch(/do not know how/);
  let t = await act(request, w, {act: 'build', kind: 'kitchen'});
  expect(t.mana).toBeLessThan(1);
  expect(t.building).toMatchObject({kind: 'kitchen', done: 0});
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'library'})).error).toMatch(/One floor at a time/);
  await rewind(w.id, 1);
  t = await act(request, w, {act: 'stone', n: 200});
  expect(t.building).toBeNull();
  expect(t.floors.map(f => f.kind)).toEqual(['hearth', 'kitchen']);
  expect(t.floor_cost).toBe(64);
  const chron = await sql(`select text from wb.chronicle where kind = 'tower' order by id desc limit 1`);
  expect(chron[0].text).toBe(`In this year a Kitchen was raised upon the tower of ${w.name}.`);
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'stone'})).error).toMatch(/Nothing is being built/);
});

test('idle earnings come from staffed floors and stop at 72 hours', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set hands = 7, tea = 1, mana = 0 where wizard_id = $1`, [w.id]);
  await rewind(w.id, 60);
  let t = await tower(request, w);
  // 8 workers (7 hands + 1 named) on the Hearth, about 1 Mana a minute each at full mood (x1.2), Tea drifting down
  expect(t.mana).toBeGreaterThan(8 * 60 * 1.0);
  expect(t.mana).toBeLessThan(8 * 60 * 1.2 + 1);
  expect(t.rates.staff).toEqual([8]);
  await sql(`update wb.towers set mana = 0 where wizard_id = $1`, [w.id]);
  await rewind(w.id, 60 * 24 * 10);
  t = await tower(request, w);
  expect(t.mana).toBeLessThan(8 * 72 * 60 * 1.2 + 1);
  expect(t.tea).toBeGreaterThanOrEqual(0);
});

test('senior apprentices start recruiting at 15 hands', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  await sql(`update wb.towers set hands = 16 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(t.seniors).toBe(true);
  expect(t.rates.hands).toBeGreaterThan(0);
  await rewind(w.id, 30);
  const before = t.hands;
  t = await tower(request, w);
  expect(t.hands).toBeGreaterThan(before);
  const chron = await sql(`select text from wb.chronicle where kind = 'tower' and text like '%senior apprentices%' order by id desc limit 1`);
  expect(chron[0].text).toContain(w.name);
});

test('builders take over after three floors, and a Foreman starts floors on his own', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  await sql(`update wb.towers set hands = 29, mana = 500, lore = 100 where wizard_id = $1`, [w.id]);
  let t = await act(request, w, {act: 'build', kind: 'garden'});
  expect(t.builders).toBe(true);
  expect(t.rates.stones).toBeGreaterThan(0);
  await rewind(w.id, 120);
  t = await tower(request, w);
  expect(t.floors.map(f => f.kind)).toContain('garden');
  t = await act(request, w, {act: 'foreman'});
  expect(t.foreman).toBe(true);
  expect(t.heart).toBe(true);
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'foreman'})).error).toMatch(/already have a Foreman/);
  await sql(`update wb.towers set mana = 10000 where wizard_id = $1`, [w.id]);
  await rewind(w.id, 600);
  t = await tower(request, w);
  expect(t.floors.length).toBeGreaterThan(4);
});

test('a school runs its own floor better: Fire gets more Blades from a Forge', async ({request}) => {
  const fire = await towerFor(request, {...LOOK, school: 'fire'});
  const nature = await towerFor(request, LOOK);
  for (const w of [fire, nature]){
    await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge')`, [w.id]);
    await sql(`update wb.towers set hands = 15, tea = 1 where wizard_id = $1`, [w.id]);
  }
  const a = await tower(request, fire), b = await tower(request, nature);
  // same staff, but Fire has the affinity (x1.5) and more Might
  expect(a.rates.blades).toBeGreaterThan(b.rates.blades * 1.5);
  expect(a.affinity).toBe('forge');
});

test('anyone can watch any tower, but only act in their own', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  const t = await tower(request, a, b.id);
  expect(t.you).toBe(false);
  expect(t.name).toBe(b.name);
  // wb_act always works on the caller's own tower
  const mine = await act(request, a, {act: 'build', kind: 'kitchen'});
  expect(mine.id).toBe(a.id);
  expect((await tower(request, b)).building).toBeNull();
  const nobody = await makeWizard(request);
  expect((await rpc(request, 'wb_tower', {spell: nobody.spell})).error).toMatch(/no tower there/);
  expect((await rpc(request, 'wb_act', {spell: nobody.spell, act: 'recruit'})).error).toMatch(/Choose where your tower/);
});

test('while the towers are closed, nothing opens', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.config set value = 'false' where key = 'towers_open'`);
  expect((await rpc(request, 'wb_tower', {spell: w.spell})).error).toMatch(/not risen yet/);
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'recruit'})).error).toMatch(/not risen yet/);
  expect((await call(request, 'wb_world', {spell: w.spell})).towers_open).toBe(false);
});

test('the Wardrobe: free for 48 hours, then parts once a day and school by a Change of Heart', async ({request}) => {
  const w = await towerFor(request);
  // early on, anything goes
  let r = await call(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'fire', hat: 'crown'}});
  expect(r.look.school).toBe('fire');
  r = await call(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'seeing', hat: 'wide'}});
  expect(r.look.school).toBe('seeing');
  expect((await rpc(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, hat: 'tiara'}})).error).toMatch(/tailor does not make/);
  // after 48 hours
  await sql(`update wb.wizards set created_at = now() - interval '3 days' where id = $1`, [w.id]);
  r = await call(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'seeing', hat: 'hood'}});
  expect(r.look.hat).toBe('hood');
  expect((await rpc(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'seeing', hat: 'cone'}})).error).toMatch(/once a day/);
  expect((await rpc(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'fire', hat: 'hood'}})).error).toMatch(/unlocks once your tower runs a lane/);
  await sql(`update wb.towers set foreman = true, lore = 10 where wizard_id = $1`, [w.id]);
  expect((await rpc(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'fire', hat: 'hood'}})).error).toMatch(/costs 50 Lore/);
  await sql(`update wb.towers set lore = 60 where wizard_id = $1`, [w.id]);
  r = await call(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'fire', hat: 'hood'}});
  expect(r.look.school).toBe('fire');
  expect((await tower(request, w)).lore).toBeLessThan(11);
  expect((await rpc(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, school: 'weather', hat: 'hood'}})).error).toMatch(/once a month/);
  const chron = await sql(`select text from wb.chronicle where kind = 'heart' order by id desc limit 1`);
  expect(chron[0].text).toContain(`${w.name} forsook Seeing for Fire`);
});

test('the server and the character sheet agree on every stat', async () => {
  const { TRAITS } = await import('../../js/traits.js');
  const rows = await sql('select part, opt, might, wisdom, mending, mischief from wb.trait_stats');
  for (const r of rows){
    const s = {might: 0, wisdom: 0, mending: 0, mischief: 0, ...TRAITS[r.part][r.opt].stats};
    expect([r.part, r.opt, r.might, r.wisdom, r.mending, r.mischief]).toEqual([r.part, r.opt, s.might, s.wisdom, s.mending, s.mischief]);
  }
  expect(rows.length).toBe(Object.values(TRAITS).reduce((n, o) => n + Object.keys(o).length, 0));
});
