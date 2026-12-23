// The card gate on the home page.
import { test, expect } from './fixtures.js';
import { testSealedJs } from '../stack/testcard.mjs';
import { closeDoors, openDoors, setFounderKey, FOUNDER_KEY } from './util.js';

test.beforeEach(async ({page}) => {
  // seal the envelope with the test card, so the real card never appears in tests
  const body = await testSealedJs();
  await page.route('**/js/sealed.js', r => r.fulfill({contentType: 'text/javascript', body}));
  await page.goto('/card/?db=local');
});

// pick a piece from a drawer, then tap the slab to place it
async function tap(page, drawer, id, side, fx, fy){
  await page.locator('#drawers button', {hasText: new RegExp(`^${drawer}$`)}).click();
  await page.locator(`.piece[data-id="${id}"]`).click();
  if (await page.locator('#flip-' + side).isVisible()) await page.locator('#flip-' + side).click();   // phones show one side at a time
  const slab = page.locator('#slab' + side), box = await slab.boundingBox();
  await slab.click({position: {x: box.width * fx, y: box.height * fy}});   // scrolls it into view on a phone
}
async function buildTestCard(page, inscription = 'Test  Card'){
  await tap(page, 'Character', 'cat', 'A', .25, .5);
  await tap(page, 'Inscription', 'text', 'A', .62, .5);
  await page.locator('.inscr textarea').fill(inscription);
  await tap(page, 'Effects', 'glow', 'A', .1, .15);
  await tap(page, 'Effects', 'glow', 'A', .9, .85);
  await tap(page, 'Item', 'teacup', 'B', .25, .5);
  await tap(page, 'Weapon', 'ladle', 'B', .75, .5);
  await tap(page, 'Effects', 'sparkle', 'B', .1, .15);
  await tap(page, 'Effects', 'sparkle', 'B', .9, .85);
}

// how many canvas pixels of each piece on screen are drawn
const inked = (page, sel) => page.locator(sel).evaluateAll(cvs => cvs.map(cv => {
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
  return n;
}));

test('every piece is a pixel sprite, in the tray and on the card', async ({page}) => {
  const errors = [], art = []; page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { const m = r.url().match(/\/art\/(\w+\.png)/); if (m) art.push(m[1]); });
  await page.reload();
  for (const [drawer, count] of [['Character', 6], ['Weapon', 6], ['Item', 6], ['Effects', 4], ['Inscription', 1]]){
    await page.locator('#drawers button', {hasText: new RegExp(`^${drawer}$`)}).click();
    await expect(page.locator('#pieces canvas')).toHaveCount(count);
    await expect.poll(async () => Math.min(...await inked(page, '#pieces canvas')), drawer).toBeGreaterThan(300);
  }
  await tap(page, 'Item', 'teacup', 'B', .25, .5);
  await expect.poll(async () => (await inked(page, '#slabB .placed canvas'))[0]).toBeGreaterThan(300);
  // the dusk behind the form is painted too
  expect(await page.locator('#bgc').evaluate(cv => cv.getContext('2d').getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data[3])).toBe(255);
  // a cardholder's phone loads the card's own art, not the game's big sheets
  expect(art).toContain('card.png');
  expect(art.filter(f => /^(bb_|foes|beasts)/.test(f))).toEqual([]);
  expect(errors).toEqual([]);
});

test('an incomplete card is turned away with the checklist', async ({page}) => {
  await tap(page, 'Character', 'cat', 'A', .25, .5);
  await page.locator('#file').click();
  await expect(page.locator('#err')).toContainText('incomplete');
  await expect(page.locator('#check li.done')).toHaveCount(1);
});

test('a complete but wrong card gets a polite letter', async ({page}) => {
  await buildTestCard(page, 'not the words');
  await expect(page.locator('#check li.done')).toHaveCount(5);
  await page.locator('#file').click();
  await expect(page.locator('#letter')).toContainText('Committee');
  await expect(page.locator('#letter')).not.toHaveClass(/ok/);
  expect(await page.evaluate(() => localStorage.getItem('wb.card'))).toBeNull();
});

