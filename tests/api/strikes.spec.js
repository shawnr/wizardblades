// Live attacks: in the last minutes before a band lands, the wizards it is after can strike at it
// with their spells and gear moves, on the same recharge as in a siege. Strikes add to the tower
// side, or scare a few off, before the fight is settled at arrives_at as always.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const strike = (request, w, key, band) => rpc(request, 'wb_strike', {spell: w.spell, key, band});
// one band after these towers, landing this many seconds from now
async function band(targets, inSecs){
  await sql('delete from wb.invasions');
  const [row] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
    select 'geese', now() - interval '20 minutes', now() + make_interval(secs => $1), $2::uuid[], t.x, t.y, 1 from wb.towers t where t.wizard_id = ($2::uuid[])[1] returning *`,
    [inSecs, targets]);
  return {...row, id: Number(row.id)};
}
const liveS = async () => (await sql(`select (value->>'attack_live_s')::float s from wb.config where key = 'econ'`))[0].s;

test('the fight at the gate opens in the last minutes, for the towers the band is after', async ({request}) => {
  const w = await towerFor(request), other = await towerFor(request);
  const s = await liveS();
  let v = await band([w.id], s + 300);
  let t = await tower(request, w);
  let a = t.attacks.find(x => x.id === v.id);
  expect(new Date(a.arrives_at) - new Date(a.fight_at)).toBe(s * 1000);
  expect(a.hud).toBeNull();
  expect((await strike(request, w, 'spark', v.id)).error).toContain("isn't at the gate yet");
  // now it's at the gate
  v = await band([w.id], s - 30);
  t = await tower(request, w);
  a = t.attacks.find(x => x.id === v.id);
  expect(a.hud.spells).toContain('spark');
  expect(a.hud.spells).not.toContain('kettle_whistle');   // Mending is for the Big Bad
  expect(a.struck.n).toBe(0);
  // someone the band isn't after gets no fight screen, only a spell or two to throw (tests/api/friendsgate.spec.js)
  expect((await strike(request, other, 'spark', v.id)).ok).toBe(true);
  // too late once it has landed
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  expect((await strike(request, w, 'spark', v.id)).error).toMatch(/has gone|Too late/);
});

test('strikes recharge, add to the tower side, and show on the result', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [w.id]);
  await sql(`update wb.towers set blades = 40, gear = '{"swordstaff": 30, "carpet": 10}', settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`update wb.config set value = '10' where key = 'threat'`);   // big enough to last the fight
  const v = await band([w.id], 60);
  await tower(request, w);
  const [before] = await sql('select wb.attack_odds(v) o from wb.invasions v where id = $1', [v.id]);
  let r = await call(request, 'wb_strike', {spell: w.spell, key: 'spark', band: v.id});
  let a = r.attacks.find(x => x.id === v.id);
  expect(a.struck.n).toBe(1);
  expect(a.struck.power).toBeGreaterThan(0);
  expect(a.hud.ready.spark).toBeTruthy();
  expect(a.hud.last).toBe('spark');
  expect((await strike(request, w, 'spark', v.id)).error).toMatch(/Spark is still coming back/);
  expect((await strike(request, w, 'kettle_whistle', v.id)).error).toContain('Save it for the Big Bad');
  // gear moves strike too: sword-staffs hit, carpets carry a few off
  expect(a.hud.moves.map(x => x.key)).toEqual(['move_swordstaff', 'move_carpet']);
  await call(request, 'wb_strike', {spell: w.spell, key: 'move_swordstaff', band: v.id});
  r = await call(request, 'wb_strike', {spell: w.spell, key: 'move_carpet', band: v.id});
  a = r.attacks.find(x => x.id === v.id);
  expect(a.struck.n).toBe(3);
  expect(a.struck.scare).toBeGreaterThan(0);
  const rows = await sql('select * from wb.strikes where invasion_id = $1 order by n', [v.id]);
  expect(rows.map(x => x.spell)).toEqual(['spark', 'move_swordstaff', 'move_carpet']);
  // the odds moved by exactly what was struck
  const [after] = await sql('select wb.attack_odds(v) o from wb.invasions v where id = $1', [v.id]);
  const sum = rows.reduce((s, x) => s + x.power, 0);
  expect(after.o.power - before.o.power).toBeCloseTo(sum, 5);
  expect(after.o.scared).toBeGreaterThan(before.o.scared);
  // it lands: the result remembers the fight at the gate, and no gear was used up by the moves
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  const t = await tower(request, w);
  const [done] = await sql('select * from wb.invasions where id = $1', [v.id]);
  expect(done.outcome).toBeTruthy();
  expect(done.rounds.strikes.n).toBe(3);
  expect(done.rounds.strikes.who).toEqual([t.name]);
  expect(done.power).toBeCloseTo(after.o.power, 3);
});

test('a band with nobody at the gate is settled just as before', async ({request}) => {
  const w = await towerFor(request);
  const v = await band([w.id], 30);
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  await tower(request, w);
  const [done] = await sql('select * from wb.invasions where id = $1', [v.id]);
  expect(done.outcome).toBeTruthy();
  expect(done.rounds.strikes).toBeNull();
});

test('a band beaten early runs at once: a Rout, before its time was up', async ({request}) => {
  const w = await towerFor(request), other = await towerFor(request), s = await liveS();
  const v = await band([w.id], s - 10);
  const row = async () => (await sql('select * from wb.invasions where id = $1', [v.id]))[0];
  await tower(request, w);
  expect((await row()).outcome).toBeNull();   // it still has some fight in it
  await sql(`insert into wb.strikes (invasion_id, wizard_id, n, spell, power, scare) values ($1, $2, 1, 'spark', 100000, 0)`, [v.id, w.id]);
  await sql('delete from wb.odds_cache');
  await tower(request, other);
  expect((await row()).outcome).toBeNull();   // nobody it is after has looked yet
  const t = await tower(request, w), done = await row();
  expect(done.outcome).toBe('rout');
  expect(done.arrives_at.getTime()).toBeLessThan(Date.now() + 1000);
  expect(t.last_raid.outcome).toBe('rout');
  expect(t.attacks.some(x => x.id === v.id)).toBe(false);
  // one Rout's worth of thanks, however often anyone looks
  await tower(request, w);
  expect((await sql('select count(*)::int n from wb.raids where invasion_id = $1', [v.id]))[0].n).toBe(1);
});
