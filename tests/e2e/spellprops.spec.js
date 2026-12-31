// Every spell looks like itself (js/play/spellart.js, js/play/spellprops.js), the endings of a replay
// (rout, standoff, shenanigans), the picture on the results card, and the shields that count a siege's waves.
import { test, expect } from './fixtures.js';
import { asWizard, call, makeWizard, resetLimits, sql, visible } from './util.js';

test.describe.configure({mode:'serial'});
const clear = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); };
test.beforeEach(async () => { await resetLimits(); await clear(); await sql('delete from wb.towers'); });
test.afterAll(clear);

test('every spell in the book has its own picture, and its own thing to do on the field', {tag: '@once'}, async ({page}) => {
  const spells = await sql('select key, stat, gear from wb.spell_kinds');
  await page.goto('/play/art.html');
  const r = await page.evaluate(async spells => {
    const A = await import('/js/play/spellart.js'), S = await import('/js/play/spellprops.js'), X = await import('/js/pixel.js');
    const own = spells.filter(s => !s.gear), urls = own.map(s => A.spellIcon(s.key));
    const icon = await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.src = '/art/ui/g_broom.png'; });
    const pic = (f, age) => { const P = {layer:new X.Layer(240, 200), lights:[]}; S.castProp(P, {...f, t0:10}, {tg:{x:80, y:140, big:false}, wx:170, gy:140, W:240, icon:() => icon}, 10 + age); return P.layer.x.getImageData(0, 0, 240, 200).data.reduce((n, v, i) => n + (i % 4 === 3 && v ? 1 : 0), 0); };
    return {missing:own.filter(s => !A.SPELL_KEYS.includes(s.key)).map(s => s.key), distinct:new Set(urls).size, n:own.length,
      blank:spells.filter(s => pic(s, .5) < 20).map(s => s.key), after:spells.filter(s => pic(s, 4.5) > 0).map(s => s.key),
      ours:['shimmer', 'kettle_whistle'].map(k => S.helpsUs(spells.find(s => s.key === k))), theirs:['spark', 'decoy_goose', 'move_hat'].map(k => S.helpsUs(spells.find(s => s.key === k)))};
  }, spells);
  expect(r.missing).toEqual([]);
  expect(r.distinct).toBe(r.n);
  expect(r.blank).toEqual([]);
  expect(r.after).toEqual([]);              // and it clears off again
  expect(r.ours).toEqual([true, true]);     // Wards and tea are for your own side
  expect(r.theirs).toEqual([false, false, false]);
});

// Shawn (Dec 23): "i cast for brooms to fly and didn't see any brooms"
test('an Arsenal move is a long, plain show, in front of a big Big Bad too', {tag: '@once'}, async ({page}) => {
  const gear = await sql('select key, stat, gear from wb.spell_kinds where gear is not null');
  await page.goto('/play/art.html');
  const r = await page.evaluate(async gear => {
    const S = await import('/js/play/spellprops.js'), X = await import('/js/pixel.js'); await X.loadAtlas();
    const out = [];
    for (const g of gear){ const icon = await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.src = `/art/ui/g_${g.gear}.png`; });
      for (const big of [false, true]) for (const at of [.6, 1.3]){ const P = {layer:new X.Layer(260, 240), lights:[]};
        S.castProp(P, {...g, t0:10}, {tg:{x:80, y:190, big, tall:big ? 100 : 30, wide:big ? 110 : 26}, wx:185, gy:190, W:260, icon:() => icon, foe:() => 'foe_geese_0'}, 10 + at);
        const n = P.layer.x.getImageData(0, 0, 260, 240).data.filter((v, i) => i % 4 === 3 && v > 100).length; if (n < 350) out.push(`${g.gear} ${big ? 'big' : 'band'} at ${at}: ${n}`); } }
    return {out, long:gear.every(g => S.lasts(g) > 3), spell:S.lasts({key:'spark'})};
  }, gear);
  expect(gear.length).toBeGreaterThanOrEqual(6);
  expect(r.out).toEqual([]);
  expect(r.long).toBe(true);
  expect(r.spell).toBeLessThan(3);
});

test('a replay ends the way it went, with the real head count, and the card has a picture', async ({page, request}) => {
  const w = await makeWizard(request, 'Ending Enid');
  await call(request, 'wb_place', {spell:w.spell, x:800, y:470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => !!window.wbTowerScene)).toBe(true);
  const run = (outcome, p) => page.evaluate(async ([outcome, p]) => {
    const T = await import('/js/towerart.js'), {S} = await import('/js/play/state.js');
    T.replay.kind = 'attack'; T.replay.start = S.nowT - p*T.REPLAY_SECONDS;
    T.replay.r = {name:'Knights', foe:'knights', outcome, size:40, scared:8, with:[], odd:3, lore:0, mana:0, rounds:{}};
    await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))));
    return {ending:window.wbBattle.ending, title:window.wbBattle.title};
  }, [outcome, p]);
  expect((await run('rout', .3)).title).toBe('Knights ×40');
  expect((await run('rout', .6)).title).toBe('Knights ×32');
  expect((await run('rout', .6)).ending).toBeNull();
  expect((await run('rout', .97)).ending).toEqual({props:3, tea:0, legs:0});
  expect((await run('standoff', .97)).ending).toEqual({props:0, tea:1, legs:0});
  expect((await run('shenanigans', .97)).ending).toEqual({props:0, tea:0, legs:2});
  await page.evaluate(() => window.wbReplayEnd());
  await expect(page.locator('#rc-pic')).toBeVisible();
  const colours = () => page.evaluate(() => { const c = document.getElementById('rc-pic'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size; });
  await expect.poll(colours).toBeGreaterThan(40);
  await expect(page.locator('#rc-tower li')).toHaveText(['+3 Odd Things']);
  await expect(page.locator('#rc-tower img')).toHaveCount(1);
  await page.locator('#rc-ok').click();
  await expect(page.locator('#replay-card')).toBeHidden();
});

test('in a siege each spell button shows its picture, a cast brings it onto the field, and shields count the waves', async ({page, request}) => {
  const w = await makeWizard(request, 'Picture Pru');
  await call(request, 'wb_place', {spell:w.spell, x:800, y:470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'mirrors'), ($1, 3, 'library'), ($1, 4, 'forge'), ($1, 5, 'garden'), ($1, 6, 'bathhouse')`, [w.id]);
  await call(request, 'wb_plan', {spell: w.spell, spells: ['shimmer']});   // packed, whatever else is in the book
  await sql(`insert into wb.bigbads (variant, arrives_at, moods) values ('careers_fair', now() - interval '1 minute', '{charge,sneak,charge,charge,charge}')`);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  await expect(page.locator('#sg-pips i')).toHaveCount(5);
  await expect(page.locator('#sg-pips i').first()).toHaveClass('now');
  const buttons = page.locator('#sg-cmds .cmd');
  await expect(buttons.first()).toBeVisible();
  await expect(buttons).toHaveCount(5);   // the five you brought, not the whole book
  expect(await buttons.locator('img').count()).toBe(await buttons.count());
  const h = await buttons.first().evaluate(b => b.offsetHeight);
  expect(h).toBeLessThan(62);
  await page.locator('#sg-cmds .cmd[data-key="shimmer"]').click();
  await expect.poll(() => page.evaluate(() => (window.wbBattle.props || []).filter(Boolean)), {intervals:[50]}).toContain('ward');
});
