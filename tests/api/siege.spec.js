// The 15-minute siege: five waves, each with a mood (the heralds and the bars are in phases.spec.js). Plans fire on their
// own; wizards who are online tap spells as they recharge and get the Rally.
// The waves add up to one shared result, and Mending spells tidy up after.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.bigbads'); await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1.0' where key = 'bb_threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');

  await sql(`update wb.config set value = '1.0' where key = 'bb_threat'`);
});

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const coming = async () => (await sql('select * from wb.bigbads where outcome is null'))[0];
const minutesIn = m => sql(`update wb.bigbads set arrives_at = now() - make_interval(secs => $1 * 60) where outcome is null`, [m]);
const plan = (request, w, spells) => call(request, 'wb_plan', {spell: w.spell, spells});
const casts = id => sql('select * from wb.siege_casts where bigbad_id = $1 order by wave, slot, wizard_id', [id]);

test('five moods are rolled; everyone sees the next wave coming, the wise see them all', async ({request}) => {
  const w = await towerFor(request);
  let t = await tower(request, w);
  const b = await coming();
  expect(b.moods).toHaveLength(5);
  expect(t.bigbad.wave).toBe(0);
  expect(t.bigbad.waves_total).toBe(5);
  expect(t.bigbad.moods[0].key).toBe(b.moods[0]);
  expect(t.bigbad.moods[0].says).toMatch(/count double/);
  expect(t.bigbad.moods[2]).toBeNull();
  await sql(`update wb.config set value = value || '{"fears_wisdom": 0}' where key = 'econ'`);
  try {
    t = await tower(request, w);
    expect(t.bigbad.moods.map(m => m.key)).toEqual(b.moods);
  } finally { await sql(`update wb.config set value = value || '{"fears_wisdom": 5}' where key = 'econ'`); }
});

test('the start time never lands in the same 3-hour slot twice running', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  for (let i = 0; i < 12; i++) await sql('select wb.schedule_bigbad()');
  const rows = await sql(`select extract(hour from arrives_at at time zone 'America/Los_Angeles')::int as h from wb.bigbads order by arrives_at`);
  for (let i = 1; i < rows.length; i++){
    expect(Math.floor(rows[i].h / 3)).not.toBe(Math.floor(rows[i - 1].h / 3));
    expect(rows[i].h).toBeGreaterThanOrEqual(5);
  }
});

test('plans fire each wave; online wizards tap spells as they come back, and get the Rally', async ({request}) => {
  const here = await towerFor(request);
  const away = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge'), ($1, 2, 'forge')`, [here.id]);
  await plan(request, here, ['firebolt', 'spark', 'shimmer']);
  await tower(request, away);
  const b = await coming();
  await sql(`update wb.bigbads set moods = '{charge,charge,charge,charge,charge}' where id = $1`, [b.id]);
  // no pledges once it has come
  await minutesIn(1);
  const late = await rpc(request, 'wb_act', {spell: here.spell, act: 'pledge', n: 1});
  expect(late.error).toContain('siege has begun');
  // wave 1: only `here` looks in
  let t = await tower(request, here);
  expect(t.bigbad.wave).toBe(1);
  expect(t.bigbad.online).toEqual([here.name]);
  expect(t.bigbad.plan_now).toBe('firebolt');
  t = await call(request, 'wb_cast', {spell: here.spell, key: 'spark'});
  expect(t.bigbad.cast).toBe('spark');
  expect(t.bigbad.ready.spark).toBeTruthy();          // Spark is coming back
  expect(t.bigbad.recharge.spark).toBeGreaterThan(0);
  // another spell is ready at once; the same one has to come back first
  t = await call(request, 'wb_cast', {spell: here.spell, key: 'shimmer'});
  expect(t.bigbad.cast).toBe('shimmer');
  expect(t.bigbad.casts).toBe(2);
  const again = await rpc(request, 'wb_cast', {spell: here.spell, key: 'spark'});
  expect(again.error).toMatch(/Spark is still coming back: \d+ more seconds/);
  const unknown = await rpc(request, 'wb_cast', {spell: here.spell, key: 'comet'});
  expect(unknown.error).toContain('have not found');
  // wave 2 begins; wave 1 is settled
  await minutesIn(4);
  t = await tower(request, here);
  expect(t.bigbad.wave).toBe(2);
  expect(t.bigbad.waves).toHaveLength(1);
  const c = (await casts(b.id)).filter(x => x.wave === 1);   // wave 2's plans have gone off as well
  const mine = c.filter(x => x.wizard_id === here.id), theirs = c.filter(x => x.wizard_id === away.id);
  expect(mine.map(x => [x.slot, x.spell, x.live])).toEqual([[1, 'firebolt', true], [2, 'spark', true], [3, 'shimmer', true]]);
  expect(theirs.map(x => [x.slot, x.spell, x.live])).toEqual([[1, 'spark', false]]);
  // a Might spell on a charging wave counts double; the Rally adds 10% for being there
  const st = s => 1 + 0.08 * s.stats.might;
  const ta = await tower(request, away);
  expect(theirs[0].power).toBeCloseTo(6 * 0.5 * st(ta) * 2, 5);
  // a tap is small next to the plan's spell (econ.tap_power)
  const [{tap}] = await sql(`select (value->>'tap_power')::float as tap from wb.config where key = 'econ'`);
  expect(mine[1].power).toBeCloseTo(6 * 0.5 * st(t) * 2 * 1.1 * tap, 5);
  expect(t.bigbad.waves[0].spells).toBe(Math.round(c.reduce((s, x) => s + x.power, 0)));
});

