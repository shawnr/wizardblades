// Every log is dated by the wizards' calendar (a game day every 3 real hours, counting up from
// January 1, Year 1), under one heading per day. Notices show the game date; a tap shows the real time.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call } from './util.js';

let clock;
test.beforeAll(async () => { [{value: clock}] = await sql(`select value from wb.config where key = 'clock'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.posts'); await sql("delete from wb.chronicle where text like 'World: %'"); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'clock'`, [clock]); });

// the heading the page should show for game day n: "Monday, January 3, Year 1"
const heading = async n => (await sql(`select to_char(wb.game_date($1), 'FMDay, FMMonth FMDD') || ', Year ' || extract(year from wb.game_date($1))::int d`, [n]))[0].d;

test('the tower log and the Chronicle put each game date once, with the entries under it', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  // the clock started 100 real hours ago, so today is game day 34 or so
  await sql(`update wb.config set value = value || jsonb_build_object('epoch', now() - interval '100 hours') where key = 'clock'`);
  const w = await makeWizard(request, 'Dated Dot');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const [{n}] = await sql(`select wb.game_day_n(wb.game_day(now())) n`);
  // the Board keeps the 40 newest lines of world news: clear what earlier tests wrote, so these show
  await sql(`delete from wb.chronicle where not wb.tower_news(kind)`);
  // tower news: two entries yesterday (10 and 20 real minutes in: 1:20 and 2:40 am game time) and one the day before
  const at = (d, min) => `wb.game_start(wb.game_day(now()) - ${d}) + interval '${min} minutes'`;
  for (const [d, min, text] of [[1, 10, 'Swept the stairs'], [1, 20, 'Lost a sock'], [2, 30, 'Found the sock']]){
    await sql(`insert into wb.chronicle (at, text, kind, wizard_id) values (${at(d, min)}, $1, 'tower', $2)`, [text, w.id]);
    await sql(`insert into wb.chronicle (at, text, kind) values (${at(d, min)}, $1, 'event')`, ['World: ' + text]);
  }
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#log-wrap summary').click();
  const days = page.locator('#tlog > li.day');
  await expect(days.locator('b.dh')).toHaveText([await heading(n), await heading(n - 1), await heading(n - 2)]);
  const yday = days.nth(1).locator('li');
  await expect(yday).toHaveText(['2:40 am Lost a sock', '1:20 am Swept the stairs']);
  await expect(days.nth(2).locator('li')).toHaveText(['4:00 am Found the sock']);
  await expect(page.locator('#tlog')).not.toContainText('December');   // no real dates

  // the Chronicle on the Board reads the same way, and so does the line on the tower
  await expect(page.locator('#tower-chron')).toHaveText(/^The Chronicle, [A-Z][a-z]+ \d+, Year \d+\. /, {timeout: 15000});
  await nav(page, 'board');
  const ch = page.locator('#chron > li.day');
  const heads = await ch.locator('b.dh').allTextContents();
  expect(new Set(heads).size).toBe(heads.length);   // each date once
  const y = ch.filter({has: page.locator('b.dh', {hasText: await heading(n - 1)})});
  await expect(y.locator('li')).toHaveText(['2:40 am World: Lost a sock', '1:20 am World: Swept the stairs']);
  expect(errors).toEqual([]);
});

test('a notice shows its game date, and a tap on it shows when it went up in real time', async ({page, request}) => {
  await sql(`update wb.config set value = value || jsonb_build_object('epoch', now() - interval '100 hours') where key = 'clock'`);
  const w = await makeWizard(request, 'Posting Pim');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await call(request, 'wb_post', {spell: w.spell, heading: 'Lost hat', body: 'Pointy, blue.', signature: 'Pim', courier: 'raven'});
  const [{n}] = await sql(`select wb.game_day_n(wb.game_day(now())) n`);
  const [{d: today}] = await sql(`select to_char(wb.game_date($1), 'FMMonth FMDD') || ', Year ' || extract(year from wb.game_date($1))::int d`, [n]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await nav(page, 'board');
  const post = page.locator('#posts li.post').first();
  const date = post.locator('.meta button.date');
  await expect(date).toHaveText(today);
  await expect(post.locator('.meta time.real')).toBeHidden();
  await date.click();
  await expect(date).toHaveAttribute('aria-expanded', 'true');
  const real = post.locator('.meta time.real');
  await expect(real).toBeVisible();
  await expect(real).toHaveText(/^ \(posted [A-Z][a-z]{2}, [A-Z][a-z]{2} \d+, \d{1,2}:\d\d\s?(AM|PM), your time\)$/);
  await date.click();
  await expect(real).toBeHidden();
});
