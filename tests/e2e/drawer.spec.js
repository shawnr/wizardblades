// The tower panel: every part folds up under its heading (and stays folded on this
// device), chips at the top jump to any part, and the full list of spells lives in a
// Spellbook you open, with each spell marked known or not found yet.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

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

test('under Defenses, the Big Bad, the Spellbook and Tower defenses each fold on their own, and stay folded', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Tucking Tam');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge'), ($1, 2, 'forge'), ($1, 3, 'mirrors')`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const fold = id => page.locator(`#${id} > h4 .fold`);
  await expect(fold('spellbook')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#sb-sum')).toHaveText('4 of 32 known');
  await expect(page.locator('#td-sum')).toHaveText('');   // no room for a defense yet
  await fold('spellbook').click();
  await expect(fold('spellbook')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#sb-plan')).toBeHidden();
  await expect(page.locator('#sb-open')).toBeHidden();
  await expect(page.locator('#td-list')).toBeVisible();   // its neighbour stays open
  await fold('towerdef').press('Enter');
  await expect(page.locator('#td-list')).toBeHidden();
  await expect(fold('towerdef')).toContainText('Tower defenses');
  // the Big Bad folds to its name and when it comes
  await fold('bigbad').click();
  await expect(page.locator('#bb-when')).toBeHidden();
  await expect(page.locator('#bb-sum')).toBeVisible();
  await expect(page.locator('#bb-sum')).toHaveText(/^in |^here now$/);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#sb-plan')).toBeHidden();
  await expect(page.locator('#td-list')).toBeHidden();
  await expect(page.locator('#bb-when')).toBeHidden();
  await expect(heading(page, 'lane-def')).toHaveAttribute('aria-expanded', 'true');   // the lane itself stayed open
  // "Line up your battle plan" opens the folded Spellbook and shows it
  await fold('bigbad').click();
  await page.locator('#bb-plan').click();
  await expect(fold('spellbook')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#sb-plan')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('locked floors and defenses not found yet wait in a closed fold at the end of their list', async ({page, request}) => {
  const w = await makeWizard(request, 'Later Lou');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) select $1, g, 'kitchen' from generate_series(1, 5) g`, [w.id]);
  await sql('update wb.towers set odd = 1 where wizard_id = $1', [w.id]);   // the shop opens with the first Odd Thing
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const floors = page.locator('#build-pick details.later');
  await expect(floors.locator('summary')).toHaveText(/^\d+ more floors unlock as the tower grows \(next at \d+ floors\)$/);
  await expect(floors).not.toHaveAttribute('open', '');
  const locked = floors.locator('button.locked').first();
  await expect(locked).toBeHidden();
  await expect(page.locator('#build-pick > button.locked')).toHaveCount(0);   // none left in the open list
  await expect(page.locator('#build-pick > button').first()).toBeVisible();
  await floors.locator('summary').click();
  await expect(locked).toBeVisible();
  await expect(locked).toContainText('Unlocks at');
  // defenses: the found ones stay in the list, the rest fold away
  const later = page.locator('#td-list details.later');
  await expect(later.locator('summary')).toHaveText(/^Not found yet \(\d+\)$/);
  await expect(later.locator('.td.hidden-yet').first()).toBeHidden();
  await expect(page.locator('#td-sum')).toHaveText('0 of 1 built');
  // the shop's shelf folds on its own, with a count on its heading
  const shelf = page.locator('#shelf-decoration > h4 .fold');
  await expect(shelf).toContainText(/Decorations\s+\d+/);
  await shelf.click();
  await expect(page.locator('#lane-odd [data-shelf="decoration"]')).toBeHidden();
  // the open fold is remembered; the closed one too
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#build-pick details.later')).toHaveAttribute('open', '');
  await expect(page.locator('#td-list details.later')).not.toHaveAttribute('open', '');
  await expect(page.locator('#lane-odd [data-shelf="decoration"]')).toBeHidden();
});

test('the chip for the part you are reading lights up, and Fold all comes first', async ({page, request}) => {
  await enter(page, request, 'Spying Sid');
  const jump = page.locator('#tw-jump');
  await expect(jump.locator('button').first()).toHaveClass(/all/);
  await jump.locator('button[data-jump="lane-def"]').click();
  await expect(jump.locator('button[data-jump="lane-def"]')).toHaveClass(/here/);
  await expect(jump.locator('button[data-jump="lane-def"]')).toHaveAttribute('aria-current', 'true');
  await expect(jump.locator('button.here')).toHaveCount(1);
  await expect(jump.locator('button[data-jump="lane-def"]')).toBeInViewport();
  await page.locator('#tw-body').evaluate(b => b.scrollTop = 0);
  await expect(jump.locator('button[data-jump="lane-min"]')).toHaveClass(/here/);
  await expect(jump.locator('button.all')).toBeInViewport();
});
