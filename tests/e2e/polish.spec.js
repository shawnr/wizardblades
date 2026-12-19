// Phone and keyboard polish: the apprentice card and focus, tap sizes, a resting canvas,
// the offline screen, and the stats and floor levels on the tower screen.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call, towersOpen, frames } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

async function enter(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  return {w, t};
}

test('the apprentice card takes keyboard focus, closes with Escape, and gives focus back', async ({page, request}) => {
  const {t} = await enter(page, request, 'Keyboard Kit');
  await page.locator('#named-wrap summary').click();
  const name = page.locator(`#named button[data-app="${t.apprentices[0].id}"]`);
  const b = await name.boundingBox();
  expect(b.height).toBeGreaterThanOrEqual(44);   // big enough for a thumb
  await name.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#app-card')).toBeVisible();
  await expect(page.locator('#ap-close')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#app-card')).toBeHidden();
  await expect(name).toBeFocused();
});

test('the canvas rests on the Notice Board and wakes again on the tower', async ({page, request}) => {
  await enter(page, request, 'Resting Rue');
  await frames(page, 5);
  await nav(page, 'board');
  await visible(page, 'board');
  await page.waitForTimeout(100);   // let the last frame finish
  const a = await page.evaluate(() => window.wbStage.frames);
  await page.waitForTimeout(700);   // checking that nothing happens takes a little time
  expect(await page.evaluate(() => window.wbStage.frames)).toBeLessThanOrEqual(a + 1);
  await nav(page, 'plot');
  await visible(page, 'tower');
  await frames(page, 10);
});

test('a launch with no connection shows the offline screen, not the wizard maker', async ({page, request}) => {
  const w = await makeWizard(request, 'Offline Ollie');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.route('**/rpc/**', r => r.abort('internetdisconnected'));
  await page.goto('/play/?db=local');
  await visible(page, 'offline');
  await expect(page.locator('#s-welcome')).toBeHidden();
  await page.locator('#go-retry').click();
  await expect(page.locator('#e-offline')).toContainText('Still no crows');
  await page.unroute('**/rpc/**');
  await page.locator('#go-retry').click();
  await visible(page, 'tower');
});

test('the tower screen shows the four stats, and a floor shows its level', async ({page, request}) => {
  await enter(page, request, 'Stat Sam');
  await expect(page.locator('#tw-stats')).toHaveText(/^Your stats: Might \d+ · Wisdom \d+ · Mending \d+ · Mischief \d+ ›$/);
  await page.evaluate(() => window.wbDebugFloor(0));
  await expect(page.locator('#tw-where')).toContainText(/level \d+ · floor 1 of/);
});
