// The tower's log in the panel; the world chronicle keeps to world news.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

test('the tower log lists this tower\'s news, and the Board chronicle does not', async ({page, request}) => {
  const w = await makeWizard(request, 'Logging Lou');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`update wb.towers set lore = 500 where wizard_id = $1`, [w.id]);
  await call(request, 'wb_act', {spell: w.spell, act: 'foreman'});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const log = page.locator('#log-wrap');
  await expect(log).toBeVisible();
  await log.locator('summary').click();
  await expect(page.locator('#tlog')).toContainText('Logging Lou hired a Foreman');
  await expect(page.locator('#tlog')).not.toContainText('In this year');
  await page.locator('#nav button[data-go="board"]').click();
  await expect(page.locator('#chron')).toContainText('Logging Lou');
  await expect(page.locator('#chron')).not.toContainText('hired a Foreman');
  await expect(page.locator('#chron')).toContainText('The wizard Logging Lou');
});
