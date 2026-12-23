// The Odd Things shop in the browser: decorate your tower, then visit a neighbour to play a prank
// and send a gift. Every decoration and prank draws cleanly.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, pick } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

async function placed(request, name, x, y){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  await sql(`update wb.towers set odd = 200 where wizard_id = $1`, [w.id]);
  return w;
}

test('buy a decoration, then visit a neighbour to play a prank and send a gift', async ({page, request}) => {
  const next = await placed(request, 'Pranked Pat', 930, 470);
  const w = await placed(request, 'Shopping Sam', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const lane = page.locator('#lane-odd');
  await expect(lane).toBeVisible();
  await expect(page.locator('#ln-odd')).toContainText('200 Odd Things');
  await pick(lane.locator('button', {hasText: 'Gargoyle'}));
  await expect(lane.locator('button', {hasText: 'Gargoyle'})).toContainText('On your tower.');
  expect((await sql(`select key from wb.decor where wizard_id = $1`, [w.id])).map(r => r.key)).toEqual(['gargoyle']);
  // pranks and gifts only show when visiting
  await expect(lane.locator('[data-shelf="prank"]')).toHaveCount(0);
  await page.evaluate(id => window.wbWatch(id), next.id);
  await expect(lane.locator('[data-shelf="prank"]')).toBeVisible();
  // the Joke Shop's pranks wait until there is one in your own tower
  await expect(lane.locator('button', {hasText: 'Googly Eyes'})).toContainText('Needs a Joke Shop in your tower.');
  await expect(lane.locator('button', {hasText: 'Googly Eyes'})).toBeDisabled();
  await pick(lane.locator('button', {hasText: 'Goose Visit'}));
  await expect(page.locator('#odd-pranked')).toContainText('A prank from Shopping Sam: Goose Visit.');
  await expect(page.locator('#odd-note')).toContainText('played your prank for today');
  await expect(lane.locator('[data-shelf="prank"] button').first()).toBeDisabled();
  await pick(lane.locator('button', {hasText: 'Barrel of Moonlight'}));
  await expect.poll(async () => (await sql(`select count(*)::int as n from wb.sent_items where to_id = $1`, [next.id]))[0].n).toBe(2);
});

test('the No Pranks gnome in Settings keeps pranks away, but not gifts', async ({page, request}) => {
  const next = await placed(request, 'Gnomish Gil', 930, 470);
  await call(request, 'wb_prefs', {spell: next.spell, no_pranks: true});
  const w = await placed(request, 'Hopeful Hal', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.evaluate(id => window.wbWatch(id), next.id);
  await expect(page.locator('#odd-note')).toContainText('No Pranks gnome stands guard');
  await expect(page.locator('#lane-odd [data-shelf="prank"] button').first()).toBeDisabled();
  await expect(page.locator('#lane-odd [data-shelf="gift"] button').first()).toBeEnabled();
});

test('every decoration and every prank draws cleanly', async ({page, request}) => {
  const w = await placed(request, 'Drawing Dee', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const bad = await page.evaluate(async () => {
    const d = {...await import('/js/decor.js'), ...await import('/js/pranks.js')}, out = [];
    const X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js'), PF = await import('/js/play/pixelfloor.js');
    const P = () => ({layer: new X.Layer(300, 500), static: new X.Layer(300, 500), lights: [], post: [], scale: 3, k: 2, w: 300, h: 500, bloomK: .45});
    const c2 = document.createElement('canvas').getContext('2d'), run = (f, ...a) => { const p = P(); f(p, ...a); for (const g of p.post) g(c2, 3); };

    const floors = [0, 1, 2, 3].map(i => ({idx: i, kind: i ? 'library' : 'hearth', staff: 4}));
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'};
    try { run(PT.drawPixelTower, 1, .016, {id: 'x', look, floors, decor: d.DECOR, pranks: d.PRANK_ART.map(a => ({art: a}))}); } catch (e){ out.push(e.message); }
    for (const k of d.DECOR) try { run(PT.drawPixelTower, 2, .016, {id: 'x', look, floors: floors.slice(0, 1), decor: [k], pranks: []}); } catch (e){ out.push(`${k}: ${e.message}`); }
    for (const a of d.PRANK_ART) try { run(PT.drawPixelTower, 3, .016, {id: 'x', look, floors: floors.slice(0, 2), decor: [], pranks: [{art: a}]}); } catch (e){ out.push(`${a}: ${e.message}`); }
    // and they really show: a plain tower and a decorated, pranked one draw differently
    const sum = (decor, pranks) => { const p = P(); PT.drawPixelTower(p, 4, .016, {id: 'x', look, floors, decor, pranks}); const d = p.layer.x.getImageData(0, 0, 300, 500).data; let h = 0; for (let i = 0; i < d.length; i += 3) h = (h*31 + d[i]) >>> 0; return h; };
    if (sum([], []) === sum(['bunting', 'balloon'], [])) out.push('decorations drew nothing');
    if (sum([], []) === sum([], [{art: 'pink'}])) out.push('pink walls drew nothing');
    return out;
  });
  expect(bad).toEqual([]);
  // the server's list and the art's list agree
  const keys = (await sql(`select key from wb.shop_items where kind = 'decoration' order by key`)).map(r => r.key);
  const arts = (await sql(`select distinct effect->>'art' as a from wb.shop_items where effect ? 'art' order by 1`)).map(r => r.a);
  const lists = await page.evaluate(async () => { const d = await import('/js/decor.js'), p = await import('/js/pranks.js'); return {decor: d.DECOR, art: p.PRANK_ART}; });
  for (const k of keys) expect(lists.decor).toContain(k);
  expect(lists.decor).toContain('fern');
  for (const a of arts) expect(lists.art).toContain(a);
});

// a goose prank is a pixel sprite on the ground in front of the wizard: drawn after the wizard,
// feet a step lower, never behind them
test('the prank goose waddles in front of the wizard, not under them', async ({page, request}) => {
  const w = await placed(request, 'Goosed Gil', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const got = await page.evaluate(async () => {
    const X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js');
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'};
    const floors = [0, 1].map(i => ({idx: i, kind: i ? 'library' : 'hearth', staff: 4}));
    const p = {layer: new X.Layer(300, 500), static: new X.Layer(300, 500), lights: [], post: [], scale: 3, k: 2, w: 300, h: 500, bloomK: .45};
    const calls = [], spr = p.layer.spr.bind(p.layer);
    p.layer.spr = (n, x, y, o) => { calls.push({n, y}); return spr(n, x, y, o); };
    // at t = 0 the goose is right by the door, where the wizard stands
    PT.drawPixelTower(p, 0, .016, {id: 'x', look, floors, decor: [], pranks: [{art: 'goose'}]});
    const wiz = calls.filter(c => c.n.startsWith('wiz_')), goose = calls.filter(c => c.n.startsWith('goose_'));
    return {wiz: wiz.length, goose: goose.length, after: calls.indexOf(goose[0]) > calls.indexOf(wiz[wiz.length - 1]),
      lower: goose[0] && goose[0].y > wiz[0].y, scene: window.wbTowerScene.goose};
  });
  expect(got.wiz).toBeGreaterThan(0);
  expect(got.goose).toBe(1);
  expect(got.after).toBe(true);
  expect(got.lower).toBe(true);
  expect(got.scene).toBeTruthy();
});

// no moonwalking: going right the goose's head is on its right, and going left on its left
test('the prank goose faces the way it walks', async ({page, request}) => {
  const w = await placed(request, 'Forward Fen', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const seen = await page.evaluate(async () => {
    const X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js'), F = await import('/js/figures.js');
    const T = {cx: 50, floors: [{x0: 25, x1: 75}]}, out = [];
    for (const t of [0.5, 2, 10, 12, 20]) for (const frame of [0, 1]){
      const g = {...PT.goosePath(T, 0, 60, t), frame}, L = new X.Layer(200, 80);
      F.drawGoose(L, 100, 60, g);
      // the head is the topmost row of the goose; which side of the body's middle is it on?
      const d = L.x.getImageData(0, 0, 200, 80).data; let top = null, x0 = 200, x1 = 0;
      for (let y = 0; y < 80; y++) for (let x = 0; x < 200; x++) if (d[(y*200 + x)*4 + 3] > 0){ if (top === null) top = {y, xs: []}; if (y === top.y) top.xs.push(x); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      const head = top.xs.reduce((a, b) => a + b, 0)/top.xs.length;
      out.push({t, frame, dir: g.dir, side: Math.sign(head - (x0 + x1)/2)});
    }
    return out;
  });
  for (const s of seen) expect(s.side, JSON.stringify(s)).toBe(s.dir);
});

// tap a visiting goose and it dances to a funky beat for a few seconds, then walks on
test('tapping the goose makes it dance to a beat', async ({page, request}) => {
  const giver = await placed(request, 'Goose Giver', 1000, 520), w = await placed(request, 'Dance Floor Dot', 800, 470);
  const r = await call(request, 'wb_shop', {spell: giver.spell, item: 'goose', tower: w.id});
  expect(r.error).toBeFalsy();
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => !!(window.wbTowerScene || {}).goose)).toBe(true);
  expect((await page.evaluate(() => window.wbTowerScene.goose)).dancing).toBeFalsy();
  // the goose's tap box is in screen (1600-wide) units; tap its middle
  const fr = await page.locator('#frame').boundingBox(), k = fr.width/1600;
  const box = await page.evaluate(() => window.wbTowerScene.goose.box);
  await page.mouse.click(fr.x + (box.x + box.w/2)*k, fr.y + (box.y + box.h/2)*k);
  await expect.poll(() => page.evaluate(() => !!window.wbTowerScene.goose.dancing)).toBe(true);
  expect(await page.evaluate(() => window.wbSound.log.filter(x => x.kind === 'burst').map(x => x.name))).toEqual(['goose_dance']);
  // it stays put while it dances (it hops and turns), and the tower view stays (no floor opened)
  const x0 = (await page.evaluate(() => window.wbTowerScene.goose)).x;
  await page.waitForTimeout(800);
  expect((await page.evaluate(() => window.wbTowerScene.goose)).x).toBe(x0);
  expect(await page.evaluate(() => window.wbTowerScene.goose.dancing)).toBe(true);
  // about five seconds later it's done and waddles on
  await expect.poll(() => page.evaluate(() => !!window.wbTowerScene.goose.dancing), {timeout: 8000}).toBe(false);
});

// the Rainbow Flag flies all six stripes on the pixel tower
test('the Rainbow Flag shows its six colours on the roof', async ({page, request}) => {
  const w = await placed(request, 'Proud Pip', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&hour=12');   // noon: the plainest light for sampling colours
  await visible(page, 'tower');
  const counts = await page.evaluate(async () => {
    const d = await import('/js/decor.js'), X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js');
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'};
    const floors = [{idx: 0, kind: 'hearth', staff: 2}];   // one floor, so the flag is in sight on a phone too
    const draw = decor => { const p = {layer: new X.Layer(700, 500), static: new X.Layer(700, 500), lights: [], post: [], scale: 3, k: 2, w: 700, h: 500, bloomK: .45};
      PT.drawPixelTower(p, 1, .016, {id: 'x', look, floors, decor, pranks: []}); return p.layer.x.getImageData(0, 0, 700, 500).data; };
    // hue and saturation of a colour, 0-360 and 0-1
    const hs = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn; if (!c) return [0, 0];
      const h = mx === r ? ((g - b)/c + 6) % 6 : mx === g ? (b - r)/c + 2 : (r - g)/c + 4; return [h*60, c/mx]; };
    const want = d.RAINBOW.map(h => hs(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))[0]);
    const plain = draw([]), proud = draw(['pride_flag']), n = want.map(() => 0);
    // the pixels the flag changed, by which stripe's hue they are nearest (the light of the hour tints them)
    for (let i = 0; i < proud.length; i += 4){
      if (proud[i] === plain[i] && proud[i + 1] === plain[i + 1] && proud[i + 2] === plain[i + 2]) continue;
      const [h, s] = hs(proud[i], proud[i + 1], proud[i + 2]); if (s < .3) continue;
      const gap = want.map(x => Math.min(Math.abs(h - x), 360 - Math.abs(h - x))); n[gap.indexOf(Math.min(...gap))]++;
    }
    return n;
  });
  expect(counts).toHaveLength(6);
  for (const n of counts) expect(n).toBeGreaterThan(20);
});

// decorations cost a lot, so each one has to show: on its own, and still when a tower has them all
test('every decoration is easy to see, alone and on a fully decorated tower', async ({page, request}) => {
  const w = await placed(request, 'Lavish Lou', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&hour=12');
  await visible(page, 'tower');
  const got = await page.evaluate(async () => {
    const d = await import('/js/decor.js'), X = await import('/js/pixel.js'), H = await import('/js/hodge.js');
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'}, W = 400, HT = 420;
    // the real tower, drawn with room for everything whatever the size of the screen
    const T = H.drawTower('x', ['hearth', 'kitchen', 'library', 'garden', 'dormitory'].map((kind, idx) => ({idx, kind})), 'fire');
    const pic = document.createElement('canvas'); pic.width = T.w; pic.height = T.h; pic.getContext('2d').putImageData(new ImageData(T.pix.d, T.w, T.h), 0, 0);
    const ox = W/2 - T.cx, oy = HT - 20 - T.ground;
    const g = {floors: T.floors.map(f => ({...f, x0: f.x0 + ox, x1: f.x1 + ox, y0: f.y0 + oy, y1: f.y1 + oy, windows: f.windows.map(w => ({...w, x: w.x + ox, y: w.y + oy}))})),
      cx: W/2, ground: HT - 20, tip: {x: T.roofTip.x + ox, y: T.roofTip.y + oy}, look, m: 600};
    const draw = decor => { const L = new X.Layer(W, HT); L.x.drawImage(pic, ox, oy); d.drawDecor(L, decor, 1, g); return L.x.getImageData(0, 0, W, HT).data; };
    const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++; return n; };
    const plain = draw([]), all = draw(d.DECOR), out = {};
    for (const k of d.DECOR) out[k] = {alone: changed(draw([k]), plain), among: changed(draw(d.DECOR.filter(x => x !== k)), all)};
    return out;
  });
  for (const [k, n] of Object.entries(got)){
    expect(n.alone, `${k} on its own`).toBeGreaterThan(150);
    expect(n.among, `${k} among all the others`).toBeGreaterThan(80);
  }
});

// each weathervane is its own creature, and buying a second doesn't hide the first
test('all the weathervanes you own turn on the roof', async ({page, request}) => {
  const w = await placed(request, 'Breezy Bo', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const got = await page.evaluate(async () => {
    const d = await import('/js/decor.js'), X = await import('/js/pixel.js');
    const at = X.sprite, seen = keys => { const L = new X.Layer(300, 400), drawn = [];
      const real = L.x.drawImage.bind(L.x); L.x.drawImage = (im, sx, sy, ...r) => { drawn.push(`${sx},${sy}`); return real(im, sx, sy, ...r); };
      const f = {idx: 0, kind: 'hearth', x0: 125, x1: 175, y0: 320, y1: 354, windows: [], ex: []};
      d.drawDecor(L, keys, 1, {floors: [f], cx: 150, ground: 354, tip: {x: 156, y: 278}, look: {school: 'fire'}, m: 0});
      return ['vane_rooster', 'vane_dragon', 'vane_fish'].filter(k => { const s = at(`dec_${k}`); return s && drawn.includes(`${s.x},${s.y}`); }); };
    return {dragon: seen(['vane_dragon']), fish: seen(['vane_fish']), all: seen(['vane_fish', 'vane_rooster', 'vane_dragon']),
      room: [d.decorHeadroom([]), d.decorHeadroom(['vane_dragon']), d.decorHeadroom(['vane_dragon', 'vane_fish'])]};
  });
  expect(got.dragon).toEqual(['vane_dragon']);
  expect(got.fish).toEqual(['vane_fish']);
  expect(got.all).toEqual(['vane_rooster', 'vane_dragon', 'vane_fish']);
  // the tower scrolls further up for a taller mast
  expect(got.room[0]).toBe(0);
  expect(got.room[1]).toBeGreaterThan(30);
  expect(got.room[2]).toBeGreaterThan(got.room[1]);
});

// after dark the lanterns, fairy lights and stained glass are brighter than the night around them
test('the lights on a tower glow at night', async ({page, request}) => {
  const w = await placed(request, 'Glowing Glyn', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&hour=23');
  await visible(page, 'tower');
  const got = await page.evaluate(async () => {
    const d = await import('/js/decor.js'), X = await import('/js/pixel.js');
    const f = i => ({idx: i, kind: i ? 'library' : 'hearth', x0: 125, x1: 175, y0: 320 - i*34, y1: 354 - i*34, windows: [{x: 163, y: 335 - i*34, w: 8, h: 12}], ex: []});
    const g = {floors: [f(0), f(1), f(2)], cx: 150, ground: 354, tip: {x: 156, y: 210}, look: {school: 'fire'}, m: 0};
    const light = (k, dark) => { const L = new X.Layer(300, 400); L.rect(0, 0, 300, 400, '#101028'); d.drawDecorLights(L, [k], 1, g, dark);
      const p = L.x.getImageData(0, 0, 300, 400).data; let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i] + p[i + 1] + p[i + 2] > 240) n++; return n; };
    return Object.fromEntries(['lanterns', 'fairy_lights', 'stained_glass', 'clock', 'ivy'].map(k => [k, [light(k, 0), light(k, 1)]]));
  });
  for (const k of ['lanterns', 'fairy_lights', 'stained_glass', 'clock']){ expect(got[k][0], k).toBe(0); expect(got[k][1], k).toBeGreaterThan(60); }
  expect(got.ivy).toEqual([0, 0]);
});

// a prank is a joke somebody paid for: each one has to show, by day, on a small tower and a tall one
test('every prank is easy to see', async ({page, request}) => {
  const w = await placed(request, 'Prankable Pru', 800, 470);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&hour=12');
  await visible(page, 'tower');
  const got = await page.evaluate(async () => {
    const P = await import('/js/pranks.js'), X = await import('/js/pixel.js'), H = await import('/js/hodge.js');
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'}, W = 400, HT = 460, out = {};
    for (const kinds of [['hearth'], ['hearth', 'kitchen', 'library', 'garden', 'dormitory']]){
      const T = H.drawTower('x', kinds.map((kind, idx) => ({idx, kind})), 'fire');
      const pic = document.createElement('canvas'); pic.width = T.w; pic.height = T.h; pic.getContext('2d').putImageData(new ImageData(T.pix.d, T.w, T.h), 0, 0);
      const ox = W/2 - T.cx, oy = HT - 20 - T.ground;
      const g = {floors: T.floors.map(f => ({...f, x0: f.x0 + ox, x1: f.x1 + ox, y0: f.y0 + oy, y1: f.y1 + oy, windows: f.windows.map(w => ({...w, x: w.x + ox, y: w.y + oy}))})),
        cx: W/2, ground: HT - 20, tip: {x: T.roofTip.x + ox, y: T.roofTip.y + oy}, look, m: 600, roof: true};
      const draw = arts => { const L = new X.Layer(W, HT), s = new Set(arts); L.x.drawImage(s.has('pink') ? P.pinkTower(pic, T) : pic, ox, oy); P.drawPranks(L, s, 1.3, g); P.drawPranksFront(L, s, 1.3, g); return L.x.getImageData(0, 0, W, HT).data; };
      const plain = draw([]);
      // the goose is drawn with the wizard (its own tests are above)
      for (const a of P.PRANK_ART.filter(a => a !== 'goose')){ const d = draw([a]); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] !== plain[i] || d[i + 1] !== plain[i + 1] || d[i + 2] !== plain[i + 2] || d[i + 3] !== plain[i + 3]) n++; out[`${a} on ${kinds.length}`] = n; }
    }
    return {out, room: [P.prankHeadroom(new Set()), P.prankHeadroom(new Set(['hat']))]};
  });
  for (const [k, n] of Object.entries(got.out)) expect(n, k).toBeGreaterThan(150);
  // the tower scrolls further up for the enormous hat
  expect(got.room[0]).toBe(0);
  expect(got.room[1]).toBeGreaterThan(50);
});
