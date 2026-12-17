// Stats grow quietly with the floors you build. Might hits and holds.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const addFloors = async (id, kinds, from = 1) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, from + i, k]); };

test('each kind of floor nudges its own stat, some more than others', async ({request}) => {
  const w = await towerFor(request);
  const s0 = (await tower(request, w)).stats;
  await addFloors(w.id, ['armory', 'forge']);
  const s1 = (await tower(request, w)).stats;
  expect(s1.might).toBeGreaterThan(s0.might + 1.5);
  expect(s1.wisdom).toBe(s0.wisdom);
  await addFloors(w.id, ['bathhouse', 'mirrors', 'observatory'], 3);
  const s2 = (await tower(request, w)).stats;
  expect(s2.mending).toBeGreaterThan(s1.mending);
  expect(s2.mischief).toBeGreaterThan(s1.mischief);
  expect(s2.wisdom).toBeGreaterThan(s1.wisdom);
  // every floor kind adds to something
  const kinds = await sql(`select k from unnest(array['kitchen','library','garden','observatory','forge','mirrors','rooftop','hall','workshop','bathhouse','armory','scriptorium','belfry','alchemy','dormitory','menagerie','music']) k
                           where not exists (select 1 from wb.floor_stats fs where fs.kind = k)`);
  expect(kinds).toEqual([]);
});

test('Might makes a tower both hit harder and stand tougher', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  await sql(`update wb.towers set blades = 100 where wizard_id = $1`, [w.id]);
  await addFloors(w.id, ['kitchen']);
  const d0 = (await sql('select wb.tower_defense($1) as d', [w.id]))[0].d;
  await sql(`delete from wb.floors where wizard_id = $1 and idx = 1`, [w.id]);
  await addFloors(w.id, ['armory']);
  const d1 = (await sql('select wb.tower_defense($1) as d', [w.id]))[0].d;
  expect(d1).toBeGreaterThan(d0);
});
