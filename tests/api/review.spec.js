// Fixes from the Dec 18 code review: limits that fit real play, tidy data, fair spells.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot, LOOK, newIp } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(() => resetLimits());

test('an hour of polling from one address does not lock the door', async ({request}) => {
  const ip = newIp(), w = await makeWizard(request);
  await call(request, 'wb_me', {spell: w.spell}, ip);
  const [{who}] = await sql(`select who from wb.actions where action = 'spell' order by at desc limit 1`);
  // a tower screen polls about 360 times an hour; a household of two doubles it
  await sql(`insert into wb.actions (who, action) select $1, 'spell' from generate_series(1, 800)`, [who]);
  expect((await rpc(request, 'wb_me', {spell: w.spell}, ip)).ok).toBe(true);
  // wrong spells still lock the door quickly
  for (let i = 0; i < 20; i++) await rpc(request, 'wb_me', {spell: 'not a real spell at all'}, ip);
  expect((await rpc(request, 'wb_me', {spell: w.spell}, ip)).error).toMatch(/wrong spells/);
});

test('the Wardrobe keeps only the five parts of a look', async ({request}) => {
  const w = await makeWizard(request);
  await call(request, 'wb_restyle', {spell: w.spell, look: {...LOOK, hat: 'wide', junk: 'x'.repeat(5000)}});
  const [row] = await sql('select look from wb.wizards where id = $1', [w.id]);
  expect(row.look).toEqual({...LOOK, hat: 'wide'});
});

test('flags only reach notices you can see, written by someone else', async ({request}) => {
  const a = await makeWizard(request), b = await makeWizard(request), c = await makeWizard(request);
  const pub = await call(request, 'wb_post', {spell: a.spell, courier: 'raven', heading: 'Hi', body: '', signature: ''});
  expect((await rpc(request, 'wb_flag', {spell: a.spell, post_id: pub.id})).ok).toBe(false);   // your own
  expect((await rpc(request, 'wb_flag', {spell: b.spell, post_id: 99999999})).ok).toBe(false);  // no such post
  // a letter to someone else can't be flagged by a third wizard
  const [letter] = await sql(`insert into wb.posts (wizard_id, courier, heading, to_wizard) values ($1, 'dragon', 'Psst', $2) returning id`, [a.id, b.id]);
  expect((await rpc(request, 'wb_flag', {spell: c.spell, post_id: letter.id})).ok).toBe(false);
  expect((await call(request, 'wb_flag', {spell: b.spell, post_id: letter.id})).flags).toBe(1);
  // nor a notice still on its way by snail
  const [snail] = await sql(`insert into wb.posts (wizard_id, courier, heading, deliver_at) values ($1, 'snail', 'Slow', now() + interval '1 day') returning id`, [a.id]);
  expect((await rpc(request, 'wb_flag', {spell: b.spell, post_id: snail.id})).ok).toBe(false);
  expect((await call(request, 'wb_flag', {spell: b.spell, post_id: pub.id})).flags).toBe(1);
});

test('Duet needs a second wizard; casting it twice yourself does not count', async ({request}) => {
  await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
  const solo = await makeWizard(request), x = await makeWizard(request), y = await makeWizard(request);
  for (const w of [solo, x, y]) await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await call(request, 'wb_tower', {spell: solo.spell});
  try {
    const duetPower = async (rows) => {
      await sql(`update wb.bigbads set arrives_at = now() - interval '4 minutes', done = 0, base_size = null, waves = '[]' where outcome is null`);
      const [b] = await sql('select id from wb.bigbads where outcome is null');
      await sql('delete from wb.siege_casts where bigbad_id = $1', [b.id]);
      for (const [w, slot] of rows) await sql(`insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, live, cast_at) values ($1, 1, $2, $3, 'duet', false, now())`, [b.id, w.id, slot]);
      await sql('select wb.resolve_wave($1, 1)', [b.id]);
      return (await sql('select power from wb.siege_casts where bigbad_id = $1 and wave = 1 and wizard_id = $2 and slot = 1', [b.id, rows[0][0].id]))[0].power;
    };
    const alone = await duetPower([[solo, 1], [solo, 2]]);
    const pair = await duetPower([[x, 1], [y, 1]]);
    expect(alone).toBeGreaterThan(0);
    expect(pair / alone).toBeCloseTo(2, 1);
  } finally { await sql('delete from wb.bigbads'); }
});
