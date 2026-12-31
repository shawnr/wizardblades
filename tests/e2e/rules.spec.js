// One source of truth: the tower screen prints the game's numbers from the server's econ,
// so changing econ changes the screen (Shawn, Dec 19 review).
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.describe.configure({mode: 'serial'});
const ECON = `update wb.config set value = value || $1::jsonb where key = 'econ'`;
let saved;
test.beforeAll(async () => { [{value: saved}] = await sql(`select value from wb.config where key = 'econ'`); });
test.afterAll(async () => {
  await sql(`update wb.config set value = $1::jsonb where key = 'econ'`, [JSON.stringify(saved)]);
  await sql('delete from wb.invasions');
});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); });

async function enter(page, request, name, x = 800, y = 470){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  await asWizard(page, w.spell);
  return w;
}

test('help buttons and the tidy cost follow econ', async ({page, request}) => {
  await sql(ECON, [JSON.stringify({help: {...saved.help, mana_min: 25, minutes: 0, gear_min: 3}, tidy_mana: 35})]);
  const w = await enter(page, request, 'Rulebook Rue');
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) select 'geese', now() - interval '1 minute', now() + interval '20 minutes', array[$1::uuid], t.x, t.y from wb.towers t where t.wizard_id = $1`, [w.id]);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [w.id]);
  await sql(`update wb.floors set mess = 'goose', mess_until = now() + interval '1 hour' where wizard_id = $1 and idx = 1`, [w.id]);
  await sql(`update wb.towers set mana = 30, blades = 30 where wizard_id = $1`, [w.id]);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const card = page.locator('#attacks .attack');
  await expect(card.getByRole('button')).toHaveText(['Send 25 Mana', 'Send 3 gear']);
  await expect(page.locator('#tidy')).toContainText('35 Mana a level');
  await page.locator('#tidy button', {hasText: 'Kitchen'}).click();
  const tidy = page.locator('#tw-tidy');
  await expect(tidy).toHaveText('Tidy this room · 35 Mana (you have 30)');
  await expect(tidy).toBeDisabled();          // 30 Mana is not enough for 35
});

test('the Mood words follow the econ thresholds', async ({page, request}) => {
  const w = await enter(page, request, 'Moody Mae');
  await sql(`update wb.towers set tea = 1, settled_at = now() where wizard_id = $1`, [w.id]);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#res .stat.tea .feel')).toHaveText('Calm');
  await sql(ECON, [JSON.stringify({teacups: {...saved.teacups, calm: 1.01}})]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#res .stat.tea .feel')).toHaveText('Fine');
});
