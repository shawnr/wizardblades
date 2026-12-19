// More floors: nine new kinds that unlock as the tower grows, each with its own work.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const NEW = ['workshop', 'bathhouse', 'armory', 'scriptorium', 'belfry', 'alchemy', 'tearoom', 'dormitory', 'menagerie', 'music'];
// and the late floors (tests/api/latefloors.spec.js)
const LATE = ['nooks', 'gameroom', 'sauna', 'gym', 'laundry', 'pantry', 'jokeshop', 'lostfound', 'gallery', 'ballroom', 'hatroom', 'trophy', 'owlery', 'maze'];

test('new floors unlock as the tower grows', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set mana = 100000 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(Object.keys(t.unlocks).sort()).toEqual([...NEW, ...LATE].sort());
  let r = await rpc(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'workshop'});
  expect(r.error).toContain('need 3 floors');
  expect(r.error).toContain("Tinker's Workshop");
  await addFloors(w.id, ['kitchen', 'library']);
  t = await call(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'workshop'});
  expect(t.building.kind).toBe('workshop');
  // queued floors count toward the height: with a Foreman you can plan ahead
  await sql(`update wb.towers set foreman = true, clipboard = 3 where wizard_id = $1`, [w.id]);
  r = await rpc(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'scriptorium'});
  expect(r.error).toContain('need 5 floors');
  await call(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'armory'});   // 3 built + 1 building = 4
  t = await call(request, 'wb_act', {spell: w.spell, act: 'queue', kind: 'scriptorium'});   // + 1 queued = 5
  expect(t.queue).toEqual(['armory', 'scriptorium']);
});

test('each new floor does its own work', async ({request}) => {
  const w = await towerFor(request);
  const base = ['kitchen', 'library', 'garden'];
  await addFloors(w.id, base);
  await sql(`update wb.towers set minions = 400, tea = 0.5, conjuring = true where wizard_id = $1`, [w.id]);
  const before = (await tower(request, w)).rates;
  await sql(`delete from wb.floors where wizard_id = $1 and idx > 0`, [w.id]);
  await addFloors(w.id, [...base, ...NEW]);
  const t = await tower(request, w), r = t.rates;
  expect(t.floors.map(f => f.kind)).toEqual(['hearth', ...base, ...NEW]);
  // every floor is staffed, so the extras show up in the rates
  expect(r.lore).toBeGreaterThan(before.lore * 1.5);   // Scriptorium
  expect(r.blades).toBeGreaterThan(0);                  // Armory
  expect(r.odd).toBeGreaterThan(0);                     // Alchemy Lab, Menagerie
  expect(r.brew).toBeGreaterThan(before.brew);          // Bell Tower, Tea Room
  expect(r.drink).toBeLessThan(before.drink);           // the Bathhouse calms everyone's thirst
  expect(r.minions).toBeGreaterThan(before.minions);    // Dormitory
  expect(r.mood).toBeGreaterThan(before.mood);          // Music Room
  expect(r.tinker).toBeGreaterThan(1.3);                // Workshop
  // the names show up in the chronicle when one is raised
  const name = await sql(`select wb.floor_name('belfry') as n`);
  expect(name[0].n).toBe('Bell Tower');
});

test('a Workshop makes the builders faster', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library', 'garden']);
  await sql(`update wb.towers set minions = 200, mana = 100000 where wizard_id = $1`, [w.id]);
  let t = await call(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'forge'});
  const slow = t.rates.stones;
  await sql(`update wb.towers set building = null where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 4, 'workshop')`, [w.id]);
  await sql(`update wb.towers set minions = 225 where wizard_id = $1`, [w.id]);   // same idle crowd: the new floor takes 20 + its nooks
  t = await call(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'forge'});
  expect(t.rates.tinker).toBeCloseTo(1.4, 1);
  expect(t.rates.stones).toBeGreaterThan(slow);
});

test('the Foreman picks new floors once the old ones are built', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['garden', 'kitchen', 'library', 'hall', 'observatory']);
  await sql(`update wb.towers set foreman = true, mana = 100000 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(t.next_floor).toBe('workshop');
  await sql(`update wb.towers set building = null where wizard_id = $1`, [w.id]);
  const picks = await sql(`select wb.next_floor(array['hearth','kitchen','library','garden'], 'hedge') as a,
                                  wb.next_floor(array['hearth'], 'fire') as b`);
  expect(picks[0].a).toBe('hall');
  expect(picks[0].b).toBe('forge');
});
