// Tower fronts (js/facade.js), the building site (js/hodge.js) and what the map puts where (js/play.js, js/pixelmap.js).
import { test, expect } from './fixtures.js';
import { asWizard, call, makeWizard, nav, resetLimits, sql } from './util.js';

test.describe.configure({mode:'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });
test.afterAll(async () => { await sql('delete from wb.invasions'); });

test('every floor kind shows its own front, and a window to look through', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/art.html');
  const r = await page.evaluate(async () => {
    const {drawTower, STYLE} = await import('/js/hodge.js'), {FRONT, WALL} = await import('/js/facade.js');
    const kinds = Object.keys(STYLE), seen = {};
    for (const kind of kinds){
      const T = drawTower('fronts', [{idx:0, kind:'hearth'}, {idx:1, kind}], 'fire'), f = T.floors[1], cy = Math.round((f.y0 + f.y1)/2);
      let s = ''; for (let y = cy - 8; y <= cy + 8; y++) for (let x = f.cx - 12; x <= f.cx + 12; x++){ const i = (y*T.w + x)*4; s += (T.pix.d[i] >> 4).toString(16) + (T.pix.d[i + 1] >> 4).toString(16) + (T.pix.d[i + 2] >> 4).toString(16); }
      seen[kind] = {s, windows:f.windows.length};
    }
    const same = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 3) n += a.slice(i, i + 3) === b.slice(i, i + 3); return n/(a.length/3); };
    const alike = []; kinds.forEach((a, i) => kinds.slice(i + 1).forEach(b => { if (same(seen[a].s, seen[b].s) > .6) alike.push(`${a}/${b}`); }));
    return {n:kinds.length, missing:kinds.filter(k => !FRONT[k] || !WALL[k]), blind:kinds.filter(k => !seen[k].windows), alike};
  });
  expect(r.n).toBeGreaterThanOrEqual(33);
  expect(r.missing).toEqual([]);
  expect(r.blind).toEqual([]);
  expect(r.alike).toEqual([]);
});

test('flower boxes and lanterns leave a floor\'s feature in view', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/art.html');
  const r = await page.evaluate(async () => {
    const {drawTower} = await import('/js/hodge.js'), {drawDecor} = await import('/js/decor.js');
    const boxes = kind => {
      const T = drawTower('boxes', [{idx:0, kind}], 'fire'), drawn = [], L = new Proxy({x:document.createElement('canvas').getContext('2d')}, {get:(o, k) => k in o ? o[k] : (...a) => { if (k === 'spr') drawn.push(a); return false; }});
      drawDecor(L, ['window_boxes'], 0, {floors:T.floors, cx:T.cx, ground:T.ground, tip:T.roofTip, look:{school:'fire'}, m:600, roof:true});
      const f = T.floors[0]; return drawn.filter(a => a[0] === 'dec_window_box').map(a => [Math.round(a[1] - f.x0), Math.round(f.y1 - a[2])]);
    };
    const T = drawTower('sides', [{idx:0, kind:'hearth'}, {idx:1, kind:'workshop'}, {idx:2, kind:'gym'}], 'fire');
    return {forge:boxes('forge'), library:boxes('library'), ex:T.floors.map(f => f.ex)};
  });
  expect(r.forge).toHaveLength(1);          // one box, low in the left corner, off the forge mouth
  expect(r.forge[0][0]).toBeLessThan(12);
  expect(r.forge[0][1]).toBeLessThan(6);
  expect(r.library.length).toBeGreaterThan(0);
  expect(r.ex[1]).toContain('feature_r'); expect(r.ex[1]).not.toContain('feature_l');
  expect(r.ex[2]).toEqual(expect.arrayContaining(['feature_r', 'feature_l']));
});

