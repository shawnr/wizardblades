// Phone-first layout: the scene fills the screen, controls slide over it, and the
// card gate and the map work with a thumb. Runs on desktop and on a Pixel 7.
import { test, expect } from './fixtures.js';
import { testSealedJs } from '../stack/testcard.mjs';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call, worldToPage, frames } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

async function towerOf(request, page, name, x = 800, y = 470){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  return w;
}
async function enter(page, w){
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
}

test('the scene fills the screen; the tab bar is along the bottom on phones and in the top bar on desktop', async ({page, request}) => {
  await enter(page, await towerOf(request, page, 'Roomy Rhea'));
  for (const s of ['tower', 'map']){
    await nav(page, s);
    const frame = await page.locator('#frame').boundingBox(), tabs = await page.locator('#nav').boundingBox(), bar = await page.locator('.appbar').boundingBox();
    const vh = await page.evaluate(() => innerHeight);
    expect(Math.abs(frame.y - (bar.y + bar.height))).toBeLessThan(2);
    if (await page.evaluate(() => innerWidth >= 900)){
      // desktop: the main buttons sit in the top bar, and the scene runs to the bottom
      expect(tabs.y).toBeLessThan(2);
      expect(Math.abs(tabs.height - bar.height)).toBeLessThan(2);
      expect(Math.abs(frame.y + frame.height - vh)).toBeLessThan(2);
    } else {
      // phones: the tab bar runs along the bottom
      expect(Math.abs(frame.y + frame.height - tabs.y)).toBeLessThan(2);
      expect(Math.abs(tabs.y + tabs.height - vh)).toBeLessThan(2);
    }
    // nothing to scroll: the page is exactly one screen
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  }
  expect(await page.locator('#nav .lbl').allTextContents()).toEqual(['Tower', 'Map', 'Board', 'Settings']);
  expect(await page.evaluate(() => document.body.innerText)).not.toContain('Reaches');
});

test('the tower panel slides away, stays away after a reload, and comes back', async ({page, request}) => {
  await enter(page, await towerOf(request, page, 'Drawer Dot'));
  await expect(page.locator('#conjure')).toBeVisible();
  await expect(page.locator('#tw-handle')).toHaveAttribute('aria-expanded', 'true');
  const open = await page.locator('#s-tower').boundingBox();
  await page.locator('#tw-handle').click();
  await expect(page.locator('#conjure')).toBeHidden();
  await expect(page.locator('#res')).toBeVisible();             // the numbers stay in view
  const closed = await page.locator('#s-tower').boundingBox();
  expect(closed.height).toBeLessThan(open.height / 2);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#conjure')).toBeHidden();
  await page.locator('#res').click();                           // tapping the numbers opens it too
  await expect(page.locator('#conjure')).toBeVisible();
  await expect(page.locator('#tw-handle')).toHaveAttribute('aria-expanded', 'true');
});

