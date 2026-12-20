// Follow-up to the Dec 18 code review: Blades in every battle, titles behind the card,
// diaries of finished days, help that comes home, mail that goes in the right order.
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot, CARD, newIp } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');

});
// leave a Big Bad on the way, as the other files expect
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql('select wb.schedule_bigbad()'); });

async function towerFor(request, spot = freeSpot()){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...spot});
  return w;
}

test('Blades add to a tower\'s Big Bad power', async ({request}) => {
  const w = await towerFor(request);
  await call(request, 'wb_tower', {spell: w.spell});
  const power = async () => (await sql(`select wb.bigbad_power($1, 'deluge') as p`, [w.id]))[0].p;
  await sql('update wb.towers set blades = 0 where wizard_id = $1', [w.id]);
  const none = await power();
  await sql('update wb.towers set blades = 400 where wizard_id = $1', [w.id]);
  expect(await power()).toBeGreaterThan(none + 20);
  const [{used}] = await sql(`select value->'blades_used'->>'rout' as used from wb.config where key = 'econ'`);
  expect(Number(used)).toBe(0);
});

test('rolling a title takes the card', async ({request}) => {
  expect((await rpc(request, 'wb_roll_title', {card: 'not the card'}, newIp())).error).toMatch(/card does not match/);
  expect((await call(request, 'wb_roll_title', {card: CARD}, newIp())).title).toBeTruthy();
});

test('diaries are written for finished days only', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  // three game days back (a game day is 3 real hours)
  await sql(`update wb.apprentices set joined_at = wb.game_start(wb.game_day(now()) - 3) + interval '1 minute' where wizard_id = $1`, [w.id]);
  const a = await call(request, 'wb_apprentice', {spell: w.spell, id: t.apprentices[0].id});
  const [{today}] = await sql(`select wb.game_day(now())::text as today`);
  expect(a.diary.length).toBe(3);
  expect(a.diary.some(d => d.day === today)).toBe(false);
});

test('help sent to a band that wanders off goes home', async ({request}) => {
  const near = await towerFor(request, {x: 400, y: 400});
  const far = await towerFor(request, {x: 1240, y: 590});
  await call(request, 'wb_tower', {spell: far.spell});
  await sql('delete from wb.invasions');
  const [v] = await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
    values ('geese', now() - interval '1 minute', now() + interval '29 minutes', $1::uuid[], 400, 400) returning *`, [[near.id]]);
  await sql('update wb.towers set mana = 100, blades = 40 where wizard_id = $1', [far.id]);
  await call(request, 'wb_help', {spell: far.spell, attack: v.id, mana: 30, blades: 10});
  await sql('delete from wb.towers where wizard_id = $1', [near.id]);   // the wizard started over
  const t = await call(request, 'wb_tower', {spell: far.spell});
  expect(t.mana).toBeGreaterThanOrEqual(99);
  expect(t.blades).toBeGreaterThanOrEqual(39.9);
});

test('a wizard locked out of their tower gets their mail first', async () => {
  await sql('delete from wb.outbox'); await sql('delete from wb.mailbag');
  await sql(`insert into wb.outbox (to_email, subject, body, kind) values ('a@example.com', 'x', 'x', 'confirm'), ('b@example.com', 'x', 'x', 'confirm'), ('c@example.com', 'x', 'x', 'lost')`);
  const rows = await sql(`select kind from public.wb_outbox_take(1)`);
  expect(rows.map(r => r.kind)).toEqual(['lost']);
  await sql('delete from wb.outbox');
});

test('one address gets at most three confirm crows a day', async ({request}) => {
  const addr = `crowtest${Date.now()}@example.com`;
  // the founder has let this address hold several wizards (one per address is the rule)
  await sql(`update wb.config set value = value || jsonb_build_object($1::text, 9) where key = 'email_caps'`, [addr]);
  for (let i = 0; i < 3; i++){
    const w = await makeWizard(request);
    expect((await rpc(request, 'wb_email_set', {spell: w.spell, email: addr, level: 'letters'})).ok).toBe(true);
  }
  const w = await makeWizard(request);
  expect((await rpc(request, 'wb_email_set', {spell: w.spell, email: addr, level: 'letters'})).error).toMatch(/enough crows/);
});

test('no two migrations share a version number', () => {
  const seen = new Map();
  for (const f of readdirSync(new URL('../../supabase/migrations/', import.meta.url)).filter(f => f.endsWith('.sql'))){
    const v = f.split('_')[0];
    seen.set(v, [...(seen.get(v) || []), f]);
  }
  const dupes = [...seen].filter(([v, fs]) => fs.length > 1);
  expect(dupes).toEqual([]);
});

// the test stack marks functions with SET wb.coverage for the coverage gate; prod refuses that
// setting, so a function copied from pg_get_functiondef in the test database must not carry it
test('no migration sets the test-only wb.coverage parameter', () => {
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  const bad = readdirSync(dir).filter(f => f.endsWith('.sql') && /set\s+"?wb\.coverage"?/i.test(readFileSync(new URL(f, dir), 'utf8')));
  expect(bad).toEqual([]);
});
