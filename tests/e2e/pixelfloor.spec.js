// One floor in pixel art (?art=pixel): every floor kind opens without errors, has furniture for its
// jobs, a followed apprentice stays on screen, and messes draw.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, frames } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

const ALL = ['kitchen', 'library', 'garden', 'observatory', 'forge', 'mirrors', 'rooftop', 'hall', 'workshop', 'bathhouse', 'armory',
  'scriptorium', 'belfry', 'alchemy', 'dormitory', 'menagerie', 'music', 'tearoom',
  'nooks', 'gameroom', 'sauna', 'gym', 'laundry', 'pantry', 'jokeshop', 'lostfound', 'gallery', 'ballroom', 'hatroom', 'trophy', 'rookery', 'maze'];
async function tower(page, request, name, kinds){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set minions = 80, settled_at = now() where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local&art=pixel');
  await visible(page, 'tower');
  await expect.poll(() => page.evaluate(() => (window.wbTowerHits() || []).length)).toBe(kinds.length + 1);
  return w;
}

// js/roomart.js: each kind of room dresses its walls its own way (books, pans, star charts...),
// so no two kinds come out the same picture, and a room draws fast enough to open on a phone
test('each kind of room has its own walls and dressing', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/art.html');
  const r = await page.evaluate(async kinds => {
    const { drawRoom } = await import('/js/roomart.js');
    const pics = {}, slow = [];
    for (const k of ['hearth', ...kinds]){
      const t = performance.now(), room = drawRoom(k, 200, 140, 98, 7);
      if (performance.now() - t > 60) slow.push(k);
      let h = 0; for (let i = 0; i < room.pix.d.length; i += 4) h = (Math.imul(h, 31) + room.pix.d[i] + room.pix.d[i + 1]*3 + room.pix.d[i + 2]*7) | 0;
      const colours = new Set(); for (let i = 0; i < room.pix.d.length; i += 4) colours.add(room.pix.d[i] << 16 | room.pix.d[i + 1] << 8 | room.pix.d[i + 2]);
      pics[k] = {h, colours: colours.size, lights: room.lights.length, blank: room.pix.d.some((v, i) => i % 4 === 3 && v === 0)};
    }
    return {pics, slow};
  }, ALL);
  const hashes = Object.values(r.pics).map(p => p.h);
  expect(new Set(hashes).size).toBe(hashes.length);
  for (const [k, p] of Object.entries(r.pics)){
    expect(p.colours, `${k} colours`).toBeGreaterThan(40);
    expect(p.lights, `${k} lights`).toBeGreaterThanOrEqual(2);
    expect(p.blank, `${k} has holes`).toBe(false);
  }
  expect(r.slow).toEqual([]);
});

test('every floor kind opens in pixel art with furniture for its jobs', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await tower(page, request, 'Roomy Rae', ALL);
  // each kind's stations are real sprites
  const missing = await page.evaluate(async kinds => {
    const { stations } = await import('/js/play/pixelfloor.js'), { sprite } = await import('/js/pixel.js');
    return ['hearth', ...kinds].flatMap(k => { const s = stations(k); return s.length ? s.filter(x => !sprite(`st_${x.s}`)).map(x => `${k}:${x.s}`) : [`${k}: none`]; });
  }, ALL);
  expect(missing).toEqual([]);
  for (const [i, kind] of ['hearth', ...ALL].entries()){
    await page.evaluate(i => window.wbDebugFloor(i), i);
    await expect.poll(() => page.evaluate(() => window.wbFloorView && window.wbFloorView.kind)).toBe(kind);
  }
  await frames(page, 5);
  expect(errors).toEqual([]);
});

test('a followed apprentice stays on screen, and messes draw', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await tower(page, request, 'Follow Fen', ['kitchen']);
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + interval '20 hours' where wizard_id = $1 and idx in (0, 1)`, [w.id]);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  await page.reload(); await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  await page.locator(`#named button[data-app="${t.apprentices[0].id}"]`).click();
  await page.locator('#ap-follow').click();
  // they may be at work by the Hearth, or at a meal in the Kitchen: wherever their day has them now
  await expect(page.locator('#tw-where')).toContainText(t.apprentices[0].at === 1 ? 'Kitchen' : 'Hearth');
  for (let i = 0; i < 4; i++){
    await frames(page, 20);
    const v = await page.evaluate(() => window.wbFloorView);
    expect(v.followed, 'the followed apprentice is drawn').toBeTruthy();
    expect(v.followed.name).toBe(t.apprentices[0].name);
    expect(v.followed.x).toBeGreaterThanOrEqual(0);
    expect(v.followed.x).toBeLessThanOrEqual(v.width);
  }
  expect(await page.evaluate(() => window.wbFloorView.mess)).toBe('puddle');
  expect(errors).toEqual([]);
});

