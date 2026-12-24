// Day and night: the tower, a floor and the map follow the game clock (one game day every three
// real hours, wb.rules().clock). Blue sky and the sun by day, stars and the moon by night, a pink
// dawn and an orange dusk. ?hour= shows a chosen hour; the clock itself is moved in the database.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames, nav } from './util.js';

test.describe.configure({mode: 'serial'});
test.use({hour: null, season: 'spring'});   // follow the clock, which these tests move; in spring, when days and nights are even
let clock;
test.beforeAll(async () => { clock = (await sql(`select value from wb.config where key = 'clock'`))[0].value; });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'clock'`, [clock]); });

// start today's game day so that it is now `hour` o'clock on the game clock
const setHour = hour => sql(`update wb.config set value = value || jsonb_build_object('epoch', now() - make_interval(secs => (value->>'day_s')::int * $1::float / 24)) where key = 'clock'`, [hour]);

async function home(page, request, name, q = ''){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  // a far-off band headed for a neighbour fills the island's one band slot, so no band picks this
  // tower and lands in front of the sky the tests read (a Very Large Eagle once did, in CI)
  const n = await makeWizard(request, `${name} Next Door`);
  await call(request, 'wb_place', {spell: n.spell, x: 1000, y: 520});
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('knights', now() + interval '5 hours', now() + interval '6 hours', array[$1::uuid], 1000, 520)`, [n.id]);
  for (const [i, k] of ['kitchen', 'library', 'observatory'].entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await asWizard(page, w.spell);
  await page.goto(`/play/?db=local&art=pixel${q}`);
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerScene || {}).sky?.phase || null)).toBeTruthy();
  await frames(page, 4);
  expect((await sql(`select count(*)::int n from wb.invasions where outcome is null and $1 = any(targets)`, [w.id]))[0].n).toBe(0);
  return w;
}
// the average colour of a patch of the screen canvas, in CSS px from the frame's top left
const patch = (page, x, y, n = 8) => page.evaluate(([x, y, n]) => {
  const c = document.getElementById('cv'), r = c.getBoundingClientRect(), s = c.width/r.width, d = c.getContext('2d').getImageData(Math.round(x*s), Math.round(y*s), n, n).data;
  const m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j]/(n*n); return m.map(Math.round);
}, [x, y, n]);
const lum = c => .3*c[0] + .59*c[1] + .11*c[2];

test('the tower sky is blue with the sun at noon, dark with the moon at midnight', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await setHour(12);
  await home(page, request, 'Noon Nell');
  const noon = await page.evaluate(() => window.wbTowerScene.sky);
  expect(noon.phase).toBe('day');
  expect(noon.sun).toBe(true);
  expect(noon.moon).toBe(false);
  expect(noon.m).toBeGreaterThan(690); expect(noon.m).toBeLessThan(750);
  const daySky = await patch(page, 6, 4);
  expect(daySky[2]).toBeGreaterThan(150);                       // blue
  expect(daySky[2]).toBeGreaterThan(daySky[0] + 60);
  const dayGrass = await patch(page, 4, (await page.evaluate(() => window.wbTowerScene.ground))*(await page.locator('#frame').boundingBox()).width/1600 + 6, 6);
  await page.screenshot({path: info.outputPath('tower-noon.png')});

  await setHour(0);
  await page.reload(); await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerScene || {}).sky?.phase || null)).toBe('night');
  await frames(page, 4);
  const night = await page.evaluate(() => window.wbTowerScene.sky);
  expect(night.moon).toBe(true);
  expect(night.sun).toBe(false);
  const nightSky = await patch(page, 6, 4);
  expect(lum(nightSky)).toBeLessThan(40);
  expect(lum(nightSky)).toBeLessThan(lum(daySky) - 50);
  // the meadow and the tower take the night's colour too: the grass is darker than at noon
  const nightGrass = await patch(page, 4, (await page.evaluate(() => window.wbTowerScene.ground))*(await page.locator('#frame').boundingBox()).width/1600 + 6, 6);
  expect(lum(nightGrass)).toBeLessThan(lum(dayGrass) - 8);
  await page.screenshot({path: info.outputPath('tower-midnight.png')});
  expect(errors).toEqual([]);
});

