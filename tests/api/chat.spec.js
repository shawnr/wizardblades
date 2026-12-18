// Siege chat: open an hour before the Big Bad until an hour after the siege,
// filtered like the Notice Board, and swept away when the window closes.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.afterAll(async () => { await sql('delete from wb.bigbads'); await sql('delete from wb.invasions'); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');
  await sql(`update wb.config set value = 'true' where key = 'towers_open'`);
});
async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await call(request, 'wb_tower', {spell: w.spell});   // the Big Bad goes on the calendar
  return w;
}
const comesIn = m => sql(`update wb.bigbads set arrives_at = now() + make_interval(secs => $1 * 60) where outcome is null`, [m]);
const chat = (request, w, args = {}) => call(request, 'wb_chat', {spell: w.spell, ...args});

test('closed until an hour before; then wizards talk, and only new lines come back', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  let c = await chat(request, a);
  expect(c.open).toBe(false);
  expect(c.opens_at).toBeTruthy();
  const early = await rpc(request, 'wb_chat', {spell: a.spell, say: 'hello?'});
  expect(early.error).toContain('opens an hour before');
  await comesIn(50);
  c = await chat(request, a, {say: '  Bring biscuits.  '});
  expect(c.open).toBe(true);
  expect(c.messages.map(m => [m.name, m.text])).toEqual([[a.name, 'Bring biscuits.']]);
  c = await chat(request, b, {say: 'On my way!'});
  expect(c.messages).toHaveLength(2);
  const since = c.messages[0].id;
  c = await chat(request, a, {since});
  expect(c.messages.map(m => m.text)).toEqual(['On my way!']);
});

test('the word filter and a speed limit apply', async ({request}) => {
  const a = await towerFor(request);
  await comesIn(10);
  await sql(`select wb.block_word('grumblesnatch')`);   // a made-up bad word
  const r0 = await rpc(request, 'wb_chat', {spell: a.spell, say: 'you grumblesnatch'});
  expect(r0.error).toContain('declined');
  for (let i = 0; i < 20; i++) await chat(request, a, {say: `wave ${i}`});
  const r = await rpc(request, 'wb_chat', {spell: a.spell, say: 'one more'});
  expect(r.error).toContain('Catch your breath');
});

test('open for an hour after the siege, then swept away', async ({request}) => {
  const a = await towerFor(request);
  await sql(`update wb.bigbads set arrives_at = now() - interval '70 minutes' where outcome is null`);
  let c = await chat(request, a, {say: 'Good siege, everyone.'});
  expect(c.open).toBe(true);
  const [{id}] = await sql('select bigbad_id as id from wb.siege_chat limit 1');
  await sql(`update wb.bigbads set arrives_at = now() - interval '76 minutes' where id = $1`, [id]);
  await call(request, 'wb_tower', {spell: a.spell});
  expect((await sql('select count(*)::int as n from wb.siege_chat where bigbad_id = $1', [id]))[0].n).toBe(0);
});
