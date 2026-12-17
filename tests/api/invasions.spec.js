// Drop 2: invasions. Waves come every 8 hours or so; every tower defends; anyone can pledge.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});   // one world, one wave at a time
// leave no wave in sight for the other suites
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const act = (request, w, args) => call(request, 'wb_act', {spell: w.spell, ...args});
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
// the wave on the calendar: set its foe and when it is seen and arrives (minutes from now)
const wave = async (foe, warnIn, arriveIn) => sql(`update wb.invasions set foe = $1, warned_at = now() + make_interval(mins => $2), arrives_at = now() + make_interval(mins => $3) where outcome is null`, [foe, warnIn, arriveIn]);
const threat = async () => Number((await sql(`select value #>> '{}' as v from wb.config where key = 'threat'`))[0].v);
const lastChron = async () => (await sql(`select text from wb.chronicle where kind = 'invasion' order by id desc limit 1`))[0]?.text;

test('a wave is put on the calendar about 8 hours out, and stays hidden until it is two hours away', async ({request}) => {
  const w = await towerFor(request);
  let t = await tower(request, w);
  const v = await sql(`select foe, arrives_at, warned_at from wb.invasions where outcome is null`);
  expect(v).toHaveLength(1);
  const hours = (new Date(v[0].arrives_at) - Date.now()) / 36e5;
  expect(hours).toBeGreaterThan(5.9); expect(hours).toBeLessThan(10.1);
  expect((new Date(v[0].arrives_at) - new Date(v[0].warned_at)) / 36e5).toBeCloseTo(2, 5);
  expect(t.invasion.seen).toBe(false);
  expect(t.invasion.name).toBeUndefined();
  expect(t.invasion.defense).toBe(13);   // 10, and 3 for the Hearth
  // nothing to pledge against yet
  const r = await rpc(request, 'wb_act', {spell: w.spell, act: 'pledge', n: 10});
  expect(r.error).toContain('horizon is quiet');
  // in sight: two hours out
  await wave('damp', -1, 119);
  t = await tower(request, w);
  expect(t.invasion.seen).toBe(true);
  expect(t.invasion.name).toBe('The Damp');
  expect(t.invasion.early).toBe(false);
  expect(t.invasion.defense).toBeGreaterThan(0);
  expect(t.invasion.size).toBeGreaterThan(0);
});

test('an Observatory or a Bell Tower spots the wave early', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  await wave('knights', 300, 420);
  expect((await tower(request, w)).invasion.seen).toBe(false);
  await addFloors(w.id, ['belfry']);
  const t = await tower(request, w);
  expect(t.invasion.seen).toBe(true);
  expect(t.invasion.early).toBe(true);
  expect(t.invasion.name).toBe('The Knights of Mild Inconvenience');
  await act(request, w, {act: 'pledge', n: 5});   // spotters can pledge early
});

test('pledging moves Mana into the shared Ward', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  await tower(request, a); await wave('choir', -1, 60);
  await sql(`update wb.towers set mana = 100`);
  let t = await act(request, a, {act: 'pledge', n: 40});
  expect(t.mana).toBeCloseTo(60, 0);
  expect(t.invasion.pledged).toBe(40);
  expect(t.invasion.ward).toBeCloseTo(4, 5);   // 0.1 Ward per Mana
  t = await act(request, b, {act: 'pledge', n: 1000});   // no more than you have
  expect(t.mana).toBeLessThan(1);
  expect(t.invasion.ward).toBeCloseTo(14, 0);
  const r = await rpc(request, 'wb_act', {spell: a.spell, act: 'pledge', n: 0});
  expect(r.error).toContain('Not enough Mana');
});

test('a Rout: the towers win Odd Things and Lore, the bravest is named, and the next wave is bigger', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['forge', 'armory']);
  await sql(`update wb.towers set blades = 400, mana = 200 where wizard_id = $1`, [w.id]);
  await tower(request, w); await wave('geese', -100, 30);
  await act(request, w, {act: 'pledge', n: 100});
  await sql(`update wb.invasions set arrives_at = now() - interval '1 minute' where outcome is null`);
  const t = await tower(request, w);
  expect(t.last_raid.outcome).toBe('rout');
  expect(t.last_raid.name).toBe('A Gaggle of Geese');
  expect(t.last_raid.odd).toBe(2);            // one, and one more for pledging
  expect(t.last_raid.lore).toBe(15);          // 5 a floor
  expect(t.last_raid.mana).toBeCloseTo(50, 0); // half the pledge comes back
  expect(t.last_raid.blades).toBeCloseTo(-40, 0);
  expect(t.last_raid.hero).toBe(w.name);
  expect(t.odd).toBeGreaterThanOrEqual(2);
  expect(await lastChron()).toContain(`${w.name} honked back louder`);
  expect(await threat()).toBeCloseTo(1.2, 5);
  // the next wave is already on the calendar
  const next = await sql(`select arrives_at from wb.invasions where outcome is null`);
  expect(next).toHaveLength(1);
  expect(new Date(next[0].arrives_at) > new Date()).toBe(true);
});

