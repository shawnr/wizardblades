// The founder's bench in the browser: only a device holding the founder's key sees
// it; its levers start drill attacks and drill Big Bads, and the tower replays them.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen, setFounderKey, FOUNDER_KEY } from './util.js';

test.describe.configure({mode: 'serial'});
const clean = async () => {
  await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');
  await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`);
};
test.afterAll(async () => { await clean(); await sql(`delete from wb.config where key = 'early_hash'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await clean(); await towersOpen(true); await setFounderKey(); });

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
  await expect(page.locator('#bench-now')).toContainText('wave 1 of 5');
  await box.locator('[data-bench=bigbad][data-min="0"]').click();
  await expect(page.locator('#bench-msg')).toContainText('already on its way');
  await box.locator('[data-bench=wave]').click();
  await expect(page.locator('#bench-now')).toContainText('wave 2 of 5');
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
