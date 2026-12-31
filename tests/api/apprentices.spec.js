// Apprentice lives: no stats, no fighting. Likes, a fear, a goal, a background,
// friends and sweethearts, and a daily diary that anyone can read and that never
// repeats itself. Colds and crazes spread, squabbles end in making up, and the
// whole tower lives through the same happenings. Never births, never deaths.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let rates;
test.beforeAll(async () => { rates = (await sql(`select value from wb.config where key = 'life'`))[0].value; });
// hard times (tests/api/hard.spec.js) start at random; these tests are about other things
test.beforeEach(async () => { await resetLimits(); await clearTowers();
  await sql(`update wb.config set value = value || '{"hard": 0}'::jsonb where key = 'life'`); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'life'`, [rates]); });
const setLife = o => sql(`update wb.config set value = value || $1::jsonb where key = 'life'`, [JSON.stringify(o)]);

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const life = (request, w, id) => call(request, 'wb_apprentice', {spell: w.spell, id});
// a tower with these floors and a crowd of apprentices who arrived two weeks ago
async function crowd(request, n, floors = []){
  const w = await towerFor(request);
  for (const [i, k] of floors.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk, joined_at) values ($1, $2, 'hums', now() - interval '13 days')`, [w.id, `Appr${i} ${w.id.slice(0, 4)}`]);
  await sql(`update wb.apprentices set joined_at = now() - interval '13 days' where wizard_id = $1`, [w.id]);
  const ids = (await sql(`select id from wb.apprentices where wizard_id = $1 order by id`, [w.id])).map(r => r.id);
  return {w, ids};
}
const pages = async (w) => sql(`select a.id, a.name, d.day::text as day, d.text, d.keys from wb.diary d join wb.apprentices a on a.id = d.apprentice_id where a.wizard_id = $1 order by a.id, d.day`, [w.id]);
// hard times may speak of loss (a gran, a goldfish), but never of babies or violence; no apprentice ever dies (tests/api/hard.spec.js)
const GRIM = /\b(baby|babies|pregnant|killed|blood)\b/i;

test('every apprentice has a life: likes, a fear, a goal, a strength, a weakness and a background', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const a = t.apprentices[0];
  expect(a.id).toBeTruthy();
  const p = await life(request, w, a.id);
  expect(p.name).toBe(a.name);
  expect(p.likes).toHaveLength(2);
  expect(p.likes[0]).not.toBe(p.likes[1]);
  for (const k of ['fear', 'goal', 'strength', 'weakness', 'home', 'before', 'why']) expect(p[k]).toBeTruthy();
  expect(Array.isArray(p.story)).toBe(true);
  expect(Array.isArray(p.now)).toBe(true);
  expect(p.floor.kind).toBe('hearth');
  expect(p).not.toHaveProperty('might');
  // a stranger can read it too
  const v = await makeWizard(request);
  expect((await life(request, v, a.id)).name).toBe(a.name);
  expect((await rpc(request, 'wb_apprentice', {spell: v.spell, id: 999999})).error).toContain('Nobody');
});

test('tower-mates get different backgrounds and traits', async ({request}) => {
  const {w} = await crowd(request, 11);
  const rows = await sql(`select likes, fear, goal, strength, weakness, home, before, why from wb.apprentices where wizard_id = $1`, [w.id]);
  expect(rows).toHaveLength(12);
  for (const k of ['fear', 'goal', 'strength', 'weakness', 'home', 'before', 'why']) expect(new Set(rows.map(r => r[k])).size).toBe(rows.length);
  const likes = rows.flatMap(r => r.likes);
  expect(new Set(likes).size).toBe(likes.length);
});

test('a diary page for each day, the same every time it is read', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const id = t.apprentices[0].id;
  await sql(`update wb.apprentices set joined_at = now() - interval '27 hours' where id = $1`, [id]);   // nine game days of 3 hours
  const p = await life(request, w, id);
  expect(p.diary.length).toBeGreaterThanOrEqual(9);
  expect(p.diary.length).toBeLessThanOrEqual(11);
  expect(new Date(p.diary[0].day) >= new Date(p.diary[1].day)).toBe(true);
  for (const d of p.diary) expect(d.text).toMatch(/Hearth/i);
  const again = await life(request, w, id);
  expect(again.diary).toEqual(p.diary);
});

