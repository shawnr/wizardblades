// The four seasons follow the wizards' calendar (js/seasons.js): the land, the trees, the map and
// the little picture beside the date all change with the month the game says it is.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames, nav } from './util.js';

test.describe.configure({mode: 'serial'});
test.use({season: null, hour: 12});   // follow the calendar, which these tests move; always noon
let clock;
test.beforeAll(async () => { clock = (await sql(`select value from wb.config where key = 'clock'`))[0].value; });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'clock'`, [clock]); });

// make it noon on game day n (day 1 is January 1, Year 1)
const setDay = n => sql(`update wb.config set value = value || jsonb_build_object('epoch', now() - make_interval(secs => (value->>'day_s')::int * ($1::float - .5))) where key = 'clock'`, [n]);
const DAYS = {winter: 20, spring: 110, summer: 200, autumn: 290};   // Jan 20, Apr 20, Jul 19, Oct 17

async function home(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql('delete from wb.invasions');
  await asWizard(page, w.spell);
  return w;
}
const tower = async (page, q = '') => {
  await page.goto('/play/?db=local' + q); await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerScene || {}).season || null)).toBeTruthy();
  await frames(page, 4);
  return page.evaluate(() => window.wbTowerScene.season);
};
// the average colour of a patch of the canvas, in CSS px from the frame's top left
const patch = (page, x, y, n = 10) => page.evaluate(([x, y, n]) => {
  const c = document.getElementById('cv'), s = c.width/c.getBoundingClientRect().width, d = c.getContext('2d').getImageData(Math.round(x*s), Math.round(y*s), n, n).data;
  const m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j]/(n*n); return m.map(Math.round);
}, [x, y, n]);
const grass = async page => patch(page, 4, (await page.evaluate(() => window.wbTowerScene.ground))*(await page.locator('#frame').boundingBox()).width/1600 + 6);

test('each month belongs to its season', async ({page}) => {
  await page.goto('/codex/');
  const got = await page.evaluate(async () => { const m = await import('/js/seasons.js'); return Array.from({length: 12}, (_, i) => m.seasonOf(i)); });
  expect(got).toEqual(['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']);
});

test('the tower\'s land changes with the calendar, and the date says which season it is', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await home(page, request, 'Seasonal Sue');
  const g = {};
  for (const [name, day] of Object.entries(DAYS)){
    await setDay(day);
    expect(await tower(page)).toBe(name);
    await expect(page.locator('#tw-season')).toHaveAttribute('alt', name, {ignoreCase: true});
    g[name] = await grass(page);
    await page.screenshot({path: info.outputPath(`tower-${name}.png`)});
  }
  expect(Math.min(...g.winter)).toBeGreaterThan(130);            // snow: pale, and bluer than it is green
  expect(g.winter[2]).toBeGreaterThan(g.winter[1]);
  for (const s of ['spring', 'summer']) expect(g[s][1]).toBeGreaterThan(g[s][0] + 20);   // green
  expect(g.autumn[0]).toBeGreaterThan(g.autumn[2] + 20);         // gold
  expect(g.autumn[0]).toBeGreaterThanOrEqual(g.autumn[1]);
  expect(errors).toEqual([]);
});

test('a page left open sees the season turn', async ({page, request}) => {
  await setDay(59);   // February 28
  await home(page, request, 'Patient Pat');
  expect(await tower(page)).toBe('winter');
  // move the page's own clock on by one game day
  await page.evaluate(async s => { const { S } = await import('/js/play/state.js'); S.clockSkew += s*1000; }, clock.day_s);
  await expect.poll(() => page.evaluate(() => window.wbTowerScene.season)).toBe('spring');
});

test('the map wears the season too', async ({page, request}, info) => {
  await home(page, request, 'Mappy May');
  const land = {};
  for (const name of ['winter', 'summer']){
    await setDay(DAYS[name]);
    await tower(page); await nav(page, 'map'); await visible(page, 'map');
    await expect.poll(() => page.evaluate(() => (window.wbMap || {}).season || null)).toBe(name);
    // the island picture itself, away from paths and towers
    land[name] = await page.evaluate(async s => {
      const { mapPicture } = await import('/js/pixelmap.js'), d = mapPicture([], s).canvas.getContext('2d').getImageData(200, 200, 200, 120).data;
      const m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j]/(d.length/4); return m;
    }, name);
    await frames(page, 4);
    await page.screenshot({path: info.outputPath(`map-${name}.png`)});
  }
  expect(Math.min(...land.winter)).toBeGreaterThan(130);
  expect(land.summer[1]).toBeGreaterThan(land.summer[2] + 30);
});

test('petals, leaves and snow drift past, and fireflies wait for the dark', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await home(page, request, 'Drifty Dora');
  const air = () => page.evaluate(() => window.wbTowerScene.drifting);
  for (const [s, what] of [['spring', 'petals'], ['autumn', 'leaves'], ['winter', 'snow']]){
    expect(await tower(page, `&season=${s}`)).toBe(s);
    const a = await air(); expect(a.kind).toBe(what); expect(a.n).toBeGreaterThan(3);
  }
  await tower(page, '&season=summer&hour=12'); expect((await air()).n).toBe(0);
  await tower(page, '&season=summer&hour=23'); expect((await air()).n).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});
