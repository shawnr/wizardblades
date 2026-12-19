// The "Wizard Blades" title in the game's header is the home button: it takes you back to your own
// whole tower (zoomed out, not visiting), and never off to the front page by accident.
import { test, expect } from './fixtures.js';
import { asMember, asWizard, nav, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });

async function home(page){
  await page.locator('#home').click();
  await expect(page).toHaveURL(/\/play\//);
  await visible(page, 'tower');
  await expect(page.locator('#tw-up')).toBeHidden();            // the whole tower, not a floor
  await expect.poll(() => page.evaluate(() => window.wbTowerZoom())).toBe(1);
  await expect(page.locator('#chipR')).not.toContainText('Visiting');
  await expect(page.locator('#nav-home')).toHaveAttribute('aria-pressed', 'true');
}

test('the title takes you home to your whole tower from a floor, a visit, the map and the board', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Homing Hal'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const n = await makeWizard(request, 'Faraway Fen'); await call(request, 'wb_place', {spell: n.spell, x: 1000, y: 470});
  const nt = await call(request, 'wb_tower', {spell: n.spell});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#chipL')).toContainText('Homing Hal');

  // from inside a floor
  await page.evaluate(() => window.wbDebugFloor(0));
  await expect(page.locator('#tw-up')).toBeVisible();
  await home(page);

  // from another wizard's tower
  await page.evaluate(id => window.wbWatch(id), nt.id);
  await expect(page.locator('#chipL')).toContainText('Faraway Fen');
  await home(page);
  await expect(page.locator('#chipL')).toContainText('Homing Hal');

  // from the other tabs
  await nav(page, 'map'); await visible(page, 'map');
  await home(page);
  await nav(page, 'board'); await visible(page, 'board');
  await home(page);
  expect(errors).toEqual([]);
});

test('on the wizard maker the title stays put, so a stray tap never throws away a half-made wizard', async ({page}) => {
  await asMember(page);
  await page.goto('/play/?db=local');
  await visible(page, 'welcome');
  await page.locator('#go-make').click();
  await visible(page, 'maker');
  await page.locator('#home').click();
  await expect(page).toHaveURL(/\/play\//);
  await visible(page, 'maker');
});
