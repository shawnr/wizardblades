// Arsenal part 2: each kind of gear leans toward one round of the fight, and each has its own study.
// Perks only add (a little Ward, toughness, scare and reach); the Arsenal total still counts as before.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql('delete from wb.invasions'); });
test.afterAll(async () => { await sql(`update wb.config set value = '1.0' where key = 'threat'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
const econ = async () => (await sql(`select value from wb.config where key = 'econ'`))[0].value;
const one = async (q, args) => (await sql(q, args))[0].v;
const band = async id => (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
  select 'geese', now() - interval '1 minute', now() + interval '20 minutes', array[$1::uuid], t.x, t.y, 1 from wb.towers t where t.wizard_id = $1 returning *`, [id]))[0];

test('each gear adds to its own round: Ward, toughness, scare and reach, square-rooted', async ({request}) => {
  const P = (await econ()).gear.perks, w = await towerFor(request);
  await sql(`update wb.towers set blades = 400, gear = '{"wandsword": 64, "tea": 36, "hat": 100, "carpet": 100, "broom": 100}' where wizard_id = $1`, [w.id]);
  const p = await one(`select wb.gear_perks($1) as v`, [w.id]);
  expect(p.ward).toBeCloseTo(P.ward.per_sqrt * 10, 5);     // wand-swords and tea share one pile
  expect(p.guard).toBeCloseTo(P.guard.per_sqrt * 10, 5);
  expect(p.scare).toBeCloseTo(Math.min(P.scare.max, P.scare.per_sqrt * 10), 5);
  expect(p.reach).toBeCloseTo(P.reach.per_sqrt * 10, 5);
  // against the same Arsenal all in sword-staffs: more power, more scare, longer reach, same tower defense
  const v = await band(w.id);
  const mixed = await one(`select wb.attack_odds(i) as v from wb.invasions i where id = $1`, [v.id]);
  const scare = await one(`select wb.tower_scare($1) as v`, [w.id]), reach = await one(`select wb.reach($1) as v`, [w.id]);
  const def = await one(`select wb.tower_defense($1) as v`, [w.id]);
  await sql(`update wb.towers set gear = '{"swordstaff": 400}' where wizard_id = $1`, [w.id]);
  const plain = await one(`select wb.attack_odds(i) as v from wb.invasions i where id = $1`, [v.id]);
  expect(await one(`select wb.tower_defense($1) as v`, [w.id])).toBeCloseTo(def, 5);
  expect(mixed.power - plain.power).toBeCloseTo(p.ward + p.guard, 5);
  expect(scare - await one(`select wb.tower_scare($1) as v`, [w.id])).toBeCloseTo(p.scare, 5);
  expect(reach - await one(`select wb.reach($1) as v`, [w.id])).toBeCloseTo(p.reach, 5);
  // the tower answer carries them, and the rules say what each does in words
  const t = await tower(request, w);
  expect(Object.keys(t.gear_perks).sort()).toEqual(['guard', 'reach', 'scare', 'ward']);
  expect(t.rules.gear.kinds.every(k => k.perk && k.study)).toBe(true);
});

test('the flying carpets can only do so much', async ({request}) => {
  const P = (await econ()).gear.perks, w = await towerFor(request);
  await sql(`update wb.towers set blades = 1e6, gear = '{"carpet": 1}' where wizard_id = $1`, [w.id]);
  expect((await one(`select wb.gear_perks($1) as v`, [w.id])).scare).toBe(P.scare.max);
});

test('the result card hears what the gear did', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library']);
  await sql(`update wb.towers set blades = 200, gear = '{"wandsword": 100, "carpet": 100}' where wizard_id = $1`, [w.id]);
  const v = await band(w.id);
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  await tower(request, w);
  const [done] = await sql('select * from wb.invasions where id = $1', [v.id]);
  expect(done.outcome).toBeTruthy();
  expect(done.rounds.gear.ward).toBeGreaterThan(0);
  expect(done.rounds.gear.guard).toBe(0);
  expect(done.rounds.gear.carried).toBeGreaterThanOrEqual(0);
  expect(done.rounds.gear.carried).toBeLessThanOrEqual(Math.round(done.scared));
});

test('a gear study shows once a floor makes that gear, and fills its racks faster', async ({request}) => {
  const e = await econ(), w = await towerFor(request);
  await addFloors(w.id, ['library', 'forge']);
  await sql(`update wb.towers set minions = 200, lore = 5000 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  const keys = t.upgrades.map(u => u.key);
  expect(keys).toContain('gear_swordstaff');
  expect(keys).not.toContain('gear_broom');
  const r = await rpc(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'gear_broom'});
  expect(r.error).toContain('Broom Loft');
  const before = t.rates.blades;
  await sql(`update wb.towers set levels = '{"gear_swordstaff": 2}' where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.rates.blades / before).toBeCloseTo(1 + 2 * e.gear.study_pct, 3);
  expect((await call(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'gear_swordstaff'}))).toBeTruthy();
  // the Codex lists every study with the floor it needs
  const c = await call(request, 'wb_codex');
  expect(c.studies.find(s => s.name === 'Carpet Beating').needs).toEqual(['laundry']);
});
