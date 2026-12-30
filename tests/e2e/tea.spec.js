// Tea and Mood in the browser: the Mood lane (mostly Tea, partly Comfort and mess, less Dread of trouble coming), the kettle, a Tea Room party, sending a neighbour a pot,
// apprentices away for tea, and a Frazzled tower's accidents drawn on the floor.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql('delete from wb.towers'); });
test.afterAll(async () => { await sql('delete from wb.invasions'); });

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
  // Mood: 60% of the Tea (50%), plus a tidy tower with no trouble coming (40%)
  await expect(page.locator('#res .stat.tea span')).toHaveText('Mood');
  await expect(page.locator('#res .stat.tea .feel')).toHaveText('Fine');
  await expect(page.locator('#res .stat.tea b')).toHaveText('70%');
  await expect(page.locator('#lane-tea h3')).toContainText('Mood');
  await expect(page.locator('#ln-tea')).toContainText('Fine · 70%');
  await expect(page.locator('#tea-hint')).toHaveText('Brew plenty of Tea to keep your apprentices in a good mood.');
  await expect(page.locator('#tea-note')).toContainText('Tea is at 50%: brewing 8 cups an hour, drinking 17');
  await expect(page.locator('#tea-note')).not.toContainText('nerves');
  await expect(page.locator('#tea-note')).toContainText('A bigger tower is a thirstier one: a Kitchen, a Garden or a Tea Room would brew more.');
  await expect(page.locator('#pot')).toBeHidden();
  await expect(page.locator('#party')).toBeHidden();
  // put the kettle on: five points of Tea now, which is three of Mood (70% to 73%), then it boils for a bit
  await expect(page.locator('#kettle')).toHaveText('Put the kettle on (+5% Tea, +3% Mood)');
  await page.locator('#kettle').click();
  await expect(page.locator('#ln-tea')).toContainText('73%');
  await expect(page.locator('#tea-note')).toContainText('Tea is at 55%');
  await expect(page.locator('#kettle')).toBeDisabled();
  await expect(page.locator('#kettle')).toContainText('boiling');
  // a nearly full pot only has room for what is left
  await sql(`update wb.towers set tea = 0.98, kettle_at = null, settled_at = now() where wizard_id = $1`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#kettle')).toHaveText('Put the kettle on (+2% Tea, +1% Mood)');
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
  await expect(page.locator('#party')).toHaveText('Throw a tea party (+10% Tea, +6% Mood for every tower in reach)');
  await page.locator('#party').click();
  await expect(page.locator('#party')).toContainText(/^Tea party thrown today · next in \d+h \d+m$|^Tea party thrown today · next in \d+:\d\d$/);
  await expect(page.locator('#party')).toBeDisabled();
  // the Tea Room draws cleanly, and so does a Frazzled tower: no Tea, cups left about, and a band nearly here
  await sql(`update wb.towers set tea = 0.05, minions = 60, settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`update wb.floors set mess = 'teacups', mess_until = now() + interval '1 day' where wizard_id = $1 and idx = 1`, [w.id]);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '115 minutes', now() + interval '5 minutes', array[$1::uuid], 800, 470)`, [w.id]);   // not yet in the last two minutes, when the fight at the gate takes over the screen
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#res .stat.tea')).toContainText('Frazzled');
  await expect(page.locator('#tea-note')).toContainText('The mess is getting on everyone\'s nerves.');
  await expect(page.locator('#tea-note')).toContainText(/A band is [45] minutes away\. The apprentices keep peeking out of the windows\. A pledge to the fight and a cup of Tea would steady everyone\./);
  await page.evaluate(() => window.wbDebugFloor(1));
  await expect(page.locator('#tw-where')).toContainText('Tea Room');
  await frames(page, 30);
  expect(errors).toEqual([]);
});

test('a visitor sees the mood, sends a pot, and sees who is away for tea', async ({page, request}) => {
  const me = await wizardWithTower(request, 'Pourer Pell', 800, 470);
  const them = await wizardWithTower(request, 'Thirsty Thea', 930, 470);
  await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [me.id]);
  // low Tea and a band nearly at the door: Jittery
  await sql(`update wb.towers set tea = 0.3, settled_at = now() where wizard_id = $1`, [them.id]);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '118 minutes', now() + interval '2 minutes', array[$1::uuid], 930, 470)`, [them.id]);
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
  await expect(page.locator('#pot')).toHaveText(/^Send a pot of Tea \(\+15% Tea, \+9% Mood, costs \d+ Mana\)$/);
  await page.locator('#pot').click();
  await expect(page.locator('#ln-tea')).toContainText('47%');   // Tea 30% + 15% from the pot
  await expect(page.locator('#tea-hint')).toHaveText('Tea keeps apprentices in a good mood.');
  await expect(page.locator('#e-tower')).toHaveText('');
  // their apprentice's page says where they are
  await page.locator('#named-wrap summary').click();
  await expect(page.locator('#named')).toContainText('Away for tea at the Crossroads Teahouse');
  await page.locator(`#named button[data-app="${gone.id}"]`).click();
  await expect(page.locator('#ap-about')).toContainText('Away for tea at the Crossroads Teahouse');
});

