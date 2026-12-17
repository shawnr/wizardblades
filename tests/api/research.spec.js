// Drop 2: research. Spend Lore on upgrades, turn pages by hand, let the scribes and the Archivist take over.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const act = (request, w, args) => call(request, 'wb_act', {spell: w.spell, ...args});
const rewind = (id, minutes) => sql(`update wb.towers set settled_at = settled_at - make_interval(mins => $2), click_at = click_at - make_interval(mins => $2) where wizard_id = $1`, [id, minutes]);

test('research needs a Library and Lore, and one study at a time', async ({request}) => {
  const w = await towerFor(request);
  let t = await tower(request, w);
  expect(t.can_research).toBe(false);
  expect(t.upgrades.map(u => u.key)).toEqual(['quills', 'cauldrons', 'knack', 'teapot', 'scaffolds', 'whetstones', 'charms', 'spyglass']);
  expect(t.upgrades[0]).toMatchObject({name: 'Sharper Quills', level: 0, cost: 15, max: 5});
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'quills'});
  expect(r.error).toContain('needs a Library');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.towers set lore = 10 where wizard_id = $1`, [w.id]);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'quills'});
  expect(r.error).toContain('costs 15 Lore');
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'telepathy'});
  expect(r.error).toContain('never heard of that');
  await sql(`update wb.towers set lore = 100 where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'research', kind: 'quills'});
  expect(t.research).toMatchObject({key: 'quills', need: 20, done: 0});
  expect(t.lore).toBeCloseTo(85, 0);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'cauldrons'});
  expect(r.error).toContain('One book at a time');
});

test('turning pages by hand finishes a study and raises the upgrade a level', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.towers set lore = 100 where wizard_id = $1`, [w.id]);
  await act(request, w, {act: 'research', kind: 'cauldrons'});
  const start = await tower(request, w);
  const before = start.rates.mana;
  await rewind(w.id, 1);
  let t = await act(request, w, {act: 'page', n: 10});
  expect(t.research.done).toBeCloseTo(10 * (1 + 0.08 * start.stats.wisdom), 1);   // Wisdom: +8% a page per point
  await rewind(w.id, 1);
  t = await act(request, w, {act: 'page', n: 10});
  expect(t.research).toBeNull();
  expect(t.levels).toEqual({cauldrons: 1});
  expect(t.rates.mana).toBeCloseTo(before * 1.1, 1);
  expect(t.upgrades.find(u => u.key === 'cauldrons')).toMatchObject({level: 1, cost: 26});
  const c = await sql(`select text from wb.chronicle where text like '%great study of Bigger Cauldrons%'`);
  expect(c).toHaveLength(1);
  const r = await rpc(request, 'wb_act', {spell: w.spell, act: 'page', n: 1});
  expect(r.error).toContain('Nothing is being researched');
});

test('scribes turn pages on their own, and the Archivist starts the next study', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library'), ($1, 2, 'scriptorium')`, [w.id]);
  await sql(`update wb.towers set lore = 300, minions = 60 where wizard_id = $1`, [w.id]);
  let t = await act(request, w, {act: 'research', kind: 'quills'});
  expect(t.rates.pages).toBeGreaterThan(0.3);
  await rewind(w.id, 120);
  t = await tower(request, w);
  expect(t.levels.quills).toBe(1);
  expect(t.research).toBeNull();            // no Archivist: the scribes wait for you
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'archivist'});
  expect(r.ok).toBe(true);
  t = r.body;
  expect(t.archivist).toBe(true);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'archivist'});
  expect(r.error).toContain('already have an Archivist');
  await sql(`update wb.towers set lore = 1000 where wizard_id = $1`, [w.id]);
  await rewind(w.id, 600);
  t = await tower(request, w);
  // the Archivist goes for the lowest level first, so the upgrades rise evenly
  const lv = t.upgrades.map(u => u.level);
  expect(Math.min(...lv)).toBeGreaterThanOrEqual(1);
  expect(Math.max(...lv) - Math.min(...lv)).toBeLessThanOrEqual(1);
});

test('upgrades do what they say', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library'), ($1, 2, 'forge'), ($1, 3, 'mirrors')`, [w.id]);
  await sql(`update wb.towers set minions = 80, blades = 100, tea = 0.5, click_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  const a = await tower(request, w);
  const d0 = (await sql(`select wb.tower_defense($1) as d`, [w.id]))[0].d;
  await sql(`update wb.towers set levels = '{"quills": 2, "charms": 1, "teapot": 4, "whetstones": 5, "knack": 4}' where wizard_id = $1`, [w.id]);
  const b = await tower(request, w);
  expect(b.rates.lore).toBeCloseTo(a.rates.lore * 1.2, 3);
  expect(b.rates.odd).toBeCloseTo(a.rates.odd * 1.15, 4);
  expect(b.rates.tea).toBeGreaterThan(a.rates.tea);   // tea no longer goes cold at all at teapot 4
  const d1 = (await sql(`select wb.tower_defense($1) as d`, [w.id]))[0].d;
  expect(d1).toBeGreaterThan(d0 + 25);
  // The Knack: one tap conjures twice as much
  const m0 = b.minions;
  const c = await act(request, w, {act: 'conjure', n: 1});
  expect(c.minions - m0).toBeCloseTo(0.25 * 2 * (1 + 0.08 * b.stats.wisdom), 2);
});

test('the Long Spyglass sees bands sooner', async ({request}) => {
  const w = await towerFor(request);
  const other = await towerFor(request);
  await sql('delete from wb.invasions');
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() + interval '90 minutes', now() + interval '120 minutes', array[$1::uuid], 0, 0)`, [other.id]);
  expect((await tower(request, w)).attacks).toHaveLength(0);
  await sql(`update wb.towers set levels = '{"spyglass": 2}' where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).attacks).toHaveLength(1);
  await sql('delete from wb.invasions');
});
