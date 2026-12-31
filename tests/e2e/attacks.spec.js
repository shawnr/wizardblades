// Attacks and the Big Bad in the browser: the alarm, the band cards with Help
// buttons, tidying a neighbour's mess, the Big Bad forecast and pledging.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames, pick } from './util.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});

async function placed(request, name, x = 800, y = 470){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  await call(request, 'wb_tower', {spell: w.spell});   // puts a band and the Big Bad on the calendar
  return w;
}
async function enter(page, request, name, x, y){
  const w = await placed(request, name, x, y);
  await asWizard(page, w.spell);
  return w;
}
// one band in sight, after these towers
const band = async (targets, foe = 'geese', arriveIn = 20) => {
  await sql('delete from wb.invasions');
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) select $1, now() - interval '1 minute', now() + make_interval(mins => $2), $3::uuid[], t.x, t.y from wb.towers t where t.wizard_id = ($3::uuid[])[1]`, [foe, arriveIn, targets]);
};

test('a quiet horizon shows no band, but the Big Bad is forecast', async ({page, request}) => {
  await enter(page, request, 'Quiet Quincy');
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#def-note')).toContainText('No bands in sight');
  await expect(page.locator('#attacks .attack')).toHaveCount(0);
  await expect(page.locator('#bigbad')).toBeVisible();
  await expect(page.locator('#bb-name')).toContainText('The Big Bad:');
  await expect(page.locator('#bb-when')).toContainText('Your time');
  await expect(page.locator('#bb-odds')).not.toBeEmpty();
});

test('a band coming for you: the alarm, the odds, and sending help', async ({page, request}) => {
  const w = await enter(page, request, 'Helping Hal', 800, 470);
  await band([w.id], 'geese', 20);
  await sql(`update wb.towers set mana = 300, blades = 30 where wizard_id = $1`, [w.id]);
  await page.addInitScript(() => localStorage.setItem('wb.drawer', 'closed'));
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const alert = page.locator('#tw-alert');
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Gaggle of Geese ·');
  await alert.click();
  await expect(page.locator('#lane-def')).toBeInViewport();
  const card = page.locator('#attacks .attack');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('is after you');
  // one send each, Mana or gear; then the buttons go
  await expect(card.getByRole('button', {name: /^Send \d+ gear$/})).toBeEnabled();
  const mana = card.getByRole('button', {name: /^Send \d+ Mana$/}), n = Number((await mana.textContent()).match(/\d+/)[0]);
  await mana.click();
  await expect(card).toContainText(`You sent ${n} Mana`);
  await expect(card.getByRole('button', {name: /^Send/})).toHaveCount(0);
  const left = await sql(`select mana, blades from wb.towers where wizard_id = $1`, [w.id]);
  expect(left[0].mana).toBeLessThan(301 - n + 5); expect(left[0].blades).toBeGreaterThan(29);
});

test('a plural band "are" after you, a lone beast "is", and the lookouts add a line about each', async ({page, request}) => {
  const w = await enter(page, request, 'Grammar Greta', 800, 470);
  await band([w.id], 'unicorns', 20);
  await page.addInitScript(() => localStorage.setItem('wb.drawer', 'closed'));
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#tw-alert').click();
  const card = page.locator('#attacks .attack');
  await expect(card).toContainText('The Unicorns Who Are Not Sparkly are after you');
  await expect(card.locator('[data-hint]')).toContainText('easily upset');
  await band([w.id], 'yeti', 20);
  await page.reload();
  await visible(page, 'tower');
  await page.locator('#tw-alert').click();
  await expect(card).toContainText('A Yeti on Holiday is after you');
  await expect(card.locator('[data-hint]')).toContainText('very warm');
});

test('the map shows bands on the move and the Big Bad', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await enter(page, request, 'Mapping Mo');
  await band([w.id], 'dragon');
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#nav button[data-go="map"]').click();
  await expect(page.locator('#map-note')).toContainText('band of marauders is on the move');
  await expect(page.locator('#map-note')).toContainText('The Big Bad');
  await frames(page, 20);
  expect(errors).toEqual([]);
});

test('tidying a neighbour\'s mess, and the reach of Mending', async ({page, request}) => {
  const next = await placed(request, 'Messy Mags', 930, 470);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [next.id]);
  await sql(`update wb.floors set mess = 'goose', mess_until = now() + interval '1 hour' where wizard_id = $1 and idx = 1`, [next.id]);
  const w = await enter(page, request, 'Mopping Mel', 800, 470);
  await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [w.id]);
  await page.goto(`/play/?db=local`);
  await visible(page, 'tower');
  await page.evaluate(id => window.wbWatch(id), next.id);
  // the list takes you to the room, and the button in the room mops it
  await page.locator('#tidy button', {hasText: 'Kitchen: '}).click();
  await expect(page.locator('#tw-where')).toContainText('Kitchen');
  const pill = page.locator('#tw-tidy.room');
  await expect(pill).toHaveText('Tidy this room · 20 Mana');
  await pill.click();
  await expect(page.locator('#tidy')).toBeHidden();
  await expect(pill).toBeHidden();
  expect((await sql(`select mess from wb.floors where wizard_id = $1 and idx = 1`, [next.id]))[0].mess).toBeNull();
});

test('a Disaster says so, and the room\'s button mops all of it on fast-forward', async ({page, request}) => {
  const w = await enter(page, request, 'Sloppy Sal');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library')`, [w.id]);
  await sql(`update wb.floors set mess = 'scrolls', mess_until = now() + make_interval(secs => 2.5 * wb.mess_fade(wb.tower_stats($1))) where wizard_id = $1 and idx = 1`, [w.id]);
  await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [w.id]);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#tidy button', {hasText: 'Library: Disaster'}).click();
  await expect(page.locator('#tw-hint')).toContainText('Disaster: stopped until it eases or somebody tidies.');
  // three levels of mess, 20 Mana a level, all at once
  const pill = page.locator('#tw-tidy');
  await expect(pill).toHaveText('Tidy this room · 60 Mana');
  await pill.click();
  await expect(pill).toHaveText('The minions are on it…');
  await expect.poll(() => page.evaluate(() => window.wbFloorView && window.wbFloorView.tidying)).toBe(true);
  await expect(pill).toBeHidden();
  await expect(page.locator('#tw-hint')).not.toContainText('Disaster');
  expect((await sql(`select mess from wb.floors where wizard_id = $1 and idx = 1`, [w.id]))[0].mess).toBeNull();
  expect(Math.round((await sql(`select mana from wb.towers where wizard_id = $1`, [w.id]))[0].mana)).toBeLessThanOrEqual(43);
});

