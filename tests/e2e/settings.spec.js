// Settings and the email link page.
import { test, expect } from './fixtures.js';
import { asWizard, asMember, nav, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); });

test('email, gnome, show spell, and leaving the device', async ({page, request}, info) => {
  const w = await makeWizard(request, 'Settled Sorrel');
  const addr = `sorrel-${info.project.name}@example.com`;
  await call(request, 'wb_place', {spell: w.spell, x: 1100, y: 600});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await nav(page, 'settings');
  // the address given in the maker is already here, waiting for its crow
  const [{email: made}] = await sql('select email from wb.emails where wizard_id = $1', [w.id]);
  await expect(page.locator('#mail-in')).toHaveValue(made);
  await expect(page.locator('#mail-nudge')).toBeVisible();

  await page.locator('#mail-in').fill(addr);
  await page.locator('#f-mail input[value=letters]').check();
  await page.locator('#f-mail input[value=forecast]').uncheck();   // only the one-hour warning and the result
  await page.locator('#f-mail button.primary').click();
  await expect(page.locator('#e-mail')).toContainText('confirmation link');
  const [e] = await sql('select email, level, confirmed, alerts from wb.emails where wizard_id = $1', [w.id]);
  expect(e).toEqual({email: addr, level: 'letters', confirmed: false, alerts: ['hour', 'result']});
  // no alerts to pick when the crows are silenced
  await page.locator('#f-mail input[value=none]').check();
  await expect(page.locator('#alerts')).toBeHidden();
  await page.locator('#f-mail input[value=bigbad]').check();
  await expect(page.locator('#alerts')).toBeVisible();

  await page.locator('#gnome').check();
  await expect.poll(async () => (await sql('select no_pranks from wb.wizards where id = $1', [w.id]))[0].no_pranks).toBe(true);
  // gentle diaries: hard times off for this tower, and the gnome stays out
  await expect(page.locator('#gentle')).not.toBeChecked();
  await page.locator('#gentle').check();
  await expect.poll(async () => (await sql('select gentle, no_pranks from wb.wizards where id = $1', [w.id]))[0]).toEqual({gentle: true, no_pranks: true});

  await page.locator('#show-spell').click();
  await expect(page.locator('#my-spell')).toHaveText(w.spell);
  await page.locator('#show-spell').click();
  await expect(page.locator('#my-spell')).toBeHidden();

  await page.locator('#logout').click();
  await visible(page, 'welcome');
  await page.reload();
  await visible(page, 'welcome');                                // stays logged out
});

test('the confirmation link and mail levels page', async ({page, request}, info) => {
  const w = await makeWizard(request);
  const addr = `linky-${info.project.name}@example.com`;
  await call(request, 'wb_email_set', {spell: w.spell, email: addr, level: 'bigbad'});
  const [{token}] = await sql('select token from wb.emails where wizard_id = $1', [w.id]);
  await asMember(page);
  await page.goto(`/play/mail.html?db=local&t=${token}&confirm=1`);
  await expect(page.locator('#title')).toHaveText('Crow confirmed');
  await expect(page.locator('#msg')).toContainText(addr);
  await expect(page.locator('input[value=bigbad]')).toBeChecked();
  await page.locator('input[value=none]').check();
  await page.locator('#f button.primary').click();
  await expect(page.locator('#saved')).toHaveText('Done. No more crows.');
  const [e] = await sql('select level, confirmed from wb.emails where wizard_id = $1', [w.id]);
  expect(e).toEqual({level: 'none', confirmed: true});
});

test('a broken email link says so', async ({page}) => {
  await asMember(page);
  await page.goto('/play/mail.html?db=local&t=nonsense');
  await expect(page.locator('#msg')).toContainText('crow has flown');
  await page.goto('/play/mail.html?db=local');
  await expect(page.locator('#msg')).toContainText('missing its crow');
});

test('log out from Settings', async ({page, request}) => {
  await resetLimits();
  const w = await makeWizard(request, 'Leaving Lou');
  await call(request, 'wb_place', {spell: w.spell, x: 400, y: 450}).catch(() => {});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await expect(page.locator('#nav')).toBeVisible();
  await nav(page, 'settings');
  await page.locator('#logout').click();
  await visible(page, 'welcome');
  await expect(page.locator('#nav')).toBeHidden();
});

test('start over sends the wizard away and returns to the welcome', async ({page, request}) => {
  await resetLimits();
  const w = await makeWizard(request, 'Restless Robin');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'map');
  await nav(page, 'settings');
  await page.locator('#forget-in').fill('Someone Else');
  await page.locator('#forget').click();
  await expect(page.locator('#e-forget')).toContainText("Type your wizard's name");
  await page.locator('#forget-in').fill('restless robin');
  await page.locator('#forget').click();
  await visible(page, 'welcome');
  await expect(page.locator('#e-return')).toContainText('wandered off');
  expect(await sql(`select 1 from wb.wizards where name = 'Restless Robin'`)).toEqual([]);
  await page.reload();
  await visible(page, 'welcome');
  await page.locator('#go-make').click();
  await visible(page, 'maker');
});
