// The card gate on the home page.
import { test, expect } from './fixtures.js';
import { TEST_CARD, testSealedJs } from '../stack/testcard.mjs';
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
async function buildTestCard(page, inscription = 'Test  Card', A = 'A', B = 'B'){
  await tap(page, 'Character', 'cat', A, .25, .5);
  await tap(page, 'Inscription', 'text', A, .62, .5);
  await page.locator('.inscr textarea').fill(inscription);
  await tap(page, 'Effects', 'glow', A, .1, .15);
  await tap(page, 'Effects', 'glow', A, .9, .85);
  await tap(page, 'Item', 'teacup', B, .25, .5);
  await tap(page, 'Weapon', 'ladle', B, .75, .5);
  await tap(page, 'Effects', 'sparkle', B, .1, .15);
  await tap(page, 'Effects', 'sparkle', B, .9, .85);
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

// a player took the back of the card for the front, and was turned away
test('the card opens the way with its sides swapped, and is kept the way the server knows it', async ({page}) => {
  await buildTestCard(page, 'Test Card', 'B', 'A');
  await page.locator('#file').click();
  await expect(page.locator('#letter')).toContainText('The committee is satisfied');
  expect(await page.evaluate(() => localStorage.getItem('wb.card'))).toBe(TEST_CARD);
  await page.waitForURL(/\/play\/\?db=local$/);
  await expect(page.locator('#s-welcome')).toBeVisible();
});

// each of these is the right card with something in the wrong place: the letter says so, and no more
const HINT = 'recognises every one of these pieces, but not where you put them';
async function refused(page){
  await expect(page.locator('#check li.done')).toHaveCount(5);
  await page.locator('#file').click();
  await expect(page.locator('#letter')).toContainText('Regards, the Committee');
  await expect(page.locator('#letter')).not.toHaveClass(/ok/);
  expect(await page.evaluate(() => localStorage.getItem('wb.card'))).toBeNull();
}
const lay = async (page, pieces) => { for (const [drawer, id, side, x, y] of pieces){ await tap(page, drawer, id, side, x, y); if (id === 'text') await page.locator('.inscr textarea').fill('test card'); } };
const FXS = (id, side) => [['Effects', id, side, .1, .15], ['Effects', id, side, .9, .85]];

test('right pieces with left and right mixed up: still refused, but the letter says the pieces are right', async ({page}) => {
  await lay(page, [['Character', 'cat', 'B', .75, .5], ['Inscription', 'text', 'B', .25, .5], ...FXS('glow', 'B'),
    ['Item', 'teacup', 'A', .25, .5], ['Weapon', 'ladle', 'A', .75, .5], ...FXS('sparkle', 'A')]);
  await refused(page);
  await expect(page.locator('#letter')).toContainText(HINT);
});

test('right pieces shuffled between the sides, effects too, get the same letter', async ({page}) => {
  await lay(page, [['Character', 'cat', 'A', .25, .5], ['Weapon', 'ladle', 'A', .75, .5], ['Effects', 'glow', 'A', .1, .15], ['Effects', 'sparkle', 'A', .9, .85],
    ['Item', 'teacup', 'B', .25, .5], ['Inscription', 'text', 'B', .75, .5], ['Effects', 'glow', 'B', .1, .15], ['Effects', 'sparkle', 'B', .9, .85]]);
  await refused(page);
  await expect(page.locator('#letter')).toContainText(HINT);
});

test('one wrong piece among the right ones gets no such hint', async ({page}) => {
  await lay(page, [['Character', 'frog', 'A', .25, .5], ['Inscription', 'text', 'A', .75, .5], ...FXS('glow', 'A'),
    ['Item', 'teacup', 'B', .25, .5], ['Weapon', 'ladle', 'B', .75, .5], ...FXS('sparkle', 'B')]);
  await refused(page);
  await expect(page.locator('#letter')).not.toContainText(HINT);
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

// a player's browser showed bare wood and an empty form, with nothing to say why
test('when the script cannot run, the page says so and what to try', async ({page, browser}) => {
  await expect(page.locator('#drawers button')).toHaveCount(5);
  await expect(page.locator('#stuck')).toHaveCount(0);
  await page.route('**/js/pieces.js', r => r.abort());   // one blocked file is enough to stop all of it
  await page.reload();
  await expect(page.locator('#stuck')).toBeVisible();
  await expect(page.locator('#stuck')).toContainText('allow scripts');
  const off = await browser.newContext({javaScriptEnabled: false}), bare = await off.newPage();
  await bare.goto(new URL('/card/', page.url()).href);
  await expect(bare.locator('#stuck')).toBeVisible();
  await off.close();
  // an add-on can block every script while the browser still counts scripts as on (so <noscript> stays quiet)
  await page.route('**/card/?*', async r => { const a = await r.fetch(); await r.fulfill({response: a, headers: {...a.headers(), 'content-security-policy': "script-src 'none'"}}); });
  await page.reload();
  await expect(page.locator('#stuck')).toBeVisible({timeout: 12_000});
});

// ---------- slots ----------
const openDrawer = (page, name) => page.locator('#drawers button', {hasText: new RegExp(`^${name}$`)}).click();
const show = async (page, side) => { if (await page.locator('#flip-' + side).isVisible()) await page.locator('#flip-' + side).click(); };
const spot = (page, side, at) => page.locator(`#slab${side} .slot[data-spot=${at}]`);
const middle = async loc => { const b = await loc.boundingBox(); return {x: b.x + b.width/2, y: b.y + b.height/2}; };

test('tap a slot, then a piece: it snaps to the middle of that slot, and another tap swaps it', async ({page}) => {
  await show(page, 'B');
  await expect(page.locator('#slabB .slot')).toHaveCount(6);
  const slot = spot(page, 'B', 'R');
  await slot.locator('.spot').click();
  await expect(slot).toHaveClass(/on/);
  await page.locator('.piece[data-id="cat"]').click();
  await expect(slot.locator('.placed')).toHaveCount(1);
  const a = await middle(slot), b = await middle(slot.locator('.placed'));
  expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBeLessThan(2);
  // tap the filled slot and pick another: it takes the cat's place
  await slot.click({position: {x: 12, y: 30}});
  await page.locator('.piece[data-id="frog"]').click();
  await expect(page.locator('#slabB .placed')).toHaveCount(1);
  await expect(slot.locator('canvas')).toHaveAttribute('data-piece', 'frog');
  // a corner slot opens the effects drawer by itself
  await spot(page, 'B', 'tl').locator('.spot').click();
  await expect(page.locator('#drawers button[aria-selected=true]')).toHaveText('Effects');
});

test('the × empties its own slot and leaves it ready for another piece', async ({page}) => {
  await tap(page, 'Weapon', 'ladle', 'A', .25, .5);
  await tap(page, 'Effects', 'glow', 'A', .1, .15);
  const left = spot(page, 'A', 'L');
  await expect(spot(page, 'A', 'R').locator('.clear')).toBeHidden();   // nothing to clear there
  await left.locator('.clear').click();
  await expect(left.locator('.placed')).toHaveCount(0);
  await expect(spot(page, 'A', 'tl').locator('.placed')).toHaveCount(1);
  await expect(page.locator('#check li.done')).toHaveCount(0);
  await expect(page.locator('#drawers button[aria-selected=true]')).toHaveText('Weapon');
  await page.locator('.piece[data-id="axe"]').click();
  await expect(left.locator('canvas')).toHaveAttribute('data-piece', 'axe');
  await spot(page, 'A', 'tl').locator('.clear').click();
  await expect(page.locator('#slabA .placed')).toHaveCount(1);
});

test('every × can be tapped: none of them is covered by a neighbour', async ({page}) => {
  for (const at of [[.25, .5, 'Weapon', 'ladle'], [.75, .5, 'Inscription', 'text'], [.05, .1, 'Effects', 'moon'], [.95, .1, 'Effects', 'moon'], [.05, .9, 'Effects', 'moon'], [.95, .9, 'Effects', 'moon']]) await tap(page, at[2], at[3], 'A', at[0], at[1]);
  await expect(page.locator('#slabA .slot.full')).toHaveCount(6);
  const clear = await page.locator('#slabA .clear').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width/2, r.y + r.height/2) === e && r.width >= 32; }));
  expect(clear).toEqual(Array(6).fill(true));
});

