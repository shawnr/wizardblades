// Founder tools in the browser: the bench keeps or removes flagged notices, writes in
// the Chronicle and makes a new-spell link; a lost wizard lights the distress beacon;
// Settings nudges wizards with no confirmed email.
import { test, expect } from './fixtures.js';
import { asWizard, asMember, visible, nav, sql, resetLimits, makeWizard, call, setFounderKey, FOUNDER_KEY, newEmail } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await setFounderKey(); await sql(`delete from wb.config where key = 'founder_email'`); await sql(`delete from wb.outbox where kind = 'founder'`); });
test.afterAll(async () => { await sql(`delete from wb.config where key in ('early_hash', 'founder_email')`); });

async function enter(page, request, name, key = FOUNDER_KEY){
  const w = await makeWizard(request, name);
  await sql('delete from wb.towers');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.addInitScript(k => localStorage.setItem('wb.early', k), key);
  await page.addInitScript(() => localStorage.setItem('wb.drawer', 'closed'));
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  return w;
}

test('the bench: crows to the founder, flagged notices, the Chronicle and a new-spell link', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const addr = `founder-${info.project.name}@example.com`;
  const w = await enter(page, request, 'Founding Flo');
  await sql(`insert into wb.emails (wizard_id, email, confirmed) values ($1, $2, true) on conflict (wizard_id) do update set email = excluded.email, confirmed = true`, [w.id, addr]);
  const a = await makeWizard(request, 'Rude Rook'), b = await makeWizard(request, 'Tattling Tam');
  const p = await call(request, 'wb_post', {spell: a.spell, courier: 'raven', heading: 'Grumbles', body: 'An unkind scroll', signature: 'R.'});
  await call(request, 'wb_flag', {spell: b.spell, post_id: p.id});
  const box = page.locator('#bench');
  await page.locator('#bench-btn').click();
  await expect(box).toBeVisible();
  // pick the crows' address
  await expect(page.locator('#fd-mail')).toContainText('No crows yet');
  await box.locator('[data-founder=mail_me]').click();
  await expect(page.locator('#fd-mail')).toContainText(addr);
  // the flagged notice: remove it
  const item = page.locator('#fd-flags li', {hasText: 'An unkind scroll'});
  await expect(item).toContainText('Rude Rook');
  await expect(item).toContainText('1 flag');
  await item.getByRole('button', {name: 'Remove it'}).click();
  await expect(page.locator('#fd-flags')).not.toContainText('An unkind scroll');
  expect(await sql('select id from wb.posts where id = $1', [p.id])).toHaveLength(0);
  // an announcement takes two taps
  await page.locator('#fd-words').fill(`The doors stand open (${info.project.name}).`);
  const ann = box.locator('[data-founder=announce]');
  await ann.click();
  await expect(ann).toHaveText(/Tap again/);
  await ann.click();
  await expect(page.locator('#bench-msg')).toHaveText('Written in the Chronicle.');
  expect(await sql(`select id from wb.chronicle where kind = 'announce' and text = $1`, [`The doors stand open (${info.project.name}).`])).toHaveLength(1);
  // a new-spell link for a lost wizard
  const lost = await makeWizard(request, `Lost Lu ${info.project.name}`);
  await page.locator('#fd-name').fill(lost.name);
  await page.locator('#fd-respell button').click();
  await expect(page.locator('#fd-link')).toContainText('https://wizardblades.com/play/?rekey=');
  await expect(page.locator('#fd-link')).toContainText(lost.name);
  // one wizard per address, unless the founder lets an address make one more
  const twin = newEmail();
  await page.locator('#fd-mail-more').fill(twin);
  await page.locator('#fd-onemore button').click();
  await expect(page.locator('#bench-msg')).toHaveText(`${twin} may now hold 2 wizards.`);
  await expect(page.locator('#fd-mail-more')).toHaveValue('');
  const [cap] = await sql(`select value->>$1 n from wb.config where key = 'email_caps'`, [twin]);
  expect(cap.n).toBe('2');
  expect(errors).toEqual([]);
});

test('a lost wizard with no email lights the distress beacon', async ({page, request}, info) => {
  const f = await makeWizard(request);
  await sql(`insert into wb.config (key, value) values ('founder_email', '"crow@example.com"') on conflict (key) do update set value = excluded.value`);
  await asMember(page);
  await page.goto('/play/?db=local');
  await page.getByText('Lost your spell?').click();
  await page.locator('#beacon-name').fill(`Mislaid Mo ${info.project.name}`);
  await page.locator('#beacon-note').fill('the blue house by the river');
  await page.locator('#f-beacon button').click();
  await expect(page.locator('#e-beacon')).toContainText('The founder has been summoned');
  const [m] = await sql(`select body from wb.outbox where kind = 'founder' and subject = $1`, [`A distress beacon: Mislaid Mo ${info.project.name}`]);
  expect(m.body).toContain('the blue house by the river');
});

test('Settings nudges a wizard with no confirmed email, and says what the address is for', async ({page, request}) => {
  const w = await enter(page, request, 'Unmailed Una', 'no key');
  await nav(page, 'settings');
  await expect(page.locator('#mail-nudge')).toBeVisible();
  await expect(page.locator('#mail-privacy')).toContainText('never shared');
  await expect(page.locator('#home-tip')).toContainText('Add to Home Screen');
  await sql(`insert into wb.emails (wizard_id, email, confirmed) values ($1, 'una@example.com', true) on conflict (wizard_id) do update set email = excluded.email, confirmed = true`, [w.id]);
  await page.reload();
  await visible(page, 'tower');
  await nav(page, 'settings');
  await expect(page.locator('#mail-nudge')).toBeHidden();
});
