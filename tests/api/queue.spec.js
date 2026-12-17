// The Foreman's building queue: you choose what comes next, he picks only when the list is empty.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const rewind = (id, minutes) => sql(`update wb.towers set settled_at = settled_at - make_interval(mins => $2) where wizard_id = $1`, [id, minutes]);
const act = (request, w, args) => call(request, 'wb_act', {spell: w.spell, ...args});
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});

test('queueing needs a Foreman, and the queue has 3 slots', async ({request}) => {
  const w = await towerFor(request);
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'library'});
  expect(r.error).toContain('Hire one first');
  await sql(`update wb.towers set foreman = true, mana = 0 where wizard_id = $1`, [w.id]);
  let t = await act(request, w, {act: 'queue', kind: 'library'});
  expect(t.queue).toEqual(['library']);
  expect(t.queue_slots).toBe(3);
  await act(request, w, {act: 'queue', kind: 'forge'});
  t = await act(request, w, {act: 'queue', kind: 'garden'});
  expect(t.queue).toEqual(['library', 'forge', 'garden']);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'kitchen'});
  expect(r.error).toContain('clipboard is full');
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'dragon-stable'});
  expect(r.error).toContain('do not know how');
  // take the middle one out
  t = await act(request, w, {act: 'unqueue', n: 2});
  expect(t.queue).toEqual(['library', 'garden']);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'unqueue', n: 5});
  expect(r.error).toContain('not on the Foreman');
});

test('the Foreman builds from the front of the queue, then picks for himself', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set foreman = true, mana = 25 where wizard_id = $1`, [w.id]);
  // not enough Mana yet: the order waits on the list
  let t = await act(request, w, {act: 'queue', kind: 'mirrors'});
  expect(t.building).toBeNull();
  expect(t.queue).toEqual(['mirrors']);
  await act(request, w, {act: 'queue', kind: 'observatory'});
  // with Mana it starts at once, front of the queue first
  await sql(`update wb.towers set mana = 1000 where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  t = await act(request, w, {act: 'queue', kind: 'forge'});
  expect(t.building.kind).toBe('mirrors');
  expect(t.building.by).toBe('queue');
  expect(t.queue).toEqual(['observatory', 'forge']);
  // finish floors by hand: the queue drains in order
  const finish = () => sql(`update wb.towers set building = jsonb_set(building, '{done}', building->'need') where wizard_id = $1`, [w.id]);
  await finish(); await rewind(w.id, 1); t = await tower(request, w);
  expect(t.floors.map(f => f.kind)).toEqual(['hearth', 'mirrors']);
  expect(t.building.kind).toBe('observatory');
  await finish(); await rewind(w.id, 1); t = await tower(request, w);
  expect(t.building.kind).toBe('forge');
  expect(t.queue).toEqual([]);
  // empty queue: the Foreman picks (the school's floor first, Nature -> Garden)
  await finish(); await rewind(w.id, 1); t = await tower(request, w);
  expect(t.building.kind).toBe('garden');
  expect(t.building.by).toBe('foreman');
});

test('a bigger clipboard costs Lore and holds 2 more', async ({request}) => {
  const w = await towerFor(request);
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'clipboard'});
  expect(r.error).toContain('without a Foreman');
  await sql(`update wb.towers set foreman = true, lore = 10 where wizard_id = $1`, [w.id]);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'clipboard'});
  expect(r.error).toContain('30 Lore');
  await sql(`update wb.towers set lore = 1000 where wizard_id = $1`, [w.id]);
  let t = await act(request, w, {act: 'clipboard'});
  expect(t.queue_slots).toBe(5);
  expect(t.clipboard_lore).toBe(80);
  expect(t.lore).toBeCloseTo(970, 0);
  await act(request, w, {act: 'clipboard'});
  t = await act(request, w, {act: 'clipboard'});
  expect(t.queue_slots).toBe(9);
  expect(t.clipboard_lore).toBeNull();
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'clipboard'});
  expect(r.error).toContain('big as a door');
  const chron = await sql(`select text from wb.chronicle where text like '%bigger clipboard%' order by id desc limit 1`);
  expect(chron).toHaveLength(1);
});
