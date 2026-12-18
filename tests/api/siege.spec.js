// The 15-minute siege: five 3-minute waves, each with a mood. Plans fire on their
// own; wizards who are online cast a second spell each wave and get the Rally.
// The waves add up to one shared result, and Mending spells tidy up after.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.bigbads'); await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1.0' where key = 'bb_threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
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

test('plans fire each wave; online wizards cast a second spell and get the Rally', async ({request}) => {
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
  const again = await rpc(request, 'wb_cast', {spell: here.spell, key: 'shimmer'});
  expect(again.error).toContain('extra spell this wave');
  const unknown = await rpc(request, 'wb_cast', {spell: here.spell, key: 'comet'});
  expect(unknown.error).toContain('have not found');
  // wave 2 begins; wave 1 is settled
  await minutesIn(4);
  t = await tower(request, here);
  expect(t.bigbad.wave).toBe(2);
  expect(t.bigbad.waves).toHaveLength(1);
  const c = await casts(b.id);
  const mine = c.filter(x => x.wizard_id === here.id), theirs = c.filter(x => x.wizard_id === away.id);
  expect(mine.map(x => [x.slot, x.spell, x.live])).toEqual([[1, 'firebolt', true], [2, 'spark', true]]);
  expect(theirs.map(x => [x.slot, x.spell, x.live])).toEqual([[1, 'spark', false]]);
  // a Might spell on a charging wave counts double; the Rally adds 10% for being there
  const st = s => 1 + 0.08 * s.stats.might;
  const ta = await tower(request, away);
  expect(theirs[0].power).toBeCloseTo(6 * 0.5 * st(ta) * 2, 5);
  expect(mine[1].power).toBeCloseTo(6 * 0.5 * st(t) * 2 * 1.1, 5);
  expect(t.bigbad.waves[0].spells).toBe(Math.round(c.reduce((s, x) => s + x.power, 0)));
});

test('the five waves add up to one result, and Rewrite the Ending turns a Standoff into a Rout', async ({request}) => {
  const a = await towerFor(request);
  const b2 = await towerFor(request);
  await tower(request, b2);
  const b = await coming();
  // a siege set to land just short of a Rout
  await sql(`update wb.bigbads set base_size = 100, base_power = 70, moods = '{muddle,muddle,muddle,muddle,muddle}' where id = $1`, [b.id]);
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
  await sql(`update wb.bigbads set base_size = 100, base_power = 70, rewrite = true, moods = '{muddle,muddle,muddle,muddle,muddle}' where id = $1`, [n.id]);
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
