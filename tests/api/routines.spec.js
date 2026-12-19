// Apprentices keep a daily routine: they sleep (in the Dormitory if there is one), eat in the
// Kitchen, work two shifts on their own floor with a tea break, then spend their free time on the
// tower's other floors. One day off a week; a cold sends them to bed. The tower says where each
// one is right now, the card shows the whole day, and the diary tells how the evening went.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let rates;
test.beforeAll(async () => { rates = (await sql(`select value from wb.config where key = 'life'`))[0].value; });
// hard times (tests/api/hard.spec.js) start at random; these tests are about other things
test.beforeEach(async () => { await resetLimits(); await clearTowers();
  await sql(`update wb.config set value = value || '{"hard": 0}'::jsonb where key = 'life'`); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'life'`, [rates]); });
const setLife = o => sql(`update wb.config set value = value || $1::jsonb where key = 'life'`, [JSON.stringify(o)]);

async function tower(request, floors = [], n = 0){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of floors.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Rou${i} ${w.id.slice(0, 4)}`]);
  const ids = (await sql(`select id from wb.apprentices where wizard_id = $1 order by id`, [w.id])).map(r => r.id);
  return {w, ids};
}
// a day's timetable straight from the database
const FL = kinds => JSON.stringify(['hearth', ...kinds].map((kind, idx) => ({idx, kind})));
const day = async (aid, d, kinds, work, sick = false) =>
  (await sql(`select wb.routine($1, $2::date, $3::jsonb, $4, $5) r`, [aid, d, FL(kinds), work, sick]))[0].r;
const D0 = '2026-12-14';   // a Monday
const plus = n => new Date(Date.parse(D0 + 'T12:00:00Z') + n*864e5).toISOString().slice(0, 10);

test('a day runs midnight to midnight: sleep, meals, two shifts on their own floor, free time elsewhere', async () => {
  const kinds = ['kitchen', 'library', 'bathhouse', 'dormitory', 'music'];
  for (const aid of [101, 102, 103, 104, 105, 106]){
    for (let k = 0; k < 7; k++){
      const r = await day(aid, plus(k), kinds, 2);
      const B = r.blocks;
      // no gaps, no overlaps
      expect(B[0].from).toBe(0);
      expect(B[B.length - 1].to).toBe(1440);
      for (let i = 1; i < B.length; i++) expect(B[i].from).toBe(B[i - 1].to);
      for (const b of B) expect(b.to).toBeGreaterThan(b.from);
      // asleep in the Dormitory at both ends of the day, every meal in the Kitchen
      expect(B[0]).toMatchObject({what: 'sleep', idx: 4, doing: 'asleep in the Dormitory'});
      expect(B[B.length - 1].what).toBe('sleep');
      const meals = B.filter(b => b.what === 'meal');
      expect(meals.map(b => b.doing.split(' ')[1])).toEqual(['breakfast', 'lunch', 'supper']);
      for (const b of meals) expect(b.idx).toBe(1);
      const free = B.filter(b => b.what === 'free');
      if (r.off){
        // the day off: no work at all, and more free time
        expect(B.some(b => b.what === 'work')).toBe(false);
        expect(free.length).toBeGreaterThanOrEqual(4);
      } else {
        const work = B.filter(b => b.what === 'work');
        expect(work.length).toBe(3);   // the morning, split by a tea break, and the afternoon
        for (const b of work) expect(b).toMatchObject({idx: 2, doing: 'at work in the Library'});
        expect(work.reduce((n, b) => n + b.to - b.from, 0)).toBeGreaterThanOrEqual(6*60);
        expect(B.filter(b => b.what === 'break')).toHaveLength(1);
        // free time is spent on other floors, never twice on the same pastime
        for (const b of free){ expect(b.idx).not.toBe(2); expect(b.did).toBeTruthy(); }
        expect(new Set(free.map(b => b.did)).size).toBe(free.length);
        for (let i = 1; i < B.length; i++) if (B[i].what === 'free' && B[i - 1].what === 'free') expect(B[i].idx).not.toBe(B[i - 1].idx);
      }
    }
  }
});

test('one day off a week, early birds and night owls, and colds send them to bed', async () => {
  const kinds = ['kitchen', 'library'];
  for (const aid of [201, 202, 203, 204, 205, 206, 207, 208]){
    const week = [];
    for (let k = 0; k < 7; k++) week.push(await day(aid, plus(k), kinds, 1));
    expect(week.filter(r => r.off)).toHaveLength(1);
    // the same kind of sleeper all week
    expect(new Set(week.map(r => r.owl)).size).toBe(1);
  }
  const wake = async aid => (await day(aid, D0, kinds, 1)).blocks[0].to;
  const owls = [], larks = [];
  for (let aid = 300; aid < 340 && (owls.length < 2 || larks.length < 2); aid++){
    const r = await day(aid, D0, kinds, 1);
    if (r.owl === 2) owls.push(await wake(aid)); else if (r.owl === 0) larks.push(await wake(aid));
  }
  expect(Math.min(...owls)).toBeGreaterThan(Math.max(...larks));
  // no Dormitory yet: they sleep by the Hearth, and eat there too without a Kitchen
  const bare = await day(201, D0, [], 0);
  expect(bare.dorm).toBe(false);
  expect(bare.blocks[0]).toMatchObject({idx: 0, doing: 'asleep by the Hearth'});
  expect(bare.blocks.find(b => b.what === 'meal').doing).toBe('having breakfast by the Hearth');
  // a tower with nothing to do in it yet: they wander the stairs
  expect(bare.blocks.filter(b => b.what === 'free').some(b => b.doing === 'wandering up and down the stairs')).toBe(true);
  // a cold: the afternoon and evening in bed
  let aid = 401; while ((await day(aid, D0, kinds, 1)).off) aid++;
  const sick = await day(aid, D0, kinds, 1, true);
  expect(sick.blocks.filter(b => b.what === 'work')).toHaveLength(2);
  expect(sick.blocks.filter(b => b.what === 'free')).toHaveLength(0);
  const rest = sick.blocks.filter(b => b.what === 'rest');
  expect(rest.length).toBeGreaterThanOrEqual(2);
  for (const b of rest) expect(b.idx).toBe(0);
});

