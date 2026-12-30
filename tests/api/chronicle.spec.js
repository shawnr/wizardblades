// The chronicle keeps to world history; a tower's own small news goes in its log.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}

test('tower news goes in the tower log, not the world chronicle', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set lore = 500 where wizard_id = $1`, [w.id]);
  const t = await call(request, 'wb_act', {spell: w.spell, act: 'foreman'});
  expect(t.log.map(e => e.text).join(' ')).toContain('hired a Foreman');
  expect(t.log.map(e => e.text).join(' ')).toContain('scaffolding');
  const world = await call(request, 'wb_world', {spell: w.spell});
  const texts = world.chronicle.map(e => e.text);
  expect(texts.some(x => x.includes(w.name) && x.includes('came into the world'))).toBe(true);
  expect(texts.some(x => x.includes(w.name) && x.includes('Foreman'))).toBe(false);
  expect(texts.some(x => x.includes(w.name) && x.includes('scaffolding'))).toBe(false);
  const [row] = await sql(`select wizard_id from wb.chronicle where kind = 'tower' and text like $1 order by id desc limit 1`, [`%${w.name}%Foreman%`]);
  expect(row.wizard_id).toBe(w.id);
  // someone else looking sees the same log
  const v = await makeWizard(request);
  const seen = await call(request, 'wb_tower', {spell: v.spell, id: w.id});
  expect(seen.log.length).toBe(t.log.length);
});

test('a tenth floor is world news', async ({request}) => {
  const w = await towerFor(request);
  const kinds = ['kitchen', 'library', 'garden', 'forge', 'kitchen', 'library', 'garden', 'forge'];
  for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set building = '{"kind": "kitchen", "need": 1, "done": 1}' where wizard_id = $1`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.chronicle.some(e => e.text.includes(`tower of ${w.name} rose to 10 floors`))).toBe(true);
});

