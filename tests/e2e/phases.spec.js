// The Big Bad in stages, as a player sees it: heralds with a countdown behind them, the entrance at
// five minutes, three bars, bonus crowds, and a results card and replay that tell it the same way.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.describe.configure({mode: 'serial'});
const clean = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`); };
test.afterAll(clean);
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await clean(); });
const shot = (page, info, name) => process.env.SHOTS ? page.screenshot({path: `${process.env.SHOTS}/${name}-${info.project.name}.png`}) : null;
const at = (secs, more = 'luck = 1') => sql(`update wb.bigbads set arrives_at = now() - make_interval(secs => $1), ${more} where outcome is null`, [secs]);
const battle = page => page.evaluate(() => window.wbBattle);

async function enter(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library'), ($1, 3, 'forge')`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});
  await asWizard(page, w.spell);
  return w;
}

test('heralds first, with the Big Bad on the horizon and a countdown; then it makes its entrance', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await enter(page, request, 'Early Edda');
  await at(290, `luck = 3, variant = 'hoard_dragon', moods = '{charge,sneak,charge,charge,charge}'`);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  // the second crowd: its own name, its own line, and how long until the real thing
  await expect(page.locator('#sg-wave')).toHaveText('Heralds 2 of 2');
  await expect(page.locator('#sg-name')).toHaveText('The Imps With an Extended Warranty');
  await expect(page.locator('#sg-call')).toBeVisible();
  await expect(page.locator('#sc-line')).toContainText('fire insurance');
  await expect(page.locator('#sg-lands')).toContainText(/The Big Bad lands in 0:0\d: the .* Dragon of the Hoard\./);
  await expect(page.locator('#sg-hp')).toContainText('The heralds');
  await expect(page.locator('#sg-pips i')).toHaveCount(5);
  await expect(page.locator('#sg-pips i').nth(1)).toHaveClass(/now gap/);
  expect((await battle(page)).heralds).toBe('imps');
  expect((await battle(page)).foes).toBe(8);
  // five minutes in: the whole scene is its own for a moment
  await expect(page.locator('#sg-call')).toHaveClass(/lands/, {timeout: 15_000});
  await expect(page.locator('#sc-title')).toHaveText(/^The .* Dragon of the Hoard$/);
  await expect(page.locator('#sc-line')).toContainText('Look up for the');
  if (process.env.SHOTS) await page.waitForTimeout(3300); await shot(page, info, 'lands');
  await expect(page.locator('#sg-wave')).toHaveText('Bar 1 of 3');
  await expect(page.locator('#sg-hp')).toContainText('The Big Bad');
  await expect(page.locator('#sg-lands')).toBeHidden();
  expect((await battle(page)).heralds).toBeNull();
  await expect(page.locator('#sg-call')).toBeHidden({timeout: 10_000});   // and then you can get on with it
  expect(errors).toEqual([]);
});

test('a bar beaten early: a bonus crowd rushes in, and says how many are left', async ({page, request}, info) => {
  const w = await enter(page, request, 'Brisk Bea');
  await at(1, `luck = 1, variant = 'custard'`);
  await call(request, 'wb_tower', {spell: w.spell});
  await at(75);
  await sql('update wb.bigbads set base_power = bars[1]*(1 + 1.35*.3)/75*900 where outcome is null');
  await page.goto('/play/?db=local');
  await expect(page.locator('#sg-lands')).toContainText('Seen off early! Bonus crowd 1 of 3. The Big Bad lands in 3:');
  await expect(page.locator('#sg-hp')).toContainText('Bonus crowd');
  if (process.env.SHOTS) await page.waitForTimeout(5200); await shot(page, info, 'heralds');
  // the same once it has landed
  await sql('update wb.bigbads set base_power = 0 where outcome is null');
  await at(301); await call(request, 'wb_tower', {spell: w.spell});
  await at(400);
  await sql('update wb.bigbads set base_power = bars[3]*(1 + 1.35*.3)/100*900 where outcome is null');
  await page.goto('/play/?db=local');
  await expect(page.locator('#sg-wave')).toHaveText('Bar 1 of 3');
  await expect(page.locator('#sg-lands')).toHaveText('That bar is down! Bonus crowd 1 of 3.');
  await page.locator('#sg-more').click();
  await expect(page.locator('#sg-waves li').first()).toContainText(/^Heralds 1: /);
  if (process.env.SHOTS) await page.waitForTimeout(3500); await shot(page, info, 'bonus');
  // the bars and the buttons still leave the battle in view
  await page.locator('#sg-more').click();
  const vh = page.viewportSize().height, top = await page.locator('#siege-hud .sg-top').boundingBox(), bottom = await page.locator('#siege-hud .sg-bottom').boundingBox();
  expect(top.height + bottom.height).toBeLessThan(vh*.3);
});

