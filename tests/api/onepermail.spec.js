// One wizard per email: making a wizard takes an address, the address gets a confirm crow,
// and each address holds econ.wizards_per_email wizards (case, +tags and Gmail dots fold
// together). Start over frees it; the founder's bench can let one address make one more,
// and the founder's key skips the cap.
import { test, expect } from '@playwright/test';
import { rpc, call, CARD, LOOK, sql, resetLimits, setFounderKey, FOUNDER_KEY, makeWizard, newEmail } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(() => resetLimits());
test.afterAll(() => sql(`delete from wb.config where key = 'early_hash'`));

const join = (request, name, email, extra = {}) => rpc(request, 'wb_join', {card: CARD, name, look: LOOK, email, ...extra});
const tag = () => newEmail().split('@')[0];

test('every wizard needs an email, and it must look like one', async ({request}) => {
  expect((await join(request, 'No Mail Mo')).error).toMatch(/needs an email/);
  expect((await join(request, 'No Mail Mo', '   ')).error).toMatch(/needs an email/);
  expect((await join(request, 'Bad Mail Bo', 'not-an-address')).error).toMatch(/does not look like an email/);
});

test('the address is stored unconfirmed and a confirm crow goes out', async ({request}) => {
  const addr = `${tag()}@Example.TEST`;
  const w = (await join(request, 'Crowed Cass', '  ' + addr)).body;
  const [e] = await sql('select email, confirmed, level, token from wb.emails where wizard_id = $1', [w.id]);
  expect(e).toMatchObject({email: addr.toLowerCase(), confirmed: false, level: 'bigbad'});
  const [o] = await sql(`select subject, body from wb.outbox where to_email = $1 and kind = 'confirm'`, [addr.toLowerCase()]);
  expect(o.subject).toBe('Confirm your crow');
  expect(o.body).toContain(`mail.html?t=${e.token}&confirm=1`);
  const me = await call(request, 'wb_me', {spell: w.spell});
  expect(me.email).toMatchObject({address: addr.toLowerCase(), confirmed: false});
});

test('an address holds one wizard; case, +tags and Gmail dots count as the same address', async ({request}) => {
  const [cap] = await sql(`select (value->>'wizards_per_email')::int n from wb.config where key = 'econ'`);
  expect(cap.n).toBe(1);
  const t = tag();
  expect((await join(request, 'First Fay', `${t}@gmail.com`)).ok).toBe(true);
  for (const again of [`${t.toUpperCase()}@GMAIL.com`, `${t}+alt@gmail.com`, `${t.slice(0, 3)}.${t.slice(3)}@googlemail.com`]){
    expect((await join(request, 'Second Fay', again)).error).toMatch(/already has a wizard/);
  }
  // dots count only for Gmail; elsewhere they make a different address
  const o = tag();
  expect((await join(request, 'Dot One', `${o}@example.test`)).ok).toBe(true);
  expect((await join(request, 'Dot Two', `${o.slice(0, 3)}.${o.slice(3)}@example.test`)).ok).toBe(true);
  expect((await join(request, 'Tag Two', `${o}+x@example.test`)).error).toMatch(/already has a wizard/);
});

test('Start over frees the address for a new wizard', async ({request}) => {
  const addr = newEmail();
  const w = (await join(request, 'Leaving Lou', addr)).body;
  expect((await join(request, 'Next Lou', addr)).error).toMatch(/already has a wizard/);
  await call(request, 'wb_forget', {spell: w.spell, name: 'Leaving Lou'});
  expect((await join(request, 'Next Lou', addr)).ok).toBe(true);
});

test('Settings will not move a wizard onto an address that is already taken', async ({request}) => {
  const a = await makeWizard(request, 'Holder Hal');
  const b = await makeWizard(request, 'Mover Max');
  const [ae] = await sql('select email from wb.emails where wizard_id = $1', [a.id]);
  const r = await rpc(request, 'wb_email_set', {spell: b.spell, email: ae.email.replace('@', '+x@'), level: 'bigbad'});
  expect(r.error).toMatch(/already belongs to another wizard/);
  // keeping your own address and changing the level is fine
  const [be] = await sql('select email from wb.emails where wizard_id = $1', [b.id]);
  expect((await call(request, 'wb_email_set', {spell: b.spell, email: be.email, level: 'letters'})).level).toBe('letters');
  // and so is a fresh address
  expect((await call(request, 'wb_email_set', {spell: b.spell, email: newEmail(), level: 'bigbad'})).confirmed).toBe(false);
});

test('the founder can let one address make one more, and the founder\'s key skips the cap', async ({request}) => {
  await setFounderKey();
  const f = await makeWizard(request, 'Founding Fern');
  const addr = newEmail();
  expect((await join(request, 'Twin One', addr)).ok).toBe(true);
  expect((await join(request, 'Twin Two', addr)).error).toMatch(/already has a wizard/);
  const bad = await rpc(request, 'wb_founder', {spell: f.spell, early: FOUNDER_KEY, act: 'one_more', words: 'nope'});
  expect(bad.error).toMatch(/does not look like an email/);
  const r = await call(request, 'wb_founder', {spell: f.spell, early: FOUNDER_KEY, act: 'one_more', words: addr.toUpperCase()});
  expect(r.said).toBe(`${addr} may now hold 2 wizards.`);
  expect((await join(request, 'Twin Two', addr)).ok).toBe(true);
  expect((await join(request, 'Twin Three', addr)).error).toMatch(/already has a wizard/);
  // only the real key opens the lever
  expect((await rpc(request, 'wb_founder', {spell: f.spell, early: 'wrong', act: 'one_more', words: addr})).error).toMatch(/Only the founder/);
  // the founder's own key makes as many as testing needs, and the crow counts them
  await sql(`insert into wb.config (key, value) values ('founder_email', '"bench@example.test"') on conflict (key) do update set value = excluded.value`);
  expect((await join(request, 'Twin Three', addr, {early: FOUNDER_KEY})).ok).toBe(true);
  const [c] = await sql(`select body from wb.outbox where kind = 'founder' and subject like '%Twin Three%'`);
  expect(c.body).toContain(`Their address: ${addr} (wizard number 3 on this address)`);
  await sql(`delete from wb.config where key = 'founder_email'`);
});
