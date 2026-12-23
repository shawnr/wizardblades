// The game clock: one game day every 3 real hours, so eight a real day. Apprentice life runs on
// it (routines, diaries, the life sim); floor levels, the daily prank, kettle duty and the Big Bad
// stay on real Pacific days. Game days are stored as dates counting up from clock.base.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let clock;
test.beforeAll(async () => { clock = (await sql(`select value from wb.config where key = 'clock'`))[0].value; });
test.beforeEach(async () => { await resetLimits(); await clearTowers(); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'clock'`, [clock]); });
// start the clock a few real days ago, so there are numbered game days behind us
const clockFrom = h => sql(`update wb.config set value = value || jsonb_build_object('epoch', now() - make_interval(hours => $1)) where key = 'clock'`, [h]);
const one = async (q, args = []) => Object.values((await sql(q, args))[0])[0];

test('a game day lasts three real hours, and its clock face runs midnight to midnight', async () => {
  const c = await one(`select value from wb.config where key = 'clock'`);
  expect(c.day_s).toBe(10800);
  const at = (h) => `('${c.epoch}'::timestamptz + interval '${h} hours')`;
  expect(await one(`select wb.game_day(${at(0)})::text`)).toBe(c.base);
  expect(await one(`select wb.game_day(${at(2.999)})::text`)).toBe(c.base);
  expect(await one(`select (wb.game_day(${at(3)}) - $1::date)`, [c.base])).toBe(1);
  expect(await one(`select (wb.game_day(${at(24)}) - $1::date)`, [c.base])).toBe(8);   // eight a real day
  expect(await one(`select wb.game_minute(${at(1.5)})`)).toBe(720);                   // noon, halfway through
  expect(await one(`select wb.game_minute(${at(3 - 0.001)})`)).toBe(1439);
  // a routine's minute m happens m/1440 of the way through the game day
  expect(await one(`select extract(epoch from wb.routine_at(wb.game_day(${at(7)}), 720) - ${at(7.5)})::int`)).toBe(0);
  // players see Day 1, Day 2...; days from before the clock have no number
  expect(await one(`select wb.game_day_n($1::date + 11)`, [c.base])).toBe(12);
  expect(await one(`select wb.game_day_n('2026-12-01')`)).toBeNull();
});

test('a day in real life is eight diary pages, each numbered by its game day', async ({request}) => {
  await clockFrom(100);
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const id = t.apprentices[0].id;
  await sql(`update wb.apprentices set joined_at = now() - interval '24 hours' where id = $1`, [id]);
  const p = await call(request, 'wb_apprentice', {spell: w.spell, id});
  expect(p.diary.length).toBeGreaterThanOrEqual(8);
  expect(p.diary.length).toBeLessThanOrEqual(9);
  const today = await one(`select wb.game_day_n(wb.game_day(now()))`);
  expect(p.today.n).toBe(today);
  expect(p.diary[0].n).toBe(today - 1);   // yesterday's page, newest first
  for (let i = 1; i < p.diary.length; i++) expect(p.diary[i].n).toBe(p.diary[i - 1].n - 1);
});

test('the tower and the card tell the time by the game clock', async ({request}) => {
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.rules.clock).toMatchObject({day_s: 10800});
  const m = await one(`select wb.game_minute(now())`);
  const a = t.apprentices[0];
  // until: the game minute the block ends, and the real moment that is
  expect(a.until_m).toBeGreaterThan(m - 1);
  expect(a.until_m).toBeLessThanOrEqual(1440);
  const start = Date.parse(await one(`select wb.game_start(wb.game_day(now()))`));
  expect(Math.abs(Date.parse(a.until) - (start + a.until_m * 10800e3 / 1440))).toBeLessThan(1000);
  // a game hour is 7.5 real minutes, so nothing on the card is more than 3 hours old
  const card = await call(request, 'wb_apprentice', {spell: w.spell, id: a.id});
  for (const b of card.today.blocks) expect(Date.parse(b.start)).toBeGreaterThanOrEqual(start - 1000);
  // opening the card settles today's events (a cold can put someone to bed), so ask the tower again after it
  const now = (await call(request, 'wb_tower', {spell: w.spell})).apprentices.find(x => x.id === a.id);
  expect(card.today.now).toMatchObject({what: now.what, doing: now.doing});
});

test('floor levels, the daily prank and kettle duty stay on real days', async () => {
  for (const f of ['wb.who', 'wb.prank_ready', 'wb.floor_days', 'wb.active_at'])
    expect(await one(`select pg_get_functiondef($1::regproc) like '%pacific_day%'`, [f])).toBe(true);
  expect(await one(`select pg_get_functiondef('wb.tea_duty'::regproc) like '%game_day(now())%'`)).toBe(true);   // only its diary note moves
});

test('the wizards\' calendar counts game days from January 1, Year 1, like ours', async () => {
  const c = await one(`select value from wb.config where key = 'clock'`);
  expect(c.year).toBe(1);
  expect(await one(`select wb.game_date(1)::text`)).toBe('0001-01-01');
  expect(await one(`select wb.game_date(32)::text`)).toBe('0001-02-01');
  expect(await one(`select wb.game_date(366)::text`)).toBe('0002-01-01');   // Year 1 is no leap year
  expect(await one(`select wb.game_date(0)`)).toBeNull();                   // before the clock: no date
  const at = h => `('${c.epoch}'::timestamptz + interval '${h} hours')`;
  expect(await one(`select wb.game_date_words(${at(1)})`)).toBe('1st of January, Year 1');
  expect(await one(`select wb.game_date_words(${at(3 * 31 + 1)})`)).toBe('1st of February, Year 1');
  expect(await one(`select wb.game_date_words(${at(-1)})`)).toBeNull();
});
