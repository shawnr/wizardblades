// Email: double opt-in, levels, the links in emails, lost spells.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, newIp } from '../helpers.js';

test.beforeEach(() => resetLimits());
const outbox = (email, kind) => sql('select * from wb.outbox where to_email = $1 and kind = $2 order by id', [email, kind]);
const tokenFor = async id => (await sql('select token from wb.emails where wizard_id = $1', [id]))[0].token;

test('setting an email queues a confirmation crow', async ({request}) => {
  const w = await makeWizard(request, 'Owlish');
  const r = await call(request, 'wb_email_set', {spell: w.spell, email: '  Crow@Example.COM ', level: 'bigbad'});
  expect(r).toEqual({address: 'crow@example.com', level: 'bigbad', confirmed: false, alerts: ['forecast', 'hour', 'result']});
  const [m] = await outbox('crow@example.com', 'confirm');
  expect(m.subject).toBe('Confirm your crow');
  expect(m.body).toContain('Owlish');
  expect(m.body).toContain(`mail.html?t=${await tokenFor(w.id)}&confirm=1`);
  expect((await call(request, 'wb_me', {spell: w.spell})).email).toEqual(r);
});

test('bad addresses and levels are refused', async ({request}) => {
  const w = await makeWizard(request);
  for (const email of ['nope', 'a@b', 'a b@c.d', 'x'.repeat(200) + '@a.bc']){
    expect((await rpc(request, 'wb_email_set', {spell: w.spell, email, level: 'bigbad'})).error, email).toMatch(/does not look like an email/);
  }
  expect((await rpc(request, 'wb_email_set', {spell: w.spell, email: 'a@b.cd', level: 'all'})).error).toMatch(/Unknown mail level/);
  expect((await rpc(request, 'wb_email_set', {spell: w.spell, email: 'a@b.cd', level: 'gazette'})).error).toMatch(/Unknown mail level/);   // the Gazette is gone
  expect((await rpc(request, 'wb_email_set', {spell: w.spell, email: 'a@b.cd', level: 'bigbad', alerts: ['sirens']})).error).toMatch(/Unknown alert/);
});

test('changing only the level keeps confirmation; a new address resets it', async ({request}) => {
  const w = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: w.spell, email: 'keep@example.com', level: 'bigbad'});
  const t1 = await tokenFor(w.id);
  await call(request, 'wb_email_token', {token: t1, confirm: true});
  expect((await call(request, 'wb_email_set', {spell: w.spell, email: 'keep@example.com', level: 'letters'})).confirmed).toBe(true);
  expect(await outbox('keep@example.com', 'confirm')).toHaveLength(1);
  expect((await call(request, 'wb_email_set', {spell: w.spell, email: 'new@example.com', level: 'letters'})).confirmed).toBe(false);
  expect(await tokenFor(w.id)).not.toBe(t1);    // old links stop working
  expect((await rpc(request, 'wb_email_token', {token: t1})).error).toMatch(/crow has flown/);
});

test('email links confirm, change level and stop mail without a spell', async ({request}) => {
  const w = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: w.spell, email: 'link@example.com', level: 'bigbad'});
  const token = await tokenFor(w.id);
  expect(await call(request, 'wb_email_token', {token})).toEqual({address: 'link@example.com', level: 'bigbad', confirmed: false, alerts: ['forecast', 'hour', 'result']});
  expect((await call(request, 'wb_email_token', {token, confirm: true})).confirmed).toBe(true);
  expect((await call(request, 'wb_email_token', {token, level: 'none'})).level).toBe('none');
  expect((await rpc(request, 'wb_email_token', {token, level: 'loud'})).error).toMatch(/Unknown mail level/);
  expect((await rpc(request, 'wb_email_token', {token: 'made-up'})).error).toMatch(/crow has flown/);
});

test('the crows rest after 5 address changes an hour', async ({request}) => {
  const w = await makeWizard(request);
  for (let i = 0; i < 5; i++) await call(request, 'wb_email_set', {spell: w.spell, email: `n${i}@example.com`, level: 'bigbad'});
  expect((await rpc(request, 'wb_email_set', {spell: w.spell, email: 'n9@example.com', level: 'bigbad'})).error).toMatch(/crows need a rest/);
});

test('a paper dragon puts a note in the mailbag only at the letters level, confirmed', async ({request}) => {
  const a = await makeWizard(request), b = await makeWizard(request);
  const send = () => call(request, 'wb_post', {spell: a.spell, courier: 'dragon', heading: 'Hi', body: '', signature: '', to_id: b.id});
  const bag = () => sql(`select kind from wb.mailbag where wizard_id = $1`, [b.id]);
  await call(request, 'wb_email_set', {spell: b.spell, email: 'dragon@example.com', level: 'letters'});
  await send();
  expect(await bag()).toHaveLength(0);                                       // not confirmed yet
  await call(request, 'wb_email_token', {token: await tokenFor(b.id), confirm: true});
  await send(); await send();
  expect(await bag()).toEqual([{kind: 'letter'}, {kind: 'letter'}]);         // bundled later (digest.spec.js)
  expect(await outbox('dragon@example.com', 'letter')).toHaveLength(0);       // never straight to the outbox
  await sql(`delete from wb.mailbag where wizard_id = $1`, [b.id]);
  await call(request, 'wb_email_token', {token: await tokenFor(b.id), level: 'bigbad'});
  await send();
  expect(await bag()).toHaveLength(0);                                       // wrong level
});

