// The Codex: the players' guide at /codex/, one chapter at a time, in the game's own art.
// It opens in a new tab from the tower's top bar.
import { test, expect } from './fixtures.js';
import { asWizard, makeWizard, call, sql, resetLimits, visible } from './util.js';

test.beforeEach(async () => { await resetLimits(); });

const watch = page => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  return errors;
};

test('getting started comes first, with the server\'s numbers and the game\'s art', async ({page}) => {
  const errors = watch(page);
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await page.goto('/codex/?db=local');
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#start h1')).toHaveText('So You Have Become a Wizard');
  await expect(page.locator('.cx-page:visible')).toHaveCount(1);
  await expect(page).toHaveTitle(/Getting started · The Codex/);
  // numbers come from wb_codex, never typed into the page
  await expect(page.locator('#start [data-n=conjure_at]')).toHaveText(`${e.conjure_at} minions`);
  await expect(page.locator('#start [data-n=floor_cost]')).toHaveText(`about ${e.floor_cost} Mana`);
  await expect(page.locator('#start [data-n=builders_after]')).toHaveText(`${e.builders_after} floors`);
  // the hero picture is drawn from the atlas
  await expect.poll(() => page.evaluate(() => window.wbCodex.art)).toBe(true);
  const lit = await page.locator('#start canvas[data-art=hero]').evaluate(cv => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++;
    return {w: cv.width, n};
  });
  expect(lit.w).toBe(960); expect(lit.n).toBeGreaterThan(500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('chapters turn by link and by address, and the next link walks through them all', async ({page}) => {
  const errors = watch(page);
  await page.goto('/codex/?db=local#trouble');
  await expect(page.locator('#trouble')).toBeVisible();
  await expect(page.locator('#start')).toBeHidden();
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await expect(page.locator('#trouble [data-n="rules.tidy_mana"]')).toHaveText(`${e.tidy_mana} Mana`);
  await expect(page.locator('#trouble [data-n="rules.waves"]')).toHaveText(`${e.siege_waves} waves`);
  // the chapter list: a button on phones, a sidebar on wide screens
  const menu = page.locator('#cx-menu');
  if (await menu.isVisible()){ await menu.click(); await expect(menu).toHaveAttribute('aria-expanded', 'true'); }
  await page.locator('#cx-toc a[href="#folk"]').click();
  await expect(page.locator('#folk')).toBeVisible();
  await expect(page.locator('#cx-toc a[href="#folk"]')).toHaveAttribute('aria-current', '');
  if (await menu.isVisible()) await expect(page.locator('#cx-toc')).toBeHidden();
  // a game day in real hours, from the game clock
  const [{value: clock}] = await sql(`select value from wb.config where key = 'clock'`);
  await expect(page.locator('#folk [data-n=game_hours]')).toHaveText(`${clock.day_s / 3600} real hours`);
  // walk every chapter with the Next links and land back at the start
  await page.goto('/codex/?db=local#start');
  const seen = [];
  for (let i = 0; i < 10; i++){
    const id = await page.locator('.cx-page:visible').getAttribute('id'); seen.push(id);
    await page.locator(`#${id} .cx-next a`).click();
    await expect(page.locator('#' + id)).toBeHidden();
  }
  expect(seen).toEqual(['start', 'stuff', 'mood', 'floors', 'folk', 'running', 'trouble', 'wizard', 'neighbours', 'spell']);
  await expect(page.locator('#start')).toBeVisible();
  // an unknown chapter shows the first one
  await page.goto('/codex/?db=local#nowhere');
  await expect(page.locator('#start')).toBeVisible();
  expect(errors).toEqual([]);
});

test('every floor kind has a card with its room, when it unlocks, and your school\'s favourite', async ({page}) => {
  const errors = watch(page);
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await page.goto('/codex/?db=local#floors');
  const kinds = await page.evaluate(async () => Object.keys((await import('/js/towerart.js')).KINDS));
  await expect(page.locator('.cx-floor')).toHaveCount(kinds.length);
  await expect(page.locator('.cx-floor[data-kind=maze] .when')).toHaveText(`Unlocks at ${e.unlock.maze} floors`);
  await expect(page.locator('.cx-floor[data-kind=kitchen] .when')).toHaveText('Ready from the start');
  await expect(page.locator('.cx-floor[data-kind=hearth] .when')).toHaveText('Every tower starts with one');
  // in unlock order
  const at = await page.locator('.cx-floor').evaluateAll((els, U) => els.map(el => U[el.dataset.kind] || 0), e.unlock);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  // every room is drawn
  await expect.poll(() => page.locator('.cx-floor canvas[data-drawn]').count()).toBe(kinds.length);
  await expect(page.locator('canvas[data-art=tower]')).toHaveJSProperty('width', await page.locator('canvas[data-art=tower]').evaluate(cv => cv.width));
  expect(await page.locator('canvas[data-art=tower]').evaluate(cv => cv.height > cv.width)).toBe(true);
  // no favourite until you say your school; Fire likes the Forge, and the Codex remembers
  await expect(page.locator('.cx-floor.fav')).toHaveCount(0);
  await page.locator('#cx-school-pick button[data-school=fire]').click();
  await expect(page.locator('.cx-floor.fav')).toHaveAttribute('data-kind', 'forge');
  await expect(page.locator('.cx-floor.fav .fav-note')).toHaveText('Your school\'s favourite');
  await expect(page.locator('#floors [data-n=affinity_pct]')).toHaveText(`${Math.round((e.affinity - 1) * 100)}% better`);
  await page.reload();
  await expect(page.locator('#cx-school-pick button[data-school=fire]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cx-floor.fav')).toHaveAttribute('data-kind', 'forge');
  await page.locator('#cx-school-pick button[data-school=weather]').click();
  await expect(page.locator('.cx-floor.fav')).toHaveAttribute('data-kind', 'rooftop');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('without the crows the Codex still reads, in words instead of numbers', async ({page}) => {
  await page.route('**/rest/v1/rpc/wb_codex', r => r.abort());
  await page.goto('/codex/?db=local#start');
  await expect(page.locator('#start [data-n=conjure_at]')).toHaveText('enough minions');
  await page.goto('/codex/?db=local#floors');
  await expect(page.locator('.cx-floor[data-kind=maze]')).toBeVisible();
  await expect(page.locator('.cx-floor[data-kind=maze] .when')).toHaveCount(0);
});

test('the tower\'s top bar opens the Codex in a new tab', async ({page, request}) => {
  await sql('delete from wb.towers');
  const w = await makeWizard(request, 'Reading Rowan');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const link = page.locator('#codex-link');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('target', '_blank');
  const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
  await tab.waitForLoadState();
  expect(new URL(tab.url()).pathname).toBe('/codex/');
  await expect(tab.locator('#start h1')).toBeVisible();
  // the link sits in the top bar without pushing anything off a phone screen
  const bar = await page.locator('.appbar').boundingBox(), box = await link.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(bar.y); expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});
