// Pacing: a player who plays by hand for ten minutes, then checks in now and
// then, reaches ten floors and 250 minions within a few days. Time is faked by
// moving the tower's clocks back, so this runs in seconds.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot, LOOK } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

const rewind = (id, secs) => sql(`update wb.towers set settled_at = settled_at - make_interval(secs => $2), click_at = click_at - make_interval(secs => $2) where wizard_id = $1`, [id, secs]);
const PLAN = ['kitchen', 'library', 'garden', 'hall', 'observatory', 'forge', 'mirrors', 'rooftop', 'kitchen', 'library', 'garden', 'kitchen'];

test('ten floors and 250 minions in about a day of casual play', async ({request}) => {
  test.setTimeout(120_000);
  const w = await makeWizard(request, undefined, LOOK);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  const act = async args => { await resetLimits(); return (await request.post('/rest/v1/rpc/wb_act', {data: {spell: w.spell, ...args}})).json(); };
  let t = await call(request, 'wb_tower', {spell: w.spell});
  const id = t.id;
  let clock = 0;                    // seconds of pretend time
  const log = [];
  const mark = (what) => log.push(`${(clock/3600).toFixed(2)}h ${what}`);
  let seen = {floors: 1, m250: false};

  // one visit: spend `secs` clicking (6 a second, split between the two lanes), buy what we can
  async function visit(secs){
    for (let s = 0; s < secs; s += 10){
      await rewind(id, 10); clock += 10;
      t = await call(request, 'wb_tower', {spell: w.spell});
      const next = PLAN[(t.floors.length - 1) % PLAN.length];
      if (!t.building && t.mana >= t.floor_cost * t.kind_growth ** t.floors.filter(f => f.kind === next).length){
        t = await act({act: 'build', kind: next});
      }
      if (!t.foreman && t.lore >= t.foreman_lore) t = await act({act: 'foreman'});
      const lanes = [];
      if (t.building) lanes.push('stone');
      if (t.minions < t.beds - .01) lanes.push('conjure');
      for (const a of lanes){
        await sql(`update wb.towers set click_at = now() - make_interval(secs => $2) where wizard_id = $1`, [id, 10 / lanes.length]);
        const r = await act({act: a, n: 120});
        if (!r.error) t = r;
      }
      check();
    }
  }
  function check(){
    if (t.floors.length > seen.floors){ seen.floors = t.floors.length; mark(`floor ${t.floors.length} (${t.floors.at(-1).kind}), ${Math.floor(t.minions)} minions, ${t.apprentices.length} apprentices`); }
    if (!seen.m250 && t.minions >= 250){ seen.m250 = true; mark('250 minions'); }
  }
  async function away(secs){
    while (secs > 0){ const d = Math.min(secs, 3600); await rewind(id, d); clock += d; secs -= d; t = await call(request, 'wb_tower', {spell: w.spell}); check(); }
  }

  await visit(600);                                  // the by-hand phase
  mark(`after by-hand phase: ${t.floors.length} floors, ${Math.floor(t.minions)} minions, conjuring ${t.conjuring}`);
  expect(t.conjuring).toBe(true);                    // the apprentices took over conjuring
  expect(t.floors.length).toBeLessThanOrEqual(5);     // but the tower is far from done
  // then a two-minute check-in every couple of hours by day, overnight gaps
  const done = () => seen.floors >= 10 && seen.m250;
  for (let day = 0; day < 3 && !done(); day++){
    for (let i = 0; i < 6 && !done(); i++){ await visit(120); await away(2 * 3600); }
    if (!done()) await away(12 * 3600);
  }
  console.log(log.join('\n'));
  expect(clock).toBeGreaterThan(3 * 3600);           // not over in an afternoon...
  expect(clock).toBeLessThan(36 * 3600);             // ...but within a day and a bit
  expect(t.floors.length).toBeGreaterThanOrEqual(10);
  expect(t.minions).toBeGreaterThanOrEqual(250);
});