test('a lost spell can be replaced through a confirmed email, once', async ({request}) => {
  const w = await makeWizard(request, 'Forgetful');
  await call(request, 'wb_email_set', {spell: w.spell, email: 'lost@example.com', level: 'bigbad'});
  // unconfirmed address: same answer, no crow
  expect(await call(request, 'wb_lost_spell', {email: 'lost@example.com'}, newIp())).toEqual({ok: true});
  expect(await outbox('lost@example.com', 'lost')).toHaveLength(0);
  await call(request, 'wb_email_token', {token: await tokenFor(w.id), confirm: true});
  // unknown address: same answer too, so nobody can probe for members
  expect(await call(request, 'wb_lost_spell', {email: 'stranger@example.com'}, newIp())).toEqual({ok: true});
  await call(request, 'wb_lost_spell', {email: ' LOST@example.com '}, newIp());
  await call(request, 'wb_lost_spell', {email: 'lost@example.com'}, newIp());    // second ask within the hour: no second crow
  const mails = await outbox('lost@example.com', 'lost');
  expect(mails).toHaveLength(1);
  const token = mails[0].body.match(/rekey=([0-9a-f]+)/)[1];
  const r = await call(request, 'wb_rekey', {token});
  expect(r.spell.split(' ')).toHaveLength(4);
  expect((await call(request, 'wb_me', {spell: r.spell})).name).toBe('Forgetful');
  expect((await rpc(request, 'wb_me', {spell: w.spell})).error).toMatch(/opens no door/);    // old spell is dead
  expect((await rpc(request, 'wb_rekey', {token})).error).toMatch(/expired or was already used/);
});

test('one address with two wizards gets a link for each', async ({request}) => {
  // one wizard per address, unless the founder lets an address hold more
  await sql(`update wb.config set value = value || '{"twins@example.com": 2}' where key = 'email_caps'`);
  const a = await makeWizard(request, 'Twinone'), b = await makeWizard(request, 'Twintwo');
  for (const w of [a, b]){
    await call(request, 'wb_email_set', {spell: w.spell, email: 'twins@example.com', level: 'bigbad'});
    await call(request, 'wb_email_token', {token: await tokenFor(w.id), confirm: true});
  }
  await call(request, 'wb_lost_spell', {email: 'twins@example.com'}, newIp());
  const [m] = await outbox('twins@example.com', 'lost');
  expect(m.subject).toBe('New Spells of Return');
  expect(m.body).toContain('Twinone');
  expect(m.body).toContain('Twintwo');
  const tokens = [...m.body.matchAll(/rekey=([0-9a-f]+)/g)].map(x => x[1]);
  expect(tokens).toHaveLength(2);
  // using one link changes only that wizard's spell
  const r = await call(request, 'wb_rekey', {token: tokens[1]});
  expect((await call(request, 'wb_me', {spell: r.spell})).name).toBe('Twintwo');
  expect((await call(request, 'wb_me', {spell: a.spell})).name).toBe('Twinone');
});

test('the leftovers are gone', async () => {
  expect(await sql(`select 1 from pg_proc where proname = 'life_bit'`)).toEqual([]);
  const [{value}] = await sql(`select value from wb.config where key = 'econ'`);
  for (const k of ['invasion_every_hours', 'invasion_warn_hours', 'invasion_jitter', 'decoy', 'hall']) expect(value[k], k).toBeUndefined();
});

test('rekey links expire after a day', async ({request}) => {
  const w = await makeWizard(request);
  const [{token}] = await sql(`insert into wb.rekeys (wizard_id, expires_at) values ($1, now() - interval '1 minute') returning token`, [w.id]);
  expect((await rpc(request, 'wb_rekey', {token})).error).toMatch(/expired/);
});

test('lost-spell requests are limited to 5 an hour per address', async ({request}) => {
  const ip = newIp();
  for (let i = 0; i < 5; i++) await call(request, 'wb_lost_spell', {email: `x${i}@example.com`}, ip);
  expect((await rpc(request, 'wb_lost_spell', {email: 'x@example.com'}, ip)).error).toMatch(/crows need a rest/);
});

test('the mail is carried by crows, not owls', async ({request}) => {
  const w = await makeWizard(request);
  await call(request, 'wb_email_set', {spell: w.spell, email: 'corvid@example.com', level: 'letters'});
  const [m] = await outbox('corvid@example.com', 'confirm');
  expect(m.subject + m.body).not.toMatch(/owl/i);
  expect(m.body).toContain('A crow was asked');
  // titles like "of the Midnight Owls" and owls moving into a quiet tower are fine; only the courier lines must not mention owls
  const chron = await sql(`select text from wb.chronicle where text ~* '\\mowls?\\M' and text ~* '(letter|mail|post|deliver|carrie[ds])' and kind <> 'join'`);
  expect(chron).toEqual([]);
});
