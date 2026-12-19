// Apprentices who mingle and fall in love, part 4: hard times and small pets (design:
// https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc, "Hard times"). Rare and sincere, never caused by
// a player, nobody a villain, never in the Chronicle, and no apprentice ever dies. Found pets grow old
// or run off; shop pets never die. The gentle diaries switch turns it all off for a tower.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let rates, econ;
test.beforeAll(async () => {
  rates = (await sql(`select value from wb.config where key = 'life'`))[0].value;
  econ = (await sql(`select value from wb.config where key = 'econ'`))[0].value;
});
test.beforeEach(async () => { await resetLimits(); await clearTowers(); });
test.afterEach(async () => {
  await sql(`update wb.config set value = $1 where key = 'life'`, [rates]);
  await sql(`update wb.config set value = $1 where key = 'econ'`, [econ]);
});
const setLife = o => sql(`update wb.config set value = value || $1::jsonb where key = 'life'`, [JSON.stringify(o)]);
const QUIET = {happening: 0, sick: 0, fad: 0, feud: 0, visit: 0, event: 0, goal: 0, weather: 0, friend: 0, love: 0, meet: 0, best: 0, mentor: 0,
  help: 0, tidy: 0, tournament: 0, errand: 0, visit_friend: 0, letter: 0, love_letter: 0, pine: 0, dance: 0, part: 0, jealous: 0, rival: 0,
  hard: 0, worry: 0, living: 0, pet_find: 0, pet_day: 0, pet_run: 0, pet_memory: 0, steady: 0, ritual: 0, resolve: 0, court: 0};
const only = k => ({hard: 100, hard_kinds: {ill: 0, injury: 0, heartbreak: 0, home: 0, dream: 0, rift: 0, keepsake: 0, [k]: 1}});

async function tower(request, n){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Hd${i} ${w.id.slice(0, 4)}`]);
  await sql(`update wb.apprentices set joined_at = now() - interval '6 days' where wizard_id = $1`, [w.id]);   // 48 game days
  const rows = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id`, [w.id]);
  return {w, ids: rows.map(r => String(r.id)), names: Object.fromEntries(rows.map(r => [r.id, r.name]))};
}
const life = (request, w, id) => call(request, 'wb_apprentice', {spell: w.spell, id});
const readAll = async (request, t) => { for (const id of t.ids) await life(request, t.w, id); };
const bond = (x, y, kind, ago) => sql(`insert into wb.bonds (a, b, kind, since) values (least($1::bigint, $2::bigint), greatest($1::bigint, $2::bigint), $3, wb.game_day(now()) - $4::int)`, [x, y, kind, ago]);
const marks = (ids, where = 'true') => sql(`select apprentice_id::text as me, other::text as other, kind, key, role, step, len, day::text as day from wb.life_marks
  where apprentice_id = any($1::bigint[]) and ${where} order by day, apprentice_id`, [ids]);
const pages = ids => sql(`select apprentice_id::text as me, day::text as day, text, keys from wb.diary where apprentice_id = any($1::bigint[]) order by day`, [ids]);
const pageOf = (all, me, day) => all.find(p => p.me === me && p.day === day);
const NEVER_DIES = /\bHd\d \w+ (died|is dead|passed away)/;

