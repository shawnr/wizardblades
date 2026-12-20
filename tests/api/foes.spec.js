// The roster of attackers (Dec 20): Shawn's seven ideas and the rest. Every foe has words for each
// outcome, a mess, a hint, grammar, and a temperament (band size and nerve) that changes the odds.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql(`update wb.foes set size_k = 1, nerve = 1 where key in ('geese', 'knights')`); });
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });

const SHAWNS = ['golfers', 'unicorns', 'orcs', 'medusas', 'pegasus', 'cyclopes', 'makers'];
const MARKS = ['puddle', 'stamp', 'cones', 'scrolls', 'weeds', 'notes', 'graffiti', 'goose', 'teacups', 'glitter', 'feathers', 'coffee', 'crumbs', 'sand', 'soot'];

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
async function band(targets, foe){
  await sql('delete from wb.invasions');
  return (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
    select $1, now() - interval '1 minute', now() + interval '29 minutes', $2::uuid[], t.x, t.y from wb.towers t where t.wizard_id = ($2::uuid[])[1] returning *`, [foe, targets]))[0];
}
const odds = async id => (await sql(`select wb.attack_odds(v) o from wb.invasions v where id = $1`, [id]))[0].o;

test('dozens of attackers, each with words for every outcome, a known mess and a hint', async () => {
  const foes = await sql('select * from wb.foes order by key');
  expect(foes.length).toBeGreaterThanOrEqual(46);
  for (const k of SHAWNS) expect(foes.map(f => f.key)).toContain(k);
  for (const f of foes){
    expect(f.rout, f.key).toContain('%s');
    expect(f.rout.split('%s')).toHaveLength(2);
    expect(f.standoff.length, f.key).toBeGreaterThan(20);
    expect(f.mess.length, f.key).toBeGreaterThan(20);
    expect(MARKS, f.key).toContain(f.mark);
    expect(f.hint, f.key).toBeTruthy();
    expect(f.size_k).toBeGreaterThanOrEqual(0.5); expect(f.nerve).toBeGreaterThan(0.2);
  }
  // a name that starts "A ..." is one of something; the lone beasts are never "are"
  for (const f of foes.filter(f => f.solo || /^A /.test(f.name))) expect(f.plural, f.key).toBe(false);
  expect(foes.find(f => f.key === 'unicorns').plural).toBe(true);
  expect(foes.find(f => f.key === 'cyclopes').plural).toBe(false);    // "The Cyclops Investment Circle is"
  expect(foes.filter(f => f.solo).length).toBeGreaterThanOrEqual(13);
  // on average the roster is about as tough as before
  const mean = k => Math.exp(foes.reduce((a, f) => a + Math.log(f[k]), 0)/foes.length);
  expect(mean('size_k')).toBeGreaterThan(.9); expect(mean('size_k')).toBeLessThan(1.1);
  expect(mean('nerve')).toBeGreaterThan(.9); expect(mean('nerve')).toBeLessThan(1.1);
});

test('a bigger band and a steadier one change the odds', async ({request}) => {
  const w = await towerFor(request);
  for (const [i, k] of ['mirrors', 'menagerie', 'music'].entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set minions = 60 where wizard_id = $1`, [w.id]);
  await sql(`update wb.foes set size_k = 1, nerve = 1 where key = 'geese'`);
  await sql(`update wb.foes set size_k = 1.2, nerve = 0.5 where key = 'knights'`);
  const a = await odds((await band([w.id], 'geese')).id);
  const b = await odds((await band([w.id], 'knights')).id);
  expect(a.scared).toBeGreaterThan(0);
  expect(b.size / a.size).toBeCloseTo(1.2, 2);
  expect((b.scared / b.size) / (a.scared / a.size)).toBeCloseTo(0.5, 2);
  expect(b.ratio).toBeLessThan(a.ratio);
  // a very nervous band still can't be scared past the cap
  const [{e}] = await sql(`select value as e from wb.config where key = 'econ'`);
  await sql(`update wb.foes set nerve = 2 where key = 'knights'`);
  await sql(`update wb.towers set minions = 600 where wizard_id = $1`, [w.id]);
  const c = await odds((await band([w.id], 'knights')).id);
  expect(c.scared / c.size).toBeLessThanOrEqual(e.scare_max + 1e-9);
});

test('the attack card gets the grammar and the hint; the Codex lists every hint', async ({request}) => {
  const w = await towerFor(request);
  await band([w.id], 'golfers');
  let a = (await call(request, 'wb_tower', {spell: w.spell})).attacks[0];
  expect(a.plural).toBe(true);
  expect(a.hint).toContain('discs');
  await band([w.id], 'pegasus');
  a = (await call(request, 'wb_tower', {spell: w.spell})).attacks[0];
  expect(a).toMatchObject({plural: false, solo: true, name: 'A Pegasus Looking for Its Rider'});
  const codex = await call(request, 'wb_codex', {});
  expect(codex.foes.length).toBe(Number((await sql('select count(*) n from wb.foes'))[0].n));
  expect(codex.foes.every(f => f.hint)).toBe(true);
});

test('a new band settles like the old ones, with the hero named in the chronicle', async ({request}) => {
  const w = await towerFor(request);
  const v = await band([w.id], 'medusas');
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  const r = (await call(request, 'wb_tower', {spell: w.spell})).last_raid;
  expect(r.foe).toBe('medusas');
  expect(r.story).toMatch(/Medusas/);
  expect(r.story).not.toContain('%s');
});
