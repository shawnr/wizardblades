// Drop 1 in the browser: the tower opens, and you grow it by hand.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call, clickWorld, pick } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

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
  await pick(page.locator('#build-pick button', {hasText: 'Kitchen'}));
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

test('with a Foreman you queue a floor, take it off, get a second place, and the builders wait when the list is empty', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Quentin Queue');
  const [{e}] = await sql(`select value as e from wb.config where key = 'econ'`);
  await sql(`update wb.towers set foreman = true, mana = 10, lore = 500 where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#queue-note')).toContainText('list is empty, so the builders are waiting');
  await pick(page.locator('#build-pick button', {hasText: 'Library'}));
  await expect(page.locator('#queue li')).toHaveCount(1);
  await expect(page.locator('#build-pick')).toBeHidden();   // one place, and it is taken
  await expect(page.locator('#queue-note')).toContainText('1 of 1');
  await page.locator('#queue li', {hasText: 'Library'}).getByRole('button').click();
  await expect(page.locator('#queue li')).toHaveCount(0);
  // a bigger clipboard: the price comes from the server, and the next one costs more
  await expect(page.locator('#clipboard')).toHaveText(`A bigger clipboard (${e.clipboard_lore[0]} Lore): one more place on the Foreman's list`);
  await page.locator('#clipboard').click();
  await expect(page.locator('#clipboard')).toHaveText(`A bigger clipboard (${e.clipboard_lore[1]} Lore): one more place on the Foreman's list`);
  await pick(page.locator('#build-pick button', {hasText: 'Library'}));
  // wait for the first order to land: the cards are redrawn when it does (the tower counts as taller),
  // and one order goes at a time, so a second pick made meanwhile can be lost
  await expect(page.locator('#queue li')).toHaveCount(1);
  await pick(page.locator('#build-pick button', {hasText: 'Hall of Mirrors'}));
  await expect(page.locator('#queue-note')).toContainText('2 of 2');
  // with Mana, the Foreman starts the top of the list the next time anything happens; the × still takes off
  // the floor it was next to, though the list moved up under it
  await sql(`update wb.towers set mana = 500 where wizard_id = $1`, [w.id]);
  await page.locator('#queue li', {hasText: 'Hall of Mirrors'}).getByRole('button').click();
  await expect(page.locator('#ln-floor')).toContainText('Raising a Library');
  await expect(page.locator('#queue li')).toHaveCount(0);
  await expect(page.locator('#queue-note')).toContainText("The Foreman's list is empty. Tap a floor");
  await pick(page.locator('#build-pick button', {hasText: 'Garden'}));
  await expect(page.locator('#queue li')).toHaveText([/Garden/]);
});