test('diaries do not repeat: no page twice, no event twice, fresh wording day to day', async ({request}) => {
  const {w, ids} = await crowd(request, 9, ['kitchen', 'forge', 'library']);
  for (const id of ids) await life(request, w, id);
  const all = await pages(w);
  expect(all.length).toBeGreaterThanOrEqual(10 * 13);
  // no apprentice writes the same page twice, and no two tower-mates write the same page on the same day
  for (const id of ids){ const mine = all.filter(p => p.id === id); expect(new Set(mine.map(p => p.text)).size).toBe(mine.length); }
  expect(new Set(all.map(p => p.day + p.text)).size).toBe(all.length);
  const events = new Set((await sql(`select key from wb.life_events where grp = 'day' and cool >= 14 and not step`)).map(r => r.key));
  const byDay = {};
  for (const id of ids){
    const mine = all.filter(p => p.id === id);
    // a personal event never comes back within the two weeks
    const used = mine.flatMap(p => p.keys.filter(k => events.has(k)));
    expect(new Set(used).size).toBe(used.length);
    // the same work wording never two days running, the same framing never within four days
    for (let i = 1; i < mine.length; i++){
      const work = k => k.startsWith('work_');
      // (laid up in bed is a day without work)
      if (mine[i].keys.some(work) && mine[i - 1].keys.some(work)) expect(mine[i].keys.filter(work)).not.toEqual(mine[i - 1].keys.filter(work));
      const frame = mine[i].keys.find(k => k.startsWith('frame:'));
      for (let j = Math.max(0, i - 4); j < i; j++) expect(mine[j].keys).not.toContain(frame);
    }
    for (const p of mine) for (const k of p.keys.filter(k => events.has(k))) (byDay[p.day + k] ||= []).push(id);
    for (const p of mine) expect(p.text).not.toMatch(GRIM);
    for (const p of mine) expect(p.text).not.toMatch(/\{\w+\}|  /);
  }
  // tower-mates never get the same personal event on the same day
  for (const v of Object.values(byDay)) expect(v).toHaveLength(1);
});

test('the whole tower lives through the same happening, each in their own words', async ({request}) => {
  await setLife({happening: 100});
  const {w, ids} = await crowd(request, 4);
  for (const id of ids) await life(request, w, id);
  const days = await sql(`select t.day::text as day, e.say->'t' as say from wb.tower_days t join wb.life_events e on e.key = t.happening where t.wizard_id = $1`, [w.id]);
  expect(days.length).toBeGreaterThanOrEqual(13);
  // a happening doesn't come back within the fortnight
  expect(new Set(days.map(d => JSON.stringify(d.say))).size).toBe(days.length);
  const all = await pages(w);
  for (const d of days){
    const starts = d.say.map(t => t.split('{')[0].slice(0, 18));
    for (const p of all.filter(p => p.day === d.day)) expect(starts.some(s => p.text.includes(s))).toBe(true);
  }
});

test('colds and crazes spread to floor-mates and friends, and wear off', async ({request}) => {
  await setLife({sick: 100, catch: 400, fad: 100, fad_floor: 100, fad_friend: 100});
  const {w, ids} = await crowd(request, 7, ['kitchen']);
  for (const id of ids) await life(request, w, id);
  const marks = await sql(`select m.* from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = $1`, [w.id]);
  const caught = marks.filter(m => m.kind === 'sick' && m.step === 1 && m.other);
  const joined = marks.filter(m => m.kind === 'fad' && m.step === 1 && m.other);
  expect(caught.length).toBeGreaterThan(0);
  expect(joined.length).toBeGreaterThan(0);
  // nobody takes up the same craze twice
  const firsts = marks.filter(m => m.kind === 'fad' && m.step === 1).map(m => m.apprentice_id + m.key);
  expect(new Set(firsts).size).toBe(firsts.length);
  // every cold and craze ends
  for (const m of marks) expect(m.step).toBeLessThanOrEqual(m.len);
  const text = (await pages(w)).map(p => p.text).join(' ');
  const names = (await sql(`select say from wb.life_events where grp = 'fad'`)).flatMap(r => r.say.start);
  expect(names.some(s => text.includes(s))).toBe(true);
  // what they're going through today shows on their card
  const sickNow = await sql(`select m.apprentice_id from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = $1 and m.kind = 'sick'
    and m.day = wb.game_day(now()) limit 1`, [w.id]);
  expect(sickNow).toHaveLength(1);   // someone comes down with something every day at these rates
  expect((await life(request, w, sickNow[0].apprentice_id)).now.join(' ')).toMatch(/has /);
});

