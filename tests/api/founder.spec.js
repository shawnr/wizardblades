// Founder tools for launch: flags and new wizards send the founder a crow; the bench
// keeps or removes flagged notices, posts announcements to the Chronicle, and makes a
// new-spell link; a wizard with no crow can light the distress beacon on the front page.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, setFounderKey, FOUNDER_KEY, newIp } from '../helpers.js';

test.describe.configure({mode: 'serial'});
const ADDR = 'founder@example.com';
const crows = (subject) => sql(`select subject, body from wb.outbox where kind = 'founder' and to_email = $1 and subject like $2 order by id`, [ADDR, subject]);
const lever = async (request, w, act, extra = {}, early = FOUNDER_KEY, ip) => { const r = await rpc(request, 'wb_founder', {spell: w.spell, early, act, ...extra}, ip); return {...(r.body || {}), error: r.error}; };
async function founder(request){
  const w = await makeWizard(request);
  await sql(`insert into wb.emails (wizard_id, email, confirmed) values ($1, $2, true) on conflict (wizard_id) do update set email = excluded.email, confirmed = true`, [w.id, ADDR]);
  return w;
}
test.beforeEach(async () => { await resetLimits(); await setFounderKey(); await sql(`delete from wb.config where key = 'founder_email'`); await sql(`delete from wb.outbox where kind = 'founder'`); });
test.afterAll(async () => { await sql(`delete from wb.config where key in ('early_hash', 'founder_email')`); });

test('only the founder\'s key works, and the founder picks where the crows go', async ({request}) => {
  const w = await founder(request);
  const ip = newIp();
  expect((await lever(request, w, 'look', {}, 'not the key', ip)).error).toMatch(/Only the founder/);
  let r = await lever(request, w, 'look');
  expect(r.mail_to ?? null).toBeNull();
  // with no address set, nothing is sent
  const x = await makeWizard(request);
  expect(await crows('A new wizard%')).toHaveLength(0);
  r = await lever(request, w, 'mail_me');
  expect(r.mail_to).toBe(ADDR);
  // a wizard with no confirmed email can't be the founder's address
  const plain = await makeWizard(request);
  const pr = await lever(request, plain, 'mail_me');
  expect(pr.error).toMatch(/confirm it first/);
  expect((await lever(request, w, 'nonsense')).error).toMatch(/no lever/);
});

test('every new wizard sends the founder a crow, and the Chronicle names them', async ({request}) => {
  const w = await founder(request);
  await lever(request, w, 'mail_me');
  const x = await makeWizard(request, 'Newcomer Nell');
  const [c] = await crows('A new wizard%');
  expect(c.subject).toContain('Newcomer Nell');
  expect(c.body).toContain('came through the gate');
  const world = await call(request, 'wb_world', {spell: x.spell});
  expect(world.chronicle.some(e => e.text.includes('Newcomer Nell'))).toBe(true);
});

test('a flag sends the founder a crow; the bench keeps the notice or removes it', async ({request}) => {
  const w = await founder(request);
  await lever(request, w, 'mail_me');
  const a = await makeWizard(request), b = await makeWizard(request);
  const p = await call(request, 'wb_post', {spell: a.spell, courier: 'raven', heading: 'Rude scroll', body: 'Something unkind', signature: 'Anon'});
  await call(request, 'wb_flag', {spell: b.spell, post_id: p.id});
  await call(request, 'wb_flag', {spell: b.spell, post_id: p.id});   // the same wizard again sends no second crow
  const cs = await crows('A notice was flagged');
  expect(cs).toHaveLength(1);
  expect(cs[0].body).toContain('Rude scroll');
  expect(cs[0].body).toContain('Something unkind');
  expect(cs[0].body).toContain(b.name);
  let r = await lever(request, w, 'look');
  expect(r.flagged.map(f => f.id)).toContain(p.id);
  expect(r.flagged.find(f => f.id === p.id)).toMatchObject({flags: 1, hidden: false, by: a.name, heading: 'Rude scroll'});
  // keep: the flags are cleared and it leaves the list
  r = await lever(request, w, 'keep', {post: p.id});
  expect(r.flagged.map(f => f.id)).not.toContain(p.id);
  expect((await sql('select flags, hidden from wb.posts where id = $1', [p.id]))[0]).toEqual({flags: 0, hidden: false});
  // remove: gone from the board
  await call(request, 'wb_flag', {spell: b.spell, post_id: p.id});
  r = await lever(request, w, 'remove', {post: p.id});
  expect(r.flagged.map(f => f.id)).not.toContain(p.id);
  expect(await sql('select id from wb.posts where id = $1', [p.id])).toHaveLength(0);
  expect((await lever(request, w, 'remove', {post: p.id})).error).toMatch(/already gone/);
});

test('an announcement goes into the Chronicle for everyone', async ({request}) => {
  const w = await founder(request);
  expect((await lever(request, w, 'announce', {words: '   '})).error).toMatch(/needs some words/);
  await lever(request, w, 'announce', {words: 'The doors are open. Welcome, wizards!'});
  const other = await makeWizard(request);
  const world = await call(request, 'wb_world', {spell: other.spell});
  expect(world.chronicle.some(e => e.text === 'The doors are open. Welcome, wizards!')).toBe(true);
});

test('a new-spell link for a wizard who lost their words', async ({request}) => {
  const w = await founder(request);
  const lost = await makeWizard(request, 'Forgetful Fen');
  expect((await lever(request, w, 'respell', {words: 'Nobody At All'})).error).toMatch(/No wizard/);
  const r = await lever(request, w, 'respell', {words: ' forgetful fen '});
  expect(r.for).toContain('Forgetful Fen');
  expect(r.link).toMatch(/^https:\/\/wizardblades\.com\/play\/\?rekey=[0-9a-f]+$/);
  const tok = r.link.split('rekey=')[1];
  const [k] = await sql('select wizard_id from wb.rekeys where token = $1', [tok]);
  expect(k.wizard_id).toBe(lost.id);
  await makeWizard(request, 'Forgetful Fen');
  expect((await lever(request, w, 'respell', {words: 'Forgetful Fen'})).error).toMatch(/More than one/);
});

test('the distress beacon reaches the founder, and smokes out after three tries', async ({request}) => {
  const w = await founder(request);
  await lever(request, w, 'mail_me');
  const ip = newIp();
  expect((await rpc(request, 'wb_plea', {name: '', note: 'x'}, ip)).error).toMatch(/needs a name/);
  expect((await rpc(request, 'wb_plea', {name: 'Fen', note: ' '}, ip)).error).toMatch(/how the founder can find you/);
  expect((await rpc(request, 'wb_plea', {name: 'Forgetful Fen', note: 'text me, it is Fen from the bakery'}, ip)).ok).toBe(true);
  const [c] = await crows('A distress beacon%');
  expect(c.subject).toContain('Forgetful Fen');
  expect(c.body).toContain('Fen from the bakery');
  await rpc(request, 'wb_plea', {name: 'Fen', note: 'again'}, ip);
  await rpc(request, 'wb_plea', {name: 'Fen', note: 'again'}, ip);
  expect((await rpc(request, 'wb_plea', {name: 'Fen', note: 'again'}, ip)).error).toMatch(/still smoking/);
});
