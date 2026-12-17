// Drop 2 in the browser: a wave in sight, the Defenses lane, pledging, and the mess left behind.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.describe.configure({mode: 'serial'});
// leave no wave in sight for the other suites
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await towersOpen(true);
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});

async function enter(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await call(request, 'wb_tower', {spell: w.spell});   // puts the next wave on the calendar
  await asWizard(page, w.spell);
  return w;
}
const wave = (foe, warnIn, arriveIn) => sql(`update wb.invasions set foe = $1, warned_at = now() + make_interval(mins => $2), arrives_at = now() + make_interval(mins => $3) where outcome is null`, [foe, warnIn, arriveIn]);

test('a quiet horizon shows no alarm', async ({page, request}) => {
  await enter(page, request, 'Quiet Quincy');
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#def-note')).toContainText('horizon is quiet');
  await expect(page.locator('#tw-alert')).toBeHidden();
  await expect(page.locator('#pledges')).toBeHidden();
});

test('a wave in sight: the alarm, the odds, and pledging Mana to the Ward', async ({page, request}) => {
  const w = await enter(page, request, 'Pledging Pru');
  await wave('geese', -30, 75);
  await sql(`update wb.towers set mana = 300 where wizard_id = $1`, [w.id]);
  await page.addInitScript(() => localStorage.setItem('wb.drawer', 'closed'));
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const alert = page.locator('#tw-alert');
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Gaggle of Geese · 1h 1');
  await alert.click();                                  // opens the panel at the Defenses lane
  await expect(page.locator('#lane-def')).toBeInViewport();
  await expect(page.locator('#def-note')).toContainText('A Gaggle of Geese arrives in 1h');
  await expect(page.locator('#def-vs')).toContainText('The wave:');
  await page.locator('#pledges button', {hasText: 'Pledge 100'}).click();
  await expect(page.locator('#def-note')).toContainText('You pledged 100 Mana');
  await expect(page.locator('#def-note')).toContainText('Ward holds 10');
  const left = await sql(`select mana from wb.towers where wizard_id = $1`, [w.id]);
  expect(left[0].mana).toBeLessThan(205);
});

test('after Shenanigans the tower shows the mess, and the panel says what happened', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await enter(page, request, 'Messy Mags');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [w.id]);
  await sql(`update wb.config set value = '9' where key = 'threat'`);
  await wave('choir', -120, -1);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#def-last')).toContainText('Last wave: Shenanigans against the Off-Key Choir');
  await expect(page.locator('#def-last')).toContainText('floor 2 left in a mess');
  await page.evaluate(() => window.wbDebugFloor(1));
  await page.waitForTimeout(600);
  await expect(page.locator('#tw-where')).toContainText('Kitchen');
  // the chronicle has it
  const c = await sql(`select text from wb.chronicle where kind = 'invasion' order by id desc limit 1`);
  expect(c[0].text).toContain('Off-Key Choir');
  expect(errors).toEqual([]);
});

test('every invader and every mess draws cleanly', async ({page, request}) => {
  await enter(page, request, 'Drawing Dot');
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const bad = await page.evaluate(async () => {
    const m = await import('/js/towerart.js'), out = [];
    const foes = ['damp', 'auditors', 'knights', 'dragon', 'weeds', 'choir', 'rivals', 'geese'];
    const now = Date.now();
    for (const [i, foe] of foes.entries()){
      const mess = m.MESS[i % m.MESS.length];
      const tw = {id: 'x', look: {school: 'fire'}, affinity: 'forge', rates: {}, apprentices: [],
        floors: [{idx: 0, kind: 'hearth', staff: 6}, {idx: 1, kind: 'kitchen', staff: 6, mess}],
        invasion: {seen: true, foe, size: 50, warned_at: new Date(now - 36e5).toISOString(), arrives_at: new Date(now + 36e5).toISOString()}};
      try { m.drawTower(i, .016, tw); m.drawFloor(i, .016, tw, 1); } catch (e){ out.push(`${foe}/${mess}: ${e.message}`); }
    }
    return {out, n: m.MESS.length};
  });
  expect(bad.out).toEqual([]);
  expect(bad.n).toBe(8);
});