test('pledging to the Big Bad\'s Ward', async ({page, request}) => {
  const w = await enter(page, request, 'Pledging Pru');
  await sql(`update wb.towers set mana = 300, blades = 400 where wizard_id = $1`, [w.id]);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  // one button, for this wizard's share of the Ward; once it is in, the button goes and the names stay
  await expect(page.locator('#pledge-who')).toContainText('Nobody has pledged yet');
  const b = page.locator('#pledge');
  await expect(b).toHaveText(/^Pledge your share \(\d+ Mana\)$/);
  const share = Number((await b.textContent()).match(/\d+/)[0]);
  await b.click();
  await expect(page.locator('#pledge-who')).toContainText('Pledged so far: Pledging Pru. Your share is in.');
  await expect(b).toBeHidden();
  await expect(page.locator('#bb-more')).toContainText(/You pledged \d+ Mana\. The Ward holds/);
  const left = await sql(`select mana from wb.towers where wizard_id = $1`, [w.id]);
  expect(left[0].mana).toBeLessThan(301 - share + 5);
});

test('every invader, nervous or not, and every mess draws cleanly', async ({page, request}) => {
  await enter(page, request, 'Drawing Dot');
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const bad = await page.evaluate(async () => {
    const m = await import('/js/towerart.js'), out = [];
    const X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js'), PF = await import('/js/play/pixelfloor.js');
    const P = () => ({layer: new X.Layer(300, 500), static: new X.Layer(300, 500), lights: [], post: [], scale: 3, k: 2, w: 300, h: 500, bloomK: .45});
    const c2 = document.createElement('canvas').getContext('2d'), run = (f, ...a) => { const p = P(); f(p, ...a); for (const g of p.post) g(c2, 3); };

    const foes = (await import('/js/figures.js')).FOES;
    const now = Date.now();
    for (let i = 0; i < Math.max(foes.length, m.MESS.length); i++){
      const foe = foes[i % foes.length], mess = m.MESS[i];
      const tw = {id: 'x', look: {school: 'fire'}, affinity: 'forge', rates: {}, apprentices: [],
        floors: [{idx: 0, kind: 'hearth', staff: 6}, {idx: 1, kind: 'kitchen', staff: 6, mess}],
        attacks: [{id: 1, foe, size: 50, scared: 10 * i, targets: [{id: 'x'}], arrives_at: new Date(now + 6e5).toISOString()}]};
      tw.floors[1].mess_level = 1 + i % 3;
      try { run(PT.drawPixelTower, i, .016, tw); run(PF.drawPixelFloor, i, .016, tw, 1); } catch (e){ out.push(`${foe}/${mess}: ${e.message}`); }
    }
    return {out, n: m.MESS.length};
  });
  expect(bad.out).toEqual([]);
  expect(bad.n).toBe(15);   // the Tea's teacups too, and the new attackers' glitter, feathers, coffee, crumbs, sand and soot
});

