// The Tomes of History: any visitor can download a tower's year as an EPUB. Months that have ended
// are written by the Archivist (the tome-write Edge Function, stubbed here); a month it can't reach
// is set down from the plain record, and so is the month under way.
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.annals'); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });

// a tower whose January is already written up in the annals
async function annalled(request){
  const w = await makeWizard(request, 'Archived Ada'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const base = `(wb.cfg('clock')->>'base')::date`;
  // the household moved in on January 1, whatever game day it is while the tests run (January is long over by now)
  await sql(`update wb.apprentices set joined_at = wb.game_start(${base}) where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.annals (wizard_id, year, month, first_day, last_day, notes)
             values ($1, 1, 1, ${base}, ${base} + 30, wb.annal_notes($1, ${base}, ${base} + 30))`, [w.id]);
  const tw = await call(request, 'wb_tower', {spell: w.spell});
  return {w, tw};
}
const entry = (bytes, name) => {   // a stored (uncompressed) zip entry's text, found by its local header
  const at = bytes.indexOf(Buffer.from(name)); if (at < 0) return null;
  const n = bytes.readUInt32LE(at - 30 + 18);
  return bytes.subarray(at + name.length, at + name.length + n).toString('utf8');
};

test('a visitor downloads a year: the Archivist writes the ended month, the plain record covers the rest', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const {tw} = await annalled(request);
  const v = await makeWizard(request, 'Visiting Vi'); await call(request, 'wb_place', {spell: v.spell, x: 1000, y: 470});
  const asked = [];
  await page.route('**/functions/v1/tome-write', async r => {
    asked.push(JSON.parse(r.request().postData()));
    await r.fulfill({json: {title: 'The Month of Kettles', prose: '# The Month of Kettles\n\n## Steam\n\nThe kettle was *never* off.\n\n> "I counted eleven cups."'}});
  });
  await asWizard(page, v.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.evaluate(id => window.wbWatch(id), tw.id);
  await expect(page.locator('#vp-name')).toHaveText('Visiting Archived Ada');
  await page.locator('#tome-sum').click();
  const btn = page.locator('#tome-list button.tome').first();
  await expect(btn).toHaveText(/Download Year 1 \(1 of 12 months\)/);
  await expect(page.locator('#tome-note')).toContainText("Archived Ada's tower");
  await page.locator('#tome-cover').selectOption('both');
  const [dl] = await Promise.all([page.waitForEvent('download'), btn.click()]);
  expect(dl.suggestedFilename()).toBe('Tomes of History - Archived Ada - Year 1.epub');
  const bytes = readFileSync(await dl.path());
  expect(bytes.subarray(30, 38).toString()).toBe('mimetype');
  expect(bytes.subarray(38, 58).toString()).toBe('application/epub+zip');
  expect(asked).toEqual([{spell: v.spell, tower: tw.id, year: 1, month: 1}]);
  const ch1 = entry(bytes, 'OEBPS/ch1.xhtml');
  expect(ch1).toContain('<h1>The Month of Kettles</h1>');
  expect(ch1).toContain('<em>never</em>');
  expect(ch1).toContain('<blockquote>');
  // pictures from the game's own art: a room at the head of the chapter, a portrait of everyone on the Household page
  expect(ch1).toMatch(/<div class="pic"><img src="img\/room\d+\.png" alt="The [A-Z][a-z ]+/);
  const household = entry(bytes, 'OEBPS/front1.xhtml');
  expect(household).toContain('<h1>The Household</h1>');
  expect(household).toMatch(/<img class="face" src="img\/face\d+\.png"/);
  expect(entry(bytes, 'OEBPS/nav.xhtml')).toContain('The Household');
  for (const m of household.matchAll(/src="(img\/[a-z0-9]+\.png)"/g)) expect(bytes.indexOf(Buffer.from('OEBPS/' + m[1]))).toBeGreaterThan(0);
  expect(entry(bytes, 'OEBPS/book.opf')).toMatch(/href="img\/face\d+\.png" media-type="image\/png"/);
  expect(entry(bytes, 'OEBPS/book.opf')).toContain('The Tomes of History: The Tower of Archived Ada, Year 1');
  expect(entry(bytes, 'OEBPS/book.opf')).toContain('properties="cover-image"');
  expect(bytes.indexOf(Buffer.from('OEBPS/cover.jpg'))).toBeGreaterThan(0);
  await expect(page.locator('#tome-note')).toContainText('Year 1 is downloaded');
  await expect(page.locator('#tome-note')).not.toContainText('could not reach');
  expect(errors).toEqual([]);
});

test('when the Archivist is away, the month is the plain record, and the page says so', async ({page, request}) => {
  const {w} = await annalled(request);
  await page.route('**/functions/v1/tome-write', r => r.fulfill({status: 503, json: {error: 'The Archivist is away. Come back another day.'}}));
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#tome-sum').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#tome-list button.tome').first().click()]);
  const ch1 = entry(readFileSync(await dl.path()), 'OEBPS/ch1.xhtml');
  expect(ch1).toContain('January, Year 1');
  expect(ch1).toContain('here is the record as the tower kept it');
  await expect(page.locator('#tome-note')).toContainText('could not reach one month');
});

test('a picture shows the people a passage names, never an apprentice who only shares a wizard\'s name', {tag: '@once'}, async ({page, request}) => {
  const w = await makeWizard(request, 'Casting Cy'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const got = await page.evaluate(async () => {
    const { cast } = await import('/js/play/bookart.js');
    const folk = [{name: 'Odo', floor: 'kitchen'}, {name: 'Hollis', floor: 'scriptorium'}, {name: 'Mungo Pike', floor: 'garden'}];
    return [cast('Gertie from Odo Fennick\'s tower came for tea with Hollis.', folk, ['kitchen', 'garden'], ['Odo Fennick']),
            cast('In the Garden, Mungo and Odo argued about beans.', folk, ['kitchen', 'garden'], ['Odo Fennick']),
            cast('Hollisford was nobody.', folk, ['kitchen'], [])];
  });
  expect(got[0]).toEqual({kind: 'scriptorium', names: ['Hollis']});
  expect(got[1]).toEqual({kind: 'garden', names: ['Mungo Pike', 'Odo']});
  expect(got[2]).toEqual({kind: 'hearth', names: []});
});
