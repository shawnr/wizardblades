// The late floors: fourteen more kinds for a tall tower, most unlocking from 10 floors up.
// Minion Nooks make room for minions, calm floors make it cosier, others make Lore, Odd
// Things, Mana or Blades, the Joke Shop opens new pranks, and every one has pastimes, diary lines
// and messes of its own.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

const LATE = {nooks: 4, gameroom: 10, sauna: 10, gym: 11, laundry: 12, pantry: 12, jokeshop: 13, lostfound: 14, gallery: 15,
  ballroom: 16, hatroom: 17, trophy: 18, owlery: 19, maze: 20};
const NAMES = {nooks: 'Minion Nooks', gameroom: 'Game Room', sauna: 'Sauna', gym: 'Workout Room', laundry: 'Laundry', pantry: 'Pantry',
  jokeshop: 'Joke Shop', lostfound: 'Lost and Found', gallery: 'Portrait Gallery', ballroom: 'Ballroom', hatroom: 'Hat Room',
  trophy: 'Trophy Room', owlery: 'Owlery', maze: 'Hedge Maze'};
async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const addFloors = async (id, kinds, from = 1) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + from, k]); };
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const BASE = ['kitchen', 'library', 'garden', 'observatory', 'forge', 'mirrors', 'rooftop', 'hall', 'workshop'];

test('every late floor unlocks at its height, with a name, a stat, pastimes, diary lines and messes', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set mana = 1000000 where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  for (const [k, n] of Object.entries(LATE)){
    expect(t.unlocks[k]).toBe(n);
    const [row] = await sql(`select wb.floor_name($1) as name, wb.floor_kind_ok($1) as ok,
      (select count(*)::int from wb.floor_stats where kind = $1) as stats, (select count(*)::int from wb.pastimes where kind = $1) as fun,
      (select count(*)::int from wb.life_lines where kind = 'work_' || $1) as work,
      (select count(distinct level)::int from wb.mess_lines where kind = $1) as mess`, [k]);
    expect(row).toEqual({name: NAMES[k], ok: true, stats: row.stats, fun: row.fun, work: row.work, mess: 3});
    expect(row.stats).toBeGreaterThanOrEqual(1);
    expect(row.fun).toBeGreaterThanOrEqual(1);
    expect(row.work).toBeGreaterThanOrEqual(2);
  }
  // too short for a Sauna; tall enough once it has ten floors
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'sauna'})).error).toContain('need 10 floors');
  await addFloors(w.id, BASE);
  const b = await call(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'sauna'});
  expect(b.building.kind).toBe('sauna');
  // the Foreman gets round to the late floors once the old ones are built
  const [{n}] = await sql(`select wb.next_floor(array['hearth','kitchen','library','hall','garden','observatory','workshop','forge','bathhouse','nooks','armory',
    'mirrors','scriptorium','belfry','rooftop','alchemy','tearoom','dormitory','menagerie','music'], 'fire') as n`);
  expect(n).toBe('sauna');
});

test('Minion Nooks make room for forty more minions', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library']);
  const before = (await tower(request, w)).beds;
  await addFloors(w.id, ['nooks'], 3);
  const t = await tower(request, w);
  expect(t.beds).toBe(before + 25 + 40);
  expect(t.nooks_floor).toBe(40);
  // conjuring fills them, and the server agrees there is room
  await sql(`update wb.towers set minions = $2, click_at = now() - interval '1 minute' where wizard_id = $1`, [w.id, before + 30]);
  const c = await call(request, 'wb_act', {spell: w.spell, act: 'conjure', n: 4});
  expect(c.minions).toBeGreaterThan(before + 30);
});

test('each late floor does its own work: calm floors make the tower cosy, others make things', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, BASE);
  await sql(`update wb.towers set minions = 200, tea = 0.5 where wizard_id = $1`, [w.id]);
  const before = (await tower(request, w)).rates;
  await addFloors(w.id, Object.keys(LATE), BASE.length + 1);
  const r = (await tower(request, w)).rates;
  expect(r.comfort).toBeGreaterThan(before.comfort);   // Sauna, Game Room, Workout Room, Ballroom: cosier
  expect(r.drink).toBeGreaterThan(before.drink);       // and every floor makes everyone thirstier
  expect(r.odd).toBeGreaterThan(before.odd);           // Lost and Found
  expect(r.lore).toBeGreaterThan(before.lore);         // Portrait Gallery
  expect(r.blades).toBeGreaterThan(before.blades);     // Trophy Room
  expect(r.brew).toBeGreaterThan(before.brew);         // Pantry
  expect(r.mana).toBeGreaterThan(before.mana);         // Hat Room
  const st = (await tower(request, w)).stats;
  expect(st.mischief).toBeGreaterThan(3);              // Joke Shop, Hedge Maze, Game Room...
});

test('the Joke Shop opens four new pranks', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  await sql(`update wb.towers set odd = 500 where wizard_id = $1`, [a.id]);
  let t = await call(request, 'wb_tower', {spell: a.spell, id: b.id});
  const joke = t.shop.items.filter(i => i.needs === 'jokeshop');
  expect(joke.map(i => i.key).sort()).toEqual(['chickens', 'cushion', 'ghost', 'googly']);
  for (const i of joke) expect(i.locked).toBe(true);
  expect(t.shop.items.find(i => i.key === 'goose').locked).toBe(false);
  expect((await rpc(request, 'wb_shop', {spell: a.spell, item: 'googly', tower: b.id})).error).toContain('needs a Joke Shop');
  await addFloors(a.id, ['jokeshop']);
  t = await call(request, 'wb_tower', {spell: a.spell, id: b.id});
  expect(t.shop.items.find(i => i.key === 'googly').locked).toBe(false);
  const after = await call(request, 'wb_shop', {spell: a.spell, item: 'googly', tower: b.id});
  expect(after.pranks.map(p => p.art)).toContain('googly');
});

test('apprentices spend their free time on the late floors', async () => {
  const fl = JSON.stringify(['hearth', 'kitchen', ...Object.keys(LATE)].map((kind, idx) => ({idx, kind})));
  const seen = new Set();
  for (let aid = 500; aid < 560; aid++){
    const [{r}] = await sql(`select wb.routine($1, '2026-12-15'::date, $2::jsonb, 1) r`, [aid, fl]);
    for (const b of r.blocks) if (b.what === 'free') seen.add(b.idx);
  }
  expect(seen.size).toBeGreaterThanOrEqual(12);
});