test('tower defenses: found through floors, built with Lore, and visitors see them', async ({page, request}) => {
  const w = await enter(page, request, 'Bucket Bea');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'workshop'), ($1, 2, 'kitchen'), ($1, 3, 'library'), ($1, 4, 'forge')`, [w.id]);
  await sql(`update wb.towers set lore = 100 where wizard_id = $1`, [w.id]);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#td-note')).toContainText('0 of 1 built. The next takes 40 Lore.');
  await expect(page.locator('#td-list .td')).toHaveCount(12);
  await expect(page.locator('[data-def=goose_moat]')).toContainText('Found with Garden + Menagerie.');
  await expect(page.locator('[data-def=goose_moat] button')).toHaveCount(0);
  await expect(page.locator('[data-def=polite_dragon]')).toContainText('4 kinds of floor at level 25');
  await pick(page.locator('[data-def=bucket] button', {hasText: 'Build'}));
  await expect(page.locator('#td-note')).toContainText('1 of 1 built');
  await expect(page.locator('[data-def=bucket] button')).toHaveText('Take down');
  // a neighbour looking in sees only what was built
  const n = await placed(request, 'Nosy Ned', 940, 470);
  await page.evaluate(s => localStorage.setItem('wb.spell.local', s), n.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.evaluate(id => window.wbWatch(id), w.id);
  await expect(page.locator('#td-note')).toContainText('has set up Bucket Over the Door');
  await expect(page.locator('#td-list .td')).toHaveCount(1);
});

test('the spellbook: found spells go into a five-wave plan that is saved', async ({page, request}) => {
  const w = await enter(page, request, 'Planning Pim');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge'), ($1, 2, 'forge'), ($1, 3, 'mirrors')`, [w.id]);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#sb-note')).toContainText('You know 4 of 32 spells.');
  await expect(page.locator('#sb-plan select')).toHaveCount(5);
  await expect(page.locator('#sb-plan select[data-wave="1"] option')).toHaveCount(4);
  await page.locator('#sb-plan select[data-wave="2"]').selectOption('firebolt');
  await expect.poll(async () => (await sql('select spells from wb.plans where wizard_id = $1', [w.id]))[0]?.spells)
    .toEqual(['spark', 'firebolt', 'spark', 'spark', 'spark']);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#sb-plan select[data-wave="2"]')).toHaveValue('firebolt');
});

