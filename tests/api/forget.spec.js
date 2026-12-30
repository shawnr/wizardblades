// Starting over: a wizard leaves the Reaches for good.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

test('the name must be typed to confirm', async ({request}) => {
  const w = await makeWizard(request, 'Careful Clem');
  expect((await rpc(request, 'wb_forget', {spell: w.spell, name: 'Careless Clem'})).error).toMatch(/Type your wizard's name/);
  expect((await call(request, 'wb_me', {spell: w.spell})).name).toBe('Careful Clem');
});

test('leaving frees the plot, ends the spell, keeps posts, drops letters', async ({request}) => {
  const w = await makeWizard(request, 'Wandering Wren'), friend = await makeWizard(request, 'Friend Fig');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await call(request, 'wb_email_set', {spell: w.spell, email: 'wren@example.com', level: 'bigbad'});
  const post = await call(request, 'wb_post', {spell: w.spell, courier: 'raven', heading: 'Farewell notice', body: '', signature: 'W'});
  await call(request, 'wb_post', {spell: friend.spell, courier: 'dragon', heading: 'For Wren', body: '', signature: 'F', to_id: w.id});

  expect(await call(request, 'wb_forget', {spell: w.spell, name: '  wandering WREN '})).toEqual({ok: true});

  expect((await rpc(request, 'wb_me', {spell: w.spell})).error).toMatch(/opens no door/);
  expect(await sql('select 1 from wb.emails where email = $1', ['wren@example.com'])).toEqual([]);
  expect(await sql(`select 1 from wb.posts where heading = 'For Wren'`)).toEqual([]);
  const world = await call(request, 'wb_world', {spell: friend.spell});
  expect(world.towers).toEqual([]);
  expect(world.posts.find(p => p.id === post.id).signature).toBe('W');
  // anywhere in the Chronicle: asking for the world can also announce the next Big Bad, just above it
  expect(world.chronicle.map(c => c.text).join('\n')).toContain('Wandering Wren packed a small bag');
  // the plot is free again
  await call(request, 'wb_place', {spell: friend.spell, x: 800, y: 470});
});