test('Wisdom and a happy tower bring spells back sooner; a spell that has come back can be cast again', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  await minutesIn(1);
  const [{spark}] = await sql(`select recharge as spark from wb.spell_kinds where key = 'spark'`);
  // a miserable tower, then a cheerful one
  await sql('update wb.towers set tea = 0, settled_at = now() where wizard_id = $1', [w.id]);
  const sad = (await tower(request, w)).bigbad;
  await sql('update wb.towers set tea = 1, settled_at = now() where wizard_id = $1', [w.id]);
  const glad = (await tower(request, w)).bigbad;
  expect(glad.speed).toBeGreaterThan(sad.speed);
  expect(glad.recharge.spark).toBeLessThan(sad.recharge.spark);
  expect(glad.recharge.spark).toBeCloseTo(spark / glad.speed, 0);
  // bigger spells take longer to come back
  expect(glad.recharge.comet).toBeGreaterThan(glad.recharge.spark);
  // Wisdom speeds it up too
  const [{speed}] = await sql('select wb.recharge_speed($1) as speed', [w.id]);
  await sql(`insert into wb.floors (wizard_id, idx, kind) select $1, g, 'library' from generate_series(1, 6) g`, [w.id]);
  const [{wiser}] = await sql('select wb.recharge_speed($1) as wiser', [w.id]);
  expect(wiser).toBeGreaterThan(speed);
  // cast, wait it out, cast again
  await call(request, 'wb_cast', {spell: w.spell, key: 'spark'});
  expect((await rpc(request, 'wb_cast', {spell: w.spell, key: 'spark'})).error).toContain('still coming back');
  await sql(`update wb.siege_casts set cast_at = now() - interval '2 minutes' where wizard_id = $1`, [w.id]);
  const t = await call(request, 'wb_cast', {spell: w.spell, key: 'spark'});
  expect(t.bigbad.casts).toBe(2);
});

test('a Mending spell counts once per wizard per wave, however often it is tapped', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'bathhouse'), ($1, 2, 'garden')`, [w.id]);
  await tower(request, w);
  const b = await coming();
  await sql(`update wb.bigbads set base_size = 100, base_power = 1 where id = $1`, [b.id]);   // Shenanigans: messes all round
  await minutesIn(1);
  for (let i = 0; i < 3; i++){
    await call(request, 'wb_cast', {spell: w.spell, key: 'bucket_brigade'});
    await sql(`update wb.siege_casts set cast_at = now() - interval '5 minutes' where wizard_id = $1 and slot >= 2`, [w.id]);
  }
  expect((await sql('select count(*)::int as n from wb.siege_casts where wizard_id = $1 and spell = $2', [w.id, 'bucket_brigade']))[0].n).toBe(3);
  await minutesIn(16);
  await sql('select wb.invasion_tick()');
  const [r] = await sql('select mess_levels from wb.bigbad_raids where bigbad_id = $1 and wizard_id = $2', [b.id, w.id]);
  const [{n}] = await sql(`select least((value->>'bb_mess_max')::int, (value->>'bb_messes')::int) as n from wb.config where key = 'econ'`);
  expect(r.mess_levels).toBe(Math.max(0, n - 1));   // one Bucket Brigade's worth, not three
});

test('gear moves: one per kind of gear the tower holds, stronger with more of it, kept out of the Spellbook', async ({request}) => {
  const w = await towerFor(request);
  let t = await tower(request, w);
  expect(t.spells.some(x => x.key.startsWith('move_'))).toBe(false);
  const codex = await call(request, 'wb_codex', {});
  expect(codex.spells.some(x => x.name === 'Sword-staff Charge')).toBe(false);   // gear moves aren't spells
  await minutesIn(1);
  // no gear yet: no moves, and casting one says what's missing
  t = await tower(request, w);
  expect(t.bigbad.moves).toEqual([]);
  expect((await rpc(request, 'wb_cast', {spell: w.spell, key: 'move_carpet'})).error).toContain('needs some flying war carpets');
  // a rack of sword-staffs and a few battle hats
  await sql(`update wb.towers set blades = 104, gear = '{"swordstaff": 100, "hat": 4}', settled_at = now() where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.bigbad.moves.map(x => x.key)).toEqual(['move_swordstaff', 'move_hat']);
  expect(t.bigbad.moves[0].n).toBe(100);
  expect(t.bigbad.recharge.move_swordstaff).toBeGreaterThan(0);
  t = await call(request, 'wb_cast', {spell: w.spell, key: 'move_swordstaff'});
  await call(request, 'wb_cast', {spell: w.spell, key: 'move_hat'});
  expect((await rpc(request, 'wb_cast', {spell: w.spell, key: 'move_swordstaff'})).error).toContain('still coming back');
  await minutesIn(4);
  await tower(request, w);
  const c = (await casts((await coming()).id)).filter(x => x.wizard_id === w.id && x.slot >= 2);
  const charge = c.find(x => x.spell === 'move_swordstaff'), wall = c.find(x => x.spell === 'move_hat');
  expect(charge.power).toBeGreaterThan(0);
  // sword-staffs (4 per square root of 100) against hats (3 per square root of 4), same wave, same caster
  const [{a}] = await sql(`select amount as a from wb.spell_kinds where key = 'move_hat'`);
  expect(charge.power / wall.power).toBeCloseTo((4*10) / (a*2) * (1 /* same stat: might */), 1);
  // and it never used any gear up
  expect((await sql('select blades from wb.towers where wizard_id = $1', [w.id]))[0].blades).toBeGreaterThanOrEqual(104);
});

