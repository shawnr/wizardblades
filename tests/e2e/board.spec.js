// The Notice Board in the browser.
import { test, expect } from '@playwright/test';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.beforeEach(async () => { await resetLimits(); await towersOpen(false); await sql('delete from wb.towers'); await sql('delete from wb.posts'); });

async function wizardWithTower(request, name, x){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y: 470});
  return w;
}

test('post by raven and goose; text stays text', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Poster Pip', 600);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'plot');
  await nav(page, 'board');
  await expect(page.locator('#posts')).toContainText('The board is empty');
  await page.locator('#h-in').fill('Hello <b>Reaches</b>');
  await page.locator('#b-in').fill('<img src=x onerror="window.pwned=1"> I brought biscuits.');
  await page.locator('#sig-in').fill('Pip');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toHaveText('The raven is off.');
  const first = page.locator('#posts li.post').first();
  await expect(first.locator('h3')).toHaveText('Hello <b>Reaches</b>');
  await expect(first).toContainText('— Pip');
  expect(await first.locator('img, b').count()).toBe(0);
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();

  await page.locator('input[value=goose]').check();
  await page.locator('#h-in').fill('HONK');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('Pinned for an hour');
  await expect(page.locator('#posts li.post').first()).toHaveClass(/pinned/);
  await page.locator('#h-in').fill('HONK again');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('once a day');
  await expect(page.locator('#e-post')).toHaveClass('err');
});

test('snail post waits a day and says so', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Slow Sal', 600);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'board');
  await page.locator('input[value=snail]').check();
  await page.locator('#h-in').fill('Eventually');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('See you tomorrow');
  await expect(page.locator('#posts')).not.toContainText('Eventually');
  await page.reload();
  await nav(page, 'board');
  await expect(page.locator('#e-post')).toContainText('1 of your notices is still on the way');
});

test('a paper dragon letter reaches one tower, with a badge', async ({page, request, browser}) => {
  const a = await wizardWithTower(request, 'Sender Sage', 500);
  const b = await wizardWithTower(request, 'Receiver Reed', 900);
  await asWizard(page, a.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'board');
  await page.locator('input[value=dragon]').check();
  await expect(page.locator('#to-wrap')).toBeVisible();
  await page.locator('#to-in').selectOption({label: 'Receiver Reed'});
  await page.locator('#h-in').fill('For your eyes');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('paper dragon has flown');
  await expect(page.locator('#posts')).not.toContainText('For your eyes');

  const ctx = await browser.newContext(page.context()._options || {});
  const p2 = await ctx.newPage();
  await asWizard(p2, b.spell);
  await p2.goto('/play/?db=local');
  await visible(p2, 'plot');
  await expect(p2.locator('#nletters')).toHaveText('1');
  await nav(p2, 'board');
  await expect(p2.locator('#letters')).toContainText('For your eyes');
  await expect(p2.locator('#nletters')).toBeHidden();
  await ctx.close();
});

test('flagging a notice', async ({page, request}) => {
  const a = await wizardWithTower(request, 'Flagger Flo', 600);
  await call(request, 'wb_post', {spell: a.spell, courier: 'raven', heading: 'Questionable', body: '', signature: ''});
  await asWizard(page, a.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'board');
  const flag = page.locator('#posts li.post', {hasText: 'Questionable'}).getByRole('button', {name: 'Flag this notice for review'});
  await flag.click();
  await expect(flag).toHaveText('Flagged');
  await expect(flag).toBeDisabled();
  const [{flags}] = await sql(`select flags from wb.posts where heading = 'Questionable'`);
  expect(flags).toBe(1);
});
