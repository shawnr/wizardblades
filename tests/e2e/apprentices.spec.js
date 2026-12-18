// Tap a named apprentice to read their life and diary, then follow them on screen.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

test('an apprentice\'s life, diary, and following them on screen', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Diary Dee');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  await sql(`update wb.apprentices set joined_at = now() - interval '3 days' where wizard_id = $1`, [w.id]);
  // a life story so far, and a cold today
  await sql(`update wb.apprentices set story = '[{"day": "2026-12-10", "text": "Got a new wand"}]' where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, (now() at time zone 'America/Los_Angeles')::date, 'sick', 'hiccups', 1, 2)`, [t.apprentices[0].id]);
  // and a long-running rival
  const [riv] = await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Bramble Rook', 'hums') returning id`, [w.id]);
  await sql(`insert into wb.bonds (a, b, kind, since) values ($1, $2, 'rival', current_date - 5)`, [t.apprentices[0].id, riv.id]);
  await sql(`update wb.bigbads set arrives_at = now() + interval '13 hours', variant = (select key from wb.bigbad_variants order by length(name) desc limit 1) where outcome is null`);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  await page.locator(`#named button[data-app="${t.apprentices[0].id}"]`).click();
  const card = page.locator('#app-card');
  await expect(card).toBeVisible();
  await expect(page.locator('#ap-name')).toHaveText(t.apprentices[0].name);
  await expect(page.locator('#ap-traits')).toContainText('Likes');
  await expect(page.locator('#ap-traits')).toContainText('Afraid of');
  await expect(page.locator('#ap-bio')).toContainText('Grew up');
  await expect(page.locator('#ap-now')).toContainText('has the hiccups');
  await expect(page.locator('#ap-story')).toContainText('Got a new wand');
  await expect(page.locator('#ap-people')).toContainText('Rival: Bramble Rook.');
  await expect(page.locator('#ap-diary li')).toHaveCount(3);   // three finished days; today's page comes tomorrow
  await expect(page.locator('#ap-diary li').first()).toContainText(/hearth/i);
  await page.locator('#ap-follow').click();
  await expect(card).toBeHidden();
  await expect(page.locator('#tw-where')).toContainText('Hearth');
  expect(await page.evaluate(() => window.wbFollowing())).toBe(t.apprentices[0].name);
  // a Big Bad with a long name, due today: its alarm must not cover the zoom-out button
  await expect(page.locator('#tw-alert')).toBeVisible();
  const up = await page.locator('#tw-up').boundingBox(), alarm = await page.locator('#tw-alert').boundingBox();
  expect(up.x + up.width).toBeLessThanOrEqual(alarm.x);
  await page.waitForTimeout(500);
  await page.locator('#tw-up').click();
  expect(await page.evaluate(() => window.wbFollowing())).toBeNull();
  expect(errors).toEqual([]);
});
