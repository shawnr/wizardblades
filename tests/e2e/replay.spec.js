// The last attack is acted out at the tower once, then a results card says what it did.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen } from './util.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await towersOpen(true); });

async function attacked(request, name, foe = 'geese'){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ($1, now() - interval '40 minutes', now() - interval '1 second', array[$2::uuid], 800, 470)`, [foe, w.id]);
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
  await page.waitForTimeout(1500);   // let it play a little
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
  await page.waitForTimeout(800);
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
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['attack', {foe, outcome, size: 40, scared: 8, mess_floor: 1}]);
    for (const kind of ['deluge', 'tempest', 'curse', 'sky', 'horde', 'wild'])
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['bigbad', {kind, outcome}]);
    for (const [kind, r] of runs){
      m.replay.r = r; m.replay.kind = kind; m.replay.start = 0;
      try { for (const t of [1, 5, 9, 12, 14.5]) m.drawTower(t, .016, tw); } catch (e){ out.push(`${kind}/${r.foe || r.kind}/${r.outcome}: ${e.message}`); }
    }
    m.replay.r = null;
    return out;
  });
  expect(bad).toEqual([]);
});
