// The Big Bad: once a week, forecast ahead, against every tower. Certain floors and
// one stat hold off each kind. Everyone who was around gets Mana and Odd Things.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.bigbads'); await sql('delete from wb.invasions'); await sql(`update wb.config set value = '1.0' where key = 'bb_threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');

  await sql(`update wb.config set value = '1.0' where key = 'bb_threat'`);
});

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const act = (request, w, args) => call(request, 'wb_act', {spell: w.spell, ...args});
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
const coming = async () => (await sql('select * from wb.bigbads where outcome is null'))[0];
const setVariant = (key) => sql('update wb.bigbads set variant = $1 where outcome is null', [key]);
const arrive = () => sql(`update wb.bigbads set arrives_at = now() - interval '16 minutes' where outcome is null`);   // the whole 15-minute siege is over
const bbThreat = async () => Number((await sql(`select value #>> '{}' as v from wb.config where key = 'bb_threat'`))[0].v);

test('the Big Bad is put on the calendar, between 5 AM and midnight Pacific, and forecast in the chronicle', async ({request}) => {
  const w = await towerFor(request);
  const t = await tower(request, w);
  const b = await coming();
  expect(b).toBeTruthy();
  const hours = (new Date(b.arrives_at) - Date.now()) / 36e5;
  expect(hours).toBeGreaterThan(12); expect(hours).toBeLessThan(24 * 14);
  const [{h}] = await sql(`select extract(hour from $1::timestamptz at time zone 'America/Los_Angeles')::int as h`, [b.arrives_at]);
  expect(h).toBeGreaterThanOrEqual(5); expect(h).toBeLessThanOrEqual(23);
  // everybody can see it coming, with a hint about which floors help
  expect(t.bigbad.name).toBeTruthy();
  expect(t.bigbad.hint).toBeTruthy();
  expect(t.bigbad.yours).toBeGreaterThan(0);
  const [ch] = await sql(`select text from wb.chronicle where kind = 'bigbad' order by id desc limit 1`);
  expect(ch.text).toContain('Be it known that');
  expect(ch.text).toContain(t.bigbad.name);
  expect(ch.text).toContain('Pacific');
  expect(ch.text).toMatch(/ the \d+(st|nd|rd|th) of (January|February|March|April|May|June|July|August|September|October|November|December) at /);
  // and the game date it lands on, on the wizards' calendar
  const [{words}] = await sql(`select wb.game_date_words($1::timestamptz) words`, [b.arrives_at]);
  expect(words).toMatch(/^\d+(st|nd|rd|th) of [A-Z][a-z]+, Year \d+$/);
  expect(ch.text).toContain(`(${words} by the wizards' calendar)`);
  // the map shows it too
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.bigbad.id).toBe(t.bigbad.id);
  // and the announcement carries the real moment, so the page can say it in each reader's own time
  const said = world.chronicle.find(c => c.text === ch.text);
  expect(Date.parse(said.when_at)).toBe(Date.parse(b.arrives_at));
  expect(world.chronicle.filter(c => !c.text.startsWith('Be it known')).every(c => c.when_at === null)).toBe(true);
  // only one at a time
  await tower(request, w);
  expect((await sql('select count(*)::int as n from wb.bigbads where outcome is null'))[0].n).toBe(1);
});

