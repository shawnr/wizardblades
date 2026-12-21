// Apprentices who mingle and fall in love, part 3 (design: https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc):
// letters by Rookery or Bell Tower, love across towers, Ballroom dance nights, promises, kind partings
// and a line or two of jealousy.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let rates;
test.beforeAll(async () => { rates = (await sql(`select value from wb.config where key = 'life'`))[0].value; });
// hard times (tests/api/hard.spec.js) start at random; these tests are about other things
test.beforeEach(async () => { await resetLimits(); await clearTowers();
  await sql(`update wb.config set value = value || '{"hard": 0}'::jsonb where key = 'life'`); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'life'`, [rates]); });
const setLife = o => sql(`update wb.config set value = value || $1::jsonb where key = 'life'`, [JSON.stringify(o)]);
const QUIET = {happening: 0, sick: 0, fad: 0, feud: 0, visit: 0, event: 0, goal: 0, weather: 0, friend: 0, love: 0, meet: 0, best: 0, mentor: 0,
  help: 0, tidy: 0, tournament: 0, errand: 0, visit_friend: 0, letter: 0, love_letter: 0, pine: 0, dance: 0, part: 0, jealous: 0, rival: 0};

async function tower(request, n, floors = []){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of floors.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Ltr${i} ${w.id.slice(0, 4)}`]);
  await sql(`update wb.apprentices set joined_at = now() - interval '4 days' where wizard_id = $1`, [w.id]);
  const rows = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id`, [w.id]);
  const name = (await sql(`select name from wb.wizards where id = $1`, [w.id]))[0].name;
  return {w, name, ids: rows.map(r => r.id), names: Object.fromEntries(rows.map(r => [r.id, r.name]))};
}
const life = (request, w, id) => call(request, 'wb_apprentice', {spell: w.spell, id});
const readAll = async (request, ...towers) => { for (const t of towers) for (const id of t.ids) await life(request, t.w, id); };
const bond = (x, y, kind, ago, by = null) => sql(`insert into wb.bonds (a, b, kind, since, by_id) values (least($1::bigint, $2::bigint), greatest($1::bigint, $2::bigint), $3, wb.game_day(now()) - $4::int, $5)`,
  [x, y, kind, ago, by]);
const marksOf = (ids, kind) => sql(`select apprentice_id::text as me, other::text as other, key, role, day::text as day from wb.life_marks
  where kind = $2 and apprentice_id = any($1::bigint[]) order by day, apprentice_id`, [ids, kind]);
const today = async () => (await sql(`select wb.game_day(now())::text d`))[0].d;
const pageOf = async (id, day) => (await sql(`select text from wb.diary where apprentice_id = $1 and day = $2::date`, [id, day]))[0]?.text;

test('friends in two towers write letters when either tower has a Rookery or a Bell Tower', async ({request}) => {
  await setLife({...QUIET, letter: 100});
  const A = await tower(request, 2, ['rookery']), B = await tower(request, 2), C = await tower(request, 2);
  await bond(A.ids[0], B.ids[0], 'friend', 20);
  await bond(B.ids[1], C.ids[0], 'friend', 20);     // neither B nor C sends post
  await readAll(request, A, B, C);
  const ls = await marksOf([...A.ids, ...B.ids, ...C.ids], 'letter');
  expect(ls.length).toBeGreaterThan(4);
  // only the pair with a Rookery between them; the first letter makes them pen pals
  for (const m of ls) expect([String(A.ids[0]), String(B.ids[0])]).toContain(m.me);
  expect(ls[0].key).toBe('l_penpal');
  expect(ls.filter(m => m.key === 'l_penpal').length).toBe(2);
  expect(new Set(ls.map(m => m.key))).toEqual(new Set(['l_penpal', 'l_letter']));
  // a writer and a reader each time
  for (const day of new Set(ls.map(m => m.day))) expect(ls.filter(m => m.day === day).map(m => m.role).sort()).toEqual(['a', 'b']);
  const p = (await sql(`select letters from wb.pairs where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [A.ids[0], B.ids[0]]))[0];
  expect(p.letters).toBeGreaterThan(2);
  // the diary tells it, naming the pen pal (a page that day mentions them)
  const t = await today();
  const got = ls.find(m => m.day < t && m.me === String(B.ids[0]));
  expect(await pageOf(got.me, got.day)).toContain(A.names[A.ids[0]]);
});

test('sweethearts far apart send love letters, and miss each other', async ({request}) => {
  await setLife({...QUIET, love_letter: 100});
  const A = await tower(request, 1, ['belfry']), B = await tower(request, 1);
  await bond(A.ids[0], B.ids[0], 'sweetheart', 10);
  await sql(`insert into wb.pairs (a, b, seen, met_on, met_at, last, letters) values (least($1::bigint, $2::bigint), greatest($1::bigint, $2::bigint), 3, wb.game_day(now()) - 20, 'x', wb.game_day(now()) - 20, 2)`, [A.ids[0], B.ids[0]]);
  await readAll(request, A, B);
  const ls = await marksOf([A.ids[0], B.ids[0]], 'letter');
  expect(ls.length).toBeGreaterThan(4);
  expect(new Set(ls.map(m => m.key))).toEqual(new Set(['l_love']));

  await clearTowers(); await resetLimits();
  await setLife({...QUIET, pine: 100});
  const C = await tower(request, 1), D = await tower(request, 1);
  await bond(C.ids[0], D.ids[0], 'steady', 50);
  await readAll(request, C, D);
  const pine = await marksOf([C.ids[0], D.ids[0]], 'letter');
  expect(pine.length).toBeGreaterThan(4);
  for (const m of pine) expect(m).toMatchObject({key: 'l_pine', role: 'a'});
});