test('dawn is pink and dusk is orange near the horizon, and the clock keeps moving the light', async ({page, request}, info) => {
  await home(page, request, 'Dawn Dot', '&hour=6.5');
  const dawn = await page.evaluate(() => window.wbTowerScene.sky);
  expect(dawn.phase).toBe('dawn');
  expect(dawn.m).toBe(390);
  await expect(page.locator('#tw-clock')).toContainText('6:30 am');   // the clock face shows the asked hour too
  const box = await page.locator('#frame').boundingBox(), low = (await page.evaluate(() => window.wbTowerScene.ground))*box.width/1600 - 60;
  const pink = await patch(page, 6, low);
  expect(pink[0]).toBeGreaterThan(pink[2]);                     // warm low in the sky
  await page.screenshot({path: info.outputPath('tower-dawn.png')});
  await page.goto('/play/?db=local&art=pixel&hour=19');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerScene || {}).sky?.phase || null)).toBe('dusk');
  await frames(page, 4);
  const orange = await patch(page, 6, low);
  expect(orange[0]).toBeGreaterThan(orange[2] + 30);
  expect(orange[0]).toBeGreaterThan(orange[1]);
  await page.screenshot({path: info.outputPath('tower-dusk.png')});
});

test('a floor\'s window shows the time of day, and the room is dimmer at night', async ({page, request}, info) => {
  const w = await home(page, request, 'Window Wyn', '&hour=12');
  // open the kitchen through the tower's own hit box
  const h = await page.evaluate(() => window.wbTowerHits().find(h => h.idx === 1)), box = await page.locator('#frame').boundingBox(), k = box.width/1600;
  await page.mouse.click(box.x + (h.x + h.w*.5)*k, box.y + (h.y + h.h*.5)*k);
  await expect.poll(() => page.evaluate(() => (window.wbFloorView || {}).sky?.phase || null)).toBe('day');
  await frames(page, 4);
  const day = await page.evaluate(() => window.wbFloorView.sky);
  expect(day.tint).toEqual([255, 255, 255]);
  await page.screenshot({path: info.outputPath('floor-noon.png')});
  await page.goto('/play/?db=local&art=pixel&hour=1');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerHits() || []).length)).toBe(4);
  await frames(page, 4);
  const h2 = await page.evaluate(() => window.wbTowerHits().find(h => h.idx === 1));
  await page.mouse.click(box.x + (h2.x + h2.w*.5)*k, box.y + (h2.y + h2.h*.5)*k);
  await expect.poll(() => page.evaluate(() => (window.wbFloorView || {}).sky?.phase || null)).toBe('night');
  const night = await page.evaluate(() => window.wbFloorView.sky);
  // softer than outdoors, but darker than by day
  expect(night.tint.every(v => v < 255)).toBe(true);
  expect(night.tint[0]).toBeGreaterThan(200);
  await page.screenshot({path: info.outputPath('floor-night.png')});
  expect(w.id).toBeTruthy();
});

test('the map follows the clock too, even before a new wizard has a tower', async ({page, request}, info) => {
  await setHour(13);
  const w = await makeWizard(request, 'Mappy Mo');
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.clock).toMatchObject({day_s: 10800});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'map');
  await expect.poll(() => page.evaluate(() => (window.wbMap || {}).sky?.phase || null)).toBe('day');
  const box = await page.locator('#frame').boundingBox();
  const dayLand = await patch(page, box.width/2, box.height/2);
  await page.screenshot({path: info.outputPath('map-day.png')});
  await setHour(23);
  await page.reload(); await visible(page, 'map');
  await expect.poll(() => page.evaluate(() => (window.wbMap || {}).sky?.phase || null)).toBe('night');
  await frames(page, 4);
  const nightLand = await patch(page, box.width/2, box.height/2);
  expect(lum(nightLand)).toBeLessThan(lum(dayLand) - 10);
  await page.screenshot({path: info.outputPath('map-night.png')});
});
