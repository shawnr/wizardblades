// Claiming a plot on the island.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

test('a tower can be placed once, and then does not move', async ({request}) => {
  const w = await makeWizard(request);
  expect(await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470})).toEqual({x: 800, y: 470});
  expect((await rpc(request, 'wb_place', {spell: w.spell, x: 500, y: 500})).error).toMatch(/already rooted/);
  const me = await call(request, 'wb_me', {spell: w.spell});
  expect(me.tower).toEqual({x: 800, y: 470});
  const chron = await sql(`select text from wb.chronicle where kind = 'place' order by id desc limit 1`);
  expect(chron[0].text).toContain(w.name);
});

test('the sea and the mountains are off limits', async ({request}) => {
  const w = await makeWizard(request);
  expect((await rpc(request, 'wb_place', {spell: w.spell, x: 50, y: 50})).error).toMatch(/in the sea/);
  expect((await rpc(request, 'wb_place', {spell: w.spell, x: 1500, y: 470})).error).toMatch(/in the sea/);
  expect((await rpc(request, 'wb_place', {spell: w.spell, x: 800, y: 200})).error).toMatch(/mountains are taken/);
});

test('every tower keeps a garden: neighbours must be 120 apart', async ({request}) => {
  const a = await makeWizard(request, 'Alder'), b = await makeWizard(request, 'Birch');
  await call(request, 'wb_place', {spell: a.spell, x: 700, y: 500});
  expect((await rpc(request, 'wb_place', {spell: b.spell, x: 760, y: 540})).error).toMatch(/Too close to Alder/);
  await call(request, 'wb_place', {spell: b.spell, x: 820, y: 500});   // exactly 120 away is fine
});

test('placing needs a real spell', async ({request}) => {
  expect((await rpc(request, 'wb_place', {spell: 'who goes there', x: 800, y: 470})).error).toMatch(/opens no door/);
});