test('the right card opens the way to the Reaches', async ({page}) => {
  await buildTestCard(page);
  await page.locator('#file').click();
  await expect(page.locator('#letter')).toContainText('The committee is satisfied');
  await page.waitForURL(/\/play\/\?db=local$/);
  await expect(page.locator('#s-welcome')).toBeVisible();
});

test('the inscription can be stacked, one word to a line, and still opens the way', async ({page}) => {
  await buildTestCard(page, '');
  if (await page.locator('#flip-A').isVisible()) await page.locator('#flip-A').click();
  const box = page.locator('.inscr textarea'), height = async () => (await box.boundingBox()).height;
  await expect(box).toHaveAttribute('placeholder', /line by line/);
  const empty = await height();
  await box.click();
  await page.keyboard.type('TEST'); await page.keyboard.press('Enter');
  await page.keyboard.type('Card '); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  expect(await box.inputValue()).toBe('TEST\nCard \n\n');
  // the box grew, so every line shows, and it is still inside the card
  expect(await height()).toBeGreaterThan(empty);
  expect(await box.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  const b = await box.boundingBox(), slab = await page.locator('#slabA').boundingBox();
  expect(b.y).toBeGreaterThanOrEqual(slab.y); expect(b.y + b.height).toBeLessThanOrEqual(slab.y + slab.height);
  await page.locator('#file').click();
  await expect(page.locator('#letter')).toContainText('The committee is satisfied');
  await page.waitForURL(/\/play\/\?db=local$/);
});

test('the tray says an inscription can have more than one line', async ({page}) => {
  await expect(page.locator('#hint')).not.toContainText('new line');
  await page.locator('#drawers button', {hasText: /^Inscription$/}).click();
  await expect(page.locator('#hint')).toContainText('Enter starts a new line');
});

test('pieces can be dragged on and off a slab', async ({page, isMobile}) => {
  test.skip(isMobile, 'drag with a mouse; phones use tap-to-place');
  await page.locator('#drawers button', {hasText: /^Character$/}).click();
  const from = await page.locator('.piece[data-id="frog"]').boundingBox();
  const slab = await page.locator('#slabB').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y - 40, {steps: 5});
  await page.mouse.move(slab.x + slab.width / 2, slab.y + slab.height / 3, {steps: 10});
  await page.mouse.up();
  await expect(page.locator('#slabB .placed')).toHaveCount(1);
  const placed = await page.locator('#slabB .placed').boundingBox();
  await page.mouse.move(placed.x + placed.width / 2, placed.y + placed.height / 2);
  await page.mouse.down();
  await page.mouse.move(placed.x + 30, placed.y + 30, {steps: 5});
  await page.mouse.move(placed.x, placed.y + 700, {steps: 10});
  await page.mouse.up();
  await expect(page.locator('#slabB .placed')).toHaveCount(0);
});

test.describe('before the solstice', () => {
  test.afterEach(() => openDoors());
  test('the right card is recognised but not let in', async ({page}) => {
    await closeDoors();
    await buildTestCard(page);
    await page.locator('#file').click();
    await expect(page.locator('#letter')).toContainText('recognises your card');
    await expect(page.locator('#letter')).toContainText('solstice');
    await page.waitForTimeout(2000);
    await expect(page).toHaveURL(/\/card\/\?db=local$/);
    expect(await page.evaluate(() => localStorage.getItem('wb.cfg'))).toBeNull();
  });
  test("with the founder's key, the right card goes through", async ({page}) => {
    await closeDoors(); await setFounderKey();
    await page.evaluate(k => localStorage.setItem('wb.early', k), FOUNDER_KEY);
    await buildTestCard(page);
    await page.locator('#file').click();
    await expect(page.locator('#letter')).toContainText('The committee is satisfied');
    await page.waitForURL(/\/play\/\?db=local$/);
  });
});
