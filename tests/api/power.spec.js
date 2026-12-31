// Wizard power: stats have no ceiling. Older floors give more of their stat, real Big Bads leave a
// little of the stat they tested, the tower answer says where a wizard stands among the others, and
// the rank words and look steps come from econ.power through wb.rules().
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions'); });
test.afterAll(async () => { await sql('delete from wb.bigbads'); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const econ = async () => (await sql(`select value from wb.config where key = 'econ'`))[0].value;
const visited = (id, n) => sql(`insert into wb.visits (wizard_id, day) select $1, wb.pacific_day(now()) - g from generate_series(1, $2) g on conflict do nothing`, [id, n]);
const total = s => s.might + s.wisdom + s.mending + s.mischief;

test('the rules carry the rank words and look steps, rising from zero', async ({request}) => {
  const w = await towerFor(request);
  const {power} = (await tower(request, w)).rules;
  for (const list of [power.ranks, power.tiers]){
    expect(list.length).toBeGreaterThan(4);
    expect(list[0].at).toBe(0);
    for (let i = 1; i < list.length; i++) expect(list[i].at).toBeGreaterThan(list[i - 1].at);
    for (const x of list) expect(x.word).toMatch(/^[A-Z][a-z ]+$/);
  }
  expect(power).toEqual((await econ()).power);
});

test('a floor gives more of its stat as it levels up, with no top', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind, built_at) values ($1, 1, 'armory', now() - interval '200 days')`, [w.id]);
  const fresh = (await tower(request, w)).stats.might;
  const [{amount}] = await sql(`select amount from wb.floor_stats where kind = 'armory' and stat = 'might'`);
  const {level_stat: k} = await econ();
  await visited(w.id, 40);
  const t = await tower(request, w), lv = t.floors.find(f => f.idx === 1).level;
  expect(lv).toBeGreaterThan(5);
  expect(t.stats.might).toBeCloseTo(fresh + amount*k*(lv - 1), 1);
  // the other stats don't move, and other floors' levels don't leak into it
  const before = await tower(request, w);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 2, 'library')`, [w.id]);
  const after = await tower(request, w);
  expect(after.stats.might).toBe(before.stats.might);
  expect(after.stats.wisdom).toBeGreaterThan(before.stats.wisdom);
});

test('a real Big Bad leaves everyone who was around a little more of the stat it tested; a drill does not', async ({request}) => {
  const a = await towerFor(request), gone = await towerFor(request);
  const [{key, stat}] = await sql(`select v.key, k.stat from wb.bigbad_variants v join wb.bigbad_kinds k on k.key = v.kind
                                   where k.stat in ('might', 'wisdom', 'mending', 'mischief') order by v.key limit 1`);
  const {bb_stat_gain: gain} = await econ();
  const s0 = (await tower(request, a)).stats, g0 = (await tower(request, gone)).stats;
  // looking at a tower counts as showing up, so this one goes quiet after its last look
  await sql(`update wb.wizards set last_seen = now() - interval '5 days' where id = $1`, [gone.id]);
  // only this one: looking at a tower puts the next real Big Bad on the calendar, days away
  const bb = async (drill = null) => { const [{id}] = await sql(`insert into wb.bigbads (variant, arrives_at, drill_by) values ($1, now() - interval '16 minutes', $2) returning id`, [key, drill]);
    await sql('select wb.resolve_bigbad($1)', [id]); };
  await bb();
  const s1 = (await tower(request, a)).stats;
  expect(s1[stat]).toBeCloseTo(s0[stat] + gain, 5);
  for (const k of ['might', 'wisdom', 'mending', 'mischief']) if (k !== stat) expect(s1[k]).toBe(s0[k]);
  expect((await call(request, 'wb_tower', {spell: a.spell, id: gone.id})).stats).toEqual(g0);
  // a founder's drill is practice
  await bb(a.id);
  expect((await tower(request, a)).stats[stat]).toBe(s1[stat]);
});

test('the tower answer says what a tower is known for, and never where it ranks', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request), ask = (w, of = w) => call(request, 'wb_tower', {spell: w.spell, id: of.id});
  let t = await ask(a);
  expect(t.known_for).toEqual([]);
  expect(t).not.toHaveProperty('standing');
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'maze'), ($1, 2, 'library'), ($1, 3, 'library')`, [a.id]);
  // helped the same neighbour twice, once with Mana and once with a spell; and turned up for a Big Bad
  for (const how of ['mana', 'spell']){
    const [v] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, outcome, resolved_at) values ('geese', now() - interval '2 hours', now() - interval '1 hour', array[$1::uuid], 0, 0, 'rout', now()) returning id`, [b.id]);
    if (how === 'mana') await sql('insert into wb.pledges (invasion_id, wizard_id, mana) values ($1, $2, 5)', [v.id, a.id]);
    else await sql(`insert into wb.strikes (invasion_id, wizard_id, spell, n, power) values ($1, $2, 'spark', 1, 1)`, [v.id, a.id]);
  }
  await sql(`insert into wb.sent_items (item, from_id, to_id) select key, $1, $2 from wb.shop_items where kind = 'gift' limit 1`, [a.id, b.id]);
  t = await ask(b, a);   // anyone can read it
  expect(t.known_for).toEqual([{what: 'floor', kind: 'library', n: 2}, {what: 'helped', n: 1}, {what: 'gifts', n: 1}]);
  expect((await ask(b)).known_for).toEqual([]);   // being helped is not a deed
});

test('the tower and the Map know the look step a wizard has reached', async ({request}) => {
  const w = await towerFor(request);
  const {power} = await econ();
  const t0 = await tower(request, w);
  expect(t0.tier).toBe(power.tiers.filter(x => x.at <= total(t0.stats)).length - 1);
  const need = power.tiers[3].at - total(t0.stats) + 1;
  await sql(`update wb.towers set deeds = jsonb_build_object('wisdom', $2::numeric) where wizard_id = $1`, [w.id, need]);
  expect((await tower(request, w)).tier).toBe(3);
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.towers.find(x => x.id === w.id).tier).toBe(3);
});