test('the floors menu counts what you have built and marks the kinds you never have', async ({page, request}, info) => {
  const w = await wizardWithTower(request, 'Tally Tamsin');
  for (const [i, k] of ['kitchen', 'kitchen', 'library'].entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set foreman = true, clipboard = 1, mana = 0 where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const have = k => page.locator(`#build-pick button[data-kind=${k}] .have`);
  await expect(have('kitchen')).toHaveText('2 built');
  await expect(have('library')).toHaveText('1 built');
  await expect(have('forge')).toHaveText('Not built yet');
  await expect(page.locator('#build-pick button.locked .have')).toHaveCount(0);   // those say when they unlock instead
  await expect(page.locator('#build-pick .have.none')).toHaveCount(await page.locator('#build-pick button:not(.locked)').count() - 2);
  // the marks stay one line tall, though cards in a row share the height of the wordiest one
  const tall = await page.locator('#build-pick .have').evaluateAll(els => els.map(e => e.getBoundingClientRect().height).filter(h => h > 0));
  expect(Math.max(...tall)).toBeLessThan(24);
  // under the picture, lined up with the name
  const sit = await page.locator('#build-pick button[data-kind=kitchen]').evaluate(b => { const r = q => b.querySelector(q).getBoundingClientRect(), text = e => { const g = document.createRange(); g.selectNodeContents(b.querySelector(e)); return g.getBoundingClientRect(); };
    return {below: r('.have').top - r('.pic').bottom, left: Math.abs(text('.have').left - text('b').left)}; });
  expect(sit.below).toBeGreaterThan(0); expect(sit.left).toBeLessThan(2);
  await have('kitchen').scrollIntoViewIfNeeded();
  await page.screenshot({path: info.outputPath('floors-menu.png')});
  // a floor on the Foreman's list counts as on the way, and stops counting when it comes off
  await pick(page.locator('#build-pick button[data-kind=forge]'));
  await expect(have('forge')).toHaveText('1 on the way');
  await expect(have('forge')).not.toHaveClass(/none/);
  await pick(page.locator('#build-pick button[data-kind=kitchen]'));
  await expect(page.locator('#queue li')).toHaveCount(2);
  await page.locator('#queue li', {hasText: 'Forge'}).getByRole('button').click();
  await expect(have('kitchen')).toHaveText('2 built, 1 on the way');
  await expect(have('forge')).toHaveText('Not built yet');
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
  await pick(workshop);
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
  await pick(quills);
  await expect(page.locator('#rs-note')).toContainText('Studying Sharper Quills (level 1).');
  await expect(page.locator('#rs-count')).toHaveText('0 / 20');
  // most of the pages are read already (the click limit is tested in the API suite)
  await sql(`update wb.towers set click_at = now() - interval '1 minute', research = jsonb_set(research, '{done}', '19') where wizard_id = $1`, [w.id]);
  for (let i = 0; i < 6; i++) await page.locator('#page').click({delay: 5});
  await expect(page.locator('#rs-pick button[data-up=quills]')).toContainText('●○○○○', {timeout: 10_000});
  await expect(page.locator('#rs-pick button[data-up=quills]')).toContainText('120 Lore');
  await expect(page.locator('#ln-rs')).toContainText('1 of 33 studied');
  // the Archivist keeps a reading list; nothing starts until you list a study
  await page.locator('#archivist').click();
  await expect(page.locator('#archivist')).toBeHidden();
  await expect(page.locator('#rs-queue-note')).toContainText('reading list is empty, so the scribes are waiting');
  const cauldrons = page.locator('#rs-pick button[data-up=cauldrons]');
  await cauldrons.click();
  await expect(cauldrons.locator('.confirm')).toHaveText('List?');
  await cauldrons.click();
  await expect(page.locator('#rs-note')).toContainText('Studying Bigger Cauldrons');
  await expect(page.locator('#rs-queue li')).toHaveCount(0);
  // while it is read, the next one waits on the list
  await pick(page.locator('#rs-pick button[data-up=quills]'));
  await expect(page.locator('#rs-queue li')).toHaveText([/Sharper Quills/]);
  await expect(page.locator('#rs-pick')).toBeHidden();
  await expect(page.locator('#longer-list')).toContainText("one more place on the Archivist's list");
  await page.locator('#rs-queue li').getByRole('button').click();
  await expect(page.locator('#rs-queue li')).toHaveCount(0);
  // a late study is long and dear, a tap reads a quarter of a page, and the counter keeps up with it
  await sql(`update wb.towers set levels = '{"quills": 4, "cauldrons": 4}', research = '{"key": "cauldrons", "need": 3001, "done": 1000, "by": "you"}', click_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  await page.reload();
  await expect(page.locator('#rs-pick button[data-up=quills]')).toContainText('61,440 Lore');
  await expect(page.locator('#rs-count')).toHaveText(/^1,00\d \/ 3,001$/);
  for (let i = 0; i < 8; i++) await page.locator('#page').click({delay: 5});
  await expect(page.locator('#rs-count')).toHaveText(/^1,00[2-5] \/ 3,001$/);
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

test('the research lane says what the scribes are turning: pages a minute', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Paige Turner');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.towers set lore = 200, minions = 20, settled_at = now() where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await pick(page.locator('#rs-pick button[data-up=quills]'));
  await expect(page.locator('#rs-note')).toHaveText(/^Studying Sharper Quills \(level 1\)\. Scribes are turning less than 0\.1 pages a minute\.$/);   // a slow start never reads as 0
  await sql(`update wb.towers set minions = 400, settled_at = now() where wizard_id = $1`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#rs-note')).toHaveText(/Scribes are turning (?!0 )[\d.]+ pages a minute\.$/);
});

test('a new tower that is waiting for Mana says how long, and offers a diary and the Map; the shop opens with the first Odd Thing', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Waiting Wyn');
  await sql(`update wb.towers set mana = 5, minions = 20 where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#mw-note')).toContainText(/about \d+ minutes?, whether you stay or go/);
  await expect(page.locator('#lane-odd')).toBeHidden();
  await page.locator('#mw-app').click();
  await expect(page.locator('#app-card')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await visible(page, 'tower');
  await page.locator('#mw-map').click();
  await expect(page.locator('#nav [data-go=map]')).toHaveAttribute('aria-pressed', 'true');
  // enough Mana: nothing to wait for. An Odd Thing: something to spend.
  await sql(`update wb.towers set mana = 500, odd = 1 where wizard_id = $1`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#build-pick button').first()).toBeVisible();
  await expect(page.locator('#meanwhile')).toBeHidden();
  await expect(page.locator('#lane-odd')).toBeVisible();
});

test('hire a crew: the price and the stones on the button, and it is dearer the second time', async ({page, request}) => {
  await resetLimits(); await sql('delete from wb.towers');
  const w = await makeWizard(request, 'Hasty Hob');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library'), ($1, 3, 'forge')`, [w.id]);
  await sql(`update wb.towers set mana = 1000000, minions = 60, settled_at = now(), building = '{"kind": "library", "need": 5000, "done": 0, "by": "you"}' where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell); await page.goto('/play/?db=local'); await visible(page, 'tower');
  const b = page.locator('#crew');
  await expect(b).toContainText(/Hire a crew for [\d.k]+ Mana/); await expect(b).toContainText('lays 500 stones at once');
  const first = Number(await b.getAttribute('data-mana'));
  await b.click();
  await expect(b).toContainText('1 hired today');
  expect(Number(await b.getAttribute('data-mana'))).toBeGreaterThan(first*1.3);
  expect(Number((await page.locator('#build-count').textContent()).split('/')[0])).toBeGreaterThanOrEqual(500);
  if (process.env.SHOTS) await page.locator('#building').screenshot({path: `${process.env.SHOTS}/crew-${test.info().project.name}.png`});
});
