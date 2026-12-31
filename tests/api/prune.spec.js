// The nightly tidy-up (wb.prune, pg_cron 'nightly-prune'): 30 days of non-permanent records,
// and the world's history kept for good.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, freeSpot, clearTowers } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); });
// towers another file left standing could be on the plots used here
test.beforeAll(clearTowers);

async function towerWithApprentice(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  const [a] = await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums') returning id`, [w.id, `Pruner ${w.id.slice(0, 6)}`]);
  return {...w, aid: a.id};
}
const old = `wb.game_day(now() - interval '40 days')`, fresh = `wb.game_day(now() - interval '2 days')`;
const count = async (q, p) => (await sql(`select count(*)::int n from ${q}`, p))[0].n;

test('the window is 30 days, kept in config', async () => {
  const [{value}] = await sql(`select value from wb.config where key = 'keep'`);
  expect(value.days).toBe(30);
  expect(value.tower_log).toBe(20);
});

test('old apprentice records go, recent ones stay', async ({request}) => {
  const w = await towerWithApprentice(request);
  const o = await towerWithApprentice(request);
  const [{key}] = await sql(`select key from wb.life_events where cool <= 60 and grp = 'fad' limit 1`);
  for (const d of [old, fresh]){
    await sql(`insert into wb.diary (apprentice_id, day, text, keys) values ($1, ${d}, 'A day.', '{}')`, [w.aid]);
    await sql(`insert into wb.tea_notes (apprentice_id, day, text) values ($1, ${d}, 'Tea.')`, [w.aid]);
    await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, ${d}, 'sick', 'x', 1, 2)`, [w.aid]);
    await sql(`insert into wb.app_visits (apprentice_id, day, host, reason, m0, m1, idx) values ($1, ${d}, $2, 'help', 600, 700, 0)`, [w.aid, o.id]);
    await sql(`insert into wb.app_visit_days (wizard_id, day) values ($1, ${d})`, [w.id]);
    await sql(`insert into wb.dances (host, day) values ($1, ${d})`, [w.id]);
    await sql(`insert into wb.tower_days (wizard_id, day) values ($1, ${d})`, [w.id]);
  }
  // an old fad: its first day stays (the same fad never comes back), its later days go
  await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, ${old}, 'fad', $2, 1, 3), ($1, ${old} + 1, 'fad', $2, 2, 3)`, [w.aid, key]);
  // a birthday is on a one-game-year cooldown, so its page outlives the window
  await sql(`insert into wb.diary (apprentice_id, day, text, keys) values ($1, ${old} - 1, 'My birthday!', '{birthday_mine}')`, [w.aid]);
  // a visit day is how floors and spells grow, so it stays however old
  await sql(`insert into wb.visits (wizard_id, day) values ($1, current_date - 60) on conflict do nothing`, [w.id]);

  const [{p}] = await sql(`select wb.prune() p`);
  expect(p.diary).toBeGreaterThanOrEqual(1);

  const days = async t => (await sql(`select array_agg(day - ${fresh} order by day) d from wb.${t} where ${t === 'app_visit_days' || t === 'tower_days' ? 'wizard_id' : t === 'dances' ? 'host' : 'apprentice_id'} = $1`,
    [t.match(/visit_days|tower_days|dances/) ? w.id : w.aid]))[0].d;
  for (const t of ['tea_notes', 'app_visits', 'app_visit_days', 'dances', 'tower_days']) expect(await days(t), t).toEqual([0]);
  const diary = await sql(`select text from wb.diary where apprentice_id = $1 order by day`, [w.aid]);
  expect(diary.map(r => r.text)).toEqual(['My birthday!', 'A day.']);
  const marks = await sql(`select kind, step, day = ${fresh} as recent from wb.life_marks where apprentice_id = $1 order by day`, [w.aid]);
  expect(marks).toEqual([{kind: 'fad', step: 1, recent: false}, {kind: 'sick', step: 1, recent: true}]);
  expect(await count(`wb.visits where wizard_id = $1 and day = current_date - 60`, [w.id])).toBe(1);
  // the apprentice's card and diary still open, and the days since are written as usual
  const card = await call(request, 'wb_apprentice', {spell: w.spell, id: w.aid});
  expect(card.diary.length).toBeGreaterThan(1);
});

