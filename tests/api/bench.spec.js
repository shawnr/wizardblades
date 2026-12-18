// The founder's bench: drill attacks and drill Big Bads for testing. Only a wizard
// holding the founder's key can pull a lever; drills leave the threat alone and are
// marked in the chronicle; the real weekly forecast stays where it was.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot, setFounderKey, FOUNDER_KEY, newIp } from '../helpers.js';

test.describe.configure({mode: 'serial'});
const clean = async () => {
  await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`);
};
test.afterAll(async () => { await clean(); await sql(`delete from wb.config where key = 'early_hash'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await clean(); await setFounderKey();
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
});

async function founder(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await call(request, 'wb_tower', {spell: w.spell});   // the real Big Bad goes on the calendar
  return w;
}
const lever = (request, w, act, minutes = 0, early = FOUNDER_KEY, ip) => rpc(request, 'wb_bench', {spell: w.spell, early, act, minutes}, ip);

test('only the founder\'s key opens the bench, and wrong keys lock it', async ({request}) => {
  const w = await founder(request);
  const ip = newIp();
  let r = await lever(request, w, 'look', 0, 'not the key', ip);
  expect(r.ok).toBe(false);
  expect(r.error).toMatch(/Only the founder/);
  r = await lever(request, w, 'attack', 0, null, ip);
  expect(r.ok).toBe(false);
  expect(await sql('select * from wb.invasions where drill')).toHaveLength(0);
  r = await rpc(request, 'wb_bench', {spell: 'no such spell', early: FOUNDER_KEY, act: 'look'});
  expect(r.ok).toBe(false);
  for (let i = 0; i < 8; i++) await lever(request, w, 'look', 0, 'guess ' + i, ip);
  r = await lever(request, w, 'look', 0, FOUNDER_KEY, ip);
  expect(r.error).toMatch(/locked/);
  await resetLimits();
  r = await lever(request, w, 'look');
  expect(r.ok).toBe(true);
  expect(r.body.founder).toBe(true);
  expect(r.body.bigbads.filter(b => !b.drill)).toHaveLength(1);
  r = await lever(request, w, 'pull the moon');
  expect(r.error).toMatch(/no lever/);
});

test('a drill attack hits only the founder\'s tower, right away or later', async ({request}) => {
  const w = await founder(request);
  const other = await founder(request);
  let s = (await lever(request, w, 'attack', 10)).body;
  const band = s.attacks.find(a => a.drill);
  expect(band).toBeTruthy();
  const [row] = await sql('select * from wb.invasions where id = $1', [band.id]);
  expect(row.targets).toEqual([w.id]);
  expect(Date.parse(row.arrives_at) - Date.now()).toBeGreaterThan(9 * 60e3);
  // the founder sees it coming on the tower
  const t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.attacks.some(a => a.id === band.id)).toBe(true);
  // land it now
  s = (await lever(request, w, 'attacks_now')).body;
  expect(s.attacks.some(a => a.id === band.id)).toBe(false);
  const [done] = await sql('select * from wb.invasions where id = $1', [band.id]);
  expect(done.outcome).toMatch(/rout|standoff|shenanigans/);
  // and a band that lands the moment it's made
  await lever(request, w, 'attack', 0);
  const drills = await sql('select * from wb.invasions where drill order by id');
  expect(drills).toHaveLength(2);
  expect(drills.every(d => d.outcome)).toBe(true);
  expect(drills.every(d => !d.targets.includes(other.id))).toBe(true);
  const me = await call(request, 'wb_tower', {spell: w.spell});
  expect(me.last_raid).toBeTruthy();
});

test('drills leave the threat alone and are marked in the chronicle', async ({request}) => {
  const w = await founder(request);
  const helper = await founder(request);
  await sql(`update wb.config set value = '1.5' where key = 'threat'`);
  await lever(request, w, 'attack', 5);
  const [band] = await sql('select id from wb.invasions where drill');
  // a neighbour helps, so the chronicle tells of it
  await sql('insert into wb.pledges (invasion_id, wizard_id, mana) values ($1, $2, 5)', [band.id, helper.id]);
  await lever(request, w, 'attacks_now');
  const [th] = await sql(`select (value #>> '{}')::float as v from wb.config where key = 'threat'`);
  expect(th.v).toBeCloseTo(1.5, 5);
  // the line goes to the founder's tower log, not the world chronicle
  const help = await sql(`select text, kind, wizard_id from wb.chronicle where text like '(A drill)%' order by id desc limit 1`);
  expect(help[0].kind).toBe('tower');
  expect(help[0].wizard_id).toBe(w.id);
});