test('squabbles: both write about it, and they always make up', async ({request}) => {
  await setLife({feud: 100, rival: 0});   // (the rivalry path has its own test below)
  const {w, ids} = await crowd(request, 5, ['forge']);
  for (const id of ids) await life(request, w, id);
  const all = await pages(w);
  const starts = await sql(`select m.apprentice_id, m.other, m.day::text as day, m.len, o.name as oname from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id
    join wb.apprentices o on o.id = m.other where a.wizard_id = $1 and m.kind = 'feud' and m.step = 1 order by m.day`, [w.id]);
  expect(starts.length).toBeGreaterThanOrEqual(2);
  for (const f of starts){
    const page = all.find(p => p.id === f.apprentice_id && p.day === f.day);
    if (!page) continue;   // a squabble that starts today is written up tomorrow
    expect(page.text).toContain(f.oname);
    // the pair started the same squabble the same day
    expect(starts.some(g => g.apprentice_id === f.other && g.other === f.apprentice_id && g.day === f.day)).toBe(true);
    const end = new Date(f.day + 'T12:00:00Z'); end.setUTCDate(end.getUTCDate() + f.len - 1);
    const last = all.find(p => p.id === f.apprentice_id && p.day === end.toISOString().slice(0, 10));
    if (last) expect(last.text).toMatch(new RegExp(`(Made up with|said sorry first|The feud with) ${f.oname}|${f.oname} said sorry first`));
  }
});

test('friends and sweethearts: both of them write about it, and nobody ever dies', async ({request}) => {
  await setLife({friend: 30, love: 300});
  const {w, ids} = await crowd(request, 6, ['music', 'bathhouse']);
  for (const id of ids) await life(request, w, id);
  const all = await pages(w);
  const text = all.map(p => p.text).join(' ');
  expect(text).toMatch(/friends now/);
  expect(text).toMatch(/in the Music Room/);
  expect(text).not.toMatch(GRIM);
  const bonds = await sql(`select b.*, b.since::text as day from wb.bonds b join wb.apprentices x on x.id = b.a where x.wizard_id = $1`, [w.id]);
  expect(bonds.length).toBeGreaterThan(0);
  // a new friendship or a falling in love is in both diaries that day (a crush only in the one who has it)
  for (const b of bonds){
    const names = (await sql(`select id, name from wb.apprentices where id in ($1, $2)`, [b.a, b.b]));
    for (const [me, them] of [[b.a, b.b], [b.b, b.a]]){
      // a crush is told only by the one who has it; best friends and mentors are checked in hearts.spec.js
      // (a bigger moment the same day, like a fading crush, can take their line)
      if ((b.kind === 'crush' && String(me) !== String(b.by_id)) || b.kind === 'best' || b.kind === 'mentor') continue;
      const page = all.find(p => p.id === me && p.day === b.day);
      if (page) expect(page.text).toContain(names.find(n => n.id === them).name);
    }
  }
  const plain = bonds.find(b => b.kind === 'friend') || bonds[0];
  const p = await life(request, w, plain.a);
  expect(p.people.map(q => q.kind)).toContain(plain.kind);
  // a sweetheart is only ever one at a time, and goes in the life story
  const hearts = await sql(`select a, b, since < wb.game_day(now()) as told from wb.bonds where kind in ('sweetheart', 'steady')`);
  const seen = hearts.flatMap(h => [h.a, h.b]);
  expect(new Set(seen).size).toBe(seen.length);
  if (hearts.length && hearts[0].told) expect((await life(request, w, hearts[0].a)).story.map(s => s.text).join()).toMatch(/Fell in love with/);
});

