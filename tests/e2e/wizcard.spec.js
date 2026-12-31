// The wizard's character sheet: tap the name on the tower scene (or the stats line in the panel)
// to see the four stats as they stand, what each does, and the wizard's strengths and quirks.
// It never says how much each floor adds. Works on a neighbour's tower too.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });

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
    await expect(row.locator('.rk').first()).toHaveText(mine.rules.power.ranks.filter(r => r.at <= Math.floor(mine.stats[k] ?? 0)).pop().word);
  }
  // no bars: stats have no top
  await expect(page.locator('#wz-stats .bar')).toHaveCount(0);
  await expect(page.locator('#wz-tier')).toContainText(mine.rules.power.tiers[mine.tier].word);
  await expect(card).not.toContainText(/of 2 wizards|Best in the world/);   // no league table
  await expect(page.locator('#wz-known li')).toHaveText(['Nothing yet. The island is watching with interest.']);
  await expect(page.locator('#wz-face')).toBeVisible();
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

// how bright the portrait is: the sum of its pixels, sampled
const glow = page => page.locator('#wz-face').evaluate(cv => {
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 16) n += d[i] + d[i + 1] + d[i + 2];
  return n;
});

test('big stats get bigger words, stars past the last, and a wizard that looks the part', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Modest Mo'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const n = await makeWizard(request, 'Nearby Ned'); await call(request, 'wb_place', {spell: n.spell, x: 1000, y: 470});
  const t0 = await call(request, 'wb_tower', {spell: w.spell}), {ranks, tiers} = t0.rules.power, top = ranks[ranks.length - 1];
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#chipL').click();
  await expect(page.locator('#wz-face')).toBeVisible();
  await page.waitForTimeout(400);
  const dim = await glow(page);
  await page.locator('#wz-close').click();
  // Might past the last word, twice over: two stars; Wisdom at the third word; the rest as they were
  const might = top.at*2, wisdom = ranks[2].at;
  await sql(`update wb.towers set deeds = jsonb_build_object('might', $2::numeric - $3::numeric, 'wisdom', $4::numeric - $5::numeric) where wizard_id = $1`,
    [w.id, might, t0.stats.might, wisdom, t0.stats.wisdom]);
  await sql(`insert into wb.sent_items (item, from_id, to_id) select key, $1, $2 from wb.shop_items where kind = 'gift' order by ord limit 2`, [w.id, n.id]);
  await page.reload();
  await visible(page, 'tower');
  await page.locator('#chipL').click();
  await expect(page.locator('#wz-stats li[data-stat="might"] .n')).toHaveText(String(might));
  if (process.env.SHOTS) await page.locator('#wiz-card').screenshot({path: `${process.env.SHOTS}/known-${test.info().project.name}.png`});
  await expect(page.locator('#wz-stats li[data-stat="might"] .rk').first()).toHaveText(`${top.word}★★`);
  await expect(page.locator('#wz-stats li[data-stat="might"]')).toHaveClass(`r${ranks.length - 1}`);
  await expect(page.locator('#wz-stats li[data-stat="wisdom"] .rk').first()).toHaveText(ranks[2].word);
  // what the tower has done, in words
  await expect(page.locator('#wz-known li')).toHaveText(['Sending 2 presents this past month.']);
  const t1 = await call(request, 'wb_tower', {spell: w.spell});
  expect(t1.tier).toBeGreaterThanOrEqual(tiers.length - 1);
  await expect(page.locator('#wz-tier b')).toHaveText(tiers[t1.tier].word);
  // the portrait lights up, and the tower scene draws the same power
  await page.waitForTimeout(400);
  expect(await glow(page)).toBeGreaterThan(dim*1.1);
  await page.locator('#wz-close').click();
  await expect.poll(() => page.evaluate(() => window.wbTowerScene && window.wbTowerScene.power)).toEqual({tier: t1.tier, marks: {might: 3, wisdom: 1, mending: expect.any(Number), mischief: expect.any(Number)}});
  expect(errors).toEqual([]);
});
