// Fixes from the whole-game review of 20 December: a wizard who leaves mid-battle can't break the
// clock, drills stay out of real pledges, the door counts per wizard, the thank-you needs real help,
// and pledges nudge the cached odds.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers();
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql('delete from wb.odds_cache');
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});
test.afterAll(async () => {
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql('delete from wb.odds_cache');
  await sql(`update wb.config set value = 'null' where key = 'clock_at'`);
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});

async function towerFor(request, spot = freeSpot()){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...spot});
  return w;
}
async function band(targets, arriveIn = 29){
  await sql('delete from wb.invasions');
  return (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
    select 'geese', now() - interval '1 minute', now() + make_interval(mins => $1), $2::uuid[], t.x, t.y, 1
    from wb.towers t where t.wizard_id = ($2::uuid[])[1] returning *`, [arriveIn, targets]))[0];
}

test('a wizard who forgets themselves while a shared band comes: the band goes on for the others, and nothing breaks', async ({request}) => {
  const a = await towerFor(request, {x: 400, y: 400}), b = await towerFor(request, {x: 540, y: 400});
  const v = await band([a.id, b.id]);
  await call(request, 'wb_forget', {spell: b.spell, name: b.name});
  await sql('delete from wb.odds_cache');
  // the clock keeps ticking and every page still loads
  await sql('select wb.clock_tick()');
  await sql(`update wb.config set value = 'null' where key = 'clock_at'`);
  const t = await call(request, 'wb_tower', {spell: a.spell});
  expect(t.attacks.length).toBeGreaterThan(0);
  const [left] = await sql('select targets from wb.invasions where id = $1', [v.id]);
  expect(left.targets).toEqual([a.id]);
  // and a gone tower scares nobody
  expect(Number((await sql('select wb.tower_scare($1) as s', [b.id]))[0].s)).toBe(0);
});

test("one battle that can't be settled doesn't stop the clock", async ({request}) => {
  const a = await towerFor(request, {x: 400, y: 400}), b = await towerFor(request, {x: 940, y: 400});
  const v = await band([a.id], 5);
  const [w] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '20 minutes', now(), array[$1::uuid], 940, 400) returning id`, [b.id]);
  // the first band can't be settled: writing its raid fails
  await sql(`update wb.invasions set arrives_at = now() - interval '1 minute' where id = $1`, [v.id]);
  await sql(`create function wb.test_no_raids() returns trigger language plpgsql as $$ begin raise exception 'broken'; end $$`);
  await sql(`create trigger test_no_raids before insert on wb.raids for each row when (new.invasion_id = ${Number(v.id)}) execute function wb.test_no_raids()`);
  try {
    await sql('select wb.invasion_tick(true)');
    // the clock went on: the band behind it was settled, and the broken one waits
    const done = Object.fromEntries((await sql('select id, outcome from wb.invasions where id = any($1)', [[v.id, w.id]])).map(r => [r.id, r.outcome]));
    expect(done[v.id]).toBeNull();
    expect(done[w.id]).not.toBeNull();
  } finally {
    await sql('drop trigger test_no_raids on wb.raids'); await sql('drop function wb.test_no_raids()');
    await sql('delete from wb.invasions');
  }
});

test("a Big Bad pledge never lands on the founder's drill", async ({request}) => {
  const founder = await towerFor(request), w = await towerFor(request);
  await sql(`insert into wb.bigbads (variant, forecast_at, arrives_at, drill, drill_by)
    values ((select key from wb.bigbad_variants limit 1), now(), now() + interval '2 hours', true, $1)`, [founder.id]);
  await sql('update wb.towers set mana = 500 where wizard_id = $1', [w.id]);
  // the drill doesn't stop the real Big Bad being forecast, and the pledge goes to the real one
  await sql(`update wb.config set value = 'null' where key = 'clock_at'`);
  await call(request, 'wb_act', {spell: w.spell, act: 'pledge', n: 100});
  const real = await sql('select id from wb.bigbads where not drill and outcome is null');
  expect(real).toHaveLength(1);
  const p = await sql('select bigbad_id from wb.bigbad_pledges where wizard_id = $1', [w.id]);
  expect(p.map(r => r.bigbad_id)).toEqual([real[0].id]);
});