test('the building site lays the coming floor\'s own wall, higher as the work goes on', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/art.html');
  const r = await page.evaluate(async () => {
    const {drawTower} = await import('/js/hodge.js');
    const wallAt = (kind, done) => { const T = drawTower('site', [{idx:0, kind:'hearth'}], 'fire', {kind, done, need:10}), s = T.scaffold, x = s.x0 + 6; let n = 0; const rgb = [0, 0, 0];
      for (let y = s.top - 12; y < s.top; y++){ const i = (y*T.w + x)*4; if (T.pix.d[i + 3]){ n++; for (let c = 0; c < 3; c++) rgb[c] += T.pix.d[i + c]; } } return {built:s.built, rgb:rgb.map(v => v/Math.max(1, n))}; };
    return {start:wallAt('forge', 0), half:wallAt('forge', 5), forge:wallAt('forge', 9), garden:wallAt('garden', 9)};
  });
  expect(r.start.built).toBe(0);
  expect(r.half.built).toBeGreaterThan(8);
  expect(r.forge.built).toBeGreaterThan(r.half.built);
  expect(r.forge.rgb[0]).toBeGreaterThan(r.forge.rgb[1]*1.4);    // red brick
  expect(r.garden.rgb[1]).toBeGreaterThan(r.garden.rgb[0]);      // green stone
});

test('a wide window shows the tower closer than a phone does', async ({page, request}, info) => {
  const w = await makeWizard(request, 'Closer Clem');
  await call(request, 'wb_place', {spell:w.spell, x:800, y:470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await expect.poll(() => page.evaluate(() => !!window.wbTowerScene)).toBe(true);
  const px = await page.evaluate(async () => { const T = await import('/js/hodge.js'), {S} = await import('/js/play/state.js'); const f = T.drawTower(S.tw.id, S.tw.floors, S.tw.look.school).floors[0], h = window.wbTowerHits()[0], c = document.querySelector('#frame').getBoundingClientRect().width/1600; return h.h*c/(f.y1 - f.y0); });
  if (info.project.name === 'phone') expect(px).toBeLessThan(2.3); else expect(px).toBeGreaterThan(2.3);
});

test('the sea pattern repeats with no seam, so it can fill any screen', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/art.html');
  const jump = await page.evaluate(async () => {
    const c = (await import('/js/pixelmap.js')).seaTile(), N = c.width, d = c.getContext('2d').getImageData(0, 0, N, N).data, at = (x, y) => d[(y*N + x)*4 + 2];
    const step = (x0, x1) => { let s = 0; for (let y = 0; y < N; y++) s += Math.abs(at(x0, y) - at(x1, y)); return s/N; };
    let inside = 0; for (let x = 0; x < N - 1; x++) inside = Math.max(inside, step(x, x + 1));
    return {edge:step(N - 1, 0), inside};
  });
  expect(jump.edge).toBeLessThanOrEqual(jump.inside*1.2);
});

test('a band on the map stands clear of the towers and of its neighbours', async ({page, request}) => {
  const ws = [];
  for (const [name, x, y] of [['Clearing Cass', 800, 500], ['Clearing Col', 640, 560], ['Clearing Cy', 760, 660]]){ const w = await makeWizard(request, name); await call(request, 'wb_place', {spell:w.spell, x, y}); ws.push(w); }
  for (const w of ws.slice(0, 2)) await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) select 'knights', now() - interval '1 minute', now() + interval '20 minutes', array[$1::uuid], t.x, t.y from wb.towers t where t.wizard_id = $1`, [w.id]);
  await asWizard(page, ws[0].spell);
  await page.goto('/play/?db=local');
  await expect.poll(() => page.evaluate(() => !!window.wbTowerScene)).toBe(true);
  await nav(page, 'map');
  await expect.poll(() => page.evaluate(() => ((window.wbMap || {}).bands || []).length)).toBe(2);
  const {bands, marks} = await page.evaluate(() => ({bands:window.wbMap.bands.map(b => [b.x - 80, b.y + 30]), marks:window.wbMap.marks.map(m => [m.x, m.top, m.y])}));
  for (const [x, y] of bands) for (const [mx, top, my] of marks) expect(Math.abs(x - mx) > 50 || y < top || y - 50 > my, `band ${x},${y} on tower ${mx},${my}`).toBe(true);
  expect(Math.hypot(bands[0][0] - bands[1][0], bands[0][1] - bands[1][1])).toBeGreaterThan(40);
});
