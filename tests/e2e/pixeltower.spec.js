// The whole tower in pixel art (?art=pixel): a tall hodge-podge tower draws, scrolls, and
// opens a floor when tapped; the same tower always draws the same, and different towers differ.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

const KINDS = ['kitchen', 'library', 'observatory', 'forge', 'garden', 'hall', 'bathhouse', 'scriptorium', 'music', 'alchemy', 'tearoom'];
async function tallTower(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  for (const [i, k] of KINDS.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerHits() || []).length)).toBe(12);
  return w;
}
// wait until a floor's hit box holds still, then tap a clear part of it
async function tapFloor(page, idx){
  let last = '';
  await expect.poll(async () => { await frames(page, 3); const h = JSON.stringify(await page.evaluate(i => (window.wbTowerHits() || []).find(h => h.idx === i) || null, idx)); const still = h !== 'null' && h === last; last = h; return still; }).toBe(true);
  const box = await page.locator('#frame').boundingBox(), h = await page.evaluate(i => window.wbTowerHits().find(h => h.idx === i), idx), k = box.width/1600;
  const spots = [[.5, .5], [.25, .6], [.75, .6], [.5, .8], [.15, .4], [.85, .4]].map(([fx, fy]) => [box.x + (h.x + h.w*fx)*k, box.y + (h.y + h.h*fy)*k]);
  const spot = await page.evaluate(ps => ps.find(([x, y]) => document.elementFromPoint(x, y)?.id === 'cv'), spots);
  expect(spot, `a clear spot on floor ${idx}`).toBeTruthy();
  await page.mouse.click(spot[0], spot[1]);
}

test('a 12-floor pixel tower stacks up, scrolls, and opens a floor on tap', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await tallTower(page, request, 'Stacky Sam');
  const hits = await page.evaluate(() => window.wbTowerHits());
  // each floor sits above the one before it
  for (let i = 1; i < hits.length; i++) expect(hits[i].y).toBeLessThan(hits[i - 1].y);
  // scroll up the tower: every floor moves down the screen
  const before = hits[0].y;
  const fr = await page.locator('#frame').boundingBox();
  await page.mouse.move(fr.x + fr.width*.3, fr.y + 40);
  await page.mouse.wheel(0, -300);
  await expect.poll(async () => (await page.evaluate(() => window.wbTowerHits()))[0].y).toBeGreaterThan(before);
  await page.mouse.wheel(0, 600);
  await expect.poll(async () => (await page.evaluate(() => window.wbTowerHits()))[0].y).toBeCloseTo(before, 0);
  await tapFloor(page, 1);
  await expect(page.locator('#tw-where')).toContainText('Kitchen');
  expect(errors).toEqual([]);
});

test('the same tower draws the same every time, and two towers differ', async ({page}) => {
  await page.goto('/play/art.html');
  const r = await page.evaluate(async () => {
    const H = await import('/js/hodge.js');
    const floors = ['hearth', 'kitchen', 'library', 'observatory', 'forge', 'garden'].map((kind, idx) => ({idx, kind}));
    const sum = t => { let s = 0; for (let i = 0; i < t.pix.d.length; i += 7) s = (s*31 + t.pix.d[i]) >>> 0; return s; };
    const a = H.drawTower('tower-a', floors, 'fire'), a2 = H.drawTower('tower-a', floors, 'fire'), b = H.drawTower('tower-b', floors, 'fire');
    const building = H.drawTower('tower-a', floors, 'fire', {kind:'hall', done:5, need:10});
    const all = Object.keys(H.STYLE).map((kind, idx) => ({idx, kind}));
    const every = H.drawTower('tower-c', all, 'weather');
    return {same: sum(a) === sum(a2), differ: sum(a) !== sum(b), shapes: JSON.stringify(H.layout('tower-a', floors)) === JSON.stringify(H.layout('tower-a', floors)),
      floors: a.floors.length, roof: !!a.roofTip, scaffold: !!building.scaffold && !building.roofTip?.y === false, every: every.floors.length, kinds: all.length,
      windows: every.floors.every(f => f.windows.length > 0)};
  });
  expect(r.same).toBe(true);
  expect(r.shapes).toBe(true);
  expect(r.differ).toBe(true);
  expect(r.floors).toBe(6);
  expect(r.roof).toBe(true);
  expect(r.scaffold).toBe(true);
  expect(r.every).toBe(r.kinds);   // every floor kind has a shape
  expect(r.windows).toBe(true);
});

test('a phone with a slow CPU draws the pixel tower in under 16 ms a frame', async ({page, request}, info) => {
  test.skip(info.project.name !== 'phone', 'phones only');
  await tallTower(page, request, 'Speedy Sue');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  const start = await page.evaluate(() => window.wbStage.frames);
  await page.waitForFunction(s => window.wbStage.frames > s + 120, start, {timeout: 30000});
  const ms = await page.evaluate(() => window.wbStage.medianMs());
  console.log(`pixel tower median frame on a 4x slower phone: ${ms.toFixed(2)} ms`);
  expect(ms).toBeLessThan(16);
});
