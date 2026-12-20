// Tea: brewed by a few floors, drunk by everyone. The bar heads for brewed / drunk,
// four moods change apprentice lives, a Frazzled tower has small accidents, and an
// apprentice left Frazzled goes to stay with a neighbour until the kettle is on again.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

let econ;
test.beforeAll(async () => { econ = (await sql(`select value from wb.config where key = 'econ'`))[0].value; });
test.beforeEach(async () => { await resetLimits(); await clearTowers(); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'econ'`, [econ]); });
const setTea = o => sql(`update wb.config set value = jsonb_set(value, '{teacups}', (value->'teacups') || $1::jsonb) where key = 'econ'`, [JSON.stringify(o)]);

async function towerAt(request, x, y){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, x, y});
  // nobody special on the kettle today, so the numbers are plain
  await sql(`update wb.towers set duty_day = wb.pacific_day(now()), duty_mult = 1 where wizard_id = $1`, [w.id]);
  return w;
}
const tower = (request, w, id) => call(request, 'wb_tower', {spell: w.spell, ...(id ? {id} : {})});
const tea = (request, w, args) => rpc(request, 'wb_tea', {spell: w.spell, ...args});
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
const addApprentices = async (id, n) => { for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [id, `Sip${i} ${id.slice(0, 4)}`]); };
const log = async id => (await sql(`select text from wb.chronicle where wizard_id = $1 order by at`, [id])).map(r => r.text);

test('Tea heads for brewed over drunk: a Hearth alone is not enough, a Kitchen is', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`update wb.towers set minions = 10 where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  // a second apprentice turns up at 5 minions: 12 workers in the Hearth brew 6 cups an hour; 10 minions and 2 apprentices drink 16,
  // and 4% more for the one floor
  expect(t.apprentices).toHaveLength(2);
  expect(t.rates.brew).toBeCloseTo(6 * (1 + 0.08 * t.stats.mending), 3);
  expect(t.rates.drink).toBeCloseTo(16 * 1.04, 3);
  expect(t.teacup.target).toBeLessThan(0.6);
  expect(t.teacup.target).toBeGreaterThan(0.3);
  await sql(`update wb.towers set minions = 30 where wizard_id = $1`, [w.id]);
  await addFloors(w.id, ['kitchen']);
  t = await tower(request, w);
  expect(t.teacup.target).toBe(1);
  // the old bug: a full Hearth no longer keeps a big tower full on its own
  await sql(`delete from wb.floors where wizard_id = $1 and idx > 0`, [w.id]);
  await addFloors(w.id, ['library', 'forge', 'mirrors', 'observatory']);
  await sql(`update wb.towers set minions = 100 where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.teacup.target).toBeLessThan(0.15);
  expect(t.teacup.mood).toBeDefined();
});

test('the bar drifts ten points an hour, and never below 40% while the wizard is away', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await addFloors(w.id, ['library', 'forge', 'mirrors', 'observatory']);
  await sql(`update wb.towers set minions = 100, tea = 1, settled_at = now() - interval '1 hour' where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(t.tea).toBeCloseTo(0.9, 2);
  // away for four days: the apprentices brew their own, so it stops at 40%
  await sql(`delete from wb.visits where wizard_id = $1`, [w.id]);
  await sql(`update wb.towers set tea = 0.6, settled_at = now() - interval '5 hours' where wizard_id = $1`, [w.id]);
  const other = await towerAt(request, 1240, 590);
  t = await tower(request, other, w.id);   // someone else looks in
  expect(t.tea).toBeCloseTo(0.4, 3);
  expect(t.teacup.target).toBe(0.4);
  await sql(`update wb.towers set tea = 0.1, settled_at = now() - interval '2 hours' where wizard_id = $1`, [w.id]);
  t = await tower(request, other, w.id);
  expect(t.tea).toBeCloseTo(0.3, 2);
});

// a band at the door (any later and the tower would fight it off): all but a sliver of the Dread
const band = id => sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '119 minutes', now() + interval '1 minute', array[$1::uuid], 0, 0)`, [id]);
const mess = id => sql(`update wb.floors set mess = 'puddle', mess_until = now() + interval '1 day' where wizard_id = $1 and idx = 0`, [id]);

test('four moods, and visitors can see them', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  const v = await towerAt(request, 460, 330);
  // Mood is 60% Tea; a tidy tower with no trouble coming gives the other 40%
  for (const [x, mood] of [[0.8, 'calm'], [0.5, 'fine'], [0.05, 'jittery']]){
    await sql(`update wb.towers set tea = $2, settled_at = now() where wizard_id = $1`, [w.id, x]);
    expect((await tower(request, v, w.id)).teacup.mood).toBe(mood);
  }
  // no Tea, a messy Hearth and a band on the way: Frazzled
  await mess(w.id); await band(w.id);
  await sql(`update wb.towers set tea = 0.1, settled_at = now() where wizard_id = $1`, [w.id]);
  expect((await tower(request, v, w.id)).teacup.mood).toBe('frazzled');
  await sql('delete from wb.invasions');
});

test('the wizard puts the kettle on: a little Tea now, then a wait while it boils', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`update wb.towers set tea = 0.5, settled_at = now() where wizard_id = $1`, [w.id]);
  let r = await tea(request, w, {act: 'kettle'});
  expect(r.ok).toBe(true);
  expect(r.body.tea).toBeCloseTo(0.55, 2);
  r = await tea(request, w, {act: 'kettle'});
  expect(r.error).toContain('still boiling');
  await sql(`update wb.towers set kettle_at = now() - interval '1 minute', tea = 1 where wizard_id = $1`, [w.id]);
  r = await tea(request, w, {act: 'kettle'});
  expect(r.error).toContain('full cup');
  expect((await tea(request, w, {act: 'dance'})).error).toContain('do not understand');
});

// diary pages cover finished days, so a note from today is read on tomorrow's page: move it to yesterday
const yesterday = async (aid) => {
  await sql(`update wb.apprentices set joined_at = now() - interval '2 days' where id = $1`, [aid]);
  await sql(`update wb.tea_notes set day = day - 1 where apprentice_id = $1`, [aid]);
};

test('kettle duty: whoever makes excellent tea brews more, and writes about it', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`update wb.apprentices set strength = 'makes excellent tea' where wizard_id = $1`, [w.id]);
  await sql(`update wb.towers set minions = 10, duty_day = null where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  expect((await sql(`select duty_mult from wb.towers where wizard_id = $1`, [w.id]))[0].duty_mult).toBeCloseTo(1.2, 5);
  expect(t.teacup.duty).toBe(t.apprentices[0].name);
  await yesterday(t.apprentices[0].id);
  const page = await call(request, 'wb_apprentice', {spell: w.spell, id: t.apprentices[0].id});
  expect(page.diary[0].text).toContain('My turn on the kettle');
  // and the clumsy break a cup or two
  await sql(`update wb.apprentices set strength = 'brave in small ways', weakness = 'clumsy with teacups' where wizard_id = $1`, [w.id]);
  await sql(`update wb.towers set duty_day = null where wizard_id = $1`, [w.id]);
  await tower(request, w);
  expect((await sql(`select duty_mult from wb.towers where wizard_id = $1`, [w.id]))[0].duty_mult).toBeCloseTo(0.9, 5);
});