test('the battle plan is a card per wave: its forecast mood, starred spells that fit, and a glow when one is picked', async ({page, request}) => {
  const w = await enter(page, request, 'Plotting Pell');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge'), ($1, 2, 'forge')`, [w.id]);
  await sql(`update wb.bigbads set moods = '{charge,scheme,charge,charge,charge}' where outcome is null`);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  // from the Big Bad card straight to the plan
  await expect(page.locator('#bb-plan')).toBeVisible();
  await page.locator('#bb-plan').click();
  await expect(page.locator('#spellbook')).toBeInViewport();
  const one = page.locator('#sb-plan .wave-card[data-wave="1"]'), two = page.locator('#sb-plan .wave-card[data-wave="2"]');
  await expect(one.locator('.wc-mood')).toHaveText('charging (Might)');
  await expect(two.locator('.wc-mood')).toHaveText('scheming (Wisdom)');
  await expect(page.locator('#sb-plan .wave-card[data-wave="3"] .wc-mood')).toHaveText('mood unknown');   // too far off to tell
  await expect(one.locator('option[value=firebolt]')).toHaveText(/^★ Firebolt/);
  await expect(two.locator('option[value=shimmer]')).toHaveText(/^★ Shimmer/);
  await expect(one).toHaveClass(/fits/);            // Spark is Might, and wave 1 is charging
  await expect(two).not.toHaveClass(/fits/);
  await expect(two.locator('.wc-fit')).toContainText('likes Wisdom');
  await two.locator('select').selectOption('shimmer');
  await expect(two).toHaveClass(/fits/);
  await expect(two.locator('.wc-fit')).toContainText('counts double');
  await expect.poll(async () => (await sql('select spells from wb.plans where wizard_id = $1', [w.id]))[0]?.spells?.[1]).toBe('shimmer');
});

test('the siege takes over the screen: the wave and its mood, spells that recharge, and the waves so far', async ({page, request}) => {
  const w = await enter(page, request, 'Sieging Sal');
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#bb-clock')).toContainText('it lands, 3 bars');
  await expect(page.locator('#join-siege')).toBeHidden();
  await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute', moods = '{charge,sneak,charge,charge,charge}' where outcome is null`);
  await page.goto('/play/?db=local');
  // the battle takes the whole scene: no panel, no tower buttons, the Big Bad drawn live
  const hud = page.locator('#siege-hud');
  await expect(hud).toBeVisible();
  await expect(page.locator('#s-tower')).toBeHidden();
  await expect(page.locator('#tw-alert')).toBeHidden();
  await expect(page.locator('#sg-name')).not.toBeEmpty();
  await expect(page.locator('#sg-wave')).toHaveText('Heralds 1 of 2');
  await expect(page.locator('#sg-left')).toContainText('left');
  await expect(page.locator('#sg-mood')).toContainText('Might spells count double');
  await expect(page.locator('#sg-next')).toContainText('sneaky');
  await expect(page.locator('#sg-online')).toContainText('Rally');
  await expect.poll(() => page.evaluate(() => window.wbBattle && window.wbBattle.live)).toBe(true);
  // the spells are a bar along the bottom; this wave is charging, so Might spells are marked
  await expect(page.locator('#sg-cmds .cmd.fav').first()).toBeVisible();
  for (const b of await page.locator('#sg-cmds .cmd.fav').all()) await expect(b).toContainText('Might');
  await expect(page.locator('#sg-speed')).toContainText(/spells (come )?back/);
  // tap a spell: it goes dark and counts down while it comes back; the others stay ready
  const shimmer = page.locator('#sg-cmds .cmd[data-key=shimmer]'), spark = page.locator('#sg-cmds .cmd[data-key=spark]');
  await shimmer.click();
  await expect(page.locator('#sg-done')).toContainText('Last cast: Shimmer');
  await expect(shimmer).toBeDisabled();
  await expect(shimmer.locator('.wait')).toHaveText(/^\d+s$/);
  await expect.poll(async () => (await sql('select spell from wb.siege_casts where wizard_id = $1 and slot = 2', [w.id]))[0]?.spell).toBe('shimmer');
  await expect.poll(() => page.evaluate(() => window.wbBattle.casts)).toBe(1);   // a burst over the foe
  await expect(spark).toBeEnabled();
  await spark.click();
  await expect(page.locator('#sg-done')).toContainText('Last cast: Spark');
  await expect.poll(() => page.evaluate(() => window.wbBattle.casts)).toBe(2);
  // once a spell has come back, its button is ready again
  await sql(`update wb.siege_casts set cast_at = now() - interval '5 minutes' where wizard_id = $1 and spell = 'shimmer'`, [w.id]);
  await page.goto('/play/?db=local');
  await expect(page.locator('#sg-cmds .cmd[data-key=shimmer]')).toBeEnabled();
  // a wave later, the first one is counted
  await sql(`update wb.bigbads set arrives_at = now() - interval '4 minutes' where outcome is null`);
  await page.goto('/play/?db=local');
  await expect(hud).toBeVisible();
  await expect(page.locator('#sg-wave')).toHaveText('Heralds 2 of 2');
  await expect(page.locator('#sg-waves li')).toHaveCount(1);
  await expect(page.locator('#sg-cmds .cmd[data-key=shimmer]')).toBeEnabled();
});

