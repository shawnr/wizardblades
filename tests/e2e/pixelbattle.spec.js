// The last attack or Big Bad replayed as a pixel art RPG battle (?art=pixel): it plays from the
// start, every foe, outcome and Big Bad kind draws, the band moves the way the result says, and a
// slow phone keeps up.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, towersOpen, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await towersOpen(true); });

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
    for (const kind of ['deluge', 'tempest', 'curse', 'sky', 'horde', 'wild'])
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['bigbad', {name: 'The Big Bad', kind, outcome, rounds: {ward: 40, stat: 'might', luck: 1.07}}]);
    for (const giant of ['newt', 'moth'])
      for (const outcome of ['rout', 'standoff', 'shenanigans']) runs.push(['bigbad', {name: 'The Big Bad', kind: 'horde', giant, outcome, rounds: {ward: 40, stat: 'might', luck: .95}}]);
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
      giant: B.battleState({kind: 'horde', giant: 'newt', outcome: 'standoff'}, 'bigbad', .6, 300, 200),
      same: JSON.stringify(B.friendLook('Pal One')) === JSON.stringify(B.friendLook('Pal One')), horde: B.battleState({kind: 'horde', outcome: 'rout'}, 'bigbad', .5, 300, 200).n};
  });
  expect(r.bad).toEqual([]);
  expect(r.friends).toBe(2);              // at most two friends stand with you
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
  expect(r.giant.n).toBe(1);              // a giant Big Bad is one enormous creature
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
