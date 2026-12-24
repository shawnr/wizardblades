// The seasons in the apprentices' lives: what they write about, what the weather does, what the
// Chronicle says when a season turns, and the two Big Bads that keep to a season. All of it follows
// the wizards' calendar. (What a player sees of the seasons is in tests/e2e/seasons.spec.js.)
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let clock, life;
test.beforeAll(async () => {
  clock = (await sql(`select value from wb.config where key = 'clock'`))[0].value;
  life = (await sql(`select value from wb.config where key = 'life'`))[0].value;
});
test.beforeEach(async () => { await resetLimits(); await clearTowers(); });
test.afterEach(async () => {
  await sql(`update wb.config set value = $1 where key = 'clock'`, [clock]);
  await sql(`update wb.config set value = $1 where key = 'life'`, [life]);
  await sql(`update wb.config set value = 'null' where key = 'clock_at'`);   // these tests ticked the clock; for the rest it is not running
  await sql(`delete from wb.chronicle where kind = 'season'`);
});
// make it noon on game day n (day 1 is January 1, Year 1)
const setDay = n => sql(`update wb.config set value = value || jsonb_build_object('epoch', now() - make_interval(secs => (value->>'day_s')::int * ($1::float - .5))) where key = 'clock'`, [n]);
const setLife = o => sql(`update wb.config set value = value || $1::jsonb where key = 'life'`, [JSON.stringify(o)]);
const DEC1 = 335;

