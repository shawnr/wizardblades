// @-tags on the Notice Board: @Name marks the notice for that wizard in the game and, at the
// "Letters too" level, lists it in their daily bundle (digest.spec.js has the bundle rules).
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.mailbag'); await sql('delete from wb.outbox'); await sql('delete from wb.posts'); });
test.afterAll(async () => { await sql('delete from wb.mailbag'); await sql('delete from wb.outbox'); await sql('delete from wb.posts'); });

const uniq = () => Math.random().toString(36).slice(2, 7);
async function subscriber(request, name, email){
  const w = await makeWizard(request, name);
  await call(request, 'wb_email_set', {spell: w.spell, email, level: 'letters'});
  const [{token}] = await sql('select token from wb.emails where wizard_id = $1', [w.id]);
  await call(request, 'wb_email_token', {token, confirm: true});
  return w;
}
const post = (request, w, heading, body = '', courier = 'raven', signature = 'Pip') => call(request, 'wb_post', {spell: w.spell, courier, heading, body, signature});
const tagsOf = id => sql('select wizard_id from wb.post_tags where post_id = $1', [id]).then(r => r.map(x => x.wizard_id));
const noon = `(date_trunc('day', now() at time zone 'America/Los_Angeles') + interval '12 hours') at time zone 'America/Los_Angeles'`;
// notes queued "now" count as ready at noon; a snail's (still on its way) does not
const build = async () => {
  await sql(`update wb.mailbag set ready_at = least(ready_at, ${noon}) where ready_at <= now()`);
  await sql(`select wb.build_digests(${noon})`);
};
const digest = email => sql(`select subject, body from wb.outbox where kind = 'digest' and to_email = $1`, [email]);

test('@Name tags that wizard, any case, whole names only, never the author', async ({request}) => {
  const k = uniq();
  const al = await makeWizard(request, `Al ${k}`), alice = await makeWizard(request, `Al ${k}ice`), me = await makeWizard(request, `Me ${k}`);
  const r = await post(request, me, `Hello @al ${k}!`, `and @Me ${k} and @Al ${k}icey`);
  expect(r.tagged).toBe(1);
  expect(await tagsOf(r.id)).toEqual([al.id]);
  const r2 = await post(request, me, '', `@Al ${k}ice, tea?`);
  expect(await tagsOf(r2.id)).toEqual([alice.id]);
});

test('a notice tags at most three wizards; paper dragons tag nobody', async ({request}) => {
  const k = uniq(), ws = [];
  for (let i = 0; i < 4; i++) ws.push(await makeWizard(request, `Crowd${i} ${k}`));
  const me = await makeWizard(request);
  const r = await rpc(request, 'wb_post', {spell: me.spell, courier: 'raven', heading: ws.map(w => '@' + w.name).join(' '), body: '', signature: ''});
  expect(r.error).toMatch(/at most 3 wizards/);
  const d = await call(request, 'wb_post', {spell: me.spell, courier: 'dragon', heading: '@' + ws[0].name, body: '', signature: '', to_id: ws[1].id});
  expect(d.tagged).toBe(0);
  expect(await tagsOf(d.id)).toEqual([]);
});

test('the world marks notices that tag you', async ({request}) => {
  const k = uniq(), you = await makeWizard(request, `Tagged ${k}`), me = await makeWizard(request);
  await post(request, me, `Hi @Tagged ${k}`); await post(request, me, 'Hi nobody');
  const mine = (await call(request, 'wb_world', {spell: you.spell})).posts;
  expect(mine.map(p => [p.heading, p.tagged])).toEqual([['Hi nobody', false], [`Hi @Tagged ${k}`, true]]);
  const theirs = (await call(request, 'wb_world', {spell: me.spell})).posts;
  expect(theirs.every(p => !p.tagged)).toBe(true);
});

test('tags reach the daily bundle at the letters level, with who and a snippet', async ({request}) => {
  const k = uniq(), you = await subscriber(request, `Inbox ${k}`, `inbox${k}@example.com`), me = await makeWizard(request);
  const quiet = await makeWizard(request, `Quiet ${k}`);
  await call(request, 'wb_email_set', {spell: quiet.spell, email: `quiet${k}@example.com`, level: 'bigbad'});
  await post(request, me, `Picnic, @Inbox ${k}?`, 'Bring   the\nscones.', 'raven', 'Gerald');
  await post(request, me, `@Quiet ${k} hi`);
  await build();
  const [m] = await digest(`inbox${k}@example.com`);
  expect(m.subject).toBe('Gerald tagged you on the Notice Board');
  expect(m.body).toContain(`"Picnic, @Inbox ${k}? - Bring the scones."`);
  expect(m.body).toContain('https://wizardblades.com/play/');
  expect(await digest(`quiet${k}@example.com`)).toHaveLength(0);
});

test('several tags become one section; snail tags wait for the snail; hidden notices drop out', async ({request}) => {
  const k = uniq(), you = await subscriber(request, `Popular ${k}`, `pop${k}@example.com`), me = await makeWizard(request);
  await post(request, me, `@Popular ${k} one`, '', 'raven', 'Ann');
  await post(request, me, `@Popular ${k} two`, '', 'raven', 'Bo');
  const hidden = await post(request, me, `@Popular ${k} rude`, '', 'raven', 'Cy');
  await sql('update wb.posts set hidden = true where id = $1', [hidden.id]);
  await post(request, me, `@Popular ${k} later`, '', 'snail', 'Dee');
  await build();
  const [m] = await digest(`pop${k}@example.com`);
  expect(m.subject).toBe('You were tagged 2 times on the Notice Board');
  expect(m.body).toContain(`Ann: "@Popular ${k} one"`);
  expect(m.body).toContain(`Bo: "@Popular ${k} two"`);
  expect(m.body).not.toContain('rude');
  expect(m.body).not.toContain('later');
  expect(await sql(`select kind from wb.mailbag where wizard_id = $1`, [you.id])).toEqual([{kind: 'tag'}]);   // the snail's
});