test('Shenanigans: the invaders win, but nothing is lost for good', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library']);
  await sql(`update wb.towers set mana = 500, blades = 10, tea = 0.8 where wizard_id = $1`, [w.id]);
  await sql(`update wb.config set value = '8' where key = 'threat'`);
  await tower(request, w); await wave('auditors', -60, -1);
  const t = await tower(request, w);
  expect(t.last_raid.outcome).toBe('shenanigans');
  expect(t.last_raid.mana).toBeCloseTo(-50, 0);   // a tenth of the Mana
  expect(t.last_raid.blades).toBeCloseTo(-2, 1);
  expect(t.tea).toBeLessThan(0.55);
  expect(t.floors.length).toBe(3);                 // no floor is ever lost
  const messy = t.floors.filter(f => f.mess);
  expect(messy).toHaveLength(1);
  expect(messy[0].idx).toBeGreaterThan(0);         // never the ground floor
  expect(messy[0].mess).toBe('stamp');
  expect(t.last_raid.mess_floor).toBe(messy[0].idx);
  // Mending tidies faster: Nature's Mending of 4 makes it about 18 hours instead of 24
  const hrs = (new Date(messy[0].mess_until) - Date.now()) / 36e5;
  expect(hrs).toBeGreaterThan(17); expect(hrs).toBeLessThan(18.6);
  expect(await lastChron()).toContain('Goblin Auditors');
  expect(await threat()).toBeCloseTo(6.8, 5);
  // once tidied, the mess is gone
  await sql(`update wb.floors set mess_until = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).floors.filter(f => f.mess)).toHaveLength(0);
});

test('a Standoff gives a little Lore; wizards who are away neither win nor lose, and defend at 30%', async ({request}) => {
  const here = await towerFor(request), away = await towerFor(request);
  await sql(`update wb.towers set mana = 300`);
  await sql(`update wb.wizards set last_seen = now() - interval '5 days' where id = $1`, [away.id]);
  await tower(request, here);
  const before = await sql(`select wb.invasion_odds(now(), 0) as o`);
  // only the active tower counts toward the size: 10 + 4 for its one floor
  expect(before[0].o.size).toBeCloseTo(14, 5);
  expect(before[0].o.power).toBeCloseTo(13 + 13*0.3, 5);   // 10 + 3 a floor each, the absent one at 30%
  await sql(`update wb.config set value = $1 where key = 'threat'`, [JSON.stringify(before[0].o.power / 14 / 1.0)]);  // evenly matched
  await sql(`update wb.wizards set last_seen = now() - interval '5 days' where id = $1`, [away.id]);
  await wave('weeds', -60, -1);
  await sql(`update wb.wizards set last_seen = now() - interval '5 days' where id = $1`, [away.id]);
  const t = await tower(request, here);
  expect(t.last_raid.outcome).toBe('standoff');
  expect(t.last_raid.lore).toBe(2);
  const raid = await sql(`select active, mana, lore from wb.raids where wizard_id = $1`, [away.id]);
  expect(raid[0]).toEqual({active: false, mana: 0, lore: 0});
  expect(await lastChron()).toContain('Weeds of Unusual Size');
});

test('a wave that arrives with nobody looking is settled by the next visit', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  await wave('dragon', -600, -480);   // arrived eight hours ago
  await sql(`update wb.towers set settled_at = now() - interval '9 hours' where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  expect(t.last_raid).not.toBeNull();
  const c = await sql(`select at from wb.chronicle where kind = 'invasion' order by id desc limit 1`);
  expect((Date.now() - new Date(c[0].at)) / 36e5).toBeCloseTo(8, 1);   // dated when it happened
  // the tower earned for the whole time, not twice and not backwards
  expect(new Date(t.at) > new Date(Date.now() - 60e3)).toBe(true);
});
