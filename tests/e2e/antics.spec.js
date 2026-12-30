// Tap a decoration and it does something (js/antics.js): every one of them answers, draws cleanly all the way
// through, and makes its own quiet sound. Rooms still open, by their walls and now by their names too.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames } from './util.js';

test.describe.configure({mode: 'serial'});
// give the tower's frame a size on a page with no tower open, so all of it lands on the test's own 420 by 520 canvas
test.beforeEach(({page}) => page.addInitScript(() => { window.hang = () => { const f = document.getElementById('frame'); f.classList.remove('hidden'); document.body.appendChild(f); f.style.cssText = 'position:fixed;left:0;top:0;width:630px;height:780px;display:block'; }; }));
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); });

const FLOORS = ['kitchen', 'library'];
async function decorated(page, request, name, keys){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  for (const [i, k] of FLOORS.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  for (const k of keys) await sql(`insert into wb.decor (wizard_id, key) values ($1, $2)`, [w.id, k]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerScene?.decor || []).length)).toBeGreaterThan(0);
  return w;
}
const scene = page => page.evaluate(() => window.wbTowerScene);
const doing = (page, key) => page.evaluate(async k => { const a = (await import('/js/antics.js')).act(k); return a && {n: a.n, p: a.p}; }, key);
const asked = page => page.evaluate(() => window.wbSound.log.filter(x => x.kind === 'sfx').map(x => x.name));
async function tapAt(page, x, y){ const r = await page.locator('#frame').boundingBox(); await page.mouse.click(r.x + x, r.y + y); }
async function tapDecor(page, key, extra = null){
  const s = (await scene(page)).decor.find(s => s.key === key && (!extra || s[extra])); expect(s, key).toBeTruthy();
  await tapAt(page, s.x + s.w/2, s.y + s.h/2); return s;
}

test('tapping a decoration sets it off with its own sound, and leaves the tower view up', async ({page, request}) => {
  await decorated(page, request, 'Tappy Tam', ['topiary', 'statue', 'bunting']);
  for (const key of ['topiary', 'statue', 'bunting']){
    expect(await doing(page, key)).toBeNull();
    await tapDecor(page, key);
    expect(await doing(page, key)).toMatchObject({n: 1});
  }
  expect((await asked(page)).filter(n => n.startsWith('dec_'))).toEqual(['dec_topiary', 'dec_statue', 'dec_bunting_0']);
  expect(await page.evaluate(async () => (await import('/js/play/state.js')).S.floorIdx)).toBeNull();
  // and then it settles down again
  await expect.poll(() => doing(page, 'bunting'), {timeout: 8000}).toBeNull();
});

test('a room opens from its name beside the tower, and from a bare piece of its wall', async ({page, request}) => {
  await decorated(page, request, 'Roomy Ro', ['fairy_lights']);
  const floor = () => page.evaluate(async () => (await import('/js/play/state.js')).S.floorIdx);
  for (const idx of [1, 0]){
    const sign = (await scene(page)).signs.find(s => s.idx === idx);
    await tapAt(page, sign.x + sign.w/2, sign.y + sign.h/2);
    expect(await floor()).toBe(idx);
    await page.evaluate(async () => { const {S} = await import('/js/play/state.js'); S.floorIdx = null; (await import('/js/play/tower.js')).renderTower(); });
    await expect.poll(() => page.evaluate(() => window.wbTowerScene.signs.length)).toBe(3);
    await frames(page, 3);
  }
  const u = (await page.locator('#frame').boundingBox()).width/1600, h = (await page.evaluate(() => window.wbTowerHits())).find(h => h.idx === 1);
  await tapAt(page, (h.x + h.w/2)*u, (h.y + h.h*.6)*u);
  expect(await floor()).toBe(1);
});

test('every decoration draws cleanly from the tap to the end, second tricks and all', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/?db=local');
  const got = await page.evaluate(async () => {
    const A = await import('/js/antics.js'), D = await import('/js/decor.js'), X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js'), out = {errors: [], still: [], words: new Set()};
    await X.loadAtlas(); hang();
    const c = document.createElement('canvas').getContext('2d'), look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'}, floors = [0, 1, 2, 3].map(i => ({idx: i, kind: i ? 'library' : 'hearth', staff: 4}));
    const p = {layer: new X.Layer(420, 520), static: new X.Layer(420, 520), scale: 3, k: 2, w: 420, h: 520};
    let t = 1;
    const draw = (decor, id = 'antics') => { p.lights = []; p.post = []; p.layer.clear(); PT.drawPixelTower(p, t, 0, {id, look, floors, decor, pranks: []}); for (const s of A.says) out.words.add(s.text); for (const f of p.post) f(c, 3); };
    const sum = () => { const d = p.layer.x.getImageData(0, 0, 420, 520).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h*31 + d[i]) >>> 0; return h; };
    if (Object.keys(A.LIFE).filter(k => !k.startsWith('p_')).sort().join() !== [...D.DECOR].sort().join()) out.errors.push('the antics and the decorations are not the same list');
    for (const key of D.DECOR) for (const set of [[key], D.DECOR]) for (let n = 0; n < (set.length > 1 ? 4 : 1); n++){
      try {
        draw(set); const s = A.spots.filter(s => s.key === key && !s.water)[0] || A.spots.find(s => s.key === key);
        const t0 = t; if (!A.poke(key, {...s, x: s.x + 2, y: s.y + 2, echo: true})) out.errors.push(`${key} did not answer`);
        const busy = [], quiet = [];
        for (let q = .1; q < A.LIFE[key]; q += .37){ t = t0 + q; draw(set); if (set.length === 1) busy.push(sum()); }
        // the same moments on a tower nobody tapped: the picture has to differ
        if (set.length === 1){ for (let q = .1; q < A.LIFE[key]; q += .37){ t = t0 + q; draw(set, 'quiet'); quiet.push(sum()); } if (busy.every((b, i) => b === quiet[i])) out.still.push(key); }
        t = t0 + 12; draw(set); if (A.busy()) out.errors.push(`${key} never settles`);
      } catch (e){ out.errors.push(`${key}: ${e.message}`); }
    }
    return {...out, words: [...out.words]};
  });
  expect(got.errors).toEqual([]);
  expect(got.still).toEqual([]);     // each one changes the picture
  for (const w of ['Cock-a-doodle-doo!', 'Oh! An egg.', 'Cuckoo!', 'Quack!', 'Coo.', 'Hic!', 'Higher!']) expect(got.words).toContain(w);
});