test('a serious illness: in bed for days, never catching, friends worry, and now and then it leaves something for good', async ({request}) => {
  await setLife({...QUIET, ...only('ill'), lasting: 100, worry: 100, hard_gap: 100});
  const T = await tower(request, 3);
  await bond(T.ids[0], T.ids[1], 'friend', 40); await bond(T.ids[1], T.ids[2], 'friend', 40);
  await readAll(request, T);
  const ill = await marks(T.ids, `kind = 'sick'`);
  expect(ill.length).toBeGreaterThan(6);
  for (const m of ill){ expect(m.key).toMatch(/^hd_ill_\d$/); expect(m.other).toBeNull(); expect(m.len).toBeGreaterThanOrEqual(7); expect(m.len).toBeLessThanOrEqual(12); }
  // one at a time per apprentice (the gap), and never caught from someone
  const starts = ill.filter(m => m.step === 1);
  expect(new Set(starts.map(m => m.me)).size).toBe(starts.length);
  // in bed, not at work, and the diary says so
  const all = await pages(T.ids);
  const first = starts[0];
  const r = (await sql(`select wb.routine_of($1, $2::date) r`, [first.me, first.day]))[0].r;
  expect(r.blocks.some(b => b.what === 'work')).toBe(false);
  const p1 = pageOf(all, first.me, first.day);
  expect(p1.keys).toContain(first.key);
  expect(p1.keys.some(k => k.startsWith('work_'))).toBe(false);
  // friends worry
  const worry = await marks(T.ids, `kind = 'hard' and key = 'hd_worry'`);
  expect(worry.length).toBeGreaterThan(0);
  for (const m of worry) expect(m.other).not.toBe(m.me);
  // it ends, and (lasting: 100) leaves a winter cough or tiredness
  const done = ill.find(m => m.step === m.len);
  expect(done).toBeTruthy();
  const [a] = await sql(`select condition, condition_on::text as on from wb.apprentices where id = $1`, [done.me]);
  expect(['cough', 'tired']).toContain(a.condition);
  expect(a.on).toBe(done.day);
  const card = await life(request, T.w, done.me);
  expect(card.condition).toMatch(/cough|tires/);
  expect(card.story.map(s => s.text).join(' ')).toMatch(/Fell very ill with/);
  // never in the Chronicle, and no apprentice ever dies
  expect((await sql(`select 1 from wb.chronicle where wizard_id = $1 and kind not in ('place', 'tower', 'apprentice')`, [T.w.id])).length).toBe(0);
  for (const p of all) expect(p.text).not.toMatch(NEVER_DIES);
});

test('an accident heals, and a few leave a cane, a stiff hand or a weak eye; they keep working their way', async ({request}) => {
  await setLife({...QUIET, ...only('injury'), lasting: 100, hard_gap: 100, living: 100});
  const T = await tower(request, 2);
  await readAll(request, T);
  const inj = await marks(T.ids, `kind = 'sick'`);
  for (const m of inj) expect(m.key).toMatch(/^hd_inj_\d$/);
  const done = inj.find(m => m.step === m.len);
  const [a] = await sql(`select condition from wb.apprentices where id = $1`, [done.me]);
  expect(['cane', 'hand', 'eye']).toContain(a.condition);
  const card = await life(request, T.w, done.me);
  expect(card.condition).toMatch(/cane|hand|eye/);
  expect(card.story.map(s => s.text).join(' ')).toMatch(/Learned to live with/);
  // back at work afterwards, and now and then it comes up in their own words
  const all = (await pages([done.me])).filter(p => p.day > done.day);
  if (all.length) expect(all.some(p => p.keys.some(k => k.startsWith('work_')))).toBe(true);
  if (all.length > 1) expect(all.some(p => p.keys.includes('hard_living'))).toBe(true);
});

test('heartbreak: a sweetheart moves on, gently; both write about it, and a promise always holds', async ({request}) => {
  await setLife({...QUIET, ...only('heartbreak'), hard_gap: 100});
  const T = await tower(request, 4);
  await bond(T.ids[0], T.ids[1], 'sweetheart', 30);
  await bond(T.ids[2], T.ids[3], 'steady', 30);
  await sql(`update wb.bonds set promised = wb.game_day(now()) - 20 where a = least($1::bigint, $2::bigint)`, [T.ids[2], T.ids[3]]);
  await readAll(request, T);
  const hb = await marks(T.ids, `kind = 'hard' and key = 'hd_heartbreak'`);
  const a = hb.find(m => m.role === 'a' && m.step === 1), b = hb.find(m => m.role === 'b');
  expect(a.other).toBe(b.me); expect(b.other).toBe(a.me);
  expect([T.ids[0], T.ids[1]]).toContain(a.me);
  expect(a.len).toBe(6);
  expect((await sql(`select 1 from wb.bonds where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [T.ids[0], T.ids[1]])).length).toBe(0);
  expect((await sql(`select faded from wb.pairs where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [T.ids[0], T.ids[1]]))[0]?.faded ?? 'faded').toBeTruthy();
  // the promised pair never breaks up
  expect((await sql(`select kind from wb.bonds where a = least($1::bigint, $2::bigint)`, [T.ids[2], T.ids[3]]))[0].kind).toBe('steady');
  const all = await pages(T.ids);
  const pa = pageOf(all, a.me, a.day), pb = pageOf(all, b.me, b.day);
  expect(pa.text).toContain(T.names[a.other]);
  expect(pb.text).toContain(T.names[b.other]);
  expect((await life(request, T.w, a.me)).story.map(s => s.text)).toContain(`Had their heart broken when ${T.names[a.other]} moved on`);
});