test('nineteen kinds, three or more variants each (one for the tea blight), and every story names a hero', async () => {
  const kinds = await sql('select key, floors, stat, hint from wb.bigbad_kinds order by key');
  expect(kinds.map(k => k.key)).toEqual(['blight', 'carnival', 'colossus', 'curse', 'deluge', 'developers', 'dragon', 'feast', 'horde', 'plainfolk',
    'recruiters', 'rift', 'rustlers', 'season', 'sky', 'slumber', 'tempest', 'visitors', 'wild']);
  for (const k of kinds){
    for (const f of k.floors) expect((await sql('select wb.floor_kind_ok($1) as ok', [f]))[0].ok, `${k.key} ${f}`).toBe(true);
    expect(['might', 'wisdom', 'mending', 'mischief']).toContain(k.stat);
  }
  // no stat is left out: each is feared by four or five kinds
  for (const st of ['might', 'wisdom', 'mending', 'mischief']) expect(kinds.filter(k => k.stat === st).length, st).toBeGreaterThanOrEqual(4);
  const vs = await sql('select key, kind, name, rout, standoff, mess, mark, giant, band, traits from wb.bigbad_variants');
  expect(vs).toHaveLength(71);
  for (const k of kinds) expect(vs.filter(v => v.kind === k.key).length, k.key).toBeGreaterThanOrEqual(k.key === 'blight' ? 1 : 3);
  // every Big Bad has a picture of its own, in every look it can roll
  const atlas = JSON.parse(readFileSync(new URL('../../art/atlas.json', import.meta.url), 'utf8')).sprites;
  const slug = s => s.toLowerCase().replace(/\W+/g, '_');
  for (const v of vs){
    expect(v.giant, v.key).toBe(v.key);
    const looks = v.traits.colour || v.traits.pie || v.traits.crew;
    for (const name of looks ? looks.map(l => `giant_${v.key}_${slug(l)}`) : [`giant_${v.key}`])
      for (const f of [0, 1]) expect(atlas[`${name}_${f}`], `${name}_${f}`).toBeTruthy();
  }
  // a crowd is a foe the replay can draw
  const foes = (await sql('select key from wb.foes')).map(f => f.key);
  for (const v of vs.filter(v => v.band)){ expect(foes, v.key).toContain(v.band); }
  // Shawn, Dec 22: names with "opinion" in them were the weakest, so no name or story leans on the word
  expect((await sql(`select key from wb.bigbad_variants v where v::text ilike '%opinion%' and v::text not ilike '%opinion_mushrooms%'`)).map(x => x.key)).toEqual([]);
  for (const v of vs) expect([v.name, v.rout, v.standoff, v.mess].join(' '), v.key).not.toMatch(/opinion/i);
  expect(await sql(`select key from wb.foes f where f::text ilike '%opinion%'`)).toEqual([]);
  // every mess is one the floors know how to draw
  for (const v of vs) expect(['puddle', 'stamp', 'cones', 'scrolls', 'weeds', 'notes', 'graffiti', 'goose', 'teacups'], v.key).toContain(v.mark);
  // every word in every story is filled in, whatever the traits roll
  for (const v of vs){
    const pools = Object.entries(v.traits);
    const combos = pools.reduce((all, [k, vals]) => all.flatMap(c => vals.map(x => ({...c, [k]: x}))), [{}]);
    for (const t of combos.slice(0, 40)){
      const [w] = await sql(`select wb.bb_fill($1, $5) as name, wb.bb_fill($2, $5) as rout, wb.bb_fill($3, $5) as standoff, wb.bb_fill($4, $5) as mess`,
        [v.name, v.rout, v.standoff, v.mess, JSON.stringify(t)]);
      for (const [part, text] of Object.entries(w)) expect(text, `${v.key} ${part}`).not.toMatch(/[{}]/);
      expect(w.rout.split('%s'), v.key).toHaveLength(2);
      expect(w.standoff).not.toContain('%s'); expect(w.mess).not.toContain('%s');
      for (const x of Object.values(t)) expect(Object.values(w).join(' ').toLowerCase(), v.key).toContain(x.toLowerCase());
    }
  }
});

test('a Big Bad rolls its traits when forecast, and its name and stories use them', async ({request}) => {
  await sql(`insert into wb.bigbads (variant, arrives_at) values ('hoard_dragon', now() + interval '2 days')`);
  const b = await coming();
  expect(['Crimson', 'Azure', 'Golden', 'Emerald', 'Violet']).toContain(b.traits.colour);
  expect(['Fire', 'Frost', 'Bubbles', 'Glitter', 'Confetti']).toContain(b.traits.breath);
  const w = await towerFor(request);
  const t = await tower(request, w);
  expect(t.bigbad.name).toBe(`the ${b.traits.colour} Dragon of the Hoard`);
  expect(t.bigbad.giant).toBe('hoard_dragon');
  expect(t.bigbad.traits).toEqual(b.traits);
  // a new variant rolls new traits; one without pools has none
  await setVariant('cheese_wheel');
  expect((await coming()).traits).toEqual({});
  await setVariant('bottomless_pie');
  const pie = (await coming()).traits.pie;
  expect(['Gooseberry', 'Treacle', 'Cheese and Onion', 'Mushroom', 'Rhubarb']).toContain(pie);
  expect((await tower(request, w)).bigbad.name).toBe(`the Bottomless ${pie} Pie`);
  // the chronicle and the result tell it with the same traits, and the replay knows its crowd
  await setVariant('strip_mall');
  await arrive();
  await sql('select wb.resolve_bigbad(id) from wb.bigbads where outcome is null');
  const after = await tower(request, w);
  expect(after.last_bigbad.band).toBe('auditors');
  expect(after.last_bigbad.traits).toEqual({});
  await sql('delete from wb.bigbads where outcome is null');
  await sql(`insert into wb.bigbads (variant, arrives_at, traits) values ('star_saucer', now() - interval '16 minutes', '{"colour": "Copper", "home": "Planet Gloop"}')`);
  await sql('select wb.resolve_bigbad(id) from wb.bigbads where outcome is null');
  const [ch] = await sql(`select text from wb.chronicle where kind = 'bigbad' order by id desc limit 1`);
  expect(ch.text).toContain('A copper saucer from Planet Gloop');
  const last = (await tower(request, w)).last_bigbad;
  expect(last.name).toBe('the Saucer From Planet Gloop');
  expect(last.story).toContain('Planet Gloop');
  expect(last.traits.colour).toBe('Copper');
});

