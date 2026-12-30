// Fixes from the Dec 19 code review, in the browser.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, nav } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql('delete from wb.towers'); });

test('a tower poll that set out before the kettle went on does not undo it', async ({page, request}) => {
  const w = await makeWizard(request, 'Slow Crow');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`update wb.towers set minions = 10, tea = 0.5, kettle_at = null, settled_at = now() where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#kettle')).toBeEnabled();
  // the next look at the tower is answered before the kettle, but arrives after it
  let release, held = false; const gate = new Promise(r => { release = r; });
  await page.route('**/rest/v1/rpc/wb_tower', async route => {
    if (held) return route.continue();
    held = true;
    const stale = await route.fetch();
    await gate; await route.fulfill({response: stale});
  });
  await nav(page, 'map'); await nav(page, 'tower');
  await expect.poll(() => held).toBe(true);
  await page.locator('#kettle').click();
  await expect(page.locator('#kettle')).toContainText('boiling');
  release();
  await page.waitForTimeout(300);
  await expect(page.locator('#kettle')).toContainText('boiling');
  await expect(page.locator('#tea-note')).toContainText('Tea is at 55%');
});
