// The Big Bad in stages: two waves of heralds, then it lands at 5:00 with three bars of its own.
// Each wave has its own bar and its own time, so strong wizards can't end it before others arrive.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
const clean = async () => { await sql('delete from wb.bigbads'); await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1' where key in ('bb_threat', 'threat')`); };
test.afterAll(clean);
test.beforeEach(async () => { await resetLimits(); await clearTowers(); await clean(); });

const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const cast = (request, w, key) => call(request, 'wb_cast', {spell: w.spell, key});
async function towerFor(request, floors = []){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of floors.entries()) await sql('insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)', [w.id, i + 1, k]);
  await tower(request, w);
  return w;
}
const FLAT = `luck = 1, moods = '{muddle,muddle,muddle,muddle,muddle}'`;
const at = (secs, more = FLAT) => sql(`update wb.bigbads set arrives_at = now() - make_interval(secs => $1), ${more} where outcome is null`, [secs]);
const now = async () => (await sql('select * from wb.bigbads order by outcome nulls first, arrives_at limit 1'))[0];
const econ = async () => (await sql(`select value from wb.config where key = 'econ'`))[0].value;

test('the timetable: heralds at 0:00 and 2:30, the Big Bad at 5:00, its bars at 8:20 and 11:40, over at 15:00', async ({request}) => {
  const w = await towerFor(request);
  for (const [secs, wave] of [[-5, 0], [0, 1], [149, 1], [150, 2], [299, 2], [300, 3], [499, 3], [500, 4], [699, 4], [700, 5], [899, 5], [900, 6], [5000, 6]])
    expect((await sql(`select wb.siege_wave(b, b.arrives_at + make_interval(secs => $1)) as n from wb.bigbads b`, [secs]))[0].n, `${secs} s in`).toBe(wave);
  await at(60);
  const bb = (await tower(request, w)).bigbad, t0 = new Date(bb.arrives_at).getTime(), secs = iso => Math.round((new Date(iso) - t0)/1000);
  expect([bb.wave, bb.waves_total, bb.herald_waves]).toEqual([1, 5, 2]);
  expect([secs(bb.wave_ends), secs(bb.boss_at), secs(bb.ends_at)]).toEqual([150, 300, 900]);
  // who comes first, and the words for when it lands
  const [k] = await sql('select heralds, herald_says from wb.bigbad_kinds where key = $1', [bb.kind]);
  expect(bb.heralds.map(h => h.key)).toEqual(k.heralds);
  expect(bb.heralds.map(h => h.says)).toEqual(k.herald_says);
  expect(bb.heralds.every(h => h.name)).toBe(true);
  expect(bb.arrival).toContain(bb.name);
});

test('every kind has two crowds of heralds, a line for each, and an entrance', async () => {
  const kinds = await sql('select * from wb.bigbad_kinds');
  expect(kinds.length).toBe(19);
  const crowds = new Set((await sql('select key from wb.foes where not solo')).map(f => f.key));
  for (const k of kinds){
    expect(k.heralds, k.key).toHaveLength(2);
    expect(new Set(k.heralds).size, k.key).toBe(2);
    for (const h of k.heralds) expect(crowds.has(h), `${k.key}: ${h}`).toBe(true);
    expect(k.herald_says, k.key).toHaveLength(2);
    for (const s of k.herald_says) expect(s.length, `${k.key}: ${s}`).toBeGreaterThan(20);
    expect(k.arrival.match(/%s/g), k.key).toHaveLength(1);
    expect([...k.herald_says, k.arrival].join(' ')).not.toMatch(/\bowls?\b|opinion|\bbaby\b|—/i);
  }
  expect(new Set(kinds.flatMap(k => [...k.herald_says, k.arrival])).size).toBe(19*3);
});

