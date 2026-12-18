// The Odd Things shop in the browser: decorate your tower, then visit a neighbour to play a prank
// and send a gift. Every decoration and prank draws cleanly.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

async function placed(request, name, x, y){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  await sql(`update wb.towers set odd = 200 where wizard_id = $1`, [w.id]);
  return w;
}

test('buy a decoration, then visit a neighbour to play a prank and send a gift', async ({page, request}) => {
  const next = await placed(request, 'Pranked Pat', 930, 470);
  const w = await placed(request, 'Shopping Sam', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const lane = page.locator('#lane-odd');
  await expect(lane).toBeVisible();
  await expect(page.locator('#ln-odd')).toContainText('200 Odd Things');
  await lane.locator('button', {hasText: 'Gargoyle'}).click();
  await expect(lane.locator('button', {hasText: 'Gargoyle'})).toContainText('On your tower.');
  expect((await sql(`select key from wb.decor where wizard_id = $1`, [w.id])).map(r => r.key)).toEqual(['gargoyle']);
  // pranks and gifts only show when visiting
  await expect(lane.locator('[data-shelf="prank"]')).toHaveCount(0);
  await page.evaluate(id => window.wbWatch(id), next.id);
  await expect(lane.locator('[data-shelf="prank"]')).toBeVisible();
  await lane.locator('button', {hasText: 'Goose Visit'}).click();
  await expect(page.locator('#odd-pranked')).toContainText('A prank from Shopping Sam: Goose Visit.');
  await expect(page.locator('#odd-note')).toContainText('played your prank for today');
  await expect(lane.locator('[data-shelf="prank"] button').first()).toBeDisabled();
  await lane.locator('button', {hasText: 'Barrel of Moonlight'}).click();
  await expect.poll(async () => (await sql(`select count(*)::int as n from wb.sent_items where to_id = $1`, [next.id]))[0].n).toBe(2);
});

test('the No Pranks gnome in Settings keeps pranks away, but not gifts', async ({page, request}) => {
  const next = await placed(request, 'Gnomish Gil', 930, 470);
  await call(request, 'wb_prefs', {spell: next.spell, no_pranks: true});
  const w = await placed(request, 'Hopeful Hal', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.evaluate(id => window.wbWatch(id), next.id);
  await expect(page.locator('#odd-note')).toContainText('No Pranks gnome stands guard');
  await expect(page.locator('#lane-odd [data-shelf="prank"] button').first()).toBeDisabled();
  await expect(page.locator('#lane-odd [data-shelf="gift"] button').first()).toBeEnabled();
});

test('every decoration and every prank draws cleanly', async ({page, request}) => {
  const w = await placed(request, 'Drawing Dee', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const bad = await page.evaluate(async () => {
    const m = await import('/js/towerart.js'), d = await import('/js/decor.js'), out = [];
    const floors = [0, 1, 2, 3].map(i => ({idx: i, kind: i ? 'library' : 'hearth', staff: 4}));
    const look = {school: 'fire', hat: 'tall', beard: 'none', robe: 'plain', staff: 'oak'};
    try { m.drawTower(1, .016, {id: 'x', look, floors, decor: d.DECOR, pranks: d.PRANK_ART.map(a => ({art: a}))}); } catch (e){ out.push(e.message); }
    for (const k of d.DECOR) try { m.drawTower(2, .016, {id: 'x', look, floors: floors.slice(0, 1), decor: [k], pranks: []}); } catch (e){ out.push(`${k}: ${e.message}`); }
    for (const a of d.PRANK_ART) try { m.drawTower(3, .016, {id: 'x', look, floors: floors.slice(0, 2), decor: [], pranks: [{art: a}]}); } catch (e){ out.push(`${a}: ${e.message}`); }
    return out;
  });
  expect(bad).toEqual([]);
  // the server's list and the art's list agree
  const keys = (await sql(`select key from wb.shop_items where kind = 'decoration' order by key`)).map(r => r.key);
  const arts = (await sql(`select distinct effect->>'art' as a from wb.shop_items where effect ? 'art' order by 1`)).map(r => r.a);
  const lists = await page.evaluate(async () => { const d = await import('/js/decor.js'); return {decor: d.DECOR, art: d.PRANK_ART}; });
  for (const k of keys) expect(lists.decor).toContain(k);
  expect(lists.decor).toContain('fern');
  for (const a of arts) expect(lists.art).toContain(a);
});
