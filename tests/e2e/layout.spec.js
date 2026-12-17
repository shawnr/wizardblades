// Nothing important should spill off screen or throw errors, on desktop or phone.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test('no page errors and no sideways scrolling on any screen', async ({page, request}) => {
  await resetLimits();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  const w = await makeWizard(request, 'Layout Lark');
  await sql('delete from wb.towers');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const noSideScroll = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);

  await page.goto('/card/?db=local');
  await expect(page.locator('#slabA')).toBeVisible();
  await noSideScroll();

  await asWizard(page, w.spell);
  for (const open of [false, true]){
    await towersOpen(open);
    await page.goto('/play/?db=local');
    const home = open ? 'tower' : 'plot';
    await visible(page, home);
    for (const s of ['map', 'board', 'settings', 'plot']){
      await nav(page, s);
      await visible(page, s === 'plot' ? home : s);
      await noSideScroll();
    }
  }
  await expect(page.locator('#frame canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the maker preview shows a full character sheet beside the wizard', async ({page, isMobile}) => {
  await page.goto('/play/?preview=maker');
  await expect(page.locator('#s-maker')).toBeVisible();
  await expect(page.locator('#sheet')).toBeVisible();
  await expect(page.locator('#sh-good li')).toHaveCount(5);
  await expect(page.locator('#sh-bad li')).toHaveCount(5);
  await expect(page.locator('#sh-stats .pips')).toHaveCount(4);
  // beside the scene on wide screens, under it on phones
  expect(await page.locator('#sheet').evaluate(e => e.parentElement.id)).toBe(isMobile ? 'sheet-below' : 'frame');
});
