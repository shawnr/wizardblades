// The wizard maker in pixel art (?art=pixel): hats show themselves on their buttons, one row
// of swatches picks skin and hair, the wizard is kept with them, and the Wardrobe changes them.
import { test, expect } from './fixtures.js';
import { asMember, asWizard, nav, visible, sql, resetLimits, makeWizard, call, newEmail } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

test('make a pixel wizard with a skin tone and hair colour from one swatch row', async ({page}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await asMember(page);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'welcome');
  await page.locator('#go-make').click();
  await visible(page, 'maker');
  // the pixel maker is drawing, and every hat button carries a picture of its hat
  await expect.poll(() => page.evaluate(() => !!window.wbMaker)).toBe(true);
  await expect(page.locator('#g-hat button .thumb')).toHaveCount(5);
  // one row: five skin tones, then five hair colours
  await expect(page.locator('#g-colours button[data-skin]')).toHaveCount(5);
  await expect(page.locator('#g-colours button[data-hair]')).toHaveCount(5);
  await page.locator('#g-colours button[data-skin="3"]').click();
  await page.locator('#g-colours button[data-hair="4"]').click();
  await expect(page.locator('#g-colours button[data-skin="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#g-colours button[aria-label="Hair: Red"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => [window.wbMaker.look.skin, window.wbMaker.look.hair])).toEqual([3, 4]);
  // the hats change colour with the school
  await page.locator('#g-school button[aria-label="Weather"]').click();
  await expect.poll(() => page.evaluate(() => window.wbMaker.look.school)).toBe('weather');
  await expect(page.locator('#g-hat button .thumb')).toHaveCount(5);
  // the wizard stands where the tap handler looks for them, clear of the panels
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100);
  const box = await page.evaluate(() => window.wbMaker.box);
  const p = await page.evaluate(b => window.wbStage.toScreen(b.x + b.w/2, b.y + b.h*.6), box);
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [p.x, p.y])).toBe('cv');
  await page.mouse.click(p.x, p.y);
  // a tap makes them hop in a burst of sparks
  await expect.poll(() => page.evaluate(() => window.wbMaker.hop && window.wbMaker.sparks > 0)).toBe(true);
  // faces start plain; the shadowed face is one tap away
  await expect(page.locator('#g-face button[data-face="lit"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#g-face button[data-face="shadow"]').click();
  await expect(page.locator('#g-face button[data-face="shadow"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#rnd').click();
  await expect.poll(() => page.evaluate(() => window.wbMaker.look.face)).toBe('shadow');
  await page.locator('#g-colours button[data-skin="3"]').click();
  await page.locator('#g-colours button[data-hair="4"]').click();
  await page.locator('#g-school button[aria-label="Weather"]').click();
  await page.locator('#name-in').fill('Swatchy Swithin');
  await page.locator('#make-mail').fill(newEmail());
  await page.locator('#f-make button.primary').click();
  await visible(page, 'spell');
  const [row] = await sql(`select look from wb.wizards where name = 'Swatchy Swithin'`);
  expect(row.look).toMatchObject({school: 'weather', skin: 3, hair: 4, face: 'shadow'});
  expect(errors).toEqual([]);
});

test('the Wardrobe changes skin and hair, and leaves them out for a wizard who never picked', async ({page, request}) => {
  const w = await makeWizard(request, 'Wardrobe Wren');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await nav(page, 'settings');
  // a wizard from before swatches shows the colours the art picked for them
  await expect(page.locator('#wd-skin option')).toHaveCount(5);
  const before = await page.locator('#wd-skin').inputValue();
  expect(Number(before)).toBeGreaterThanOrEqual(0);
  // changing only the hat doesn't send skin or hair along
  await page.locator('#wd-hat').selectOption('crown');
  await page.locator('#f-wardrobe button.primary').click();
  await expect(page.locator('#e-wardrobe')).toHaveText('The tailor bows. Done.');
  let [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look.skin).toBeUndefined();
  // picking another hair colour keeps it
  const hair = (Number(await page.locator('#wd-hair').inputValue()) + 1) % 5;
  await page.locator('#wd-hair').selectOption(String(hair));
  await page.locator('#f-wardrobe button.primary').click();
  await expect(page.locator('#e-wardrobe')).toHaveText('The tailor bows. Done.');
  [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look.hair).toBe(hair);
  // the face starts plain and can be shadowed
  await expect(page.locator('#wd-face')).toHaveValue('lit');
  await page.locator('#wd-face').selectOption('shadow');
  await page.locator('#f-wardrobe button.primary').click();
  await expect(page.locator('#e-wardrobe')).toHaveText('The tailor bows. Done.');
  [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look.face).toBe('shadow');
});
