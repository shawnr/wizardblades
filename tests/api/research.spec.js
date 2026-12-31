// Drop 2: research. Spend Lore on upgrades, turn pages by hand, let the scribes and the Archivist take over.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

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
  expect(start.click_pages).toBe(0.25);
  let t = await act(request, w, {act: 'page', n: 40});
  expect(t.research.done).toBeCloseTo(40 * 0.25 * (1 + 0.08 * start.stats.wisdom), 1);   // a quarter page a tap, and Wisdom: +8% per point
  await rewind(w.id, 1);
  t = await act(request, w, {act: 'page', n: 40});
  expect(t.research).toBeNull();
  expect(t.levels).toEqual({cauldrons: 1});
  expect(t.rates.mana).toBeCloseTo(before * 1.1, 1);
  expect(t.upgrades.find(u => u.key === 'cauldrons')).toMatchObject({level: 1, cost: 120});
  const c = await sql(`select text from wb.chronicle where text like '%great study of Bigger Cauldrons%'`);
  expect(c).toHaveLength(1);
  const r = await rpc(request, 'wb_act', {spell: w.spell, act: 'page', n: 1});
  expect(r.error).toContain('Nothing is being researched');
});

test('scribes turn pages on their own, and wait for you when nobody has listed a study', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library'), ($1, 2, 'scriptorium')`, [w.id]);
  await sql(`update wb.towers set lore = 300, minions = 60 where wizard_id = $1`, [w.id]);
  let t = await act(request, w, {act: 'research', kind: 'quills'});
  expect(t.rates.pages).toBeGreaterThan(0.3);
  await rewind(w.id, 120);
  t = await tower(request, w);
  expect(t.levels.quills).toBe(1);
  expect(t.research).toBeNull();            // no Archivist: the scribes wait for you
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'list_study', kind: 'quills'});
  expect(r.error).toContain('Hire one first');
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'archivist'});
  expect(r.ok).toBe(true);
  t = r.body;
  expect(t.archivist).toBe(true);
  expect(t.study_queue).toEqual([]);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'archivist'});
  expect(r.error).toContain('already have an Archivist');
  // an Archivist with an empty list picks nothing, however long you are away
  await sql(`update wb.towers set lore = 1000 where wizard_id = $1`, [w.id]);
  await rewind(w.id, 600);
  t = await tower(request, w);
  expect(t.research).toBeNull();
  expect(t.upgrades.reduce((n, u) => n + u.level, 0)).toBe(1);
});

test('the Archivist works down a short reading list, paying Lore as each study starts', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.towers set archivist = true, lore = 10, minions = 60 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(t.study_slots).toBe(1);
  // not enough Lore: the study waits at the top of the list
  t = await act(request, w, {act: 'list_study', kind: 'cauldrons'});
  expect(t.research).toBeNull();
  expect(t.study_queue).toEqual(['cauldrons']);
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'list_study', kind: 'quills'});
  expect(r.error).toContain('reading list is full');
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'list_study', kind: 'nonsense'});
  expect(r.error).toContain('never heard of that');
  t = await act(request, w, {act: 'unlist_study', n: 1});
  expect(t.study_queue).toEqual([]);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'unlist_study', n: 1});
  expect(r.error).toContain('not on the Archivist');
  // with Lore it starts at once, which frees the place again
  await sql(`update wb.towers set lore = 200 where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'list_study', kind: 'quills'});
  expect(t.research).toMatchObject({key: 'quills', by: 'archivist'});
  expect(t.study_queue).toEqual([]);
  expect(t.lore).toBeCloseTo(200 - 15, 0);
  // a longer list: one more place, for Lore
  const [{e}] = await sql(`select value as e from wb.config where key = 'econ'`);
  expect(t.list_lore).toBe(e.research.list_lore[0]);
  expect(t.list_more).toBe(1);
  await sql(`update wb.towers set lore = 1000 where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'longer_list'});
  expect(t.study_slots).toBe(2);
  expect(t.list_lore).toBe(e.research.list_lore[1]);
  await sql(`update wb.towers set reading_list = $2 where wizard_id = $1`, [w.id, e.research.list_lore.length]);
  t = await tower(request, w);
  expect(t.study_slots).toBe(6); expect(t.list_lore).toBeNull();
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'longer_list'});
  expect(r.error).toContain('reaches the floor');
  await act(request, w, {act: 'list_study', kind: 'teapot'});
  t = await act(request, w, {act: 'list_study', kind: 'quills'});
  expect(t.study_queue).toEqual(['teapot', 'quills']);
  t = await act(request, w, {act: 'unlist_study', n: 1, kind: 'quills'});   // the kind wins over a stale number
  expect(t.study_queue).toEqual(['teapot']);
  t = await act(request, w, {act: 'list_study', kind: 'quills'});
  // finish the current study: the top of the list starts, and the rest waits its turn
  await sql(`update wb.towers set research = jsonb_set(research, '{done}', research->'need') where wizard_id = $1`, [w.id]);
  await rewind(w.id, 1);
  t = await tower(request, w);
  expect(t.levels.quills).toBe(1);
  expect(t.research.key).toBe('teapot');
  expect(t.study_queue).toEqual(['quills']);
  const chron = await sql(`select text from wb.chronicle where text like '%longer reading list%' and wizard_id = $1`, [w.id]);
  expect(chron).toHaveLength(1);
});