test('love works across towers: courting from afar turns into sweethearts, once', async ({request}) => {
  await setLife({...QUIET, resolve: 100, yes: 100, single: 0});
  const A = await tower(request, 1), B = await tower(request, 1);
  await bond(A.ids[0], B.ids[0], 'courting', 5, A.ids[0]);
  await readAll(request, A, B);
  const b = (await sql(`select kind from wb.bonds where a = least($1::bigint, $2::bigint)`, [A.ids[0], B.ids[0]]))[0];
  expect(b.kind).toMatch(/sweetheart|steady/);
  const hs = (await marksOf([A.ids[0], B.ids[0]], 'heart')).filter(m => m.key === 'h_together');
  expect(hs.map(m => m.role).sort()).toEqual(['a', 'b']);
  expect(new Set(hs.map(m => m.day)).size).toBe(1);
  // the card says where they live
  const card = await life(request, A.w, A.ids[0]);
  expect(card.people[0]).toMatchObject({name: B.names[B.ids[0]], kind: 'sweetheart', tower: `${B.name}'s tower`});
  expect((await life(request, A.w, A.ids[0])).people[0].tower).toBeTruthy();
});

test('friends from two towers can fall for each other on a visit', async ({request}) => {
  await setLife({...QUIET, errand: 100, visit_gap: 1, love: 1000, single: 0, court: 0});
  const A = await tower(request, 1, ['kitchen']), B = await tower(request, 1, ['kitchen']);
  await bond(A.ids[0], B.ids[0], 'friend', 20);
  await sql(`update wb.apprentices set likes = array['toast', 'crows'] where id = any($1::bigint[])`, [[A.ids[0], B.ids[0]]]);
  await sql(`insert into wb.pairs (a, b, seen, met_on, met_at, last) values (least($1::bigint, $2::bigint), greatest($1::bigint, $2::bigint), 1, wb.game_day(now()) - 20, 'x', wb.game_day(now()) - 20)`, [A.ids[0], B.ids[0]]);
  await readAll(request, A, B);
  const [b] = await sql(`select kind, by_id::text as by_id from wb.bonds where a = least($1::bigint, $2::bigint)`, [A.ids[0], B.ids[0]]);
  expect(b.kind).not.toBe('friend');
  const hs = (await marksOf([A.ids[0], B.ids[0]], 'heart')).filter(m => m.key === 'h_crush');
  expect(hs.length).toBe(1);
  // the day it began, one of them visited the other
  expect((await sql(`select 1 from wb.app_visits where day = $1::date and apprentice_id = any($2::bigint[])`, [hs[0].day, [A.ids[0], B.ids[0]]])).length).toBeGreaterThan(0);
});

test('a dance night: sweethearts and friends come from other towers, spend the evening in the Ballroom, and the Chronicle hears of it', async ({request}) => {
  await setLife({...QUIET, dance: 100, dance_gap: 1, dance_strangers: 0});
  const H = await tower(request, 2, ['kitchen', 'ballroom']), B = await tower(request, 1), C = await tower(request, 1);
  await bond(H.ids[0], B.ids[0], 'sweetheart', 10);
  await bond(H.ids[1], C.ids[0], 'friend', 10);
  await readAll(request, H, B, C);
  const ds = await sql(`select day::text as day, towers, guests from wb.dances where host = $1 order by day`, [H.w.id]);
  expect(ds.length).toBeGreaterThan(2);
  expect(ds[0]).toMatchObject({towers: 3, guests: 2});
  const vs = await sql(`select apprentice_id::text as who, met::text as met, idx, m0, m1, reason, day::text as day from wb.app_visits where host = $1 order by day, apprentice_id`, [H.w.id]);
  for (const v of vs){ expect(v.reason).toBe('dance'); expect(v.idx).toBe(2); }
  // each guest dances with the one they know
  const first = vs.filter(v => v.day === ds[0].day);
  expect(first.find(v => v.who === String(B.ids[0])).met).toBe(String(H.ids[0]));
  expect(first.find(v => v.who === String(C.ids[0])).met).toBe(String(H.ids[1]));
  // their day says so
  const r = (await sql(`select wb.routine_of($1, $2::date) r`, [B.ids[0], ds[0].day]))[0].r;
  expect(r.blocks.find(b => b.what === 'visit').doing).toBe(`at the dance at ${H.name}'s tower`);
  // both sides write about it
  const vm = await marksOf([B.ids[0], H.ids[0]], 'visit');
  expect(vm.filter(m => m.day === ds[0].day).map(m => m.key + m.role).sort()).toEqual(['v_dancea', 'v_danceb']);
  const t = await today();
  const past = ds.find(x => x.day < t);
  expect(await pageOf(B.ids[0], past.day)).toContain(H.name);
  // three towers: the world Chronicle hears of it
  const ch = await sql(`select text from wb.chronicle where kind = 'dance' and wizard_id = $1`, [H.w.id]);
  expect(ch.length).toBe(ds.length);
  expect(ch[0].text).toContain(H.name);
  expect(ch[0].text).toContain('3 towers');
});

