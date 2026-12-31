// The Foreman's building queue: you choose what comes next, and with nothing on the list the builders wait.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const rewind = (id, minutes) => sql(`update wb.towers set settled_at = settled_at - make_interval(mins => $2) where wizard_id = $1`, [id, minutes]);
const act = (request, w, args) => call(request, 'wb_act', {spell: w.spell, ...args});
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});

test('queueing needs a Foreman, and the list starts with 1 place', async ({request}) => {
  const w = await towerFor(request);
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'library'});
  expect(r.error).toContain('Hire one first');
  await sql(`update wb.towers set foreman = true, mana = 0 where wizard_id = $1`, [w.id]);
  let t = await act(request, w, {act: 'queue', kind: 'library'});
  expect(t.queue).toEqual(['library']);
  expect(t.queue_slots).toBe(1);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'kitchen'});
  expect(r.error).toContain('clipboard is full');
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'dragon-stable'});
  expect(r.error).toContain('do not know how');
  t = await act(request, w, {act: 'unqueue', n: 1});
  expect(t.queue).toEqual([]);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'unqueue', n: 1});
  expect(r.error).toContain('not on the Foreman');
});

test('the Foreman builds from the list in order, and the builders wait when it is empty', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set foreman = true, clipboard = 1, mana = 25 where wizard_id = $1`, [w.id]);
  // not enough Mana yet: the order waits on the list
  let t = await act(request, w, {act: 'queue', kind: 'mirrors'});
  expect(t.building).toBeNull();
  expect(t.queue).toEqual(['mirrors']);
  // with Mana it starts at once, which frees a place on the list
  await sql(`update wb.towers set mana = 1000 where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'queue', kind: 'observatory'});
  expect(t.building.kind).toBe('mirrors');
  expect(t.building.by).toBe('queue');
  expect(t.queue).toEqual(['observatory']);
  t = await act(request, w, {act: 'queue', kind: 'forge'});
  expect(t.queue).toEqual(['observatory', 'forge']);
  // a page that still shows the old list takes off the floor it named, not whatever moved into its place
  t = await act(request, w, {act: 'unqueue', n: 2, kind: 'observatory'});
  expect(t.queue).toEqual(['forge']);
  t = await act(request, w, {act: 'queue', kind: 'observatory'});
  t = await act(request, w, {act: 'unqueue', n: 1, kind: 'observatory'});
  expect(t.queue).toEqual(['forge']);
  t = await act(request, w, {act: 'unqueue', n: 1, kind: 'garden'}).catch(e => e.message);
  expect(t).toContain('not on the Foreman');
  t = await act(request, w, {act: 'queue', kind: 'observatory'});
  await act(request, w, {act: 'unqueue', n: 1});
  t = await act(request, w, {act: 'queue', kind: 'forge'});
  expect(t.queue).toEqual(['observatory', 'forge']);
  const finish = () => sql(`update wb.towers set building = jsonb_set(building, '{done}', building->'need') where wizard_id = $1`, [w.id]);
  await finish(); await rewind(w.id, 1); t = await tower(request, w);
  expect(t.floors.map(f => f.kind)).toEqual(['hearth', 'mirrors']);
  expect(t.building.kind).toBe('observatory');
  await finish(); await rewind(w.id, 1); t = await tower(request, w);
  expect(t.building.kind).toBe('forge');
  expect(t.queue).toEqual([]);
  // empty list: nobody picks a floor for you, even after a long while with plenty of Mana
  await finish(); await rewind(w.id, 600); t = await tower(request, w);
  expect(t.floors.map(f => f.kind)).toEqual(['hearth', 'mirrors', 'observatory', 'forge']);
  expect(t.building).toBeNull();
  expect(t.mana).toBeGreaterThan(500);
});

