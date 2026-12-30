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

test('each month belongs to its season', {tag: '@once'}, async ({page}) => {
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
  // and only just: most of the snow is still there
  expect(await page.evaluate(() => window.wbTowerScene.turn)).toBeLessThan(.3);
  expect(await page.evaluate(() => window.wbTowerScene.snow)).toBeGreaterThan(.7);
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

test('a season arrives a little at a time over its first five days', {tag: '@once'}, async ({page}) => {
  await page.goto('/codex/');
  const r = await page.evaluate(async () => {
    const { turnOf, patchwork } = await import('/js/seasons.js'), ks = [];
    for (let d = 1; d <= 6; d++) for (let m = 0; m < 1440; m += 180) ks.push(turnOf(11, d, m).k);
    // a black picture turning white: k of it is white at k, whatever the size
    const w = 160, h = 90, old = new Uint8ClampedArray(w*h*4), fresh = new Uint8ClampedArray(w*h*4).fill(255);
    const share = k => patchwork(old, fresh, w, h, k).filter((v, i) => i % 4 === 0 && v === 255).length/(w*h);
    return {ks, shares: [.25, .5, .75].map(share), late: turnOf(0, 1, 0), start: turnOf(11, 1, 0), untouched: old.every(v => v === 0)};
  });
  expect(r.ks[0]).toBeLessThan(.05);
  for (let i = 1; i < r.ks.length; i++) expect(r.ks[i]).toBeGreaterThanOrEqual(r.ks[i - 1]);
  expect(r.ks[39]).toBeLessThan(1); expect(r.ks[40]).toBe(1);
  [.25, .5, .75].forEach((k, i) => expect(Math.abs(r.shares[i] - k)).toBeLessThan(.03));
  expect(r.late).toMatchObject({key: 'winter', k: 1});
  expect(r.start).toMatchObject({key: 'winter', from: 'autumn'});
  expect(r.untouched).toBe(true);
});

test('part way through a turn both the tower and the map show some of each season', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await home(page, request, 'Halfway Hal');
  await tower(page, '&season=winter&turn=.5');
  expect(await page.evaluate(() => [window.wbTowerScene.turn, window.wbTowerScene.snow])).toEqual([.5, .5]);
  await page.screenshot({path: info.outputPath('tower-turning.png')});
  await nav(page, 'map'); await visible(page, 'map');
  await expect.poll(() => page.evaluate(() => (window.wbMap || {}).turn || null)).toBe(.5);
  // the turning picture is made of the two seasons' own pixels, about half and half
  const half = await page.evaluate(async () => {
    const { mapNow } = await import('/js/pixelmap.js'), px = T => mapNow([], T).canvas.getContext('2d').getImageData(200, 200, 200, 120).data.slice();
    const a = px({key: 'autumn', from: 'autumn', k: 1}), b = px({key: 'winter', from: 'winter', k: 1}), m = px({key: 'winter', from: 'autumn', k: .5}); let from = 0, to = 0, other = 0;
    for (let i = 0; i < m.length; i += 4){ const is = d => d[i] === m[i] && d[i + 1] === m[i + 1] && d[i + 2] === m[i + 2]; if (is(b)) to++; else if (is(a)) from++; else other++; }
    return {from: from/(m.length/4), to: to/(m.length/4), other};
  });
  expect(half.other).toBe(0);
  expect(half.from).toBeGreaterThan(.25); expect(half.to).toBeGreaterThan(.25);
  await frames(page, 4);
  await page.screenshot({path: info.outputPath('map-turning.png')});
  expect(errors).toEqual([]);
});

test('winter days are short and summer ones long', {tag: '@once'}, async ({page}) => {
  await page.goto('/codex/');
  const r = await page.evaluate(async () => {
    const { light } = await import('/js/daylight.js'), { SEASONS } = await import('/js/seasons.js'), out = {};
    for (const [k, s] of Object.entries(SEASONS)){ let up = 0, jumps = 0, was = null; for (let m = 0; m < 1440; m += 5){ const D = light(m, s.dawn, s.dusk); if (D.sun != null) up += 5; if (D.sun == null && D.moon == null) jumps++; if (was && Math.abs(D.glow - was.glow) > .1) jumps++; was = D; } out[k] = {up, jumps, five: light(17*60, s.dawn, s.dusk).phase, noon: light(720, s.dawn, s.dusk).phase, midnight: light(0, s.dawn, s.dusk).phase}; }
    return out;
  });
  expect(r.winter.up).toBeLessThan(r.spring.up); expect(r.spring.up).toBeLessThan(r.summer.up);
  expect(r.winter.five).toBe('dusk'); expect(r.summer.five).toBe('day');
  for (const s of Object.values(r)) expect(s).toMatchObject({jumps: 0, noon: 'day', midnight: 'night'});
});

test('the weather passes behind a room\'s window, and battles are fought on the season\'s ground', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await home(page, request, 'Window Wanda');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen')`, [w.id]);
  await tower(page, '&season=winter');
  await page.evaluate(() => window.wbDebugFloor(1));
  await expect.poll(() => page.evaluate(() => (window.wbFloorView || {}).open || 0)).toBeGreaterThan(100);
  await expect.poll(() => page.evaluate(() => window.wbFloorView.passing)).toBeGreaterThan(0);
  await page.screenshot({path: info.outputPath('room-winter.png')});
  await page.evaluate(() => window.wbDebugFloor(null));
  await page.evaluate(async () => { const T = await import('/js/towerart.js'), { S } = await import('/js/play/state.js'); T.replay.r = {name: 'Some Knights', foe: 'knights', outcome: 'rout', size: 20}; T.replay.kind = 'attack'; T.replay.start = S.nowT; });
  await expect.poll(() => page.evaluate(() => (window.wbBattle || {}).season || null)).toBe('winter');
  await frames(page, 6);
  await page.screenshot({path: info.outputPath('battle-winter.png')});
  const f = await page.evaluate(async () => { const { fieldOf } = await import('/js/play/pixelbattle.js'); return {summer: fieldOf('night', 'summer'), winter: fieldOf('night', 'winter'), horde: [fieldOf('horde', 'summer'), fieldOf('horde', 'winter')], flood: [fieldOf('deluge', 'summer'), fieldOf('deluge', 'winter')]}; });
  expect(f.summer).not.toBe(f.winter);
  expect(f.horde[0]).not.toBe(f.horde[1]);
  expect(f.flood[0]).toBe(f.flood[1]);   // a flood brings its own ground
  expect(errors).toEqual([]);
});

