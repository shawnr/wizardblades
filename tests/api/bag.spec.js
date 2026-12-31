// Bring five: the battle plan is also what a wizard carries to a fight, filled up with the best of the rest.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

const clean = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); };
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await clean(); });
test.afterAll(clean);
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const bag = async (w, gate = false) => (await sql('select wb.bag($1, $2) as b', [w.id, gate]))[0].b;
const KINDS = ['kitchen', 'mirrors', 'library', 'forge', 'garden', 'bathhouse', 'observatory', 'workshop', 'armory'];
async function towerFor(request, kinds = []){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of kinds.entries()) await sql('insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)', [w.id, i + 1, k]);
  return {...w, known: (await tower(request, w)).spells.filter(s => s.level > 0)};
}

test('five spells: the plan first, then the best of the rest, a different kind first', async ({request}) => {
  const novice = await towerFor(request);
  expect((await bag(novice)).sort()).toEqual(['shimmer', 'spark']);   // two known, two packed
  const w = await towerFor(request, KINDS), stat = Object.fromEntries(w.known.map(s => [s.key, s.stat]));
  expect(w.known.length).toBeGreaterThan(6);
  const auto = await bag(w);
  expect(auto).toHaveLength(5); expect(new Set(auto).size).toBe(5);
  expect(new Set(auto.map(k => stat[k])).size).toBe(Math.min(5, new Set(Object.values(stat)).size));   // one of each stat before any doubles
  // a plan with doubles is filled up; a full one is exactly what comes along, in its order
  const left = w.known.map(s => s.key).filter(k => k !== 'spark' && !auto.includes(k));
  await call(request, 'wb_plan', {spell: w.spell, spells: [left[0], left[0], 'spark']});
  expect((await bag(w)).slice(0, 2)).toEqual([left[0], 'spark']); expect(await bag(w)).toHaveLength(5);
  const five = w.known.slice(-5).map(s => s.key).reverse();
  await call(request, 'wb_plan', {spell: w.spell, spells: five});
  expect(await bag(w)).toEqual(five);
});

test('a spell left at home stays there, at the Big Bad and at the gate; gear always comes', async ({request}) => {
  const w = await towerFor(request, KINDS), pal = await towerFor(request);
  await sql(`update wb.towers set gear = '{"broom": 20}', blades = 20 where wizard_id = $1`, [w.id]);
  await clean();
  await sql(`insert into wb.bigbads (variant, arrives_at) values ('careers_fair', now() - interval '20 seconds')`);
  const [{key: move}] = await sql(`select key from wb.spell_kinds where gear = 'broom'`);
  let t = await tower(request, w), mine = await bag(w);
  expect(t.bigbad.bag).toEqual(mine);
  const home = w.known.find(s => !mine.includes(s.key));
  expect((await rpc(request, 'wb_cast', {spell: w.spell, key: home.key})).error).toContain(`${home.name} is at home on the shelf`);
  expect((await rpc(request, 'wb_cast', {spell: w.spell, key: mine[0]})).ok).toBe(true);
  expect((await rpc(request, 'wb_cast', {spell: w.spell, key: move})).ok).toBe(true);
  // everyone can see what the others bring
  const seen = (await tower(request, pal)).bigbad.hands.bring;
  expect(seen).toContainEqual({name: w.name, spells: mine});
  // the gate: five that work there, whatever the plan says about Mending
  await clean();
  const mend = w.known.find(s => s.stat === 'mending');
  await call(request, 'wb_plan', {spell: w.spell, spells: [mend.key]});
  const [{id}] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, luck) values ('geese', now() - interval '20 minutes', now() + interval '100 seconds', array[$1::uuid], 3) returning id`, [w.id]);
  const gate = await bag(w, true); t = await tower(request, w);
  expect(gate).toHaveLength(5);
  expect(t.attacks.find(a => a.id === id || Number(a.id) === Number(id)).hud.spells).toEqual(gate);
  const [out] = await sql(`select k.key, k.name from wb.spell_kinds k where k.gear is null and wb.strike_ok(k.effect) and wb.spell_level($1, k) > 0 and k.key <> all($2::text[]) limit 1`, [w.id, gate]);
  if (out) expect((await rpc(request, 'wb_strike', {spell: w.spell, key: out.key, band: Number(id)})).error).toContain('at home on the shelf');
  expect((await rpc(request, 'wb_strike', {spell: w.spell, key: gate[0], band: Number(id)})).ok).toBe(true);
});
