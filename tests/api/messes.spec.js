// Levels of mess: Untidy (80%), Messy (40%), Disaster (stopped). Each level fades on its own,
// a mop takes one level off, and the Big Bad's result decides how much mess everyone gets.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
let econ;
test.beforeAll(async () => { econ = (await sql(`select value from wb.config where key = 'econ'`))[0].value; });
test.afterAll(async () => {
  await sql(`update wb.config set value = $1 where key = 'econ'`, [econ]);
  await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = '1.0' where key = 'bb_threat'`);
});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
});

async function towerFor(request, kinds = ['kitchen', 'library', 'garden']){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set minions = 80, mana = 500 where wizard_id = $1`, [w.id]);
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
// leave a floor with this many fades' worth of mess
const messUp = async (w, idx, fades) => {
  const [{h}] = await sql(`select wb.mess_fade(wb.tower_stats($1)) / 3600 as h`, [w.id]);
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + make_interval(secs => $3::float * $4::float * 3600) where wizard_id = $1 and idx = $2`, [w.id, idx, fades, h]);
  return h;
};
const floor = (t, idx) => t.floors.find(f => f.idx === idx);

test('each level of mess slows the floor more, and a Disaster stops it', async ({request}) => {
  const w = await towerFor(request);
  const clean = await tower(request, w);
  expect(floor(clean, 2).mess_level).toBe(0);
  expect(floor(clean, 2).works).toBe(1);
  const lore0 = clean.rates.lore;
  expect(lore0).toBeGreaterThan(0);
  for (const [fades, level, works] of [[0.5, 1, 0.8], [1.5, 2, 0.4], [2.5, 3, 0]]){
    await messUp(w, 2, fades);
    const t = await tower(request, w);
    const lib = floor(t, 2);
    expect(lib.mess_level).toBe(level);
    expect(lib.works).toBe(works);
    expect(lib.mess_text).toBeTruthy();
    // only the Library makes Lore here; a mess also sours the Mood a little (Tea drifts a hair between calls)
    expect(t.rates.lore).toBeCloseTo(lore0 * works * t.rates.mood / clean.rates.mood, 3);
    expect(t.rates.mood).toBeLessThan(clean.rates.mood);
  }
  expect(clean.mess_fade_h).toBeGreaterThan(0); expect(clean.mess_fade_h).toBeLessThanOrEqual(8);
});

test('a mess fades one level at a time, and a mop takes one level off for 20 Mana', async ({request}) => {
  const w = await towerFor(request);
  await messUp(w, 1, 2.5);
  let t = await call(request, 'wb_tidy', {spell: w.spell, tower: w.id, idx: 1});
  expect(floor(t, 1).mess_level).toBe(2);
  expect(t.mana).toBeLessThan(500 - 19);
  t = await call(request, 'wb_tidy', {spell: w.spell, tower: w.id, idx: 1});
  expect(floor(t, 1).mess_level).toBe(1);
  t = await call(request, 'wb_tidy', {spell: w.spell, tower: w.id, idx: 1});
  expect(floor(t, 1).mess_level).toBe(0);
  expect(floor(t, 1).mess).toBeFalsy();
  const r = await call(request, 'wb_tidy', {spell: w.spell, tower: w.id, idx: 1}).catch(e => e);
  expect(String(r.message || r)).toContain('tidy as it gets');
});

test('a settle counts each step at its own mess level, so a mess that fades halfway costs less', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  await tower(request, a); await tower(request, b);
  // the Library was Untidy for the first of two idle hours, then clean
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() - interval '1 hour' where wizard_id = $1 and idx = 2`, [a.id]);
  await sql(`update wb.towers set settled_at = now() - interval '2 hours', lore = 0, tea = 1 where wizard_id in ($1, $2)`, [a.id, b.id]);
  const ta = await tower(request, a), tb = await tower(request, b);
  expect(floor(ta, 2).mess_level).toBe(0);
  expect(ta.lore / tb.lore).toBeGreaterThan(0.85); expect(ta.lore / tb.lore).toBeLessThan(0.95);
});

test('messes pile up to a Disaster and no further, and never on the Hearth', async ({request}) => {
  const w = await towerFor(request);
  await sql(`select wb.add_mess($1, 3, 2, 'weeds')`, [w.id]);
  let t = await tower(request, w);
  expect(floor(t, 3).mess_level).toBe(2);
  await sql(`select wb.add_mess($1, 3, 5, 'weeds')`, [w.id]);
  await sql(`select wb.add_mess($1, 0, 2, 'weeds')`, [w.id]);
  t = await tower(request, w);
  expect(floor(t, 3).mess_level).toBe(3);
  expect(floor(t, 3).works).toBe(0);
  expect(floor(t, 0).mess_level).toBe(0);
});

test('a Tea accident leaves one level of mess', async ({request}) => {
  const w = await towerFor(request);
  await sql(`select wb.tea_chaos_event($1, now())`, [w.id]);
  const t = await tower(request, w);
  const messy = t.floors.filter(f => f.mess_level > 0);
  expect(messy).toHaveLength(1);
  expect(messy[0].mess_level).toBe(1);
  expect(messy[0].idx).toBeGreaterThan(0);
});

test('a Standoff with the Big Bad leaves every tower one Untidy floor, the usual Mana and 2 Odd Things', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.config set value = value || '{"rout_at": 1000, "standoff_at": 0}'::jsonb where key = 'econ'`);
  await tower(request, w);
  const t0 = await tower(request, w);
  await sql(`update wb.bigbads set arrives_at = now() - interval '16 minutes' where outcome is null`);
  const t = await tower(request, w);
  await sql(`update wb.config set value = $1 where key = 'econ'`, [econ]);
  expect(t.last_bigbad.outcome).toBe('standoff');
  expect(t.last_bigbad.mana).toBeCloseTo(40 + 10 * 4, 3);
  expect(t.last_bigbad.odd).toBeCloseTo(2, 3);
  expect(t.last_bigbad.lore).toBe(0);
  expect(t.last_bigbad.mess_levels).toBe(1);
  expect(t.floors.filter(f => f.mess_level === 1)).toHaveLength(1);
  expect(t.feast_until).toBeFalsy();
  expect(t.odd).toBeGreaterThan(t0.odd + 1.9);
});

test('a victory feast lifts every floor by 15% for a day', async ({request}) => {
  const w = await towerFor(request);
  const t0 = await tower(request, w);
  await sql(`update wb.towers set feast_until = now() + interval '1 day' where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  expect(t.rates.feast).toBe(true);
  expect(t.rates.lore / t0.rates.lore).toBeCloseTo(1.15, 3);
  expect(t.rates.mana / t0.rates.mana).toBeCloseTo(1.15, 3);
});

test('every floor kind has its own funny lines for every level of mess', async () => {
  const rows = await sql(`select k.kind, l.level, count(m.id)::int as n
    from (select distinct kind from wb.mess_lines where kind is not null) k cross join generate_series(1, 3) l(level)
    left join wb.mess_lines m on m.kind = k.kind and m.level = l.level group by 1, 2`);
  expect(rows.length).toBeGreaterThanOrEqual(18 * 3);
  expect(rows.every(r => r.n >= 2)).toBe(true);
  const [{n}] = await sql(`select count(*)::int as n from wb.mess_lines`);
  expect(n).toBeGreaterThanOrEqual(120);
});
