// One floor in pixel art (?art=pixel): every floor kind opens without errors, has furniture for its
// jobs, a followed apprentice stays on screen, and messes draw.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await towersOpen(true); });

const ALL = ['kitchen', 'library', 'garden', 'observatory', 'forge', 'mirrors', 'rooftop', 'hall', 'workshop', 'bathhouse', 'armory',
  'scriptorium', 'belfry', 'alchemy', 'dormitory', 'menagerie', 'music', 'tearoom',
  'nooks', 'gameroom', 'sauna', 'gym', 'laundry', 'pantry', 'jokeshop', 'lostfound', 'gallery', 'ballroom', 'hatroom', 'trophy', 'owlery', 'maze'];
async function tower(page, request, name, kinds){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set minions = 80, settled_at = now() where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerHits() || []).length)).toBe(kinds.length + 1);
  return w;
}

test('every floor kind opens in pixel art with furniture for its jobs', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await tower(page, request, 'Roomy Rae', ALL);
  // each kind's stations are real sprites
  const missing = await page.evaluate(async kinds => {
    const { stations } = await import('/js/play/pixelfloor.js'), { sprite } = await import('/js/pixel.js');
    return ['hearth', ...kinds].flatMap(k => { const s = stations(k); return s.length ? s.filter(x => !sprite(`st_${x.s}`)).map(x => `${k}:${x.s}`) : [`${k}: none`]; });
  }, ALL);
  expect(missing).toEqual([]);
  for (const [i, kind] of ['hearth', ...ALL].entries()){
    await page.evaluate(i => window.wbDebugFloor(i), i);
    await expect.poll(() => page.evaluate(() => window.wbFloorView && window.wbFloorView.kind)).toBe(kind);
  }
  await frames(page, 5);
  expect(errors).toEqual([]);
});

test('a followed apprentice stays on screen, and messes draw', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await tower(page, request, 'Follow Fen', ['kitchen']);
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + interval '20 hours' where wizard_id = $1 and idx in (0, 1)`, [w.id]);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  await page.reload(); await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  await page.locator(`#named button[data-app="${t.apprentices[0].id}"]`).click();
  await page.locator('#ap-follow').click();
  // they may be at work by the Hearth, or at a meal in the Kitchen: wherever their day has them now
  await expect(page.locator('#tw-where')).toContainText(t.apprentices[0].at === 1 ? 'Kitchen' : 'Hearth');
  for (let i = 0; i < 4; i++){
    await frames(page, 20);
    const v = await page.evaluate(() => window.wbFloorView);
    expect(v.followed, 'the followed apprentice is drawn').toBeTruthy();
    expect(v.followed.name).toBe(t.apprentices[0].name);
    expect(v.followed.x).toBeGreaterThanOrEqual(0);
    expect(v.followed.x).toBeLessThanOrEqual(v.width);
  }
  expect(await page.evaluate(() => window.wbFloorView.mess)).toBe('puddle');
  expect(errors).toEqual([]);
});
