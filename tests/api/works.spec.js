// Public works: carts, stages, the running average that prices them, and the standing vote.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot, setFounderKey, FOUNDER_KEY } from '../helpers.js';

test.describe.configure({mode: 'serial'});
const shut = () => sql(`update wb.config set value = 'false' where key = 'works_on'`);
const wipe = async () => { await sql('delete from wb.work_votes'); await sql('delete from wb.work_builds'); await sql('delete from wb.carts'); await sql(`delete from wb.chronicle where kind = 'works'`); };
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await wipe();
  await sql('delete from wb.wizards'); await sql(`update wb.config set value = 'true' where key = 'works_on'`);
});
test.afterAll(async () => { await wipe(); await shut(); });

async function rich(request, name, set = 'mana = 9000000, lore = 9000000, odd = 90000'){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await sql(`update wb.towers set ${set} where wizard_id = $1`, [w.id]);
  return w;
}
const works = (request, w, act = 'look', what = null) => call(request, 'wb_works', {spell: w.spell, act, what});
const no = async (request, w, act, what) => (await rpc(request, 'wb_works', {spell: w.spell, act, what})).error;
const build = async () => (await sql('select * from wb.work_builds where opened_at is null'))[0];

test('while the works are shut, nothing shows and nothing can be given', async ({request}) => {
  await shut(); const w = await rich(request, 'Shut Sha');
  expect(await works(request, w)).toEqual({on: false});
  expect(await works(request, w, 'give', 'mana')).toEqual({on: false});
  expect((await call(request, 'wb_world', {spell: w.spell})).works).toBe(false);
  await sql('select wb.clock_tick()'); await sql(`update wb.config set value = 'null' where key = 'clock_at'`);
  expect(await sql('select 1 from wb.work_builds')).toHaveLength(0);
});

test('the founder opens and shuts them from the bench, and what was given is kept', async ({request}) => {
  await shut(); await setFounderKey();
  const w = await rich(request, 'Founder Fay'), lever = (act, early = FOUNDER_KEY) => rpc(request, 'wb_bench', {spell: w.spell, early, act});
  expect((await lever('works_on', 'wrong')).ok).toBe(false);
  expect((await works(request, w)).on).toBe(false);
  await lever('works_on');
  expect((await call(request, 'wb_world', {spell: w.spell})).works).toBe(true);
  await works(request, w, 'give', 'mana');
  await lever('works_off'); expect((await works(request, w)).on).toBe(false);
  await lever('works_on'); expect((await works(request, w)).stage.got).toBe(1);
  await sql(`delete from wb.config where key = 'early_hash'`);
});

test('two carts at the regular price, then five that double, then none until tomorrow', async ({request}) => {
  const w = await rich(request, 'Carty Cass'), price = (await sql(`select value->'cart' c, value->'daily' d from wb.config where key = 'works'`))[0].c;
  let v = await works(request, w);
  expect(v.stage).toMatchObject({key: 'library_reading', need: 35, got: 0});
  const paid = [];
  for (let i = 0; i < 7; i++){
    const before = v.purse.mana; paid.push(v.cart.price.mana);
    v = await works(request, w, 'give', 'mana');
    expect(before - v.purse.mana).toBeGreaterThan(paid[i] - 100); expect(before - v.purse.mana).toBeLessThanOrEqual(paid[i]);
  }
  expect(paid.map(p => p / price.mana)).toEqual([1, 1, 2, 4, 8, 16, 32]);
  expect(v.cart).toMatchObject({parked: 0, extras_left: 0, factor: null, price: null});
  expect(v.stage).toMatchObject({got: 7, mine: 7, givers: ['Carty Cass']});
  expect(await no(request, w, 'give', 'lore')).toMatch(/Every cart is out/);
  // the next day: two more, and the dear ones start over
  await sql(`update wb.carts set day = day - 1`);
  v = await works(request, w);
  expect(v.cart).toMatchObject({parked: 2, extras_left: 5, factor: 1});
});

