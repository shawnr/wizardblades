// The wizard's character sheet: tap the name on the tower scene (or the stats line in the panel)
// to see the four stats as they stand, what each does, and the wizard's strengths and quirks.
// It never says how much each floor adds. Works on a neighbour's tower too.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); await towersOpen(true); });

test('tapping your name opens a character sheet with your four stats', async ({page, request, isMobile}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Statty Stan'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const n = await makeWizard(request, 'Nosy Nora'); await call(request, 'wb_place', {spell: n.spell, x: 1000, y: 470});
  const mine = await call(request, 'wb_tower', {spell: w.spell}), theirs = await call(request, 'wb_tower', {spell: n.spell});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const card = page.locator('#wiz-card');
  await expect(card).toBeHidden();
  await expect(page.locator('#chipL')).toHaveAttribute('role', 'button');
  await page.locator('#chipL').click();
  await expect(card).toBeVisible();
  await expect(page.locator('#wz-name')).toContainText('Statty Stan');
  await expect(page.locator('#wz-school')).toContainText('wizard');
  // four stats, each with its number and what it does, matching the tower's own numbers
  const rows = page.locator('#wz-stats li');
  await expect(rows).toHaveCount(4);
  for (const [k, label] of [['might', 'Might'], ['wisdom', 'Wisdom'], ['mending', 'Mending'], ['mischief', 'Mischief']]){
    const row = page.locator(`#wz-stats li[data-stat="${k}"]`);
    await expect(row.locator('b')).toHaveText(label);
    await expect(row.locator('.n')).toHaveText(String(Math.floor(mine.stats[k] ?? 0)));
    await expect(row.locator('small')).not.toBeEmpty();
  }
  await expect(page.locator('#wz-grow')).toContainText('Your stats grow as your tower does');
  await expect(page.locator('#wz-grow')).not.toContainText(/\d/);        // no numbers on how stats grow
  await expect(page.locator('#wz-good li')).toHaveCount(5);
  await expect(page.locator('#wz-bad li')).toHaveCount(5);
  // scrolled down, the card stays put while the tower ticks over (it used to jump to the top every second)
  await card.evaluate(c => { c.style.maxHeight = '300px'; c.scrollTop = c.scrollHeight; });
  const top = await card.evaluate(c => c.scrollTop);
  expect(top).toBeGreaterThan(0);
  await page.waitForTimeout(2500);
  expect(await card.evaluate(c => c.scrollTop)).toBe(top);
  await card.evaluate(c => { c.style.maxHeight = ''; });
  // the panel steps aside on phones, and comes back on close
  if (isMobile) await expect(page.locator('#s-tower')).toHaveClass(/closed/);
  await page.locator('#wz-close').click();
  await expect(card).toBeHidden();
  if (isMobile) await expect(page.locator('#s-tower')).not.toHaveClass(/closed/);
  // the stats line in the panel opens it too, and Escape closes it
  await page.locator('#tw-stats').click();
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();

  // a neighbour's sheet shows their stats
  await page.evaluate(id => window.wbWatch(id), theirs.id);
  await expect(page.locator('#tw-mine')).toBeVisible();
  await page.locator('#chipL').click();
  await expect(page.locator('#wz-name')).toContainText('Nosy Nora');
  await expect(page.locator('#wz-stats li[data-stat="mending"] .n')).toHaveText(String(Math.floor(theirs.stats.mending ?? 0)));
  await expect(page.locator('#wz-grow')).toContainText('Stats grow as a tower does');
  // going home closes it
  await page.locator('#tw-mine').click();
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});
