// Drop 1 in the browser: the tower opens, and you grow it by hand.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call, towersOpen, clickWorld } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

// tap a floor of the tower where it is drawn right now
async function tapFloor(page, idx){
  await page.waitForFunction(i => (window.wbTowerHits() || []).some(h => h.idx === i), idx);
  const box = await page.locator('#frame').boundingBox();
  const h = await page.evaluate(i => window.wbTowerHits().find(h => h.idx === i), idx);
  const k = box.width/1600;
  await page.mouse.click(box.x + (h.x + h.w/2)*k, box.y + (h.y + h.h/2)*k);
}
async function wizardWithTower(request, name, x = 800, y = 470, look){
  const w = await makeWizard(request, name, look);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  return w;
}

test('conjure minions, raise a Kitchen stone by stone, and look inside a floor', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Tess Tower');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#nav-home')).toContainText('Tower');
  await expect(page.locator('#res')).toContainText('Mana');
  await expect(page.locator('#ln-minions')).toContainText('0 of 35 nooks');
  // conjuring: a few clicks make a minion
  await sql(`update wb.towers set click_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  for (let i = 0; i < 8; i++) await page.locator('#conjure').click();
  await expect(page.locator('#ln-minions')).toContainText('2 of 35 nooks');
  // build a Kitchen and lay its stones by hand
  await page.locator('#build-pick button', {hasText: 'Kitchen'}).click();
  await expect(page.locator('#building')).toBeVisible();
  await expect(page.locator('#ln-floor')).toContainText('Raising a Kitchen');
  // most of the stones are already laid (the click limit is tested in the API suite)
  await sql(`update wb.towers set click_at = now() - interval '1 minute', building = jsonb_set(building, '{done}', to_jsonb((building->>'need')::float - 8)) where wizard_id = $1`, [w.id]);
  for (let i = 0; i < 10; i++) await page.locator('#stone').click({delay: 5});
  await expect(page.locator('#ln-floors')).toHaveText('2 built', {timeout: 10_000});
  await expect(page.locator('#build-pick')).toBeVisible();
  // tap the ground floor to look inside
  await tapFloor(page, 0);
  await expect(page.locator('#tw-where')).toContainText('Hearth · level 1 · floor 1 of 2');
  await page.locator('#tw-next').click();
  await expect(page.locator('#tw-where')).toContainText('Kitchen · level 1 · floor 2 of 2');
  await page.locator('#tw-up').click();
  await expect(page.locator('#tw-up')).toBeHidden();
  await expect(page.locator('#chipL')).toContainText('Tess Tower');
  // the named apprentices are listed
  await page.locator('#named-sum').click();
  await expect(page.locator('#named li').first()).toContainText(/Works (in|at) the/);
});

test('visit a neighbour from the map, then come home', async ({page, request}) => {
  const me = await wizardWithTower(request, 'Homebody Hal', 800, 470);
  await wizardWithTower(request, 'Neighbour Nan', 600, 600);
  // a long-named Big Bad due today puts an alarm on every tower
  await sql('delete from wb.bigbads where outcome is null');
  await sql(`insert into wb.bigbads (variant, arrives_at) select key, now() + interval '13 hours' from wb.bigbad_variants order by length(name) desc limit 1`);
  await asWizard(page, me.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await nav(page, 'map');
  await expect(page.locator('#map-note')).toContainText('Tap one to look inside');
  await clickWorld(page, 600, 575);
  await visible(page, 'tower');
  await expect(page.locator('#chipL')).toContainText('Neighbour Nan');
  // a visitor sees only the Defenses and Tea lanes, to send help, tidy up or send a pot
  await expect(page.locator('#lane-def')).toBeVisible();
  await expect(page.locator('#lanes .lane:not(#lane-def)').first()).toBeHidden();
  await expect(page.locator('#chipR')).toHaveText('Visiting');
  // the way home, the alarm and the floor name never cover each other
  await expect(page.locator('#tw-alert')).toBeVisible();
  const boxes = [];
  for (const id of ['#tw-mine', '#tw-alert', '#tw-up', '#tw-where']) if (await page.locator(id).isVisible()) boxes.push(await page.locator(id).boundingBox());
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++){
    const a = boxes[i], b = boxes[j];
    expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
  }
  await page.locator('#tw-mine').click();
  await expect(page.locator('#chipL')).toContainText('Homebody Hal');
  await expect(page.locator('#lanes')).toBeVisible();
});

test('the Wardrobe changes school freely in the first two days', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Wardrobe Wyn');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'settings');
  await expect(page.locator('#wd-rule')).toContainText('change anything as often as you like');
  await page.locator('#wd-school').selectOption('fire');
  await page.locator('#wd-hat').selectOption('crown');
  await page.locator('#f-wardrobe button.primary').click();
  await expect(page.locator('#e-wardrobe')).toHaveText('The tailor bows. Done.');
  const [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look).toMatchObject({school: 'fire', hat: 'crown'});
});

test('with a Foreman you queue floors, take one off, and he builds from the top', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Quentin Queue');
  await sql(`update wb.towers set foreman = true, mana = 10, lore = 100 where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#queue-note')).toContainText('list is empty, so he will pick');
  await page.locator('#build-pick button', {hasText: 'Library'}).click();
  await page.locator('#build-pick button', {hasText: 'Forge'}).click();
  await page.locator('#build-pick button', {hasText: 'Hall of Mirrors'}).click();
  await expect(page.locator('#queue li')).toHaveCount(3);
  await expect(page.locator('#build-pick')).toBeHidden();   // the list is full
  await page.locator('#queue li', {hasText: 'Forge'}).getByRole('button').click();
  await expect(page.locator('#queue li')).toHaveText([/Library/, /Hall of Mirrors/]);
  // a bigger clipboard
  await page.locator('#clipboard').click();
  await expect(page.locator('#queue-note')).toContainText('2 of 5');
  // with Mana, the Foreman starts the top of the list
  await sql(`update wb.towers set mana = 500 where wizard_id = $1`, [w.id]);
  await page.locator('#build-pick button', {hasText: 'Garden'}).click();
  await expect(page.locator('#ln-floor')).toContainText('Raising a Library');
  await expect(page.locator('#queue li')).toHaveText([/Hall of Mirrors/, /Garden/]);
});

