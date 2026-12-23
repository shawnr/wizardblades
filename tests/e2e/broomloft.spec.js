// The Rooftop is now the Broom Loft: in the Codex, on the build menu and on a tower that already had one.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test('the Codex lists the Broom Loft and says why it helps', async ({page}) => {
  await page.goto('/codex/?db=local#floors');
  const card = page.locator('.cx-floor[data-kind=rooftop]');
  await expect(card.locator('h3')).toHaveText('Broom Loft');
  await expect(card).toContainText('Brooms zip supplies between floors');
  const text = await page.evaluate(() => [...document.querySelectorAll('.cx-page')].map(p => p.textContent).join(' '));
  expect(text).toMatch(/Broom Lofts/);   // the Broom Bristle Drills study
  expect(text).not.toMatch(/Rooftop/i);
});

test('a tower with an old Rooftop shows a Broom Loft', async ({page, request}) => {
  await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers');
  const w = await makeWizard(request, 'Bristle Bo'); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  for (const [i, k] of ['kitchen', 'rooftop', 'library'].entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set blades = 5, gear = '{"broom": 5}' where wizard_id = $1`, [w.id]);   // the Arsenal's note shows once it holds something
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#build-pick button[data-kind=rooftop]')).toContainText('Broom Loft');
  expect(await page.evaluate(() => document.body.textContent)).not.toMatch(/Rooftop/);
  await expect(page.locator('#ar-note')).toContainText('Broom Lofts');
});