test('it picks its size when it lands: from the towers, and most of what live wizards did to its heralds', async ({request}) => {
  const a = await towerFor(request), late = await towerFor(request), e = await econ();
  await at(10);
  await tower(request, a);
  let b = await now();
  expect(b.bars).toHaveLength(1);   // the Big Bad hasn't decided yet
  await cast(request, a, 'spark');
  await at(160); await tower(request, a);
  await cast(request, a, 'shimmer');
  expect((await now()).bars).toHaveLength(2);
  const quiet = (await sql(`select wb.bigbad_odds(b, now()) o, (select array_agg(wb.plan_worth(b, n) order by n) from generate_series(1, 5) n) p from wb.bigbads b`))[0];
  await at(301); await tower(request, a);
  b = await now();
  expect(b.bars).toHaveLength(5);
  // the taps, as if no mood had suited them
  const [{live}] = await sql('select sum(power) as live from wb.siege_casts where bigbad_id = $1 and slot >= 2', [b.id]);
  expect(live).toBeGreaterThan(0);
  const short = b.waves.reduce((s, x) => s + Math.max(0, x.size - x.power), 0);
  for (const n of [2, 3, 4]){
    const len = e.wave_secs[n], want = e.bar_k[n]*(b.base_size*len/900 + quiet.p[n]) + e.live_share*live*len/300 + (n === 2 ? short : 0);
    expect(b.bars[n], `bar ${n - 1}`).toBeCloseTo(want, 0);
  }
  // whoever turns up after that is pure help
  await tower(request, late); await cast(request, late, 'spark');
  await at(510); await tower(request, late); await cast(request, late, 'shimmer');
  expect((await now()).bars).toEqual(b.bars);
});

test('building for the forecast and pledging to the Ward never make it bigger', async ({request}) => {
  const w = await towerFor(request);
  const [k] = await sql('select k.floors from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant join wb.bigbad_kinds k on k.key = v.kind');
  const other = (await sql(`select distinct kind from wb.floor_stats where kind <> all($1) and kind <> 'hearth' order by 1`, [k.floors]))[0].kind;
  await sql('update wb.towers set minions = 60 where wizard_id = $1', [w.id]);   // enough to staff the Hearth and the floor above it
  const odds = async kind => { await sql('delete from wb.floors where wizard_id = $1 and idx = 1', [w.id]); await sql('insert into wb.floors (wizard_id, idx, kind) values ($1, 1, $2)', [w.id, kind]);
    return (await sql(`select wb.bigbad_powers($1, v.kind) p from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant`, [w.id]))[0].p; };
  const fits = await odds(k.floors[0]), plain = await odds(other);
  expect(fits[0]/fits[1]).toBeGreaterThan(plain[0]/plain[1]);   // the right floor is an advantage over its size
  const size = async () => (await sql('select wb.bigbad_odds(b, now()) o from wb.bigbads b'))[0].o;
  const before = await size();
  await sql('update wb.bigbads set ward = ward + 50');
  const after = await size();
  expect(after.size).toBeCloseTo(before.size, 6);
  expect(after.power).toBeCloseTo(before.power + 50, 6);
});

test('heralds left standing join its first bar, and nothing beaten early carries over', async ({request}) => {
  const w = await towerFor(request);
  // too weak for the heralds: what is left of them comes along
  await at(1); await tower(request, w);
  await sql('update wb.bigbads set base_power = 0');
  await at(301); await tower(request, w);
  let b = await now();
  expect(b.waves.map(x => x.held)).toEqual([false, false]);
  const left = b.waves.reduce((s, x) => s + x.size - x.power, 0), e = await econ();
  expect(b.bars[2] - left).toBeCloseTo(b.bars[3]*e.bar_k[2]/e.bar_k[3], 0);
  // far too strong for it: three bonus crowds a wave at most, and the next bar is untouched
  await clean(); await tower(request, w);
  await at(1); await tower(request, w);
  await sql('update wb.bigbads set base_power = 1000000');
  await at(301); const t = await tower(request, w);
  b = await now();
  expect(b.waves.map(x => [x.held, x.bonus])).toEqual([[true, 3], [true, 3]]);
  expect(t.bigbad.wave).toBe(3);
  await sql('update wb.bigbads set base_power = 0');
  const {health} = (await tower(request, w)).bigbad;
  expect(health.foe).toBeGreaterThan(.9);
  expect(health.bonus).toBe(0);
});

