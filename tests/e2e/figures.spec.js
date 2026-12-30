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

test('every wizard look, apprentice, minion and foe has its sprites', {tag: '@once'}, async ({page}) => {
  const errors = await ready(page);
  expect(await page.evaluate(() => window.wbArt.missing)).toEqual([]);
  // the foes the server can send are all drawn
  const keys = (await sql('select key from wb.foes order by key')).map(r => r.key);
  const drawn = await page.evaluate(async () => (await import('/js/figures.js')).FOES);
  expect(keys.filter(k => !drawn.includes(k))).toEqual([]);
  expect(errors).toEqual([]);
});

test('looks are complete and stable, and a stacked wizard is one whole figure', {tag: '@once'}, async ({page}) => {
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

test('every foe faces right unless flipped, and a band is a crowd of different characters', {tag: '@once'}, async ({page}) => {
  await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), X = await import('/js/pixel.js');
    await Promise.all(['foes', 'beasts'].map(X.needSheet));
    const pic = draw => { const L = new X.Layer(240, 180); draw(L); return [...L.x.getImageData(0, 0, 240, 180).data].join(); };
    const same = (key, flip) => pic(L => F.drawFoe(L, key, 120, 170, {flip})) === pic(L => L.spr(`foe_${key}_0`, 120, 170, {flip}));
    const looks = {};
    for (const k of F.FOES) looks[k] = new Set([0, 1, 2].map(who => pic(L => F.drawFoe(L, k, 120, 170, {who})))).size;
    return {right: ['geese', 'knights', 'dragon'].every(k => same(k, false) && same(k, true)), looks, beasts: [...F.BEASTS],
      unknown: F.foeSprite('nobody', 4, 3), goose: pic(L => F.drawGoose(L, 40, 70)) === pic(L => L.spr('goose_0', 40, 70, {flip: true}))};
  });
  expect(r.right).toBe(true);
  expect(r.goose).toBe(true);
  expect(r.unknown).toBe('foe_geese_b_1');
  // the server and the art agree on who comes alone
  const solo = (await sql('select key from wb.foes where solo order by key')).map(x => x.key);
  expect(r.beasts.sort()).toEqual(solo);
  for (const [k, n] of Object.entries(r.looks)) expect(n, k).toBe(solo.includes(k) ? 1 : 3);
});

test('attackers are shaded, both frames stand on one spot, and beasts dwarf a band', {tag: '@once'}, async ({page}) => {
  await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), X = await import('/js/pixel.js');
    const out = {};
    // the Big Bads' sheets load when first drawn
    await Promise.all(Object.keys(X.atlasSheets()).map(X.needSheet));
    const names = [...F.FOES.flatMap(k => [0, 1, 2].map(who => F.foeSprite(k, who).replace(/_0$/, ''))), ...F.GIANTS.map(k => F.giantSprite(k, null, 0).replace(/_0$/, '')), 'goose'];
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
    // a flapping wing or a hop never moves where the creature stands (one that floats may bob)
    expect(Math.abs(v.feet[0] - v.feet[1]), n).toBeLessThanOrEqual(n.startsWith('giant_') ? 6 : 3);
    expect(v.feet[0], n).toBeGreaterThanOrEqual(198);
  }
  // one big beast is far bigger than one band member, and no Big Bad looks small beside the biggest beast
  for (const beast of ['dragon', 'griffin', 'wyvern', 'eagle']){
    expect(r[`foe_${beast}`].h).toBeGreaterThan(r.foe_knights.h*1.5);
    expect(r[`foe_${beast}`].w).toBeGreaterThan(r.foe_knights.w*2);
  }
  const giants = Object.entries(r).filter(([n]) => n.startsWith('giant_'));
  expect(giants).toHaveLength(71);
  for (const [n, g] of giants) expect(g.h*g.w, n).toBeGreaterThan(r.foe_dragon.h*r.foe_dragon.w*.7);
});

