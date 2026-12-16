// Nothing important should spill off screen or throw errors, on desktop or phone.
import { test, expect } from '@playwright/test';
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

  await page.goto('/?db=local');
  await expect(page.locator('#slabA')).toBeVisible();
  await noSideScroll();

  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'plot');
  for (const s of ['map', 'board', 'settings', 'plot']){
    await nav(page, s);
    await visible(page, s);
    await noSideScroll();
  }
  await expect(page.locator('#frame canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
