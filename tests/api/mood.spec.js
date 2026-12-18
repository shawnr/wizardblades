// Mood: 60% Tea, 20% a tidy tower, 20% no trouble coming (a band of attackers on the way,
// or the Big Bad due within 6 hours). Mood sets the word, how fast everyone works and apprentice lives.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

test.beforeEach(async () => {
  await resetLimits(); await clearTowers();
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); });

async function towerAt(request, x, y){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  await sql(`update wb.towers set duty_day = wb.pacific_day(now()), duty_mult = 1, tea = 0.5, settled_at = now() where wizard_id = $1`, [w.id]);
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const band = (id, warned, arrives) => sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
  values ('geese', now() + $2::interval, now() + $3::interval, array[$1::uuid], 0, 0) returning id`, [id, warned, arrives]);
const bigbad = arrives => sql(`insert into wb.bigbads (variant, forecast_at, arrives_at) values ((select key from wb.bigbad_variants limit 1), now() - interval '1 day', now() + $1::interval)`, [arrives]);

test('a tidy tower with no trouble coming: Mood is 60% of the Tea plus 40%', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  const t = await tower(request, w);
  expect(t.teacup.weights).toEqual({tea: 0.6, mess: 0.2, threat: 0.2, mess_full: 6, bigbad_h: 6});
  expect(t.teacup.level).toBeCloseTo(0.7, 3);
  expect(t.teacup.tidy).toBe(1);
  expect(t.teacup.threat).toBeNull();
  expect(t.teacup.mood).toBe('fine');
  expect(t.rates.mood).toBeCloseTo(0.6 + 0.6 * 0.7, 3);
});

test('messes wear on the Mood: a fresh mess costs half the tidy share, two cost all of it', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + interval '1 day' where wizard_id = $1 and idx = 0`, [w.id]);
  let t = await tower(request, w);
  expect(t.teacup.mess_pts).toBe(3);
  expect(t.teacup.tidy).toBeCloseTo(0.5, 5);
  expect(t.teacup.level).toBeCloseTo(0.6, 3);
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + interval '1 day' where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.teacup.tidy).toBe(0);
  expect(t.teacup.level).toBeCloseTo(0.5, 3);
});

test('a band on the way makes everyone jumpy until it has been dealt with', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  // not warned yet: nobody knows
  const [v] = await band(w.id, '10 minutes', '50 minutes');
  let t = await tower(request, w);
  expect(t.teacup.threat).toBeNull();
  // warned and on the way
  await sql(`update wb.invasions set warned_at = now() - interval '1 minute' where id = $1`, [v.id]);
  const calm = t.rates.mood;
  t = await tower(request, w);
  expect(t.teacup.threat).toBe('band');
  expect(t.teacup.level).toBeCloseTo(0.5, 3);
  expect(t.rates.mood).toBeLessThan(calm);   // jumpy apprentices work slower
  // seen off: calm again
  await sql(`update wb.invasions set outcome = 'rout', resolved_at = now() - interval '1 second' where id = $1`, [v.id]);
  t = await tower(request, w);
  expect(t.teacup.threat).toBeNull();
  // a band for someone else is not our worry
  const o = await towerAt(request, 600, 600);
  await band(o.id, '-1 minute', '30 minutes');
  expect((await tower(request, w)).teacup.threat).toBeNull();
});

test('the Big Bad weighs on everyone in the last 6 hours before it lands', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await bigbad('7 hours');
  let t = await tower(request, w);
  expect(t.teacup.threat).toBeNull();
  await sql(`update wb.bigbads set arrives_at = now() + interval '5 hours'`);
  t = await tower(request, w);
  expect(t.teacup.threat).toBe('bigbad');
  expect(t.teacup.level).toBeCloseTo(0.5, 3);
  // a founder's drill only worries the founder who started it
  await sql(`update wb.bigbads set drill = true, drill_by = null`);
  expect((await tower(request, w)).teacup.threat).toBeNull();
});

test('a messy, troubled tower slips a mood band even with Tea at 80%', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`update wb.towers set tea = 0.8 where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).teacup.mood).toBe('calm');   // 0.48 + 0.4
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + interval '1 day' where wizard_id = $1`, [w.id]);
  await band(w.id, '-1 minute', '30 minutes');
  const t = await tower(request, w);
  expect(t.teacup.level).toBeCloseTo(0.58, 3);
  expect(t.teacup.mood).toBe('fine');
  expect((await sql(`select wb.mood_now($1) as m`, [w.id]))[0].m).toBeCloseTo(0.58, 3);
});
