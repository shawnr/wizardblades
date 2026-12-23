// The last attack or Big Bad replayed as a pixel art RPG battle (?art=pixel): it plays from the
// start, every foe, outcome and Big Bad kind draws, the band moves the way the result says, and a
// slow phone keeps up.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); });

async function attacked(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('knights', now() - interval '40 minutes', now() - interval '1 second', array[$1::uuid], 800, 470)`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});   // the band arrives
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  return w;
}

test('a fresh attack plays as a pixel battle from the start, then the results card', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await attacked(page, request, 'Battling Bea');
  await expect(page.locator('#tw-skip')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.wbBattle && window.wbBattle.kind)).toBe('attack');
  await frames(page, 20);
  const b = await page.evaluate(() => window.wbBattle);
  expect(b.p).toBeGreaterThan(0);
  expect(b.p).toBeLessThan(.5);          // it started at the start, not already over
  expect(b.foes).toBeGreaterThanOrEqual(4);
  await page.locator('#tw-skip').click();
  await expect(page.locator('#replay-card')).toBeVisible();
  await expect(page.locator('#rc-title')).toContainText('Knights');
  expect(errors).toEqual([]);
});

test('every foe, outcome and Big Bad kind draws, and the band does what the result says', async ({page, request}) => {
  await attacked(page, request, 'Drawing Dot');
  await page.evaluate(() => window.wbReplayEnd());
  const r = await page.evaluate(async () => {
    const B = await import('/js/play/pixelbattle.js'), T = await import('/js/towerart.js'), X = await import('/js/pixel.js');
    const P = {layer: new X.Layer(300, 400), static: new X.Layer(300, 400), lights: [], post: [], scale: 3, k: 2, w: 300, h: 400, bloomK: .45};
    const tw = {id: 'x', look: {school: 'fire'}, floors: [{idx: 0, kind: 'hearth'}, {idx: 1, kind: 'kitchen'}]};
    const runs = [], bad = []; let friends = 0;
    for (const foe of ['damp', 'auditors', 'knights', 'dragon', 'weeds', 'choir', 'rivals', 'geese', 'griffin', 'wyvern', 'eagle'])
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['attack', {name: 'A Band', foe, solo: ['dragon', 'griffin', 'wyvern', 'eagle'].includes(foe), outcome, size: 40, scared: 8, with: ['Pal One', 'Pal Two', 'Pal Three'], rounds: {wisdom: {warned: 45, ward: 6}, mischief: {scared: 8, size: 40}, might: {odds: 1.4}, luck: 1.08}}]);
    for (const kind of ['deluge', 'tempest', 'curse', 'sky', 'horde', 'wild', 'blight', 'dragon', 'colossus', 'rift', 'visitors', 'season', 'plainfolk', 'recruiters', 'rustlers', 'developers', 'feast', 'carnival', 'slumber'])
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['bigbad', {name: 'The Big Bad', kind, outcome, band: kind === 'developers' ? 'auditors' : null, rounds: {ward: 40, stat: 'might', luck: 1.07}}]);
    // every giant in every skin, and a dragon breathing each of its breaths
    const F = await import('/js/figures.js');
    for (const giant of F.GIANTS) for (const colour of F.GIANT_SKINS[giant] || ['Plain'])
      for (const outcome of ['rout', 'shenanigans']) runs.push(['bigbad', {name: 'The Big Bad', kind: 'dragon', giant, outcome, traits: {colour, breath: ['Fire', 'Frost', 'Bubbles', 'Glitter', 'Confetti'][colour.length % 5]}, rounds: {ward: 40, stat: 'might', luck: .95}}]);
    const c = document.createElement('canvas').getContext('2d');
    for (const [kind, rr] of runs){
      T.replay.r = rr; T.replay.kind = kind;
      for (const p of [.05, .3, .6, .8, .99]){
        T.replay.start = 10 - p*T.REPLAY_SECONDS; P.lights.length = 0; P.post.length = 0; P.layer.clear();
        try { B.drawPixelBattle(P, 10, .016, tw); for (const f of P.post) f(c, 3); friends = Math.max(friends, window.wbBattle.friends); } catch (e){ bad.push(`${kind}/${rr.foe || rr.kind}/${rr.outcome}@${p}: ${e.message}`); }
      }
    }
    T.replay.r = null;
    // where the band ends up
    const end = o => B.battleState({foe: 'geese', outcome: o, size: 36, scared: 12}, 'attack', 1, 300, 200);
    const rout = end('rout'), stand = end('standoff'), shen = end('shenanigans');
    const start = B.battleState({foe: 'geese', outcome: 'rout', size: 36, scared: 12}, 'attack', 0, 300, 200);
    return {bad, friends,
      routGone: rout.foes.every(f => f.x < 0), standHeld: stand.foes.filter(f => !f.nervous).every(f => f.x > 0),
      shenIn: shen.foes.filter(f => !f.nervous).every(f => f.x > 200 && f.alpha < .2), shy: rout.shy, startOff: start.foes.every(f => f.x < 0),
      solo: [0, .6, 1].map(p => B.battleState({foe: 'dragon', solo: true, outcome: 'rout', size: 36, scared: 12}, 'attack', p, 300, 200)),
      giant: B.battleState({kind: 'horde', giant: 'enormous_newt', outcome: 'standoff'}, 'bigbad', .6, 300, 200),
      crowd: ['standoff', 'rout'].map(outcome => B.battleState({kind: 'horde', giant: 'grand_army', band: 'knights', outcome}, 'bigbad', outcome === 'rout' ? 1 : .6, 300, 200)),
      wide: B.battleState({kind: 'horde', giant: 'grand_army', outcome: 'standoff'}, 'bigbad', .6, 260, 200, 93).foes[0].x,
      same: JSON.stringify(B.friendLook('Pal One')) === JSON.stringify(B.friendLook('Pal One')), horde: B.battleState({kind: 'horde', outcome: 'rout'}, 'bigbad', .5, 300, 200).n,
      banded: B.battleState({kind: 'developers', band: 'auditors', outcome: 'rout'}, 'bigbad', .5, 300, 200).n,
      weather: B.battleState({kind: 'season', outcome: 'rout'}, 'bigbad', .5, 300, 200).n};
  });
  expect(r.bad).toEqual([]);
  expect(r.friends).toBe(2);              // at most two friends stand with you
  expect(r.banded).toBe(8);               // a Big Bad that comes as a crowd brings its band
  expect(r.weather).toBe(0);              // one that is only weather brings nobody
  expect(r.startOff).toBe(true);          // they come in from off screen
  expect(r.routGone).toBe(true);          // a Rout sends them all running
  expect(r.standHeld).toBe(true);         // a Standoff leaves them on the field
  expect(r.shenIn).toBe(true);            // Shenanigans: they barge in through the door
  expect(r.shy).toBe(2);                  // 12 of 36 lost their nerve: a third of the six drawn
  expect(r.same).toBe(true);
  expect(r.horde).toBeGreaterThan(0);
  // one big beast: alone, rattled but never running off early, and gone after a Rout
  expect(r.solo.map(s => s.foes.length)).toEqual([1, 1, 1]);
  expect(r.solo[0].foes[0].x).toBeLessThan(0);
  expect(r.solo[1].foes[0].x).toBeGreaterThan(0);
  expect(r.solo[1].rattled).toBe(true);
  expect(r.solo[1].shy).toBe(0);
  expect(r.solo[2].foes[0].x).toBeLessThan(0);
  expect(r.giant.n).toBe(1);              // a Big Bad with nobody behind it stands alone
  expect(r.crowd[0].foes.filter(f => f.big)).toHaveLength(1);   // one with a crowd leads it from the middle
  expect(r.crowd[0].n).toBe(6);
  expect(r.crowd[1].foes.every(f => f.x < 0)).toBe(true);       // and a Rout sends all of them home
  expect(r.wide).toBeGreaterThanOrEqual(93);                    // a wide one fits on a phone, nothing cut off
});

test('a phone with a slow CPU plays the pixel battle in under 16 ms a frame', async ({page, request}, info) => {
  test.skip(info.project.name !== 'phone', 'phones only');
  await attacked(page, request, 'Speedy Sid');
  await expect.poll(() => page.evaluate(() => window.wbBattle && window.wbBattle.kind)).toBe('attack');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  const start = await page.evaluate(() => window.wbStage.frames);
  await page.waitForFunction(s => window.wbStage.frames > s + 120, start, {timeout: 30000});
  const ms = await page.evaluate(() => window.wbStage.medianMs());
  console.log(`pixel battle median frame on a 4x slower phone: ${ms.toFixed(2)} ms`);
  expect(ms).toBeLessThan(16);
});

// Comic book touches (js/play/comic.js): each battle gets one ink and its own words, the same every
// time it plays, and each moment of the fight draws its effect.
test('battles get comic book bursts, sweat, shouts, stars and focus lines, varied per battle', async ({page, request}) => {
  await attacked(page, request, 'Comic Cleo');
  await page.evaluate(() => window.wbReplayEnd());
  const r = await page.evaluate(async () => {
    const B = await import('/js/play/pixelbattle.js'), T = await import('/js/towerart.js'), X = await import('/js/pixel.js'), C = await import('/js/play/comic.js');
    const P = {layer: new X.Layer(300, 400), static: new X.Layer(300, 400), lights: [], post: [], scale: 3, k: 2, w: 300, h: 400, bloomK: .45};
    const tw = {id: 'x', look: {school: 'trickery'}, floors: [{idx: 0, kind: 'hearth'}]};
    const c = document.createElement('canvas').getContext('2d');
    const at = (kind, rr, p, t = 10) => {
      T.replay.r = rr; T.replay.kind = kind; T.replay.start = t - p*T.REPLAY_SECONDS; P.lights.length = 0; P.post.length = 0; P.layer.clear();
      B.drawPixelBattle(P, t, .016, tw); for (const f of P.post) f(c, 3); return {...window.wbComic};
    };
    const band = {id: 'b1', name: 'Geese', foe: 'geese', outcome: 'rout', size: 36, scared: 12, rounds: {}};
    const dragon = {id: 'd1', name: 'A Dragon', foe: 'dragon', solo: true, outcome: 'shenanigans', size: 36, scared: 9, rounds: {}};
    // a fight frame that has a spell landing: try a few clock times
    let fight = null; for (let t = 10; t < 12 && !(fight && fight.bursts); t += .05) fight = at('attack', band, .6, t);
    const out = {
      open: at('attack', band, .05), march: at('attack', band, .1), nerve: at('attack', band, .3), cry: at('attack', band, .55), fight,
      rout: at('attack', band, .9), rattled: at('attack', dragon, .3), shen: at('attack', dragon, .9),
      storm: at('bigbad', {id: 'g1', name: 'The Damp', kind: 'deluge', outcome: 'standoff', rounds: {}}, .5),
    };
    T.replay.r = null;
    const inks = new Set(Array.from({length: 60}, (_, i) => C.comicPlan({id: `battle-${i}`}, 'attack', 'fire').ink));
    const captions = new Set(Array.from({length: 60}, (_, i) => C.comicPlan({id: `battle-${i}`}, 'attack', 'fire').caption));
    const hitWords = new Set(Array.from({length: 30}, (_, i) => C.word(C.WORDS.hit.fire, 7, `h${i}`)));
    return {out, inks: inks.size, allInks: Object.keys(C.INKS).length, captions: captions.size, hitWords: hitWords.size,
      same: JSON.stringify(C.comicPlan(band, 'attack', 'hedge')) === JSON.stringify(C.comicPlan(band, 'attack', 'hedge')),
      odd: C.comicPlan({id: 'z'}, 'attack', 'no-such-school').school,
      rattledWord: C.WORDS.rattled.includes(C.comicPlan(dragon, 'attack', 'fire').shout), eekWord: C.WORDS.eek.includes(C.comicPlan(band, 'attack', 'fire').shout)};
  });
  const o = r.out;
  expect(o.open.caption).toBe(true);           // "Meanwhile..." opens the show
  expect(o.march.lines).toBeGreaterThan(0);     // speed lines behind the band as it comes in
  expect(o.nerve.sweat).toBeGreaterThan(0);     // flop sweat on the ones losing their nerve
  expect(o.nerve.shout).toBe(true);             // and one of them shouts as they bolt
  expect(o.nerve.lines).toBeGreaterThan(0);     // speed lines as they run
  expect(o.cry.cry).toBe(true);                 // your battle cry as the fight begins
  expect(o.fight.bursts).toBeGreaterThan(0);    // POW! where a spell lands
  expect(o.rout.stars).toBeGreaterThan(0);      // dizzy stars over a routed band
  expect(o.rout.focus).toBeGreaterThan(0);      // lines rush in behind the result
  expect(o.rattled.sweat).toBeGreaterThan(0);   // a big beast sweats when it is rattled
  expect(o.rattled.shout).toBe(true);
  expect(o.shen.stars).toBe(0);                 // nobody is seeing stars after Shenanigans
  expect(o.storm.storm).toBeGreaterThan(0);     // sound words drift through a Big Bad's sky
  expect(r.same).toBe(true);                    // the same battle always looks the same
  expect(r.inks).toBe(r.allInks);               // across battles, every ink turns up
  expect(r.captions).toBeGreaterThan(2);
  expect(r.hitWords).toBeGreaterThan(3);        // hits in one battle say different things
  expect(r.odd).toBe('fire');
  expect(r.rattledWord).toBe(true);
  expect(r.eekWord).toBe(true);
});

// Dec 22: a siege showed an empty field in the snow for "the Summer That Would Not End", with the
// battle cry stuck half-faded and two sky words on top of each other.
test('a live Big Bad is there to be hit: its picture, its own weather, one battle cry, and a spell that flies', async ({page, request}) => {
  await attacked(page, request, 'Summery Sue');
  await page.evaluate(() => window.wbReplayEnd());
  const r = await page.evaluate(async () => {
    const B = await import('/js/play/pixelbattle.js'), X = await import('/js/pixel.js'), C = await import('/js/play/comic.js');
    const P = {layer: new X.Layer(300, 400), static: new X.Layer(300, 400), lights: [], post: [], scale: 3, k: 2, w: 300, h: 400, bloomK: .45};
    const tw = {id: 'x', look: {school: 'trickery'}, floors: [{idx: 0, kind: 'hearth'}]}, c = document.createElement('canvas').getContext('2d');
    await X.needSheet('bb_season');
    const live = {start: 100, fx: [], r: {id: 's1', name: 'the Summer', kind: 'season', giant: 'endless_summer', traits: {}, rounds: {}}};
    const at = (age, giant = 'endless_summer') => {
      live.r.giant = giant; P.lights.length = 0; P.post.length = 0; P.layer.clear();
      B.drawPixelBattle(P, 100 + age, .016, tw, live); for (const f of P.post) f(c, 3);
      return {pic: [...P.layer.x.getImageData(0, 0, 300, 400).data].join(), ...window.wbComic};
    };
    const cries = [3.4, 7, 20, 90].map(a => at(a).cry);
    const words = []; let closest = 1e9;
    for (let a = 4; a < 40; a += .3){ const w = at(a).words; words.push(...w.map(x => x.text)); if (w.length === 2) closest = Math.min(closest, Math.max(Math.abs(w[0].x - w[1].x)/90, Math.abs(w[0].y - w[1].y)/24)); }
    const calm = at(20).pic; live.fx.push({t0: 119.62, n: 1, text: 'Spark!'}); const cast = at(20).pic;
    return {cries, closest, own: words.every(w => C.WORDS.own.endless_summer.includes(w)), some: new Set(words).size, flies: calm !== cast, differs: at(20).pic !== at(20, 'july_snow').pic};
  });
  expect(r.cries).toEqual([true, false, false, false]);   // shouted once, then gone
  expect(r.closest).toBeGreaterThan(1);                   // the two sky words never touch
  expect(r.own).toBe(true);                               // a heatwave never goes BRRR
  expect(r.some).toBeGreaterThan(2);
  expect(r.flies).toBe(true);
  expect(r.differs).toBe(true);
});

// Shawn read a purple "Routed!" with a dark green outline on a lime burst as mush on his phone.
// Every ink must keep its letters apart from their outline, and the lettering apart from the burst.
// Shawn, Dec 23: the first bubble often sat on the attacker's face. Attackers run from a snail to a
// minotaur, so the bubble is placed from each one's own drawn size.
test('a frightened attacker\'s bubble never covers a face, whatever its size', async ({page, request}) => {
  await attacked(page, request, 'Bubble Bea');
  await page.evaluate(() => window.wbReplayEnd());
  const solo = (await sql('select key, solo from wb.foes order by key'));
  const bad = await page.evaluate(async foes => {
    const B = await import('/js/play/pixelbattle.js'), T = await import('/js/towerart.js'), X = await import('/js/pixel.js'), out = [], c = document.createElement('canvas').getContext('2d');
    await X.needSheet('beasts');
    const tw = {id: 'x', look: {school: 'trickery'}, floors: [{idx: 0, kind: 'hearth'}]}; let seen = 0;
    const w = 480, h = 420;
    // a battle always tucks the panel away first, so measure with the space it really gets: the panel's peek
    // along the bottom and nothing else (the page may still have the panel open here, or halfway down)
    Object.assign(T.inset, {b: 110, r: 0, t: 0});
    for (const f of foes) for (const p of [.24, .3, .4]){
      const P = {layer: new X.Layer(w, h), static: new X.Layer(w, h), lights: [], post: [], scale: 4, k: 2, w, h, bloomK: .45};
      T.replay.r = {id: f.key, name: f.key, foe: f.key, solo: f.solo, outcome: 'rout', size: 36, scared: 12, rounds: {}}; T.replay.kind = 'attack'; T.replay.start = 10 - p*T.REPLAY_SECONDS;
      B.drawPixelBattle(P, 10, .016, tw); for (const q of P.post) q(c, 4);
      const s = window.wbComic.shoutAt; if (!s) continue; seen++;
      const ox = Math.min(s.x + s.rx, s.face.x1) - Math.max(s.x - s.rx, s.face.x0), oy = Math.min(s.y + s.ry, s.face.y1) - Math.max(s.y - s.ry, s.face.y0);
      if (ox > 1 && oy > 1) out.push(`${f.key} at ${p}: ${Math.round(ox)}x${Math.round(oy)}`);
    }
    T.replay.r = null; if (seen < foes.length*2) out.push(`only ${seen} bubbles seen`);
    return out;
  }, solo);
  expect(bad).toEqual([]);
});

test('every comic ink is readable: letters, outlines, bubbles, captions and sky words', async ({page}) => {
  await page.goto('/play/?db=local');
  const r = await page.evaluate(async () => {
    const C = await import('/js/play/comic.js');
    return {bad: Object.entries(C.INKS).map(([k, I]) => [k, C.readable(I)]).filter(([, b]) => b.length),
      purpleOnLime: C.readable({word: '#7a1fa8', line: '#14260c', burst: '#b6ff5a', edge: '#14260c', text: '#14260c', bubble: '#f4ffe6', caption: '#d8ff9e'}),
      white: C.contrast('#ffffff', '#000000')};
  });
  expect(r.bad).toEqual([]);
  expect(r.purpleOnLime).toContain('word melts into its outline');   // the old goblin ink fails the check
  expect(r.white).toBeCloseTo(21, 0);
});

// each Big Bad kind paints its own battlefield (sky, hills, meadow), quickly enough to cache once
test('every kind of battle has its own backdrop', async ({page}) => {
  await page.goto('/play/art.html');
  await page.waitForFunction(() => window.wbArt && window.wbArt.ready);
  const r = await page.evaluate(async () => {
    const { backdrop } = await import('/js/play/pixelbattle.js'), { Layer } = await import('/js/pixel.js');
    const out = {};
    for (const k of ['night', 'deluge', 'tempest', 'curse', 'sky', 'horde', 'wild', 'blight', 'dragon', 'colossus', 'rift', 'visitors', 'season', 'plainfolk', 'recruiters', 'rustlers', 'developers', 'feast', 'carnival', 'slumber']){
      const L = new Layer(260, 150), t = performance.now();
      backdrop(L, 260, 150, 54, 93, k);
      const d = L.x.getImageData(0, 0, 260, 150).data;
      let h = 0, holes = 0; for (let i = 0; i < d.length; i += 4){ h = (Math.imul(h, 31) + d[i] + d[i + 1]*3 + d[i + 2]*7) | 0; if (!d[i + 3]) holes++; }
      out[k] = {h, holes, ms: performance.now() - t};
    }
    return out;
  });
  expect(new Set(Object.values(r).map(x => x.h)).size).toBe(20);
  for (const [k, x] of Object.entries(r)){ expect(x.holes, k).toBe(0); expect(x.ms, k).toBeLessThan(120); }
});