test('the Arsenal brings its own moves to the siege, one per kind of gear', async ({page, request}) => {
  const w = await enter(page, request, 'Racked Rory');
  await sql(`update wb.towers set blades = 60, gear = '{"swordstaff": 50, "carpet": 10}', settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute' where outcome is null`);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  await expect(page.locator('#sg-arsenal')).toBeVisible();
  const charge = page.locator('#sg-moves .cmd[data-key=move_swordstaff]');
  await expect(charge).toContainText('Sword-staff Charge');
  await expect(charge).toContainText('50 sword-staffs');
  await expect(page.locator('#sg-moves .cmd[data-key=move_carpet]')).toContainText('10 flying war carpets');
  await charge.click();
  await expect(page.locator('#sg-done')).toContainText('Last cast: Sword-staff Charge');
  await expect(charge).toBeDisabled();
  await expect.poll(async () => (await sql(`select count(*)::int n from wb.siege_casts where wizard_id = $1 and spell = 'move_swordstaff'`, [w.id]))[0].n).toBe(1);
});

test('the siege leaves the battle in view: a slim bar on top, one row of buttons below, details folded away', async ({page, request}, info) => {
  const w = await enter(page, request, 'Roomy Rae');
  await sql(`update wb.towers set blades = 60, gear = '{"swordstaff": 50, "carpet": 10, "tea": 3}', settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute', variant = 'careers_fair', moods = '{charge,sneak,charge,charge,charge}' where outcome is null`);
  await page.goto('/play/?db=local');
  const hud = page.locator('#siege-hud');
  await expect(hud).toBeVisible();
  await expect(page.locator('#sg-moves .cmd')).toHaveCount(3);
  // the top bar and the button row together leave most of the screen to the battle
  const vh = page.viewportSize().height, top = await page.locator('#siege-hud .sg-top').boundingBox(), bottom = await page.locator('#siege-hud .sg-bottom').boundingBox();
  expect(top.height + bottom.height).toBeLessThan(vh*.3);
  // spells and gear share one row; it scrolls sideways instead of growing
  const first = await page.locator('#sg-cmds .cmd').first().boundingBox(), move = await page.locator('#sg-moves .cmd').first().boundingBox();
  expect(Math.abs(first.y - move.y)).toBeLessThan(2);
  // the battle is drawn above the button row
  await expect.poll(() => page.evaluate(() => window.wbBattle && window.wbBattle.live)).toBe(true);
  // the details fold away until asked for
  await expect(page.locator('#sg-next')).toBeHidden();
  await page.locator('#sg-more').click();
  await expect(page.locator('#sg-next')).toBeVisible();
  await expect(page.locator('#sg-speed')).toBeVisible();
  await expect(page.locator('#sg-more')).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#sg-more').click();
  await expect(page.locator('#sg-next')).toBeHidden();
  // the buttons are still big enough to tap
  expect(first.height).toBeGreaterThanOrEqual(44);
});

