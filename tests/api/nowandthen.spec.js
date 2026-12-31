// Kinder to people who play now and then: two visits make a whole week of growth, and late spells come sooner.
import { test, expect } from '@playwright/test';
import { sql } from '../helpers.js';

// Monday to Sunday, a few weeks back, so the whole of each week has been and gone
const days = async (list, built) => (await sql(`with m as (select date_trunc('week', wb.pacific_day(now()))::date - 28 as mon)
  select wb.growth_days((select coalesce(array_agg(mon + d), '{}') from unnest($1::int[]) d), mon + $2::int) as n from m`, [list, built]))[0].n;

test('two visits in a week are worth all seven days, one is worth one', async () => {
  expect(await days([], 0)).toBe(0);
  expect(await days([2], 0)).toBe(1);
  expect(await days([2, 5], 0)).toBe(7);
  expect(await days([0, 1, 2, 3, 4, 5, 6], 0)).toBe(7);
  expect(await days([2, 5, 8, 15, 16], 0)).toBe(7 + 1 + 7);
  // Sunday and the Monday after are two different weeks
  expect(await days([6, 7], 0)).toBe(2);
  // a floor built on the Friday grows from the Friday, and earlier weeks do nothing for it
  expect(await days([1, 4], 4)).toBe(3);
  expect(await days([1, 4], 7)).toBe(0);
});

test('this week counts only as far as today', async () => {
  const [{n, sofar}] = await sql(`select wb.growth_days(array[t, t - 1], date_trunc('week', t)::date) as n, t - date_trunc('week', t)::date + 1 as sofar from (select wb.pacific_day(now()) as t) x`);
  expect(n).toBe(sofar);   // on a Monday yesterday belongs to last week, and today is one day either way
});

test('no spell wants more than level 18, and the order they come in is kept', async () => {
  const rows = await sql('select key, min_level from wb.spell_kinds where gear is null order by min_level, key');
  expect(Math.max(...rows.map(r => r.min_level))).toBe(18);
  const at = k => rows.find(r => r.key === k).min_level;
  expect([at('polishing_frenzy'), at('fog'), at('bathtime'), at('second_breakfast'), at('teapot_golem'), at('comet'), at('founders_song')]).toEqual([5, 5, 6, 8, 10, 15, 18]);
});

test('most Big Bads come between 8 AM and 2 PM Pacific, and some do not', async () => {
  try {
    await sql('delete from wb.bigbads');
    await sql('select wb.schedule_bigbad() from generate_series(1, 120)');
    const hours = (await sql(`select extract(hour from arrives_at at time zone 'America/Los_Angeles')::int as h from wb.bigbads`)).map(r => r.h);
    const mid = hours.filter(h => h >= 8 && h < 14).length/hours.length;
    expect(mid).toBeGreaterThan(.65); expect(mid).toBeLessThan(.97);
    expect(Math.min(...hours)).toBeGreaterThanOrEqual(5);
  } finally { await sql('delete from wb.bigbads'); await sql(`delete from wb.chronicle where kind = 'bigbad'`); await sql('select wb.schedule_bigbad()'); }
});