test('mopping a neighbour writes one Chronicle line an hour, not one per mop', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  // b's tower stands right next door, with a Disaster on its Kitchen
  const [{x, y}] = await sql(`select x, y from wb.towers where wizard_id = $1`, [a.id]);
  await sql(`update wb.towers set x = $2, y = $3 where wizard_id = $1`, [b.id, x + 5, y]);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen') on conflict do nothing`, [b.id]);
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + make_interval(secs => 2.5 * wb.mess_fade(wb.tower_stats($1))) where wizard_id = $1 and idx = 1`, [b.id]);
  await sql(`update wb.towers set mana = 500 where wizard_id = $1`, [a.id]);
  const lines = async () => (await sql(`select count(*)::int n from wb.chronicle where kind = 'help' and text like $1`, [`%${a.name}%${b.name}%mop%`]))[0].n;
  await call(request, 'wb_tidy', {spell: a.spell, tower: b.id, idx: 1});
  await call(request, 'wb_tidy', {spell: a.spell, tower: b.id, idx: 1});
  await call(request, 'wb_tidy', {spell: a.spell, tower: b.id, idx: 1});
  expect(await lines()).toBe(1);
  // an hour on, the next mop is news again
  await sql(`update wb.chronicle set at = at - interval '61 minutes' where kind = 'help' and text like $1`, [`%${a.name}%${b.name}%mop%`]);
  await sql(`update wb.floors set mess = 'puddle', mess_until = now() + make_interval(secs => wb.mess_fade(wb.tower_stats($1))) where wizard_id = $1 and idx = 1`, [b.id]);
  await call(request, 'wb_tidy', {spell: a.spell, tower: b.id, idx: 1});
  expect(await lines()).toBe(2);
});

test('the Big Bad forecast stays on the Chronicle when a rush of news would push it off', async ({request}) => {
  const w = await towerFor(request);
  await sql(`delete from wb.chronicle where kind = 'bigbad'`);   // only this test's forecast
  await sql(`insert into wb.chronicle (at, text, kind) values (now() - interval '1 hour', 'Be it known that the Test Tempest shall come upon the land.', 'bigbad')`);
  await sql(`insert into wb.chronicle (text, kind) select 'Somebody came into the world ' || g, 'join' from generate_series(1, 45) g`);
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.chronicle.length).toBe(41);
  expect(world.chronicle[world.chronicle.length - 1].text).toContain('Test Tempest');   // still newest first
  await sql(`delete from wb.chronicle where text like 'Somebody came into the world %' or text like '%Test Tempest%'`);
});

test('tower log lines start with their subject, not "In this year"; an A before a vowel is An', async ({request}) => {
  const w = await towerFor(request), v = await towerFor(request);
  await sql(`update wb.towers set lore = 5000, mana = 5000, odd = 500 where wizard_id = any($1)`, [[w.id, v.id]]);
  await call(request, 'wb_act', {spell: w.spell, act: 'foreman'});
  await call(request, 'wb_shop', {spell: v.spell, item: 'fern', tower: w.id});
  await sql(`update wb.towers set building = '{"kind": "observatory", "need": 1, "done": 1}' where wizard_id = $1`, [w.id]);
  const {log} = await call(request, 'wb_tower', {spell: w.spell, id: w.id});
  const texts = log.map(e => e.text);
  expect(texts).toContain(`${w.name} hired a Foreman, who arrived with a clipboard and opinions.`);
  expect(texts).toContain(`${v.name} sent a potted fern. It looks very pleased with itself.`);
  expect(texts).toContain(`An Observatory was raised upon the tower of ${w.name}.`);
  expect(texts.filter(x => x.includes('In this year'))).toEqual([]);
  // lines written before the change lose the opening too, and other lines are left alone
  const [old] = await sql(`select wb.log_line('In this year a Kitchen was raised.') a, wb.log_line('Nell hung a lantern.') b, wb.log_line('In this year shawnrah hired a Foreman.') c`);
  expect(old).toEqual({a: 'A Kitchen was raised.', b: 'Nell hung a lantern.', c: 'shawnrah hired a Foreman.'});
});

test('Chronicle lines start with their subject too, for every Big Bad ending', async ({request}) => {
  const w = await towerFor(request);
  const {chronicle} = await call(request, 'wb_world', {spell: w.spell});
  const born = chronicle.find(c => c.text.includes(w.name) && c.text.includes('came into the world'));
  expect(born.text.startsWith(`The wizard ${w.name} `)).toBe(true);
  // every ending in the book, as it goes into the Chronicle
  const ends = await sql(`select wb.fill(wb.log_line(t), '{}') t from wb.bigbad_variants v, unnest(array[v.rout, v.standoff, v.mess]) t`);
  expect(ends.length).toBeGreaterThan(200);
  expect(ends.filter(e => e.t.includes('In this year') || !/^[A-Z]/.test(e.t))).toEqual([]);
});

test('battle results open with their subject, for every attacker and every Big Bad', async ({request}) => {
  const ends = await sql(`select t from wb.foes f, unnest(array[f.rout, f.standoff, f.mess]) t
    union all select t from wb.bigbad_variants v, unnest(array[v.rout, v.standoff, v.mess]) t`);
  expect(ends.length).toBeGreaterThan(300);
  expect(ends.filter(e => /in this year/i.test(e.t) || !/^[A-Z]/.test(e.t))).toEqual([]);
  // and as a player reads it, on the result card of a battle already fought
  const w = await towerFor(request);
  await sql(`with v as (insert into wb.invasions (foe, warned_at, arrives_at, targets, outcome, hero) select key, now() - interval '2 hours', now() - interval '1 hour', array[$1::uuid], 'rout', $1::uuid
      from wb.foes where name = 'The Second-Best Wizards' returning id)
    insert into wb.raids (invasion_id, wizard_id, defense, active) select id, $1::uuid, 1, true from v`, [w.id]);
  const [{r}] = await sql(`select wb.last_raid($1) r`, [w.id]);
  expect(r.story).toBe(`The Second-Best Wizards came to show off, and ${w.name} showed off harder. They went home to practise.`);
});
