// Health bars in battles: the server's numbers for how much of the attacker is left, how the tower
// is holding, and what was dealt, thrown and held off. They come from the sums that decide the
// fight, so the bars can't disagree with the result.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
const clean = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`); };
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await clean(); });
test.afterAll(clean);

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const econ = async () => (await sql(`select value v from wb.config where key = 'econ'`))[0].v;
async function band(w, inSecs, luck = 1){
  await sql('delete from wb.invasions');
  const [row] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
    select 'geese', now() - interval '20 minutes', now() + make_interval(secs => $1), array[$2::uuid], t.x, t.y, $3 from wb.towers t where t.wizard_id = $2 returning id`, [inSecs, w.id, luck]);
  return Number(row.id);
}

test('an empty bar is the result: theirs a Rout, yours Shenanigans, a Standoff neither', async () => {
  const e = await econ();
  for (const fled of [0, 20]) for (const r of [.2, 1, e.standoff_at - .01, e.standoff_at + .01, e.rout_at - .01, e.rout_at + .01, 3]){
    const net = 100 - fled, [{h}] = await sql('select wb.battle_health(100, $1, $2, $3, $2, 1) h', [fled, r*net, net]);
    expect(h.foe === 0, `foe at ${r}`).toBe(r >= e.rout_at);
    expect(h.tower <= .01, `tower at ${r}`).toBe(r < e.standoff_at);
    expect(h.held).toBeCloseTo(Math.min(net, r*net), 1);
  }
  // the outcome has the last word: a Standoff rewritten into a Rout empties their bar, and a Standoff never shows an empty one
  const [{a, b}] = await sql(`select wb.battle_health(100, 0, 90, 100, 90, 1, 'rout') a, wb.battle_health(100, 0, 105, 100, 105, 1, 'standoff') b`);
  expect(a.foe).toBe(0);
  expect(b.tower).toBeGreaterThan(0);
});

test('a band at the gate: health falls through the fight, and a strike lands at once', async ({request}) => {
  const w = await towerFor(request), s = (await econ()).attack_live_s;
  await sql('update wb.towers set threat = 1.2 where wizard_id = $1', [w.id]);   // a fight that lasts to the end
  let id = await band(w, s + 60);
  const at = async () => (await tower(request, w)).attacks.find(x => x.id === id).health;
  expect(await at()).toBeNull();   // not at the gate yet
  id = await band(w, s - 1);
  const early = await at();
  id = await band(w, s*.25);
  const late = await at();
  expect(late.dealt).toBeGreaterThan(early.dealt);
  expect(late.thrown).toBeGreaterThan(early.thrown);
  expect(late.foe).toBeLessThan(early.foe);
  expect(late.tower).toBeLessThanOrEqual(early.tower);
  await call(request, 'wb_strike', {spell: w.spell, key: 'spark', band: id});
  const struck = await at(), [{p}] = await sql('select sum(power) p from wb.strikes where invasion_id = $1', [id]);
  expect(struck.dealt - late.dealt).toBeGreaterThan(p*.9);
  expect(struck.foe).toBeLessThan(late.foe);
});

test('the result carries the final health, and it agrees with the outcome', async ({request}) => {
  const w = await towerFor(request);
  for (const [threat, outcome] of [['0.05', 'rout'], ['10', 'shenanigans']]){
    await sql(`update wb.config set value = $1::jsonb where key = 'threat'`, [threat]);
    await band(w, -1);
    const r = (await tower(request, w)).last_raid;
    expect(r.outcome).toBe(outcome);
    expect(r.health.foe === 0).toBe(outcome === 'rout');
    expect(r.health.tower === 0).toBe(outcome === 'shenanigans');
    expect(r.health.held).toBeLessThanOrEqual(r.health.thrown);
  }
});

test('the Big Bad: plans land as a wave begins, taps land at once, and settling changes nothing', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge'), ($1, 2, 'forge')`, [w.id]);
  await call(request, 'wb_plan', {spell: w.spell, spells: ['firebolt', 'spark', 'spark', 'spark', 'spark']});
  let t = await tower(request, w);
  expect(t.bigbad.health).toBeNull();   // still on its way
  const {id} = t.bigbad;
  await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute', luck = 1.1, moods = '{charge,charge,charge,charge,charge}' where id = $1`, [id]);
  await tower(request, w);   // the wizard is seen here, and the wave opens
  const casts = () => sql('select slot, spell, power from wb.siege_casts where bigbad_id = $1 and wave = 1 order by slot', [id]);
  let c = await casts();
  expect(c.map(x => [x.slot, x.spell])).toEqual([[1, 'firebolt']]);
  expect(c[0].power).toBeGreaterThan(0);
  const before = (await tower(request, w)).bigbad.health;
  t = await call(request, 'wb_cast', {spell: w.spell, key: 'spark'});
  c = await casts();
  expect(c[1].power).toBeGreaterThan(0);
  expect(t.bigbad.health.dealt - before.dealt).toBeGreaterThan(c[1].power - .11);   // both are rounded to a tenth
  // the wave is over: the tap is worth exactly what the bar showed
  await sql(`update wb.bigbads set arrives_at = now() - interval '3 minutes 1 second' where id = $1`, [id]);
  t = await tower(request, w);
  expect(t.bigbad.waves).toHaveLength(1);
  expect((await casts())[1].power).toBeCloseTo(c[1].power, 6);
  const [{h1, w1}] = await sql(`select wb.siege_health(b, null) h1, b.waves->0 w1 from wb.bigbads b where id = $1`, [id]);
  expect(h1.dealt).toBeGreaterThanOrEqual(w1.power - .1);
  // and at the end, the bars match the outcome
  await sql(`update wb.bigbads set base_size = 100, base_power = 1, waves = '[]', done = 0, opened = 0, arrives_at = now() - interval '16 minutes' where id = $1`, [id]);
  const lb = (await tower(request, w)).last_bigbad;
  expect(lb.id).toBe(id);
  expect(lb.health.tower === 0).toBe(lb.outcome === 'shenanigans');
  expect(lb.health.foe === 0).toBe(lb.outcome === 'rout');
  expect(lb.health.dealt).toBeCloseTo(lb.power, -1);
});

test('a plan changed after its wave began still counts as changed, once', async ({request}) => {
  const w = await towerFor(request);
  const {id} = (await tower(request, w)).bigbad;
  await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute' where id = $1`, [id]);
  await tower(request, w);
  await call(request, 'wb_plan', {spell: w.spell, spells: ['shimmer', 'spark', 'spark', 'spark', 'spark']});
  await sql(`update wb.bigbads set arrives_at = now() - interval '4 minutes' where id = $1`, [id]);
  await tower(request, w);
  expect(await sql('select slot, spell from wb.siege_casts where bigbad_id = $1 and wave = 1', [id])).toEqual([{slot: 1, spell: 'shimmer'}]);
});
