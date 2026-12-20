// Fixes from the whole-game review of 20 December, as a player sees them.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, clickWorld } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

test('a spell that stops working while the page is open: back to the door, and no more asking with it', async ({page, request}) => {
  const w = await makeWizard(request, 'Stale Stan');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  // a new spell came by crow on another device: this one opens no door now
  await sql(`update wb.wizards set spell_hash = 'gone ' || id where id = $1`, [w.id]);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await visible(page, 'welcome');
  await expect(page.locator('#e-return')).toContainText('opens no door');
  expect(await page.evaluate(() => localStorage.getItem('wb.spell.local'))).toBeNull();
});

test('a resting door is not a stranger: the page waits with a Try again', async ({page, request}) => {
  const w = await makeWizard(request, 'Busy Bea');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.limits (who, action, slot, n) values ($1, 'spell', wb.limit_slot(interval '1 hour'), 3000)
             on conflict (action, who, slot) do update set n = 3000`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'offline');
  await expect(page.locator('#e-offline')).toContainText('resting');
  expect(await page.evaluate(() => localStorage.getItem('wb.spell.local'))).toBeTruthy();
  await resetLimits();
  await page.locator('#go-retry').click();
  await visible(page, 'tower');
});

test('buttons that spend take one order at a time', async ({page, request}) => {
  const w = await makeWizard(request, 'Careful Cal');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const r = await page.evaluate(async () => {
    const { spend } = await import('/js/play/state.js');
    let n = 0;
    const slow = () => spend(async () => { n++; await new Promise(res => setTimeout(res, 200)); return null; });
    const [a, b] = await Promise.all([slow(), slow()]);
    const c = await slow();
    return {a, b, c, n};
  });
  expect(r.a).toBeNull(); expect(r.b).toMatch(/One thing at a time/); expect(r.c).toBeNull(); expect(r.n).toBe(2);
});

test('towers can stand as close as the server allows, and the map checks the same gap', async ({page, request}) => {
  const gap = Number((await sql(`select value #>> '{}' as v from wb.config where key = 'plot_gap'`))[0].v);
  const n = await makeWizard(request, 'Near Nora');
  await call(request, 'wb_place', {spell: n.spell, x: 800, y: 470});
  const w = await makeWizard(request, 'Close Cora');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'map');
  await expect.poll(() => page.evaluate(() => !!window.wbMap)).toBe(true);
  await clickWorld(page, 800 + gap - 25, 470);
  await expect(page.locator('#e-place')).toContainText('Too close');
  await clickWorld(page, 800 + gap + 10, 470);   // closer than the old 120, farther than the gap
  await expect(page.locator('#place-btn')).toBeVisible();
});

test('the server clock times the siege, not the phone clock', async ({page, request}) => {
  const w = await makeWizard(request, 'Skewed Sky');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const d = await page.evaluate(async () => { const m = await import('/js/play/state.js'); m.S.clockSkew = 90_000; return m.sNow() - Date.now(); });
  expect(d).toBeGreaterThan(89_000); expect(d).toBeLessThan(91_000);
});