test('bonus crowds: each a third bigger, shown on the bar, and a little loot for the wizards who were there', async ({request}) => {
  const here = await towerFor(request), away = await towerFor(request), e = await econ();
  const rounds = async x => (await sql('select wb.bonus_rounds($1, 100) r', [x]))[0].r;
  expect(await rounds(0)).toBe(0);
  expect(await rounds(67.5)).toBeCloseTo(.5, 6);
  expect(await rounds(135)).toBeCloseTo(1, 6);
  expect(await rounds(1e9)).toBe(e.bonus.max);
  await at(1); await tower(request, here);
  const b = await now();
  // halfway through the second bonus crowd a minute from the end of the first wave
  await at(75);
  await sql('update wb.bigbads set base_power = $1::float/75*900', [b.bars[0]*(1 + 1.35 + 1.35**2/2)]);
  const {health} = (await tower(request, here)).bigbad;
  expect(health.bonus).toBe(2);
  expect(health.foe).toBeGreaterThan(.1); expect(health.foe).toBeLessThan(.6);
  // the wizard is there for both herald waves: six crowds; the other tower never looked in
  await sql('update wb.bigbads set base_power = 1000000');
  await at(200); await tower(request, here);
  await at(901, 'luck = 1'); await sql('select wb.invasion_tick(true)');
  const raids = Object.fromEntries((await sql('select * from wb.bigbad_raids')).map(r => [r.wizard_id, r]));
  expect(raids[here.id].bonus).toBe(2*e.bonus.max); expect(raids[away.id].bonus).toBe(0);
  expect(raids[here.id].mana - raids[away.id].mana).toBeCloseTo(6*(e.bonus.mana + e.bonus.mana_per_floor), 3);
  expect(raids[here.id].odd - raids[away.id].odd).toBe(Math.floor(6/e.bonus.odd_every));
  expect((await tower(request, here)).last_bigbad.bonus).toBe(6);
});

test('three bars down is a Rout, two a Standoff, one or none Shenanigans; the heralds alone decide nothing', async ({request}) => {
  const w = await towerFor(request), e = await econ();
  await call(request, 'wb_plan', {spell: w.spell, spells: ['spark']});   // one wizard with a hand in it is enough here
  const go = async k => {
    await clean(); await tower(request, w);
    await sql(`update wb.config set value = value || jsonb_build_object('bar_k', $1::jsonb) where key = 'econ'`, [JSON.stringify(k)]);
    await at(901); await tower(request, w);
    return (await tower(request, w)).last_bigbad;
  };
  try {
    let r = await go([.01, .01, .01, .01, .01]);
    expect([r.outcome, r.rounds.lost, r.health.foe]).toEqual(['rout', 0, 0]);
    r = await go([.01, .01, .01, 100, .01]);
    expect([r.outcome, r.rounds.lost, r.health.tower]).toEqual(['standoff', 1, .5]);
    r = await go([.01, .01, 100, 100, .01]);
    expect([r.outcome, r.rounds.lost, r.health.tower]).toEqual(['shenanigans', 2, 0]);
    expect((await go([.01, .01, 100, 100, 100])).outcome).toBe('shenanigans');
    r = await go([1.35, 1.35, .01, .01, .01]);   // neither herald crowd seen off, and still a Rout
    expect(r.rounds.waves.slice(0, 2).map(x => x.held)).toEqual([false, false]);
    expect(r.outcome).toBe('rout');
    expect(r.heralds).toHaveLength(2);
  } finally { await sql(`update wb.config set value = value || jsonb_build_object('bar_k', $1::jsonb) where key = 'econ'`, [JSON.stringify(e.bar_k)]); }
});

