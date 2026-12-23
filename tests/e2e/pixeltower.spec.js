// The whole tower in pixel art (?art=pixel): a tall hodge-podge tower draws, scrolls, and
// opens a floor when tapped; the same tower always draws the same, and different towers differ.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); });

const KINDS = ['kitchen', 'library', 'observatory', 'forge', 'garden', 'hall', 'bathhouse', 'scriptorium', 'music', 'alchemy', 'tearoom'];
async function tallTower(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  // a far-off band headed for a neighbour fills the island's one band slot, so no band picks this
  // tower and gathers at its foot, over the patch of grass and sky the first test reads (an attacker
  // standing there is what made that test fail now and then)
  const n = await makeWizard(request, `${name} Next Door`);
  await call(request, 'wb_place', {spell: n.spell, x: 1000, y: 520});
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('knights', now() + interval '5 hours', now() + interval '6 hours', array[$1::uuid], 1000, 520)`, [n.id]);
  for (const [i, k] of KINDS.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerHits() || []).length)).toBe(12);
  expect((await sql(`select count(*)::int n from wb.invasions where outcome is null and $1 = any(targets)`, [w.id]))[0].n).toBe(0);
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

test('a 12-floor pixel tower stacks up, scrolls, and opens a floor on tap', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await tallTower(page, request, 'Stacky Sam');
  const hits = await page.evaluate(() => window.wbTowerHits());
  // each floor sits above the one before it
  for (let i = 1; i < hits.length; i++) expect(hits[i].y).toBeLessThan(hits[i - 1].y);
  // scroll up the tower: every floor moves down the screen
  const before = hits[0].y;
  const fr = await page.locator('#frame').boundingBox();
  await page.mouse.move(fr.x + fr.width*.3, fr.y + 40);
  const scene0 = await page.evaluate(() => window.wbTowerScene), k0 = fr.width/1600;
  // a spot just under the ground line, at the left edge (clear of the trees): dark grass, not purple sky
  const spot = [4, Math.round(scene0.ground*k0 + 6)];
  // averaged over a small patch, so one twinkling star or firefly can't tip it
  const tint = () => page.evaluate(([x, y]) => { const c = document.getElementById('cv'), r = c.getBoundingClientRect(), s = c.width/r.width, n = 6, d = c.getContext('2d').getImageData(Math.round(x*s), Math.round(y*s), n, n).data;
    let g = 0; for (let i = 0; i < d.length; i += 4) g += d[i + 1] - d[i + 2]; return g/(n*n); }, spot);
  const grass = await tint();
  expect(grass).toBeGreaterThan(-20);
  await page.mouse.wheel(0, -900);
  // far enough that the old spot is above the grass line (hills and sky are both purple)
  await expect.poll(async () => (await page.evaluate(() => window.wbTowerHits()))[0].y).toBeGreaterThan(before + 20/k0);
  // the ground, the hills and the wizard climb down the screen with the tower, so the same spot is sky now
  await expect.poll(async () => { const h = (await page.evaluate(() => window.wbTowerHits()))[0], s = await page.evaluate(() => window.wbTowerScene); return Math.round(s.ground - (h.y + h.h)); }).toBe(Math.round(scene0.ground - before - hits[0].h));
  // the desktop stands closer, so there the wizard has gone off the bottom with the ground
  expect((await page.evaluate(() => window.wbTowerScene)).wizard).toBe(info.project.name === 'phone');
  // the frame after the scroll may not be drawn yet, so wait for it. Near the horizon the sky is
  // sometimes only a little bluer than the grass (it failed 1 run in 6 on main), so ask only that it is no longer green
  await expect.poll(tint).toBeLessThan(Math.min(0, grass - 12));
  await page.mouse.wheel(0, 1800);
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

// the whole tower zooms in at least twice as close, so its decorations read; a tap still opens a floor
const zoom = page => page.evaluate(() => window.wbTowerZoom());
const width = (page, i) => page.evaluate(i => window.wbTowerHits().find(h => h.idx === i).w, i);
test('the whole tower zooms in with + and -, pans, and a tap still opens a floor', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await tallTower(page, request, 'Zoomy Zed');
  await expect(page.locator('#tw-zoom')).toBeVisible();
  await expect(page.locator('#tw-zout')).toBeDisabled();
  const w1 = await width(page, 1);
  await page.locator('#tw-zin').click(); await page.locator('#tw-zin').click(); await page.locator('#tw-zin').click();
  await expect.poll(() => zoom(page)).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#tw-zin')).toBeDisabled();   // as close as it goes
  await expect.poll(() => width(page, 1)).toBeGreaterThanOrEqual(w1*2 - 1);
  // zoomed in, a sideways drag pans the picture
  const x0 = (await page.evaluate(() => window.wbTowerHits()[1].x)), fr = await page.locator('#frame').boundingBox();
  await page.mouse.move(fr.x + fr.width*.5, fr.y + fr.height*.3); await page.mouse.down();
  await page.mouse.move(fr.x + fr.width*.5 + 60, fr.y + fr.height*.3, {steps: 6}); await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.wbTowerHits()[1].x)).not.toBeCloseTo(x0, 0);
  // the tap goes to the floor under the finger, zoomed or not
  const tall = fr.height*1600/fr.width, first = (await page.evaluate(() => window.wbTowerHits())).find(h => h.y + h.h/2 > tall*.12 && h.y + h.h/2 < tall*.32);   // above the control panel on a phone
  await tapFloor(page, first.idx);
  await expect(page.locator('#tw-where')).toContainText(`floor ${first.idx + 1}`);
  await expect(page.locator('#tw-zoom')).toBeHidden();
  await page.locator('#tw-up').click();
  await expect(page.locator('#tw-zoom')).toBeVisible();
  // and back out
  for (let i = 0; i < 6 && await page.locator('#tw-zout').isEnabled(); i++) await page.locator('#tw-zout').click();
  await expect.poll(() => zoom(page)).toBe(1);
  await expect(page.locator('#tw-zout')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('two fingers pinch the whole tower closer without opening a floor', async ({page, request}) => {
  await tallTower(page, request, 'Pinchy Pat');
  const fr = await page.locator('#frame').boundingBox();
  await page.evaluate(({cx, cy}) => {
    const f = document.getElementById('frame'), ev = (type, id, x) => f.dispatchEvent(new PointerEvent(type, {pointerId: id, clientX: x, clientY: cy, buttons: type === 'pointerup' ? 0 : 1, pointerType: 'touch', isPrimary: id === 1, bubbles: true}));
    ev('pointerdown', 1, cx - 30); ev('pointerdown', 2, cx + 30);
    for (let s = 1; s <= 8; s++){ ev('pointermove', 1, cx - 30 - s*12); ev('pointermove', 2, cx + 30 + s*12); }
    ev('pointerup', 1, cx - 126); ev('pointerup', 2, cx + 126);
  }, {cx: fr.x + fr.width/2, cy: fr.y + fr.height*.3});
  await expect.poll(() => zoom(page)).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#tw-where')).toHaveText(/^([A-Z][a-z]{2} \d+, Year \d+ · .*)?$/);   // still the whole tower (the game clock, not a floor's name)
  // ctrl+scroll (a trackpad pinch) zooms too; the Tower tab zooms all the way back out
  const fr2 = await page.locator('#frame').boundingBox();
  await page.mouse.move(fr2.x + fr2.width/2, fr2.y + fr2.height*.3);
  await page.keyboard.down('Control'); await page.mouse.wheel(0, 400); await page.keyboard.up('Control');
  await expect.poll(() => zoom(page)).toBeLessThan(2);
  await page.locator('#nav-home').click();
  await expect.poll(() => zoom(page)).toBe(1);
});
