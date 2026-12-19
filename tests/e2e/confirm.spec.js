// Spending choices ask first: the first tap picks (and says what a second tap does), a second tap
// does it, and a line right above the list says what happened. Tapping elsewhere lets the pick go.
// Buttons with a cooldown say how long is left.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); await towersOpen(true); });

async function tower(page, request, name, set = ''){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`update wb.towers set duty_day = wb.pacific_day(now()), duty_mult = 1${set} where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  return w;
}

test('a floor is picked with one tap and built with the second, and the panel says so', async ({page, request}) => {
  const w = await tower(page, request, 'Careful Cal', ', mana = 500');
  const kitchen = page.locator('#build-pick button[data-kind=kitchen]'), library = page.locator('#build-pick button[data-kind=library]');
  await kitchen.click();
  await expect(kitchen).toHaveClass(/armed/);
  await expect(kitchen.locator('.confirm')).toHaveText(/^Tap again to build it \(\d+ Mana\)$/);
  await expect(page.locator('#building')).toBeHidden();                       // nothing happened yet
  // tapping another floor moves the pick there instead
  await library.click();
  await expect(kitchen).not.toHaveClass(/armed/);
  await expect(library).toHaveClass(/armed/);
  // tapping somewhere else lets it go
  await page.locator('#ln-floor').click();
  await expect(library).not.toHaveClass(/armed/);
  await expect(library.locator('.confirm')).toHaveCount(0);
  // pick and commit
  await kitchen.click(); await kitchen.click();
  await expect(page.locator('#building')).toBeVisible();
  await expect(page.locator('#ln-floor')).toContainText('Raising a Kitchen');
  const said = page.locator('#lane-floors .said');
  await expect(said).toHaveText('Building a Kitchen. Lay stones to raise it, or wait for builders.');
  await expect(said).toBeVisible();
  expect((await sql(`select building->>'kind' k from wb.towers where wizard_id = $1`, [w.id]))[0].k).toBe('kitchen');
});

test("with a Foreman, the second tap adds to his list and says where it landed; one pick never queues twice", async ({page, request}) => {
  const w = await tower(page, request, 'Queueing Quinn', ', mana = 0, lore = 500');
  await page.locator('#hire').click();
  await expect(page.locator('#queue-wrap')).toBeVisible();
  const forge = page.locator('#build-pick button[data-kind=forge]');
  await forge.click();
  await expect(forge.locator('.confirm')).toHaveText("Tap again to add it to the Foreman's list");
  await forge.click();
  await expect(page.locator('#lane-floors .said')).toHaveText(/^Forge added to the Foreman's list \(number 1 of \d+\)\.$/);
  await expect(page.locator('#queue li')).toHaveCount(1);
  // a single tap after that only picks again; it doesn't queue a second Forge
  await forge.click();
  await page.waitForTimeout(400);
  await expect(page.locator('#queue li')).toHaveCount(1);
  expect((await sql(`select queue from wb.towers where wizard_id = $1`, [w.id]))[0].queue).toEqual(['forge']);
});

test('a study is picked, then started, and the panel says so', async ({page, request}) => {
  const w = await tower(page, request, 'Studious Sol', ', lore = 200');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await page.reload(); await visible(page, 'tower');
  const quills = page.locator('#rs-pick button[data-up=quills]');
  await quills.click();
  await expect(quills.locator('.confirm')).toHaveText(/^Tap again to study it \(\d+ Lore\)$/);
  await expect(page.locator('#studying')).toBeHidden();
  await quills.click();
  await expect(page.locator('#studying')).toBeVisible();
  await expect(page.locator('#lane-rs .said')).toHaveText('Studying Sharper Quills. Turn pages to finish it.');
});

test('the kettle and the tea party show how long until they are ready again', async ({page, request}) => {
  const w = await tower(page, request, 'Waiting Wren', ', tea = 0.5, minions = 10');
  await page.locator('#kettle').click();
  await expect(page.locator('#kettle')).toBeDisabled();
  await expect(page.locator('#kettle')).toHaveText(/^The kettle is boiling… ready in \d+:\d\d$/);
  await expect(page.locator('#kettle')).toHaveClass(/cooling/);
  // the timer counts down
  const a = await page.locator('#kettle').textContent();
  await page.waitForTimeout(2200);
  expect(await page.locator('#kettle').textContent()).not.toBe(a);
  // a party already thrown today says when the next one is
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'tearoom')`, [w.id]);
  await sql(`update wb.towers set party_day = wb.pacific_day(now()) where wizard_id = $1`, [w.id]);
  await page.reload(); await visible(page, 'tower');
  await expect(page.locator('#party')).toBeDisabled();
  await expect(page.locator('#party')).toHaveText(/^Tea party thrown today · next in (\d+h \d+m|\d+:\d\d)$/);
});