test('news from home comes by letter; family may die far away, apprentices never do', async ({request}) => {
  await setLife({...QUIET, ...only('home'), hard_gap: 100});
  const T = await tower(request, 4);
  await readAll(request, T);
  const hm = await marks(T.ids, `kind = 'hard' and key = 'hd_home' and step = 1`);
  expect(hm.length).toBe(T.ids.length);
  const all = await pages(T.ids);
  const kin = (await sql(`select text from wb.life_lines where kind = 'hard_kin'`)).map(r => r.text);
  const told = hm.map(m => pageOf(all, m.me, m.day)).filter(Boolean);
  expect(told.length).toBeGreaterThan(0);
  expect(told.every(p => /letter|news|home/i.test(p.text))).toBe(true);
  for (const p of told) if (/died|passed away/.test(p.text)) expect(kin.some(k => p.text.toLowerCase().includes(k))).toBe(true);
  for (const p of all) expect(p.text).not.toMatch(NEVER_DIES);
});

test('a dream that will not happen is grieved, then a new one begins', async ({request}) => {
  await setLife({...QUIET, ...only('dream'), hard_gap: 100});
  const T = await tower(request, 1);
  await sql(`update wb.apprentices set life = coalesce(life, '{}') || '{"goal_step": 3}' where id = $1`, [T.ids[0]]);
  const [{goal: old}] = await sql(`select goal from wb.apprentices where id = $1`, [T.ids[0]]);
  await readAll(request, T);
  const dr = await marks(T.ids, `kind = 'hard' and key = 'hd_dream'`);
  expect(dr[0].step).toBe(1);
  const [a] = await sql(`select goal, life from wb.apprentices where id = $1`, [T.ids[0]]);
  const card = await life(request, T.w, T.ids[0]);
  expect(card.story.map(s => s.text)).toContain(`Gave up a dream: ${old}`);
  if (dr.some(m => m.step === 4) && dr.find(m => m.step === 4).day < (await sql(`select wb.game_day(now())::text d`))[0].d){
    expect(a.goal).not.toBe(old);
    expect(a.life.goal_step).toBe(0);
  }
});

test('a falling-out for good ends a friendship, told from both sides; a lost keepsake meets a kindness', async ({request}) => {
  await setLife({...QUIET, ...only('rift'), hard_gap: 100});
  const T = await tower(request, 2);
  await bond(T.ids[0], T.ids[1], 'best', 30);
  await readAll(request, T);
  const rf = await marks(T.ids, `kind = 'hard' and key = 'hd_rift' and step = 1`);
  expect(rf.map(m => m.me).sort()).toEqual([T.ids[0], T.ids[1]].sort());
  expect((await sql(`select 1 from wb.bonds where a = least($1::bigint, $2::bigint)`, [T.ids[0], T.ids[1]])).length).toBe(0);

  await clearTowers(); await resetLimits();
  await setLife({...QUIET, ...only('keepsake'), hard_gap: 100});
  const K = await tower(request, 2);
  await bond(K.ids[0], K.ids[1], 'friend', 30);
  await readAll(request, K);
  const kp = await marks(K.ids, `kind = 'hard' and key = 'hd_keepsake'`);
  // (the kindness comes from a friend, so only the two friends are sure to get one)
  const done = kp.find(m => m.step === 3 && [K.ids[0], K.ids[1]].includes(m.me));
  const items = (await sql(`select text from wb.life_lines where kind = 'hard_keepsake'`)).map(r => r.text);
  const pg = done && pageOf(await pages(K.ids), done.me, done.day);
  if (pg) expect(items.some(i => pg.text.includes(i)), pg.text).toBe(true);
});

