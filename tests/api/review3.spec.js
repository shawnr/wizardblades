// Fixes from the Dec 19 code review: help sent against two bands that wander off all comes home,
// and a Tea setting nothing reads any more is gone.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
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