test('a band at the gate takes over the screen for a fight, and the result remembers it', async ({page, request}) => {
  const w = await enter(page, request, 'Gatekeeper Gil');
  await sql('delete from wb.bigbads');
  await band([w.id], 'geese', 1);
  // (luck is rolled: a small enough gaggle would be beaten before the test has finished with it)
  await sql(`update wb.invasions set luck = 3, arrives_at = now() + interval '70 seconds', warned_at = now() - interval '20 minutes'`);
  await page.goto('/play/?db=local');
  const hud = page.locator('#siege-hud');
  await expect(hud).toBeVisible();
  await expect(hud).toHaveAttribute('data-mode', 'attack');
  await expect(page.locator('#sg-wave')).toHaveText('At the gate');
  await expect(page.locator('#sg-left')).toContainText('left');
  await expect(page.locator('#sg-mood')).toContainText('at your gate');
  await expect.poll(() => page.evaluate(() => window.wbBattle && window.wbBattle.live && window.wbBattle.kind)).toBe('attack');
  await page.locator('#sg-cmds .cmd[data-key=spark]').click();
  await expect(page.locator('#sg-done')).toContainText('Last strike: Spark');
  await expect(page.locator('#sg-next')).toContainText('struck 1 time');
  await expect(page.locator('#sg-cmds .cmd[data-key=spark]')).toBeDisabled();
  // leave, and the header offers the fight back
  await page.locator('#sg-leave').click();
  await expect(page.locator('#join-siege')).toBeVisible();
  await expect(page.locator('#join-what')).toHaveText(' the fight');
  await page.locator('#join-siege').click();
  await expect(hud).toBeVisible();
  // it lands: the fight screen goes and the result card names the strikes (they saw the fight, so no replay first)
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second'`);
  await page.goto('/play/?db=local');
  await expect(hud).toBeHidden();
  await expect(page.locator('#rc-rounds')).toContainText('At the gate, you struck 1 time');
  await expect(page.locator('#tw-skip')).toBeHidden();
});

test('a band beaten before its time is up runs at once, and the victory plays', async ({page, request}) => {
  const w = await enter(page, request, 'Quick Quill');
  await sql('delete from wb.bigbads');
  await band([w.id], 'geese', 1);
  await sql(`update wb.invasions set arrives_at = now() + interval '100 seconds', warned_at = now() - interval '20 minutes'`);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  await sql(`insert into wb.strikes (invasion_id, wizard_id, n, spell, power, scare) select id, $1, 1, 'spark', 100000, 0 from wb.invasions`, [w.id]);
  await page.locator('#sg-cmds .cmd[data-key=spark]').click();
  await expect(page.locator('#siege-hud')).toBeHidden();
  await expect(page.locator('#replay-card')).toBeVisible();   // well before the clock ran out; they saw the fight, so no replay first
  await expect(page.locator('#rc-title')).toContainText('Rout');
  expect((await sql('select outcome from wb.invasions where id = (select max(id) from wb.invasions where outcome is not null)'))[0].outcome).toBe('rout');
});

test('when the database runs out of time mid-fight, the game says so in its own words and the spell can be tried again', async ({page, request}) => {
  const w = await enter(page, request, 'Timeout Tim');
  await sql('delete from wb.bigbads');
  await band([w.id], 'geese', 1);
  // (luck is rolled: a small enough gaggle would be beaten before the test has finished with it)
  await sql(`update wb.invasions set luck = 3, arrives_at = now() + interval '70 seconds', warned_at = now() - interval '20 minutes'`);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  await page.route('**/rest/v1/rpc/wb_strike', r => r.fulfill({status: 500, json: {code: '57014', message: 'canceling statement due to statement timeout'}}));
  const spark = page.locator('#sg-cmds .cmd[data-key=spark]');
  await spark.click();
  await expect(page.locator('#sg-err')).toContainText('Try again in a moment');
  await expect(page.locator('#siege-hud')).not.toContainText('statement');
  await expect(spark).toBeEnabled();
  await page.unroute('**/rest/v1/rpc/wb_strike');
  await spark.click();
  await expect(page.locator('#sg-done')).toContainText('Last strike: Spark');
  await expect(page.locator('#sg-err')).toHaveText('');
});

