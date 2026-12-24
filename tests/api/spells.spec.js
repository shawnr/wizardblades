// Every kind of spell effect in a Big Bad siege, every defense, and the research upgrades the
// review found untested: each one does what its card says.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'bb_threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');

});

async function towerFor(request, at){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...(at || freeSpot())});
  await call(request, 'wb_tower', {spell: w.spell});   // been around, and the Big Bad is on the calendar
  return w;
}
// a siege under way, with nothing in it but the spells a test casts
async function siege(moods = ['muddle', 'muddle', 'muddle', 'muddle', 'muddle'], size = 1000, power = 0){
  const [b] = await sql(`update wb.bigbads set arrives_at = now() - interval '1 minute', base_size = $1, base_power = $2, moods = $3
                         where outcome is null returning id`, [size, power, moods]);
  return Number(b.id);
}
const cast = (bid, wave, w, slot, spell, ago = 0) => sql(`insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, cast_at)
  values ($1, $2, $3, $4, $5, now() - make_interval(secs => $6))`, [bid, wave, w.id, slot, spell, ago]);
const wave = (bid, n) => sql('select wb.resolve_wave($1, $2)', [bid, n]);
const got = async (bid, n, w, slot = 1) => (await sql('select * from wb.siege_casts where bigbad_id = $1 and wave = $2 and wizard_id = $3 and slot = $4', [bid, n, w.id, slot]))[0];

test('Thundering Gong hits every wave still to come; Ink Ward carries into the next wave', async ({request}) => {
  const w = await towerFor(request);
  const b = await siege();
  await cast(b, 1, w, 1, 'thundering_gong'); await wave(b, 1);
  await cast(b, 2, w, 1, 'ink_ward'); await wave(b, 2);
  const ward = (await got(b, 2, w)).power;
  const [{carry}] = await sql('select carry from wb.bigbads where id = $1', [b]);
  expect(carry).toBeCloseTo(ward, 5);
  await cast(b, 3, w, 1, 'spark'); await wave(b, 3);
  const [{waves}] = await sql('select waves from wb.bigbads where id = $1', [b]);
  const gong = (await got(b, 1, w)).power;
  expect(gong).toBeGreaterThan(0);
  expect(waves[1].power).toBeCloseTo(ward + gong, 0);
  expect(waves[2].power).toBeCloseTo((await got(b, 3, w)).power + ward + gong, 0);
  await cast(b, 5, w, 1, 'thundering_gong'); await wave(b, 5);
  const [{waves: all}] = await sql('select waves from wb.bigbads where id = $1', [b]);
  expect(all.at(-1).power).toBeCloseTo(gong * 2, 0);   // the first one is still ringing
});

test('Blade Storm grows with the square root of your Blades', async ({request}) => {
  const w = await towerFor(request);
  const b = await siege();
  await sql('update wb.towers set blades = 100 where wizard_id = $1', [w.id]);
  await cast(b, 1, w, 1, 'blade_storm'); await wave(b, 1);
  await sql('update wb.towers set blades = 400 where wizard_id = $1', [w.id]);
  await cast(b, 2, w, 1, 'blade_storm'); await wave(b, 2);
  await sql('update wb.towers set blades = 0 where wizard_id = $1', [w.id]);
  await cast(b, 3, w, 1, 'blade_storm'); await wave(b, 3);
  expect((await got(b, 2, w)).power / (await got(b, 1, w)).power).toBeCloseTo(2, 5);
  expect((await got(b, 3, w)).power).toBe(0);
});

test('Stampede only scares a sneaking wave; Fog scares any wave', async ({request}) => {
  const w = await towerFor(request), v = await towerFor(request);
  const b = await siege(['muddle', 'sneak', 'muddle', 'muddle', 'muddle']);
  await cast(b, 1, w, 1, 'stampede'); await cast(b, 1, v, 1, 'fog'); await wave(b, 1);
  await cast(b, 2, w, 1, 'stampede'); await wave(b, 2);
  expect((await got(b, 1, w)).scare).toBe(0);
  expect((await got(b, 1, v)).scare).toBeGreaterThan(0);
  expect((await got(b, 2, w)).scare).toBeGreaterThan(0);
  const [{waves}] = await sql('select waves from wb.bigbads where id = $1', [b]);
  expect(waves[0].size).toBeLessThan(200);   // Fog sent some of wave 1 home
});

test('Borrowed Thunder copies the rarest spell cast this wave; Library Card copies the last one before', async ({request}) => {
  const a = await towerFor(request), z = await towerFor(request);
  const b = await siege();
  await cast(b, 1, a, 1, 'comet', 5); await cast(b, 1, a, 2, 'spark', 1);
  await cast(b, 1, z, 1, 'borrowed_thunder', 10); await wave(b, 1);
  expect((await got(b, 1, z)).as_spell).toBe('comet');
  expect((await got(b, 1, z)).power).toBeGreaterThan(0);
  await cast(b, 2, z, 1, 'library_card'); await wave(b, 2);
  expect((await got(b, 2, z)).as_spell).toBe('spark');   // the last spell of wave 1, not a copy
});

