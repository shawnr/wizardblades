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

test('every tower keeps a garden: neighbours stand plot_gap apart, and the map is told the gap', async ({request}) => {
  const a = await makeWizard(request, 'Alder'), b = await makeWizard(request, 'Birch');
  const gap = Number((await sql(`select value #>> '{}' as v from wb.config where key = 'plot_gap'`))[0].v);
  expect(gap).toBe(120);
  await call(request, 'wb_place', {spell: a.spell, x: 700, y: 500});
  expect((await rpc(request, 'wb_place', {spell: b.spell, x: 700 + gap - 20, y: 510})).error).toMatch(/Too close to Alder/);
  await call(request, 'wb_place', {spell: b.spell, x: 700 + gap, y: 500});   // exactly the gap away is fine
  expect((await call(request, 'wb_world', {spell: b.spell})).plot_gap).toBe(gap);
});

test('placing needs a real spell', async ({request}) => {
  expect((await rpc(request, 'wb_place', {spell: 'who goes there', x: 800, y: 470})).error).toMatch(/opens no door/);
});

test('the patches kept for public works take no new towers, and the map is told where they are', async ({request}) => {
  const w = await makeWizard(request), {held} = await call(request, 'wb_world', {spell: w.spell});
  expect(held).toHaveLength(2);
  for (const h of held) expect((await rpc(request, 'wb_place', {spell: w.spell, x: h.x, y: h.y + 20})).error).toMatch(/kept for everyone/);
  const h = held[0];
  await call(request, 'wb_place', {spell: w.spell, x: h.x, y: h.y + h.r});   // right at the edge is fine
});

test('a tower already standing on a kept patch stays put', async ({request}) => {
  const w = await makeWizard(request);
  await sql('insert into wb.towers (wizard_id, x, y) values ($1, 640, 300)', [w.id]);
  expect((await call(request, 'wb_me', {spell: w.spell})).tower).toEqual({x: 640, y: 300});
});