test('a lost wand turns up a few days later', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const id = t.apprentices[0].id;
  await sql(`update wb.apprentices set joined_at = now() - interval '8 days', life = jsonb_build_object('next', jsonb_build_object('key', 'wand_new', 'on', wb.game_day(now()) - 5)) where id = $1`, [id]);
  const p = await life(request, w, id);
  const day = (await sql(`select (wb.game_day(now()) - 5)::text as d`))[0].d;
  expect(p.diary.find(d => d.day === day).text).toMatch(/wand/);
  expect(p.story.map(s => s.text)).toContain('Got a new wand');
});

test('a dream comes true step by step, goes in the life story, and a new one begins', async ({request}) => {
  await setLife({goal: 100, happening: 0, event: 0, weather: 0, callback: 0, bond: 0, sick: 0, fad: 0, feud: 0, friend: 0});
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const id = t.apprentices[0].id;
  const before = (await sql(`select goal from wb.apprentices where id = $1`, [id]))[0].goal;
  await sql(`update wb.apprentices set joined_at = now() - interval '13 days' where id = $1`, [id]);
  const p = await life(request, w, id);
  expect(p.story.map(s => s.text)).toContain('Achieved a dream: ' + before);
  expect(p.goal).not.toBe(before);
  expect(p.diary.map(d => d.text).join(' ')).toContain(p.goal);
});

