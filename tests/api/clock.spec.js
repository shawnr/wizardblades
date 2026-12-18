// The battle clock: a cron job ticks battles every minute and works out the odds,
// so player requests stay light. (CI has no cron, so these tests turn the clock by hand.)
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
const stopClock = () => sql(`update wb.config set value = 'null' where key = 'clock_at'`);
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions'); await stopClock();
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
});
test.afterEach(async () => { await stopClock(); await sql('delete from wb.odds_cache'); });
test.afterAll(async () => { await sql('delete from wb.invasions'); });

async function towerFor(request, spot = freeSpot()){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...spot});
  return w;
}
const band = async (targets, arriveIn) => (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
  values ('geese', now() - interval '40 minutes', now() + make_interval(mins => $2), $1::uuid[], 400, 400) returning *`, [targets, arriveIn]))[0];

test('while the clock runs, a page load leaves the battles to it', async ({request}) => {
  const w = await towerFor(request);
  await call(request, 'wb_tower', {spell: w.spell});
  await sql('delete from wb.invasions');
  await sql('select wb.clock_tick()');   // the clock is now running
  const v = await band([w.id], -1);       // a band that has already arrived
  await call(request, 'wb_tower', {spell: w.spell});
  expect((await sql('select outcome from wb.invasions where id = $1', [v.id]))[0].outcome).toBeNull();
  await sql('select wb.clock_tick()');
  expect((await sql('select outcome from wb.invasions where id = $1', [v.id]))[0].outcome).not.toBeNull();
  // once the clock stops, page loads tick again
  await stopClock();
  const v2 = await band([w.id], -1);
  await call(request, 'wb_tower', {spell: w.spell});
  expect((await sql('select outcome from wb.invasions where id = $1', [v2.id]))[0].outcome).not.toBeNull();
});

test('the clock works out the odds once; help clears them so the next look is fresh', async ({request}) => {
  const w = await towerFor(request, {x: 400, y: 400});
  const far = await towerFor(request, {x: 1240, y: 590});
  await call(request, 'wb_tower', {spell: w.spell});
  await sql('delete from wb.invasions');
  const v = await band([w.id], 29);
  await sql('select wb.clock_tick()');
  const [c] = await sql(`select odds from wb.odds_cache where kind = 'attack' and id = $1`, [v.id]);
  expect(c.odds.ratio).toBeGreaterThan(0);
  // the view reads the clock's numbers while they are fresh
  await sql(`update wb.odds_cache set odds = odds || '{"ratio": 42}' where kind = 'attack' and id = $1`, [v.id]);
  let t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.attacks.find(a => a.id === Number(v.id)).ratio).toBe(42);
  // sending help changes the Ward, which clears that band's odds
  await sql('update wb.towers set mana = 100 where wizard_id = $1', [far.id]);
  await call(request, 'wb_help', {spell: far.spell, attack: v.id, mana: 50});
  expect(await sql(`select 1 from wb.odds_cache where kind = 'attack' and id = $1`, [v.id])).toEqual([]);
  t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.attacks.find(a => a.id === Number(v.id)).ratio).not.toBe(42);
  // and stale numbers are never used
  await sql('select wb.clock_tick()');
  await sql(`update wb.odds_cache set odds = odds || '{"ratio": 42}', at = now() - interval '10 minutes'`);
  t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.attacks.find(a => a.id === Number(v.id)).ratio).not.toBe(42);
});

test('the apprentice card brings two weeks of diary at most', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const id = t.apprentices[0].id;
  await sql(`update wb.apprentices set joined_at = now() - interval '40 days' where id = $1`, [id]);
  await sql(`insert into wb.diary (apprentice_id, day, text, keys) select $1, current_date - g, 'An old page.', '{}' from generate_series(20, 35) g on conflict do nothing`, [id]);
  const a = await call(request, 'wb_apprentice', {spell: w.spell, id});
  expect(a.diary.length).toBe(14);
});
