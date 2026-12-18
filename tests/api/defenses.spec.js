// Tower defenses: found through floors, built with Lore into a slot per five
// floors, and then they act on their own in every attack, each in its round.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const defend = (request, w, key, remove = false) => call(request, 'wb_defend', {spell: w.spell, key, remove});
const tryDefend = (request, w, key) => rpc(request, 'wb_defend', {spell: w.spell, key});
const addFloors = async (id, kinds, from = 1) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, from + i, k]); };
const visited = (id, n) => sql(`insert into wb.visits (wizard_id, day) select $1, wb.pacific_day(now()) - g from generate_series(1, $2) g on conflict do nothing`, [id, n]);
const ageFloors = (id, days) => sql(`update wb.floors set built_at = now() - make_interval(days => $2) where wizard_id = $1`, [id, days]);
const find = (t, key) => t.defenses.find(d => d.key === key);

test('twelve defenses, found by floors, a slot for every five floors, and each costs more Lore', async ({request}) => {
  const w = await towerFor(request);
  let t = await tower(request, w);
  expect(t.defenses).toHaveLength(12);
  expect(t.defense_slots).toBe(0);
  expect(t.defenses.every(d => d.level === 0 && !d.built)).toBe(true);
  await addFloors(w.id, ['workshop', 'garden', 'menagerie', 'kitchen']);
  await sql(`update wb.towers set lore = 1000 where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.defense_slots).toBe(1);
  expect(find(t, 'bucket').level).toBe(1);
  expect(find(t, 'goose_moat').level).toBe(1);
  expect(find(t, 'bramble').level).toBe(0);           // needs a Garden at level 5
  expect((await tryDefend(request, w, 'owls')).error).toMatch(/not found Lookout Owls yet/);
  expect((await tryDefend(request, w, 'catapult')).error).toMatch(/Nobody here knows/);
  t = await defend(request, w, 'bucket');
  expect(t.lore).toBeCloseTo(960, 0);
  expect(find(t, 'bucket').built).toBe(true);
  expect(t.defense_lore).toBe(120);
  expect((await tryDefend(request, w, 'bucket')).error).toMatch(/already have/);
  expect((await tryDefend(request, w, 'goose_moat')).error).toMatch(/No room for another defense/);
  // take it down to make room; no Lore back
  t = await defend(request, w, 'bucket', true);
  expect(find(t, 'bucket').built).toBe(false);
  t = await defend(request, w, 'goose_moat');
  expect(t.lore).toBeCloseTo(920, 0);
  const [ch] = await sql(`select text from wb.chronicle where kind = 'tower' order by id desc limit 1`);
  expect(ch.text).toContain('Goose Moat');
});

test('levels and many kinds find the later ones, and a defense grows with its floors', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['garden', 'kitchen', 'library', 'forge']);
  let t = await tower(request, w);
  expect(find(t, 'bramble').level).toBe(0);
  expect(find(t, 'polite_dragon').level).toBe(0);
  await ageFloors(w.id, 900);
  await visited(w.id, 13);                             // level 5
  t = await tower(request, w);
  expect(find(t, 'bramble').level).toBe(5);
  await visited(w.id, 175);                            // level 25 for every floor
  t = await tower(request, w);
  expect(find(t, 'polite_dragon').level).toBeGreaterThanOrEqual(25);
  // the bucket at level 10 is 18% stronger than at level 1
  await addFloors(w.id, ['workshop'], 5);
  await sql(`insert into wb.defenses (wizard_id, key) values ($1, 'bucket')`, [w.id]);
  const fresh = (await sql(`select wb.def_sum($1, 'guard_flat') as s`, [w.id]))[0].s;
  expect(fresh).toBeCloseTo(10, 5);
  await ageFloors(w.id, 900);
  const old = (await sql(`select wb.def_sum($1, 'guard_flat') as s, wb.floor_level($1, now() - interval '900 days') as l`, [w.id]))[0];
  expect(old.s).toBeCloseTo(10 * (1 + 0.02 * (old.l - 1)), 5);
});

test('each defense acts in its round: Might holds, Mischief scares, Wisdom wards', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['workshop', 'garden', 'menagerie', 'observatory', 'armory', 'rooftop', 'library', 'scriptorium']);
  const v = (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, ward, luck)
    select 'geese', now() + interval '2 hours', now() + interval '3 hours', array[$1::uuid], t.x, t.y, 20, 1 from wb.towers t where t.wizard_id = $1 returning *`, [w.id]))[0];
  const odds = async () => (await sql(`select wb.attack_odds(v) as o from wb.invasions v where id = $1`, [v.id]))[0].o;
  const o0 = await odds();
  let t;
  await sql(`insert into wb.defenses (wizard_id, key) values ($1, 'bucket'), ($1, 'gargoyles')`, [w.id]);
  const o1 = await odds();
  expect(o1.power).toBeGreaterThan(o0.power);
  await sql(`insert into wb.defenses (wizard_id, key) values ($1, 'goose_moat')`, [w.id]);
  const o2 = await odds();
  expect(o2.scared).toBeCloseTo(o1.scared + 0.05 * o1.size, 3);
  await sql(`insert into wb.defenses (wizard_id, key) values ($1, 'owls')`, [w.id]);
  const o2b = await odds();
  expect(o2b.power - o2.power).toBeCloseTo(15, 3);     // the owls' own Ward
  // a Hush Field makes the Ward count double (needs a Library and Scriptorium at level 10)
  await ageFloors(w.id, 100); await visited(w.id, 45);
  const o3 = await odds();
  await sql(`insert into wb.defenses (wizard_id, key) values ($1, 'hush_field')`, [w.id]);
  const o4 = await odds();
  expect(o4.power - o3.power).toBeGreaterThan(35);    // the 20 Ward and the owls' 15 count again, grown by level
  // the replay lists the defenses that stood
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  t = await tower(request, w);
  expect(t.last_raid.rounds.defenses.map(d => d.name)).toEqual(['Bucket Over the Door', 'Goose Moat', 'Lookout Owls', 'Grumpy Gargoyles', 'Hush Field']);
});

