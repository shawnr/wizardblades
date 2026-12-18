// The last attack is acted out at the tower once, then a results card says what it did.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await towersOpen(true); });

async function attacked(request, name, foe = 'geese', luck = 1, look){
  const w = await makeWizard(request, name, look);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [w.id]);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck) values ($1, now() - interval '40 minutes', now() - interval '1 second', array[$2::uuid], 800, 470, $3)`, [foe, w.id, luck]);
  await call(request, 'wb_tower', {spell: w.spell});   // the band arrives
  return w;
}

test('a fresh attack plays once, then the results card', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await attacked(request, 'Replaying Ray', 'geese');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#tw-skip')).toBeVisible();
  await frames(page, 30);   // let it play a little
  await page.locator('#tw-skip').click();
  const card = page.locator('#replay-card');
  await expect(card).toBeVisible();
  await expect(page.locator('#rc-title')).toContainText('Gaggle of Geese');
  await expect(page.locator('#rc-story')).not.toBeEmpty();
  await expect(page.locator('#rc-world')).toContainText('Nobody else sent help');
  await page.locator('#rc-ok').click();
  await expect(card).toBeHidden();
  // it does not play again on the next visit
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#res .stat').first()).toBeVisible();   // the tower has loaded
  await frames(page, 10);
  await expect(page.locator('#tw-skip')).toBeHidden();
  // but you can watch it again
  await page.locator('#again-raid').click();
  await expect(page.locator('#tw-skip')).toBeVisible();
  await page.evaluate(() => window.wbReplayEnd());
  await expect(card).toBeVisible();
  expect(errors).toEqual([]);
});

test('every foe and every kind of Big Bad replays cleanly', async ({page, request}) => {
  const w = await attacked(request, 'Drawing Dana');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const bad = await page.evaluate(async () => {
    const m = await import('/js/towerart.js'), out = [];
    const tw = {id: 'x', look: {school: 'fire'}, affinity: 'forge', rates: {}, apprentices: [], floors: [{idx: 0, kind: 'hearth', staff: 6}, {idx: 1, kind: 'kitchen', staff: 6}]};
    const runs = [];
    for (const foe of ['damp', 'auditors', 'knights', 'dragon', 'weeds', 'choir', 'rivals', 'geese'])
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['attack', {foe, outcome, size: 40, scared: 8, mess_floor: 1, mess_floors: [1], mess_hours: 20,
        rounds: {wisdom: {warned: 45, ward: 6}, mischief: {scared: 8, size: 40}, might: {defense: 50, odds: 1.4}, luck: foe === 'geese' ? 0.92 : 1.08}}]);
    for (const kind of ['deluge', 'tempest', 'curse', 'sky', 'horde', 'wild'])
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['bigbad', {kind, outcome, mess_hours: 18, rounds: {ward: 40, stat: 'might', odds: 0.9, luck: 1.07}}]);
    for (const [kind, r] of runs){
      m.replay.r = r; m.replay.kind = kind; m.replay.start = 0;
      try { for (const t of [1, 3.5, 6.5, 9, 12, 14.5]) m.drawTower(t, .016, tw); } catch (e){ out.push(`${kind}/${r.foe || r.kind}/${r.outcome}: ${e.message}`); }
    }
    m.replay.r = null;
    return out;
  });
  expect(bad).toEqual([]);
});

test('the results card tells the fight round by round, with luck and Mending', async ({page, request}) => {
  await sql(`update wb.config set value = '8' where key = 'threat'`);
  const w = await attacked(request, 'Rounding Rhea', 'geese', 1.08, {school: 'seeing', hat: 'cone', beard: 'long', robe: 'slim', staff: 'crystal'});
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#tw-skip')).toBeVisible();
  // the beats are spelled out in order
  const beats = await page.evaluate(async () => { const m = await import('/js/towerart.js'); return m.replayBeats(m.replay.kind, m.replay.r).map(b => b[2]); });
  expect(beats[0]).toMatch(/^Wisdom · seen 6\d min ahead/);
  expect(beats[1]).toMatch(/^Mischief/);
  expect(beats[2]).toBe('Luck · they brought cousins');
  expect(beats[3]).toMatch(/^Might · odds 0\.\d+ to 1/);
  expect(beats.at(-1)).toMatch(/^Mending · a level of mess fades every \d+ h/);
  await page.evaluate(() => window.wbReplayEnd());
  const rounds = page.locator('#rc-rounds li');
  await expect(rounds).toHaveCount(5);
  await expect(rounds.nth(0)).toContainText('Wisdom: seen');
  await expect(rounds.nth(1)).toContainText('Mischief:');
  await expect(rounds.nth(2)).toContainText('They brought their cousins');
  await expect(rounds.nth(3)).toContainText('Might: your side stood');
  await expect(rounds.nth(4)).toContainText('Mending: each level of mess fades in');
  await expect(page.locator('#rc-tower')).toContainText('left in a mess');
});

test('the wise read more of the Big Bad forecast', async ({page, request}) => {
  const w = await makeWizard(request, 'Seeing Sol', {school: 'seeing', hat: 'cone', beard: 'long', robe: 'slim', staff: 'crystal'});
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await call(request, 'wb_tower', {spell: w.spell});
  await sql(`update wb.bigbads set variant = 'soup_rain' where outcome is null`);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#bb-wise')).toContainText('Your seers say it fears Mending above all.');
  await expect(page.locator('#bb-wise')).toContainText('The waves will come in these moods: 1, ');
});
