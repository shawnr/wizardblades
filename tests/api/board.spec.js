// The Notice Board: couriers, plain text, the word screen, flags, letters.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, CARD, LOOK, newEmail } from '../helpers.js';

test.beforeAll(async () => {
  // a made-up word stands in for a real slur, so the tests stay clean
  await sql(`select wb.block_word('grumblesnatch'), wb.block_word('fizzwort')`);
});
test.beforeEach(() => resetLimits());

const post = (request, spell, extra) => rpc(request, 'wb_post', {spell, courier: 'raven', heading: 'Hello', body: 'Biscuits', signature: 'G.', ...extra});

test('a raven post appears on the board at once, as plain text', async ({request}) => {
  const w = await makeWizard(request);
  const heading = 'Hi <b>there</b> <script>alert(1)</script>';
  expect((await post(request, w.spell, {heading})).ok).toBe(true);
  const world = await call(request, 'wb_world', {spell: w.spell});
  const p = world.posts.find(p => p.heading === heading);
  expect(p).toBeTruthy();                       // stored exactly as typed; the page shows it as text
  expect(p).toMatchObject({courier: 'raven', body: 'Biscuits', signature: 'G.', pinned: false, flagged: false});
});

test('control characters are stripped and lengths are capped', async ({request}) => {
  const w = await makeWizard(request);
  // a NUL byte is refused by the database outright
  expect((await rpc(request, 'wb_post', {spell: w.spell, courier: 'raven', heading: 'A\u0000B', body: '', signature: ''})).ok).toBe(false);
  const r = await call(request, 'wb_post', {spell: w.spell, courier: 'raven', heading: 'A\u0007B\u001bC' + 'h'.repeat(100), body: 'b'.repeat(1200), signature: ''});
  const [row] = await sql('select heading, body, signature from wb.posts where id = $1', [r.id]);
  expect(row.heading.startsWith('ABC')).toBe(true);
  expect(row.heading).toHaveLength(80);
  expect(row.body).toHaveLength(1000);
  expect(row.signature).toBe('a wizard');      // empty signature gets a default
});

test('empty scrolls and unknown couriers are refused', async ({request}) => {
  const w = await makeWizard(request);
  expect((await post(request, w.spell, {heading: ' ', body: ''})).error).toMatch(/empty scroll/);
  expect((await post(request, w.spell, {courier: 'pigeon'})).error).toMatch(/not taking messages/);
});

test('the word screen catches disguises but leaves innocent words alone', async ({request}) => {
  const w = await makeWizard(request);
  for (const body of ['grumblesnatch', 'GRUMBLESNATCH!!', 'grumblesnatch|', '@grumblesnatch$', 'grumbl3snatch', 'gruuumblesnaaatch', 'g r u m b l e s n a t c h', 'grumble snatch', 'f1zzw0rt']){
    expect((await post(request, w.spell, {body})).error, body).toMatch(/declined to record/);
  }
  for (const body of ['spice cocoon raccoon scunthorpe', 'grumble about the snatchers']){
    expect((await post(request, w.spell, {body})).ok, body).toBe(true);
  }
  // names go through the same screen
  expect((await rpc(request, 'wb_join', {email: newEmail(), card: CARD, name: 'Fizzwort the Bad', look: LOOK})).error).toMatch(/will not record that name/);
});

test('snail post arrives a day later', async ({request}) => {
  const w = await makeWizard(request);
  const r = await call(request, 'wb_post', {spell: w.spell, courier: 'snail', heading: 'Slowly', body: '', signature: ''});
  let world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.posts.some(p => p.id === r.id)).toBe(false);
  expect(world.pending).toBe(1);
  await sql(`update wb.posts set deliver_at = now() - interval '1 minute' where id = $1`, [r.id]);
  world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.posts.some(p => p.id === r.id)).toBe(true);
  expect(world.pending).toBe(0);
});

test('the goose pins a post for an hour, once a day', async ({request}) => {
  const w = await makeWizard(request);
  const r = await call(request, 'wb_post', {spell: w.spell, courier: 'goose', heading: 'HONK', body: '', signature: ''});
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.posts[0].id).toBe(r.id);          // pinned posts come first
  expect(world.posts[0].pinned).toBe(true);
  expect((await post(request, w.spell, {courier: 'goose'})).error).toMatch(/once a day/);
});

test('couriers tire after 6 posts in 10 minutes', async ({request}) => {
  const w = await makeWizard(request);
  for (let i = 0; i < 6; i++) expect((await post(request, w.spell, {body: 'post ' + i})).ok).toBe(true);
  expect((await post(request, w.spell)).error).toMatch(/couriers are tired/);
});

test('a paper dragon letter reaches only its recipient', async ({request}) => {
  const a = await makeWizard(request, 'Sender'), b = await makeWizard(request, 'Recipient'), c = await makeWizard(request, 'Bystander');
  expect((await post(request, a.spell, {courier: 'dragon', to_id: '00000000-0000-0000-0000-000000000000'})).error).toMatch(/could not find that tower/);
  const r = await call(request, 'wb_post', {spell: a.spell, courier: 'dragon', heading: 'Secret', body: 'For you', signature: 'S', to_id: b.id});
  const wb_ = await call(request, 'wb_world', {spell: b.spell});
  expect(wb_.letters.map(l => l.id)).toContain(r.id);
  expect(wb_.posts.map(p => p.id)).not.toContain(r.id);
  const wc = await call(request, 'wb_world', {spell: c.spell});
  expect(wc.letters.map(l => l.id)).not.toContain(r.id);
});

test('three flags hide a post; one wizard counts once', async ({request}) => {
  const author = await makeWizard(request);
  const r = await call(request, 'wb_post', {spell: author.spell, courier: 'raven', heading: 'Rude?', body: '', signature: ''});
  const [f1, f2, f3] = [await makeWizard(request), await makeWizard(request), await makeWizard(request)];
  expect((await call(request, 'wb_flag', {spell: f1.spell, post_id: r.id})).flags).toBe(1);
  expect((await call(request, 'wb_flag', {spell: f1.spell, post_id: r.id})).flags).toBe(1);
  expect((await call(request, 'wb_world', {spell: f1.spell})).posts.find(p => p.id === r.id).flagged).toBe(true);
  await call(request, 'wb_flag', {spell: f2.spell, post_id: r.id});
  expect((await call(request, 'wb_world', {spell: f3.spell})).posts.some(p => p.id === r.id)).toBe(true);
  await call(request, 'wb_flag', {spell: f3.spell, post_id: r.id});
  expect((await call(request, 'wb_world', {spell: f3.spell})).posts.some(p => p.id === r.id)).toBe(false);
});
