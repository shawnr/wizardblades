// Five minutes to spare: once a day a wizard can ask the next band in, and it comes straight to the gate.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

const clean = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); };
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await clean(); });
test.afterAll(clean);
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const ask = (request, w) => rpc(request, 'wb_act', {spell: w.spell, act: 'call'});
async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await tower(request, w); return w;
}
const band = async (...ws) => { await sql('delete from wb.invasions'); return Number((await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, luck) values ('geese', now() - interval '5 minutes', now() + interval '20 minutes', $1::uuid[], 1) returning id`, [ws.map(w => w.id)]))[0].id); };
const mine = w => sql(`select id, targets, extract(epoch from arrives_at - now()) as secs from wb.invasions where $1 = any(targets) and outcome is null order by arrives_at`, [w.id]);

test('a band in sight comes straight to the gate, once a day', async ({request}) => {
  const w = await towerFor(request), id = await band(w);
  expect((await tower(request, w)).can_call).toBe(true);
  const r = await ask(request, w); expect(r.ok, r.error).toBe(true);
  const t = await tower(request, w), a = t.attacks.find(x => Number(x.id) === id);
  expect(a.hud.spells).toContain('spark');   // the fight is on
  expect(await mine(w)).toHaveLength(1);
  expect(Number((await mine(w))[0].secs)).toBeGreaterThan(100);
  expect(t.can_call).toBe(false);
  expect((await ask(request, w)).error).toContain('That is plenty');
  // not again today once it is over, and again tomorrow
  await sql('delete from wb.invasions');
  expect((await tower(request, w)).can_call).toBe(false);
  await sql('delete from wb.invasions'); await sql('update wb.towers set called_day = called_day - 1 where wizard_id = $1', [w.id]);
  expect((await tower(request, w)).can_call).toBe(true);
});

test("a band that is also after somebody who is about is left alone, and another drops by", async ({request}) => {
  const w = await towerFor(request), pal = await towerFor(request), id = await band(w, pal);
  expect((await ask(request, w)).ok).toBe(true);
  let all = await mine(w);
  expect(all).toHaveLength(2);
  expect(all[0].targets).toEqual([w.id]);
  expect(Number(all[1].id)).toBe(id); expect(Number(all[1].secs)).toBeGreaterThan(1000);
  // with the neighbour long gone, theirs is the one that comes
  await sql('update wb.towers set called_day = null where wizard_id = $1', [w.id]); await band(w, pal);
  await sql(`update wb.wizards set last_seen = now() - interval '1 hour' where id = $1`, [pal.id]);
  expect((await ask(request, w)).ok).toBe(true);
  all = await mine(w);
  expect(all).toHaveLength(1); expect(Number(all[0].secs)).toBeLessThan(130);
});

test('nothing to call while a fight is on, and only you can call one to your tower', async ({request}) => {
  const w = await towerFor(request), pal = await towerFor(request);
  await band(w); await sql(`update wb.invasions set arrives_at = now() + interval '60 seconds'`);
  expect((await tower(request, w)).can_call).toBe(false);
  expect((await ask(request, w)).error).toContain('at the gate already');
  expect((await call(request, 'wb_tower', {spell: w.spell, id: pal.id})).can_call).toBe(false);
  await sql('delete from wb.invasions'); await tower(request, w);
  await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute' where outcome is null`);
  expect((await sql('select wb.can_call(t) as ok from wb.towers t where wizard_id = $1', [w.id]))[0].ok).toBe(false);   // the Big Bad has the floor
});
