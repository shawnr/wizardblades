// The solstice gate: no new wizards before the doors open, except with the founder's key.
// Wizards who already have a Spell of Return come and go as always.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, CARD, LOOK, resetLimits, closeDoors, openDoors, setFounderKey, FOUNDER_KEY, newEmail } from '../helpers.js';

test.beforeEach(() => resetLimits());
test.afterEach(() => openDoors());

test('before the solstice a right card makes no wizard', async ({request}) => {
  await closeDoors();
  const g = await call(request, 'wb_gate');
  expect(g.open).toBe(false);
  expect(g.early).toBe(false);
  const hours = (Date.parse(g.opens_at) - Date.parse(g.now)) / 36e5;
  expect(hours).toBeGreaterThan(73); expect(hours).toBeLessThan(75);
  const r = await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Too Early Ed', look: LOOK});
  expect(r.ok).toBe(false);
  expect(r.error).toMatch(/solstice/);
  // a wrong card still hears about the card first
  const wrong = await rpc(request, 'wb_join', {email: newEmail(), card: 'nope', name: 'Nope', look: LOOK});
  expect(wrong.error).toMatch(/card does not match/);
});

test('a wizard with a spell comes and goes while the doors are shut', async ({request}) => {
  const w = await makeWizard(request, 'Founding Fern');
  await closeDoors();
  const me = await call(request, 'wb_me', {spell: w.spell});
  expect(me.name).toBe('Founding Fern');
  await call(request, 'wb_world', {spell: w.spell});
});

test("the founder's key makes wizards early; a wrong key does not", async ({request}) => {
  await closeDoors(); await setFounderKey();
  expect((await call(request, 'wb_gate', {early: FOUNDER_KEY})).early).toBe(true);
  expect((await call(request, 'wb_gate', {early: 'guess'})).early).toBe(false);
  expect((await call(request, 'wb_gate', {early: FOUNDER_KEY})).open).toBe(false);   // the doors themselves stay shut
  const w = await call(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Early Ember', look: LOOK, early: FOUNDER_KEY});
  expect(w.spell.split(' ')).toHaveLength(4);
  const r = await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Guessing Gus', look: LOOK, early: 'guess'});
  expect(r.error).toMatch(/solstice/);
});

test('with no key set, an empty key opens nothing', async ({request}) => {
  await closeDoors();
  expect((await call(request, 'wb_gate', {early: ''})).early).toBe(false);
  expect((await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Blank Bo', look: LOOK, early: ''})).error).toMatch(/solstice/);
});

test('key guesses are limited per address', async ({request}) => {
  await closeDoors(); await setFounderKey();
  for (let i = 0; i < 60; i++) await call(request, 'wb_gate', {early: 'guess ' + i}, '10.77.0.1');
  expect((await call(request, 'wb_gate', {early: FOUNDER_KEY}, '10.77.0.1')).early).toBe(false);
  expect((await call(request, 'wb_gate', {early: FOUNDER_KEY}, '10.77.0.2')).early).toBe(true);
});

test('the doors open by themselves at the set time', async ({request}) => {
  await closeDoors('-1 minute');
  expect((await call(request, 'wb_gate')).open).toBe(true);
  await makeWizard(request, 'Solstice Sol');
});
