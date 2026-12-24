// The Emergency Wizard Broadcast System: Big Bad alerts by email. The forecast, a one-hour
// warning and the result, each sent once, only to confirmed wizards who asked for that alert.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.bigbads'); await sql('delete from wb.invasions');

  await sql('delete from wb.mailbag');
});
test.afterAll(async () => { await sql('delete from wb.bigbads'); await sql('delete from wb.mailbag'); });

async function subscriber(request, email, alerts){
  const w = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: w.spell, email, level: 'bigbad', ...(alerts ? {alerts} : {})});
  const [{token}] = await sql('select token from wb.emails where wizard_id = $1', [w.id]);
  await call(request, 'wb_email_token', {token, confirm: true});
  return w;
}
// alerts wait in the mailbag for the daily bundle (digest.spec.js)
const alerts = email => sql(`select b.subject, b.body, b.urgent from wb.mailbag b join wb.emails e using (wizard_id) where b.kind = 'alert' and e.email = $1 order by b.id`, [email]);
const tick = () => sql('select wb.invasion_tick(true)');

test('the forecast goes out once, to confirmed wizards who asked for it', async ({request}) => {
  const a = await subscriber(request, 'siren@example.com');
  await subscriber(request, 'quiet@example.com', ['result']);
  const n = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: n.spell, email: 'unconfirmed@example.com', level: 'bigbad'});
  await tick(); await tick();
  const got = await alerts('siren@example.com');
  expect(got).toHaveLength(1);
  expect(got[0].subject).toMatch(/^EMERGENCY WIZARD BROADCAST: .+ forecast$/);
  expect(got[0].body).toContain('*** EMERGENCY WIZARD BROADCAST SYSTEM ***');
  expect(got[0].body).toContain('THIS IS NOT A DRILL.');
  expect(got[0].body).toMatch(/Pacific/);
  expect(await alerts('quiet@example.com')).toHaveLength(0);
  expect(await alerts('unconfirmed@example.com')).toHaveLength(0);
  void a;
});

test('a one-hour warning, then the result', async ({request}) => {
  await subscriber(request, 'warned@example.com');
  await tick();
  await sql(`update wb.bigbads set arrives_at = now() + interval '50 minutes' where outcome is null`);
  await tick(); await tick();
  let got = await alerts('warned@example.com');
  expect(got.map(m => m.subject.split(':')[0])).toEqual(['EMERGENCY WIZARD BROADCAST', 'ONE HOUR WARNING']);
  expect(got[1].body).toContain('The siege lasts 15 minutes. Its heralds turn up first, and the Big Bad itself lands 5 minutes in');
  expect(got.map(m => m.urgent)).toEqual([false, true]);   // only the warning may wake the crows at night
  // the siege comes and goes
  await sql(`update wb.bigbads set arrives_at = now() - interval '16 minutes' where outcome is null`);
  await tick(); await tick();
  got = await alerts('warned@example.com');
  expect(got).toHaveLength(4);   // the result, and the next Big Bad's forecast
  const result = got.find(m => /^(ALL CLEAR|STAND DOWN|CLEAN-UP)/.test(m.subject));
  expect(result).toBeTruthy();
  expect(result.body).toContain('replay');
});

test('a Big Bad forecast less than an hour out skips straight to the warning; drills never alert', async ({request}) => {
  await subscriber(request, 'late@example.com');
  await sql(`select wb.schedule_bigbad()`);
  await sql(`update wb.bigbads set arrives_at = now() + interval '30 minutes', drill_by = (select id from wb.wizards limit 1) where outcome is null`);
  await tick();
  expect(await alerts('late@example.com')).toHaveLength(0);
  await sql(`update wb.bigbads set drill_by = null where outcome is null`);
  await tick();
  const got = await alerts('late@example.com');
  expect(got).toHaveLength(1);
  expect(got[0].subject).toMatch(/^ONE HOUR WARNING/);
});

test('choosing alerts in Settings', async ({request}) => {
  const w = await makeWizard(request);
  const r = await call(request, 'wb_email_set', {spell: w.spell, email: 'choosy@example.com', level: 'letters', alerts: ['hour']});
  expect(r.alerts).toEqual(['hour']);
  expect((await call(request, 'wb_me', {spell: w.spell})).email.alerts).toEqual(['hour']);
  const r2 = await call(request, 'wb_email_set', {spell: w.spell, email: 'choosy@example.com', level: 'letters'});
  expect(r2.alerts).toEqual(['hour']);   // left alone when not given
});
