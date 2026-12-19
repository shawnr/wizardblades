// Mood: 60% Tea, 20% Comfort (cosy floors, 1 point needed per 5 floors), 20% a tidy tower, less Dread
// of trouble on the way (a band climbs to 20 points by arrival, the Big Bad from 24 hours out to 30),
// plus Relief after a fight that went well. Mood sets the word, how fast everyone works and apprentice lives.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

test.beforeEach(async () => {
  await resetLimits(); await clearTowers();
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');

});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); });

async function towerAt(request, x, y){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  await sql(`update wb.towers set duty_day = wb.pacific_day(now()), duty_mult = 1, tea = 0.5, settled_at = now() where wizard_id = $1`, [w.id]);
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
const band = (id, warned, arrives) => sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
  values ('geese', now() + $2::interval, now() + $3::interval, array[$1::uuid], 0, 0) returning id`, [id, warned, arrives]);
const bigbad = arrives => sql(`insert into wb.bigbads (variant, forecast_at, arrives_at) values ((select key from wb.bigbad_variants limit 1), now() - interval '1 day', now() + $1::interval)`, [arrives]);

test('a tidy, cosy tower with no trouble coming: Mood is 60% of the Tea plus 40%', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  const t = await tower(request, w);
  const W = t.teacup.weights;
  expect([W.tea, W.comfort, W.mess]).toEqual([0.6, 0.2, 0.2]);
  expect(W.threat).toBeUndefined();
  expect(W.dread).toMatchObject({band: 0.2, bigbad: 0.3, bigbad_mid: 0.15, bigbad_mid_h: 6, both: 0.05, pledge_cut: 0.5});
  expect(t.teacup.level).toBeCloseTo(0.7, 3);
  expect(t.teacup.rest).toBeCloseTo(0.4, 3);   // the page counts the Tea up and adds this
  expect(t.teacup.tidy).toBe(1);
  expect(t.teacup.comfort).toBe(1);             // a Hearth is cosy enough for a small tower
  expect(t.teacup.dread).toBe(0);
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

test('a taller tower needs cosier floors: a point of Comfort for every five floors', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await addFloors(w.id, Array(9).fill('library'));   // 10 floors: 2 points needed, the Hearth gives 1
  let t = await tower(request, w);
  expect(t.teacup.comfort).toBeCloseTo(0.5, 5);
  expect(t.teacup.level).toBeCloseTo(0.3 + 0.1 + 0.2, 3);
  expect(t.teacup.comfort_floors).toMatchObject({hearth: 1, bathhouse: 1, music: 1.5, tearoom: 0.5});
  await sql(`update wb.floors set kind = 'bathhouse' where wizard_id = $1 and idx = 9`, [w.id]);
  t = await tower(request, w);
  expect(t.teacup.comfort).toBe(1);
  expect(t.teacup.level).toBeCloseTo(0.7, 3);
  expect((await sql(`select wb.comfort(null) as c`))[0].c).toBe(0);
});

test('Dread builds as a band gets closer, a pledge halves it, a Rout brings Relief', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  // not warned yet: nobody knows
  const [v] = await band(w.id, '10 minutes', '50 minutes');
  let t = await tower(request, w);
  expect(t.teacup.threat).toBeNull();
  expect(t.teacup.dread).toBe(0);
  const calm = t.rates.mood;
  // warned 10 minutes ago, here in 10: halfway, so half the band's 20 points
  await sql(`update wb.invasions set warned_at = now() - interval '10 minutes', arrives_at = now() + interval '10 minutes' where id = $1`, [v.id]);
  t = await tower(request, w);
  expect(t.teacup.threat).toBe('band');
  expect(t.teacup.dread).toBeCloseTo(0.1, 2);
  expect(t.teacup.level).toBeCloseTo(0.6, 2);
  expect(t.rates.mood).toBeLessThan(calm);   // jumpy apprentices work slower
  // at the door: all of it
  await sql(`update wb.invasions set warned_at = now() - interval '119 minutes', arrives_at = now() + interval '1 minute' where id = $1`, [v.id]);
  t = await tower(request, w);
  expect(t.teacup.dread).toBeCloseTo(0.2, 2);
  expect(t.teacup.level).toBeCloseTo(0.5, 2);
  // a pledge of 2 Mana a floor steadies everyone: half the Dread
  await sql(`insert into wb.pledges (invasion_id, wizard_id, mana) values ($1, $2, 2)`, [v.id, w.id]);
  expect((await tower(request, w)).teacup.dread).toBeCloseTo(0.1, 2);
  await sql(`update wb.pledges set mana = 1 where invasion_id = $1`, [v.id]);
  expect((await tower(request, w)).teacup.dread).toBeCloseTo(0.15, 2);
  // routed: no Dread, and Relief for two hours
  await sql(`update wb.invasions set outcome = 'rout', resolved_at = now() - interval '1 minute' where id = $1`, [v.id]);
  t = await tower(request, w);
  expect(t.teacup.threat).toBeNull();
  expect(t.teacup.dread).toBe(0);
  expect(t.teacup.relief).toBeCloseTo(0.1, 5);
  expect(t.teacup.level).toBeCloseTo(0.8, 3);
  await sql(`update wb.invasions set resolved_at = now() - interval '3 hours' where id = $1`, [v.id]);
  expect((await tower(request, w)).teacup.relief).toBe(0);
  // a Standoff is a smaller relief, for an hour
  await sql(`update wb.invasions set outcome = 'standoff', resolved_at = now() - interval '30 minutes' where id = $1`, [v.id]);
  expect((await tower(request, w)).teacup.relief).toBeCloseTo(0.05, 5);
  await sql(`update wb.invasions set outcome = 'shenanigans' where id = $1`, [v.id]);
  expect((await tower(request, w)).teacup.relief).toBe(0);
  // a band for someone else is not our worry
  const o = await towerAt(request, 600, 600);
  await band(o.id, '-1 minute', '30 minutes');
  expect((await tower(request, w)).teacup.dread).toBe(0);
});

test('the Big Bad: Dread from a day out, 15 points at six hours, 30 when it lands', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await bigbad('25 hours');
  let t = await tower(request, w);
  expect(t.teacup.threat).toBeNull();
  expect(t.teacup.dread).toBe(0);
  for (const [h, d] of [[15, 0.075], [6, 0.15], [3, 0.225], [0, 0.3]]){
    await sql(`update wb.bigbads set arrives_at = now() + make_interval(hours => $1)`, [h]);
    t = await tower(request, w);
    expect(t.teacup.threat).toBe('bigbad');
    expect(t.teacup.dread).toBeCloseTo(d, 2);
  }
  // the worst Dread on a well kept tower still leaves it Fine; a full pledge makes it Calm again
  await sql(`update wb.towers set tea = 1, settled_at = now() where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.teacup.level).toBeCloseTo(0.7, 2);
  expect(t.teacup.mood).toBe('fine');
  const [{id}] = await sql(`select id from wb.bigbads limit 1`);
  await sql(`insert into wb.bigbad_pledges (bigbad_id, wizard_id, mana) values ($1, $2, 50)`, [id, w.id]);
  t = await tower(request, w);
  expect(t.teacup.level).toBeCloseTo(0.85, 2);
  expect(t.teacup.mood).toBe('calm');
  await sql(`delete from wb.bigbad_pledges`);
  // a band at the door as well: the larger Dread plus 5 points
  await band(w.id, '-119 minutes', '1 minute');
  expect((await tower(request, w)).teacup.dread).toBeCloseTo(0.35, 2);
  await sql('delete from wb.invasions');
  // a Big Bad seen off brings Relief to everyone
  await sql(`update wb.bigbads set outcome = 'rout', resolved_at = now() - interval '5 minutes'`);
  expect((await tower(request, w)).teacup.relief).toBeCloseTo(0.1, 5);
  await sql(`update wb.bigbads set outcome = null, resolved_at = null, arrives_at = now() + interval '1 hour'`);
  // a founder's drill only worries the founder who started it
  await sql(`update wb.bigbads set drill = true, drill_by = null`);
  expect((await tower(request, w)).teacup.threat).toBeNull();
  expect((await tower(request, w)).teacup.dread).toBe(0);
});

test('nobody frets in a tower whose wizard is away', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await band(w.id, '-30 minutes', '-1 minute');
  await bigbad('1 hour');
  expect((await sql(`select wb.dread($1) as d`, [w.id]))[0].d).toBeGreaterThan(0.3);
  await sql(`delete from wb.visits where wizard_id = $1`, [w.id]);
  expect((await sql(`select wb.dread($1) as d`, [w.id]))[0].d).toBe(0);
});

test('a messy, troubled tower slips a mood band even with Tea at 80%', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`update wb.towers set tea = 0.8 where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).teacup.mood).toBe('calm');   // 0.48 + 0.4
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + interval '1 day' where wizard_id = $1`, [w.id]);
  await band(w.id, '-119 minutes', '1 minute');
  const t = await tower(request, w);
  expect(t.teacup.level).toBeCloseTo(0.58, 2);   // 0.48 + 0.2 + 0.1 - 0.2
  expect(t.teacup.mood).toBe('fine');
  expect((await sql(`select wb.mood_now($1) as m`, [w.id]))[0].m).toBeCloseTo(0.58, 2);
});