test('a tower out of Tea has small accidents: a mess, a line in the log and in a diary', async ({request}) => {
  await setTea({chaos: 1});   // every hour, for the test
  const w = await towerAt(request, 330, 330);
  await addFloors(w.id, ['library', 'kitchen']);
  // Tea under 20% causes the accidents; a messy Hearth and a band at the door make the Mood Frazzled too
  await mess(w.id); await band(w.id);
  // the last clock hour counts as done, so a run in the first minute of an hour (the minute of
  // settling then spans two hours) still finds one accident, not two
  await sql(`update wb.towers set minions = 300, tea = 0.1, settled_at = now() - interval '1 minute', chaos_hour = floor(extract(epoch from now()) / 3600) - 1 where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  await sql('delete from wb.invasions');
  expect(t.teacup.mood).toBe('frazzled');
  expect((await log(w.id)).some(x => x.startsWith('In this year the Tea ran low in the tower of'))).toBe(true);
  expect(t.floors.filter(f => f.mess && f.idx > 0).length).toBe(1);
  const notes = await sql(`select n.text from wb.tea_notes n join wb.apprentices a on a.id = n.apprentice_id where a.wizard_id = $1`, [w.id]);
  expect(notes.some(n => n.text.startsWith('No Tea again.'))).toBe(true);
  // once an hour at most: rewind within this clock hour only, or a run at the top of the
  // hour settles through the last one too and rightly finds a second accident there
  await sql(`update wb.towers set settled_at = greatest(now() - interval '1 minute', date_trunc('hour', now())) where wizard_id = $1`, [w.id]);
  await tower(request, w);
  expect((await log(w.id)).filter(x => x.includes('Tea ran low')).length).toBe(1);
});

test('gone for tea: Frazzled for 12 hours, one apprentice stays with a neighbour, then comes home', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  const host = await towerAt(request, 460, 330);
  await addApprentices(w.id, 3);   // four in all, so one may go
  await addFloors(w.id, ['library']);
  await sql(`update wb.towers set tea = 0.9 where wizard_id = $1`, [host.id]);
  await sql(`update wb.towers set minions = 200, tea = 0.1, tea_low_since = now() - interval '13 hours', settled_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  let t = await tower(request, w);
  expect(t.teacup.away).toHaveLength(1);
  expect(t.teacup.away[0].at).toBe(`${host.name}'s tower`);
  expect(t.apprentices.filter(a => a.away)).toHaveLength(1);
  const gone = t.teacup.away[0];
  expect((await log(w.id)).some(x => x.includes('packed a small bag'))).toBe(true);
  expect((await log(host.id)).some(x => x.includes('came from the tower of'))).toBe(true);
  // they work at the host's tower meanwhile
  const h = await tower(request, host);
  expect(h.teacup.guests).toEqual([{name: gone.name, from: w.name}]);
  await yesterday(gone.id);
  const page = await call(request, 'wb_apprentice', {spell: w.spell, id: gone.id});
  expect(page.away.at).toBe(`${host.name}'s tower`);
  expect(page.diary[0].text).toContain('Packed a small bag');
  // never more than a quarter away at once
  await sql(`update wb.towers set tea_low_since = now() - interval '13 hours', settled_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.teacup.away).toHaveLength(1);
  // they are not at work at home
  expect((await sql(`select count(*)::int as n from wb.crew($1, wb.pacific_day(now())) where aid = $2`, [w.id, gone.id]))[0].n).toBe(0);
  // the kettle is on again for six hours: home with a souvenir
  await sql(`update wb.towers set tea = 0.9, tea_ok_since = now() - interval '7 hours', settled_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  const before = (await sql(`select odd, lore from wb.towers where wizard_id = $1`, [w.id]))[0];
  t = await tower(request, w);
  expect(t.teacup.away).toHaveLength(0);
  expect(t.odd > before.odd + 1 || t.lore > before.lore + 20).toBe(true);
  expect((await log(w.id)).some(x => x.includes('came home to the tower of'))).toBe(true);
});

test('with no good Tea nearby they go to the Crossroads Teahouse, and nobody leaves while the wizard is away', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await addApprentices(w.id, 3);
  await sql(`update wb.towers set minions = 200, tea = 0.1, tea_low_since = now() - interval '13 hours', settled_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  // away for days: the bar heads for 40% and nobody packs
  await sql(`delete from wb.visits where wizard_id = $1`, [w.id]);
  const other = await towerAt(request, 1240, 590);
  await sql(`update wb.towers set tea = 0.3 where wizard_id = $1`, [other.id]);
  let t = await tower(request, other, w.id);
  expect(t.teacup.away).toHaveLength(0);
  // back again (looking at your own tower counts as a visit)
  await sql(`update wb.towers set tea = 0.1, tea_low_since = now() - interval '13 hours', settled_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.teacup.away).toHaveLength(1);
  expect(t.teacup.away[0].at).toBe('the Crossroads Teahouse');
});

test('send a neighbour a pot of Tea: in reach, for a little Mana, once an hour', async ({request}) => {
  const a = await towerAt(request, 330, 330);
  const b = await towerAt(request, 460, 330);
  const far = await towerAt(request, 1240, 590);
  await sql(`update wb.towers set tea = 0.3, settled_at = now() where wizard_id in ($1, $2)`, [b.id, far.id]);
  await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [a.id]);
  const r = await tea(request, a, {act: 'pot', tower: b.id});
  expect(r.ok).toBe(true);
  expect(r.body.id).toBe(b.id);
  expect(r.body.tea).toBeCloseTo(0.45, 2);
  expect((await sql(`select mana from wb.towers where wizard_id = $1`, [a.id]))[0].mana).toBeLessThan(91);
  expect((await log(b.id)).some(x => x.includes('sent a pot of Tea over'))).toBe(true);
  expect((await tea(request, a, {act: 'pot', tower: b.id})).error).toContain('within the hour');
  expect((await tea(request, a, {act: 'pot', tower: far.id})).error).toContain('out of your reach');
  expect((await tea(request, a, {act: 'pot', tower: a.id})).error).toContain('neighbour');
  await sql(`update wb.towers set mana = 2 where wizard_id = $1`, [a.id]);
  await sql(`delete from wb.tea_pots`);
  expect((await tea(request, a, {act: 'pot', tower: b.id})).error).toContain('takes 10 Mana');
});

