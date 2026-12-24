// Apprentices visit other towers (design: https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc, part 2):
// carrying help, tidying up, errands and craze matches. The visit replaces a free-time block, the
// host tower shows the visitor, both sides write about it, and they are home for bed.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let rates;
test.beforeAll(async () => { rates = (await sql(`select value from wb.config where key = 'life'`))[0].value; });
test.beforeEach(async () => { await resetLimits(); await clearTowers(); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'life'`, [rates]); });
const setLife = o => sql(`update wb.config set value = value || $1::jsonb where key = 'life'`, [JSON.stringify(o)]);
const QUIET = {happening: 0, sick: 0, fad: 0, feud: 0, event: 0, goal: 0, weather: 0, friend: 0, love: 0, meet: 0, help: 0, tidy: 0, tournament: 0, errand: 0, hard: 0};

async function tower(request, n){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'bathhouse'), ($1, 3, 'gameroom')`, [w.id]);
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Vis${i} ${w.id.slice(0, 4)}`]);
  await sql(`update wb.apprentices set joined_at = now() - interval '4 days' where wizard_id = $1`, [w.id]);
  const rows = await sql(`select id, name from wb.apprentices where wizard_id = $1 order by id`, [w.id]);
  return {w, ids: rows.map(r => r.id), names: Object.fromEntries(rows.map(r => [r.id, r.name]))};
}
const life = (request, w, id) => call(request, 'wb_apprentice', {spell: w.spell, id});
const visitsFrom = w => sql(`select v.*, v.day::text as day from wb.app_visits v join wb.apprentices a on a.id = v.apprentice_id where a.wizard_id = $1 order by v.day`, [w.id]);

test('an errand to a neighbour: in the routine, on the host floor, told from both sides, home for bed', async ({request}) => {
  await setLife({...QUIET, errand: 100, visit_gap: 1});
  const A = await tower(request, 3), B = await tower(request, 3);
  for (const id of A.ids) await life(request, A.w, id);
  for (const id of B.ids) await life(request, B.w, id);
  const vs = [...await visitsFrom(A.w), ...await visitsFrom(B.w)];
  expect(vs.length).toBeGreaterThan(2);
  // one visitor a tower a game day, and no tower takes more than two
  const per = {}; for (const v of vs){ const k = v.day + v.host; per[k] = (per[k] || 0) + 1; }
  expect(Math.max(...Object.values(per))).toBeLessThanOrEqual(2);
  for (const v of vs){
    expect(v.reason).toBe('errand');
    expect(v.m1).toBeGreaterThan(v.m0);
    // the visit takes the place of a free-time block, so they leave their own tower for it and are back for bed
    const r = (await sql(`select wb.routine_of($1, $2::date) r`, [v.apprentice_id, v.day]))[0].r;
    const blk = r.blocks.find(b => b.what === 'visit');
    expect(blk).toMatchObject({from: v.m0, to: v.m1, idx: null, tower: v.host});
    expect(r.blocks[r.blocks.length - 1].what).toBe('sleep');
    // the kitchen of the tower they visit
    const kind = (await sql(`select kind from wb.floors where wizard_id = $1 and idx = $2`, [v.host, v.idx]))[0].kind;
    expect(kind).toBe('kitchen');
  }
  // both sides write about it, naming each other and the other tower
  const told = vs.filter(v => v.met);
  expect(told.length).toBeGreaterThan(0);
  // a diary has room for one visit a day, so somebody who calls on a tower and has a caller of their own
  // the same day writes about the first. With errands this common that happens: look at a pair with one visit.
  const busy = (x, id) => vs.some(y => y !== x && y.day === x.day && (y.apprentice_id === id || y.met === id));
  const v = told.find(x => !busy(x, x.apprentice_id) && !busy(x, x.met));
  expect(v, 'a pair with nobody else to see that day').toBeTruthy();
  const today = (await sql(`select wb.game_day(now())::text d`))[0].d;
  const past = told.find(x => x.day < today && !busy(x, x.apprentice_id) && !busy(x, x.met));
  if (past){
    const [{text: mine}] = await sql(`select text from wb.diary where apprentice_id = $1 and day = $2`, [past.apprentice_id, past.day]);
    const [{text: theirs}] = await sql(`select text from wb.diary where apprentice_id = $1 and day = $2`, [past.met, past.day]);
    const hostName = (await sql(`select name from wb.wizards where id = $1`, [past.host]))[0].name;
    const homeName = (await sql(`select w.name from wb.wizards w join wb.apprentices a on a.wizard_id = w.id where a.id = $1`, [past.apprentice_id]))[0].name;
    expect(mine).toContain(hostName);
    expect(theirs).toContain(homeName);
  }
  const marks = await sql(`select apprentice_id, other, role, key from wb.life_marks where kind = 'visit' and day = $1 and apprentice_id in ($2, $3)`, [v.day, v.apprentice_id, v.met]);
  expect(marks.map(m => m.role).sort()).toEqual(['a', 'b']);
  expect(new Set(marks.map(m => m.key))).toEqual(new Set(['v_errand']));
  // they remember meeting
  expect((await sql(`select seen from wb.pairs where a = least($1::bigint, $2::bigint) and b = greatest($1::bigint, $2::bigint)`, [v.apprentice_id, v.met])).length).toBe(1);
});

test('the host tower shows a visitor while they are there, with a card anyone can read', async ({request}) => {
  await setLife({...QUIET});
  const A = await tower(request, 1), B = await tower(request, 1);
  const today = (await sql(`select wb.game_day(now())::text d, wb.game_minute(now()) m`))[0];
  // settle the planned days first, then put a visit around right now
  await life(request, A.w, A.ids[0]);
  await sql(`insert into wb.app_visits (apprentice_id, day, host, reason, m0, m1, idx, met) values ($1, $2, $3, 'errand', greatest(0, $4 - 30), least(1440, $4 + 30), 1, $5)`,
    [A.ids[0], today.d, B.w.id, today.m, B.ids[0]]);
  const host = await call(request, 'wb_tower', {spell: B.w.spell});
  expect(host.visitors).toHaveLength(1);
  expect(host.visitors[0]).toMatchObject({id: Number(A.ids[0]), name: A.names[A.ids[0]], at: 1, what: 'visit'});
  expect(host.visitors[0].from).toBeTruthy();
  // a visitor is not one of the tower's own apprentices
  expect(host.apprentices.map(a => String(a.id))).not.toContain(String(A.ids[0]));
  // and their own tower no longer has them on a floor right now
  const home = await call(request, 'wb_tower', {spell: A.w.spell});
  const me = home.apprentices.find(a => String(a.id) === String(A.ids[0]));
  if (today.m >= 30 && today.m < 1410) expect(me).toMatchObject({what: 'visit', at: null});
  expect(home.visitors).toEqual([]);
  expect((await life(request, B.w, A.ids[0])).name).toBe(A.names[A.ids[0]]);
});

test('a wizard who sent help sends an apprentice with it', async ({request}) => {
  await setLife({...QUIET, help: 100, visit_gap: 1});
  const A = await tower(request, 2), B = await tower(request, 2);
  // an attack on B yesterday that A pledged to
  const [inv] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets) values ((select key from wb.foes limit 1), now() - interval '4 hours', wb.game_start(wb.game_day(now()) - 1) + interval '1 hour', array[$1::uuid]) returning id`, [B.w.id]);
  await sql(`insert into wb.pledges (invasion_id, wizard_id, mana) values ($1, $2, 10)`, [inv.id, A.w.id]);
  for (const id of A.ids) await life(request, A.w, id);
  const vs = await visitsFrom(A.w);
  const help = vs.filter(v => v.reason === 'help');
  expect(help).toHaveLength(1);
  expect(help[0].host).toBe(B.w.id);
  expect(help[0].idx).toBe(0);
});

test('two towers caught up in the same craze have a match', async ({request}) => {
  await setLife({...QUIET, tournament: 100, visit_gap: 1});
  const A = await tower(request, 2), B = await tower(request, 2);
  const d = (await sql(`select wb.game_day(now()) - 2 as d`))[0].d;
  for (const t of [A, B]) await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, $2::date - 1, 'fad', 'knucklebones', 1, 5)`, [t.ids[0], d]);
  for (const id of A.ids) await life(request, A.w, id);
  const m = (await visitsFrom(A.w)).find(v => v.reason === 'tournament');
  expect(m).toBeTruthy();
  expect(m.fad).toBe('knucklebones');
  const kind = (await sql(`select kind from wb.floors where wizard_id = $1 and idx = $2`, [m.host, m.idx]))[0].kind;
  expect(kind).toBe('gameroom');
});