test('left to themselves the towers manage a Standoff', async ({request}) => {
  const w = await towerFor(request, ['kitchen', 'library', 'forge']);
  await call(request, 'wb_plan', {spell: w.spell, spells: ['spark']});   // somebody lined up a plan, and nobody is there
  await towerFor(request, ['garden', 'library']);
  await at(901); await tower(request, w);
  const {last_bigbad: r} = await tower(request, w);
  expect(r.rounds.waves.map(x => x.held)).toEqual([true, true, true, true, false]);
  expect(r.outcome).toBe('standoff');
});

test('when the last bar is empty it goes down on the spot: at the next look, never in the middle of a cast', async ({request}) => {
  const w = await towerFor(request);
  await at(1); await tower(request, w);
  await sql('update wb.bigbads set base_power = 1000000 where outcome is null');
  await at(720); await sql('select wb.invasion_tick(true)');   // the clock turns the waves over, and ends nothing early
  expect((await now()).outcome).toBeNull();
  const t = await cast(request, w, 'spark');
  expect(t.bigbad.health.foe).toBe(0);
  const id = t.bigbad.id;
  const after = await tower(request, w);
  expect(after.last_bigbad.id).toBe(id);
  expect(after.last_bigbad.outcome).toBe('rout');
  expect(after.bigbad && after.bigbad.id).not.toBe(id);   // the clock puts the next one on the calendar
});

test('with the clock running, whoever looks in still turns the waves on the second', async ({request}) => {
  const w = await towerFor(request);
  const beat = v => sql(`insert into wb.config (key, value) values ('clock_at', to_jsonb($1::text)) on conflict (key) do update set value = excluded.value`, [v]);
  await beat(new Date().toISOString());
  try {
    expect((await sql('select wb.clock_alive() as alive'))[0].alive).toBe(true);
    await at(5); await tower(request, w);
    expect((await now()).opened).toBe(1);
    await at(301); await tower(request, w);
    let b = await now();
    expect([b.opened, b.done, b.bars.length]).toEqual([3, 2, 5]);
    await at(901); await tower(request, w);
    [b] = await sql('select * from wb.bigbads where id = $1', [b.id]);
    expect(b.outcome).toBeTruthy();
  } finally { await sql(`update wb.config set value = 'null' where key = 'clock_at'`); }
});

test('the lookouts announce it in the siege chat, once, and stay quiet for a drill', async ({request}) => {
  const w = await towerFor(request);
  await at(200); await tower(request, w);
  const chat = () => sql(`select name, text from wb.siege_chat where wizard_id is null`);
  expect(await chat()).toEqual([]);
  await at(301); const {bigbad} = await tower(request, w); await tower(request, w);
  expect(await chat()).toEqual([{name: 'The lookouts', text: bigbad.arrival}]);
  await sql('delete from wb.siege_chat');
  await clean();
  await sql(`insert into wb.bigbads (variant, arrives_at, drill, drill_by) values ('custard', now() - interval '301 seconds', true, $1)`, [w.id]);
  await tower(request, w);
  expect(await chat()).toEqual([]);
});

test('it comes back smaller after winning, and a drill teaches it nothing', async ({request}) => {
  const w = await towerFor(request), e = await econ();
  const threat = async () => Number((await sql(`select value #>> '{}' v from wb.config where key = 'bb_threat'`))[0].v);
  const lose = () => sql(`update wb.config set value = value || '{"bar_k": [1, 1, 100, 100, 100]}' where key = 'econ'`);
  try {
    await lose();
    await at(901); await tower(request, w);
    expect(await threat()).toBeCloseTo(e.threat_after.shenanigans, 5);
    await sql(`insert into wb.bigbads (variant, arrives_at, drill, drill_by) values ('custard', now() - interval '901 seconds', true, $1)`, [w.id]);
    await tower(request, w);
    expect((await sql('select outcome from wb.bigbads where drill'))[0].outcome).toBe('shenanigans');
    expect(await threat()).toBeCloseTo(e.threat_after.shenanigans, 5);
  } finally { await sql(`update wb.config set value = value || jsonb_build_object('bar_k', $1::jsonb) where key = 'econ'`, [JSON.stringify(e.bar_k)]); }
});