// Shawn (Dec 20): tap an apprentice in a room to pull up their card and diary
test('tapping an apprentice in a room opens their card and diary', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await tower(page, request, 'Tappy Tam', ['kitchen', 'library']);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const a = t.apprentices.find(x => x.at != null) || t.apprentices[0];
  await page.evaluate(i => window.wbDebugFloor(i), a.at ?? 0);
  await expect.poll(() => page.evaluate(() => ((window.wbFloorView || {}).people || []).length)).toBeGreaterThan(0);
  const tap = (x, y) => info.project.name === 'phone' ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const box = await page.locator('#frame').boundingBox();
  // an empty spot high on the wall opens nothing
  await tap(box.x + 6, box.y + 6);
  await frames(page, 5);
  await expect(page.locator('#app-card')).toBeHidden();
  // where they are right now (they stroll, so read it just before the tap), on the figure itself
  const p = await page.evaluate(() => { const q = window.wbFloorView.people[0]; return {id: q.id, name: q.name, x: q.x, y: q.bottom - 14}; });
  const at = {x: box.x + p.x, y: box.y + p.y};
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [at.x, at.y]), 'nothing covers them').toBe('cv');
  await tap(at.x, at.y);
  await expect(page.locator('#app-card')).toBeVisible();
  await expect(page.locator('#ap-name')).toHaveText(p.name);
  await expect(page.locator('#ap-diary')).toBeAttached();
  // and Follow still works from a card opened this way
  await page.locator('#ap-follow').click();
  await expect.poll(() => page.evaluate(() => window.wbFollowing())).toBe(p.name);
  expect(errors).toEqual([]);
});

// Shawn (Dec 23) liked the visual review's rooms built round one big thing: js/roomset.js and js/rooms/
test('a room set fits a phone and a wide screen: every piece is a real sprite, standing inside the room', {tag: '@once'}, async ({page}) => {
  await page.goto('/play/art.html');
  const bad = await page.evaluate(async () => {
    const { SETS } = await import('/js/roomset.js'), { drawRoom } = await import('/js/roomart.js'), { sprite, loadAtlas } = await import('/js/pixel.js'), { light } = await import('/js/daylight.js');
    await loadAtlas(); const out = [];
    if (Object.keys(SETS).length < 33) out.push('sets are missing');
    for (const kind of Object.keys(SETS)) for (const [w, h] of [[180, 130], [156, 210], [180, 278], [374, 289], [520, 330]]) for (const m of [60, 780]){
      const floorY = Math.round(h*.7), at = `${kind} ${w}x${h} at ${m}`, room = drawRoom(kind, w, h, floorY, 7, light(m));
      if (!room.props || !room.lights.length) out.push(`${at}: not a set`);
      for (let i = 3; i < room.pix.d.length; i += 4) if (!room.pix.d[i]){ out.push(`${at}: a hole in the wall`); break; }
      for (const p of room.props){
        const q = sprite(p.fire ? `${p.s}_0` : p.s); if (!q){ out.push(`${at}: no sprite ${p.s}`); continue; }
        if (![p.x, p.y].every(Number.isFinite)) out.push(`${at}: ${p.s} has no place`);
        if (p.front && (p.y > h || p.y < floorY - 2)) out.push(`${at}: ${p.s} is not on the floor`);
        // what stands on the floor is not cut in half by the wall
        if (!p.hang && q.ay > 0 && p.y > floorY - 4 && (p.x - q.w*.25 < 0 || p.x + q.w*.25 > w)) out.push(`${at}: ${p.s} is through the wall`);
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test('every kind of mess has its own two pictures', {tag: '@once'}, async ({page}) => {
  const marks = (await sql(`select distinct mark from wb.foes where mark is not null union select distinct mark from wb.bigbad_variants where mark is not null union select distinct mark from wb.tea_chaos where mark is not null`)).map(r => r.mark);
  expect(marks.length).toBeGreaterThan(5);
  await page.goto('/play/art.html');
  const missing = await page.evaluate(async marks => { const { sprite, loadAtlas } = await import('/js/pixel.js'); await loadAtlas(); return marks.flatMap(m => [0, 1].filter(i => !sprite(`mess_${m}_${i}`)).map(i => `${m} ${i}`)); }, marks);
  expect(missing).toEqual([]);
});

test('a room nobody works in says so, and a tap on the sign opens the Minions', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await tower(page, request, 'Empty Em', ['garden', 'laundry']);
  await sql(`update wb.towers set minions = 0, settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`delete from wb.apprentices where wizard_id = $1`, [w.id]);
  await page.reload(); await visible(page, 'tower');
  const there = (await call(request, 'wb_tower', {spell: w.spell})).apprentices.map(a => a.at), empty = [1, 2].find(i => !there.includes(i));
  await page.evaluate(i => window.wbDebugFloor(i), empty);
  await expect.poll(() => page.evaluate(() => !!(window.wbFloorView || {}).empty)).toBe(true);
  const box = await page.locator('#frame').boundingBox(), sign = await page.evaluate(() => window.wbFloorView.empty), x = box.x + sign.x, y = box.y + sign.y - 4;
  info.project.name === 'phone' ? await page.touchscreen.tap(x, y) : await page.mouse.click(x, y);
  await expect(page.locator('#lane-min')).toBeInViewport();
  expect(errors).toEqual([]);
});