test('the tower says where everyone is right now, and the card has the day so far', async ({request}) => {
  const {w, ids} = await tower(request, ['kitchen', 'library', 'dormitory'], 5);
  // open every card once first: a card writes the diary lazily, and that can give someone
  // a cold, which would move them to bed between the tower call and the card call
  const first = await call(request, 'wb_tower', {spell: w.spell});
  for (const x of first.apprentices) await call(request, 'wb_apprentice', {spell: w.spell, id: x.id});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.apprentices).toHaveLength(6);
  const idxs = t.floors.map(f => f.idx);
  for (const [i, a] of t.apprentices.entries()){
    expect(a.work).toBe(idxs[i % idxs.length]);   // the same floor the card and the diary use
    expect(idxs).toContain(a.at);
    expect(['sleep', 'meal', 'work', 'break', 'free', 'rest']).toContain(a.what);
    expect(a.doing).toBeTruthy();
    expect(Date.parse(a.until)).toBeGreaterThan(Date.now() - 60e3);
    if (a.what === 'work') expect(a.at).toBe(a.work);
  }
  const a = t.apprentices[2];
  const card = await call(request, 'wb_apprentice', {spell: w.spell, id: a.id});
  expect(card.floor.idx).toBe(a.work);
  const B = card.today.blocks;
  expect(B.length).toBeGreaterThanOrEqual(1);
  expect(card.today.now).toMatchObject({idx: a.at, what: a.what, doing: a.doing});
  expect(card.today.dorm).toBe(true);
  // real times, in order, from midnight up to now, and nothing later: no reading ahead
  for (let i = 1; i < B.length; i++) expect(Date.parse(B[i].start)).toBe(Date.parse(B[i - 1].end));
  for (const b of B) expect(Date.parse(b.start)).toBeLessThanOrEqual(Date.now());
  const nowB = B[B.length - 1];
  expect(Date.parse(nowB.end)).toBeGreaterThan(Date.now() - 60e3);
  expect(nowB.doing).toBe(a.doing);
  // someone away for tea has no timetable here
  await sql(`update wb.apprentices set away_since = now() where id = $1`, [ids[1]]);
  const t2 = await call(request, 'wb_tower', {spell: w.spell});
  expect(t2.apprentices[1]).toMatchObject({away: true, at: null, doing: null});
  expect((await call(request, 'wb_apprentice', {spell: w.spell, id: ids[1]})).today).toBeNull();
  // a cold today shows: tucked up in bed for the afternoon
  await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, (now() at time zone 'America/Los_Angeles')::date, 'sick', 'hiccups', 1, 2)`, [ids[3]]);
  const ill = await call(request, 'wb_apprentice', {spell: w.spell, id: ids[3]});
  const [{r: sickDay}] = await sql(`select wb.routine_of($1, (now() at time zone 'America/Los_Angeles')::date) r`, [ids[3]]);
  expect(sickDay.blocks.some(b => b.what === 'rest' && b.doing.includes('tucked up in bed'))).toBe(true);
  expect(ill.today.blocks.length).toBeGreaterThanOrEqual(1);
});

test('the diary tells how they spent the evening and their day off, and hints at a Dormitory', async ({request}) => {
  await setLife({evening: 100, no_dorm: 100, sick: 0});
  const {w, ids} = await tower(request, ['kitchen', 'library', 'bathhouse', 'garden', 'music', 'forge'], 1);
  await sql(`update wb.apprentices set joined_at = now() - interval '13 days' where wizard_id = $1`, [w.id]);
  const p = await call(request, 'wb_apprentice', {spell: w.spell, id: ids[1]});
  expect(p.diary.length).toBeGreaterThanOrEqual(12);
  const texts = p.diary.map(d => d.text);
  // every page tells the evening (or the day off), from the tower's own pastimes
  const evening = /(After work I|In the evening I|Once work was done I|My day off! I|A whole day off\. I|No work today\. I) [^.]+\./;
  for (const t of texts) expect(t).toMatch(evening);
  const offs = texts.filter(t => /day off|No work today/.test(t));
  expect(offs.length).toBeGreaterThanOrEqual(1);
  expect(offs.length).toBeLessThanOrEqual(3);
  const did = (await sql(`select did from wb.pastimes`)).map(r => r.did);
  expect(texts.some(t => did.some(d => t.includes(d)))).toBe(true);
  // seven floors and still no Dormitory: they complain about sleeping by the Hearth
  const hints = (await sql(`select text from wb.life_lines where kind = 'no_dorm'`)).map(r => r.text);
  expect(texts.filter(t => hints.some(h => t.includes(h))).length).toBeGreaterThanOrEqual(10);
  for (const t of texts) expect(t).not.toMatch(/\{\w+\}|  /);
  // with a Dormitory, no more complaints
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 7, 'dormitory')`, [w.id]);
  await sql(`delete from wb.diary where apprentice_id = $1`, [ids[1]]);
  const q = await call(request, 'wb_apprentice', {spell: w.spell, id: ids[1]});
  for (const d of q.diary) for (const h of hints) expect(d.text).not.toContain(h);
});
