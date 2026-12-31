// The welcome back: one card after days away, one thing to do first, and then it is gone.
import { test, expect } from './fixtures.js';
import { asWizard, sql, resetLimits, makeWizard, call } from './util.js';

const clean = async () => { await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); };
test.beforeEach(async () => { await resetLimits(); await clean(); });
test.afterAll(clean);
async function gone(page, request, days = 6){
  const w = await makeWizard(request, 'Wandering Wyn'), pal = await makeWizard(request, 'Neighbour Nan');
  for (const [z, x] of [[w, 800], [pal, 930]]){ await call(request, 'wb_place', {spell: z.spell, x, y: 470}); await call(request, 'wb_tower', {spell: z.spell}); }
  await sql(`insert into wb.floors (wizard_id, idx, kind, built_at) values ($1, 1, 'kitchen', now() - interval '20 days'), ($1, 2, 'library', now() - interval '2 days')`, [w.id]);
  await sql(`insert into wb.tea_pots (from_id, to_id, at) values ($1, $2, now() - interval '1 day')`, [pal.id, w.id]);
  await sql(`insert into wb.bigbads (variant, arrives_at, outcome, hero) values ('tall_visitors', now() - interval '30 hours', 'rout', $1)`, [pal.id]);
  await sql(`update wb.towers set placed_at = now() - interval '20 days'`);
  await sql(`update wb.wizards set last_seen = now() - make_interval(days => $2) where id = $1`, [w.id, days]);
  await asWizard(page, w.spell); return w;
}

test('six days away: what happened, who helped, and the first thing to do opens the right lane', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await gone(page, request);
  await page.goto('/play/?db=local');
  const card = page.locator('#welcome-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('6 days away'); await expect(card.locator('h3')).toHaveText('Welcome back, Wandering Wyn');
  await expect(page.locator('#wb-story')).toContainText('The builders finished a Library.');
  await expect(page.locator('#wb-story')).toContainText('No bands bothered your tower.');
  await expect(page.locator('#wb-story')).toContainText(/Very Tall Visitors came\. The island won the day, with Neighbour Nan doing the most\./);
  await expect(page.locator('#wb-helped')).toHaveText('Neighbour Nan sent Tea.');
  // the whole card fits the screen without anything running off the side
  expect(await card.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  if (process.env.SHOTS){ await page.waitForTimeout(400); await page.screenshot({path: `${process.env.SHOTS}/welcome-${test.info().project.name}.png`}); }
  await expect(page.locator('#wb-first')).toHaveText(/See what is coming|Choose your next floor/);
  await page.locator('#wb-first').click();
  await expect(card).toBeHidden();
  await expect(page.locator('#s-tower')).not.toHaveClass(/closed/);
  // read once: it doesn't come back
  await page.reload();
  await expect(page.locator('#lane-floors')).toBeVisible();
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

test('a mess comes first, and closing the card leaves it all to you', {tag: '@once'}, async ({page, request}) => {
  const w = await gone(page, request, 4);
  await page.goto('/play/?db=local');
  await expect(page.locator('#welcome-card')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#welcome-card')).toBeHidden();
  await expect.poll(async () => (await sql('select away_from from wb.wizards where id = $1', [w.id]))[0].away_from).toBeNull();
  await sql(`update wb.wizards set last_seen = now() - interval '4 days' where id = $1`, [w.id]);
  await sql(`select wb.add_mess($1, 1, 2, 'soup', now())`, [w.id]);
  await page.reload();
  await expect(page.locator('#wb-first')).toHaveText('Tidy the one messy room');
  await page.locator('#wb-first').click();
  await expect(page.locator('#tw-where')).toContainText('Kitchen');
});