test('the five waves add up to one result, and Rewrite the Ending turns a Standoff into a Rout', async ({request}) => {
  const a = await towerFor(request);
  const b2 = await towerFor(request);
  await tower(request, b2);
  await call(request, 'wb_plan', {spell: b2.spell, spells: ['spark']});   // a hand in it, or none of its bars could fall
  const b = await coming();
  // a siege where the towers do just what they would on an ordinary day: two of the three bars
  await sql(`update wb.bigbads set luck = 1, base_size = 100, base_power = 100, moods = '{muddle,muddle,muddle,muddle,muddle}' where id = $1`, [b.id]);
  await minutesIn(16);
  await tower(request, a);
  let [done] = await sql('select * from wb.bigbads where id = $1', [b.id]);
  expect(done.outcome).toBe('standoff');
  expect(done.rounds.waves).toHaveLength(5);
  expect(done.rounds.spells).toBe(10);
  expect(done.rounds.waves.map(x => x.mood)).toEqual(['muddle', 'muddle', 'muddle', 'muddle', 'muddle']);
  const sum = done.rounds.waves.reduce((s, x) => s + x.power, 0);
  expect(done.power).toBeCloseTo(sum, 3);
  expect((await sql('select count(*)::int as n from wb.siege_seen where bigbad_id = $1', [b.id]))[0].n).toBe(0);
  // again, with someone's Rewrite the Ending
  await sql('delete from wb.bigbads');
  await tower(request, a);
  const n = await coming();
  await sql(`update wb.bigbads set luck = 1, base_size = 100, base_power = 100, rewrite = true, moods = '{muddle,muddle,muddle,muddle,muddle}' where id = $1`, [n.id]);
  await minutesIn(16);
  await tower(request, a);
  [done] = await sql('select * from wb.bigbads where id = $1', [n.id]);
  expect(done.outcome).toBe('rout');
  expect(done.rounds.rewrite).toBe(true);
});

test('Mending spells give Tea back to towers in reach, and never change who wins', async ({request}) => {
  const healer = await towerFor(request);
  const near = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [healer.id]);
  const [h] = await sql('select x, y from wb.towers where wizard_id = $1', [healer.id]);
  await sql('update wb.towers set x = $2, y = $3 where wizard_id = $1', [near.id, h.x + 20, h.y]);
  await plan(request, healer, ['kettle_whistle', 'kettle_whistle', 'kettle_whistle', 'kettle_whistle', 'kettle_whistle']);
  await tower(request, near);
  const b = await coming();
  await sql(`update wb.bigbads set base_size = 100, base_power = 1000 where id = $1`, [b.id]);
  await minutesIn(16);
  await sql('update wb.towers set tea = 0.2, settled_at = now() where wizard_id in ($1, $2)', [healer.id, near.id]);
  await sql(`update wb.config set value = value || '{"tea_decay": 0}' where key = 'econ'`);
  try {
    await sql('select wb.invasion_tick()');
    const [done] = await sql('select * from wb.bigbads where id = $1', [b.id]);
    expect(done.outcome).toBe('rout');
    const c = await casts(b.id);
    expect(c.filter(x => x.spell === 'kettle_whistle').every(x => x.power === 0 && x.scare === 0)).toBe(true);
    const tea = await sql('select wizard_id, tea from wb.towers where wizard_id in ($1, $2)', [healer.id, near.id]);
    for (const r of tea) expect(r.tea).toBeGreaterThanOrEqual(0.69);
  } finally { await sql(`update wb.config set value = value || '{"tea_decay": 0.01}' where key = 'econ'`); }
});

test('casting needs a siege that is on', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  const r = await rpc(request, 'wb_cast', {spell: w.spell, key: 'spark'});
  expect(r.error).toContain('isn\'t here');
});