test('they notice each other: the hedge dragon answers the brass one, and the gargoyle scores', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/?db=local');
  const got = await page.evaluate(async () => {
    const A = await import('/js/antics.js'), D = await import('/js/decor.js'), X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js'), out = {};
    await X.loadAtlas(); hang();
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'}, floors = [0, 1, 2].map(i => ({idx: i, kind: i ? 'library' : 'hearth', staff: 4}));
    const p = {layer: new X.Layer(420, 520), static: new X.Layer(420, 520), scale: 3, k: 2, w: 420, h: 520};
    let t = 1; const draw = (id, decor) => { p.lights = []; p.post = []; PT.drawPixelTower(p, t, 0, {id, look, floors, decor, pranks: []}); };
    draw('one', ['vane_dragon', 'topiary']); A.poke('vane_dragon'); t += 2.7; draw('one', ['vane_dragon', 'topiary']); out.answered = !!A.act('topiary');
    draw('two', ['vane_dragon', 'topiary']); out.forgot = !A.busy();   // another tower starts quiet
    draw('three', ['gargoyle', 'moat']); let scored = 0; for (let i = 0; i < 6; i++){ A.poke('moat', {dive: true}); t += 2; draw('three', ['gargoyle', 'moat']); if (A.act('gargoyle')) scored++; t += 8; draw('three', ['gargoyle', 'moat']); t += 4; draw('three', ['gargoyle', 'moat']); }
    out.scored = scored;
    // everything the shop sells, every one tapped (the fern is a gift): the whole tower goes off at once, one time
    const sold = D.DECOR.filter(k => k !== 'fern');
    draw('four', sold); for (const k of sold) A.poke(k); t += 10; draw('four', sold); let most = 0;
    for (let i = 0; i < 40; i++){ t += .1; draw('four', sold); most = Math.max(most, sold.filter(k => A.act(k)).length); }
    out.most = most; for (const k of sold) A.poke(k); t += 12; draw('four', sold); let again = 0; for (let i = 0; i < 40; i++){ t += .1; draw('four', sold); again = Math.max(again, sold.filter(k => A.act(k)).length); }
    out.again = again;
    return out;
  });
  expect(got.answered).toBe(true);
  expect(got.forgot).toBe(true);
  expect(got.scored).toBe(2);
  expect(got.most).toBeGreaterThan(12);
  expect(got.again).toBeLessThan(4);
});

test('a device that asks for less motion gets sparkles and the sound', async ({page, request}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await decorated(page, request, 'Steady Sten', ['topiary']);
  await tapDecor(page, 'topiary');
  expect(await asked(page)).toContain('dec_topiary');
  expect(await doing(page, 'topiary')).toBeNull();
});

test('decoration and prank sounds are quieter than a laid stone', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/?db=local');
  const loud = await page.evaluate(async () => {
    const {LIFE, SOUNDS: DEC} = await import('/js/antics.js'), {SOUNDS: PRK} = await import('/js/capers.js'), SOUNDS = [...DEC, ...PRK], ctx = new OfflineAudioContext(1, 1, 32000), out = {};
    for (const name of ['tap_stone', ...SOUNDS]){
      const r = await fetch(`/audio/sfx/${name}.mp3`); if (!r.ok){ out[name] = 'missing'; continue; }
      const d = (await ctx.decodeAudioData(await r.arrayBuffer())).getChannelData(0), n = 8000; let most = 0;
      for (let i = 0; i < Math.max(1, d.length - n); i += 2000){ let s = 0; for (let j = i; j < Math.min(d.length, i + n); j++) s += d[j]**2; most = Math.max(most, Math.sqrt(s/n)); }
      out[name] = most;
    }
    return {out, kinds: Object.keys(LIFE).length};
  });
  const {tap_stone, ...rest} = loud.out;
  expect(Object.keys(rest).length).toBeGreaterThan(loud.kinds);
  for (const [name, v] of Object.entries(rest)) expect(v, name).toBeLessThan(tap_stone);
});

test('a full set on a real tower: rooms still open from their names', async ({page, request}, info) => {
  const {DECOR} = {DECOR: Object.keys((await (await request.get('/js/antics.js')).text()).match(/LIFE = \{([^}]+)\}/)[1].split(',').reduce((o, p) => ({...o, [p.split(':')[0].trim()]: 1}), {}))};
  expect(DECOR.length).toBe(21);
  await decorated(page, request, 'Fancy Fen', DECOR);
  const s = await scene(page);
  expect([...new Set(s.decor.map(d => d.key))].sort()).toEqual([...DECOR].sort());
  await tapDecor(page, 'statue'); await tapDecor(page, 'moat', 'dive');
  await page.waitForTimeout(900);
  await page.screenshot({path: info.outputPath('full-set.png')});
  const sign = s.signs.find(x => x.idx === 2);
  await tapAt(page, sign.x + sign.w/2, sign.y + sign.h/2);
  expect(await page.evaluate(async () => (await import('/js/play/state.js')).S.floorIdx)).toBe(2);
});