// A giant's rolled colour picks its skin: the same drawing in different paint, standing on the same spot
test('giants come in skins picked by the colour a Big Bad rolled', {tag: '@once'}, async ({page}) => {
  await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), X = await import('/js/pixel.js');
    const out = {};
    await Promise.all(Object.keys(X.atlasSheets()).map(X.needSheet));
    for (const g of F.GIANTS){
      out[g] = {};
      for (const skin of F.GIANT_SKINS[g] || ['plain']){
        const L = new X.Layer(300, 260);
        F.drawGiant(L, g, 150, 240, {skin: skin[0].toUpperCase() + skin.slice(1)});
        const d = L.x.getImageData(0, 0, 300, 260).data;
        let h = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100){ n++; h = (Math.imul(h, 31) + d[i] + d[i + 1]*3 + d[i + 2]*7) | 0; }
        out[g][skin] = {h, n};
      }
    }
    return {out, plain: F.giantSkin('hoard_dragon', 'Plaid'), squids: F.giantSkin('crowded_rift', 'Polite Squids'), single: F.giantSkin('gale', 'Plaid'), missing: F.missing()};
  });
  expect(r.missing).toEqual([]);
  for (const [g, skins] of Object.entries(r.out)){
    const list = Object.values(skins);
    expect(new Set(list.map(x => x.h)).size, g).toBe(list.length);     // every skin looks different
    for (const x of list) expect(x.n, g).toBeGreaterThan(2000);
  }
  expect(r.plain).toBe('crimson');      // a colour with no skin gets the plain one
  expect(r.squids).toBe('polite_squids');
  expect(r.single).toBe(null);          // most Big Bads have just the one look
});

// Each layer is outlined on its own, so a hat brim's or a beard's outline could land on the eyes.
// With a lit face, no hat, beard or hair may cover the eye whites and pupils.
test('no hat, beard or hair covers a lit face\'s eyes', {tag: '@once'}, async ({page}) => {
  await ready(page);
  const covered = await page.evaluate(async () => {
    const atlas = await (await fetch('/art/atlas.json')).json();
    const sheets = {};
    for (const s of ['wizards', 'folk']){
      const img = new Image(); img.src = `/art/${s}.png`; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0); sheets[s] = g.getImageData(0, 0, img.width, img.height);
    }
    const alpha = (name, fx, fy) => {   // a sprite's alpha at a point of the shared frame (anchor = 0, 0)
      const p = atlas.sprites[name], x = fx + p.ax, y = fy + p.ay, d = sheets[p.s];
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) return 0;
      return d.data[((p.y + y)*d.width + p.x + x)*4 + 3];
    };
    const opaque = name => { const p = atlas.sprites[name], out = [];
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (alpha(name, x - p.ax, y - p.ay)) out.push([x - p.ax, y - p.ay]); return out; };
    const bad = [];
    const eyes = opaque('wiz_face');
    for (const n of Object.keys(atlas.sprites).filter(n => /^wiz_(hat|beard)_/.test(n)))
      if (eyes.some(([x, y]) => alpha(n, x, y))) bad.push(n);
    // apprentice eyes: the whites, with a dark pupil in each (the only white on the skin sprite, above the hands)
    const p = atlas.sprites.app_skin_0, d = sheets.folk;
    const lum = ([x, y]) => { const i = ((p.y + y + p.ay)*d.width + p.x + x + p.ax)*4; return d.data[i] + d.data[i + 1] + d.data[i + 2]; };
    const aeyes = opaque('app_skin_0').filter(([x, y]) => y < -18 && lum([x, y]) > 735);
    if (aeyes.length < 16) bad.push(`apprentice eyes found: ${aeyes.length} light pixels`);
    for (const n of Object.keys(atlas.sprites).filter(n => /^app_hair_/.test(n)))
      if (aeyes.some(([x, y]) => alpha(n, x, y))) bad.push(n);
    return bad;
  });
  expect(covered).toEqual([]);
});