test('each bigger clipboard costs more Lore and adds a place, up to six', async ({request}) => {
  const w = await towerFor(request);
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'clipboard'});
  expect(r.error).toContain('without a Foreman');
  await sql(`update wb.towers set foreman = true, lore = 10 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  const [{e}] = await sql(`select value as e from wb.config where key = 'econ'`);
  expect(t.clipboard_lore).toBe(e.clipboard_lore[0]);
  expect(t.clipboard_lore).toBeGreaterThan(30);   // dearer than the old first clipboard
  expect(t.clipboard_more).toBe(1);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'clipboard'});
  expect(r.error).toContain(`${e.clipboard_lore[0]} Lore`);
  await sql(`update wb.towers set lore = 1000 where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'clipboard'});
  expect(t.queue_slots).toBe(2);
  expect(t.clipboard_lore).toBe(e.clipboard_lore[1]);
  expect(t.lore).toBeCloseTo(1000 - e.clipboard_lore[0], 0);
  for (let i = 1; i < e.clipboard_lore.length; i++){
    expect(e.clipboard_lore[i]).toBeGreaterThan(e.clipboard_lore[i - 1]);
    await sql(`update wb.towers set lore = $2 where wizard_id = $1`, [w.id, e.clipboard_lore[i] + 1]);
    t = await act(request, w, {act: 'clipboard'});
  }
  expect(t.queue_slots).toBe(6); expect(t.clipboard_lore).toBeNull();
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'clipboard'});
  expect(r.error).toContain('big as a door');
  const chron = await sql(`select text from wb.chronicle where text like '%bigger clipboard%' and wizard_id = $1`, [w.id]);
  expect(chron).toHaveLength(e.clipboard_lore.length);
  // six floors on the list, and nothing ever gets on it by itself
  await sql(`update wb.towers set mana = 0 where wizard_id = $1`, [w.id]);
  for (const k of ['kitchen', 'library', 'garden', 'hall', 'forge', 'kitchen']) t = await act(request, w, {act: 'queue', kind: k});
  expect(t.queue).toEqual(['kitchen', 'library', 'garden', 'hall', 'forge', 'kitchen']);
});

test('the hands-on migration trims long lists and refunds the extra clipboards', async ({request}) => {
  // replay the migration's tidy-up on towers set up the old way (3 clipboards and a long list, or none)
  const big = await towerFor(request), small = await towerFor(request);
  await sql(`update wb.towers set foreman = true, clipboard = 3, lore = 5, queue = '{library,forge,garden,mirrors}',
    building = '{"kind": "kitchen", "need": 50, "done": 10, "by": "foreman"}' where wizard_id = $1`, [big.id]);
  await sql(`update wb.towers set foreman = true, clipboard = 0, lore = 5, queue = '{library}' where wizard_id = $1`, [small.id]);
  const file = readFileSync(new URL('../../supabase/migrations/20261220063000_hands_on_queues.sql', import.meta.url), 'utf8');
  const tidy = file.slice(file.indexOf('with old as'), file.indexOf('from fixed f join wb.wizards w on w.id = f.wizard_id;') + 52);
  await sql(tidy);
  const [b] = await sql(`select clipboard, lore, queue, building from wb.towers where wizard_id = $1`, [big.id]);
  expect(b.clipboard).toBe(1);
  expect(b.queue).toEqual(['library', 'forge']);
  expect(b.lore).toBeCloseTo(285, 3);                  // 80 + 200 back for the two clipboards past the first
  expect(b.building.kind).toBe('kitchen');            // the floor being built carries on
  const [s] = await sql(`select clipboard, lore, queue from wb.towers where wizard_id = $1`, [small.id]);
  expect(s).toEqual({clipboard: 0, lore: 5, queue: ['library']});
  const notes = await sql(`select wizard_id, text from wb.chronicle where text like '%smaller clipboard%'`);
  expect(notes).toHaveLength(1);
  expect(notes[0].wizard_id).toBe(big.id);
  expect(notes[0].text).toContain('gave back 280 Lore');
  expect(notes[0].text).toContain('crossed off');
});

test('taking a floor off the list also takes off one that was only tall enough because of it', async ({request}) => {
  const w = await towerFor(request);
  // two floors standing, a Kitchen going up: the Workshop (3 floors) may queue behind a Library
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [w.id]);
  await sql(`update wb.towers set foreman = true, clipboard = 1, mana = 0, building = '{"kind": "garden", "need": 50, "done": 0, "by": "you"}' where wizard_id = $1`, [w.id]);
  await act(request, w, {act: 'queue', kind: 'library'});
  let t = await act(request, w, {act: 'queue', kind: 'workshop'});
  expect(t.queue).toEqual(['library', 'workshop']);
  t = await act(request, w, {act: 'unqueue', n: 1, kind: 'library'});
  expect(t.queue).toEqual(['workshop']);   // 2 floors + 1 building = 3: still fine
  await act(request, w, {act: 'queue', kind: 'library'});
  await sql(`update wb.towers set building = null where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'unqueue', n: 2, kind: 'library'});
  expect(t.queue).toEqual([]);             // 2 floors and nothing building: the Workshop is too tall now
});