test('the last bar empties: it goes down on the spot, and the replay tells it in order', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await enter(page, request, 'Final Finn');
  await at(1, `luck = 1, variant = 'walking_hill'`);
  await call(request, 'wb_tower', {spell: w.spell});
  await sql('update wb.bigbads set base_power = 1000000 where outcome is null');
  await at(720); await sql('select wb.invasion_tick(true)');
  await sql('update wb.bigbads set base_power = 0 where outcome is null');
  await page.goto('/play/?db=local');
  await expect(page.locator('#sg-wave')).toHaveText('Bar 3 of 3');
  await sql('update wb.bigbads set base_power = 1000000 where outcome is null');
  await expect(page.locator('#rp-hp')).toBeVisible({timeout: 15_000});   // three minutes early
  // the replay: heralds with the hill on the horizon, then the hill
  await expect.poll(async () => (await battle(page)).heralds).toBe('dwarves');
  await expect(page.locator('#rp-hp')).toContainText('100%');
  await page.evaluate(async () => { (await import('/js/towerart.js')).replay.start -= 3; });   // move the show on three seconds
  await expect.poll(async () => (await battle(page)).heralds, {timeout: 12_000}).toBeNull();
  await page.evaluate(() => window.wbReplayEnd());
  await expect(page.locator('#rc-title')).toHaveText('The Big Bad: a Rout');
  await expect(page.locator('#rc-rounds')).toContainText('You saw off all of its heralds before it landed.');
  await expect(page.locator('#rc-rounds')).toContainText('the towers emptied 3 of its 3 bars');
  await expect(page.locator('#rc-rounds')).toContainText(/3 bonus crowds rushed in while you were there/);
  await expect(page.locator('#rc-world')).toContainText('Not one of its bars was left standing.');
  await shot(page, info, 'card');
  expect(errors).toEqual([]);
});

test('a bar short of wizards says how many it is waiting for, until they turn up', async ({page, request}) => {
  await enter(page, request, 'Lonely Lou');
  const friends = [];
  for (let i = 0; i < 4; i++){
    const w = await makeWizard(request, `Late Friend ${'ABCD'[i]}`); friends.push(w);
    await call(request, 'wb_place', {spell: w.spell, x: [540, 670, 930, 1060][i], y: 470}); await call(request, 'wb_tower', {spell: w.spell});
  }
  await at(520);
  await page.goto('/play/?db=local');
  await expect(page.locator('#sg-wave')).toHaveText('Bar 2 of 3');
  await expect(page.locator('#sg-lands')).toHaveText('This bar needs 2 wizards and has 1. It hangs on until 1 more turns up.');
  await expect(page.locator('#sg-next')).toContainText('It needs 3 wizards, and 1 is in.');
  await call(request, 'wb_tower', {spell: friends[0].spell});
  await expect(page.locator('#sg-lands')).toBeHidden({timeout: 12_000});
  await expect(page.locator('#sg-next')).toContainText('It needs 3 wizards, and 2 are in.');
});
