// Pour the bitter tea: once per band coming for your tower, a few pots of dangerously bitter tea
// scare a little more of the band off. An apprentice always tastes it.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql('delete from wb.invasions'); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const pour = (request, w, attack) => rpc(request, 'wb_pour', {spell: w.spell, attack});
const band = async (ids, warn = -1) => (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
  select 'geese', now() + make_interval(mins => $2), now() + interval '20 minutes', $1::uuid[], t.x, t.y, 1 from wb.towers t where t.wizard_id = ($1::uuid[])[1] returning *`, [ids, warn]))[0];
const econ = async () => (await sql(`select value from wb.config where key = 'econ'`))[0].value;

test('pouring costs pots from the Arsenal, scares more of the band, once, and somebody tastes it', async ({request}) => {
  const P = (await econ()).gear.pour, w = await towerFor(request);
  await sql(`update wb.towers set blades = 30, gear = '{"tea": 10, "swordstaff": 20}' where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Sippy', 'tastes everything')`, [w.id]);
  const v = await band([w.id]);
  const before = (await sql(`select wb.attack_odds(i) as o from wb.invasions i where id = $1`, [v.id]))[0].o;
  const r = await pour(request, w, v.id);
  expect(r.ok).toBe(true);
  expect(r.body.find(a => String(a.id) === String(v.id)).poured).toBe(true);
  const after = (await sql(`select wb.attack_odds(i) as o from wb.invasions i where id = $1`, [v.id]))[0].o;
  expect(after.scared / after.size - before.scared / before.size).toBeCloseTo(P.scare, 5);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  expect(t.blades).toBeCloseTo(30 - P.pots, 3);
  expect(t.gear.tea).toBeCloseTo(10 - P.pots, 3); expect(t.gear.swordstaff).toBeCloseTo(20, 3);
  const notes = await sql(`select n.text from wb.tea_notes n join wb.apprentices a on a.id = n.apprentice_id where a.wizard_id = $1`, [w.id]);
  expect(notes).toHaveLength(1);
  expect(P.diary).toContain(notes[0].text);
  // once per band
  expect((await pour(request, w, v.id)).error).toContain('already poured');
  // the result card hears about it
  await sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [v.id]);
  await call(request, 'wb_tower', {spell: w.spell});
  expect((await sql('select rounds from wb.invasions where id = $1', [v.id]))[0].rounds.gear.poured).toBe(true);
});

test('only for a band you can see coming for you, and only with the pots on the racks', async ({request}) => {
  const P = (await econ()).gear.pour, me = await towerFor(request), them = await towerFor(request);
  await sql(`update wb.towers set blades = 30, gear = '{"tea": 30}' where wizard_id = $1`, [me.id]);
  const theirs = await band([them.id]);
  expect((await pour(request, me, theirs.id)).error).toContain('not coming for you');
  await sql('delete from wb.invasions');
  const hidden = await band([me.id], 60);
  expect((await pour(request, me, hidden.id)).error).toContain('see that band');
  await sql('delete from wb.invasions');
  const v = await band([me.id]);
  await sql(`update wb.towers set blades = 30, gear = '{"tea": ${P.pots - 1}, "hat": 26}' where wizard_id = $1`, [me.id]);
  expect((await pour(request, me, v.id)).error).toContain(`${P.pots} pots`);
  expect((await pour(request, me, 999999)).error).toContain('already over');
  expect((await rpc(request, 'wb_pour', {spell: 'nope nope nope nope', attack: v.id})).error).toBeTruthy();
});
