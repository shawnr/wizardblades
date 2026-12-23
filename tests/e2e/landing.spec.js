// The threshold: the front page. A grim title, and two ways in.
import { test, expect } from './fixtures.js';
import { makeWizard, call, resetLimits, visible, sql, closeDoors, openDoors } from './util.js';

test.beforeEach(async () => { await resetLimits(); });

test('the threshold shows the name, the sigil and both ways in, with no errors or sideways scroll', async ({page}) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  await page.goto('/?db=local');
  await expect(page.locator('h1')).toHaveText('The Wizard Blades');
  await expect(page.locator('#sigil')).toBeVisible();
  // the motto, with the tea on its own line beneath
  await expect(page.locator('.over')).toHaveText('Swords and Sorcery (and Tea)');
  // both measured at one moment: the page shifts when its fonts arrive
  expect(await page.evaluate(() => { const y = q => document.querySelector(q).getBoundingClientRect().top; return y('.over .tea') - y('.over'); })).toBeGreaterThan(10);
  // the dark sun's rim stays below it
  await expect.poll(async () => { const b = await page.locator('.over .tea').boundingBox(); return await page.evaluate(() => window.wbThreshold.sunTop()) - b.y - b.height; }).toBeGreaterThanOrEqual(0);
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

test('the sigil is a hat over a crossed staff and sword, and the page glows green, not gold', async ({page}) => {
  await page.goto('/?db=local');
  for (const part of ['.staff', '.sword', '.hat']) await expect(page.locator('#sigil ' + part)).toHaveCount(1);
  await expect(page.locator('#sigil .glass, #sigil .blades')).toHaveCount(0);
  await expect(page.locator('#sigil text')).toContainText('CURA ALIORUM · CURA SUI · NULLI CULI ADMITTUNTUR');
  // no ring runs through the band of letters (they stand on radius 80, about 8 tall)
  const rings = await page.locator('#sigil .wheel circle').evaluateAll(cs => cs.map(c => c.r.baseVal.value));
  expect(rings.length).toBe(2);
  for (const r of rings) expect(r < 78 || r > 90, `ring at ${r}`).toBe(true);
  // the staff and sword tuck inside the ring of words, so every word can be read
  const reach = await page.locator('#sigil').evaluate(svg => {
    const inv = svg.getScreenCTM().inverse(); let far = 0;
    for (const el of svg.querySelectorAll('.staff *, .sword *, .hat *')){
      const m = inv.multiply(el.getScreenCTM()), n = el.getTotalLength();
      for (let i = 0; i <= 40; i++){ const p = el.getPointAtLength(n * i / 40).matrixTransform(m); far = Math.max(far, Math.hypot(p.x - 100, p.y - 100)); }
    }
    return far;
  });
  expect(reach).toBeLessThan(75);
  // green leads in every accent colour
  const rgb = await page.evaluate(() => ['#sigil circle|stroke', '#present .name|color', '#present|borderTopColor'].map(s => { const [q, k] = s.split('|'); return getComputedStyle(document.querySelector(q))[k].match(/[\d.]+/g).map(Number); }));
  for (const [r, gr, b] of rgb){ expect(gr).toBeGreaterThan(r); expect(gr).toBeGreaterThan(b); }
  // and in the painted sky, down by the horizon
  const px = await page.locator('#vista').evaluate(c => { const d = c.getContext('2d').getImageData(0, c.height * .6 | 0, c.width, c.height * .2 | 0).data; let r = 0, g = 0; for (let i = 0; i < d.length; i += 4){ r += d[i]; g += d[i + 1]; } return g / r; });
  expect(px).toBeGreaterThan(1.1);
});

test('presenting a card leads to the card gate, keeping the database choice', async ({page}) => {
  await page.goto('/?db=local');
  await expect(page.locator('body')).toHaveAttribute('data-gate', 'open');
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
  await page.keyboard.type('crow ');
  await expect(page.locator('#w1')).toHaveValue('crow');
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
  await visible(page, 'tower');
  await expect(page.locator('#chipL')).toContainText('Threshold Thorn');
  // back at the threshold, it offers the way straight in
  await page.goto('/?db=local');
  await expect(page.locator('#known')).toBeVisible();
});

test.describe('on a narrow phone (375 wide)', () => {
  test.use({viewport: {width: 375, height: 667}});
  test.afterEach(() => openDoors());
  test('the tagline and the buttons each stay on one line', async ({page}) => {
    await closeDoors();
    await page.goto('/?db=local');
    await expect(page.locator('body')).toHaveAttribute('data-gate', 'sealed');
    const oneLine = sel => page.locator(sel).evaluate(e => { const s = getComputedStyle(e); return e.getBoundingClientRect().height < parseFloat(s.fontSize) * 1.9; });
    for (const sel of ['.oath', '#present .name', '#speak .name']) expect(await oneLine(sel), sel).toBe(true);
    // the dashes either side of the tagline sit level with it
    const ws = await page.locator('.oath').evaluate(e => ['::before', '::after'].map(p => getComputedStyle(e, p).width));
    expect(ws.every(w => parseFloat(w) >= 10)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
});
