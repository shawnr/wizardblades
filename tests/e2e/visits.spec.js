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

test('a promise to someone in another tower reads on the card, with where they live', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const home = await makeWizard(request, 'Pledge Home');
  await call(request, 'wb_place', {spell: home.spell, x: 300, y: 470});
  const far = await makeWizard(request, 'Faraway Fen');
  await call(request, 'wb_place', {spell: far.spell, x: 800, y: 470});
  const [me] = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id limit 1`, [home.id]);
  const [them] = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id limit 1`, [far.id]);
  await sql(`insert into wb.bonds (a, b, kind, since, promised) values (least($1::bigint, $2::bigint), greatest($1::bigint, $2::bigint), 'steady', wb.game_day(now()) - 60, wb.game_day(now()) - 2)`, [me.id, them.id]);
  await asWizard(page, home.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  await page.locator('#named button', {hasText: me.name}).first().click();
  await expect(page.locator('#ap-people')).toContainText(`Promised to: ${them.name} of Faraway Fen's tower.`);
  expect(errors).toEqual([]);
});

test('an apprentice who lives with a lasting condition says so on their card', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Steady Cane');
  await call(request, 'wb_place', {spell: w.spell, x: 300, y: 470});
  const [me] = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id limit 1`, [w.id]);
  await sql(`update wb.apprentices set condition = 'cane', condition_on = wb.game_day(now()) - 5 where id = $1`, [me.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  await page.locator('#named button', {hasText: me.name}).first().click();
  await expect(page.locator('#ap-bio')).toContainText(`These days ${me.name.split(' ')[0]} walks with a cane.`);
  expect(errors).toEqual([]);
});
