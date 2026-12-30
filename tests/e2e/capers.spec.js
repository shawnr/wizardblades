// Tap a prank and it does something (js/capers.js): each one answers a real tap, draws cleanly to the end with
// all its second tricks, and leaves the prank, the rooms and the rest of the tower as they were.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.describe.configure({mode: 'serial'});
// give the tower's frame a size on a page with no tower open, so all of it lands on the test's own 420 by 520 canvas
test.beforeEach(({page}) => page.addInitScript(() => { window.hang = () => { const f = document.getElementById('frame'); f.classList.remove('hidden'); document.body.appendChild(f); f.style.cssText = 'position:fixed;left:0;top:0;width:630px;height:780px;display:block'; }; }));
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); });

const FLOORS = ['kitchen', 'library'];
async function pranked(page, request, name, items){
  const w = await makeWizard(request, name), from = await makeWizard(request, `${name} Rival`);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  for (const [i, k] of FLOORS.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  for (const k of items) await sql(`insert into wb.sent_items (from_id, to_id, item, until) values ($1, $2, $3, now() + interval '1 day')`, [from.id, w.id, k]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerScene?.decor || []).length)).toBeGreaterThan(0);
}
const spotsOf = (page, key) => page.evaluate(k => window.wbTowerScene.decor.filter(s => s.key === k), key);
const doing = (page, key) => page.evaluate(async k => { const a = (await import('/js/antics.js')).act(k); return a && a.n; }, key);
const floor = page => page.evaluate(async () => (await import('/js/play/state.js')).S.floorIdx);
async function tapAt(page, x, y){ const r = await page.locator('#frame').boundingBox(); await page.mouse.click(r.x + x, r.y + y); }

test('pranks on a real tower answer a tap with their own sound, and the rooms still open', async ({page, request}) => {
  await pranked(page, request, 'Jolly Jo', ['portrait', 'frogs', 'glitter']);
  for (const key of ['p_moustache', 'p_frogs']){
    const s = (await spotsOf(page, key))[0]; expect(await doing(page, key)).toBeNull();
    await tapAt(page, s.x + s.w/2, s.y + s.h/2); expect(await doing(page, key)).toBe(1);
  }
  // glitter fills the air: a tap on open sky finds it. The panel, the name chip, the clock and a Big Bad's sign cover some of the sky, more
  // or less of it by screen, font and name, so look for a clear bit
  const {x, y} = await page.evaluate(async () => {
    const {tapOn} = await import('/js/play/pixeltower.js'), f = document.getElementById('frame'), r = f.getBoundingClientRect(), g = window.wbTowerScene.decor.find(s => s.key === 'p_glitter'), u = r.width/1600, walls = window.wbTowerHits().map(h => ({idx: h.idx, x: h.x*u, y: h.y*u, w: h.w*u, h: h.h*u}));
    const what = (x, y) => { const e = document.elementFromPoint(r.left + x, r.top + y); return e && e.closest('button, .siege-hud, .replay-card') ? 'button' : f.contains(e) ? (tapOn(x, y, walls)?.decor?.key || 'room') : e?.id || e?.className; };
    for (let y = g.y + g.h*.3; y < g.y + g.h; y += 6) for (let x = Math.max(8, g.x + 4); x < Math.min(r.width - 8, g.x + g.w); x += 6) if ([-3, 0, 3].every(d => what(x + d, y + d) === 'p_glitter')) return {x, y};
    return {};
  });
  expect(x, 'some open sky to tap').toBeTruthy();
  await tapAt(page, x, y); expect(await doing(page, 'p_glitter')).toBe(1);
  expect(await page.evaluate(() => window.wbSound.log.map(l => l.name).filter(n => /^prk_/.test(n)))).toEqual(['prk_moustache', 'prk_frogs', 'prk_glitter']);
  expect(await floor(page)).toBeNull();
  // the air comes last: a wall under it opens its room
  const u = (await page.locator('#frame').boundingBox()).width/1600, h = (await page.evaluate(() => window.wbTowerHits())).find(h => h.idx === 2);
  await tapAt(page, (h.x + h.w*.25)*u, (h.y + h.h*.5)*u); expect(await floor(page)).toBe(2);
});