test('a drill Big Bad: forecast, waves on demand, finished, and the real one untouched', async ({request}) => {
  const w = await founder(request);
  const [real] = await sql('select * from wb.bigbads where outcome is null and not drill');
  await sql(`update wb.config set value = '2.0' where key = 'bb_threat'`);
  let s = (await lever(request, w, 'bigbad', 10)).body;
  let drill = s.bigbads.find(b => b.drill);
  expect(drill.wave).toBe(0);
  expect(Date.parse(drill.arrives_at) - Date.now()).toBeGreaterThan(9 * 60e3);
  // only one drill at a time
  const again = await lever(request, w, 'bigbad', 0);
  expect(again.error).toMatch(/already/);
  // the tower shows the drill first: it comes sooner
  let t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.bigbad.id).toBe(drill.id);
  // Next wave: it arrives now, then each press ends the wave that's on
  s = (await lever(request, w, 'wave')).body;
  expect(s.bigbads.find(b => b.drill).wave).toBe(1);
  s = (await lever(request, w, 'wave')).body;
  expect(s.bigbads.find(b => b.drill).wave).toBe(2);
  let [row] = await sql('select done from wb.bigbads where id = $1', [drill.id]);
  expect(row.done).toBe(1);
  // finish it off
  s = (await lever(request, w, 'finish')).body;
  expect(s.bigbads.some(b => b.drill)).toBe(false);
  [row] = await sql('select * from wb.bigbads where id = $1', [drill.id]);
  expect(row.outcome).toMatch(/rout|standoff|shenanigans/);
  expect(row.done).toBe(5);
  const [bb] = await sql(`select (value #>> '{}')::float as v from wb.config where key = 'bb_threat'`);
  expect(bb.v).toBeCloseTo(2.0, 5);
  const [line] = await sql(`select text, kind, wizard_id from wb.chronicle where at = (select arrives_at from wb.bigbads where id = $1)`, [drill.id]);
  expect(line.text).toMatch(/^\(A drill\) /);
  expect(line.kind).toBe('tower');
  expect(line.wizard_id).toBe(w.id);
  // the real forecast is still where it was
  const [still] = await sql('select * from wb.bigbads where id = $1', [real.id]);
  expect(still.outcome).toBeNull();
  expect(+still.arrives_at).toBe(+real.arrives_at);
  t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.last_bigbad).toBeTruthy();
  expect(String(t.bigbad.id)).toBe(String(real.id));
});