test('forecasts go round the kinds before repeating one', async () => {
  for (let i = 0; i < 6; i++) await sql(`select wb.schedule_bigbad()`);
  const kinds = (await sql('select v.kind from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant order by b.arrives_at')).map(k => k.kind);
  expect(kinds).toHaveLength(6);
  expect(new Set(kinds).size).toBe(6);
  // and an unfilled word is dropped, never shown
  expect((await sql(`select wb.bb_fill('the {colour} Thing', '{}') as s`))[0].s).toBe('the Thing');
});

test('the right floors and stat hold off the right kind', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  await sql(`update wb.towers set minions = 60 where wizard_id = $1`, [w.id]);
  const before = (await sql(`select wb.bigbad_power($1, 'deluge') as d, wb.bigbad_power($1, 'curse') as c`, [w.id]))[0];
  await addFloors(w.id, ['bathhouse', 'garden']);
  const after = (await sql(`select wb.bigbad_power($1, 'deluge') as d, wb.bigbad_power($1, 'curse') as c`, [w.id]))[0];
  // two floors help against anything a little, against a flood a lot
  expect(after.d - before.d).toBeGreaterThan(1.75 * (after.c - before.c));
});

test('pledging Mana strengthens the Ward, more so with Wisdom', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set mana = 100, blades = 400 where wizard_id = $1`, [w.id]);
  const t0 = await tower(request, w);
  const t = await act(request, w, {act: 'pledge', n: 20});
  expect(t.bigbad.pledged).toBe(20);
  expect(t.bigbad.ward).toBeCloseTo(20 * 0.1 * (1 + 0.08 * t0.stats.wisdom), 5);
  expect(t.bigbad.pledgers).toEqual([w.name]);
  expect(t.mana).toBeLessThan(t0.mana - 19);
  const r = await rpc(request, 'wb_act', {spell: w.spell, act: 'pledge', n: 0});
  expect(r.error).toContain('Not enough Mana');
});

test('a wizard can fill only their own share of the Ward, a tenth of what their tower brings', async ({request}) => {
  const rich = await towerFor(request), poor = await towerFor(request);
  await sql(`update wb.towers set mana = 5e6, blades = 40000 where wizard_id = $1`, [rich.id]);
  const t0 = await tower(request, rich), b = await coming();
  const [{plain}] = await sql(`select (wb.bigbad_powers($1, (select kind from wb.bigbad_variants where key = $2)))[2] as plain`, [rich.id, b.variant]);
  expect(t0.bigbad.share).toBeGreaterThan(0);
  const t = await act(request, rich, {act: 'pledge', n: 2500000});   // what "Pledge half" used to send
  expect(t.bigbad.ward).toBeGreaterThan(plain * 0.099); expect(t.bigbad.ward).toBeLessThan(plain * 0.101);
  expect(t.bigbad.pledged).toBeLessThanOrEqual(t0.bigbad.share + 1);
  expect(t.mana).toBeGreaterThan(4.9e6);                             // only the share was taken
  expect(t.bigbad.share).toBe(0);
  const again = await rpc(request, 'wb_act', {spell: rich.spell, act: 'pledge', n: 100});
  expect(again.error).toContain('Your share of the Ward is in');
  // the next wizard has a share of their own, and it adds to the same Ward
  await sql(`update wb.towers set mana = 1000 where wizard_id = $1`, [poor.id]);
  const t2 = await act(request, poor, {act: 'pledge', n: 1000});
  expect(t2.bigbad.ward).toBeGreaterThan(t.bigbad.ward);
  expect(t2.bigbad.pledgers.sort()).toEqual([rich.name, poor.name].sort());
});

test('a Rout: everyone around gets triple Mana, Lore, Odd Things and a feast, the hero is named, and the next one is set', async ({request}) => {
  const a = await towerFor(request);
  const b = await towerFor(request);
  const gone = await towerFor(request);
  await tower(request, a);
  await sql(`update wb.wizards set last_seen = now() - interval '5 days' where id = $1`, [gone.id]);
  await setVariant('soup_rain');
  await sql(`update wb.towers set mana = 5000 where wizard_id = $1`, [a.id]);
  await act(request, a, {act: 'pledge', n: 4000});
  const first = await coming();
  await sql('update wb.bigbads set ward = 500 where id = $1', [first.id]);   // as if a crowd had pledged: a Rout for sure
  const odd0 = (await tower(request, b)).odd;
  await arrive();
  const tb = await tower(request, b);
  const [done] = await sql('select * from wb.bigbads where id = $1', [first.id]);
  expect(done.outcome).toBe('rout');
  expect(done.hero).toBe(a.id);
  expect(tb.odd).toBeCloseTo(odd0 + 5, 3);
  expect(tb.last_bigbad.mana).toBeGreaterThanOrEqual(3 * 40);
  expect(tb.last_bigbad.feast).toBe(true);
  expect(new Date(tb.feast_until) - Date.now()).toBeGreaterThan(23 * 36e5);
  expect(tb.rates.feast).toBe(true);
  expect(tb.last_bigbad.outcome).toBe('rout');
  expect(tb.last_bigbad.mana).toBeGreaterThanOrEqual(40);
  const [r] = await sql('select * from wb.bigbad_raids where bigbad_id = $1 and wizard_id = $2', [first.id, gone.id]);
  expect(r.active).toBe(false);
  expect(r.mana).toBe(0);
  const [ch] = await sql(`select text from wb.chronicle where kind = 'bigbad' and text not like 'Be it known%' order by id desc limit 1`);
  expect(ch.text).toMatch(/^[A-Z]/);
  expect(ch.text).not.toContain('In this year');
  expect(ch.text).toContain(a.name);
  expect(ch.text).toContain('soup');
  expect(await bbThreat()).toBe(1);   // it never outgrows the towers it meets
  // a new one is already on the calendar
  const next = await coming();
  expect(next.id).not.toBe(first.id);
  expect(new Date(next.arrives_at) - Date.now()).toBeGreaterThan(12 * 36e5);
});

test('a wizard who first shows up just after Pacific midnight still counts for a Big Bad that came just before it', async ({request}) => {
  const w = await towerFor(request);
  // the Big Bad arrived five minutes before Pacific midnight; the wizard's only visit is ten minutes later, on the new day
  const [{at}] = await sql(`select (date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles') - interval '5 minutes' as at`);
  await sql('delete from wb.visits where wizard_id = $1', [w.id]);
  await sql(`insert into wb.visits (wizard_id, day) values ($1, wb.pacific_day($2::timestamptz + interval '15 minutes'))`, [w.id, at]);
  await sql(`update wb.wizards set last_seen = $2::timestamptz + interval '15 minutes' where id = $1`, [w.id, at]);
  const [r] = await sql('select wb.active_at(x, $2) as ok from wb.wizards x where x.id = $1', [w.id, at]);
  expect(r.ok).toBe(true);
  // someone whose last visit was four days before is still away
  await sql('delete from wb.visits where wizard_id = $1', [w.id]);
  await sql(`insert into wb.visits (wizard_id, day) values ($1, wb.pacific_day($2::timestamptz - interval '4 days'))`, [w.id, at]);
  await sql(`update wb.wizards set last_seen = $2::timestamptz - interval '4 days' where id = $1`, [w.id, at]);
  const [r2] = await sql('select wb.active_at(x, $2) as ok from wb.wizards x where x.id = $1', [w.id, at]);
  expect(r2.ok).toBe(false);
});