test('an attack turns up in the diary that day', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  await sql(`update wb.apprentices set joined_at = now() - interval '3 days' where wizard_id = $1`, [w.id]);
  await sql('delete from wb.invasions');
  // yesterday's attack (game days are 3 hours), since a diary page is written once the day is over
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '3 hours 40 minutes', now() - interval '3 hours', array[$1::uuid], 0, 0)`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});
  const p = await life(request, w, t.apprentices[0].id);
  expect(p.diary[0].text).toMatch(/gaggle of geese|geese/i);
  await sql('delete from wb.invasions');
});

test('there are plenty of lines about attacks, each names the attacker the right way, and an easy win over the same lot is mostly left out', async ({request}) => {
  const lines = await sql(`select kind, text from wb.life_lines where kind like 'raid\\_%'`);
  expect(lines.length).toBeGreaterThan(60);
  for (const k of ['raid_rout', 'raid_standoff', 'raid_shenanigans']) expect(lines.filter(l => l.kind === k)).toHaveLength(15);
  const foes = (await sql('select key from wb.foes')).map(f => f.key);
  for (const l of lines) if (l.kind.startsWith('raid_foe_')) expect(foes).toContain(l.kind.slice(9)); else expect(l.text).toContain('{foe}');
  // twelve game days of easy wins over the same geese: the first makes the page, few of the rest do
  const w = await towerFor(request), t = await call(request, 'wb_tower', {spell: w.spell});
  await sql(`update wb.apprentices set joined_at = now() - interval '39 hours' where wizard_id = $1`, [w.id]);
  await sql('delete from wb.invasions');
  await sql(`with v as (insert into wb.invasions (foe, warned_at, arrives_at, targets, outcome, resolved_at, rounds)
      select 'geese', now() - interval '3 hours' * n, now() - interval '3 hours' * n, array[$1::uuid], 'rout', now(), '{"might": {"odds": 3}}' from generate_series(1, 12) n returning id)
    insert into wb.raids (invasion_id, wizard_id, defense, active) select id, $1, 1, true from v`, [w.id]);
  await life(request, w, t.apprentices[0].id);
  const pages = await sql(`select keys, text from wb.diary where apprentice_id = $1 order by day`, [t.apprentices[0].id]);
  const about = pages.filter(p => p.keys.some(k => k.startsWith('raid_')));
  expect(about.length).toBeGreaterThan(0); expect(about.length).toBeLessThan(9);
  expect(new Set(about.map(p => p.keys.find(k => k.startsWith('raid_')))).size).toBe(about.length);   // no line twice
  for (const p of pages) expect(p.text).not.toMatch(/\{foe\}|\. a Gaggle/);
  await sql('delete from wb.invasions');
});

test('a big craze spills over: the whole tower writes about it and the Chronicle hears of it', async ({request}) => {
  await setLife({fad: 100, fad_floor: 100, fad_friend: 100, fallout: 1, happening: 0});
  const {w, ids} = await crowd(request, 8, ['kitchen']);
  for (const id of ids) await life(request, w, id);
  const days = await sql(`select t.day::text as day, t.fallout, t.fallout_n, e.extra->'fallout'->t.fallout_n as f from wb.tower_days t
    join wb.life_events e on e.key = t.fallout where t.wizard_id = $1 order by t.day`, [w.id]);
  expect(days.length).toBeGreaterThan(0);
  // the same craze doesn't spill over twice within twenty days
  expect(new Set(days.map(d => d.fallout)).size).toBe(days.length);
  const news = await sql(`select text from wb.chronicle where kind = 'craze' and wizard_id = $1`, [w.id]);
  expect(news).toHaveLength(days.length);
  const name = (await sql(`select name from wb.wizards where id = $1`, [w.id]))[0].name;
  for (const n of news) expect(n.text).not.toMatch(/[{}]/);
  expect(news.some(n => n.text.includes(name))).toBe(true);
  // everyone in the tower that day mentions it in their own diary
  const all = await pages(w);
  for (const d of days){
    const start = d.f.d.split('{')[0].slice(0, 16);
    for (const p of all.filter(p => p.day === d.day)) expect(p.text).toContain(start);
  }
  // and it reaches the world Chronicle that everyone reads
  await sql(`update wb.chronicle set at = now() where kind = 'craze' and wizard_id = $1`, [w.id]);   // newest, so on the first page
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.chronicle.map(c => c.text)).toEqual(expect.arrayContaining(news.map(n => n.text)));
});

test('now and then a cold or a craze comes home with someone who visited another tower', async ({request}) => {
  await setLife({sick: 100, catch: 0, fad: 100, fad_floor: 0, fad_friend: 0, visit: 100, errand: 100, visit_gap: 1});
  const a = await crowd(request, 3);
  for (const id of a.ids) await life(request, a.w, id);
  await setLife({sick: 0, fad: 0});
  const b = await crowd(request, 3);
  for (const id of b.ids) await life(request, b.w, id);
  const hops = await sql(`select m.kind, m.key, o.wizard_id as from_tower, m.apprentice_id, m.day::text as day from wb.life_marks m
    join wb.apprentices x on x.id = m.apprentice_id join wb.apprentices o on o.id = m.other
    where x.wizard_id = $1 and m.step = 1 and m.kind in ('sick', 'fad')`, [b.w.id]);
  expect(hops.length).toBeGreaterThan(0);
  for (const h of hops) expect(h.from_tower).toBe(a.w.id);
  // the diary says who brought it, and from whose tower
  const aname = (await sql(`select name from wb.wizards where id = $1`, [a.w.id]))[0].name;
  const all = await pages(b.w);
  const told = hops.map(h => all.find(p => p.id === h.apprentice_id && p.day === h.day)).filter(Boolean);
  expect(told.length).toBeGreaterThan(0);
  expect(told.some(p => p.text.includes(aname))).toBe(true);
});

test('a few squabbles become long rivalries, told from both sides, until a truce', async ({request}) => {
  await setLife({feud: 100, rival: 100, rival_ep: 100, truce: 100, happening: 0, love: 0, best: 0});
  const {w, ids} = await crowd(request, 8, ['forge']);
  await sql(`update wb.apprentices set joined_at = now() - interval '40 days' where wizard_id = $1`, [w.id]);
  // a rivalry from a month ago, so a truce is due
  await sql(`insert into wb.bonds (a, b, kind, since) values ($1, $2, 'rival', wb.game_day(now()) - 30)`, [ids[0], ids[1]]);
  await sql(`select wb.sim_all()`);
  for (const id of ids) await life(request, w, id);
  const rivals = await sql(`select b.a, b.b, b.since::text as day from wb.bonds b join wb.apprentices x on x.id = b.a where x.wizard_id = $1 and b.kind = 'rival'`, [w.id]);
  // only a few at once: one per eight apprentices
  expect(rivals.length).toBeLessThanOrEqual(1);
  const rounds = await sql(`select m.apprentice_id, m.other, m.key, m.role, m.day::text as day from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id
    where a.wizard_id = $1 and m.kind = 'rival' order by m.day`, [w.id]);
  expect(rounds.length).toBeGreaterThan(0);
  const all = await pages(w);
  const names = Object.fromEntries((await sql(`select id, name from wb.apprentices where wizard_id = $1`, [w.id])).map(r => [r.id, r.name]));
  for (const r of rounds){
    // each round is told by both of them, one from each side
    const twin = rounds.find(q => q.apprentice_id === r.other && q.other === r.apprentice_id && q.day === r.day && q.key === r.key);
    expect(twin).toBeTruthy();
    expect([r.role, twin.role].sort()).toEqual(['a', 'b']);
    const page = all.find(p => p.id === r.apprentice_id && p.day === r.day);
    if (page) expect(page.text).toContain(names[r.other]);
  }
  // the old rivalry ended in a truce: friends now, and it's in the life story
  const truce = rounds.find(r => r.key === 'r_truce');
  expect(truce).toBeTruthy();
  const bond = await sql(`select kind from wb.bonds where (a = $1 and b = $2) or (a = $2 and b = $1)`, [ids[0], ids[1]]);
  expect(bond[0].kind).toBe('friend');
  expect((await life(request, w, ids[0])).story.map(s => s.text).join()).toMatch(/Made peace with/);
  // a rival shows on the card, but a rivalry round is not "right now"
  if (rivals.length){
    const p = await life(request, w, rivals[0].a);
    expect(p.people.find(q => String(q.id) === String(rivals[0].b)).kind).toBe('rival');
    const today = (await sql(`select wb.game_day(now())::text as d`))[0].d;
    if (rivals[0].day < today) expect(p.story.map(s => s.text).join()).toMatch(/Started a rivalry with/);
  }
});

// Shawn, Dec 19: crazes for six skill toys. You learn tricks on them and "play" them; nobody wins.
const TOYS = ['knucklebones', 'begleri', 'chetki', 'dubulo', 'yoyo', 'kendama'];
test('skill toy crazes: knucklebones, begleri, chetki, dubulo, yoyo and kendama, each with tricks and fallout', async () => {
  const rows = await sql(`select key, say, extra from wb.life_events where grp = 'fad' and key = any($1)`, [TOYS]);
  expect(rows.map(r => r.key).sort()).toEqual([...TOYS].sort());
  const TRICKS = {begleri: /flip|roll/i, chetki: /spin|flip/i, dubulo: /roll|swing|flow/i, yoyo: /sleeper|walk the dog|bind|around the world|trapeze/i,
    kendama: /big cup|spike|moshikame|lighthouse|airplane/i, knucklebones: /roll|knuckle/i};
  for (const r of rows){
    expect(r.extra.name).toBe(r.key);
    expect(r.say.start.length).toBeGreaterThanOrEqual(2);
    expect(r.say.doing.length).toBeGreaterThanOrEqual(4);
    expect(r.say.over.length).toBeGreaterThanOrEqual(1);
    // they are toys you do tricks with, never a game someone wins or loses
    const said = [...r.say.start, ...r.say.doing, ...r.say.over].join(' ');
    expect(said).toMatch(TRICKS[r.key]);
    expect(said).not.toMatch(/\b(won|lost|game)\b/i);
    // a craze's own lines are written with nobody else named: the one who starts it may have no one to name
    expect(said).not.toMatch(/\{\w+\}/);
    expect(r.extra.fallout.length).toBeGreaterThanOrEqual(4);
    for (const f of r.extra.fallout) { expect(f.c).toContain('{wizard}'); expect(f.d.length).toBeGreaterThan(10); }
  }
  // the old dice-and-bones knucklebones lines are gone
  const kb = rows.find(r => r.key === 'knucklebones');
  expect(JSON.stringify(kb)).not.toMatch(/soup bone|learned a game/i);
});

test('an apprentice who takes up begleri writes about playing it', async ({request}) => {
  await setLife({fad: 0, happening: 0, event: 0, sick: 0, feud: 0, hard: 0});
  const {w, ids} = await crowd(request, 3);
  const d = (await sql(`select wb.game_day(now()) - 2 as d`))[0].d;
  await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, $2::date, 'fad', 'begleri', 1, 5)`, [ids[0], d]);
  await life(request, w, ids[0]);
  const text = (await pages(w)).filter(p => p.id === ids[0]).map(p => p.text).join(' ');
  expect(text).toMatch(/begleri/i);
});