test('a tower log keeps its newest lines and its founding; the world Chronicle keeps everything', async ({request}) => {
  const w = await towerWithApprentice(request);
  // 25 old tower lines: the newest 20 of the tower's log stay
  await sql(`insert into wb.chronicle (at, text, kind, wizard_id) select now() - interval '40 days' - make_interval(mins => g), 'old tower news ' || g, 'tower', $1 from generate_series(1, 25) g`, [w.id]);
  await sql(`insert into wb.chronicle (at, text, kind, wizard_id) values (now() - interval '50 days', 'old world news', 'event', $1),
             (now() - interval '50 days', 'old milestone', 'milestone', $1), (now() - interval '50 days', 'old founding', 'place', $1)`, [w.id]);
  await sql(`select wb.prune()`);
  const left = await sql(`select kind, count(*)::int n from wb.chronicle where wizard_id = $1 group by kind`, [w.id]);
  const by = Object.fromEntries(left.map(r => [r.kind, r.n]));
  expect((by.tower || 0) + (by.apprentice || 0) + (by.heart || 0)).toBe(20);
  expect(await count(`wb.chronicle where wizard_id = $1 and text = 'old tower news 1'`, [w.id])).toBe(1);
  expect(await count(`wb.chronicle where wizard_id = $1 and text = 'old tower news 25'`, [w.id])).toBe(0);
  expect(by.event).toBeGreaterThanOrEqual(1);
  expect(by.milestone).toBe(1);
  expect(by.place).toBeGreaterThanOrEqual(1);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.log.length).toBe(20);
});

