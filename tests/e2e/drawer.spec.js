// The tower panel: every part folds up under its heading (and stays folded on this
// device), chips at the top jump to any part, and the full list of spells lives in a
// Spellbook you open, with each spell marked known or not found yet.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

async function enter(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  return w;
}
const heading = (page, lane) => page.locator(`#${lane} h3 .fold`);

test('each part of the panel folds under its heading, and stays folded after a reload', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await enter(page, request, 'Folding Fen');
  await expect(heading(page, 'lane-min')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#conjure')).toBeVisible();
  await heading(page, 'lane-min').click();
  await expect(heading(page, 'lane-min')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#conjure')).toBeHidden();
  await expect(heading(page, 'lane-min')).toContainText('Minions');   // the count stays in the heading
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#conjure')).toBeHidden();
  await heading(page, 'lane-min').press('Enter');   // keyboard works too
  await expect(page.locator('#conjure')).toBeVisible();
  expect(errors).toEqual([]);
});

test('chips jump to a part of the panel and open it; one chip folds or opens them all', async ({page, request}) => {
  await enter(page, request, 'Jumping Jo');
  const jump = page.locator('#tw-jump');
  await expect(jump.locator('button[data-jump="lane-min"]')).toHaveText('Minions');
  await expect(jump.locator('button[data-jump="lane-def"]')).toHaveText('Defenses');
  await expect(jump.locator('button[data-jump="named-wrap"]')).toHaveText('Apprentices');
  await jump.locator('button.all').click();
  await expect(jump.locator('button.all')).toHaveText('Open all');
  for (const id of ['lane-min', 'lane-floors', 'lane-def']) await expect(heading(page, id)).toHaveAttribute('aria-expanded', 'false');
  // a chip opens its part and brings it into view
  await jump.locator('button[data-jump="lane-def"]').click();
  await expect(heading(page, 'lane-def')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#lane-def h3')).toBeInViewport();
  await expect(jump.locator('button.all')).toHaveText('Fold all');
  await jump.locator('button[data-jump="named-wrap"]').click();
  await expect(page.locator('#named-wrap')).toHaveAttribute('open', '');
  await expect(page.locator('#named button').first()).toBeInViewport();
  // the chips stay at the top of the panel while it scrolls
  await expect(jump).toBeInViewport();
});

test('the Spellbook opens from the panel: every spell, what it does, and which you have found', async ({page, request}) => {
  const w = await makeWizard(request, 'Reading Rue');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge'), ($1, 2, 'forge'), ($1, 3, 'mirrors')`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  // the panel keeps just the wave plan; the long list is in the book
  await expect(page.locator('#sb-plan select')).toHaveCount(5);
  await expect(page.locator('#s-tower #sb-list')).toHaveCount(0);
  const book = page.locator('#book-card');
  await expect(book).toBeHidden();
  await page.locator('#sb-open').click();
  await expect(book).toBeVisible();
  await expect(page.locator('#bk-close')).toBeFocused();
  await expect(page.locator('#bk-note')).toContainText('You know 4 of 32 spells.');
  await expect(book.locator('.td.bk-spell')).toHaveCount(32);
  await expect(book.locator('.td.bk-spell.known')).toHaveCount(4);
  await expect(book.locator('.td.bk-spell').first()).toHaveClass(/known/);   // found spells come first
  await expect(book.locator('[data-spell="firebolt"] .tag')).toHaveText('Known');
  const locked = book.locator('.td.bk-spell.hidden-yet').first();
  await expect(locked.locator('.tag')).toHaveText('Not found yet');
  await expect(locked).toContainText('Found with');
  // filter
  await book.locator('[data-show="known"]').click();
  await expect(book.locator('[data-show="known"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(book.locator('.td.bk-spell')).toHaveCount(4);
  await book.locator('[data-show="locked"]').click();
  await expect(book.locator('.td.bk-spell')).toHaveCount(28);
  await expect(book.locator('.td.bk-spell.known')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(book).toBeHidden();
  await expect(page.locator('#sb-open')).toBeFocused();
});

test('on a phone the panel steps aside for the Spellbook and comes back after', async ({page, request}, info) => {
  test.skip(info.project.name !== 'phone', 'phones only');
  await enter(page, request, 'Pocket Pip');
  await page.locator('#tw-jump button[data-jump="lane-def"]').click();
  await page.locator('#sb-open').click();
  await expect(page.locator('#book-card')).toBeVisible();
  await expect(page.locator('#s-tower')).toHaveClass(/closed/);
  await expect(page.locator('#book-card .td.bk-spell').first()).toBeInViewport();
  await page.locator('#bk-close').click();
  await expect(page.locator('#book-card')).toBeHidden();
  await expect(page.locator('#s-tower')).not.toHaveClass(/closed/);
});
