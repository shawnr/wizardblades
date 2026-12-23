// The tower annals: at the end of each game month, a packet of notes per tower, kept for good,
// that the Tomes of History are written from. The nightly prune waits for them.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`delete from wb.annals`); });

async function tower(request, n = 2){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  const ids = [];
  for (let i = 0; i < n; i++) ids.push((await sql(`insert into wb.apprentices (wizard_id, name, quirk, joined_at) values ($1, $2, 'hums', ${start}) returning id`,
    [w.id, `Annal${i} ${w.id.slice(0, 4)}`]))[0].id);
  // as if founded on Day 1, so these tests read the same whatever day they run
  await sql(`update wb.towers set placed_at = ${start} where wizard_id = $1`, [w.id]);
  return {...w, ids};
}
// a stored game day inside January, Year 1 (Day 1 is clock.base)
const jan = n => `(wb.cfg('clock')->>'base')::date + ${n - 1}`;
const start = `wb.game_start((wb.cfg('clock')->>'base')::date)`;
const later = `${start} + interval '9 days'`;   // seventy-two game days on: January and February are over

test('each finished month gets one packet of notes per tower, and only once', async ({request}) => {
  const w = await tower(request);
  const [a, b] = w.ids;
  await sql(`insert into wb.diary (apprentice_id, day, text, keys, tone, memo) values ($1, ${jan(3)}, 'A very long day with a lot in it. Fell in love.', '{}', 'good', 'Cedric'),
             ($1, ${jan(4)}, 'Quiet.', '{}', 'meh', null), ($2, ${jan(5)}, 'Saw the bat.', '{}', 'good', 'the bat')`, [a, b]);
  await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other) values ($1, ${jan(6)}, 'heart', 'h_together', 1, 1, $2),
             ($1, ${jan(7)}, 'meet', (select key from wb.life_events where grp = 'meet' limit 1), 1, 1, $2)`, [a, b]);
  await sql(`update wb.apprentices set story = '[]'::jsonb || jsonb_build_object('day', ${jan(6)}, 'text', 'Fell in love with someone') where id = $1`, [a]);
  const [{n}] = await sql(`select wb.write_annals(${later}) n`);
  expect(n).toBeGreaterThanOrEqual(2);
  const rows = await sql(`select year, month, first_day::text, last_day::text, notes from wb.annals where wizard_id = $1 order by month`, [w.id]);
  expect(rows.map(r => [r.year, r.month])).toEqual([[1, 1], [1, 2]]);
  const [{base}] = await sql(`select wb.cfg('clock')->>'base' base`);
  expect(rows[0].first_day).toBe(base);
  const notes = rows[0].notes;
  expect(notes.tower.wizard).toBe(w.name);
  expect(notes.folk.map(f => Number(f.id))).toEqual(expect.arrayContaining([a, b].map(Number)));
  expect(notes.folk[0]).toHaveProperty('home');
  // the best pages: memo and mood first
  expect(notes.pages.map(p => p.text)).toEqual(expect.arrayContaining(['A very long day with a lot in it. Fell in love.', 'Saw the bat.']));
  // love is kept; passing nods are not
  expect(notes.marks.map(m => m.key)).toEqual(['h_together']);
  expect(notes.story).toEqual([expect.objectContaining({text: 'Fell in love with someone'})]);
  // a second run adds nothing
  const [{n: again}] = await sql(`select wb.write_annals(${later}) n`);
  expect(again).toBe(0);
});

test('the wizard\'s own deeds go in: floors built and battles', async ({request}) => {
  const w = await tower(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind, built_at) values ($1, 7, 'library', wb.game_start(${jan(9)}) + interval '1 minute')`, [w.id]);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, outcome, resolved_at) values
             ('geese', wb.game_start(${jan(10)}), wb.game_start(${jan(10)}) + interval '1 hour', array[$1::uuid], 0, 0, 'rout', wb.game_start(${jan(10)}) + interval '1 hour') `, [w.id]);
  await sql(`insert into wb.raids (invasion_id, wizard_id, defense, active) values ((select max(id) from wb.invasions), $1, 1, true)`, [w.id]);
  await sql(`select wb.write_annals(${later})`);
  const [{notes}] = await sql(`select notes from wb.annals where wizard_id = $1 and month = 1`, [w.id]);
  expect(notes.floors).toEqual(expect.arrayContaining([expect.objectContaining({floor: 7, kind: 'library'})]));
  expect(notes.battles).toEqual([expect.objectContaining({kind: 'attack', outcome: 'rout', foe: 'A Gaggle of Geese'})]);
});

test('the prune waits for a month\'s annals before its pages go', async ({request}) => {
  const w = await tower(request, 1);
  const [a] = w.ids;
  await sql(`insert into wb.diary (apprentice_id, day, text, keys) values ($1, ${jan(2)}, 'January.', '{}')`, [a]);
  await sql(`insert into wb.tower_days (wizard_id, day) values ($1, ${jan(2)})`, [w.id]);
  // forty-one days on, January is long past the 30-day window, but nobody has written it up
  await sql(`select wb.prune(${start} + interval '41 days')`);
  expect(await sql(`select text from wb.diary where apprentice_id = $1`, [a])).toHaveLength(1);
  expect(await sql(`select day from wb.tower_days where wizard_id = $1`, [w.id])).toHaveLength(1);
  await sql(`select wb.write_annals(${later})`);
  await sql(`select wb.prune(${start} + interval '41 days')`);
  expect(await sql(`select text from wb.diary where apprentice_id = $1`, [a])).toHaveLength(0);
  expect(await sql(`select day from wb.tower_days where wizard_id = $1`, [w.id])).toHaveLength(0);
});

test('any visiting wizard can open a tower\'s tomes: the volumes, then a year month by month', async ({request}) => {
  const w = await tower(request);
  const v = await makeWizard(request);
  await sql(`select wb.write_annals(now())`);
  const [{year}] = await sql(`select extract(year from wb.cal_of(wb.game_day(now()) - 1))::int as year`);
  const list = await call(request, 'wb_tome', {spell: v.spell, tower: w.id});
  expect(list.wizard).toBe(w.name);
  expect(list.volumes).toEqual(expect.arrayContaining([expect.objectContaining({year, complete: false})]));
  const y1 = await call(request, 'wb_tome', {spell: v.spell, tower: w.id, year});
  expect(y1.year).toBe(year);
  // the month under way is read fresh, marked so far
  const cur = y1.months.at(-1);
  expect(cur.so_far).toBe(true);
  expect(cur.notes.folk.length).toBeGreaterThanOrEqual(2);
  expect((await rpc(request, 'wb_tome', {spell: 'not a spell', tower: w.id})).error).toBeTruthy();
  expect((await rpc(request, 'wb_tome', {spell: v.spell, tower: v.id})).error).toContain('no tower');
  // the jobs themselves are not for the page
  const [{ok}] = await sql(`select has_function_privilege('anon', 'wb.write_annals(timestamptz)', 'execute') ok`);
  expect(ok).toBe(false);
  const src = (await import('node:fs')).readFileSync(new URL('../../supabase/migrations/20261220210000_tower_annals.sql', import.meta.url), 'utf8');
  expect(src).toMatch(/cron\.schedule\('tower-annals', '47 \* \* \* \*', 'select wb\.write_annals\(\)'\)/);
});

test('the pages the Archivist quotes lose the stock line that closes a diary page', async ({request}) => {
  const w = await tower(request, 1), [aid] = w.ids;
  const [close] = await sql(`select kind, n, text from wb.life_lines where kind = 'close_good' order by n limit 1`);
  await sql(`insert into wb.diary (apprentice_id, day, text, keys, tone, memo) values
             ($1, ${jan(3)}, 'Found a frog in the teapot. ' || $2, array['close_good:' || $3], 'good', 'the frog'),
             ($1, ${jan(4)}, 'Swept the stairs. ' || $2 || ' Then more stairs.', array['close_good:' || $3], 'good', 'the stairs')`, [aid, close.text, close.n]);
  const [{notes}] = await sql(`select wb.annal_notes($1, ${jan(1)}, ${jan(31)}) notes`, [w.id]);
  const texts = notes.pages.map(p => p.text);
  expect(texts).toContain('Found a frog in the teapot.');
  // only a closing line at the very end goes
  expect(texts).toContain(`Swept the stairs. ${close.text} Then more stairs.`);
});

test('each cold, craze and squabble in the notes says what it is, in the game\'s own words', async ({request}) => {
  const w = await tower(request, 2), [a, b] = w.ids;
  await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other) values
             ($1, ${jan(5)}, 'sick', 'echoes', 1, 3, null), ($1, ${jan(6)}, 'feud', 'feud_cloak', 1, 4, $2)`, [a, b]);
  const [{notes}] = await sql(`select wb.annal_notes($1, ${jan(1)}, ${jan(31)}) notes`, [w.id]);
  const about = Object.fromEntries(notes.marks.map(m => [m.key, m.about]));
  expect(about.echoes).toMatch(/^a mild ailment that goes round the tower; an apprentice who catches it writes: Caught the echoes\./);
  expect(about.feud_cloak).toMatch(/^a squabble over .*; squabbles always end in making up$/);
  for (const t of Object.values(about)) expect(t).not.toMatch(/\{/);
});
