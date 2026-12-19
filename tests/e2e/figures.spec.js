// Pixel characters (js/figures.js over the atlas): every wizard look, apprentice, minion and
// foe has its sprites, looks are stable, and a stacked wizard comes out as one whole figure.
import { test, expect } from './fixtures.js';
import { sql } from './util.js';

async function ready(page){
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/play/art.html');
  await page.waitForFunction(() => window.wbArt && (window.wbArt.ready || window.wbArt.error));
  return errors;
}

test('every wizard look, apprentice, minion and foe has its sprites', async ({page}) => {
  const errors = await ready(page);
  expect(await page.evaluate(() => window.wbArt.missing)).toEqual([]);
  // the foes the server can send are all drawn
  const keys = (await sql('select key from wb.foes order by key')).map(r => r.key);
  const drawn = await page.evaluate(async () => (await import('/js/figures.js')).FOES);
  expect(keys.filter(k => !drawn.includes(k))).toEqual([]);
  expect(errors).toEqual([]);
});

test('looks are complete and stable, and a stacked wizard is one whole figure', async ({page}) => {
  await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), { Layer } = await import('/js/pixel.js');
    const stored = {school:'seeing', hat:'wide', beard:'forked', robe:'cloak', staff:'crystal'};
    const a = F.wizardLook(stored), b = F.wizardLook({...stored});
    const odd = F.wizardLook({school:'nonsense', hat:7});
    const L = new Layer(64, 64);
    const lights = F.drawWizard(L, {...stored, skin:3, hair:1}, 32, 60);
    const shadowLights = F.drawWizard(new Layer(64, 64), {...stored, face:'shadow'}, 32, 60);
    // how tall the drawn figure is, and is it one column of pixels from hat to boots?
    const d = L.x.getImageData(0, 0, 64, 64).data, rows = [];
    for (let y = 0; y < 64; y++){ let any = false; for (let x = 0; x < 64; x++) if (d[(y*64 + x)*4 + 3]){ any = true; break; } rows.push(any); }
    const top = rows.indexOf(true), bottom = rows.lastIndexOf(true);
    const gaps = rows.slice(top, bottom + 1).filter(r => !r).length;
    const ap = F.apprenticeLook('abc'), ap2 = F.apprenticeLook('abc');
    return {a, b, odd, h: bottom - top + 1, gaps, lights: lights.length, ap, ap2,
      shadowLights: shadowLights.length, face: a.face, shadowFace: F.wizardLook({...stored, face:'shadow'}).face,
      layers: F.wizardLayers(stored, 2), shadowLayers: F.wizardLayers({...stored, face:'shadow'}, 2)};
  });
  expect(r.a).toEqual(r.b);
  expect(r.a).toMatchObject({school:'seeing', hat:'wide', beard:'forked', robe:'cloak', staff:'crystal'});
  expect(r.a.skin).toBeGreaterThanOrEqual(0); expect(r.a.skin).toBeLessThan(5);
  expect(r.a.hair).toBeGreaterThanOrEqual(0); expect(r.a.hair).toBeLessThan(5);
  expect(['fire', 'hedge', 'seeing', 'trickery', 'weather']).toContain(r.odd.school);
  expect(['cone', 'bent', 'wide', 'hood', 'crown']).toContain(r.odd.hat);
  expect(r.h).toBeGreaterThan(44);
  expect(r.gaps).toBe(0);
  // faces are lit unless the wizard picked a shadowed one, whose eyes glow
  expect(r.face).toBe('lit'); expect(r.shadowFace).toBe('shadow');
  expect(r.shadowLights).toBe(r.lights + 1);
  expect(r.ap).toEqual(r.ap2);
  expect(r.layers).toEqual(['wiz_staff_crystal', 'wiz_robe_cloak_seeing_2', expect.stringMatching(/^wiz_skin_\d$/), expect.stringMatching(/^wiz_beard_forked_\d$/), 'wiz_face', 'wiz_hat_wide_seeing']);
  expect(r.shadowLayers).toEqual(['wiz_staff_crystal', 'wiz_robe_cloak_seeing_2', expect.stringMatching(/^wiz_skin_\d$/), expect.stringMatching(/^wiz_beard_forked_\d$/), 'wiz_shade', 'wiz_hat_wide_seeing', 'wiz_eyes']);
});

test('every foe faces right unless flipped, the geese too (they were drawn facing left)', async ({page}) => {
  await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), X = await import('/js/pixel.js');
    const pic = draw => { const L = new X.Layer(80, 80); draw(L); return [...L.x.getImageData(0, 0, 80, 80).data].join(); };
    const same = (key, mirrored) => pic(L => F.drawFoe(L, key, 40, 70)) === pic(L => L.spr(`foe_${key}_0`, 40, 70, {flip: mirrored}));
    return {geese: same('geese', true), knights: same('knights', false), dragon: same('dragon', false),
      flipped: pic(L => F.drawFoe(L, 'geese', 40, 70, {flip: true})) === pic(L => L.spr('foe_geese_0', 40, 70)),
      goose: pic(L => F.drawGoose(L, 40, 70)) === pic(L => L.spr('goose_0', 40, 70, {flip: true}))};
  });
  expect(r).toEqual({geese: true, knights: true, dragon: true, flipped: true, goose: true});
});

test('attackers are shaded, both frames stand on one spot, and beasts dwarf a band', async ({page}) => {
  await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), X = await import('/js/pixel.js');
    const out = {};
    const names = [...F.FOES.map(k => `foe_${k}`), ...F.GIANTS.map(k => `giant_${k}`), 'goose'];
    for (const n of names){
      const L = new X.Layer(260, 220), feet = [];
      const tones = new Set();
      for (const f of [0, 1]){
        L.clear(); L.spr(`${n}_${f}`, 130, 200);
        const d = L.x.getImageData(0, 0, 260, 220).data;
        let bottom = 0, w0 = 260, w1 = 0, top = 220;
        for (let y = 0; y < 220; y++) for (let x = 0; x < 260; x++){
          const i = (y*260 + x)*4;
          if (d[i + 3] < 100) continue;
          tones.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
          bottom = Math.max(bottom, y); top = Math.min(top, y); w0 = Math.min(w0, x); w1 = Math.max(w1, x);
        }
        feet.push({bottom, top, w: w1 - w0 + 1});
      }
      out[n] = {tones: tones.size, feet: feet.map(f => f.bottom), h: feet[0].bottom - feet[0].top + 1, w: feet[0].w};
    }
    return out;
  });
  for (const [n, v] of Object.entries(r)){
    // shaded: light, shadow and outline, not a few flat fills
    expect(v.tones, n).toBeGreaterThanOrEqual(10);
    // a flapping wing or a hop never moves where the creature stands
    expect(Math.abs(v.feet[0] - v.feet[1]), n).toBeLessThanOrEqual(1);
    expect(v.feet[0], n).toBeGreaterThanOrEqual(198);
  }
  // one big beast is far bigger than one band member, and a giant towers over the beasts
  for (const beast of ['dragon', 'griffin', 'wyvern', 'eagle']){
    expect(r[`foe_${beast}`].h).toBeGreaterThan(r.foe_knights.h*1.5);
    expect(r[`foe_${beast}`].w).toBeGreaterThan(r.foe_knights.w*3);
  }
  for (const giant of ['newt', 'moth']) expect(r[`giant_${giant}`].h).toBeGreaterThan(r.foe_dragon.h*1.2);
});
