// The RPG window skin: readable fonts, gold-trimmed windows, pixel icons.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

async function atTower(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#res .stat').first()).toBeVisible();
  return w;
}

test('headings use Almendra and body text uses Alegreya Sans', async ({page, request}) => {
  await atTower(page, request, 'Fonty Fern');
  const fam = sel => page.locator(sel).first().evaluate(e => getComputedStyle(e).fontFamily);
  expect(await fam('body')).toMatch(/^"?Alegreya Sans"?/);
  expect(await fam('.lane h3')).toMatch(/^Almendra/);
  expect(await fam('.tabbar .lbl')).toMatch(/^Almendra/);
  // nothing on the play page still asks for the old fonts
  const old = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => /Cinzel|Nunito/.test(getComputedStyle(e).fontFamily)).length);
  expect(old).toBe(0);
});

test('windows are gold-trimmed and the tab bar shows crisp pixel icons', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await atTower(page, request, 'Trim Tamsin');
  const border = await page.locator('#s-tower').evaluate(e => getComputedStyle(e).borderTopColor);
  expect(border).toBe('rgb(201, 162, 74)');
  const icons = page.locator('.tabbar img.ico');
  await expect(icons).toHaveCount(4);
  for (const i of await icons.all()){
    expect(await i.getAttribute('alt')).toBe('');               // decorative: the label names the tab
    expect(await i.evaluate(e => e.complete && e.naturalWidth)).toBe(16);
    expect(await i.evaluate(e => e.offsetWidth % e.naturalWidth)).toBe(0);   // shown at a whole multiple, so no pixel is wider than its neighbour
    expect(await i.evaluate(e => getComputedStyle(e).imageRendering)).toMatch(/pixelated|crisp-edges/);
  }
  expect(errors).toEqual([]);
});

test('each resource tile has its icon and the tiles stay in one row on a phone', async ({page, request}, info) => {
  await atTower(page, request, 'Tiled Tobin');
  const tiles = page.locator('#res .stat');
  const n = await tiles.count();
  expect(n).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#res .stat img.ico')).toHaveCount(n);
  await expect(page.locator('#res .stat').first()).toContainText('Mana');
  await expect(page.locator('#res .stat.tea img[src$="tea.png"]')).toHaveCount(1);
  if (info.project.name === 'phone'){
    const tops = await tiles.evaluateAll(ts => ts.map(t => Math.round(t.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  }
});