test('spent mail, Spells of Return, gifts and old battle taps go', async ({request}) => {
  const w = await towerWithApprentice(request);
  const o = await towerWithApprentice(request);
  const tag = `prune-${w.id.slice(0, 8)}@example.test`;
  await sql(`insert into wb.outbox (to_email, subject, body, kind, created_at, sent_at, attempts) values
    ($1, 'old sent', '', 'digest', now() - interval '41 days', now() - interval '40 days', 1),
    ($1, 'old failed', '', 'digest', now() - interval '41 days', null, 5),
    ($1, 'old waiting', '', 'digest', now() - interval '41 days', null, 2),
    ($1, 'new sent', '', 'digest', now() - interval '2 days', now() - interval '2 days', 1)`, [tag]);
  await sql(`insert into wb.rekeys (wizard_id, expires_at) values ($1, now() - interval '40 days'), ($1, now() + interval '1 day')`, [w.id]);
  const [{key: item}] = await sql(`select key from wb.shop_items limit 1`);
  await sql(`insert into wb.sent_items (item, from_id, to_id, at, until) values ($1, $2, $3, now() - interval '41 days', now() - interval '40 days'), ($1, $2, $3, now(), now() + interval '1 hour')`, [item, o.id, w.id]);
  await sql(`insert into wb.tea_chaos_seen (wizard_id, key, at) values ($1, 'x', now() - interval '40 days'), ($1, 'y', now())`, [w.id]);
  // a band settled 40 days ago keeps its result, loses its taps; a fresh one keeps both
  const band = async ago => (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, outcome, resolved_at)
    values ('geese', now() - $2::interval, now() - $2::interval, array[$1::uuid], 0, 0, 'rout', now() - $2::interval) returning id`, [w.id, ago]))[0].id;
  const oldBand = await band('40 days'), newBand = await band('1 day');
  for (const b of [oldBand, newBand]) await sql(`insert into wb.strikes (invasion_id, wizard_id, n, spell) values ($1, $2, 1, 'duet')`, [b, w.id]);
  const [{id: drill}] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, outcome, resolved_at, drill)
    values ('geese', now() - interval '40 days', now() - interval '40 days', array[$1::uuid], 0, 0, 'rout', now() - interval '40 days', true) returning id`, [w.id]);
  const [{key: variant}] = await sql(`select key from wb.bigbad_variants limit 1`);
  const [{id: bb}] = await sql(`insert into wb.bigbads (variant, forecast_at, arrives_at, outcome) values ($1, now() - interval '400 days', now() - interval '400 days', 'rout') returning id`, [variant]);
  await sql(`insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell) values ($1, 1, $2, 1, 'duet')`, [bb, w.id]);
  const [{id: bbDrill}] = await sql(`insert into wb.bigbads (variant, forecast_at, arrives_at, outcome, drill, drill_by) values ($1, now() - interval '400 days', now() - interval '400 days', 'rout', true, $2) returning id`, [variant, w.id]);

  // a post hidden by flags for the whole window goes; a fresh hidden one waits for the founder; a shown one stays
  const post = async (hidden, ago) => (await sql(`insert into wb.posts (wizard_id, courier, body, hidden, created_at, deliver_at)
    values ($1, 'raven', 'post', $2, now() - $3::interval, now() - $3::interval) returning id`, [w.id, hidden, ago]))[0].id;
  const oldHidden = await post(true, '40 days'), newHidden = await post(true, '2 days'), oldShown = await post(false, '40 days');
  await sql(`insert into wb.flags (post_id, wizard_id) values ($1, $2)`, [oldHidden, o.id]);

  await sql(`select wb.prune()`);
  expect(await count(`wb.posts where id = any($1)`, [[oldHidden, newHidden, oldShown]])).toBe(2);
  expect(await count(`wb.posts where id = $1`, [oldHidden])).toBe(0);
  expect(await count(`wb.flags where post_id = $1`, [oldHidden])).toBe(0);
  await sql(`delete from wb.posts where id = any($1)`, [[newHidden, oldShown]]);
  expect((await sql(`select subject from wb.outbox where to_email = $1 order by id`, [tag])).map(r => r.subject)).toEqual(['old waiting', 'new sent']);
  expect(await count(`wb.rekeys where wizard_id = $1`, [w.id])).toBe(1);
  expect(await count(`wb.sent_items where to_id = $1`, [w.id])).toBe(1);
  expect((await sql(`select key from wb.tea_chaos_seen where wizard_id = $1`, [w.id])).map(r => r.key)).toEqual(['y']);
  expect(await count(`wb.invasions where id = $1`, [oldBand])).toBe(1);
  expect(await count(`wb.strikes where invasion_id = $1`, [oldBand])).toBe(0);
  expect(await count(`wb.strikes where invasion_id = $1`, [newBand])).toBe(1);
  expect(await count(`wb.invasions where id = $1`, [drill])).toBe(0);
  expect(await count(`wb.bigbads where id = $1`, [bb])).toBe(1);
  expect(await count(`wb.siege_casts where bigbad_id = $1`, [bb])).toBe(0);
  expect(await count(`wb.bigbads where id = $1`, [bbDrill])).toBe(0);
  await sql(`delete from wb.bigbads where id = $1`, [bb]);
});

test('the prune runs every night and nobody can call it from the page', async ({request}) => {
  const src = (await import('node:fs')).readFileSync(new URL('../../supabase/migrations/20261220150000_nightly_prune.sql', import.meta.url), 'utf8');
  expect(src).toMatch(/cron\.schedule\('nightly-prune', '41 11 \* \* \*', 'select wb\.prune\(\)'\)/);
  const [{ok}] = await sql(`select has_function_privilege('anon', 'wb.prune(timestamptz)', 'execute') ok`);
  expect(ok).toBe(false);
  // it reports what it took, table by table
  const [{p}] = await sql(`select wb.prune() p`);
  expect(Object.keys(p)).toEqual(expect.arrayContaining(['diary', 'life_marks', 'tower_log', 'outbox', 'rekeys', 'hidden_posts']));
});
