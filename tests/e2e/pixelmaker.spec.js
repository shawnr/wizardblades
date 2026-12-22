// The wizard maker in pixel art (?art=pixel): hats show themselves on their buttons, one row
// each of swatches picks body and hair colour, the wizard is kept with them, and the Wardrobe changes them.
import { test, expect } from './fixtures.js';
import { asMember, asWizard, nav, visible, sql, resetLimits, makeWizard, call, newEmail } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

test('make a pixel wizard with a skin tone and hair colour from the Body and Hair swatches', async ({page}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await asMember(page);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'welcome');
  await page.locator('#go-make').click();
  await visible(page, 'maker');
  // the pixel maker is drawing, and every hat button carries a picture of its hat
  await expect.poll(() => page.evaluate(() => !!window.wbMaker)).toBe(true);
  await expect(page.locator('#g-hat button .thumb')).toHaveCount(5);
  // two labelled rows: five body colours, five hair colours, each naming the one picked
  await expect(page.locator('#g-body h3')).toContainText('Body');
  await expect(page.locator('#g-hair h3')).toContainText('Hair');
  await expect(page.locator('#g-body button[data-skin]')).toHaveCount(5);
  await expect(page.locator('#g-hair button[data-hair]')).toHaveCount(5);
  await page.locator('#g-body button[data-skin="3"]').click();
  await page.locator('#g-hair button[data-hair="4"]').click();
  await expect(page.locator('#g-body button[data-skin="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#g-hair button[aria-label="Hair: Red"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#g-body h3')).toHaveText('Body Brown');
  await expect(page.locator('#g-hair h3')).toHaveText('Hair Red');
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
  await page.locator('#g-body button[data-skin="3"]').click();
  await page.locator('#g-hair button[data-hair="4"]').click();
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

// on a desktop screen everything that makes a wizard is on screen at once, with nothing to scroll to
for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]]) test(`on a ${width}x${height} screen the choices, wizard, form and button all fit`, async ({page, isMobile}) => {
  test.skip(isMobile, 'wide screens only');
  await page.setViewportSize({width, height});
  await page.goto('/play/?preview=maker');
  await expect(page.locator('#g-hat button .thumb')).toHaveCount(5);
  for (const sel of ['#g-school', '#g-staff', '#name-in', '#roll', '#make-mail', '#f-make button.primary', '#sh-title']) await expect(page.locator(sel)).toBeInViewport({ratio: 1});
  await expect(page.locator('#become')).toHaveText('Become this wizard');
  // no label is cut off by its button
  expect(await page.locator('.tile span').evaluateAll(l => l.filter(s => { const a = s.getBoundingClientRect(), b = s.parentElement.getBoundingClientRect(); return a.left < b.left || a.right > b.right; }).length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  // the wizard stands in the gap between the panels, above the form
  await expect.poll(() => page.evaluate(() => {
    const B = window.wbMaker && window.wbMaker.box; if (!B) return false;
    const a = window.wbStage.toScreen(B.x, B.y), b = window.wbStage.toScreen(B.x + B.w, B.y + B.h), r = q => document.querySelector(q).getBoundingClientRect();
    return a.x > r('#mk-picks').right && b.x < r('#sheet').left && a.y > r('.appbar').bottom && b.y < r('#f-make').top;
  })).toBe(true);
});

test('a middling window keeps the button in view and puts the sheet below', async ({page, isMobile}) => {
  test.skip(isMobile, 'wide screens only');
  await page.setViewportSize({width: 1000, height: 740});
  await page.goto('/play/?preview=maker');
  await expect(page.locator('#f-make button.primary')).toBeInViewport({ratio: 1});
  await page.locator('#sh-bad').scrollIntoViewIfNeeded();
  await expect(page.locator('#sh-bad li').last()).toBeInViewport();
});

test('on a phone the wizard and the gold button stay in view while the choices scroll', async ({page, isMobile}) => {
  test.skip(!isMobile, 'phones only');
  await page.goto('/play/?preview=maker');
  await expect(page.locator('#g-hat button .thumb')).toHaveCount(5);
  await expect(page.locator('#f-make button.primary')).toBeInViewport({ratio: 1});
  await page.locator('#g-staff button').last().scrollIntoViewIfNeeded();
  await expect(page.locator('#frame')).toBeInViewport({ratio: 1});
  await expect(page.locator('#f-make button.primary')).toBeInViewport({ratio: 1});
  // every choice fits without swiping sideways, and is big enough for a thumb
  const small = await page.locator('.mk-picks button').evaluateAll(l => l.filter(b => { const r = b.getBoundingClientRect(); return r.width < 40 || r.height < 44 || r.right > innerWidth; }).length);
  expect(small).toBe(0);
  // before the form has been seen the button leads to it, then it finishes the job
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator('#become')).toHaveText('Name your wizard');
  await page.locator('#become').click();
  await expect(page.locator('#name-in')).toBeFocused();
  await expect(page.locator('#name-in')).toBeInViewport({ratio: 1});
  await expect(page.locator('#become')).toHaveText('Become this wizard');
});

test('each choice shows your own wizard wearing it, and keyboard players keep their place', async ({page}) => {
  await page.goto('/play/?preview=maker');
  for (const [g, n] of [['hat', 5], ['beard', 4], ['face', 2], ['robe', 3], ['staff', 3]]) await expect(page.locator(`#g-${g} .thumb`)).toHaveCount(n);
  const pic = () => page.locator('#g-beard .thumb').first().evaluate(c => c.toDataURL());
  await page.locator('#g-hair button[data-hair="0"]').click();
  const white = await pic();
  await page.locator('#g-hair button[data-hair="4"]').focus();
  await page.keyboard.press('Enter');
  expect(await pic()).not.toBe(white);
  await expect(page.locator('#g-hair button[data-hair="4"]')).toBeFocused();
});