test('small pets: found, loved, grown old and missed; some run off; shop pets never die', async ({request}) => {
  await setLife({...QUIET, pet_find: 100, pet_life: [4, 4], pet_day: 100});
  const T = await tower(request, 2);
  // a cat from the shop, long ago: never dies
  await sql(`insert into wb.pets (apprentice_id, kind, name, at) values ($1, 'cat', 'Tibbles', now() - interval '6 days')`, [T.ids[0]]);
  await readAll(request, T);
  const pets = await sql(`select apprentice_id::text as me, kind, name, found, gone::text as gone, gone_how, at from wb.pets where apprentice_id = any($1::bigint[]) order by id`, [T.ids]);
  expect(pets.find(p => p.name === 'Tibbles').gone).toBeNull();
  const found = pets.filter(p => p.found);
  expect(found.length).toBeGreaterThan(1);
  const kinds = (await sql(`select split_part(text, ':', 1) k from wb.life_lines where kind = 'pet_kind'`)).map(r => r.k);
  for (const p of found) expect(kinds).toContain(p.kind);
  expect(kinds).not.toContain('cat');
  const old = found.find(p => p.gone_how === 'old');
  expect(old).toBeTruthy();
  const ks = (await marks([old.me], `kind = 'pet'`)).map(m => m.key);
  for (const k of ['p_get', 'p_old', 'p_lost']) expect(ks).toContain(k);
  // the card keeps the living ones only, and the life story remembers
  const card = await life(request, T.w, old.me);
  expect(card.pets.map(p => p.name)).not.toContain(old.name);
  const story = card.story.map(s => s.text);
  expect(story).toContain(`Took in ${old.name} the ${old.kind}`);
  expect(story).toContain(`Said goodbye to ${old.name} the ${old.kind}`);

  await clearTowers(); await resetLimits();
  await setLife({...QUIET, pet_find: 100, pet_run: 1000});
  const R = await tower(request, 1);
  await readAll(request, R);
  const ran = await sql(`select gone_how from wb.pets where apprentice_id = $1 and found`, [R.ids[0]]);
  expect(ran.some(p => p.gone_how === 'ran')).toBe(true);
});

test('gentle diaries: no hard times start and found pets live on; the switch is in wb_prefs', async ({request}) => {
  await setLife({...QUIET, hard: 100, pet_find: 100, pet_life: [2, 2], pet_run: 1000});
  const T = await tower(request, 3);
  const r = await call(request, 'wb_prefs', {spell: T.w.spell, gentle: true});
  expect(r).toEqual({no_pranks: false, gentle: true});
  expect((await call(request, 'wb_me', {spell: T.w.spell})).gentle).toBe(true);
  await readAll(request, T);
  expect((await marks(T.ids, `(kind = 'hard' and key <> 'hd_worry') or (kind = 'sick')`)).length).toBe(0);
  const pets = await sql(`select gone from wb.pets where apprentice_id = any($1::bigint[]) and found`, [T.ids]);
  expect(pets.length).toBeGreaterThan(0);
  for (const p of pets) expect(p.gone).toBeNull();
  // the gnome is left alone
  expect(await call(request, 'wb_prefs', {spell: T.w.spell, no_pranks: true})).toEqual({no_pranks: true, gentle: true});
  expect(await call(request, 'wb_prefs', {spell: T.w.spell, gentle: false})).toEqual({no_pranks: true, gentle: false});
});

test('someone going through a hard time dips the tower Mood a little', async ({request}) => {
  await setLife({...QUIET});
  const T = await tower(request, 4);
  const mood = async () => (await sql(`select wb.mood_now($1) m`, [T.w.id]))[0].m;
  const before = await mood();
  for (const id of T.ids.slice(0, 2)) await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, wb.game_day(now()), 'sick', 'hd_ill_0', 2, 8)`, [id]);
  expect(before - await mood()).toBeCloseTo(0.06, 5);
  for (const id of T.ids.slice(2)) await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, wb.game_day(now()), 'hard', 'hd_home', 1, 5)`, [id]);
  expect(before - await mood()).toBeCloseTo(0.09, 5);   // never more than hard_max
});