test('carts wait for someone who is away, up to a full yard', async ({request}) => {
  const w = await rich(request, 'Away Ada');
  await works(request, w); await sql('update wb.carts set day = day - 4');
  expect((await works(request, w)).cart.parked).toBe(10);
  await sql('update wb.carts set day = day - 60');
  expect((await works(request, w)).cart.parked).toBe(20);
});

test('someone who first looks days after the works opened finds their carts waiting', async ({request}) => {
  const a = await rich(request, 'Early Eve'); await works(request, a);
  const b = await rich(request, 'Later Lou');
  await sql(`update wb.work_builds set started_at = now() - interval '3 days'`);
  expect((await works(request, b)).cart.parked).toBe(2);   // new to the island today
  await sql('delete from wb.carts'); await sql(`update wb.wizards set created_at = now() - interval '9 days'`);
  expect((await works(request, b)).cart.parked).toBe(8);
});

test('a cart needs the goods, and only the three goods', async ({request}) => {
  const w = await rich(request, 'Poor Pip', 'mana = 100, lore = 1500, odd = 0');
  expect(await no(request, w, 'give', 'mana')).toMatch(/A cart of Mana needs 5000/);
  expect(await no(request, w, 'give', 'odd')).toMatch(/Odd Things needs 12/);
  expect(await no(request, w, 'give', 'tea')).toMatch(/Mana, Lore or Odd/);
  expect(await no(request, w, 'give', null)).toMatch(/Mana, Lore or Odd/);
  expect((await works(request, w, 'give', 'lore')).stage.got).toBe(1);
  const homeless = await makeWizard(request, 'Homeless Hal');
  expect(await no(request, homeless, 'give', 'mana')).toMatch(/tower will stand/);
});

test('the last cart takes three givers, or everyone if fewer are about', async ({request}) => {
  const [a, b, c] = [await rich(request, 'Zed'), await rich(request, 'Bea'), await rich(request, 'ann')];
  await works(request, a); await sql('update wb.work_builds set need = 4');
  await works(request, a, 'give', 'mana'); await works(request, a, 'give', 'mana'); await works(request, a, 'give', 'mana');
  expect(await no(request, a, 'give', 'mana')).toMatch(/joint effort/);
  expect(await no(request, b, 'give', 'mana')).toMatch(/joint effort/);   // two is not enough while three are about
  await sql(`update wb.wizards set last_seen = now() - interval '20 days' where name = 'ann'`);
  const v = await works(request, b, 'give', 'odd');
  expect(v.stage.got).toBe(4); expect(v.stage.givers).toEqual(['Bea', 'Zed']);
  expect(Date.parse(v.stage.opens_at) - Date.parse(v.now)).toBe(24 * 36e5);
  expect(await no(request, c, 'give', 'mana')).toMatch(/everything it needs/);
});

test('a stage is priced by how many wizards drop in on an average day, and only ever shrinks', async ({request}) => {
  const [a, b] = [await rich(request, 'Daily Dot'), await rich(request, 'Weekly Wim')];
  await works(request, a); await sql('delete from wb.visits');
  await sql(`insert into wb.visits select $1, wb.pacific_day(now()) - n from generate_series(1, 14) n`, [a.id]);
  await sql(`insert into wb.visits values ($1, wb.pacific_day(now()) - 3), ($1, wb.pacific_day(now()) - 10)`, [b.id]);
  expect((await sql('select wb.works_need() n'))[0].n).toBe(Math.ceil(85 * 16 / 14));
  await sql('update wb.work_builds set need = 5000');
  expect((await works(request, a)).stage.need).toBe(98);
  await sql('update wb.work_builds set need = 20');
  expect((await works(request, a)).stage.need).toBe(20);
  await sql('update wb.work_builds set need = 5000, got = 3000');   // a cart always remains
  expect((await works(request, a)).stage.need).toBe(3001);
});

