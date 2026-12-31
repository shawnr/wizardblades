// The Arsenal: Blades became named battlemage gear (Dec 19). Each floor makes its own kind, the tower still
// holds one total that every battle sum reads, and losses and help come out of the mix in proportion.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });
test.afterEach(async () => { await sql(`update wb.config set value = '1.0' where key = 'threat'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
const sum = g => Object.values(g).reduce((a, b) => a + b, 0);
const econ = async () => (await sql(`select value from wb.config where key = 'econ'`))[0].value;

test('six kinds of gear, each named and made by its own floors; the carpets fly', async ({request}) => {
  const e = await econ(), kinds = e.gear.kinds;
  expect(kinds.map(k => k.key)).toEqual(['swordstaff', 'wandsword', 'broom', 'carpet', 'tea', 'hat']);
  for (const k of kinds){
    expect(k.name && k.one && k.many && k.says && k.lost).toBeTruthy();
    for (const f of k.from) expect(e.blades[f]).toBeGreaterThan(0);   // every gear floor makes some
  }
  const carpet = kinds.find(k => k.key === 'carpet');
  expect(carpet.name).toMatch(/flying/i); expect(carpet.says).toMatch(/fly/i);
  expect(kinds.find(k => k.key === 'tea').from).toEqual(['kitchen', 'tearoom', 'pantry']);
  // the readiness words run from best to worst
  expect(e.gear.ready.map(r => r[0])).toEqual([...e.gear.ready.map(r => r[0])].sort((a, b) => b - a));
});

test('each floor fills its own rack, and the mix adds up to the Arsenal', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['forge', 'workshop', 'rooftop', 'laundry', 'kitchen', 'hatroom']);
  await sql(`update wb.towers set minions = 400, tea = 0.8, blades = 0, gear = '{}', settled_at = now() - interval '2 hours' where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  expect(t.blades).toBeGreaterThan(0);
  expect(Object.keys(t.gear).sort()).toEqual(['broom', 'carpet', 'hat', 'swordstaff', 'tea', 'wandsword']);
  expect(sum(t.gear)).toBeCloseTo(t.blades, 5);
  // the Forge makes ten times what a Workshop does, and the kitchen half
  expect(t.gear.swordstaff / t.gear.wandsword).toBeCloseTo(10, 0);
  expect(t.gear.tea / t.gear.wandsword).toBeCloseTo(0.5, 1);
  // the rates say what share of new gear is which
  expect(sum(t.rates.gear)).toBeCloseTo(1, 5);
  expect(t.rules.gear.kinds).toHaveLength(6);
});

test('the Armory and Trophy Room keep a little of everything', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['armory']);
  await sql(`update wb.towers set minions = 200, blades = 0, gear = '{}', settled_at = now() - interval '1 hour' where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  expect(Object.keys(t.gear)).toHaveLength(6);
  const v = Object.values(t.gear);
  expect(Math.max(...v) / Math.min(...v)).toBeCloseTo(1, 5);
});

test('Blades from before are all sword-staffs; a loss or a gift keeps the mix in proportion', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set blades = 50, gear = '{}' where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(t.gear).toEqual({swordstaff: 50});
  // three parts sword-staffs to one part brooms, then a Standoff dents half of everything
  await sql(`update wb.towers set blades = 40, gear = '{"swordstaff": 30, "broom": 10}' where wizard_id = $1`, [w.id]);
  await sql(`update wb.towers set blades = blades / 2 where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.gear.swordstaff).toBeCloseTo(15, 5); expect(t.gear.broom).toBeCloseTo(5, 5);
  // the stored mix follows on the next settle, so new gear lands on the right-sized piles
  const [row] = await sql(`select gear from wb.towers where wizard_id = $1`, [w.id]);
  expect(row.gear.swordstaff + row.gear.broom).toBeCloseTo(20, 3);
  // nothing in the Arsenal, nothing in the mix
  await sql(`update wb.towers set blades = 0 where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).gear).toEqual({});
});

test('a real Shenanigans dents the gear in proportion, and the battle sums still read the total', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library']);
  await sql(`update wb.config set value = '5' where key = 'threat'`);
  await sql(`update wb.towers set blades = 40, gear = '{"swordstaff": 30, "carpet": 10}' where wizard_id = $1`, [w.id]);
  const def = (await sql(`select wb.tower_defense($1) as d`, [w.id]))[0].d;
  await sql(`update wb.towers set gear = '{"tea": 40}' where wizard_id = $1`, [w.id]);
  expect((await sql(`select wb.tower_defense($1) as d`, [w.id]))[0].d).toBeCloseTo(def, 5);   // the mix never changes the sum
  await sql(`update wb.towers set gear = '{"swordstaff": 30, "carpet": 10}' where wizard_id = $1`, [w.id]);
  await sql('delete from wb.invasions');
  const [v] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
    select 'weeds', now() - interval '1 hour', now() - interval '1 second', array[$1::uuid], t.x, t.y, 1 from wb.towers t where t.wizard_id = $1 returning *`, [w.id]);
  const t = await tower(request, w);
  expect((await sql('select outcome from wb.invasions where id = $1', [v.id]))[0].outcome).toBe('shenanigans');
  const e = await econ(), left = 40 * (1 - e.blades_used.shenanigans);
  expect(t.blades).toBeCloseTo(left, 0);
  expect(t.gear.swordstaff / t.gear.carpet).toBeCloseTo(3, 3);
  expect(sum(t.gear)).toBeCloseTo(t.blades, 5);
});

test('helping a neighbour sends gear from the Arsenal, and the mix shrinks evenly', async ({request}) => {
  const near = await towerFor(request), far = await towerFor(request);
  await sql('delete from wb.invasions');
  const [v] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
    select 'geese', now() - interval '1 minute', now() + interval '29 minutes', array[$1::uuid], t.x, t.y, 1 from wb.towers t where t.wizard_id = $1 returning *`, [near.id]);
  await sql(`update wb.towers set blades = 40, gear = '{"wandsword": 20, "hat": 20}' where wizard_id = $1`, [far.id]);
  const r = await rpc(request, 'wb_help', {spell: far.spell, attack: v.id, blades: 10});
  expect(r.ok).toBe(true);
  const t = await tower(request, far);
  expect(t.gear.wandsword).toBeCloseTo(17.5, 0); expect(t.gear.hat).toBeCloseTo(17.5, 0);   // 5 pieces is the least anyone sends
});

test('the words say Arsenal now, not Blades', async () => {
  const rows = await sql(`select does from wb.upgrades where key = 'whetstones'
    union all select does from wb.defense_kinds where key = 'bramble'
    union all select does from wb.spell_kinds where key in ('blade_storm', 'polishing_frenzy')
    union all select does from wb.shop_items where key in ('whetstone', 'crate')`);
  expect(rows).toHaveLength(6);
  for (const {does} of rows){ expect(does).not.toMatch(/\bBlades?\b/); expect(does).toMatch(/Arsenal/); }
});
