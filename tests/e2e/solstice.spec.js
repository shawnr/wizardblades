// The front page keeps a vigil until the solstice: the card is sealed, the spell still works,
// and a device holding the founder's key can make wizards early.
import { test, expect } from './fixtures.js';
import { asMember, visible, sql, resetLimits, makeWizard, call, closeDoors, openDoors, setFounderKey, FOUNDER_KEY, newEmail } from './util.js';

test.beforeEach(async () => { await resetLimits(); });
test.afterEach(() => openDoors());

test('before the solstice: a countdown, a sealed card, and the spell still works', async ({page, request}) => {
  await sql('delete from wb.towers');
  const w = await makeWizard(request, 'Vigil Vesper');
  await call(request, 'wb_place', {spell: w.spell, x: 700, y: 430});
  await closeDoors('3 days 2 hours');
  await page.goto('/?db=local');
  await expect(page.locator('body')).toHaveAttribute('data-gate', 'sealed');
  await expect(page.locator('#vigil')).toBeVisible();
  await expect(page.locator('#cd-d')).toHaveText('3');
  await expect(page.locator('#cd-h')).toHaveText(/^0[12]$/);
  await expect(page.locator('#cd-when')).toContainText(/\d{1,2}:\d{2}/);
  // the seconds move
  const s0 = await page.locator('#cd-s').textContent();
  await expect(page.locator('#cd-s')).not.toHaveText(s0);
  // the card is sealed: no link, and a tap goes nowhere
  const card = page.locator('#present');
  await expect(card).toHaveAttribute('aria-disabled', 'true');
  await expect(card).not.toHaveAttribute('href', /.+/);
  await expect(card).toContainText('sealed');
  await card.click();
  await expect(page).toHaveURL(/\/\?db=local$/);
  // the vigil and both ways in still fit, without sideways scrolling
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await expect(page.locator('#speak')).toBeInViewport();
  // a wizard who already has a spell walks in
  await page.locator('#speak').click();
  await page.locator('#w1').fill(w.spell);
  await page.locator('#utter').click();
  await page.waitForURL(/\/play\/\?db=local$/);
  await visible(page, 'tower');
});

test("the founder's key from the address bar unseals the card on this device", async ({page}) => {
  await closeDoors(); await setFounderKey();
  await page.goto('/?db=local&key=' + encodeURIComponent(FOUNDER_KEY));
  await expect(page.locator('body')).toHaveAttribute('data-gate', 'early');
  await expect(page).toHaveURL(/\/\?db=local$/);   // the key leaves the address bar
  expect(await page.evaluate(() => localStorage.getItem('wb.early'))).toBe(FOUNDER_KEY);
  await expect(page.locator('#cd-key')).toContainText('accepted');
  await expect(page.locator('#vigil')).toBeVisible();
  await page.locator('#present').click();
  await page.waitForURL(/\/card\/\?db=local$/);
});

test('a wrong key turns no lock and is forgotten', async ({page}) => {
  await closeDoors(); await setFounderKey();
  await page.goto('/?key=wrong%20words&db=local');
  await expect(page.locator('body')).toHaveAttribute('data-gate', 'sealed');
  await expect(page.locator('#cd-key')).toHaveText('That key turns no lock.');
  expect(await page.evaluate(() => localStorage.getItem('wb.early'))).toBeNull();
});

test('the maker refuses new wizards before the solstice, unless this device holds the key', async ({page}) => {
  await closeDoors(); await setFounderKey();
  await asMember(page);
  await page.goto('/play/?db=local');
  await page.locator('#go-make').click();
  await page.locator('#name-in').fill('Impatient Ivo');
  await page.locator('#make-mail').fill(newEmail());
  await page.locator('#f-make button.primary').click();
  await expect(page.locator('#e-make')).toContainText('solstice');
  await page.evaluate(k => localStorage.setItem('wb.early', k), FOUNDER_KEY);
  await page.locator('#f-make button.primary').click();
  await visible(page, 'spell');
});

test('when the countdown runs out, the card unseals by itself', async ({page}) => {
  await closeDoors('3 seconds');
  await page.goto('/?db=local');
  await expect(page.locator('body')).toHaveAttribute('data-gate', 'sealed');
  await expect(page.locator('body')).toHaveAttribute('data-gate', 'open', {timeout: 12_000});
  await expect(page.locator('#vigil')).toBeHidden();
  await expect(page.locator('#present')).toHaveAttribute('href', /card\//);
});