test('apprentices dress for the season, and change over a few at a time', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await setDay(DAYS.summer);      // noon, when they are up: nobody wears a hat in bed
  const w = await home(page, request, 'Woolly Wim');
  for (let i = 0; i < 9; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Knit ${i}`]);
  const kinds = {spring: ['flowers'], summer: ['straw'], autumn: ['scarf'], winter: ['scarf', 'woolly']};
  for (const s of Object.keys(kinds)){
    await tower(page, `&season=${s}`);
    await page.evaluate(() => window.wbDebugFloor(0));
    await expect.poll(() => page.evaluate(() => [...new Set(((window.wbFloorView || {}).worn || []).map(x => x.split('_')[0]))].sort()), {timeout: 15000}).toEqual(kinds[s]);
    await page.screenshot({path: info.outputPath(`room-${s}.png`)});
  }
  const r = await page.evaluate(async () => {
    const { dress, apprenticeLook, missing } = await import('/js/figures.js');
    const at = k => Array.from({length: 200}, (_, i) => (dress(apprenticeLook('a' + i), 'a' + i, {key: 'summer', from: 'spring', k}).wear || ['none'])[0].split('_')[0]);
    const n = (l, w) => l.filter(x => x === w).length, half = at(.5);
    return {done: [n(at(1), 'straw'), n(at(1), 'flowers')], half: [n(half, 'straw'), n(half, 'flowers')], bare: n(half, 'none'), steady: at(.5).join() === half.join(), missing: missing()};
  });
  expect(r.done[0]).toBeGreaterThan(130); expect(r.done[1]).toBe(0);
  for (const n of r.half) expect(n).toBeGreaterThan(40);
  expect(r.bare).toBeGreaterThan(20);      // some never bother
  expect(r.steady).toBe(true);
  expect(r.missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('the Snow That Came in July buries the summer for as long as it is here', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await setDay(DAYS.summer);
  await home(page, request, 'Sledging Sid');
  const now = () => page.evaluate(async () => (await import('/js/play/state.js')).turnNow());
  await sql('delete from wb.bigbads');
  try {
    // still on its way: summer
    await sql(`insert into wb.bigbads (variant, arrives_at) values ('july_snow', now() + interval '30 hours')`);
    expect(await tower(page)).toBe('summer');
    expect((await now()).key).toBe('summer');
    // here
    await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute' where outcome is null`);
    await page.reload(); await visible(page, 'tower');
    await expect.poll(async () => (await now()).key).toBe('winter');
    expect((await now()).spell).toBe(true);
    await nav(page, 'map'); await visible(page, 'map');
    await expect.poll(() => page.evaluate(() => (window.wbMap || {}).season || null)).toBe('winter');
    await frames(page, 4);
    await page.screenshot({path: info.outputPath('map-july-snow.png')});
    // over: the calendar has its way again, even on a page that has not heard the result yet
    await page.evaluate(async () => { const { S } = await import('/js/play/state.js'); for (const a of [S.tw, S.world]) if (a && a.bigbad) a.bigbad.ends_at = new Date(0).toISOString(); return 1; });
    expect((await now()).key).toBe('summer');
  } finally { await sql('delete from wb.bigbads'); }
  expect(errors).toEqual([]);
});

