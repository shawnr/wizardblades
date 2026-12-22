// A live battle works out how fast a wizard's spells come back once per answer. Postgres used to fold
// it into the query and do it again for every spell, so a tall tower's battle ran past the database's
// time limit and strikes were lost.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
const clean = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); };
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await clean(); });
test.afterAll(clean);

async function tallTower(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await sql(`insert into wb.floors (wizard_id, idx, kind) select $1, g, 'kitchen' from generate_series(1, 29) g`, [w.id]);
  return w;
}
// how many times each function ran while answering one query
async function calls(query, params, names){
  await sql('begin');
  try {
    const count = async () => Object.fromEntries((await sql(`select funcname, calls::int from pg_stat_xact_user_functions where schemaname = 'wb' and funcname = any($1)`, [names])).map(r => [r.funcname, r.calls]));
    const was = await count(), [row] = await sql(query, params), now = await count();
    return {row, n: Object.fromEntries(names.map(k => [k, (now[k] || 0) - (was[k] || 0)]))};
  } finally { await sql('rollback'); }
}

test('a band at the gate: recharge and Mood are worked out once, however many spells and floors', async ({request}) => {
  const w = await tallTower(request);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
    select 'geese', now() - interval '20 minutes', now() + interval '60 seconds', array[$1::uuid], x, y from wb.towers where wizard_id = $1`, [w.id]);
  const {row, n} = await calls('select wb.strike_hud($1, v) as hud from wb.invasions v', [w.id], ['recharge_speed', 'mood_now', 'tower_stats']);
  expect(Object.keys(row.hud.recharge).length).toBeGreaterThan(10);
  expect(n.recharge_speed).toBe(1);
  expect(n.mood_now).toBe(1);
  expect(n.tower_stats).toBeLessThan(10);   // not once per floor
});

test('the Big Bad: the same, while a wave is on', async ({request}) => {
  const w = await tallTower(request);
  await sql('select wb.schedule_bigbad()');
  await sql(`update wb.bigbads set forecast_at = now() - interval '1 day', arrives_at = now() - interval '1 minute' where outcome is null`);
  const {row, n} = await calls('select wb.bigbad_view($1) as bb', [w.id], ['recharge_speed', 'mood_now']);
  expect(row.bb.wave).toBe(1);
  expect(Object.keys(row.bb.recharge).length).toBeGreaterThan(10);
  expect(n.recharge_speed).toBe(1);
  expect(n.mood_now).toBe(1);
});