test('the inscription keeps its words when its slot is cleared, and there is only ever one', async ({page}) => {
  await tap(page, 'Inscription', 'text', 'A', .25, .5);
  await page.keyboard.type('Test card');   // the box is ready to type in at once
  await spot(page, 'A', 'L').locator('.clear').click();
  await expect(page.locator('.inscr')).toHaveCount(0);
  // the cleared slot stays picked; picking another one instead sends the words there
  await spot(page, 'A', 'R').locator('.spot').click();
  await openDrawer(page, 'Inscription');
  await page.locator('.piece[data-id="text"]').click();
  await expect(spot(page, 'A', 'R').locator('textarea')).toHaveValue('Test card');
  await tap(page, 'Inscription', 'text', 'B', .25, .5);
  await expect(page.locator('.inscr')).toHaveCount(1);
  await expect(spot(page, 'B', 'L').locator('textarea')).toHaveValue('Test card');
});

test('too many effects are counted, not quietly filed as a wrong card', async ({page}) => {
  await buildTestCard(page);
  await expect(page.locator('#check')).toContainText('Effects (4 of 4)');
  await tap(page, 'Effects', 'moon', 'B', .95, .1);
  await expect(page.locator('#check li.done')).toHaveCount(4);
  await page.locator('#file').click();
  await expect(page.locator('#err')).toContainText('5 effects');
});

