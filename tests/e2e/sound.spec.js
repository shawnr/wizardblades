// Sound and music: nothing plays before the first tap, then each screen gets its music and
// ambience; the speaker mutes everything and Settings keeps the volumes.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call } from './util.js';
import { freeSpot } from '../helpers.js';

test.use({sound: true});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

const state = page => page.evaluate(() => window.wbSound.state());
const asked = (page, kind) => page.evaluate(k => window.wbSound.log.filter(x => x.kind === k).map(x => x.name), kind);
async function tower(page, request, name, look){
  const w = await makeWizard(request, name, look);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  return w;
}

test('the first tap starts the school theme and the ambience, and the speaker mutes it all', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await tower(page, request, 'Humming Hal', {school: 'fire', hat: 'cone', beard: 'long', robe: 'bell', staff: 'orb'});
  // locked until the player touches the page
  expect((await state(page)).unlocked).toBe(false);
  await nav(page, 'map');
  await expect.poll(async () => (await state(page)).ctx).toBe('running');
  await expect.poll(async () => (await state(page)).music).toBe('tea_lofi');
  expect(await asked(page, 'sfx')).toContain('ui_tab');
  await nav(page, 'tower');
  // the Fire school's theme, decoded and looping, over the tower's outdoor bed
  await expect.poll(async () => (await state(page)).music).toBe('ember_rumba');
  await expect.poll(async () => (await state(page)).playing, {timeout: 15000}).toBe(true);
  await expect.poll(async () => (await state(page)).ambLoaded, {timeout: 15000}).toBe(3);
  const s = await state(page);
  expect(s.amb).toEqual(['birds', 'insects', 'wind']);
  expect(s.want.cycle).toBe(true);
  expect(s.room).toBe(false);   // no Music Room yet

  // one tap on the speaker: silence, and it stays that way after a reload
  await page.locator('#snd').click();
  await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await state(page)).music).toBe(null);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wb.sound')).on)).toBe(false);
  await page.reload();
  await visible(page, 'tower');
  await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true');
  await nav(page, 'settings');
  await expect(page.locator('#snd-on')).not.toBeChecked();
  await page.locator('#snd-on').check();
  await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#snd')).toHaveAttribute('aria-label', 'Mute sound');
  // volumes and the silent switch are kept on this device
  await page.locator('#snd-music').fill('0.2');
  await page.locator('#snd-silent').uncheck();
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem('wb.sound')));
  expect(p).toMatchObject({on: true, music: 0.2, silent: false});
  await page.reload();
  await nav(page, 'settings');
  await expect(page.locator('#snd-music')).toHaveValue('0.2');
  await expect(page.locator('#snd-silent')).not.toBeChecked();
  expect(errors).toEqual([]);
});

