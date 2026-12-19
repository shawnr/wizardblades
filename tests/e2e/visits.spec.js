// A visitor from another tower shows in the tower they are visiting: on the floor, and in the
// apprentice list with a button to read their card.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

test('a visitor from another tower is listed, drawn on their floor, and their card opens', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const home = await makeWizard(request, 'Merrow Visit');
  await call(request, 'wb_place', {spell: home.spell, x: 300, y: 470});
  const host = await makeWizard(request, 'Host Hattie');
  await call(request, 'wb_place', {spell: host.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [host.id]);
  const [guest] = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id limit 1`, [home.id]);
  // their visit is on now, in the Kitchen
  await sql(`insert into wb.app_visits (apprentice_id, day, host, reason, m0, m1, idx)
             values ($1, wb.game_day(now()), $2, 'errand', 0, 1440, 1)`, [guest.id, host.id]);
  await asWizard(page, host.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  const row = page.locator('#named li.guest');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(`${guest.name} Visiting from Merrow Visit's tower, in the Kitchen.`);
  await row.locator('button').click();
  await expect(page.locator('#app-card')).toBeVisible();
  await expect(page.locator('#ap-name')).toHaveText(guest.name);
  await page.locator('#ap-close').click();
  // and they are drawn on the Kitchen floor
  await page.evaluate(() => window.wbDebugFloor(1));
  await expect.poll(() => page.evaluate(() => (window.wbFloorView && window.wbFloorView.named || []).map(a => a.name))).toContain(guest.name);
  expect(errors).toEqual([]);
});