test('its bars count wizards: a pledge, a plan and turning up are each a hand in it', async ({request}) => {
  const crew = []; for (let i = 0; i < 5; i++) crew.push(await towerFor(request));
  const [a, b, c, d] = crew, hands = async (w = d) => (await tower(request, w)).bigbad.hands, e = await econ();
  await at(-7200);
  expect(await hands()).toMatchObject({in: [], you: false, need: [1, 2, 3]});
  await sql('update wb.towers set mana = 1000');
  await call(request, 'wb_act', {spell: a.spell, act: 'pledge', n: Math.ceil((await tower(request, a)).bigbad.share)});
  await call(request, 'wb_plan', {spell: b.spell, spells: ['spark']});
  expect(await hands()).toMatchObject({in: [a.name, b.name].sort(), you: false});
  expect((await hands(b)).you).toBe(true);
  // an empty plan is no plan, and one from somebody who has gone away doesn't fire, so it doesn't count
  await call(request, 'wb_plan', {spell: c.spell, spells: []});
  await sql(`update wb.wizards set last_seen = now() - interval '9 days' where id = $1`, [b.id]);
  expect((await hands()).in).toEqual([a.name]);
  await sql(`update wb.wizards set last_seen = now() where id = $1`, [b.id]);
  // looking in on the fight counts from then on, and the number needed is settled when it lands
  await at(1); await tower(request, c);
  await at(301); await tower(request, a);
  expect((await now()).hands).toEqual([1, 2, 3]);
  expect((await hands(a)).in).toEqual([a.name, b.name, c.name].sort());
});

test('a bar beaten by too few hangs on at a sliver, until somebody else turns up', async ({request}) => {
  const crew = []; for (let i = 0; i < 5; i++) crew.push(await towerFor(request));
  const [a, b, c] = crew;
  await at(1); await tower(request, a);
  await sql('update wb.bigbads set base_power = 1000000');   // one tower strong enough for everything
  await at(301); await tower(request, a);
  await at(501); let t = await tower(request, a);
  expect(t.bigbad.waves[2]).toMatchObject({held: true, short: 0});   // the first bar needs one wizard
  await at(690); t = await tower(request, a);
  expect(t.bigbad.health.foe).toBeCloseTo(.1, 2); expect(t.bigbad.health.bonus).toBe(0);
  await at(701); t = await tower(request, a);
  expect(t.bigbad.waves[3]).toMatchObject({held: false, short: 1, bonus: 0});
  expect(t.bigbad.waves[3].power/t.bigbad.waves[3].size).toBeCloseTo(.9, 2);
  // the last bar needs three: two more look in, and it goes at once
  await at(890); await tower(request, a); expect((await now()).outcome).toBe(null);
  await tower(request, b); expect((await now()).outcome).toBe(null);
  await tower(request, c); await tower(request, a);
  const r = (await sql('select outcome, rounds from wb.bigbads where outcome is not null'))[0];
  expect([r.outcome, r.rounds.lost]).toEqual(['standoff', 1]);
});

test('a big crowd never needs everyone, and a tower on its own needs only itself', async ({request}) => {
  await towerFor(request);
  const need = async () => (await sql('select wb.hands_need(b) h from wb.bigbads b'))[0].h, e = await econ();
  await at(-60); expect(await need()).toEqual([0, 0, 1]);
  for (const n of [10, 40]){
    const have = Number((await sql('select count(*) n from wb.towers'))[0].n);
    for (let i = have; i < n; i++) await sql(`with w as (insert into wb.wizards (name, title, look, spell_hash) select 'Crowd ' || $1::int, title, look, 'crowd' || $1::int from wb.wizards limit 1 returning id), v as (insert into wb.visits (wizard_id, day) select id, wb.pacific_day(now()) from w) insert into wb.towers (wizard_id, x, y) select id, $1::int * 60, 40 from w`, [i]);
    expect(await need()).toEqual(n === 10 ? [2, 3, 5] : e.hands.max);
  }
  await sql(`delete from wb.wizards where name like 'Crowd %'`);
});

