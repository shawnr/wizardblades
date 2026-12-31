// A welcome back after three days or more away: what happened, who helped, and bands that go easy.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

const clean = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); };
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await clean(); });
test.afterAll(clean);
const tower = (request, w, id) => call(request, 'wb_tower', {spell: w.spell, id});
async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()}); await tower(request, w);
  return w;
}
const away = (w, days) => sql(`update wb.wizards set last_seen = now() - make_interval(hours => $2) where id = $1`, [w.id, Math.round(days*24)]);
const threat = async w => (await sql('select threat from wb.towers where wizard_id = $1', [w.id]))[0].threat;

test('two days away is nothing special; five earns a welcome with everything that happened', async ({request}) => {
  const w = await towerFor(request), pal = await towerFor(request);
  await sql('update wb.towers set threat = 8 where wizard_id = $1', [w.id]);
  await away(w, 2.5);
  expect((await tower(request, w)).welcome).toBeNull(); expect(await threat(w)).toBe(8);

  await away(w, 5.2);
  // two bands in the first days, one of them helped with, a Big Bad, a floor, a pot of Tea and a new neighbour
  const [foe] = await sql('select key from wb.foes where not solo order by key limit 1'), ids = [];
  for (const [h, oc] of [[100, 'rout'], [90, 'shenanigans'], [200, 'rout']]){   // the last one came before they left
    const [{id}] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, outcome, targets) values ($1, now() - make_interval(hours => $2), now() - make_interval(hours => $2), $3, array[$4::uuid]) returning id`, [foe.key, h, oc, w.id]);
    ids.push(id); await sql(`insert into wb.raids (invasion_id, wizard_id, defense, active) values ($1, $2, 1, true)`, [id, w.id]);
  }
  await sql('insert into wb.pledges (invasion_id, wizard_id, mana) values ($1, $2, 5)', [ids[0], pal.id]);
  await sql(`insert into wb.tea_pots (from_id, to_id, at) values ($1, $2, now() - interval '1 day')`, [pal.id, w.id]);
  await sql(`insert into wb.floors (wizard_id, idx, kind, built_at) values ($1, 1, 'kitchen', now() - interval '1 day')`, [w.id]);
  await sql(`insert into wb.bigbads (variant, arrives_at, outcome, hero) values ('tall_visitors', now() - interval '30 hours', 'standoff', $1)`, [pal.id]);
  const {welcome} = await tower(request, w);
  expect(welcome).toEqual({days: 5, floors: ['kitchen'], bands: {rout: 1, shenanigans: 1}, bigbads: [{name: expect.stringMatching(/Very Tall Visitors/), outcome: 'standoff', hero: pal.name}],
    helped: [{name: pal.name, how: ['gate', 'tea']}], newcomers: 1});
  expect(await threat(w)).toBeCloseTo(4, 6);

  // still there on the next look, only for them, and it doesn't halve anything twice
  expect((await tower(request, w)).welcome.days).toBe(5); expect(await threat(w)).toBeCloseTo(4, 6);
  expect((await tower(request, pal, w.id)).welcome).toBeNull();
  // put away for good once it is read
  expect((await call(request, 'wb_act', {spell: w.spell, act: 'welcomed'})).welcome).toBeNull();
  expect((await tower(request, w)).welcome).toBeNull();
});

test('the threat never drops under its floor, and an unread welcome goes away by itself', async ({request}) => {
  const w = await towerFor(request);
  await sql('update wb.towers set threat = 0.35 where wizard_id = $1', [w.id]);
  await away(w, 40);
  expect((await tower(request, w)).welcome).toMatchObject({days: 40, floors: [], bands: {}, helped: []});
  expect(await threat(w)).toBeCloseTo(.3, 6);
  await sql(`update wb.wizards set back_at = back_at - interval '49 hours' where id = $1`, [w.id]);
  expect((await tower(request, w)).welcome).toBeNull();
});
