// Battles in four rounds (Wisdom, Mischief, Might, Mending), with a little luck.
// Everyone shares the outcome; bigger towers feel it more. Every stat helps
// against the Big Bad, and the wise read more of its forecast.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot, LOOK } from '../helpers.js';

const WISE = {school: 'seeing', hat: 'cone', beard: 'long', robe: 'slim', staff: 'crystal'};   // Wisdom 7

test.describe.configure({mode: 'serial'});
test.afterAll(async () => {
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');
  await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`);
  await sql(`update wb.config set value = value || '{"luck": 0.1, "bb_stat_other": 0.03}' where key = 'econ'`);
});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');

  await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`);
});

async function towerFor(request, look = LOOK){
  const w = await makeWizard(request, undefined, look);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const addFloors = async (id, kinds, from = 1) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, from + i, k]); };
async function band(targets, luck){
  await sql('delete from wb.invasions');
  return (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
    select 'geese', now() - interval '40 minutes', now() - interval '1 second', $1::uuid[], t.x, t.y, coalesce($2, wb.roll_attack_luck()) from wb.towers t where t.wizard_id = ($1::uuid[])[1] returning *`,
    [targets, luck ?? null]))[0];
}
const outcome = async (id) => (await sql('select outcome from wb.invasions where id = $1', [id]))[0].outcome;

test('every band and every Big Bad gets its luck when it is put on the calendar: a band within 30% either way, a Big Bad within 5%', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);   // the tick schedules a band and a Big Bad
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  const rolls = await sql(`select luck, $1::float k from wb.invasions union all select luck, $2::float k from wb.bigbads`, [e.attack_luck, e.luck / 2]);
  expect(rolls.length).toBeGreaterThanOrEqual(2);
  for (const r of rolls){ expect(r.luck).toBeGreaterThanOrEqual(1 - r.k); expect(r.luck).toBeLessThanOrEqual(1 + r.k); }
  const [many] = await sql(`select min(wb.roll_attack_luck()) as lo, max(wb.roll_attack_luck()) as hi from generate_series(1, 400)`);
  expect(many.lo).toBeLessThan(1 - e.attack_luck / 2); expect(many.hi).toBeGreaterThan(1 + e.attack_luck / 2);
});

test('luck can tip a close fight either way', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library']);
  await tower(request, w);
  await sql('delete from wb.invasions');
  // find the odds as they stand, then set the threat so they sit right on the Standoff line
  const probe = await band([w.id], 1);
  const [o] = await sql(`select wb.attack_odds(v) as o from wb.invasions v where id = $1`, [probe.id]);
  await sql(`update wb.config set value = to_jsonb($1::float) where key = 'threat'`, [o.o.ratio / 1.15]);   // a Standoff with no luck
  const same = () => sql('update wb.towers set threat = 0.6 where wizard_id = $1', [w.id]);   // each fight moves the tower's own threat
  let v = await band([w.id], 0.7);    // the band overslept
  await tower(request, w);
  expect(await outcome(v.id)).toBe('rout');
  await same();
  v = await band([w.id], 1.4);        // it brought cousins
  await tower(request, w);
  expect(await outcome(v.id)).toBe('shenanigans');
  await same();
  v = await band([w.id], 1);
  await tower(request, w);
  expect(await outcome(v.id)).toBe('standoff');
});

test('an attack keeps each round for the replay: Wisdom, Mischief, Might, then Mending', async ({request}) => {
  const w = await towerFor(request, WISE);
  await addFloors(w.id, ['mirrors', 'kitchen', 'garden']);
  await sql(`update wb.towers set minions = 30 where wizard_id = $1`, [w.id]);
  await tower(request, w);
  await sql(`update wb.config set value = '6' where key = 'threat'`);
  const v = await band([w.id], 1.05);
  const t = await tower(request, w);
  const r = t.last_raid;
  expect(r.outcome).toBe('shenanigans');
  expect(r.rounds.luck).toBeCloseTo(1.05, 3);
  expect(r.rounds.wisdom.warned).toBeGreaterThanOrEqual(30 + 5 * 7);   // seen early by the wise
  expect(r.rounds.mischief.scared).toBeGreaterThan(0);
  expect(r.rounds.mischief.size).toBe(r.size);
  expect(r.rounds.might.defense).toBeGreaterThan(0);
  expect(r.rounds.might.odds).toBeLessThan(0.8);
  // Mending: how long the mess lasts, never whether it happens
  expect(r.mess_hours).toBeGreaterThan(0); expect(r.mess_hours).toBeLessThan(24);
  expect(r.mess_floors).toHaveLength(2);
  expect(r.mess_floor).toBe(r.mess_floors[0]);
  expect(Number(r.id)).toBe(Number(v.id));
});

test('Mending never changes who wins', async ({request}) => {
  const a = await towerFor(request);
  await addFloors(a.id, ['kitchen', 'library']);
  await tower(request, a);
  const v = await band([a.id], 1);
  const odds = async () => (await sql(`select wb.attack_odds(v) as o from wb.invasions v where id = $1`, [v.id]))[0].o.ratio;
  const m = async () => (await sql(`select wb.tower_stats($1) as s`, [a.id]))[0].s.mending;
  const [r0, m0] = [await odds(), await m()];
  await sql(`update wb.floors set kind = 'bathhouse' where wizard_id = $1 and idx = 1`, [a.id]);   // a Kitchen becomes a Bathhouse
  expect(await m()).toBeGreaterThan(m0);
  expect(await odds()).toBeCloseTo(r0, 5);
});

test('everyone shares the outcome, but a big tower wins more and loses more', async ({request}) => {
  const small = await towerFor(request);
  const big = await towerFor(request);
  await addFloors(small.id, ['kitchen', 'library']);
  await addFloors(big.id, Array.from({length: 21}, (_, i) => ['kitchen', 'library', 'garden'][i % 3]));
  await tower(request, small); await tower(request, big);
  // Shenanigans for both: two messy floors for the small tower, three for the big one
  await sql(`update wb.config set value = '10' where key = 'threat'`);
  const v = await band([small.id, big.id], 1);
  await tower(request, small);
  expect(await outcome(v.id)).toBe('shenanigans');
  const rs = Object.fromEntries((await sql('select wizard_id, mess_floors from wb.raids where invasion_id = $1', [v.id])).map(r => [r.wizard_id, r.mess_floors]));
  expect(rs[small.id]).toHaveLength(2);
  expect(rs[big.id]).toHaveLength(3);
  // a Rout: an extra Odd Thing for every 10 floors
  await sql(`update wb.floors set mess = null, mess_until = null`);
  await sql(`update wb.config set value = '0.3' where key = 'threat'`);
  await sql(`update wb.towers set blades = 900`);
  const r = await band([small.id, big.id], 1);
  await tower(request, small);
  expect(await outcome(r.id)).toBe('rout');
  const odd = Object.fromEntries((await sql('select wizard_id, odd from wb.raids where invasion_id = $1', [r.id])).map(x => [x.wizard_id, x.odd]));
  expect(odd[small.id]).toBe(1);
  expect(odd[big.id]).toBe(3);
});

test('against the Big Bad every stat helps a little, its own stat the most', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library', 'forge']);
  await tower(request, w);
  const p = async () => (await sql(`select wb.bigbad_power($1, 'deluge') as p`, [w.id]))[0].p;
  await sql(`update wb.config set value = value || '{"bb_stat_other": 0}' where key = 'econ'`);
  const alone = await p();
  await sql(`update wb.config set value = value || '{"bb_stat_other": 0.03}' where key = 'econ'`);
  const all = await p();
  expect(all).toBeGreaterThan(alone);
  // a point of Mending (the deluge's own stat) is worth 10%, any other point 3%
  const st = (await tower(request, w)).stats;
  expect(all / alone).toBeCloseTo((1 + 0.1 * st.mending + 0.03 * (st.might + st.wisdom + st.mischief)) / (1 + 0.1 * st.mending), 5);
});

test('the wise read more of the forecast: 5 Wisdom knows what it fears, 10 how big it really is', async ({request}) => {
  const plain = await towerFor(request);
  const wise = await towerFor(request, WISE);
  await tower(request, plain);
  await sql(`update wb.bigbads set variant = 'soup_rain', luck = 1.08 where outcome is null`);
  let bb = (await tower(request, plain)).bigbad;
  expect(bb.fears).toBeNull();
  expect(bb.omen).toBeNull();
  bb = (await tower(request, wise)).bigbad;
  expect(bb.fears).toBe('mending');
  expect(bb.omen).toBeNull();
  await addFloors(wise.id, ['observatory', 'observatory', 'observatory', 'observatory', 'observatory']);
  bb = (await tower(request, wise)).bigbad;
  expect(bb.omen).toBe('bigger');
  await sql(`update wb.bigbads set luck = 0.92 where outcome is null`);
  expect((await tower(request, wise)).bigbad.omen).toBe('smaller');
  await sql(`update wb.bigbads set luck = 1.0 where outcome is null`);
  expect((await tower(request, wise)).bigbad.omen).toBe('as foretold');
});

test('the Big Bad: luck counts when it lands, and big towers get more messes, and nobody gets Odd Things for losing', async ({request}) => {
  const small = await towerFor(request);
  const big = await towerFor(request);
  await addFloors(small.id, ['kitchen', 'library', 'forge']);
  await addFloors(big.id, Array.from({length: 22}, (_, i) => ['kitchen', 'library', 'forge'][i % 3]));
  await tower(request, small); await tower(request, big);
  await sql(`update wb.bigbads set variant = 'odd_socks', luck = 1.1, arrives_at = now() - interval '16 minutes' where outcome is null`);
  await sql(`update wb.config set value = '20' where key = 'bb_threat'`);
  const [b] = await sql('select * from wb.bigbads where outcome is null');
  const [o] = await sql('select wb.bigbad_odds(b, now()) as o from wb.bigbads b where id = $1', [b.id]);
  await tower(request, small);
  const [done] = await sql('select * from wb.bigbads where id = $1', [b.id]);
  expect(done.outcome).toBe('shenanigans');
  expect(done.base_size).toBeCloseTo(o.o.size * 1.1, 0);
  expect(done.rounds.luck).toBeCloseTo(1.1, 3);
  expect(done.rounds.stat).toBe('mischief');
  const ts = await tower(request, small), tb = await tower(request, big);
  expect(ts.last_bigbad.mess_floors).toHaveLength(2);
  expect(tb.last_bigbad.mess_floors).toHaveLength(4);
  expect(tb.last_bigbad.odd).toBe(0); expect(ts.last_bigbad.odd).toBe(0);
  expect(tb.last_bigbad.mana).toBeGreaterThan(ts.last_bigbad.mana);
  expect(ts.last_bigbad.mess_hours).toBeGreaterThan(0);
  expect(ts.last_bigbad.rounds.luck).toBeCloseTo(1.1, 3);
});