test('each floor has its own ambience, and a Music Room adds a layer to the theme', async ({page, request}) => {
  const w = await makeWizard(request, 'Layered Lin');
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'forge'), ($1, 2, 'music')`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#tw-handle').click();   // the first tap; the panel slides away
  expect(await asked(page, 'sfx')).toContain('ui_close');
  await expect.poll(async () => (await state(page)).music).toBe('hedge_hollow');
  await expect.poll(async () => (await state(page)).room, {timeout: 15000}).toBe(true);
  // look into the Forge: fire and anvil
  await page.evaluate(async () => { const {S} = await import('/js/play/state.js'); S.floorIdx = 1; (await import('/js/play/tower.js')).renderTower(); });
  await expect.poll(async () => (await state(page)).amb).toEqual(['anvil', 'fire', 'room_tone']);
  // then the Hearth: some layers stay, some go
  await page.evaluate(async () => { const {S} = await import('/js/play/state.js'); S.floorIdx = 0; (await import('/js/play/tower.js')).renderTower(); });
  await expect.poll(async () => (await state(page)).amb).toEqual(['fire', 'kettle', 'murmur', 'room_tone']);
  // the round: after its loops the music rests and the ambience plays alone, then the music returns
  await expect.poll(async () => (await state(page)).round, {timeout: 10000}).toBe('music');
  await page.evaluate(() => window.wbSound.round('end'));
  expect((await state(page)).round).toBe('fade');
  await page.evaluate(() => window.wbSound.round('end'));
  expect((await state(page)).round).toBe('amb');
  expect((await state(page)).music).toBe(null);
  await page.evaluate(() => window.wbSound.round('end'));
  await expect.poll(async () => (await state(page)).music).toBe('hedge_hollow');
});

test('the tower sounds its work: conjuring, a new floor, an Odd Thing', async ({page, request}) => {
  await tower(page, request, 'Busy Bea');
  await page.locator('#conjure').click();
  await expect.poll(() => asked(page, 'sfx')).toContain('conjure_minion');
  expect(await asked(page, 'sfx')).not.toContain('ui_tap');   // the conjure button plays its own sound only
  // what the next answer reveals: a floor finished
  await page.evaluate(async () => {
    const {S} = await import('/js/play/state.js'), {took} = await import('/js/play/tower.js');
    took({...S.tw, floors: [...S.tw.floors, {idx: S.tw.floors.length, kind: 'library'}], research: null, odd: S.tw.odd + 1});
  });
  const fx = await asked(page, 'sfx');
  expect(fx).toContain('floor_built');
  expect(fx).toContain('gain_odd');
});

test('the sounds tapped over and over stay soft: a conjured minion under a laid stone, and a page that crackles, not hisses', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/?db=local');
  const heard = await page.evaluate(async () => {
    const out = {}, ctx = new OfflineAudioContext(1, 1, 32000);
    for (const name of ['conjure_minion', 'tap_stone', 'tap_page']){
      const d = (await ctx.decodeAudioData(await (await fetch(`/audio/sfx/${name}.mp3`)).arrayBuffer())).getChannelData(0);
      let peak = 0, sum = 0, diff = 0;
      for (let i = 1; i < d.length; i++){ peak = Math.max(peak, Math.abs(d[i])); sum += d[i]**2; diff += (d[i] - d[i - 1])**2; }
      out[name] = {peak, energy: sum/32000, hiss: diff/sum};   // hiss: 0 is a low hum, 2 is white noise
    }
    return out;
  });
  expect(heard.conjure_minion.peak).toBeLessThan(heard.tap_stone.peak*.6);
  expect(heard.conjure_minion.energy).toBeLessThan(heard.tap_stone.energy);
  expect(heard.tap_page.hiss).toBeLessThan(.5);
});

test('an attack replay plays the battle theme, then the result stinger', async ({page, request}) => {
  await sql('delete from wb.invasions');
  const w = await makeWizard(request, 'Stinging Sid');
  const spot = freeSpot();
  await call(request, 'wb_place', {spell: w.spell, ...spot});
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck) values ('geese', now() - interval '40 minutes', now() - interval '1 second', array[$1::uuid], $2, $3, 1)`, [w.id, spot.x, spot.y]);
  await call(request, 'wb_tower', {spell: w.spell});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#tw-skip')).toBeVisible();
  await expect.poll(async () => (await state(page)).want.music).toBe('marauders');
  expect((await state(page)).want.cycle).toBe(false);
  await page.locator('#tw-skip').click();
  await expect(page.locator('#replay-card')).toBeVisible();
  const fx = await asked(page, 'sfx');
  expect(fx).toContain('attack_warning');
  expect(fx.some(n => ['rout_fanfare', 'standoff', 'shenanigans'].includes(n))).toBe(true);
  await expect.poll(async () => (await state(page)).want.music).toBe('hedge_hollow');
  await sql('delete from wb.invasions');
});

test('the front page and the card gate play the grim threshold, with a speaker to mute it', async ({page}) => {
  await page.goto('/?db=local');
  await expect(page.locator('#snd')).toBeVisible();
  await page.locator('#speak').click();
  await expect.poll(async () => (await state(page)).music).toBe('threshold');
  await page.locator('#utter').click();   // fewer than four words
  await expect.poll(() => asked(page, 'sfx')).toContain('ui_error');
  await page.locator('#snd').click();
  await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/card/?db=local');
  await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true');   // still muted
  await page.locator('#file').click();
  expect(await asked(page, 'sfx')).toContain('ui_error');
  expect((await state(page)).want.music).toBe('threshold');
});

// the goose's dance: a five-second burst of goose_dance over a ducked tower theme, then back
test('a dancing goose plays a burst of its beat, then the tower theme comes back', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await tower(page, request, 'Disco Dee', {school: 'fire', hat: 'cone', beard: 'long', robe: 'bell', staff: 'orb'});
  await page.mouse.click(5, 5);   // the first tap unlocks sound
  await expect.poll(async () => (await state(page)).playing, {timeout: 15000}).toBe(true);
  await page.evaluate(async () => (await import('/js/sound.js')).burst('goose_dance', 2));
  await expect.poll(() => page.evaluate(() => window.wbSound.bursting()), {timeout: 15000}).toBe(true);
  await expect.poll(() => page.evaluate(() => window.wbSound.bursting()), {timeout: 8000}).toBe(false);
  expect((await state(page)).music).toBe('ember_rumba');
  // a theme that doesn't exist plays nothing
  await page.evaluate(async () => (await import('/js/sound.js')).burst('nope', 2));
  expect(await page.evaluate(() => window.wbSound.bursting())).toBe(false);
  expect(errors).toEqual([]);
});
