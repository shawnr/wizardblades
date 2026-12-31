// The Council: the Board's other name while the public works are open, with a page for giving and voting.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call, pick, setFounderKey, FOUNDER_KEY } from './util.js';

test.describe.configure({mode: 'serial'});
const flip = on => sql(`update wb.config set value = $1::jsonb where key = 'works_on'`, [String(on)]);
const wipe = async () => { await sql('delete from wb.work_votes'); await sql('delete from wb.work_builds'); await sql('delete from wb.carts'); await sql(`delete from wb.chronicle where kind = 'works'`); };
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.wizards'); await wipe(); await flip(true); });
test.afterAll(async () => { await wipe(); await flip(false); await sql(`delete from wb.config where key = 'early_hash'`); });

async function wizard(request, name, x){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y: 470});
  await sql('update wb.towers set mana = 90000, lore = 4000, odd = 5 where wizard_id = $1', [w.id]);
  return w;
}
async function enter(page, w){
  await asWizard(page, w.spell); await page.goto('/play/?db=local'); await visible(page, 'tower');
}

test('while the works are shut, the Board is the Board', async ({page, request}) => {
  await flip(false); await enter(page, await wizard(request, 'Plain Pru', 600));
  await nav(page, 'board');
  await expect(page.locator('#board-lbl')).toHaveText('Board');
  await expect(page.locator('#council')).toBeHidden(); await expect(page.locator('#works')).toBeHidden();
  await expect(page.locator('#posts')).toBeVisible();
});

test('the Council takes carts and a vote, and says when voting closes', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const a = await wizard(request, 'Giving Gwen', 600), b = await wizard(request, 'Other Oz', 1100);
  await enter(page, a);
  await expect(page.locator('#board-lbl')).toHaveText('Council');
  await nav(page, 'board');
  await expect(page.locator('#posts')).toBeVisible();   // notices first, as ever
  await page.locator('#council [data-page=works]').click();
  await expect(page.locator('#posts')).toBeHidden();
  const works = page.locator('#works'), count = works.locator('.wk-count');
  await expect(works.locator('.wk-now h2')).toHaveText('The Reading Room');
  await expect(count).toContainText('0 of 35 carts');
  await expect(works.locator('[data-give=odd]')).toBeDisabled();   // only five Odd Things
  // one tap asks, two send
  await works.locator('[data-give=mana]').click(); await expect(count).toContainText('0 of 35');
  await works.locator('[data-give=mana]').click(); await expect(count).toContainText('1 of 35 carts');
  await expect(count).toContainText('1 from you'); await expect(works).toContainText('Carts so far from Giving Gwen.');
  await pick(works.locator('[data-give=lore]')); await expect(count).toContainText('2 of 35');
  await expect(page.locator('#wk-carts')).toContainText('each one costs twice the last');
  await expect(works.locator('[data-give=mana]')).toContainText('10,000');
  // the vote moves as often as you like
  await expect(works.locator('.wk-vote')).toContainText('Voting closes 24 hours after the last cart');
  await works.locator('[data-vote=library_folk]').click();
  await expect(works.locator('[data-vote=library_folk]')).toContainText('1 vote');
  await works.locator('[data-vote=library_voyages]').click();
  await expect(works.locator('[data-vote=library_voyages]')).toHaveAttribute('aria-pressed', 'true');
  await expect(works.locator('[data-vote=library_folk]')).toContainText('0 votes');
  // nothing hangs over the side of the screen
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // the last cart sets the hour
  await sql('update wb.work_builds set need = 3');
  await call(request, 'wb_works', {spell: b.spell, act: 'give', what: 'mana'});
  await page.locator('#council [data-page=notices]').click(); await page.locator('#council [data-page=works]').click();
  await expect(works.locator('.wk-now')).toContainText('The doors open');
  await expect(works.locator('.wk-vote')).toContainText(/Voting closes \w{3}, \w{3} \d+, \d+:\d\d/);
  await expect(works.locator('[data-give]')).toHaveCount(0);
  // and when it comes, the winner starts and the plaque goes up
  await sql(`update wb.work_builds set opens_at = now()`);
  await page.locator('#council [data-page=notices]').click(); await page.locator('#council [data-page=works]').click();
  await expect(works.locator('.wk-now h2')).toHaveText('The Voyages Room');
  await expect(works.locator('.wk-done')).toContainText('Built by Giving Gwen and Other Oz');
  expect(errors).toEqual([]);
});

test('the founder opens, finishes and shuts the works from the bench', {tag: '@once'}, async ({page, request}) => {
  await flip(false); await setFounderKey();
  const w = await wizard(request, 'Founding Flo', 800);
  await page.addInitScript(k => localStorage.setItem('wb.early', k), FOUNDER_KEY);
  await enter(page, w);
  await page.locator('#bench-btn').click();
  await page.locator('[data-bench=works_on]').click();
  await expect(page.locator('#bench-now')).toContainText('Public works: open');
  await expect(page.locator('#board-lbl')).toHaveText('Council');
  const finish = page.locator('[data-bench=works_finish]');
  await finish.click(); await finish.click();
  await expect(page.locator('#bench-msg')).toContainText('The stage is finished');
  expect(await sql('select stage from wb.work_builds where opened_at is not null')).toEqual([{stage: 'library_reading'}]);
  await page.locator('[data-bench=works_off]').click();
  await expect(page.locator('#board-lbl')).toHaveText('Board');
});
