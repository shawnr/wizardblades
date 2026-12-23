// Cards over the tower (an apprentice's life, a replay's results) never hide under the control panel,
// and taps on them stay on them.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

async function setup(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  // two weeks of diary, so the card has to scroll
  await sql(`update wb.apprentices set joined_at = now() - interval '14 days' where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  return {w, t};
}
const box = (page, sel) => page.locator(sel).boundingBox();

test('the apprentice card sits clear of the control panel, and the panel and card take turns on phones', async ({page, request, isMobile}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const {t} = await setup(page, request, 'Card Clear');
  expect(await page.evaluate(() => localStorage.getItem('wb.drawer'))).not.toBe('closed');
  await page.locator('#named-wrap summary').click();
  // the names list is not rebuilt every second, so a tap can't fall between two rebuilds
  const name = page.locator(`#named button[data-app="${t.apprentices[0].id}"]`);
  const mark = await name.evaluate(b => (b.dataset.mark = 'kept'));
  await page.waitForTimeout(2200);
  expect(await name.evaluate(b => b.dataset.mark)).toBe(mark);
  await name.click();
  const card = page.locator('#app-card');
  await expect(card).toBeVisible();
  await page.waitForTimeout(400);   // the panel slides aside and the card settles
  const c = await box(page, '#app-card'), d = await box(page, '#s-tower');
  if (isMobile) expect(c.y + c.height).toBeLessThanOrEqual(d.y + 1);   // above the resource bar
  else expect(c.x + c.width).toBeLessThanOrEqual(d.x + 1);             // left of the side panel
  // the last diary line can be scrolled into the clear
  await page.locator('#ap-diary li').last().scrollIntoViewIfNeeded();
  const last = await box(page, '#ap-diary li:last-child');
  if (isMobile) expect(last.y + last.height).toBeLessThanOrEqual(d.y + 1);
  // a card pushing the panel aside doesn't change how the player left it
  expect(await page.evaluate(() => localStorage.getItem('wb.drawer'))).not.toBe('closed');
  if (isMobile){
    // opening the panel from the resource bar puts the card away instead of covering it
    await page.locator('#res').click();
    await expect(card).toBeHidden();
    await expect(page.locator('#s-tower')).not.toHaveClass(/closed/);
  }
  // closing the card doesn't also zoom into whatever floor was behind the button
  await name.click();
  await expect(card).toBeVisible();
  await page.locator('#ap-close').click();
  await expect(card).toBeHidden();
  await page.waitForTimeout(300);
  await expect(page.locator('#tw-clock')).toHaveText(/^\d{1,2}:\d\d (am|pm) [A-Z][a-z]{2} \d+$/);   // the whole tower again, with the game clock
  if (isMobile) await expect(page.locator('#s-tower')).not.toHaveClass(/closed/);   // the panel comes back
  expect(errors).toEqual([]);
});

test('a card about a neighbour\'s apprentice doesn\'t follow you home', async ({page, request}) => {
  const {w} = await setup(page, request, 'Home Body');
  const n = await makeWizard(request, 'Next Door');
  await call(request, 'wb_place', {spell: n.spell, x: 1100, y: 470});
  const nt = await call(request, 'wb_tower', {spell: n.spell});
  await page.evaluate(id => window.wbWatch(id), nt.id);
  await expect(page.locator('#tw-mine')).toBeVisible();
  await page.locator('#named-wrap summary').click();
  await page.locator(`#named button[data-app="${nt.apprentices[0].id}"]`).click();
  await expect(page.locator('#app-card')).toBeVisible();
  await page.locator('#tw-mine').click();
  await expect(page.locator('#app-card')).toBeHidden();
  await expect(page.locator('#tw-mine')).toBeHidden();
  expect(w.id).toBeTruthy();
});