test('a Tea Room throws a party once a day for every tower in reach', async ({request}) => {
  const a = await towerAt(request, 330, 330);
  const b = await towerAt(request, 460, 330);
  const far = await towerAt(request, 1240, 590);
  expect((await tea(request, a, {act: 'party'})).error).toContain('needs a Tea Room');
  await addFloors(a.id, ['tearoom']);
  await sql(`update wb.towers set tea = 0.3, settled_at = now() where wizard_id in ($1, $2, $3)`, [a.id, b.id, far.id]);
  const r = await tea(request, a, {act: 'party'});
  expect(r.ok).toBe(true);
  expect(r.body.teacup.tearoom).toBe(true);
  expect(r.body.teacup.party_ready).toBe(false);
  const lvl = async id => (await sql(`select tea from wb.towers where wizard_id = $1`, [id]))[0].tea;
  expect(await lvl(b.id)).toBeCloseTo(0.4, 3);
  expect(await lvl(far.id)).toBeCloseTo(0.3, 3);
  expect((await log(b.id)).some(x => x.includes('threw a tea party'))).toBe(true);
  expect((await log(a.id)).some(x => x.includes('a neighbouring tower came along'))).toBe(true);
  expect((await tea(request, a, {act: 'party'})).error).toContain('One tea party a day');
});