test('zoom into a floor and back out without leaving the tower', async ({page, request}) => {
  const w = await towerOf(request, page, 'Zoomy Zed');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'forge')`, [w.id]);
  await enter(page, w);
  const tap = async idx => {
    // hit boxes are redrawn each frame and move while the panel slides: wait until the floor holds still
    let last = '';
    await expect.poll(async () => { await frames(page, 3); const h = JSON.stringify(await page.evaluate(i => (window.wbTowerHits() || []).find(h => h.idx === i) || null, idx)); const still = h !== 'null' && h === last; last = h; return still; }).toBe(true);
    const box = await page.locator('#frame').boundingBox(), h = await page.evaluate(i => window.wbTowerHits().find(h => h.idx === i), idx), k = box.width / 1600;
    // tap a part of the floor that no on-scene label (the name chip, a Big Bad alarm) is covering
    const spots = [[.5, .5], [.25, .6], [.75, .6], [.5, .8], [.15, .4], [.85, .4]].map(([fx, fy]) => [box.x + (h.x + h.w*fx)*k, box.y + (h.y + h.h*fy)*k]);
    const spot = await page.evaluate(ps => ps.find(([x, y]) => document.elementFromPoint(x, y)?.id === 'cv'), spots);
    expect(spot, `a clear spot on floor ${idx}`).toBeTruthy();
    await page.mouse.click(spot[0], spot[1]);
  };
  await tap(2);
  await expect(page.locator('#tw-where')).toContainText('Forge · level 1 · floor 3 of 3');
  await expect(page.locator('#tw-up')).toBeVisible();
  // the on-scene button zooms out
  await page.locator('#tw-up').click();
  await expect(page.locator('#tw-up')).toBeHidden();
  await expect(page.locator('#tw-clock')).toHaveText(/^\d{1,2}:\d\d (am|pm) [A-Z][a-z]{2} \d+$/);   // the whole tower: just the game clock
  // so does tapping the Tower tab again
  await tap(1);
  await expect(page.locator('#tw-where')).toContainText('Kitchen');
  await nav(page, 'tower');
  await expect(page.locator('#tw-up')).toBeHidden();
  await visible(page, 'tower');
  // and Escape, on a keyboard
  await tap(0);
  await expect(page.locator('#tw-where')).toContainText('Hearth');
  await page.keyboard.press('Escape');
  await expect(page.locator('#tw-up')).toBeHidden();
});

test('every kind of floor gives its minions jobs, and every room draws cleanly', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await towerOf(request, page, 'Busy Bea');
  const kinds = ['kitchen', 'library', 'garden', 'observatory', 'forge', 'mirrors', 'rooftop', 'hall',
    'workshop', 'bathhouse', 'armory', 'scriptorium', 'belfry', 'alchemy', 'dormitory', 'menagerie', 'music', 'tearoom',
    'nooks', 'gameroom', 'sauna', 'gym', 'laundry', 'pantry', 'jokeshop', 'lostfound', 'gallery', 'ballroom', 'hatroom', 'trophy', 'rookery', 'maze'];
  for (let i = 0; i < kinds.length; i++) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, kinds[i]]);
  await sql(`update wb.towers set minions = 200 where wizard_id = $1`, [w.id]);
  await enter(page, w);
  const missing = await page.evaluate(async () => { const m = await import('/js/towerart.js'); return Object.keys(m.KINDS).filter(k => !(m.JOBS[k] || []).length); });
  expect(missing).toEqual([]);
  // every kind the browser knows is one the builders can make, and the other way round
  const known = await page.evaluate(async () => Object.keys((await import('/js/towerart.js')).KINDS).filter(k => k !== 'hearth').sort());
  expect(known).toEqual([...kinds].sort());
  for (let i = 0; i <= kinds.length; i++){
    await page.evaluate(i => window.wbDebugFloor(i), i);
    await frames(page, 12);   // the room draws with its minions heading to their stations (CI draws slowly)
    await expect(page.locator('#tw-where')).toContainText(`floor ${i + 1} of ${kinds.length + 1}`);
  }
  expect(errors).toEqual([]);
});

test('the map pans with a drag and zooms with the wheel or a pinch', async ({page, request}) => {
  await enter(page, await towerOf(request, page, 'Panning Pip'));
  await nav(page, 'map');
  await frames(page, 5);
  const box = await page.locator('#frame').boundingBox(), cx = box.x + box.width/2, cy = box.y + box.height/2;
  const before = await worldToPage(page, 800, 470);
  await page.mouse.move(cx, cy); await page.mouse.down();
  await page.mouse.move(cx - 60, cy - 30, {steps: 5}); await page.mouse.up();
  const after = await worldToPage(page, 800, 470);
  expect(after.x).toBeLessThan(before.x - 20);
  // a drag is not a tap: still on the map
  await visible(page, 'map');
  // zoom in with the wheel: the same distance on the ground looks bigger
  const span = async () => { const a = await worldToPage(page, 700, 470), b = await worldToPage(page, 900, 470); return b.x - a.x; };
  const s0 = await span();
  await page.mouse.move(cx, cy); await page.mouse.wheel(0, -400);
  await expect.poll(span).toBeGreaterThan(s0 * 1.2);
});

test.describe('the card gate on a phone', () => {
  test.beforeEach(async ({page}) => {
    const body = await testSealedJs();
    await page.route('**/js/sealed.js', r => r.fulfill({contentType: 'text/javascript', body}));
    await page.goto('/card/?db=local');
  });
  test('one side at a time, a swipeable strip of pieces, and the page still scrolls', async ({page, isMobile}) => {
    test.skip(!isMobile, 'phone layout');
    await expect(page.locator('#slabA')).toBeVisible();
    await expect(page.locator('#slabB')).toBeHidden();
    await page.locator('#flip-B').click();
    await expect(page.locator('#slabB')).toBeVisible();
    await expect(page.locator('#slabA')).toBeHidden();
    // the pieces sit in one row that scrolls sideways
    const strip = page.locator('#pieces');
    expect(await strip.evaluate(e => e.scrollWidth > e.clientWidth)).toBe(true);
    const tops = await page.locator('.piece').evaluateAll(els => new Set(els.map(e => Math.round(e.getBoundingClientRect().top))).size);
    expect(tops).toBe(1);
    // the card background and the pieces leave scrolling to the browser
    expect(await page.locator('#slabB').evaluate(e => getComputedStyle(e).touchAction)).not.toBe('none');
    expect(await page.locator('.piece').first().evaluate(e => getComputedStyle(e).touchAction)).toBe('pan-x');
    // the card, the pieces and the file button all fit on about one screen
    const file = await page.locator('#file').boundingBox(), vh = await page.evaluate(() => innerHeight);
    expect(file.y + file.height).toBeLessThan(vh * 1.35);
    // tap to place works on the side you flipped to
    await page.locator('.piece[data-id="frog"]').click();
    await page.locator('#slabB').click({position: {x: 60, y: 60}});
    await expect(page.locator('#slabB .placed')).toHaveCount(1);
  });
});

test('figures in the tower windows mill about on their own instead of marching in step', async ({page, request}) => {
  const w = await towerOf(request, page, 'Milling Mo');
  for (let i = 1; i <= 3; i++) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, 'library')`, [w.id, i]);
  await sql(`update wb.towers set minions = 120 where wizard_id = $1`, [w.id]);
  await enter(page, w);
  const snap = () => page.evaluate(async () => { const m = await import('/js/towerart.js');
    return [...m.crews.values()].flat().map(f => ({x: f.x, face: f.face, wait: f.wait > 0})); });
  // (waitForFunction does not wait for a promise, so poll the module from here)
  await expect.poll(async () => (await snap()).length).toBeGreaterThanOrEqual(12);
  const seen = [];
  for (let k = 0; k < 12; k++){ seen.push(await snap()); await page.waitForTimeout(400); }
  const n = seen[0].length;
  expect(n).toBeGreaterThanOrEqual(12);
  // at some moment some stand still while others walk, and they face both ways
  expect(seen.some(s => s.some(f => f.wait) && s.some(f => !f.wait))).toBe(true);
  expect(seen.some(s => s.some(f => f.face > 0) && s.some(f => f.face < 0))).toBe(true);
  // a figure turns around at least once (they don't all cross in one direction)
  const turned = [...Array(n).keys()].filter(i => new Set(seen.map(s => s[i] && s[i].face)).size > 1);
  expect(turned.length).toBeGreaterThan(0);
  // they stay inside their window
  expect(seen.flat().every(f => f.x >= 0 && f.x <= 1)).toBe(true);
});