test('Mending defenses soften Shenanigans but never change who wins, and every defense helps against the Big Bad', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  for (const w of [a, b]){ await addFloors(w.id, ['kitchen', 'bathhouse', 'dormitory']); await ageFloors(w.id, 400); await visited(w.id, 125); }
  await sql(`insert into wb.defenses (wizard_id, key) values ($1, 'pillow_fort'), ($1, 'soup_ladle')`, [a.id]);
  const p = async w => (await sql(`select wb.bigbad_power($1, 'deluge') as p`, [w.id]))[0].p;
  expect(await p(a)).toBeGreaterThan(await p(b));
  await sql(`update wb.config set value = '10' where key = 'threat'`);
  await sql(`update wb.towers set tea = 1 where wizard_id in ($1, $2)`, [a.id, b.id]);
  const odds = [];
  for (const w of [a, b]){
    const [v] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck) select 'geese', now() - interval '1 hour', now() - interval '1 second', array[$1::uuid], t.x, t.y, 1 from wb.towers t where t.wizard_id = $1 returning id`, [w.id]);
    odds.push((await sql(`select wb.attack_odds(v) as o from wb.invasions v where id = $1`, [v.id]))[0].o.ratio);
    await tower(request, w);
    await sql(`update wb.config set value = '10' where key = 'threat'`);
  }
  expect(odds[0]).toBeCloseTo(odds[1], 5);
  const ta = await tower(request, a), tb = await tower(request, b);
  expect(ta.last_raid.outcome).toBe('shenanigans'); expect(tb.last_raid.outcome).toBe('shenanigans');
  expect(ta.tea).toBeGreaterThan(tb.tea);
  expect(ta.last_raid.mess_hours).toBeLessThan(tb.last_raid.mess_hours * 0.6);
});
