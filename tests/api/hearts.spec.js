// Apprentices who mingle and fall in love (design: https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc).
// Friends come from time spent together on the same floor, love comes in stages (a secret crush,
// courting, sweethearts, steady), some never fall for anyone, and each step is in both diaries.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let rates;
test.beforeAll(async () => { rates = (await sql(`select value from wb.config where key = 'life'`))[0].value; });
// hard times (tests/api/hard.spec.js) start at random; these tests are about other things
test.beforeEach(async () => { await resetLimits(); await clearTowers();
  await sql(`update wb.config set value = value || '{"hard": 0}'::jsonb where key = 'life'`); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'life'`, [rates]); });
const setLife = o => sql(`update wb.config set value = value || $1::jsonb where key = 'life'`, [JSON.stringify(o)]);
const QUIET = {happening: 0, sick: 0, fad: 0, feud: 0, visit: 0, event: 0, goal: 0, weather: 0};

async function crowd(request, n, floors = [], daysAgo = 13){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of floors.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk, joined_at) values ($1, $2, 'hums', now())`, [w.id, `Hrt${i} ${w.id.slice(0, 4)}`]);
  await sql(`update wb.apprentices set joined_at = now() - ($2 || ' days')::interval where wizard_id = $1`, [w.id, daysAgo]);
  const rows = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id`, [w.id]);
  return {w, ids: rows.map(r => r.id), names: Object.fromEntries(rows.map(r => [r.id, r.name]))};
}
const life = (request, w, id) => call(request, 'wb_apprentice', {spell: w.spell, id});
const readAll = async (request, w, ids) => { for (const id of ids) await life(request, w, id); };
const pages = w => sql(`select a.id, d.day::text as day, d.text, d.keys from wb.diary d join wb.apprentices a on a.id = d.apprentice_id where a.wizard_id = $1 order by a.id, d.day`, [w.id]);
const marks = (w, kind) => sql(`select m.apprentice_id as me, m.other, m.key, m.role, m.place, m.day::text as day from wb.life_marks m
  join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = $1 and m.kind = $2 order by m.day, m.apprentice_id`, [w.id, kind]);
const bonds = w => sql(`select b.a, b.b, b.kind, b.by_id, b.since::text as since from wb.bonds b join wb.apprentices x on x.id = b.a where x.wizard_id = $1`, [w.id]);
// hard times may speak of loss (a gran, a goldfish), but never of babies or violence; no apprentice ever dies (tests/api/hard.spec.js)
const GRIM = /\b(baby|babies|pregnant|killed|blood)\b/i;
const page = (all, id, day) => all.find(p => String(p.id) === String(id) && p.day === day);

test('apprentices meet where their day puts them, and the diary says where', async ({request}) => {
  await setLife({...QUIET, meet: 100, friend: 0, love: 0});
  const {w, ids, names} = await crowd(request, 6, ['music', 'bathhouse', 'library']);
  const today = (await sql(`select wb.game_day(now())::text as d`))[0].d;
  // every pair found really shared a floor in their timetables
  const enc = await sql(`select a, b, score, place, free from wb.encounters($1, $2::date - 1)`, [w.id, today]);
  expect(enc.length).toBeGreaterThan(0);
  for (const e of enc){
    expect(ids.map(String)).toContain(String(e.a));
    expect(e.score).toBeGreaterThan(0);
    if (e.free) expect(e.place).toMatch(/^the /);
  }
  await readAll(request, w, ids);
  // they remember where they first met, and how often they have crossed paths since
  const pairs = await sql(`select p.* from wb.pairs p join wb.apprentices x on x.id = p.a where x.wizard_id = $1`, [w.id]);
  expect(pairs.length).toBeGreaterThan(0);
  expect(Math.max(...pairs.map(p => p.seen))).toBeGreaterThan(3);
  const met = await marks(w, 'meet');
  expect(met.length).toBeGreaterThan(0);
  expect(met.map(m => m.key)).toContain('m_first');
  const all = await pages(w);
  const told = met.filter(m => page(all, m.me, m.day));
  expect(told.length).toBeGreaterThan(0);
  for (const m of told) expect(page(all, m.me, m.day).text).toContain(names[m.other]);
  expect(all.map(p => p.text).join(' ')).not.toMatch(/\{\w+\}/);
});

test('friends only come from people who have actually met, and best friends are one each', async ({request}) => {
  await setLife({...QUIET, friend: 200, best: 100, best_seen: 3, love: 0});
  const {w, ids, names} = await crowd(request, 8, ['music', 'bathhouse']);
  await readAll(request, w, ids);
  const bs = await bonds(w);
  expect(bs.filter(b => b.kind === 'friend' || b.kind === 'best').length).toBeGreaterThan(0);
  for (const b of bs){
    const p = await sql(`select seen from wb.pairs where a = $1 and b = $2`, [b.a, b.b]);
    expect(p.length).toBe(1);
  }
  const best = bs.filter(b => b.kind === 'best');
  expect(best.length).toBeGreaterThan(0);
  const people = best.flatMap(b => [b.a, b.b]);
  expect(new Set(people).size).toBe(people.length);
  // both of them write about it, and it goes in their life stories
  const all = await pages(w);
  for (const b of best) for (const [me, them] of [[b.a, b.b], [b.b, b.a]]){
    const pg = page(all, me, b.since);
    if (pg) expect(pg.text).toContain(names[them]);
  }
  const card = await life(request, w, best[0].a);
  expect(card.story.map(s => s.text).join()).toContain('Became best friends with ' + names[best[0].b]);
  expect(card.people.find(q => String(q.id) === String(best[0].b))).toMatchObject({kind: 'best'});
  expect(card.people.find(q => String(q.id) === String(best[0].b)).met_at).toBeTruthy();
});

test('love comes in stages: a secret crush, courting, then sweethearts, one love each', async ({request}) => {
  await setLife({...QUIET, friend: 200, love: 1000, single: 0, court_min: 1, court: 100, resolve: 100, yes: 100, crush_day: 100});
  const {w, ids, names} = await crowd(request, 6, ['music', 'bathhouse']);
  await readAll(request, w, ids);
  const steps = await marks(w, 'heart');
  const crush = steps.find(m => m.key === 'h_crush');
  expect(crush).toBeTruthy();
  // only the one with the crush knows
  expect(steps.find(m => m.key === 'h_crush' && String(m.me) === String(crush.other) && m.day === crush.day && String(m.other) === String(crush.me))).toBeFalsy();
  // courting and becoming sweethearts are told from both sides
  for (const key of ['h_court', 'h_together']){
    const one = steps.filter(m => m.key === key);
    expect(one.length).toBeGreaterThan(0);
    for (const m of one){
      const twin = one.find(q => String(q.me) === String(m.other) && String(q.other) === String(m.me) && q.day === m.day);
      expect(twin).toBeTruthy();
      expect([m.role, twin.role].sort()).toEqual(['a', 'b']);
    }
  }
  const all = await pages(w);
  for (const m of steps.filter(m => ['h_crush', 'h_court', 'h_together'].includes(m.key))){
    const pg = page(all, m.me, m.day);
    if (pg) expect(pg.text).toContain(names[m.other]);
  }
  expect(all.map(p => p.text).join(' ')).not.toMatch(GRIM);
  // one love each
  const bs = await bonds(w);
  const loves = bs.filter(b => ['sweetheart', 'steady', 'courting'].includes(b.kind)).flatMap(b => [b.a, b.b]);
  expect(new Set(loves).size).toBe(loves.length);
  const heart = bs.find(b => b.kind === 'sweetheart');
  expect(heart).toBeTruthy();
  const card = await life(request, w, heart.a);
  expect(card.people.find(q => String(q.id) === String(heart.b)).kind).toBe('sweetheart');
  expect(card.story.map(s => s.text).join()).toContain('Fell in love with ' + names[heart.b]);
});

test('a crush shows only on the card of the one who has it', async ({request}) => {
  await setLife({...QUIET, friend: 0, love: 0});
  const {w, ids, names} = await crowd(request, 2, [], 1);
  await sql(`insert into wb.bonds (a, b, kind, since, by_id) values ($1, $2, 'crush', wb.game_day(now()), $1)`, [ids[0], ids[1]]);
  expect((await life(request, w, ids[0])).people[0]).toMatchObject({name: names[ids[1]], kind: 'crush'});
  expect((await life(request, w, ids[1])).people[0]).toMatchObject({name: names[ids[0]], kind: 'friend'});
});

test('a crush that is not returned fades kindly, and does not come back', async ({request}) => {
  await setLife({...QUIET, friend: 200, love: 1000, single: 0, court_min: 1, court: 100, resolve: 100, yes: -100, best: 0});
  const {w, ids} = await crowd(request, 4, ['music']);
  await readAll(request, w, ids);
  const steps = await marks(w, 'heart');
  const fade = steps.filter(m => m.key === 'h_fade');
  expect(fade.length).toBeGreaterThan(0);
  expect(steps.filter(m => m.key === 'h_together')).toHaveLength(0);
  const f = fade[0];
  const pair = await sql(`select faded::text from wb.pairs where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [f.me, f.other]);
  expect(pair[0].faded).toBe(f.day);
  const bond = await sql(`select kind from wb.bonds where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [f.me, f.other]);
  expect(bond[0].kind).toBe('friend');
  // never the same crush twice between them
  const again = steps.filter(m => m.key === 'h_crush' && m.day > f.day &&
    [String(m.me), String(m.other)].sort().join() === [String(f.me), String(f.other)].sort().join());
  expect(again).toHaveLength(0);
});

test('some apprentices never fall for anyone, and are happy that way', async ({request}) => {
  await setLife({...QUIET, friend: 200, love: 1000, single: 100, solo: 100});
  const {w, ids} = await crowd(request, 6, ['music', 'bathhouse']);
  await readAll(request, w, ids);
  expect((await marks(w, 'heart')).filter(m => m.key === 'h_crush')).toHaveLength(0);
  expect((await bonds(w)).filter(b => ['crush', 'courting', 'sweetheart', 'steady'].includes(b.kind))).toHaveLength(0);
  const keys = (await pages(w)).flatMap(p => p.keys);
  expect(keys.some(k => k.startsWith('single:'))).toBe(true);
});

test('sweethearts go steady after a few weeks, and keep anniversaries', async ({request}) => {
  await setLife({...QUIET, friend: 0, love: 0, steady_days: 0, steady: 100, part: 0});   // nobody parts: the names are random, and so is that
  const {w, ids, names} = await crowd(request, 2, [], 3);
  // sweethearts since 30 game days before yesterday: an anniversary is due yesterday
  await sql(`insert into wb.bonds (a, b, kind, since) values ($1, $2, 'sweetheart', wb.game_day(now()) - 31)`, [ids[0], ids[1]]);
  await readAll(request, w, ids);
  const steps = await marks(w, 'heart');
  expect(steps.map(m => m.key)).toContain('h_anniv');
  expect(steps.map(m => m.key)).toContain('h_steady');
  expect((await bonds(w))[0].kind).toBe('steady');
  // the card still says sweetheart
  expect((await life(request, w, ids[0])).people[0]).toMatchObject({name: names[ids[1]], kind: 'sweetheart'});
  const all = await pages(w);
  const ann = steps.find(m => m.key === 'h_anniv');
  expect(page(all, ann.me, ann.day).text).toContain(names[ann.other]);
});

test('an old hand looks after a newcomer on the same floor, from both sides', async ({request}) => {
  await setLife({...QUIET, friend: 0, love: 0, mentor: 100, mentor_time: 100});
  const {w, ids, names} = await crowd(request, 0, [], 40);
  // a newcomer with the old hands (the tower has one floor, so they all share it)
  await sql(`insert into wb.apprentices (wizard_id, name, quirk, joined_at) values ($1, $2, 'hums', now() - interval '6 hours')`, [w.id, 'Newby ' + w.id.slice(0, 4)]);
  const nb = (await sql(`select id from wb.apprentices where wizard_id = $1 and name like 'Newby%'`, [w.id]))[0].id;
  await readAll(request, w, [...ids, nb]);
  const b = (await bonds(w)).find(x => x.kind === 'mentor');
  expect(b).toBeTruthy();
  const old = String(b.by_id);
  expect(ids.map(String)).toContain(old);
  expect([String(b.a), String(b.b)]).toContain(String(nb));
  expect((await life(request, w, nb)).people.find(q => String(q.id) === old)).toMatchObject({kind: 'mentor', name: names[old]});
  expect((await life(request, w, old)).people.find(q => String(q.id) === String(nb))).toMatchObject({kind: 'mentee'});
  const steps = await marks(w, 'heart');
  expect(steps.filter(m => m.key === 'h_mentor_start').map(m => m.role).sort()).toEqual(['a', 'b']);
  expect((await life(request, w, nb)).story.map(s => s.text).join()).toContain(names[old] + ' took them under their wing');
});
