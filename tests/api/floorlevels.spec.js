// Floors grow with the days their wizard shows up, and floors cost more as a
// tower climbs past ten and repeats a kind.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const act = (request, w, args) => call(request, 'wb_act', {spell: w.spell, ...args});
// pretend this wizard also showed up on each of the last n days
const visited = (id, n) => sql(`insert into wb.visits (wizard_id, day) select $1, wb.pacific_day(now()) - g from generate_series(1, $2) g on conflict do nothing`, [id, n]);
const ageFloors = (id, days) => sql(`update wb.floors set built_at = now() - make_interval(days => $2) where wizard_id = $1`, [id, days]);

test('levels take longer and longer, with no top: about L^1.6 days for level L', async () => {
  const at = async d => (await sql('select wb.level_for($1) as l', [d]))[0].l;
  expect(await at(0)).toBe(1);
  expect(await at(1)).toBe(1);
  expect(await at(2)).toBe(1);
  expect(await at(3)).toBe(2);
  expect(await at(12)).toBe(4);
  expect(await at(13)).toBe(5);
  expect(await at(40)).toBe(10);
  expect(await at(121)).toBe(20);
  expect(await at(231)).toBe(30);
  expect(await at(5000)).toBeGreaterThan(200);
});

test('a floor grows with the days its wizard showed up, not with its age, and works better for it', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [w.id]);
  await sql(`update wb.towers set minions = 40, tea = 1 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect((await sql(`select count(*)::int as n from wb.visits where wizard_id = $1 and day = wb.pacific_day(now())`, [w.id]))[0].n).toBe(1);
  expect(t.floors.map(f => f.level)).toEqual([1, 1]);
  const before = t.rates.mana;
  // a month old, but its wizard never came by: still level 1
  await ageFloors(w.id, 40);
  t = await tower(request, w);
  expect(t.floors[1].level).toBe(1);
  // forty days of visits: level 10, and 18% more work from each floor
  await visited(w.id, 39);
  t = await tower(request, w);
  expect([40, 41]).toContain(t.floors[1].days);   // (the week it was built in counts from the first day of the floor)
  expect(t.floors.map(f => f.level)).toEqual([10, 10]);
  expect(t.rates.mana / before).toBeCloseTo(1.18, 2);
  // visits before a floor was raised don't count for it
  await sql(`insert into wb.floors (wizard_id, idx, kind, built_at) values ($1, 2, 'library', now())`, [w.id]);
  t = await tower(request, w);
  expect(t.floors[2].level).toBe(1);
});

test('floors double in cost up to ten, then each costs a gentler 1.3 times the last, and a repeated kind costs more', async ({request}) => {
  const cost = async n => Number((await sql('select wb.floor_cost($1) as c', [n]))[0].c);
  for (let n = 1; n <= 10; n++) expect(await cost(n)).toBe(Math.round(30 * 2 ** (n - 1)));
  expect(await cost(12)).toBe(Math.round(30 * 2 ** 9 * 1.3 ** 2));
  // the 20th floor is a few days' Mana for a tall tower, not months
  expect(await cost(19)).toBe(Math.round(30 * 2 ** 9 * 1.3 ** 9));
  expect(await cost(19)).toBeLessThan(200_000);
  expect(await cost(60)).toBeGreaterThan(2 ** 30);   // no overflow, however tall
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'kitchen')`, [w.id]);
  let t = await tower(request, w);
  expect(t.floor_cost).toBe(120);
  expect(t.kind_growth).toBe(1.6);
  // a third Kitchen: 120 x 1.6 x 1.6 = 307; a Library is still 120
  await sql(`update wb.towers set mana = 200 where wizard_id = $1`, [w.id]);
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'kitchen'})).error).toMatch(/Not enough Mana for another Kitchen/);
  t = await act(request, w, {act: 'build', kind: 'library'});
  expect(t.mana).toBeGreaterThan(79); expect(t.mana).toBeLessThan(82);
  await sql(`update wb.towers set building = null, mana = 400 where wizard_id = $1`, [w.id]);
  t = await act(request, w, {act: 'build', kind: 'kitchen'});
  expect(t.mana).toBeGreaterThan(92); expect(t.mana).toBeLessThan(95);
});

test('the Foreman pays the repeated-kind price too', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'garden'), ($1, 2, 'garden')`, [w.id]);
  await sql(`update wb.towers set foreman = true, mana = 200, queue = array['garden'] where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(t.building).toBeNull();                 // 307 for a third Garden, only 200 on hand
  await sql(`update wb.towers set mana = 310 where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.building).toMatchObject({kind: 'garden'});
  expect(t.mana).toBeLessThan(10);
});

test('floor levels come out the same counted once per tower as floor by floor', async ({request}) => {
  const w = await towerFor(request);
  for (const [i, k] of ['kitchen', 'library', 'armory', 'kitchen'].entries())
    await sql(`insert into wb.floors (wizard_id, idx, kind, built_at) values ($1, $2, $3, now() - make_interval(days => $4))`, [w.id, i + 1, k, [40, 13, 3, 0][i]]);
  await visited(w.id, 45);
  const [r] = await sql(`select wb.floor_levels($1) as fast, (select array_agg(wb.floor_level(f.wizard_id, f.built_at) order by f.idx) from wb.floors f where f.wizard_id = $1) as slow`, [w.id]);
  expect(r.fast).toEqual(r.slow);
  expect(r.fast.slice(1)).toEqual([10, 5, 2, 1]);
  const t = await tower(request, w);
  expect(t.floors.map(f => f.level)).toEqual(r.slow);
  expect(t.floors[1].days).toBe(41);
});

