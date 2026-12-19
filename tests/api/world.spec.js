// The world read used for polling, and the wizard's own settings.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

test('the world shows towers, marks yours, and counts wizards', async ({request}) => {
  const a = await makeWizard(request, 'Ash'), b = await makeWizard(request, 'Bramble');
  await call(request, 'wb_place', {spell: a.spell, x: 600, y: 450});
  await call(request, 'wb_place', {spell: b.spell, x: 900, y: 450});
  const w = await call(request, 'wb_world', {spell: a.spell});
  expect(w.towers).toHaveLength(2);
  expect(w.towers.find(t => t.name === 'Ash')).toMatchObject({you: true, x: 600, y: 450, look: {school: 'hedge'}});
  expect(w.towers.find(t => t.name === 'Bramble').you).toBe(false);
  const [{n}] = await sql('select count(*)::int n from wb.wizards');
  expect(w.wizards).toBe(n);
  expect(Math.abs(Date.parse(w.now) - Date.now())).toBeLessThan(60_000);
  expect(w.chronicle.length).toBeGreaterThan(0);
});

test('each tower on the world lists its floor kinds bottom to top, for the map', async ({request}) => {
  const a = await makeWizard(request, 'Kinds Kit');
  await call(request, 'wb_place', {spell: a.spell, x: 600, y: 450});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 2, 'forge'), ($1, 1, 'library')`, [a.id]);
  const w = await call(request, 'wb_world', {spell: a.spell});
  const kinds = w.towers.find(t => t.name === 'Kinds Kit').kinds;
  const [{k}] = await sql('select json_agg(kind order by idx) k from wb.floors where wizard_id = $1', [a.id]);
  expect(kinds).toEqual(k);
  expect(kinds.slice(-2)).toEqual(['library', 'forge']);
});

test('the world never leaks spells, emails or hidden things', async ({request}) => {
  const a = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: a.spell, email: 'leak@example.com', level: 'bigbad'});
  const text = JSON.stringify(await call(request, 'wb_world', {spell: a.spell}));
  expect(text).not.toContain('leak@example.com');
  expect(text).not.toContain('spell_hash');
  expect(text).not.toContain(a.spell);
});

test('future chronicle entries stay hidden until their time', async ({request}) => {
  const a = await makeWizard(request);
  await sql(`insert into wb.chronicle (at, text) values (now() + interval '1 day', 'A prophecy not yet due')`);
  const w = await call(request, 'wb_world', {spell: a.spell});
  expect(w.chronicle.some(c => c.text === 'A prophecy not yet due')).toBe(false);
});

test('the No Pranks gnome can be set and unset', async ({request}) => {
  const a = await makeWizard(request);
  expect((await call(request, 'wb_prefs', {spell: a.spell, no_pranks: true})).no_pranks).toBe(true);
  expect((await call(request, 'wb_me', {spell: a.spell})).no_pranks).toBe(true);
  await call(request, 'wb_prefs', {spell: a.spell, no_pranks: false});
  expect((await call(request, 'wb_me', {spell: a.spell})).no_pranks).toBe(false);
});

test('using a spell updates last seen', async ({request}) => {
  const a = await makeWizard(request);
  await sql(`update wb.wizards set last_seen = now() - interval '5 days' where id = $1`, [a.id]);
  await call(request, 'wb_world', {spell: a.spell});
  const [row] = await sql(`select last_seen > now() - interval '1 minute' as fresh from wb.wizards where id = $1`, [a.id]);
  expect(row.fresh).toBe(true);
});
