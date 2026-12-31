// Mana hires extra builders: a share of the floor's stones on the spot, dearer with every crew until midnight Pacific.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
async function builder(request, floors = 4){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (let i = 1; i < floors; i++) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, 'kitchen')`, [w.id, i]);
  await sql(`update wb.towers set mana = 1000000, minions = 100, settled_at = now(), building = '{"kind": "library", "need": 1000, "done": 0, "by": "you"}' where wizard_id = $1`, [w.id]);
  return w;
}
const hire = (request, w, n) => rpc(request, 'wb_act', {spell: w.spell, act: 'crew', n});

test('a crew lays a tenth of the floor for an hour of Mana, and each one after costs half as much again', async ({request}) => {
  const w = await builder(request), t = await tower(request, w), hour = t.rates.mana*60;
  expect(t.crew).toMatchObject({stones: 100, hired: 0});
  expect(t.crew.mana).toBeGreaterThan(hour*.9); expect(t.crew.mana).toBeLessThan(hour*1.1);
  expect(Number(t.crew.mana).toPrecision(2)*1).toBe(t.crew.mana);   // a round number
  const r = await hire(request, w, t.crew.mana);
  expect(r.ok, r.error).toBe(true);
  expect(r.body.building.done).toBeGreaterThanOrEqual(100); expect(r.body.building.done).toBeLessThan(105);
  expect(t.mana - r.body.mana).toBeGreaterThan(t.crew.mana - 100); expect(t.mana - r.body.mana).toBeLessThan(t.crew.mana + 1);
  expect(r.body.crew.hired).toBe(1);
  expect(r.body.crew.mana/t.crew.mana).toBeGreaterThan(1.35); expect(r.body.crew.mana/t.crew.mana).toBeLessThan(1.65);
  // a new day, and they have forgotten
  await sql(`update wb.towers set hired_day = hired_day - 1, hired = 9 where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).crew).toMatchObject({hired: 0});
});

test('the last crew finishes the floor and lays no more than is left', async ({request}) => {
  const w = await builder(request);
  await sql(`update wb.towers set building = jsonb_set(building, '{done}', '970') where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  expect(t.crew.stones).toBeLessThanOrEqual(30);
  const {body} = await hire(request, w, t.crew.mana);
  expect(body.building).toBeNull(); expect(body.crew).toBeNull();
  expect(body.floors.map(f => f.kind)).toContain('library');
});

test('no crew without a floor going up, a tower tall enough, the Mana, or the price they were shown', async ({request}) => {
  const w = await builder(request), {crew} = await tower(request, w);
  expect((await hire(request, w, 1)).error).toContain('The crew wants');   // the price went up since they looked
  await sql('update wb.towers set mana = 1 where wizard_id = $1', [w.id]);
  expect((await hire(request, w, crew.mana)).error).toContain('This crew wants');
  await sql('update wb.towers set building = null where wizard_id = $1', [w.id]);
  expect((await hire(request, w, crew.mana)).error).toContain('Nothing is being built');
  const small = await builder(request, 2);
  expect((await tower(request, small)).crew).toBeNull();
  expect((await hire(request, small, 1000)).error).toContain('No crew will climb');
  // a guest sees no price
  expect((await call(request, 'wb_tower', {spell: small.spell, id: w.id})).crew).toBeNull();
});