test('the vote closes when the crew is done: most votes wins, and the Chronicle tells it', async ({request}) => {
  const [a, b, c] = [await rich(request, 'Vera'), await rich(request, 'Vic'), await rich(request, 'Val')];
  let v = await works(request, a);
  expect(v.choices.map(x => x.key)).toEqual(['library_folk', 'library_children', 'library_voyages']);
  expect(await no(request, a, 'vote', 'library_stacks')).toMatch(/not up for a vote/);
  await works(request, a, 'vote', 'library_children');
  await works(request, a, 'vote', 'library_voyages');   // one standing vote, changed at will
  await works(request, b, 'vote', 'library_children');
  v = await works(request, c, 'vote', 'library_voyages');
  expect(v.vote).toBe('library_voyages');
  expect(v.choices.map(x => x.votes)).toEqual([0, 1, 2]);
  await sql(`update wb.work_builds set got = need, filled_at = now() - interval '25 hours', opens_at = now() - interval '1 hour'`);
  v = await works(request, a);
  expect(v.done.map(x => x.key)).toEqual(['library_reading']);
  expect(v.stage).toMatchObject({key: 'library_voyages', got: 0, need: 85});
  expect(v.choices.map(x => x.key)).toEqual(['library_folk', 'library_children', 'library_cellar']);
  const lines = (await sql(`select text from wb.chronicle where kind = 'works' order by id`)).map(r => r.text);
  expect(lines).toHaveLength(3); expect(lines[1]).toMatch(/Reading Room opened/); expect(lines[2]).toMatch(/2 votes: The Voyages Room/);
});

test('a tie goes to the choice that got there first, long-gone voters do not count, and no votes means the next in line', async ({request}) => {
  const [a, b] = [await rich(request, 'Tia'), await rich(request, 'Tom')];
  const finish = () => sql(`update wb.work_builds set got = need, filled_at = now(), opens_at = now() where opened_at is null`);
  await works(request, a, 'vote', 'library_voyages'); await works(request, b, 'vote', 'library_folk');
  await finish(); await works(request, a);
  expect((await build()).stage).toBe('library_voyages');
  await sql(`update wb.work_votes set stage = 'library_cellar' where wizard_id = $1`, [b.id]);
  await sql(`update wb.wizards set last_seen = now() - interval '40 days' where id = $1`, [b.id]);
  await finish(); await works(request, a);
  expect((await build()).stage).toBe('library_folk');
  expect((await sql(`select text from wb.chronicle where kind = 'works' order by id desc limit 1`))[0].text).toMatch(/forgot to vote/);
});

test('the clock opens a finished stage with nobody looking, and the last one ends the list', async ({request}) => {
  const a = await rich(request, 'Last Lil'); await works(request, a);
  await sql(`insert into wb.work_builds (stage, need, got, opened_at) select key, 1, 1, now() from wb.work_stages where key <> 'library_reading'`);
  await sql(`update wb.work_builds set got = need, filled_at = now(), opens_at = now() where opened_at is null`);
  await sql('select wb.clock_tick()'); await sql(`update wb.config set value = 'null' where key = 'clock_at'`);
  const v = await works(request, a);
  expect(v.stage).toBeNull(); expect(v.choices).toEqual([]); expect(v.done).toHaveLength(8);
  expect(await no(request, a, 'give', 'mana')).toMatch(/Nothing is being built/);
});

test('two carts sent at the same moment both count, and both are paid for', async ({request}) => {
  const [a, b] = [await rich(request, 'Same Sam'), await rich(request, 'Same Sue')]; await works(request, a);
  await Promise.all([works(request, a, 'give', 'lore'), works(request, a, 'give', 'lore'), works(request, b, 'give', 'lore'), sql('select wb.works_tick()')]);
  expect((await build()).got).toBe(3);
  expect((await sql('select sum(carts)::int c, sum(lore)::int l from wb.work_gifts'))[0]).toEqual({c: 3, l: 4500});
});

test('a wizard who leaves takes their name and vote along, and the carts stay', async ({request}) => {
  const a = await rich(request, 'Leaving Lee'), b = await rich(request, 'Staying Stu');
  await works(request, a, 'give', 'mana'); await works(request, a, 'vote', 'library_folk');
  await call(request, 'wb_forget', {spell: a.spell, name: 'Leaving Lee'});
  expect((await works(request, b)).stage).toMatchObject({got: 1, givers: []});
});