test('every prank draws cleanly from the tap to the end, second tricks and all', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/?db=local');
  const got = await page.evaluate(async () => {
    const A = await import('/js/antics.js'), K = await import('/js/pranks.js'), X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js'), out = {errors: [], still: [], words: new Set()};
    await X.loadAtlas(); hang();
    const c = document.createElement('canvas').getContext('2d'), look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'}, floors = [0, 1, 2].map(i => ({idx: i, kind: i ? 'library' : 'hearth', staff: 4}));
    const p = {layer: new X.Layer(420, 520), static: new X.Layer(420, 520), scale: 3, k: 2, w: 420, h: 520}, arts = K.PRANK_ART.filter(a => a !== 'goose');
    let t = 1;
    const draw = (list, id = 'capers') => { p.lights = []; p.post = []; p.layer.clear(); PT.drawPixelTower(p, t, 0, {id, look, floors, decor: [], pranks: list.map(art => ({art}))}); for (const s of A.says) out.words.add(s.text); for (const f of p.post) f(c, 3); if (p.layer.x.globalAlpha !== 1 || p.layer.x.globalCompositeOperation !== 'source-over') throw new Error('left the brush dirty'); };
    const sum = () => { const d = p.layer.x.getImageData(0, 0, 420, 520).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h*31 + d[i]) >>> 0; return h; };
    if (Object.keys(A.LIFE).filter(k => k.startsWith('p_')).sort().join() !== arts.map(a => 'p_' + a).sort().join()) out.errors.push('the capers and the pranks are not the same list');
    for (const art of arts){ const key = 'p_' + art;
      try {
        // each trick up to the fifth tap, alone; and once with every prank at once
        for (let n = 1; n <= 6; n++){
          const set = n < 6 ? [art] : arts; draw(set); const s = A.spots.find(s => s.key === key), t0 = t, busy = [], quiet = [];
          if (!A.poke(key, {...s, x: s.x + s.w/2, y: s.y + s.h/2, echo: true})) out.errors.push(`${key} did not answer`);
          for (let q = .05; q < A.LIFE[key]; q += n === 1 ? .11 : .31){ t = t0 + q; draw(set); if (n === 1) busy.push(sum()); }
          if (n === 1){ for (let q = .05; q < A.LIFE[key]; q += .11){ t = t0 + q; draw(set, 'quiet'); quiet.push(sum()); } if (busy.filter((b, i) => b !== quiet[i]).length < busy.length/2) out.still.push(key); t = t0; draw(set); }
          A.count[key] = n; t = t0 + 12; draw(set); if (A.busy()) out.errors.push(`${key} never settles`);
        }
      } catch (e){ out.errors.push(`${key}: ${e.message}`); }
    }
    return {...out, words: [...out.words]};
  });
  expect(got.errors).toEqual([]);
  expect(got.still).toEqual([]);     // each one changes the picture
  for (const w of ['Pffffbbbt!', 'Pardon!', 'Do you mind?', 'Coo.', 'Squeak!', 'Wheee!', 'Again!', 'Rude.', 'Come back!', 'Rather dashing.', 'BOO!', 'I am so sorry.', 'Tee hee!', 'Got you!', 'Surprise!', 'BIT!']) expect(got.words).toContain(w);
});

test('a new coat of paint covers the pink tower, then the pink comes back', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/?db=local');
  const got = await page.evaluate(async () => {
    const A = await import('/js/antics.js'), X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js');
    await X.loadAtlas(); hang();
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'}, floors = [0, 1, 2].map(i => ({idx: i, kind: i ? 'library' : 'hearth', staff: 4}));
    const p = {layer: new X.Layer(420, 520), static: new X.Layer(420, 520), scale: 3, k: 2, w: 420, h: 520}; let t = 1;
    // how much of the picture is pink
    const draw = () => { p.lights = []; p.post = []; p.layer.clear(); PT.drawPixelTower(p, t, 0, {id: 'paint', look, floors, decor: [], pranks: [{art: 'pink'}]}); const d = p.layer.x.getImageData(0, 0, 420, 520).data; let pink = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > d[i + 1] + 60 && d[i + 2] > d[i + 1] + 30) pink++; return pink; };
    const before = draw(); A.poke('p_pink'); t += 3; const mint = draw(); t += 6; const after = draw(); return {before, mint, after};
  });
  expect(got.before).toBeGreaterThan(2000);
  expect(got.mint).toBeLessThan(got.before*.2);
  expect(Math.abs(got.after - got.before)).toBeLessThan(got.before*.05);
});

test('less motion: a tapped prank gives sparkles and its sound', async ({page, request}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await pranked(page, request, 'Calm Cam', ['frogs']);
  const [s] = await spotsOf(page, 'p_frogs'); await tapAt(page, s.x + s.w/2, s.y + s.h/2);
  expect(await page.evaluate(() => window.wbSound.log.map(l => l.name))).toContain('prk_frogs');
  expect(await doing(page, 'p_frogs')).toBeNull();
});
