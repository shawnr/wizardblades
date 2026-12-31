// Shawn's answers on the Dec 20 review: a second crow for the one-hour Big Bad warning, a one-level Long Spyglass
// and the visit days a floor needs for level 5.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, freeSpot, clearTowers } from '../helpers.js';
// towers another file left standing could be on the plots used here
test.beforeAll(clearTowers);

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); });

const today = hour => `(date_trunc('day', now() at time zone 'America/Los_Angeles') + interval '${hour} hours') at time zone 'America/Los_Angeles'`;

test('once the day\'s bundle has gone, the one-hour warning flies on its own and the rest still waits', async ({request}) => {
  await sql('delete from wb.mailbag'); await sql('delete from wb.outbox');
  const w = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: w.spell, email: 'twice@example.com', level: 'letters'});
  const [{token}] = await sql('select token from wb.emails where wizard_id = $1', [w.id]);
  await call(request, 'wb_email_token', {token, confirm: true});
  await sql(`insert into wb.outbox (to_email, subject, body, kind, created_at) values ('twice@example.com', 'This morning', 'x', 'digest', ${today(9)})`);
  await sql('select wb.send_alert($1, $2, $3)', ['result', 'ALL CLEAR: Crows', 'The crows left.']);
  await sql('select wb.send_alert($1, $2, $3)', ['hour', 'ONE HOUR WARNING: Soup', 'The soup is close.']);
  await sql(`update wb.mailbag set ready_at = ${today(12)}, created_at = ${today(12)}`);
  await sql(`select wb.build_digests(${today(12)})`);
  const sent = await sql(`select subject, body, kind from wb.outbox where to_email = 'twice@example.com' order by id`);
  expect(sent.map(m => m.kind).filter(k => k !== 'confirm')).toEqual(['digest', 'warning']);
  const warn = sent.find(m => m.kind === 'warning');
  expect(warn.subject).toBe('ONE HOUR WARNING: Soup');
  expect(warn.body).not.toContain('The crows left.');
  expect(warn.body).toContain('worth a second trip');
  expect((await sql('select kind from wb.mailbag where wizard_id = $1', [w.id])).map(r => r.kind)).toEqual(['alert']);
  // the warning does not count as the day's bundle: nothing else goes until tomorrow either way
  await sql(`select wb.build_digests(${today(13)})`);
  expect(await sql(`select 1 from wb.outbox where to_email = 'twice@example.com' and kind in ('digest', 'warning')`)).toHaveLength(2);
  await sql('delete from wb.mailbag'); await sql('delete from wb.outbox');
});

test('the Long Spyglass is one level, and sees a band the moment it sets out', async ({request}) => {
  const w = await towerFor(request), other = await towerFor(request);
  const [{max, does}] = await sql(`select max, does from wb.upgrades where key = 'spyglass'`);
  expect(max).toBe(1);
  expect(does).toMatch(/as soon as it sets out/);
  await sql('delete from wb.invasions');
  // a band set out long before its warning still shows to a tower with the Spyglass
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() + interval '5 hours', now() + interval '6 hours', array[$1::uuid], 0, 0)`, [other.id]);
  await sql(`update wb.towers set levels = '{"spyglass": 1}', lore = 100000 where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'library') on conflict do nothing`, [w.id]);
  expect((await call(request, 'wb_tower', {spell: w.spell})).attacks).toHaveLength(1);
  expect((await rpc(request, 'wb_act', {spell: w.spell, act: 'research', kind: 'spyglass'})).error).toMatch(/as good as it gets/);
  await sql('delete from wb.invasions');
});

test('a floor reaches level 5 after the visit days the rules say', async () => {
  const [{n, at, before}] = await sql(`select (wb.rules()->>'level5_days')::int n, wb.level_for((wb.rules()->>'level5_days')::int) at,
                                              wb.level_for((wb.rules()->>'level5_days')::int - 1) before`);
  expect(n).toBe(13);
  expect(at).toBe(5);
  expect(before).toBe(4);
});