test('a pledge nudges the cached Big Bad odds instead of throwing them away', async () => {
  const [b] = await sql(`insert into wb.bigbads (variant, forecast_at, arrives_at) values ((select key from wb.bigbad_variants limit 1), now(), now() + interval '2 days') returning id`);
  await sql(`insert into wb.odds_cache (kind, id, odds) values ('bigbad', $1, '{"size": 100, "power": 50, "ratio": 0.5}')`, [b.id]);
  await sql('update wb.bigbads set ward = ward + 30 where id = $1', [b.id]);
  const [c] = await sql(`select odds from wb.odds_cache where kind = 'bigbad' and id = $1`, [b.id]);
  expect(c.odds.power).toBeCloseTo(80, 5);
  expect(c.odds.ratio).toBeCloseTo(0.8, 5);
});

test('the same stale wrong spell, asked again and again, counts once; a good spell from that house still opens', async ({request}) => {
  const w = await towerFor(request), ip = '10.77.0.1';
  for (let i = 0; i < 25; i++) expect((await rpc(request, 'wb_tower', {spell: 'old stale spell here'}, ip)).error).toMatch(/opens no door/);
  expect((await rpc(request, 'wb_tower', {spell: w.spell}, ip)).ok).toBe(true);
  // twenty different wrong spells still shut the door on that address
  for (let i = 0; i < 20; i++) await rpc(request, 'wb_tower', {spell: `guess number ${i} here`}, ip);
  expect((await rpc(request, 'wb_tower', {spell: w.spell}, ip)).error).toMatch(/Too many wrong spells/);
});

test('the door counts calls per wizard: one busy wizard does not shut out the rest of the house', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request), ip = '10.77.0.2';
  await sql(`insert into wb.limits (who, action, slot, n) values ($1, 'spell', wb.limit_slot(interval '1 hour'), 3000) on conflict (action, who, slot) do update set n = 3000`, [a.id]);
  expect((await rpc(request, 'wb_tower', {spell: a.spell}, ip)).error).toMatch(/resting/);
  expect((await rpc(request, 'wb_tower', {spell: b.spell}, ip)).ok).toBe(true);
});

test('IPv6 callers count by their /64', async () => {
  const rows = await sql(`select wb.ip_key('2001:db8:1:2:aaaa::1') as a, wb.ip_key('2001:db8:1:2:bbbb::9') as b, wb.ip_key('203.0.113.5') as c, wb.ip_key('local') as d`);
  expect(rows[0].a).toBe(rows[0].b);
  expect(rows[0].a).toBe('2001:db8:1:2::/64');
  expect(rows[0].c).toBe('203.0.113.5');
  expect(rows[0].d).toBe('local');
});

test('the thank-you Odd Thing after a Rout goes to anyone from another tower who helped, and never for helping yourself', async ({request}) => {
  const near = await towerFor(request, {x: 400, y: 400}), tiny = await towerFor(request, {x: 1240, y: 590}), real = await towerFor(request, {x: 1160, y: 300});
  const v = await band([near.id]);
  await sql('update wb.towers set mana = 2000, odd = 0 where wizard_id = any($1::uuid[])', [[near.id, tiny.id, real.id]]);
  await call(request, 'wb_help', {spell: real.spell, attack: v.id, mana: 1000});
  await call(request, 'wb_help', {spell: near.spell, attack: v.id, mana: 50});
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  await sql('select wb.invasion_tick(true)');
  const [done] = await sql('select outcome from wb.invasions where id = $1', [v.id]);
  expect(done.outcome).toBe('rout');
  const odd = Object.fromEntries((await sql('select wizard_id, odd from wb.towers where wizard_id = any($1::uuid[])', [[tiny.id, real.id]])).map(r => [r.wizard_id, Number(r.odd)]));
  expect(odd[tiny.id]).toBe(0);   // sent nothing
  expect(odd[real.id]).toBeGreaterThanOrEqual(1);
});

test('standing and the map read stats the clock cached; your own are always fresh', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  await sql(`insert into wb.stat_cache (wizard_id, st) values ($1, '{"might": 999, "wisdom": 0, "mending": 0, "mischief": 0}')`, [b.id]);
  const t = await call(request, 'wb_tower', {spell: a.spell});
  expect(t.standing.place).toBe(2);
  // stale entries are ignored
  await sql(`update wb.stat_cache set at = now() - interval '1 hour' where wizard_id = $1`, [b.id]);
  expect((await call(request, 'wb_tower', {spell: a.spell})).standing.place).toBe(1);
  await sql('select wb.refresh_stats()');
  expect(Number((await sql('select count(*) as n from wb.stat_cache'))[0].n)).toBe(2);
});