test('leaving the siege leaves a way back in, on the tower and on every screen', async ({page, request}) => {
  await enter(page, request, 'Wandering Wim');
  await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute' where outcome is null`);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  await expect(page.locator('#join-siege')).toBeHidden();
  // back to the tower: the panel returns, and the header, the alarm and the Big Bad card all offer a way back
  await page.locator('#sg-leave').click();
  await expect(page.locator('#siege-hud')).toBeHidden();
  await visible(page, 'tower');
  await expect(page.locator('#join-siege')).toBeVisible();
  await expect(page.locator('#tw-alert')).toContainText('Heralds 1 of 2');
  await expect(page.locator('#bb-join')).toBeAttached();
  // it doesn't grab the screen again on its own while you're away from it
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#siege-hud')).toBeHidden();
  await page.locator('#tw-alert').click();
  await expect(page.locator('#siege-hud')).toBeVisible();
  // the Map counts as leaving; the header button brings you home and into the battle
  await page.locator('#nav [data-go=map]').click();
  await visible(page, 'map');
  await expect(page.locator('#join-siege')).toBeVisible();
  await page.locator('#join-siege').click();
  await expect(page.locator('#siege-hud')).toBeVisible();
  await expect(page.locator('#join-siege')).toBeHidden();
  // once the last wave is over, the battle and the buttons are gone
  await sql(`update wb.bigbads set arrives_at = now() - interval '16 minutes' where outcome is null`);
  await page.reload();
  await expect(page.locator('#siege-hud')).toBeHidden();
  await expect(page.locator('#join-siege')).toBeHidden();
});

test('siege chat opens before the Big Bad, and everyone can talk', async ({page, request}) => {
  const w = await enter(page, request, 'Chatty Cass');
  const o = await placed(request, 'Other Olu', 940, 470);
  await sql(`update wb.bigbads set arrives_at = now() + interval '30 minutes' where outcome is null`);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#chat')).toBeVisible({timeout: 8000});
  await expect(page.locator('#ch-note')).toContainText('gone for good');
  await page.locator('#ch-say').fill('Who brought the soup?');
  await page.locator('#ch-form button').click();
  await expect(page.locator('#ch-list p')).toHaveText([/Chatty Cass.*Who brought the soup\?/]);
  await expect(page.locator('#ch-say')).toHaveValue('');
  await call(request, 'wb_chat', {spell: o.spell, say: 'I did!'});
  await expect(page.locator('#ch-list p')).toHaveCount(2, {timeout: 10000});
  await expect(page.locator('#ch-list p').last()).toContainText('Other Olu');
});

test('a band after a neighbour: throw a spell at it from home, once each', async ({page, request}) => {
  const pal = await placed(request, 'Besieged Bea', 930, 470);
  await enter(page, request, 'Throwing Thea');
  await band([pal.id]);
  await page.goto('/play/?db=local'); await visible(page, 'tower');
  const row = page.locator('#attacks .throws');
  await expect(row.locator('button')).toHaveText(['Throw Shimmer', 'Throw Spark']);
  if (process.env.SHOTS) await page.locator('#attacks .attack').screenshot({path: `${process.env.SHOTS}/throw-${test.info().project.name}.png`});
  await row.locator('button', {hasText: 'Spark'}).click();
  await expect(row.locator('button', {hasText: 'Spark'})).toHaveText('Spark is on its way');
  await expect(row.locator('button', {hasText: 'Spark'})).toBeDisabled();
  await expect(row.locator('button', {hasText: 'Shimmer'})).toBeEnabled();
  expect((await sql('select spell from wb.strikes')).map(r => r.spell)).toEqual(['spark']);
});

test('five minutes to spare: call a band in, and the fight opens at once', async ({page, request}) => {
  const w = await enter(page, request, 'Restless Rue');
  await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');
  await page.goto('/play/?db=local'); await visible(page, 'tower');
  const b = page.locator('#callin');
  await expect(b).toContainText('Call a band in now');
  await b.scrollIntoViewIfNeeded();
  if (process.env.SHOTS) await page.screenshot({path: `${process.env.SHOTS}/callin-${test.info().project.name}.png`});
  await b.click();
  await expect(page.locator('#siege-hud')).toBeVisible();
  await expect(page.locator('#siege-hud')).toHaveAttribute('data-mode', 'attack');
  await expect(b).toBeHidden();
  expect((await sql('select called_day = wb.pacific_day(now()) as today from wb.towers where wizard_id = $1', [w.id]))[0].today).toBe(true);
});