test('the Tea Room unlocks at six floors and brews the most', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`update wb.towers set mana = 100000 where wizard_id = $1`, [w.id]);
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'build', kind: 'tearoom'})).error).toContain('need 6 floors');
  await addFloors(w.id, ['tearoom']);
  await sql(`update wb.towers set minions = 40 where wizard_id = $1`, [w.id]);
  const t = await tower(request, w);
  const staff = t.floors[1].staff;
  expect(t.rates.brew).toBeCloseTo((20 * 0.5 + staff * 8) * (1 + 0.08 * t.stats.mending), 2);
});

test('moods change apprentice lives: Jittery towers squabble more, Calm ones make friends', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  const life = (await sql(`select value from wb.config where key = 'life'`))[0].value;
  const odds = async x => { await sql(`update wb.towers set tea = $2 where wizard_id = $1`, [w.id, x]); return (await sql(`select wb.life_odds($1) as o`, [w.id]))[0].o; };
  // the Mood decides: 60% Tea, plus 40% for a tidy, untroubled tower
  expect((await odds(0.05)).feud).toBe(life.feud * 2);
  expect((await odds(0.9)).friend).toBe(Math.floor(life.friend * 3 / 2));
  expect((await odds(0.5)).feud).toBe(life.feud);
  await mess(w.id); await band(w.id);
  expect((await odds(0.05)).friend).toBe(Math.floor(life.friend / 2));
  await sql('delete from wb.invasions');
});

test('a taller tower is a thirstier one: 4% more Tea drunk per floor, calm floors no longer cut it', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await sql(`update wb.towers set minions = 100 where wizard_id = $1`, [w.id]);
  const one = (await tower(request, w)).rates.drink;
  await addFloors(w.id, ['library', 'library', 'library', 'library']);
  const five = (await tower(request, w)).rates.drink;
  expect(five / one).toBeCloseTo(1.2 / 1.04, 3);
  await sql(`update wb.floors set kind = 'bathhouse' where wizard_id = $1 and idx = 4`, [w.id]);
  expect((await tower(request, w)).rates.drink).toBeCloseTo(five, 0);
  expect(econ.teacups.thirst_per_floor).toBe(0.04);
  expect(econ.teacups.calm_floors).toBeUndefined();
});

test('towers from before get two days of grace: their Tea heads for 60% at least', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await addFloors(w.id, ['library', 'forge', 'mirrors', 'observatory']);
  await sql(`update wb.towers set minions = 100 where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).teacup.target).toBeLessThan(0.15);
  await sql(`update wb.towers set tea_grace_until = now() + interval '1 day' where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).teacup.target).toBe(0.6);
  await sql(`update wb.towers set tea_grace_until = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).teacup.target).toBeLessThan(0.15);
});

test('a cup before the storm: the kettle and a tea party do more while a band is coming', async ({request}) => {
  const w = await towerAt(request, 330, 330);
  await addFloors(w.id, ['tearoom']);
  await sql(`update wb.towers set tea = 0.5, settled_at = now() where wizard_id = $1`, [w.id]);
  await band(w.id);
  expect((await tower(request, w)).teacup.kettle).toBe(0.1);
  let r = await tea(request, w, {act: 'kettle'});
  expect(r.body.tea).toBeCloseTo(0.6, 2);
  await sql(`update wb.towers set tea = 0.5, settled_at = now() where wizard_id = $1`, [w.id]);
  r = await tea(request, w, {act: 'party'});
  expect(r.body.tea).toBeCloseTo(0.7, 2);   // twice the party's 10% for the host
  await sql('delete from wb.invasions');
  await sql(`update wb.towers set tea = 0.5, settled_at = now(), kettle_at = null where wizard_id = $1`, [w.id]);
  expect((await tower(request, w)).teacup.kettle).toBe(0.05);
});