test('wizards blink and change expression, and a sleeper lies down under a quilt', {tag: '@once'}, async ({page}) => {
  const errors = await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), { Layer } = await import('/js/pixel.js');
    const shot = draw => { const L = new Layer(96, 96); draw(L); return L.cv.toDataURL(); };
    const box = draw => { const L = new Layer(96, 96); draw(L); const d = L.x.getImageData(0, 0, 96, 96).data; let x0 = 96, x1 = 0, y0 = 96, y1 = 0;
      for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) if (d[(y*96 + x)*4 + 3]){ x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x1 - x0 + 1, y1 - y0 + 1]; };
    const look = {school: 'fire', hat: 'cone', beard: 'long', robe: 'bell', staff: 'orb', skin: 1, hair: 0}, ap = F.apprenticeLook('Pim');
    const times = Array.from({length: 390}, (_, i) => i/100);
    return {faces: F.MOODS.map(mood => shot(L => F.drawWizard(L, look, 48, 90, {mood}))),
      shadow: ['', 'blink'].map(mood => F.wizardLayers({...look, face: 'shadow'}, 0, mood).includes('wiz_eyes')),
      shut: [0, 1].map(who => times.filter(t => F.blinks(t, who) === 'blink').length),
      together: times.filter(t => F.blinks(t, 0) && F.blinks(t, 1)).length,
      up: box(L => F.drawApprentice(L, ap, 48, 90)), down: box(L => F.drawApprentice(L, ap, 48, 90, {asleep: true}))};
  });
  expect(new Set(r.faces).size).toBe(5);
  expect(r.shadow).toEqual([true, false]);          // a shadowed face blinks by putting its eyes out
  for (const n of r.shut){ expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(30); }   // a blink is short
  expect(r.together).toBe(0);                       // and two wizards don't blink as one
  expect(r.up[1]).toBeGreaterThan(r.up[0]*.9);
  expect(r.down[0]).toBeGreaterThan(r.down[1]);     // lying down
  expect(errors).toEqual([]);
});

test('apprentices sit for meals, lean over fine work and throw their arms up to dance', {tag: '@once'}, async ({page}) => {
  const errors = await ready(page);
  const r = await page.evaluate(async () => {
    const F = await import('/js/figures.js'), { poseFor } = await import('/js/play/pixelfloor.js'), { Layer } = await import('/js/pixel.js');
    const ap = F.apprenticeLook('Pim'), shot = o => { const L = new Layer(96, 96); F.drawApprentice(L, ap, 48, 90, o); return L; };
    const top = L => { const d = L.x.getImageData(0, 0, 96, 96).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return Math.floor(i/4/96); };
    const poses = [null, 'sit', 'lean', 'up'], url = o => shot(o).cv.toDataURL();
    return {looks: new Set(poses.map(pose => url({pose, prop: 'cup'}))).size, stand: top(shot({})), sit: top(shot({pose: 'sit'})),
      swing: url({pose: 'lean', prop: 'quill'}) !== url({pose: 'lean', prop: 'quill', swing: true}),
      why: [poseFor('meal', 'kitchen', 0), poseFor('break', 'gym', 0), poseFor('work', 'library', 0), poseFor('free', 'library', 0), poseFor('work', 'forge', 0)],
      dance: [...new Set(Array.from({length: 30}, (_, i) => poseFor('free', 'ballroom', i/5)))].map(String).sort()};
  });
  expect(r.looks).toBe(4);
  expect(r.sit).toBeGreaterThan(r.stand);            // sitting is lower than standing
  expect(r.swing).toBe(true);
  expect(r.why).toEqual(['sit', 'sit', 'lean', null, null]);
  expect(r.dance).toEqual(['null', 'up']);           // up and down again
  expect(errors).toEqual([]);
});