test('a study cannot be listed past its last level, counting the one being read', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  const [{max}] = await sql(`select max from wb.upgrades where key = 'quills'`);
  await sql(`update wb.towers set archivist = true, reading_list = 1, lore = 0, levels = jsonb_build_object('quills', $2::int - 2) where wizard_id = $1`, [w.id, max]);
  let t = await act(request, w, {act: 'list_study', kind: 'quills'});
  t = await act(request, w, {act: 'list_study', kind: 'quills'});
  expect(t.study_queue).toEqual(['quills', 'quills']);
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'list_study', kind: 'quills'});
  expect(r.error).toContain('as good as it gets once the list is read');
  // a study that reached its last level some other way comes off the list when its turn comes
  await sql(`update wb.towers set levels = jsonb_build_object('quills', $2::int), lore = 1000 where wizard_id = $1`, [w.id, max]);
  await rewind(w.id, 1);
  t = await tower(request, w);
  expect(t.research).toBeNull();
  expect(t.study_queue).toEqual([]);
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
  expect(b.rates.drink).toBeCloseTo(a.rates.drink * 0.4, 2);   // the tower drinks 15% less a level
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
  await sql(`update wb.towers set levels = '{"spyglass": 1}' where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).attacks).toHaveLength(1);
  await sql('delete from wb.invasions');
});

test('later levels cost far more Lore and take far longer, and finished ones are kept', async ({request}) => {
  const rows = await sql(`select wb.research_cost(l) as cost, wb.research_pages(l) as pages from generate_series(0, 4) l`);
  expect(rows.map(r => r.cost)).toEqual([15, 120, 960, 7680, 61440]);
  expect(rows.map(r => r.pages)).toEqual([20, 70, 245, 858, 3001]);
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.towers set lore = 61000, levels = '{"quills": 4}' where wizard_id = $1`, [w.id]);
  const r = await rpc(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'quills'});
  expect(r.error).toContain('costs 61440 Lore');
  await sql(`update wb.towers set lore = 62000 where wizard_id = $1`, [w.id]);
  let t = await act(request, w, {act: 'research', kind: 'quills'});
  expect(t.levels.quills).toBe(4);
  expect(t.research).toMatchObject({key: 'quills', need: 3001});
  // a minute of solid tapping barely dents it
  await rewind(w.id, 1);
  for (let i = 0; i < 3; i++){
    await sql(`update wb.towers set click_at = now() - interval '20 seconds' where wizard_id = $1`, [w.id]);
    t = await act(request, w, {act: 'page', n: 120});
  }
  expect(t.research.done).toBeGreaterThan(360 * 0.25);
  expect(t.research.done / t.research.need).toBeLessThan(0.1);
  // a study begun before the change keeps the length it started with
  await sql(`update wb.towers set research = '{"key": "quills", "need": 101, "done": 100.9, "by": "you"}', click_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'page', n: 1});
  expect(t.levels.quills).toBe(5);
});