test('a long-steady pair at a dance swap hats for good; the card and life story say so', async ({request}) => {
  await setLife({...QUIET, dance: 100, dance_gap: 1, promise: 100, promise_days: 50});
  const H = await tower(request, 3, ['ballroom']), B = await tower(request, 1);
  await bond(H.ids[0], B.ids[0], 'steady', 70);
  await readAll(request, H, B);
  const [b] = await sql(`select promised::text as promised from wb.bonds where a = least($1::bigint, $2::bigint)`, [H.ids[0], B.ids[0]]);
  expect(b.promised).toBeTruthy();
  const hs = (await marksOf([H.ids[0], B.ids[0]], 'heart')).filter(m => m.key === 'h_promise');
  expect(hs.map(m => m.role).sort()).toEqual(['a', 'b']);
  expect(hs[0].day).toBe(b.promised);
  // someone from the house saw it, and only one promise is ever made
  const seen = (await marksOf(H.ids.slice(1), 'heart')).filter(m => m.key === 'h_promise_seen');
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.every(m => m.day === b.promised)).toBe(true);
  const card = await life(request, H.w, H.ids[0]);
  expect(card.people[0]).toMatchObject({kind: 'promised', name: B.names[B.ids[0]], tower: `${B.name}'s tower`});
  if (b.promised < await today()) expect(card.story.map(s => s.text)).toContain(`Swapped hats with ${B.names[B.ids[0]]}, for good`);
});

test('a few neighbours come to a dance too, never more than the room allows', async ({request}) => {
  await setLife({...QUIET, dance: 100, dance_gap: 1, dance_strangers: 2, dance_guests: 3});
  const H = await tower(request, 1, ['ballroom']), B = await tower(request, 4);
  await readAll(request, H, B);
  const ds = await sql(`select guests from wb.dances where host = $1`, [H.w.id]);
  expect(ds.length).toBeGreaterThan(2);
  for (const d of ds) expect(d.guests).toBe(2);
  // nobody dances in two places in one night
  const dup = await sql(`select apprentice_id from wb.app_visits group by apprentice_id, day having count(*) > 1`);
  expect(dup.length).toBe(0);
});

test('rarely, sweethearts part kindly and stay friends; a promise never parts', async ({request}) => {
  await setLife({...QUIET, part: 1000, steady: 0, ritual: 0});
  const A = await tower(request, 4);
  await bond(A.ids[0], A.ids[1], 'sweetheart', 25);
  await bond(A.ids[2], A.ids[3], 'steady', 25);
  await sql(`update wb.bonds set promised = wb.game_day(now()) - 26 where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [A.ids[2], A.ids[3]]);
  await readAll(request, A);
  const bs = await sql(`select a::text, kind, promised from wb.bonds where a = any($1::bigint[]) order by a`, [A.ids]);
  expect(bs.find(x => x.a === String(Math.min(A.ids[0], A.ids[1]))).kind).toBe('friend');
  expect(bs.find(x => x.a === String(Math.min(A.ids[2], A.ids[3]))).kind).toBe('steady');
  const hs = (await marksOf(A.ids, 'heart')).filter(m => m.key === 'h_part');
  expect(hs.map(m => m.role).sort()).toEqual(['a', 'b']);
  for (const m of hs) expect([String(A.ids[0]), String(A.ids[1])]).toContain(m.me);
  const [p] = await sql(`select faded from wb.pairs where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [A.ids[0], A.ids[1]]);
  expect(p.faded).toBeTruthy();
});

test('a sweetheart who watches their love dance with a visitor feels a little put out, and that is all', async ({request}) => {
  await setLife({...QUIET, dance: 100, dance_gap: 1, jealous: 100});
  const H = await tower(request, 2, ['ballroom']), B = await tower(request, 1);
  await bond(H.ids[0], H.ids[1], 'sweetheart', 10);
  await bond(H.ids[0], B.ids[0], 'friend', 10);
  await readAll(request, H, B);
  const js = (await marksOf([H.ids[1]], 'heart')).filter(m => m.key === 'h_jealous');
  expect(js.length).toBeGreaterThan(0);
  for (const m of js) expect(m.other).toBe(String(H.ids[0]));
  // never a feud
  expect((await marksOf(H.ids, 'feud')).length).toBe(0);
  const t = await today();
  const past = js.find(m => m.day < t);
  expect(await pageOf(H.ids[1], past.day)).toContain(H.names[H.ids[0]]);
});
