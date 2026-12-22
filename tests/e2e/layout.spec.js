// Nothing important should spill off screen or throw errors, on desktop or phone.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call } from './util.js';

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
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  for (const s of ['map', 'board', 'settings', 'tower']){
    await nav(page, s);
    await visible(page, s);
    await noSideScroll();
  }
  await expect(page.locator('#frame > canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the maker preview shows a full character sheet', async ({page, isMobile}) => {
  await page.goto('/play/?preview=maker');
  await expect(page.locator('#s-maker')).toBeVisible();
  await expect(page.locator('#sheet')).toBeVisible();
  await expect(page.locator('#sh-good li')).toHaveCount(5);
  await expect(page.locator('#sh-bad li')).toHaveCount(5);
  await expect(page.locator('#sh-stats .pips')).toHaveCount(4);
  // beside the form on wide screens, under it on phones
  const form = await page.locator('.mk-fields').boundingBox(), sheet = await page.locator('#sheet').boundingBox();
  if (isMobile) expect(sheet.y).toBeGreaterThan(form.y + form.height);
  else expect(sheet.x).toBeGreaterThan(form.x + form.width);
});