// iPhone Safari: a pinch that starts on the top bar or the tab bar zoomed the whole page, and
// a pinch out over the scene went to the game, so the page stayed stuck (even after a reload).
// Chromium stands in for Safari here: it can't zoom the way Safari does, so the snap back is
// checked by what it does to the viewport tag (Safari obeys a maximum-scale cap at once).
test('the play page never stays zoomed: Safari pinches are refused and a zoom snaps back to 1x', async ({page, request}) => {
  const gesture = () => page.evaluate(() => { const e = new Event('gesturestart', {cancelable:true}); document.dispatchEvent(e); return e.defaultPrevented; });
  await enter(page, await towerOf(request, page, 'Unzoomed Una'));
  for (const s of ['tower', 'map']){
    await nav(page, s);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe('pan-x pan-y');
    expect(await gesture()).toBe(true);          // Safari's own pinch events are cancelled on a scene
    // zoomed anyway (say, from before this fix, which Safari keeps through a reload): the
    // viewport is capped at 1x for a moment, then put back as it was
    const tag = () => page.evaluate(() => document.querySelector('meta[name=viewport]').content);
    const was = await tag();
    await page.evaluate(() => { Object.defineProperty(visualViewport, 'scale', {configurable: true, get: () => 1.8}); visualViewport.dispatchEvent(new Event('resize')); });
    await expect.poll(tag).toContain('maximum-scale=1');
    await page.evaluate(() => { delete visualViewport.scale; });
    await expect.poll(tag).toBe(was);
  }
  // the Settings page is no scene: people may zoom it, and nothing cancels their pinch
  await nav(page, 'settings');
  expect(await gesture()).toBe(false);
});