test('a piece dragged onto a filled slot trades places with the one there', async ({page}) => {
  await tap(page, 'Character', 'cat', 'A', .25, .5);
  await tap(page, 'Item', 'teacup', 'A', .75, .5);
  const from = await middle(spot(page, 'A', 'L')), to = await middle(spot(page, 'A', 'R'));
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await page.mouse.move(to.x, to.y, {steps: 8});
  await expect(spot(page, 'A', 'R')).toHaveClass(/over/);
  await page.mouse.up();
  await expect(spot(page, 'A', 'L').locator('canvas')).toHaveAttribute('data-piece', 'teacup');
  await expect(spot(page, 'A', 'R').locator('canvas')).toHaveAttribute('data-piece', 'cat');
  await expect(page.locator('.ghost')).toHaveCount(0);
});

// An iPad player got stuck here: a finger that set off sideways was taken over by the browser for
// scrolling, the piece never reached the card, and its picture stayed floating on the page.
test.describe('fingers on an iPad', () => {
  test.use({viewport: {width: 1080, height: 810}, hasTouch: true, isMobile: true, deviceScaleFactor: 1});
  const finger = async page => {
    const cdp = await page.context().newCDPSession(page), send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
    return {
      async path(points){
        await send('touchStart', [points[0]]);
        for (let i = 1; i < points.length; i++) for (let k = 1; k <= 8; k++) await send('touchMove', [{x: points[i-1].x + (points[i].x - points[i-1].x)*k/8, y: points[i-1].y + (points[i].y - points[i-1].y)*k/8}]);
      },
      up: () => send('touchEnd', []), cancel: () => send('touchCancel', []),
    };
  };
  test('a piece dragged sideways first still snaps in', async ({page}) => {
    const f = await finger(page), a = await middle(page.locator('.piece[data-id="frog"]')), slot = spot(page, 'B', 'L');
    await f.path([a, {x: a.x + 70, y: a.y - 4}, await middle(slot)]); await f.up();
    await expect(slot.locator('canvas')).toHaveAttribute('data-piece', 'frog');
    await expect(page.locator('.ghost')).toHaveCount(0);
  });
  test('a drag the browser cuts short leaves nothing floating, and the next one works', async ({page}) => {
    const f = await finger(page), a = await middle(page.locator('.piece[data-id="goose"]')), slot = spot(page, 'A', 'R');
    for (let i = 0; i < 3; i++){
      await f.path([a, {x: a.x + 30, y: a.y - 60}]);
      await expect(page.locator('.ghost')).toHaveCount(1);
      await f.cancel();
      await expect(page.locator('.ghost')).toHaveCount(0);
    }
    await expect(page.locator('.placed')).toHaveCount(0);
    await f.path([a, await middle(slot)]); await f.up();
    await expect(slot.locator('canvas')).toHaveAttribute('data-piece', 'goose');
  });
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
