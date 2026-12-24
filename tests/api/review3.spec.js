// Fixes from the Dec 19 code review: help sent against two bands that wander off all comes home,
// and a Tea setting nothing reads any more is gone.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions');

});
test.afterAll(async () => { await sql('delete from wb.invasions'); });

async function towerAt(request, x, y){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  return w;
}

test('help sent against two bands that both wander off all comes home', async ({request}) => {
  const near = await towerAt(request, 400, 400);
  const far = await towerAt(request, 1240, 590);
  await call(request, 'wb_tower', {spell: far.spell});
  await sql('delete from wb.invasions');
  const bands = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
    values ('geese', now() - interval '1 minute', now() + interval '29 minutes', $1::uuid[], 400, 400),
           ('weeds', now() - interval '1 minute', now() + interval '39 minutes', $1::uuid[], 400, 400) returning id`, [[near.id]]);
  await sql('update wb.towers set mana = 100, blades = 40 where wizard_id = $1', [far.id]);
  await call(request, 'wb_help', {spell: far.spell, attack: bands[0].id, mana: 30, blades: 10});
  await call(request, 'wb_help', {spell: far.spell, attack: bands[1].id, mana: 20, blades: 5});
  await sql('delete from wb.towers where wizard_id = $1', [near.id]);   // the wizard started over
  const t = await call(request, 'wb_tower', {spell: far.spell});
  expect(t.mana).toBeGreaterThanOrEqual(99);
  expect(t.blades).toBeGreaterThanOrEqual(39.9);
  expect(await sql('select 1 from wb.invasions where id = any($1::bigint[])', [bands.map(b => b.id)])).toEqual([]);
});

test('the Tea settings hold nothing that the game no longer reads', async () => {
  const [{has}] = await sql(`select value->'teacups' ? 'chaos_hours' as has from wb.config where key = 'econ'`);
  expect(has).toBe(false);
});

test('every tower answer carries the game rules, read from econ', async ({request}) => {
  const w = await makeWizard(request), {x, y} = freeSpot();
  await call(request, 'wb_place', {spell: w.spell, x, y});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  expect(t.rules).toEqual({
    moods: {calm: e.teacups.calm, fine: e.teacups.fine, jittery: e.teacups.jittery},
    tidy_mana: e.tidy_mana, help: e.help_sizes, waves: e.siege_waves, herald_waves: e.herald_waves, boss_bars: e.siege_waves - e.herald_waves,
    siege_minutes: e.wave_secs.reduce((a, b) => a + b, 0) / 60, boss_minutes: e.wave_secs.slice(0, e.herald_waves).reduce((a, b) => a + b, 0) / 60,
    bonus_max: e.bonus.max, bonus_odd: e.bonus.odd_every,
    feast_pct: Math.round(e.bb_feast_pct * 100), feast_hours: e.bb_feast_hours,
    rally_pct: Math.round(e.rally * 100), rally_each_pct: Math.round(e.rally_each * 100), gear: e.gear,
    clock: (await sql(`select value from wb.config where key = 'clock'`))[0].value, power: e.power,
    stat_k: e.stat_k, rout_at: e.rout_at, standoff_at: e.standoff_at, attack_warn_minutes: e.attack_warn_minutes,
    chat_after_minutes: e.chat_after_minutes, floors_per_defense: e.floors_per_defense,
    plot_gap: Number((await sql(`select value #>> '{}' as v from wb.config where key = 'plot_gap'`))[0].v),
    attack_live_minutes: Math.round(e.attack_live_s / 60), band_max_towers: e.band_max_towers, rally_cap: e.rally_cap,
    level5_days: Math.ceil(5 ** e.level_exp - 0.5),
  });
});