test('locked floors show when they unlock, and open up as the tower grows', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Ursula Unlock');
  await sql(`update wb.towers set mana = 5000 where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const workshop = page.locator('#build-pick button[data-kind=workshop]');
  await expect(workshop).toBeDisabled();
  await expect(workshop).toContainText('Unlocks at 3 floors');
  for (const [i, k] of ['kitchen', 'library'].entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await page.reload();
  await expect(workshop).toBeEnabled();
  await expect(workshop).toContainText('floors go up faster');
  await workshop.click();
  await expect(page.locator('#ln-floor')).toContainText("Raising a Tinker's Workshop");
});

test('research: pick a study, turn its pages, and the upgrade goes up a level', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Rhoda Reads');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#rs-note')).toContainText('Build a Library or a Scriptorium');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.towers set lore = 200 where wizard_id = $1`, [w.id]);
  await page.reload();
  const quills = page.locator('#rs-pick button[data-up=quills]');
  await expect(quills).toContainText('15 Lore');
  await quills.click();
  await expect(page.locator('#rs-note')).toContainText('Studying Sharper Quills (level 1).');
  await expect(page.locator('#rs-count')).toHaveText('0 / 20');
  // most of the pages are read already (the click limit is tested in the API suite)
  await sql(`update wb.towers set click_at = now() - interval '1 minute', research = jsonb_set(research, '{done}', '15') where wizard_id = $1`, [w.id]);
  for (let i = 0; i < 6; i++) await page.locator('#page').click({delay: 5});
  await expect(page.locator('#rs-pick button[data-up=quills]')).toContainText('●○○○○', {timeout: 10_000});
  await expect(page.locator('#rs-pick button[data-up=quills]')).toContainText('26 Lore');
  await expect(page.locator('#ln-rs')).toContainText('1 of 35 studied');
  // the Archivist takes over
  await page.locator('#archivist').click();
  await expect(page.locator('#archivist')).toBeHidden();
  await expect(page.locator('#rs-note')).toContainText(/Archivist|Studying/);
});

test('a kind you already have costs more', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Twice Tilly');
  await sql(`insert into wb.floors (wizard_id, idx, kind, built_at) values ($1, 1, 'kitchen', now() - interval '20 days')`, [w.id]);
  await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const kitchen = page.locator('#build-pick button', {hasText: 'Kitchen'}), library = page.locator('#build-pick button', {hasText: 'Library'});
  await expect(library).toContainText('60 Mana');
  await expect(kitchen).toContainText('96 Mana');      // 60 x 1.6 for a second Kitchen
  await expect(library).toBeEnabled();
  await sql(`update wb.towers set mana = 80 where wizard_id = $1`, [w.id]);
  await page.reload(); await visible(page, 'tower');
  await expect(page.locator('#build-pick button', {hasText: 'Kitchen'})).toBeDisabled();
  await expect(page.locator('#build-pick button', {hasText: 'Library'})).toBeEnabled();
});
