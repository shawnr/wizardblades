// The daily bundle: Big Bad alerts and paper dragon notes wait in wb.mailbag, and each wizard
// gets at most one email a day (Pacific) carrying all of it. Mail they ask for goes straight out.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.mailbag'); await sql('delete from wb.outbox'); });
test.afterAll(async () => { await sql('delete from wb.mailbag'); await sql('delete from wb.outbox'); });

async function subscriber(request, email, level = 'letters'){
  const w = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: w.spell, email, level});
  const [{token}] = await sql('select token from wb.emails where wizard_id = $1', [w.id]);
  await call(request, 'wb_email_token', {token, confirm: true});
  return {...w, token};
}
// a time today, Pacific
const today = hour => `(date_trunc('day', now() at time zone 'America/Los_Angeles') + interval '${hour} hours') at time zone 'America/Los_Angeles'`;
// the bag's items count as queued and ready by then (they were queued "now", which may be later than that hour;
// a one-hour warning queued more than an hour before the bundle is dropped, so it must not look older than it is)
const build = async (hour = 12) => {
  await sql(`update wb.mailbag set ready_at = least(ready_at, ${today(hour)}), created_at = case when created_at > now() - interval '1 minute' then ${today(hour)} else created_at end where ready_at <= now()`);
  return (await sql(`select wb.build_digests(${today(hour)}) n`))[0].n;
};
const alert = (kind, subject, body) => sql('select wb.send_alert($1, $2, $3)', [kind, subject, body]);
const dragon = (request, from, to) => call(request, 'wb_post', {spell: from.spell, courier: 'dragon', heading: 'Hi', body: '', signature: '', to_id: to.id});
const digests = email => sql(`select subject, body from wb.outbox where kind = 'digest' and to_email = $1 order by id`, [email]);
const bag = w => sql('select kind from wb.mailbag where wizard_id = $1', [w.id]);

test('everything waiting goes out in one email, the one-hour warning first', async ({request}) => {
  const w = await subscriber(request, 'bundle@example.com'), pal = await makeWizard(request);
  await alert('forecast', 'EMERGENCY WIZARD BROADCAST: Soup forecast', 'The soup is coming.');
  await alert('hour', 'ONE HOUR WARNING: Soup', 'The soup is close.');
  await dragon(request, pal, w); await dragon(request, pal, w);
  expect(await build()).toBeGreaterThanOrEqual(1);
  const [m, ...more] = await digests('bundle@example.com');
  expect(more).toHaveLength(0);
  expect(m.subject).toBe('ONE HOUR WARNING: Soup (and 2 more)');
  expect(m.body).toMatch(/^The crows bring 3 messages today\./);
  expect(m.body.indexOf('The soup is close.')).toBeLessThan(m.body.indexOf('The soup is coming.'));
  expect(m.body).toContain('~~~ 2 paper dragons have landed on your tower ~~~');
  expect(m.body).toContain('2 sealed letters are waiting for you at your tower.');
  expect(m.body).toContain(`mail.html?t=${w.token}`);
  expect(m.body).toContain('at most once a day');
  expect(await bag(w)).toHaveLength(0);
});

test('one thing waiting reads as a plain email', async ({request}) => {
  await subscriber(request, 'single@example.com', 'bigbad');
  await alert('result', 'ALL CLEAR: Soup', 'The soup has gone home.');
  await build();
  const [m] = await digests('single@example.com');
  expect(m.subject).toBe('ALL CLEAR: Soup');
  expect(m.body).toMatch(/^The soup has gone home\./);
});

test('at most one a day: later mail waits for the next day', async ({request}) => {
  const w = await subscriber(request, 'daily@example.com');
  await alert('forecast', 'First', 'one');
  await build();
  await alert('result', 'Second', 'two');
  await build(15);
  expect(await digests('daily@example.com')).toHaveLength(1);
  expect(await bag(w)).toHaveLength(1);
  // the day turns over
  await sql(`update wb.outbox set created_at = now() - interval '1 day' where to_email = 'daily@example.com'`);
  await build();
  const got = await digests('daily@example.com');
  expect(got.map(m => m.subject)).toEqual(['First', 'Second']);
});

test('the crows sleep at night, except for a one-hour warning', async ({request}) => {
  const w = await subscriber(request, 'night@example.com', 'bigbad');
  await alert('result', 'ALL CLEAR: Crows', 'The crows left.');
  await build(2); await build(23);
  expect(await digests('night@example.com')).toHaveLength(0);
  expect(await bag(w)).toHaveLength(1);
  await alert('hour', 'ONE HOUR WARNING: Moths', 'Moths at dawn.');
  await build(4);
  const [m] = await digests('night@example.com');
  expect(m.subject).toBe('ONE HOUR WARNING: Moths (and 1 more)');
  expect(m.body).toContain('The crows left.');
});

test('mail a wizard asked for does not use up the day', async ({request}) => {
  await subscriber(request, 'asked@example.com');   // its confirm crow is in the outbox already
  expect(await sql(`select 1 from wb.outbox where to_email = 'asked@example.com' and kind = 'confirm'`)).toHaveLength(1);
  await alert('forecast', 'Forecast', 'soon');
  await build();
  expect(await digests('asked@example.com')).toHaveLength(1);
});

test('stopped mail, stopped letters and stale notes are thrown out', async ({request}) => {
  const quiet = await subscriber(request, 'stopped@example.com');
  const nolet = await subscriber(request, 'noletters@example.com');
  const stale = await subscriber(request, 'stale@example.com');
  const pal = await makeWizard(request);
  await dragon(request, pal, quiet); await dragon(request, pal, nolet); await dragon(request, pal, stale);
  await call(request, 'wb_email_token', {token: quiet.token, level: 'none'});
  await call(request, 'wb_email_token', {token: nolet.token, level: 'bigbad'});
  await sql(`update wb.mailbag set created_at = now() - interval '4 days' where wizard_id = $1`, [stale.id]);
  await build();
  for (const w of [quiet, nolet, stale]) expect(await bag(w)).toHaveLength(0);
  expect(await sql(`select 1 from wb.outbox where kind = 'digest'`)).toHaveLength(0);
});

test('every crow run bundles before it sends', async ({request}) => {
  await subscriber(request, 'run@example.com', 'bigbad');
  await sql(`delete from wb.outbox`);
  await alert('hour', 'ONE HOUR WARNING: Bees', 'Bees.');   // urgent, so it goes whatever the hour
  await sql('set role service_role');
  let got;
  try { got = await sql('select to_email, kind from public.wb_outbox_take(95)'); } finally { await sql('reset role'); }
  expect(got.filter(m => m.to_email === 'run@example.com')).toEqual([{to_email: 'run@example.com', kind: 'digest'}]);
});
