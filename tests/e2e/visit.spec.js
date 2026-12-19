// Visiting someone else's tower: the drawer looks different from home (teal, not navy), the peek says
// whose tower it is, and the lanes are named and ordered for what a guest can do. Going home puts it all back.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); await towersOpen(true); });

test('a visit gets its own drawer: whose tower, what you can do, and a different colour', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Home Hob'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const n = await makeWizard(request, 'Neighbour Nell'); await call(request, 'wb_place', {spell: n.spell, x: 1000, y: 470});
  await sql(`update wb.towers set odd = 200 where wizard_id = $1`, [w.id]);
  const nt = await call(request, 'wb_tower', {spell: n.spell});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const drawer = page.locator('#s-tower'), bg = () => drawer.evaluate(d => getComputedStyle(d).backgroundImage);
  const home = await bg();
  await expect(drawer).not.toHaveClass(/visiting/);
  await expect(page.locator('#visit-peek')).toBeHidden();
  await expect(page.locator('#lane-def h3 .fold-name')).toHaveText('Defenses');

  await page.evaluate(id => window.wbWatch(id), nt.id);
  await expect(drawer).toHaveClass(/visiting/);
  expect(await bg()).not.toBe(home);
  // the peek names the tower instead of showing their numbers
  await expect(page.locator('#res')).toBeHidden();
  await expect(page.locator('#vp-name')).toHaveText('Visiting Neighbour Nell');
  await expect(page.locator('#vp-sub')).toContainText(/Their apprentices: (Calm|Fine|Jittery|Frazzled) · \d+%/);
  await expect(page.locator('#visit-head')).toHaveText("What you can do at Neighbour Nell's tower");
  // guest lanes, in a guest's order, with chips to match
  const shown = await page.locator('#lanes > .lane:visible .fold-name').allTextContents();
  expect(shown).toEqual(['Pranks and gifts', 'Send Tea', 'Help defend']);
  await expect(page.locator('#tw-jump button')).toHaveText(['Pranks', 'Tea', 'Help', 'Apprentices', 'Log', /Fold all|Open all/]);
  // tapping the peek folds the drawer away and back, like the numbers do at home
  await page.locator('#visit-peek').click();
  await expect(drawer).toHaveClass(/closed/);
  await page.locator('#visit-peek').click();
  await expect(drawer).not.toHaveClass(/closed/);

  // home again: navy, numbers, and the home lanes in their usual order
  await page.locator('#tw-mine').click();
  await expect(drawer).not.toHaveClass(/visiting/);
  await expect(page.locator('#res')).toBeVisible();
  await expect(page.locator('#visit-peek')).toBeHidden();
  await expect(page.locator('#visit-head')).toBeHidden();
  expect(await bg()).toBe(home);
  expect(await page.locator('#lanes > .lane').evaluateAll(ls => ls.map(l => l.id))).toEqual(['lane-min', 'lane-tea', 'lane-odd', 'lane-floors', 'lane-rs', 'lane-def']);
  await expect(page.locator('#lane-tea h3 .fold-name')).toHaveText('Mood');
  await expect(page.locator('#lane-odd h3 .fold-name')).toHaveText('Odd Things shop');
  expect(errors).toEqual([]);
});