test('drills only touch the founder: other wizards never see, fight, or feel them', async ({request}) => {
  const w = await founder(request);
  const other = await founder(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [other.id]);
  const before = (await sql('select mana, odd, tea from wb.towers where wizard_id = $1', [other.id]))[0];
  // a drill band: the other wizard can't see it or send help
  await lever(request, w, 'attack', 30);
  const [band] = await sql('select id from wb.invasions where drill');
  let t = await call(request, 'wb_tower', {spell: other.spell});
  expect(t.attacks.some(a => String(a.id) === String(band.id))).toBe(false);
  const help = await rpc(request, 'wb_help', {spell: other.spell, attack: band.id, mana: 10});
  expect(help.ok).toBe(false);
  // a drill Big Bad, live now: the other wizard sees only the real forecast and can't cast into it
  await lever(request, w, 'bigbad', 0);
  const [drill] = await sql('select * from wb.bigbads where drill and outcome is null');
  expect(drill.drill_by).toBe(w.id);
  t = await call(request, 'wb_tower', {spell: other.spell});
  expect(String(t.bigbad.id)).not.toBe(String(drill.id));
  const cast = await rpc(request, 'wb_cast', {spell: other.spell, key: 'spark'});
  expect(cast.error).toMatch(/isn't here/);
  const chat = await call(request, 'wb_chat', {spell: other.spell});
  expect(chat.open).toBe(false);
  // the founder sees it and can cast
  t = await call(request, 'wb_tower', {spell: w.spell});
  expect(String(t.bigbad.id)).toBe(String(drill.id));
  // the siege settles only the founder's tower
  await lever(request, w, 'finish');
  const raids = await sql('select wizard_id from wb.bigbad_raids where bigbad_id = $1', [drill.id]);
  expect(raids.map(r => r.wizard_id)).toEqual([w.id]);
  const casts = await sql('select distinct wizard_id from wb.siege_casts where bigbad_id = $1', [drill.id]);
  expect(casts.map(r => r.wizard_id)).toEqual([w.id]);
  const after = (await sql('select mana, odd, tea from wb.towers where wizard_id = $1', [other.id]))[0];
  expect(after.odd).toBe(before.odd);
  expect(await sql(`select 1 from wb.floors where wizard_id = $1 and mess is not null`, [other.id])).toHaveLength(0);
  t = await call(request, 'wb_tower', {spell: other.spell});
  expect(t.last_bigbad).toBeNull();
  // and the world chronicle never mentions it
  const world = await call(request, 'wb_world', {spell: other.spell});
  expect(JSON.stringify(world)).not.toContain('(A drill)');
});

test('nothing to hurry, calling drills off, and a wizard with no tower', async ({request}) => {
  const w = await founder(request);
  let r = await lever(request, w, 'wave');
  expect(r.error).toMatch(/No drill Big Bad/);
  r = await lever(request, w, 'finish');
  expect(r.error).toMatch(/No drill Big Bad/);
  await lever(request, w, 'attack', 30);
  await lever(request, w, 'bigbad', 30);
  const s = (await lever(request, w, 'calloff')).body;
  expect(s.attacks.some(a => a.drill)).toBe(false);
  expect(s.bigbads.some(b => b.drill)).toBe(false);
  expect(s.bigbads).toHaveLength(1);   // the real one stays
  const homeless = await makeWizard(request);
  r = await lever(request, homeless, 'look');
  expect(r.ok).toBe(true);
  r = await lever(request, homeless, 'attack');
  expect(r.error).toMatch(/tower will stand/);
  await sql(`update wb.config set value = 'false' where key = 'towers_open'`);
  r = await lever(request, w, 'bigbad');
  expect(r.error).toMatch(/not risen/);
});

test('the restart lever takes the founder\'s tower back to a lone Hearth and keeps the wizard', async ({request}) => {
  const w = await founder(request);
  const other = await founder(request);
  const [spot] = await sql('select x, y, placed_at from wb.towers where wizard_id = $1', [w.id]);
  // a tower that has been at it a while
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library'), ($1, 2, 'kitchen'), ($1, 3, 'forge')`, [w.id]);
  await sql(`update wb.towers set mana = 9000, lore = 500, odd = 77, blades = 12, minions = 40, tea = 1, foreman = true, queue = '{garden}', clipboard = 2 where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Old Hand', 'hums'), ($1, 'Older Hand', 'whistles')`, [w.id]);
  const [guest] = await sql(`insert into wb.apprentices (wizard_id, name, quirk, away_since, away_to) values ($1, 'Visiting Vi', 'naps', now(), $2) returning id`, [other.id, w.id]);
  await sql(`insert into wb.decor (wizard_id, key) values ($1, 'bunting')`, [w.id]);
  await sql(`insert into wb.chronicle (text, kind, wizard_id) values ('An old tower story.', 'tower', $1)`, [w.id]);
  await lever(request, w, 'attack', 30);
  const before = await call(request, 'wb_tower', {spell: other.spell});

  // a wrong key pulls nothing
  let r = await lever(request, w, 'restart', 0, 'not the key');
  expect(r.ok).toBe(false);
  expect(await sql('select 1 from wb.floors where wizard_id = $1', [w.id])).toHaveLength(4);

  r = await lever(request, w, 'restart');
  expect(r.ok).toBe(true);
  expect(r.body.attacks.some(a => a.drill)).toBe(false);
  const floors = await sql('select idx, kind from wb.floors where wizard_id = $1', [w.id]);
  expect(floors).toEqual([{idx: 0, kind: 'hearth'}]);
  const [t] = await sql('select * from wb.towers where wizard_id = $1', [w.id]);
  expect([t.x, t.y, String(t.placed_at)]).toEqual([spot.x, spot.y, String(spot.placed_at)]);
  expect(t.lore).toBe(0);
  expect(t.odd).toBe(0);
  expect(t.blades).toBe(0);
  expect(t.foreman).toBe(false);
  expect(t.queue).toEqual([]);
  expect(t.tea).toBeLessThan(1);
  expect(t.mana).toBeLessThan(100);
  expect(await sql(`select 1 from wb.apprentices where wizard_id = $1 and name in ('Old Hand', 'Older Hand')`, [w.id])).toHaveLength(0);
  expect(await sql('select 1 from wb.decor where wizard_id = $1', [w.id])).toHaveLength(0);
  const log = await sql(`select text from wb.chronicle where wizard_id = $1 and kind = 'tower'`, [w.id]);
  expect(log.map(l => l.text).join(' ')).not.toContain('old tower story');
  expect(log.map(l => l.text).join(' ')).toContain('began again');
  // the guest goes home; the other tower is untouched
  const [g] = await sql('select away_to, away_since from wb.apprentices where id = $1', [guest.id]);
  expect(g).toEqual({away_to: null, away_since: null});
  const after = await call(request, 'wb_tower', {spell: other.spell});
  expect(after.floors.length).toBe(before.floors.length);
  // the wizard, their spell and the bench still work, and the tower plays like a new one
  const mine = await call(request, 'wb_tower', {spell: w.spell});
  expect(mine.you).toBe(true);
  expect(mine.floors).toHaveLength(1);
  expect((await lever(request, w, 'look')).body.founder).toBe(true);
  // restarting a wizard with no tower does nothing, and the one-off in the migration
  // finds no "shawnrah" in the test database
  await sql('select wb.restart_tower(gen_random_uuid())');
});
