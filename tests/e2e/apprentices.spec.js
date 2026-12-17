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
  await expect(page.locator('#ap-diary li')).toHaveCount(4);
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