test('Shenanigans: two levels of mess upstairs, Tea spilled, a quarter of the Mana and no Odd Things', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library', 'forge']);
  await tower(request, w);
  await setVariant('odd_socks');
  await sql(`update wb.config set value = '20' where key = 'bb_threat'`);
  const t0 = await tower(request, w);
  await arrive();
  const t = await tower(request, w);
  expect(t.last_bigbad.outcome).toBe('shenanigans');
  const messy = t.floors.filter(f => f.mess);
  expect(messy).toHaveLength(2);
  expect(messy.every(f => f.idx > 0 && f.mess === 'scrolls' && f.mess_level === 1)).toBe(true);
  expect(t.odd).toBeCloseTo(t0.odd, 3);
  expect(t.last_bigbad.mana).toBeCloseTo((40 + 10 * 4) * 0.25, 3);
  expect(t.last_bigbad.mess_levels).toBe(2);
  expect(t.feast_until).toBeFalsy();
  expect(t.tea).toBeLessThan(t0.tea);
  // Mending tidies up: messes do not last a whole day for a mender
  const until = Math.max(...messy.map(f => new Date(f.mess_until)));
  expect(until - Date.now()).toBeLessThan(24 * 36e5);
});

test('the last Big Bad carries its story for the replay', async ({request}) => {
  const w = await towerFor(request);
  await tower(request, w);
  await setVariant('gale');
  await arrive();
  const t = await tower(request, w);
  expect(t.last_bigbad.id).toBeTruthy();
  expect(t.last_bigbad.kind).toBe('tempest');
  expect(t.last_bigbad.story).not.toContain('%s');
  expect(t.last_bigbad.size).toBeGreaterThan(0);
});