test('the season can be heard outdoors', async ({page, request}) => {
  await home(page, request, 'Listening Lil');
  const amb = {};
  for (const s of ['spring', 'summer', 'autumn', 'winter']){
    await tower(page, `&season=${s}`);
    await expect.poll(() => page.evaluate(() => (window.wbSound.log.filter(x => x.kind === 'scene').pop() || {}).name || '')).toContain(`/outside_${s}`);
    amb[s] = await page.evaluate(async s => (await import('/js/sound.js')).AMB[`outside_${s}`], s);
  }
  expect(amb.spring.birds).toBeGreaterThan(amb.winter.birds || 0);
  expect(amb.summer.insects).toBeGreaterThan(amb.spring.insects || 0);
  expect(amb.winter).toHaveProperty('bells');
  // indoors sounds the same all year
  expect(await page.evaluate(async () => { const { inSeason } = await import('/js/sound.js'); return [inSeason('forge', 'winter'), inSeason('garden', 'winter')]; })).toEqual(['forge', 'garden_winter']);
});

test('at a festival every tower is hung with garlands, and people dance by the door until late', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await home(page, request, 'Festive Fay');
  for (const n of ['Pim', 'Odile', 'Bram']) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, n]);
  for (const [i, k] of ['kitchen', 'library'].entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  const fest = () => page.evaluate(() => window.wbTowerScene.festival);
  const days = {blossom_day: 102, midsummer: 171, harvest_supper: 265, midwinter: 354};
  for (const [key, day] of Object.entries(days)){
    await setDay(day + 1);
    await tower(page, '&hour=15');
    const f = await fest();
    expect(f).toMatchObject({key, nth: 2, dancers: 6});
    expect(f.apprentices).toBeGreaterThanOrEqual(3);
    expect(f.swags).toBeGreaterThan(0);
    await expect(page.locator('#tw-fest')).toBeVisible();
    await expect(page.locator('#tw-clock')).toHaveAttribute('title', /day 2 of 8/);
    await page.screenshot({path: info.outputPath(`${key}.png`)});
  }
  // the garlands stay up in the small hours, but everybody has gone to bed
  await tower(page, '&hour=3');
  expect(await fest()).toMatchObject({key: 'midwinter', dancers: 0});
  // nobody dances while a band is on its way
  await sql(`insert into wb.invasions (foe, size, targets, arrives_at, warned_at) values ('geese', 20, array[$1]::uuid[], now() + interval '30 minutes', now())`, [w.id]);
  await tower(page, '&hour=15');
  expect((await fest()).dancers).toBe(0);
  await sql('delete from wb.invasions');
  // and the day after the last, it is an ordinary tower again
  await setDay(days.midwinter + 8);
  await tower(page, '&hour=15');
  expect(await fest()).toBeNull();
  await expect(page.locator('#tw-fest')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the dance fits beside the tower whatever else stands there', {tag: '@once'}, async ({page}) => {
  await page.goto('/codex/');
  const r = await page.evaluate(async () => { const { spotFor, dancing } = await import('/js/festival.js');
    const at = (x0, aside) => { const s = spotFor({floors: [{x0}], aside}); return [s.x - s.room, s.x + s.room, x0]; };
    return {phone: at(78, true), wide: at(300, true), wizard: at(300, false), hours: [11, 12, 22, 23].map(h => dancing(h*60))}; });
  for (const [a, b, wall] of [r.phone, r.wide]){ expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThan(wall); }
  expect(r.wizard[1]).toBeLessThan(300 - 36);     // clear of the wizard at the door
  expect(r.hours).toEqual([false, true, true, false]);
});