test('a tall tower wants cosy floors, and Dread builds as the Big Bad draws near', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await wizardWithTower(request, 'Fretful Fen', 800, 470);
  // the world's one band is far off and hours away, so no other comes for this tower
  const far = await wizardWithTower(request, 'Faraway Fay', 930, 470);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() + interval '2 hours', now() + interval '3 hours', array[$1::uuid], 930, 470)`, [far.id]);
  for (let i = 1; i < 10; i++) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, 'library')`, [w.id, i]);
  await sql(`update wb.towers set tea = 1, settled_at = now() where wizard_id = $1`, [w.id]);
  await sql('delete from wb.bigbads');
  await sql(`insert into wb.bigbads (variant, forecast_at, arrives_at) values ((select key from wb.bigbad_variants limit 1), now() - interval '1 day', now() + interval '5 hours 10 minutes')`);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  // ten floors want 2 points of Comfort and the Hearth gives 1: 60 + 10 + 20, less 17.5 of Dread
  await expect(page.locator('#tea-note')).toContainText('The tower feels a bit cramped and cheerless for its size.');
  await expect(page.locator('#tea-note')).toContainText('The Big Bad is 5 hours off, and everyone is dreading it. A pledge to the fight and a cup of Tea would steady everyone.');
  await expect(page.locator('#ln-tea')).toContainText(/Fine · 7[23]%/);
  await expect(page.locator('#kettle')).toHaveText('The pot is full: no kettle needed');
  // a Bathhouse makes it cosy again, and the kettle does twice as much before the storm
  await sql(`update wb.floors set kind = 'bathhouse' where wizard_id = $1 and idx = 9`, [w.id]);
  await sql(`update wb.towers set tea = 0.5, settled_at = now() where wizard_id = $1`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#tea-note')).not.toContainText('cramped');
  await expect(page.locator('#kettle')).toHaveText('Put the kettle on (+10% Tea, +6% Mood)');
  await sql('delete from wb.bigbads');
  expect(errors).toEqual([]);
});

test('a mess shows up beside the Mood, and the way to tidy it, even when the Tea is full', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await wizardWithTower(request, 'Mop Moss', 800, 470);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  // a fresh Disaster in the Kitchen (3 of the 6 mess points that spoil the tidy part of Mood), the Library just Untidy
  await sql(`update wb.floors set mess = 'goose', mess_until = now() + make_interval(secs => 2.5 * wb.mess_fade(wb.tower_stats($1))) where wizard_id = $1 and idx = 1`, [w.id]);
  await sql(`update wb.floors set mess = 'scrolls', mess_until = now() + make_interval(secs => 0.5 * wb.mess_fade(wb.tower_stats($1))) where wizard_id = $1 and idx = 2`, [w.id]);
  await sql(`update wb.towers set tea = 1, mana = 100, settled_at = now() where wizard_id = $1`, [w.id]);
  const econ = (await sql(`select value from wb.config where key = 'econ'`))[0].value;
  const lost = Math.round(econ.mood.mess * (4 / econ.mood.mess_full) * 100);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  // the Mood lane lists them, says what they cost, and the lane's heading counts them even when folded
  await expect(page.locator('#ln-tea')).toContainText('· 2 messy rooms');
  await expect(page.locator('#lane-tea #tidy h4')).toContainText(`2 messy rooms costing ${lost}% Mood`);
  await expect(page.locator('#tidy')).toContainText('Tea can\'t fix a mess.');
  await expect(page.locator('#tidy button')).toHaveText(['Kitchen: Disaster ›', 'Library: Untidy ›']);
  // the scene's button takes you to the worst mess
  const handle = page.locator('#tw-handle');
  if (await handle.getAttribute('aria-expanded') === 'true') await handle.click();
  const pill = page.locator('#tw-tidy');
  await expect(pill).toHaveText('2 messy rooms ›');
  await pill.click();
  await expect(page.locator('#tw-where')).toContainText('Kitchen');
  // in the room it floats in the middle, with the whole room's cost
  await expect(pill).toHaveClass(/room/);
  await expect(pill).toHaveText(`Tidy this room · ${3 * econ.tidy_mana} Mana`);
  const a = await pill.boundingBox(), fr = await page.locator('#frame').boundingBox();
  expect(Math.abs(a.x + a.width/2 - (fr.x + fr.width/2))).toBeLessThan(fr.width*.2);
  for (const id of ['#tw-where', '#tw-up', '#tw-prev', '#tw-next']){
    const b = await page.locator(id).boundingBox();
    expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
  }
  await pill.click();
  await expect(pill).toHaveText('The minions are on it…');
  await expect(pill).toHaveText('1 messy room ›');
  await expect(page.locator('#tidy button')).toHaveText(['Library: Untidy ›']);
  // from the list: straight to the Library, and one level for 20
  if (await handle.getAttribute('aria-expanded') === 'false') await handle.click();
  await page.locator('#tidy button').click();
  await expect(page.locator('#tw-where')).toContainText('Library');
  await expect(pill).toHaveText(`Tidy this room · ${econ.tidy_mana} Mana`);
  await pill.click();
  await expect(pill).toBeHidden();
  await expect(page.locator('#tidy')).toBeHidden();
  await expect(page.locator('#ln-tea')).not.toContainText('messy');
  expect(Math.round((await sql(`select mana from wb.towers where wizard_id = $1`, [w.id]))[0].mana)).toBeLessThanOrEqual(100 - 4 * econ.tidy_mana + 3);
  expect(errors).toEqual([]);
});