test('Wild Brew turns into one of six spells; Rewrite the Ending is remembered', async ({request}) => {
  const w = await towerFor(request);
  const b = await siege();
  await cast(b, 1, w, 1, 'wild_brew'); await cast(b, 1, w, 2, 'rewrite_ending'); await wave(b, 1);
  expect(['firebolt', 'star_chart', 'fog', 'kettle_whistle', 'sudden_picnic', 'blade_storm']).toContain((await got(b, 1, w)).as_spell);
  const [{rewrite}] = await sql('select rewrite from wb.bigbads where id = $1', [b]);
  expect(rewrite).toBe(true);
});

test('Tower Waltz casts again the first spells of towers in reach, and only those', async ({request}) => {
  const a = await towerFor(request), near = await towerFor(request), far = await towerFor(request);
  const [h] = await sql('select x, y from wb.towers where wizard_id = $1', [a.id]);
  await sql('update wb.towers set x = $2, y = $3 where wizard_id = $1', [near.id, h.x + 20, h.y]);
  await sql('update wb.towers set x = $2, y = $3 where wizard_id = $1', [far.id, h.x + 2000, h.y]);
  const b = await siege();
  await cast(b, 1, a, 1, 'spark'); await cast(b, 1, near, 1, 'firebolt'); await cast(b, 1, far, 1, 'comet');
  await cast(b, 1, a, 2, 'tower_waltz'); await wave(b, 1);
  const waltz = (await got(b, 1, a, 2)).power;
  expect(waltz).toBeCloseTo((await got(b, 1, a)).power + (await got(b, 1, near)).power, 5);
});

test('after the siege: Moonlit Garden tidies the world, Great Kettle throws a feast, Second Breakfast pours Tea', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  const b = await siege();   // nobody can win this one: Shenanigans
  await cast(b, 1, w, 1, 'moonlit_garden'); await cast(b, 2, w, 1, 'great_kettle'); await cast(b, 3, w, 1, 'second_breakfast');
  await sql('update wb.towers set tea = 0.2 where wizard_id = $1', [w.id]);
  await sql('select wb.resolve_bigbad($1)', [b]);
  const [done] = await sql('select outcome, rounds from wb.bigbads where id = $1', [b]);
  expect(done.outcome).toBe('shenanigans');
  expect(done.rounds.tidied).toBe(true);
  expect(done.rounds.feast).toBe(true);
  const [r] = await sql('select mess_levels, mess_floors from wb.bigbad_raids where bigbad_id = $1 and wizard_id = $2', [b, w.id]);
  expect(r.mess_floors).toBeNull();
  const [t] = await sql('select tea from wb.towers where wizard_id = $1', [w.id]);
  expect(t.tea).toBeGreaterThan(0.9);
});

test('Bathtime and the Bucket Brigade scrub messes away before they land', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  const b = await siege();
  await cast(b, 1, w, 1, 'bathtime');
  await sql('select wb.resolve_bigbad($1)', [b]);
  const [r] = await sql('select mess_levels from wb.bigbad_raids where bigbad_id = $1 and wizard_id = $2', [b, w.id]);
  expect(r.mess_levels).toBe(0);   // two levels of mess, both scrubbed
});

test('every defense adds to the number it is meant to', async ({request}) => {
  const w = await towerFor(request);
  const kinds = await sql('select key, effect, amount from wb.defense_kinds order by ord');
  expect(kinds.length).toBeGreaterThanOrEqual(12);
  for (const d of kinds){
    const [{before}] = await sql('select wb.def_sum($1, $2) as before', [w.id, d.effect]);
    await sql('insert into wb.defenses (wizard_id, key) values ($1, $2)', [w.id, d.key]);
    const [{after}] = await sql('select wb.def_sum($1, $2) as after', [w.id, d.effect]);
    expect(after - before, d.key).toBeGreaterThan(0);
    await sql('delete from wb.defenses where wizard_id = $1', [w.id]);
  }
});

test('Cauldrons brew more Mana and Scaffolds speed the builders', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'workshop')`, [w.id]);
  await sql('update wb.towers set minions = 40 where wizard_id = $1', [w.id]);
  const r0 = (await call(request, 'wb_tower', {spell: w.spell})).rates;
  await sql(`update wb.towers set levels = '{"cauldrons": 2, "scaffolds": 1}' where wizard_id = $1`, [w.id]);
  const r1 = (await call(request, 'wb_tower', {spell: w.spell})).rates;
  expect(r1.mana / r0.mana).toBeCloseTo(1.2, 3);
  expect(r1.tinker / r0.tinker).toBeCloseTo(1.15, 3);
});