test('it is sized for a middling plan, so a careful one is all to the good, and enough careful ones win with nobody there', async ({request}) => {
  const mix = ['kitchen', 'library', 'forge', 'garden', 'observatory', 'workshop', 'armory', 'bathhouse', 'tearoom', 'belfry'], crew = [];
  for (let i = 0; i < 3; i++) crew.push(await towerFor(request, mix));
  // one that none of these towers was built for
  const [{variant}] = await sql(`select v.key as variant from wb.bigbad_variants v join wb.bigbad_kinds k on k.key = v.kind order by (select count(*) from unnest(k.floors) f where f = any($1)), v.key limit 1`, [mix]);
  await sql('update wb.towers set minions = 200, blades = 80');
  // ten days of visits, so a few spells are known
  await sql(`insert into wb.visits (wizard_id, day) select w.id, wb.pacific_day(now()) - g from wb.wizards w join wb.towers t on t.wizard_id = w.id, generate_series(1, 20) g on conflict do nothing`);
  const moods = `luck = 1, moods = '{charge,charge,charge,charge,charge}', variant = '${variant}'`;
  const go = async careful => {
    await sql('delete from wb.plans'); await clean(); await tower(request, crew[0]);
    await at(-60, moods);
    for (const w of crew){
      const [{key}] = await sql(`select k.key from wb.spell_kinds k, wb.moods m, wb.bigbads b where k.gear is null and wb.spell_level($1, k) > 0 and m.key = 'charge'
        order by (wb.cast_worth(row(b.id, 1, $1, 1, k.key, null, false, 0, 0, now())::wb.siege_casts, k, k, m, 0, false)->>'power')::float desc limit 1`, [w.id]);
      await sql('insert into wb.plans (wizard_id, spells) values ($1, $2)', [w.id, careful ? Array(5).fill(key) : ['spark']]);
    }
    await at(301, moods); await sql(`select wb.siege_turn(b) from wb.bigbads b`);
    const {bars} = await now();
    await at(901, moods); await sql(`select wb.siege_turn(b) from wb.bigbads b`);
    return {bars, outcome: (await now()).outcome};
  };
  const plain = await go(false), careful = await go(true);
  // the bars don't care who planned what (but for the leftovers of the heralds, which join the first)
  for (const i of [3, 4]) expect(careful.bars[i]/plain.bars[i], `bar ${i - 1}`).toBeCloseTo(1, 1);   // (the towers grew a little in between)
  expect([plain.outcome, careful.outcome]).toEqual(['standoff', 'rout']);
});

test('floors that suit it are a percentage on everything the tower brings, up to a limit', async ({request}) => {
  const w = await towerFor(request), e = await econ();
  const [{floors, kind}] = await sql('select k.floors, k.key as kind from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant join wb.bigbad_kinds k on k.key = v.kind');
  expect((await tower(request, w)).bigbad).toMatchObject({match_each: 100*e.bb_match.per});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, $2), ($1, 2, $2)`, [w.id, floors[0]]);
  await sql('update wb.towers set minions = 60 where wizard_id = $1', [w.id]);
  const base = floors.includes('hearth') ? 3 : 2;
  expect((await tower(request, w)).bigbad.match).toBe(Math.round(base*100*e.bb_match.per));
  for (const [staff, want] of [[0, 0], [10, e.bb_match.per/2], [1e6, e.bb_match.max]]) expect((await sql('select wb.match_bonus($1) m', [staff]))[0].m).toBeCloseTo(want, 6);
  expect(kind).toBeTruthy();
});
