// The spellbook: two spells from the start, thirty more found through floors,
// and a plan of one spell per Big Bad wave.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const addFloors = async (id, kinds, from = 1) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, from + i, k]); };
const visited = (id, n) => sql(`insert into wb.visits (wizard_id, day) select $1, wb.pacific_day(now()) - g from generate_series(1, $2) g on conflict do nothing`, [id, n]);
const ageFloors = (id, days) => sql(`update wb.floors set built_at = now() - make_interval(days => $2) where wizard_id = $1`, [id, days]);
const known = t => t.spells.filter(s => s.level > 0).map(s => s.key);

test('everyone starts with Spark and Shimmer; floors, pairs and levels find the rest', async ({request}) => {
  const w = await towerFor(request);
  let t = await tower(request, w);
  expect(t.spells).toHaveLength(32);
  expect(known(t)).toEqual(['spark', 'shimmer']);
  expect(t.plan).toEqual([]);
  expect(t.plan_slots).toBe(5);
  await addFloors(w.id, ['forge', 'kitchen', 'mirrors']);
  t = await tower(request, w);
  expect(known(t)).toEqual(['spark', 'shimmer', 'decoy_goose', 'kettle_whistle']);   // one Forge is not enough for Firebolt
  await addFloors(w.id, ['forge', 'garden'], 4);
  t = await tower(request, w);
  expect(known(t)).toContain('firebolt');
  expect(known(t)).not.toContain('sudden_picnic');                                   // Kitchen + Garden at level 5
  await ageFloors(w.id, 300); await visited(w.id, 13);
  t = await tower(request, w);
  expect(known(t)).toContain('sudden_picnic');
  expect(t.spells.find(s => s.key === 'sudden_picnic').level).toBe(5);
  // the late ones: six kinds of floor all at level 20
  expect(known(t)).not.toContain('polite_request');
  await addFloors(w.id, ['library', 'bathhouse'], 6); await ageFloors(w.id, 300); await visited(w.id, 121);
  t = await tower(request, w);
  expect(known(t)).toContain('polite_request');
  expect(known(t)).not.toContain('founders_song');
});

test('a plan of five found spells, one per wave', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['forge', 'forge', 'garden', 'bathhouse']);
  let t = await call(request, 'wb_plan', {spell: w.spell, spells: ['firebolt', 'bucket_brigade', 'spark', 'firebolt', 'shimmer']});
  expect(t.plan).toEqual(['firebolt', 'bucket_brigade', 'spark', 'firebolt', 'shimmer']);
  expect((await sql('select spells from wb.plans where wizard_id = $1', [w.id]))[0].spells).toHaveLength(5);
  expect((await rpc(request, 'wb_plan', {spell: w.spell, spells: ['comet']})).error).toMatch(/not found Comet Delivery yet/);
  expect((await rpc(request, 'wb_plan', {spell: w.spell, spells: ['fireball']})).error).toMatch(/Nobody here knows that spell/);
  expect((await rpc(request, 'wb_plan', {spell: w.spell, spells: ['spark', 'spark', 'spark', 'spark', 'spark', 'spark']})).error).toMatch(/A plan has 5 spells/);
  t = await call(request, 'wb_plan', {spell: w.spell, spells: ['shimmer']});
  expect(t.plan).toEqual(['shimmer']);
  // another wizard can't see your plan or your spellbook's levels change because of it
  const other = await towerFor(request);
  const seen = await call(request, 'wb_tower', {spell: other.spell, id: w.id});
  expect(seen.you).toBe(false);
});
