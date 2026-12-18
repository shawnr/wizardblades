// The threshold: the front page. A grim title, and two ways in.
import { test, expect } from './fixtures.js';
import { makeWizard, call, resetLimits, visible, sql, towersOpen, closeDoors, openDoors } from './util.js';

test.beforeEach(async () => { await resetLimits(); });

test('the threshold shows the name, the sigil and both ways in, with no errors or sideways scroll', async ({page}) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  await page.goto('/?db=local');
  await expect(page.locator('h1')).toHaveText('The Wizard Blades');
  await expect(page.locator('#sigil')).toBeVisible();
  await expect(page.locator('#present')).toBeVisible();
  await expect(page.locator('#speak')).toBeVisible();
  // the vista is drawn and the embers are drifting
  await expect.poll(() => page.evaluate(() => window.wbThreshold.embers.length)).toBeGreaterThan(10);
  expect(await page.locator('#vista').evaluate(c => c.width > 0 && c.height > 0)).toBe(true);
  // both ways in fit on the first screen
  const speak = await page.locator('#speak').boundingBox(), vh = await page.evaluate(() => innerHeight);
  expect(speak.y + speak.height).toBeLessThan(vh);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  // nobody remembered here yet
  await expect(page.locator('#known')).toBeHidden();
  expect(errors).toEqual([]);
});

test('presenting a card leads to the card gate, keeping the database choice', async ({page}) => {
  await page.goto('/?db=local');
  await expect(page.locator('body')).toHaveAttribute('data-gate', 'open');
  await expect(page.locator('#vigil')).toBeHidden();
  await page.locator('#present').click();
  await page.waitForURL(/\/card\/\?db=local$/);
  await expect(page.locator('#slabA')).toBeVisible();
  await page.getByRole('link', {name: 'Back to the threshold'}).click();
  await expect(page.locator('h1')).toHaveText('The Wizard Blades');
});

test('a pasted spell fills the four slots, and spaces move to the next', async ({page}) => {
  await page.goto('/?db=local');
  const form = page.locator('#incant');
  await expect(form).toBeHidden();
  await page.locator('#speak').click();
  await expect(form).toBeVisible();
  await expect(page.locator('#speak')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#w1')).toBeFocused();
  await page.locator('#w1').fill('marmalade crow ladder thursday');
  for (const [i, w] of [[1, 'marmalade'], [2, 'crow'], [3, 'ladder'], [4, 'thursday']]) await expect(page.locator('#w' + i)).toHaveValue(w);
  // typing a word and a space hops along; backspace in an empty slot hops back
  for (const i of [1, 2, 3, 4]) await page.locator('#w' + i).fill('');
  await page.locator('#w1').focus();
  await page.keyboard.type('owl ');
  await expect(page.locator('#w1')).toHaveValue('owl');
  await expect(page.locator('#w2')).toBeFocused();
  await page.keyboard.press('Backspace');
  await expect(page.locator('#w1')).toBeFocused();
  // too few words is refused before asking the database
  await page.locator('#utter').click();
  await expect(page.locator('#omen')).toContainText('four words');
  // the form folds away again
  await page.locator('#speak').click();
  await expect(form).toBeHidden();
});

test('a wrong spell is refused; the right one opens the tower', async ({page, request}) => {
  await towersOpen(false);
  const w = await makeWizard(request, 'Threshold Thorn');
  await sql('delete from wb.towers');
  await call(request, 'wb_place', {spell: w.spell, x: 700, y: 430});
  await page.goto('/?db=local');
  await page.locator('#speak').click();
  await page.locator('#w1').fill('these words are wrong');
  await page.locator('#utter').click();
  await expect(page.locator('#omen')).toContainText('opens no door');
  expect(await page.evaluate(() => localStorage.getItem('wb.spell.local'))).toBeNull();
  await page.locator('#w1').fill(w.spell.toUpperCase());
  await page.locator('#utter').click();
  await expect(page.locator('#omen')).toContainText('remembers you');
  await page.waitForURL(/\/play\/\?db=local$/);
  await visible(page, 'plot');
  await expect(page.locator('#chipL')).toContainText('Threshold Thorn');
  // back at the threshold, it offers the way straight in
  await page.goto('/?db=local');
  await expect(page.locator('#known')).toBeVisible();
});

test.describe('on a narrow phone (375 wide)', () => {
  test.use({viewport: {width: 375, height: 667}});
  test.afterEach(() => openDoors());
  test('the tagline, the vigil and the buttons each stay on one line', async ({page}) => {
    await closeDoors();
    await page.goto('/?db=local');
    await expect(page.locator('body')).toHaveAttribute('data-gate', 'sealed');
    const oneLine = sel => page.locator(sel).evaluate(e => { const s = getComputedStyle(e); return e.getBoundingClientRect().height < parseFloat(s.fontSize) * 1.9; });
    for (const sel of ['.oath', '.vigil-cap', '#present .name', '#speak .name']) expect(await oneLine(sel), sel).toBe(true);
    // the dashes either side of the tagline sit level with it
    const ws = await page.locator('.oath').evaluate(e => ['::before', '::after'].map(p => getComputedStyle(e, p).width));
    expect(ws.every(w => parseFloat(w) >= 10)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
});
