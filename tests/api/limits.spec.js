// Rate limits keep a small counter per caller, action and slot instead of a row per call
// (Shawn, Dec 19 review: "a lot of rows ... could linger and create cruft").
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, newIp } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(() => resetLimits());
// the battle clock also puts bands and a Big Bad on the calendar: leave none behind for other files
test.afterAll(async () => {
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');
  await sql(`update wb.config set value = 'null' where key = 'clock_at'`);   // other files expect the clock stopped
});

test('a hundred tower polls make one counter row, not a hundred', async ({request}) => {
  const ip = newIp(), w = await makeWizard(request);
  await resetLimits();
  for (let i = 0; i < 100; i++) await call(request, 'wb_me', {spell: w.spell}, ip);
  const rows = await sql(`select n from wb.limits where action = 'spell' and who = $1`, [ip]);   // the wizard has a counter of their own too
  expect(rows.length).toBeLessThanOrEqual(2);          // a slot boundary can split them in two
  expect(rows.reduce((a, r) => a + r.n, 0)).toBe(100);
});

test('a limit counts the whole window and lets go once it has passed', async () => {
  const [{a}] = await sql(`select wb.allow('t', 'x', 2, interval '1 hour') as a`);
  const [{b}] = await sql(`select wb.allow('t', 'x', 2, interval '1 hour') as b`);
  const [{c}] = await sql(`select wb.allow('t', 'x', 2, interval '1 hour') as c`);
  expect([a, b, c]).toEqual([true, true, false]);
  // move the counter back a little over an hour: the door opens again
  await sql(`update wb.limits set slot = slot - interval '71 minutes' where who = 't'`);
  const [{d}] = await sql(`select wb.allow('t', 'x', 2, interval '1 hour') as d`);
  expect(d).toBe(true);
  // slots split a window into six (at least a second each)
  const [{s}] = await sql(`select extract(epoch from wb.limit_slot('1 hour', '2026-12-19 10:17:31+00'))::bigint::text as s`);
  expect(s).toBe(String(Date.UTC(2026, 11, 19, 10, 10) / 1000));
});

test('the battle clock sweeps counters older than two days', async () => {
  await sql(`insert into wb.limits (who, action, slot, n) values ('old', 'x', now() - interval '3 days', 5), ('new', 'x', wb.limit_slot('1 hour'), 1)`);
  await sql('select wb.clock_tick()');
  const left = await sql(`select who from wb.limits where action = 'x' order by who`);
  expect(left.map(r => r.who)).toEqual(['new']);
});

test('the old row-per-call table is gone', async () => {
  const [{t}] = await sql(`select to_regclass('wb.actions') as t`);
  expect(t).toBeNull();
});
