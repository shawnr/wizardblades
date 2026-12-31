// The Island Library: it stands on the Map once the Council starts it, grows with every stage, and lends real books.
import { test, expect } from './fixtures.js';
import { asWizard, clickWorld, nav, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.describe.configure({mode: 'serial'});
const wipe = async () => { await sql('delete from wb.work_votes'); await sql('delete from wb.work_builds'); await sql('delete from wb.carts'); await sql(`delete from wb.chronicle where kind = 'works'`); };
const flip = on => sql(`update wb.config set value = $1::jsonb where key = 'works_on'`, [String(on)]);
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.wizards'); await wipe(); await flip(true); });
test.afterAll(async () => { await wipe(); await flip(false); });

async function enter(page, request){
  const w = await makeWizard(request, 'Reading Rue');
  await call(request, 'wb_place', {spell: w.spell, x: 700, y: 560});
  await call(request, 'wb_works', {spell: w.spell});
  await asWizard(page, w.spell); await page.goto('/play/?db=local'); await visible(page, 'tower');
  return w;
}
const open = (...keys) => sql(`insert into wb.work_builds (stage, need, got, opened_at) select unnest($1::text[]), 1, 1, now()`, [keys]);

test('a tap on the building site leads inside, where a crate of books is waiting', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await enter(page, request); await nav(page, 'map'); await visible(page, 'map');
  await expect.poll(() => page.evaluate(() => window.wbMap && window.wbMap.works.length)).toBe(1);
  await clickWorld(page, 640, 300);
  await visible(page, 'library');
  await expect(page.locator('#lib-say')).toContainText('crate of books');
  await expect(page.locator('.lib-shelf [data-book]')).toHaveCount(3);
  await page.locator('[data-book=phantastes]').click();
  const book = page.locator('#lib-book');
  await expect(book.locator('h2')).toHaveText('Phantastes');
  const at = 'https://standardebooks.org/ebooks/george-macdonald/phantastes/downloads/george-macdonald_phantastes';
  expect(await book.locator('[data-format]').evaluateAll(as => as.map(a => a.href))).toEqual([`${at}.epub`, `${at}.azw3`, `${at}.kepub.epub`, `${at}_advanced.epub`]);
  await book.locator('#lb-x').click(); await expect(book).toBeHidden();
  await page.locator('[data-book=conan-stories]').click();
  await expect(book.locator('.lb-note')).toContainText('racism');
  await book.locator('#lb-x').click();
  await page.locator('#lib-council').click();
  await expect(page.locator('.wk-now h2')).toHaveText('The Reading Room');
  expect(errors).toEqual([]);
});

test('open rooms have shelves, and the Council leads there too', async ({page, request}) => {
  await enter(page, request); await sql('delete from wb.work_builds'); await open('library_reading', 'library_voyages');
  await page.reload(); await visible(page, 'tower'); await nav(page, 'board');
  await page.locator('#council [data-page=works]').click(); await page.locator('#wk-visit').click();
  await visible(page, 'library');
  await expect(page.locator('.lib-wing h3')).toHaveText(['The Reading Room', 'The Voyages Room']);
  await expect(page.locator('.lib-wing canvas')).toHaveCount(2);
  expect(await page.locator('.lib-wing').first().locator('[data-book]').count()).toBeGreaterThan(10);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.locator('#s-library [data-go=map]').click(); await visible(page, 'map');
});

test('while the works are shut there is no library on the Map', {tag: '@once'}, async ({page, request}) => {
  await enter(page, request); await flip(false); await page.reload(); await visible(page, 'tower'); await nav(page, 'map');
  await expect.poll(() => page.evaluate(() => window.wbMap && window.wbMap.works.length)).toBe(0);
  await clickWorld(page, 640, 300); await visible(page, 'map');
});

test('the stacks hold every tower\'s Tomes, and one leads to that tower\'s shelf', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await enter(page, request);
  const n = await makeWizard(request, 'Neighbour Nan'); await call(request, 'wb_place', {spell: n.spell, x: 1000, y: 560});
  await sql('delete from wb.work_builds'); await open('library_reading', 'library_stacks');
  await page.reload(); await visible(page, 'tower'); await nav(page, 'map');
  await expect.poll(() => page.evaluate(() => window.wbMap && window.wbMap.works.length)).toBe(1);
  await clickWorld(page, 640, 300); await visible(page, 'library');
  await expect(page.locator('#lib-gift')).toContainText('one more place');
  await expect(page.locator('[data-tomes]')).toHaveCount(2);
  await page.locator('[data-tomes]', {hasText: 'Neighbour Nan'}).click();
  await visible(page, 'tower');
  await expect(page.locator('#tome-wrap')).toHaveAttribute('open', '');
  await expect(page.locator('#tome-note')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('the Codex writes up the public works only while they are open', {tag: '@once'}, async ({page}) => {
  await page.goto('/codex/?db=local#neighbours');
  await expect(page.locator('#works')).toBeVisible();
  await expect(page.locator('#works ~ p [data-n="works.mana"]')).toHaveText('5000 Mana');
  await expect(page.locator('[data-council]').first()).toHaveText('Council');
  await flip(false); await page.reload();
  await expect.poll(() => page.evaluate(() => !!window.wbCodex.rules)).toBe(true);
  await expect(page.locator('#works')).toHaveCount(0);
  await expect(page.locator('[data-council]').first()).toHaveText('Board');
});
