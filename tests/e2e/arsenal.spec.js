// The Arsenal in the browser: the tile, the gear list, the attack card's readiness word and
// lookout line, and a result card that says which gear got dented.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); });

async function armed(request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  await sql(`update wb.towers set blades = 40, gear = '{"swordstaff": 30, "carpet": 10}' where wizard_id = $1`, [w.id]);
  return w;
}

test('the Arsenal tile opens the gear list, and the carpets are flying ones', async ({page, request}) => {
  const w = await armed(request, 'Arming Ada');
  await asWizard(page, w.spell);
  await page.addInitScript(() => localStorage.setItem('wb.drawer', 'closed'));
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const tile = page.locator('#res .stat.arsenal');
  await expect(tile).toContainText('Arsenal');
  await expect(tile).toContainText('40');
  await expect(page.locator('#res')).not.toContainText('Blades');
  await tile.click();
  const box = page.locator('#arsenal');
  await expect(box).toBeVisible();
  await expect(box).toHaveAttribute('open', '');
  await expect(box.locator('li[data-gear=swordstaff]')).toContainText('30 sword-staffs');
  await expect(box.locator('li[data-gear=carpet]')).toContainText('10 flying war carpets');
  await expect(box.locator('li[data-gear=carpet]')).toContainText('fly into battle');
  await expect(box.locator('li')).toHaveCount(2);   // only the gear you have
});

test('a band coming for you: how ready the Arsenal looks, and what the lookouts saw', async ({page, request}) => {
  const w = await armed(request, 'Bracing Bo');
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '1 minute', now() + interval '20 minutes', array[$1::uuid], 800, 470)`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const card = page.locator('#attacks .attack');
  await expect(card).toContainText(/Your Arsenal: (Bristling|Ready|Could go either way|Thin|Bare)\./);
  await expect(card).toContainText('noticed your sword-staffs');
  await expect(page.locator('#def-note')).toHaveText('');
});

test('Shenanigans: the result card names the gear that got dented', async ({page, request}) => {
  const w = await armed(request, 'Dented Dot');
  await sql(`update wb.config set value = '5' where key = 'threat'`);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('weeds', now() - interval '40 minutes', now() - interval '1 second', array[$1::uuid], 800, 470)`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});   // the band arrives
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#tw-skip')).toBeVisible();   // the replay has started; skip to its card
  await page.evaluate(() => window.wbReplayEnd());
  await expect(page.locator('#replay-card')).toBeVisible();
  await expect(page.locator('#rc-tower')).toContainText('6 sword-staffs got bent and 2 flying war carpets flew off to sulk on the roof');
  await expect(page.locator('#rc-rounds')).toContainText('your sword-staffs and flying war carpets');
  await expect(page.locator('#replay-card')).not.toContainText('Blades');
});

test('part 2: each gear says what it does in a fight, the result card says what it did, and gear studies turn up', async ({page, request}) => {
  const w = await armed(request, 'Perky Pip');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 3, 'forge')`, [w.id]);
  await sql(`update wb.towers set blades = 200, gear = '{"wandsword": 100, "carpet": 100}', lore = 2000 where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '40 minutes', now() - interval '1 second', array[$1::uuid], 800, 470)`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});   // the band arrives
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#tw-skip')).toBeVisible();
  await page.evaluate(() => window.wbReplayEnd());
  await expect(page.locator('#rc-rounds')).toContainText(/The wand-swords and bitter tea added \d+ to the Ward\./);
  await page.locator('#rc-ok').click();
  await page.locator('#res .stat.arsenal').click();
  await expect(page.locator('#arsenal li[data-gear=carpet] .perk')).toContainText('Carries a few attackers off');
  await expect(page.locator('#rs-pick')).toContainText('Sword-Staff Drills');
  await expect(page.locator('#rs-pick')).not.toContainText('Broom Bristle Drills');   // no Broom Loft yet
});

test('part 2: pour the bitter tea out for a band coming for you', async ({page, request}) => {
  const w = await armed(request, 'Pouring Pru');
  await sql(`update wb.towers set blades = 40, gear = '{"tea": 20, "swordstaff": 20}' where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '1 minute', now() + interval '20 minutes', array[$1::uuid], 800, 470)`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const card = page.locator('#attacks .attack');
  const b = card.locator('button.pour');
  await expect(b).toHaveText(/Pour the bitter tea \(\d+ pots\)/);
  await b.click(); await b.click();   // two taps: it costs pots
  await expect(card.locator('.poured')).toContainText('You poured the bitter tea.');
  await expect(card.locator('button.pour')).toHaveCount(0);
});

test('part 2: every gear has its own pixel icon, in the Arsenal, the Codex and the battle', async ({page, request}) => {
  const w = await armed(request, 'Iconic Ivo');
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '40 minutes', now() - interval '1 second', array[$1::uuid], 800, 470)`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});   // the band arrives
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#tw-skip')).toBeVisible();
  // the two biggest piles fly in with the spells
  await expect.poll(() => page.evaluate(() => window.wbBattle && window.wbBattle.gear)).toEqual(['swordstaff', 'carpet']);
  await page.evaluate(() => window.wbReplayEnd());
  await page.locator('#rc-ok').click();
  await page.locator('#res .stat.arsenal').click();
  const icons = page.locator('#arsenal li img.gico');
  await expect(icons).toHaveCount(2);
  await expect.poll(() => icons.evaluateAll(ims => ims.map(i => i.complete && i.naturalWidth))).toEqual([14, 14]);
  await page.goto('/codex/?db=local#arsenal');
  const rows = page.locator('#cx-gear tbody tr img.gico');
  await expect(rows).toHaveCount(6);
  await expect.poll(() => rows.evaluateAll(ims => ims.every(i => i.complete && i.naturalWidth === 14))).toBe(true);
});
