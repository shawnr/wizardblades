// The founder's bench in the browser: only a device holding the founder's key sees
// it; its levers start drill attacks and drill Big Bads, and the tower replays them.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, setFounderKey, FOUNDER_KEY } from './util.js';

test.describe.configure({mode: 'serial'});
const clean = async () => {
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');
  await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`);
};
test.afterAll(async () => { await clean(); await sql(`delete from wb.config where key = 'early_hash'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await clean(); await setFounderKey(); });

async function enter(page, request, name, key, x = 800){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y: 470});
  await asWizard(page, w.spell);
  await page.addInitScript(k => { if (k) localStorage.setItem('wb.early', k); else localStorage.removeItem('wb.early'); }, key);
  await page.addInitScript(() => localStorage.setItem('wb.drawer', 'closed'));
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  return w;
}

test('no key, or a wrong one: no bench', async ({page, request}) => {
  await enter(page, request, 'Plain Pat', null);
  await page.waitForTimeout(500);
  await expect(page.locator('#bench-btn')).toBeHidden();
  const p2 = await page.context().newPage();
  await enter(p2, request, 'Guessing Gus', 'a wrong key', 1100);
  await p2.waitForTimeout(500);
  await expect(p2.locator('#bench-btn')).toBeHidden();
});

test('the founder drills an attack and a Big Bad from the bench', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await enter(page, request, 'Founding Fen', FOUNDER_KEY);
  const btn = page.locator('#bench-btn'), box = page.locator('#bench');
  await expect(btn).toBeVisible();
  await btn.click();
  // on your own machine the hop goes to the live site, on the same page
  await expect(page.locator('#bench-site')).toHaveText('Go to the live site');
  await expect(page.locator('#bench-site')).toHaveAttribute('href', 'https://wizardblades.com/play/');
  await expect(box).toBeVisible();
  await expect(page.locator('#bench-now')).toContainText('Real:');
  await expect(page.locator('#bench-now')).not.toContainText('Drill:');
  // a band that lands later shows on the bench and sounds the alarm on the tower
  await box.locator('[data-bench=attack][data-min="10"]').click();
  await expect(page.locator('#bench-msg')).toContainText('lands in 10 min');
  await expect(page.locator('#bench-now')).toContainText('Drill:');
  await expect(page.locator('#tw-alert')).toBeVisible();
  // land it: the tower plays the replay
  await box.locator('[data-bench=attacks_now]').click();
  await expect(page.locator('#bench-msg')).toContainText('landed');
  await expect(page.locator('#bench-now')).not.toContainText('Drill:');
  await expect(page.locator('#tw-skip')).toBeVisible();
  await page.locator('#bench-x').click();
  await expect(box).toBeHidden();
  await page.locator('#tw-skip').click();
  await expect(page.locator('#replay-card')).toBeVisible();
  await page.locator('#rc-ok').click();
  // a drill Big Bad, one wave, then the end
  await btn.click();
  await box.locator('[data-bench=bigbad][data-min="0"]').click();
  await expect(page.locator('#bench-now')).toContainText('heralds 1 of 2');
  await box.locator('[data-bench=bigbad][data-min="0"]').click();
  await expect(page.locator('#bench-msg')).toContainText('already on its way');
  await box.locator('[data-bench=wave]').click();
  await expect(page.locator('#bench-now')).toContainText('heralds 2 of 2');
  await box.locator('[data-bench=finish]').click();
  await expect(page.locator('#bench-msg')).toContainText('siege is over');
  await expect(page.locator('#bench-now')).not.toContainText('Drill:');
  const [b] = await sql('select outcome from wb.bigbads where drill');
  expect(b.outcome).toBeTruthy();
  // call off a drill that hasn't come yet
  await box.locator('[data-bench=bigbad][data-min="10"]').click();
  await expect(page.locator('#bench-now')).toContainText('Drill:');
  await box.locator('[data-bench=calloff]').click();
  await expect(page.locator('#bench-now')).not.toContainText('Drill:');
  // the backtick key opens and closes it on a keyboard
  await page.locator('#bench-x').click();
  await page.keyboard.press('`');
  await expect(box).toBeVisible();
  await page.keyboard.press('`');
  await expect(box).toBeHidden();
  expect((await sql('select count(*)::int n from wb.invasions where drill and $1 = any(targets)', [w.id]))[0].n).toBe(1);
  expect(errors).toEqual([]);
});

test('the founder starts their tower over from the bench, with a second tap to be sure', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await enter(page, request, 'Restarting Rue', FOUNDER_KEY);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library'), ($1, 2, 'kitchen')`, [w.id]);
  await sql('update wb.towers set lore = 300 where wizard_id = $1', [w.id]);
  const box = page.locator('#bench'), restart = box.locator('[data-bench=restart]');
  await page.locator('#bench-btn').click();
  await restart.click();
  await expect(restart).toContainText('Tap again');
  expect(await sql('select 1 from wb.floors where wizard_id = $1', [w.id])).toHaveLength(3);
  await restart.click();
  await expect(page.locator('#bench-msg')).toContainText('back to its Hearth');
  await expect(restart).toContainText('Start my tower over');
  expect(await sql('select kind from wb.floors where wizard_id = $1', [w.id])).toEqual([{kind: 'hearth'}]);
  expect((await sql('select lore from wb.towers where wizard_id = $1', [w.id]))[0].lore).toBe(0);
  // the kettle is ready on a new tower
  await page.locator('#bench-x').click();
  await page.locator('#tw-handle').click();
  await expect(page.locator('#kettle')).toBeVisible();
  await expect(page.locator('#kettle')).toBeEnabled();
  expect(errors).toEqual([]);
});

// Shawn's phone, Dec 19: after a drill Big Bad from the bench, the tab bar slid under
// iPhone Safari's toolbar. A busy lever tapped twice zoomed the page, and a scroll past
// the end of the bench panned it. Taps must not zoom, text fields must not zoom on focus,
// and the page under the bench must never scroll.
test('the tab bar stays on screen after a drill Big Bad from the bench', async ({page, request}) => {
  await enter(page, request, 'Steady Sal', FOUNDER_KEY);
  const box = page.locator('#bench'), nav = page.locator('#nav');
  const onScreen = () => page.evaluate(() => {
    const r = document.getElementById('nav').getBoundingClientRect();
    return {top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight, x: scrollX, y: scrollY};
  });
  await page.locator('#bench-btn').click();
  const lever = box.locator('[data-bench=bigbad][data-min="0"]');
  await lever.click();
  await lever.click();          // the second tap lands while the lever is busy
  await expect(page.locator('#bench-now')).toContainText('heralds 1 of 2');
  // scroll the bench to its end and keep going: the page must not follow
  await box.hover();
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 800);
  await page.evaluate(() => window.scrollTo(30, 200));
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
  // nothing on the page zooms on a double tap, and no text field is small enough to zoom on focus
  // (on a scene it is stricter still: pan-x pan-y, no pinch zoom either; see tests/e2e/phone.spec.js)
  expect(['manipulation', 'pan-x pan-y']).toContain(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction));
  const small = await page.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select')]
    .filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id || e.name || e.outerHTML.slice(0, 60)));
  expect(small).toEqual([]);
  await page.locator('#bench-x').click();
  for (const go of ['tower', 'map']){
    await page.locator(`#nav button[data-go=${go}]`).click();
    await expect(nav).toBeVisible();
    const r = await onScreen();
    expect(r.bottom).toBeLessThanOrEqual(r.h);
    expect(r.top).toBeLessThan(r.h);
    expect([r.x, r.y]).toEqual([0, 0]);
  }
});
