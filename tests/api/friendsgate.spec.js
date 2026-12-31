// Cast at a friend's gate: a few spells at a band that is after somebody else, each of them once.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

const clean = async () => { await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1' where key = 'threat'`); };
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await clean(); });
test.afterAll(clean);
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
async function towerFor(request, kinds = []){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of kinds.entries()) await sql('insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)', [w.id, i + 1, k]);
  await tower(request, w); return w;
}
// a band ten minutes away from w's tower, spotted already
const band = async (w, mins = 10) => (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, luck) values ((select key from wb.foes where not solo order by key limit 1), now() - interval '5 minutes', now() + make_interval(mins => $2), array[$1::uuid], 1) returning id`, [w.id, mins]))[0].id;
const strike = (request, w, key, id) => rpc(request, 'wb_strike', {spell: w.spell, key, band: id});
const card = async (request, w, id) => (await tower(request, w)).attacks.find(a => a.id === id);

test('a friend throws up to three spells, once each, well before the band is at the gate', async ({request}) => {
  const w = await towerFor(request), pal = await towerFor(request, ['forge', 'forge', 'library', 'mirrors', 'kitchen']), id = Number(await band(w));
  const before = await card(request, pal, id);
  expect(before.throw).toHaveLength(3); expect(before.throw.every(x => !x.thrown && x.name)).toBe(true);
  expect((await card(request, w, id)).throw).toBeNull();   // your own gate has the whole fight screen
  // not theirs to throw early, but a friend may
  expect((await strike(request, w, 'spark', id)).error).toContain("isn't at the gate yet");
  for (const {key} of before.throw){
    const r = await strike(request, pal, key, id); expect(r.ok, r.error).toBe(true);
    expect((await strike(request, pal, key, id)).error).toContain('already seen');
  }
  const after = await card(request, pal, id);
  expect(after.throw.every(x => x.thrown)).toBe(true);
  expect(after.ratio).toBeGreaterThan(before.ratio);
  expect((await strike(request, pal, 'decoy_goose', id)).error).toMatch(/all you can|already seen/);
});

test('throwing a spell is help: an Odd Thing on a Rout, a line in the Chronicle, and the friend hears of it', async ({request}) => {
  const w = await towerFor(request), pal = await towerFor(request), id = Number(await band(w));
  await sql(`update wb.towers set threat = 0.01 where wizard_id = $1`, [w.id]);   // bound to run
  const odd = async () => (await sql('select odd from wb.towers where wizard_id = $1', [pal.id]))[0].odd, had = await odd();
  expect((await strike(request, pal, 'spark', id)).ok).toBe(true);
  await sql(`insert into wb.pledges (invasion_id, wizard_id, mana) values ($1, $2, 0)`, [id, pal.id]);   // sent help as well: still one thank-you
  await sql(`update wb.wizards set last_seen = now() - interval '8 hours' where id = $1`, [w.id]);
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [id]);
  await sql('select wb.resolve_invasion($1)', [id]);
  const [v] = await sql('select outcome from wb.invasions where id = $1', [id]);
  expect(v.outcome).toBe('rout');
  expect(await odd()).toBeCloseTo(had + 1, 1);
  expect((await sql(`select text from wb.chronicle where kind = 'help' order by id desc limit 1`))[0].text).toContain(`${pal.name} sent help from afar`);
  expect((await sql(`select subject from wb.mailbag where wizard_id = $1 and kind = 'help'`, [w.id]))[0].subject).toBe(pal.name);
  expect((await tower(request, w)).last_raid.helpers).toEqual([pal.name]);
});

test('not at a band nobody can see, one that has landed, or with gear, and not without a tower', async ({request}) => {
  const w = await towerFor(request), pal = await towerFor(request), id = Number(await band(w));
  const nobody = await makeWizard(request);
  expect((await strike(request, nobody, 'spark', id)).error).toContain('Choose where your tower will stand');
  await sql(`update wb.towers set gear = '{"broom": 20}', blades = 20 where wizard_id = $1`, [pal.id]);
  const [{key}] = await sql(`select key from wb.spell_kinds where gear = 'broom'`);
  expect((await strike(request, pal, key, id)).error).toContain('only reaches your own gate');
  await sql(`update wb.invasions set warned_at = now() + interval '5 minutes' where id = $1`, [id]);
  expect((await strike(request, pal, 'spark', id)).error).toContain('has gone');
});