// a tower whose apprentices have been there a fortnight of game days, with every page written
async function pagesOn(request, day, n = 4){
  await setDay(day);
  await setLife({hard: 0, happening: 100, event: 100, weather: 100, fad: 100, season: 100, ordinary: 100});
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Leaf${i} ${w.id.slice(0, 4)}`]);
  await sql(`update wb.apprentices set joined_at = now() - interval '41 hours' where wizard_id = $1`, [w.id]);
  for (const {id} of await sql(`select id from wb.apprentices where wizard_id = $1 order by id`, [w.id])) await call(request, 'wb_apprentice', {spell: w.spell, id});
  return {
    diary: await sql(`select wb.season_of(d.day) season, d.text, d.keys from wb.diary d join wb.apprentices a on a.id = d.apprentice_id where a.wizard_id = $1`, [w.id]),
    towers: await sql(`select extract(month from wb.cal_of(t.day))::int mo, extract(day from wb.cal_of(t.day))::int d, wb.season_of(t.day) season, t.happening from wb.tower_days t where t.wizard_id = $1 order by t.day`, [w.id]),
    marks: await sql(`select m.key, wb.season_of(m.day) season from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = $1 and m.kind = 'fad' and m.step = 1 and m.other is null`, [w.id]),
  };
}

test('a season is whole months of the wizards\' calendar, the same as the pictures use', async () => {
  const rows = await sql(`select extract(month from g)::int mo, min(s) lo, max(s) hi from (select wb.cal_of(d) g, wb.season_of(d) s
    from generate_series((wb.cfg('clock')->>'base')::date, (wb.cfg('clock')->>'base')::date + 364, interval '1 day') x(t), lateral (select t::date d) y) z group by 1 order by 1`);
  expect(rows.map(r => r.lo)).toEqual(['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']);
  expect(rows.map(r => r.hi)).toEqual(rows.map(r => r.lo));
  expect((await sql(`select wb.season_of((wb.cfg('clock')->>'base')::date - 1) s`))[0].s).toBeNull();
});

test('every season has its own events, a craze, weather and Chronicle lines', async () => {
  const ev = await sql(`select key, grp, say, extra, seasons from wb.life_events where seasons is not null and not step`);
  for (const s of ['winter', 'spring', 'summer', 'autumn']){
    const own = g => ev.filter(e => e.grp === g && e.seasons.includes(s)).length;
    expect(own('happening')).toBeGreaterThanOrEqual(4);
    expect(own('day')).toBeGreaterThanOrEqual(6);
    expect(own('fad')).toBeGreaterThanOrEqual(1);
    expect(ev.filter(e => e.extra && e.extra.turn === s)).toHaveLength(1);
    expect((await sql(`select count(*)::int n from wb.life_lines where kind = 'weather' and (seasons is null or $1 = any(seasons))`, [s]))[0].n).toBeGreaterThanOrEqual(10);
    const lines = await sql(`select text from wb.life_lines where kind = $1`, ['turn_' + s]);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    for (const l of lines) expect(l.text).not.toMatch(/^In this year|opinion/i);
  }
  // the ones that used to turn up at any time of year
  const by = Object.fromEntries(ev.map(e => [e.key, e.seasons]));
  expect(by).toMatchObject({first_snow: ['winter'], leaf_collecting: ['autumn'], snowball: ['winter'], giant_pumpkin: ['autumn']});
});

for (const [season, day] of [['summer', 200], ['winter', 380]])
  test(`in ${season} the diaries only tell of ${season} things`, async ({request}) => {
    const p = await pagesOn(request, day);
    const ev = Object.fromEntries((await sql(`select key, seasons from wb.life_events`)).map(e => [e.key, e.seasons]));
    expect(p.diary.length).toBeGreaterThan(30);
    const told = [...p.diary.flatMap(d => d.keys), ...p.towers.map(t => t.happening), ...p.marks.map(m => m.key)].filter(k => k in ev);
    for (const k of told) expect(ev[k] || [season], k).toContain(season);
    expect(told.filter(k => ev[k]).length).toBeGreaterThan(5);
    // and the weather goes with them
    const wrong = (await sql(`select text from wb.life_lines where kind = 'weather' and not ($1 = any(coalesce(seasons, array[$1])))`, [season])).map(r => r.text);
    expect(wrong.length).toBeGreaterThan(3);
    for (const d of p.diary) for (const t of wrong) expect(d.text.startsWith(t), d.text).toBe(false);
    for (const d of p.diary) expect(d.text).not.toMatch(/\{\w+\}/);
  });

test('nobody misses the first snow, and it falls once', async ({request}) => {
  const p = await pagesOn(request, DEC1 + 5);
  const first = p.towers.filter(t => t.happening === 'first_snow');
  expect(first).toEqual([expect.objectContaining({mo: 12, d: 1, season: 'winter'})]);
  expect(p.towers.some(t => t.season === 'autumn')).toBe(true);
  expect(p.diary.filter(d => /first snow/i.test(d.text)).length).toBeGreaterThan(0);
});

test('the Chronicle gets one line when a season turns', async () => {
  const lines = () => sql(`select c.text, extract(month from wb.cal_of(wb.game_day(c.at)))::int mo, extract(day from wb.cal_of(wb.game_day(c.at)))::int d, c.at <= now() past from wb.chronicle c where c.kind = 'season' order by c.at`);
  await sql(`delete from wb.chronicle where kind = 'season'`);
  await setDay(DEC1 - 1); await sql('select wb.clock_tick()');
  expect(await lines()).toEqual([]);
  // the clock ticks every minute; the news is still written once, dated the first of the month
  await setDay(DEC1 + 2); for (let i = 0; i < 3; i++) await sql('select wb.clock_tick()');
  const [l, ...more] = await lines();
  expect(more).toEqual([]);
  expect(l).toEqual({text: 'The first snow fell on the 1st of December. The geese took it personally.', mo: 12, d: 1, past: true});
  // it is world news
  expect((await sql(`select wb.tower_news('season') t`))[0].t).toBe(false);
  // too late to be news: a clock that starts mid-season stays quiet
  await sql(`delete from wb.chronicle where kind = 'season'`);
  await setDay(DEC1 + 10); await sql('select wb.clock_tick()');
  expect(await lines()).toEqual([]);
  // another year, another line
  await setDay(DEC1 + 365 + 1); await sql('select wb.clock_tick()');
  const [n] = await lines();
  expect(n.text).toMatch(/^Winter came/);
});

test('snow in July waits for summer, and the endless summer for any other season', async () => {
  const lim = await sql(`select key, seasons from wb.bigbad_variants where seasons is not null order by key`);
  expect(lim).toEqual([{key: 'endless_summer', seasons: ['autumn', 'winter', 'spring']}, {key: 'july_snow', seasons: ['summer']}]);
  await setDay(20);
  await sql('delete from wb.bigbads');
  try {
    for (let i = 0; i < 90; i++) await sql('select wb.schedule_bigbad()');
    const got = await sql(`select b.variant, wb.season_of(wb.game_day(b.arrives_at)) s, v.seasons from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant`);
    expect(got).toHaveLength(90);
    expect(new Set(got.map(g => g.s)).size).toBe(4);
    for (const g of got) if (g.seasons) expect(g.seasons, g.variant).toContain(g.s);
  } finally {
    await sql('delete from wb.bigbads'); await sql(`delete from wb.chronicle where kind = 'bigbad' and at > now() - interval '5 minutes'`); await sql('select wb.schedule_bigbad()');
  }
});

// ---------------------------------------------------------------- the festivals
const FEST = {blossom_day: 102, midsummer: 171, harvest_supper: 265, midwinter: 354};   // Apr 12, Jun 20, Sep 22, Dec 20

test('each season has a festival, eight game days long, and the clock tells the page when', async ({request}) => {
  const days = await sql(`select wb.game_day_n(t::date) n, wb.festival_of(t::date) f, wb.season_of(t::date) s from generate_series((wb.cfg('clock')->>'base')::date, (wb.cfg('clock')->>'base')::date + 364, interval '1 day') t`);
  const on = days.filter(d => d.f);
  expect(on).toHaveLength(32);
  for (const [k, n] of Object.entries(FEST)) expect(on.filter(d => d.f.key === k).map(d => [d.n, d.f.nth])).toEqual(Array.from({length: 8}, (_, i) => [n + i, i + 1]));
  expect(new Set(on.map(d => d.s)).size).toBe(4);
  // eight game days are one real day
  expect(clock.day_s * 8).toBe(86400);
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  expect((await call(request, 'wb_world', {spell: w.spell})).clock.festivals.map(f => f.key)).toEqual(Object.keys(FEST));
  expect((await sql(`select wb.festival_of((wb.cfg('clock')->>'base')::date - 1) f`))[0].f).toBeNull();
});

test('a festival is in the diaries: the garlands go up, the big night, and the last day', async ({request}) => {
  const p = await pagesOn(request, FEST.midwinter + 9);
  expect(p.towers.filter(t => /^midwinter_/.test(t.happening)).map(t => [t.d, t.happening])).toEqual([[20, 'midwinter_1'], [23, 'midwinter_4'], [27, 'midwinter_8']]);
  // everybody writes about it, and nobody writes about somebody else's festival
  expect(p.diary.filter(d => /Midwinter|pine needles/.test(d.text)).length).toBeGreaterThan(6);
  for (const d of p.diary) expect(d.text).not.toMatch(/Blossom Day|Midsummer|Harvest Supper|\{\w+\}/);
});

test('the Chronicle announces a festival once', async () => {
  const lines = () => sql(`select text from wb.chronicle where kind = 'season'`);
  await sql(`delete from wb.chronicle where kind = 'season'`);
  await setDay(FEST.midsummer + 2); for (let i = 0; i < 3; i++) await sql('select wb.clock_tick()');
  expect((await lines()).map(l => l.text)).toEqual(['Midsummer is here for eight days. There is a paper sun on every tower and a bonfire at every door.']);
});

test('every Ballroom holds a dance on a festival\'s big night, and the Chronicle says it once', async ({request}) => {
  const big = FEST.harvest_supper + 3;
  await setDay(big + 1);
  await setLife({dance: 1, dance_gap: 4, hard: 0, dance_strangers: 3});
  const ws = [];
  for (let i = 0; i < 4; i++){
    const w = await makeWizard(request); ws.push(w);
    await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
    await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'ballroom')`, [w.id]);
    for (let k = 0; k < 5; k++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Jig${k} ${w.id.slice(0, 4)}`]);
    await sql(`update wb.apprentices set joined_at = now() - interval '20 hours' where wizard_id = $1`, [w.id]);
  }
  const day = (await sql(`select ((wb.cfg('clock')->>'base')::date + $1::int)::text d`, [big - 1]))[0].d;
  for (const w of ws) await sql(`select wb.plan_dance($1, $2)`, [w.id, day]);
  expect((await sql(`select count(*)::int n from wb.dances where day = $1 and host = any($2)`, [day, ws.map(w => w.id)]))[0].n).toBe(4);
  expect((await sql(`select count(*)::int n from wb.chronicle where kind = 'dance' and at >= wb.game_start($1) and at < wb.game_start($1::date + 1)`, [day]))[0].n).toBe(1);
});
