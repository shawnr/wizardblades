// Tea in the browser: the Tea lane, the kettle, a Tea Room party, sending a neighbour a pot,
// apprentices away for tea, and a Frazzled tower's accidents drawn on the floor.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen, frames } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

async function wizardWithTower(request, name, x, y){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  await sql(`update wb.towers set duty_day = wb.pacific_day(now()), duty_mult = 1 where wizard_id = $1`, [w.id]);
  return w;
}

test('the Tea lane: brewing against drinking, the kettle, and a tea party', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await wizardWithTower(request, 'Kettle Kip', 800, 470);
  await sql(`update wb.towers set minions = 10, tea = 0.5, settled_at = now() where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#res .stat.tea')).toContainText('Tea · Fine');
  await expect(page.locator('#ln-tea')).toContainText('Fine · 50%');
  await expect(page.locator('#tea-note')).toContainText('Brewing 8 cups an hour, drinking 16');
  await expect(page.locator('#tea-note')).toContainText('A Kitchen, a Garden or a Tea Room would brew more');
  await expect(page.locator('#pot')).toBeHidden();
  await expect(page.locator('#party')).toBeHidden();
  // put the kettle on: five points now, then it boils for a bit
  await page.locator('#kettle').click();
  await expect(page.locator('#ln-tea')).toContainText('55%');
  await expect(page.locator('#kettle')).toBeDisabled();
  await expect(page.locator('#kettle')).toContainText('boiling');
  // a full pot says why the kettle can't go on
  await sql(`update wb.towers set tea = 1, kettle_at = null, settled_at = now() where wizard_id = $1`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#kettle')).toBeDisabled();
  await expect(page.locator('#kettle')).toHaveText('The pot is full: no kettle needed');
  // a Tea Room throws a party once a day
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'tearoom')`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#party')).toBeVisible();
  await page.locator('#party').click();
  await expect(page.locator('#party')).toHaveText('Tea party thrown today');
  await expect(page.locator('#party')).toBeDisabled();
  // the Tea Room draws cleanly, and so does a Frazzled tower with cups left about
  await sql(`update wb.towers set tea = 0.05, minions = 60, settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`update wb.floors set mess = 'teacups', mess_until = now() + interval '1 day' where wizard_id = $1 and idx = 1`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#res .stat.tea')).toContainText('Frazzled');
  await page.evaluate(() => window.wbDebugFloor(1));
  await expect(page.locator('#tw-where')).toContainText('Tea Room');
  await frames(page, 30);
  expect(errors).toEqual([]);
});

test('a visitor sees the mood, sends a pot, and sees who is away for tea', async ({page, request}) => {
  const me = await wizardWithTower(request, 'Pourer Pell', 800, 470);
  const them = await wizardWithTower(request, 'Thirsty Thea', 930, 470);
  await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [me.id]);
  await sql(`update wb.towers set tea = 0.3, settled_at = now() where wizard_id = $1`, [them.id]);
  // one of theirs has gone to the Crossroads Teahouse for a cup
  const [gone] = await sql(`update wb.apprentices set away_since = now() where id = (select min(id) from wb.apprentices where wizard_id = $1) returning id, name`, [them.id]);
  await asWizard(page, me.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.evaluate(id => window.wbWatch(id), them.id);
  await expect(page.locator('#chipL')).toContainText('Thirsty Thea');
  await expect(page.locator('#lane-tea')).toBeVisible();
  await expect(page.locator('#ln-tea')).toContainText('Jittery');
  await expect(page.locator('#kettle')).toBeHidden();
  await expect(page.locator('#tea-away')).toContainText(`${gone.name} is away for tea at the Crossroads Teahouse`);
  await page.locator('#pot').click();
  await expect(page.locator('#ln-tea')).toContainText('45%');
  await expect(page.locator('#e-tower')).toHaveText('');
  // their apprentice's page says where they are
  await page.locator('#named-wrap summary').click();
  await expect(page.locator('#named')).toContainText('Away for tea at the Crossroads Teahouse');
  await page.locator(`#named button[data-app="${gone.id}"]`).click();
  await expect(page.locator('#ap-about')).toContainText('Away for tea at the Crossroads Teahouse');
});
