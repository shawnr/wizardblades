// The world map in pixel art (?art=pixel): every spot the server lets you build on is land in
// the picture, each wizard's mini tower stands on it, tapping one opens it, bands show up as
// pixel foes, and placing a new plot still works.
import { test, expect } from './fixtures.js';
import { asWizard, clickWorld, nav, visible, sql, resetLimits, makeWizard, call, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });
test.afterAll(async () => { await sql('delete from wb.invasions'); });

const SPOTS = [[800, 470, 'Middling Meg'], [420, 560, 'Westerly Wil'], [1180, 600, 'Easterly Ed'], [700, 760, 'Southerly Sal']];
async function village(request){
  const ws = [];
  for (const [x, y, name] of SPOTS){ const w = await makeWizard(request, name); await call(request, 'wb_place', {spell: w.spell, x, y}); ws.push(w); }
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library'), ($1, 3, 'forge')`, [ws[1].id]);
  return ws;
}
async function openMap(page){
  await nav(page, 'map');
  await visible(page, 'map');
  await expect.poll(() => page.evaluate(() => window.wbMap ? window.wbMap.marks.length : 0)).toBe(SPOTS.length);
}

test('the island has room for every buildable spot, and towers stand on it', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const ws = await village(request);
  await asWizard(page, ws[0].spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await openMap(page);
  const r = await page.evaluate(async () => {
    const { plotOk } = await import('/js/art.js');
    const bad = [];
    for (let x = 0; x <= 1600; x += 10) for (let y = 0; y <= 900; y += 10) if (plotOk(x, y) && !window.wbMap.land(x, y)) bad.push([x, y]);
    const sea = [[30, 30], [1570, 870], [30, 870], [1570, 30]].filter(([x, y]) => window.wbMap.land(x, y));
    return {bad, sea, marks: window.wbMap.marks};
  });
  expect(r.bad, 'buildable spots that draw as sea').toEqual([]);
  expect(r.sea, 'corners that draw as land').toEqual([]);
  for (const m of r.marks){ expect(m.top).toBeLessThan(m.y); }
  // the three-floor tower stands taller than a single floor
  const heights = r.marks.map(m => m.y - m.top);
  expect(Math.max(...heights)).toBeGreaterThan(Math.min(...heights));
  await frames(page, 5);
  expect(errors).toEqual([]);
});

test('a stronger wizard\'s tower glows brighter on the map', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const ws = await village(request);
  const [{tiers}] = await sql(`select value->'power'->'tiers' as tiers from wb.config where key = 'econ'`);
  await sql(`update wb.towers set deeds = jsonb_build_object('wisdom', $2::numeric) where wizard_id = $1`, [ws[2].id, tiers[3].at]);
  await asWizard(page, ws[0].spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await openMap(page);
  await expect.poll(() => page.evaluate(id => window.wbMap.tiers[id], ws[2].id)).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate(id => window.wbMap.tiers[id], ws[3].id)).toBeLessThan(3);
  await frames(page, 5);
  expect(errors).toEqual([]);
});

test('each mini tower on the map is built from its own floors', async ({page, request}) => {
  const ws = await village(request);
  await asWizard(page, ws[0].spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await openMap(page);
  const r = await page.evaluate(() => window.wbMap.marks.map(m => ({id: m.id, kinds: m.kinds, h: m.y - m.top})));
  const wil = r.find(m => m.id === ws[1].id);
  expect(wil.kinds.slice(-3)).toEqual(['kitchen', 'library', 'forge']);
  for (const m of r.filter(m => m !== wil)) expect(m.h).toBeLessThan(wil.h);
});

test('tapping a pixel tower on the map opens it', async ({page, request}) => {
  const ws = await village(request);
  await asWizard(page, ws[0].spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await openMap(page);
  await clickWorld(page, 1180, 590);
  await visible(page, 'tower');
  await expect(page.locator('#chipL')).toContainText('Easterly Ed');
});

test('a band on the way shows as pixel foes beside its target', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const ws = await village(request);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) select 'knights', now() - interval '1 minute', now() + interval '20 minutes', array[$1::uuid], t.x, t.y from wb.towers t where t.wizard_id = $1`, [ws[2].id]);
  await asWizard(page, ws[0].spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await openMap(page);
  await expect.poll(() => page.evaluate(() => (window.wbMap.bands || []).map(b => b.foe))).toContain('knights');
  await frames(page, 5);
  expect(errors).toEqual([]);
});

test('a new wizard places a plot on the pixel map', async ({page, request}) => {
  const n = await makeWizard(request, 'Neighbour Nell');
  await call(request, 'wb_place', {spell: n.spell, x: 800, y: 470});
  const w = await makeWizard(request, 'Newcomer Ned');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'map');
  await expect.poll(() => page.evaluate(() => !!window.wbMap)).toBe(true);
  await clickWorld(page, 200, 150);
  await expect(page.locator('#e-place')).toContainText('sea');
  await page.evaluate(() => { window.__ev = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel'])
    document.getElementById('frame').addEventListener(k, e => { const w = window.wbStage.toWorld(e);
      window.__ev.push([k, e.pointerType, Math.round(e.clientX), Math.round(e.clientY), Math.round(w.x), Math.round(w.y), document.elementFromPoint(e.clientX, e.clientY)?.id]); }, true); });
  await clickWorld(page, 830, 480);
  try { await expect(page.locator('#e-place')).toContainText('Too close'); }
  catch (err){ console.log('plot taps', JSON.stringify(await page.evaluate(() => window.__ev))); throw err; }
  await clickWorld(page, 600, 560);
  await expect(page.locator('#place-btn')).toBeVisible();
  await page.locator('#place-btn').click();
  await expect.poll(async () => (await sql(`select count(*)::int n from wb.towers t join wb.wizards w on w.id = t.wizard_id where w.name = 'Newcomer Ned'`))[0].n).toBe(1);
});

test('a phone with a slow CPU draws the pixel map in under 16 ms a frame', async ({page, request}, info) => {
  test.skip(info.project.name !== 'phone', 'phones only');
  const ws = await village(request);
  await asWizard(page, ws[0].spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await openMap(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  const start = await page.evaluate(() => window.wbStage.frames);
  await page.waitForFunction(s => window.wbStage.frames > s + 120, start, {timeout: 30000});
  const ms = await page.evaluate(() => window.wbStage.medianMs());
  console.log(`pixel map median frame on a 4x slower phone: ${ms.toFixed(2)} ms`);
  expect(ms).toBeLessThan(16);
});
