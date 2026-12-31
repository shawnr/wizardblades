// The game pages: make a wizard, claim a plot, come back later.
import { test, expect } from './fixtures.js';
import { asMember, asWizard, clickWorld, nav, visible, sql, resetLimits, makeWizard, call, newEmail } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

test('make a wizard, keep the spell, and place the tower', async ({page}) => {
  await asMember(page);
  await page.goto('/play/?db=local');
  await visible(page, 'welcome');
  await page.locator('#go-make').click();
  await visible(page, 'maker');
  await page.locator('#g-hat button', {hasText: 'Wide brim'}).click();
  await page.locator('#g-school button[aria-label="Weather"]').click();
  await expect(page.locator('#sh-school')).toContainText('Weather school');
  await expect(page.locator('#sh-good')).toContainText('Wide brim: The tower shrugs off bad weather');
  // a title is rolled for you, and can be rerolled but not typed
  await expect(page.locator('#title-out')).toHaveText(/^(the|of) /);
  const first = await page.locator('#title-out').textContent();
  await page.locator('#roll').click();
  await expect(page.locator('#title-out')).not.toHaveText(first);
  const title = await page.locator('#title-out').textContent();
  await page.locator('#name-in').fill('Gwendolyn the Moderately Damp');
  const addr = newEmail();
  await page.locator('#make-mail').fill(addr);
  await expect(page.locator('#sh-title')).toHaveText(`Gwendolyn the Moderately Damp ${title}`);
  await expect(page.locator('#sh-title')).toContainText('Gwendolyn the Moderately Damp');
  await expect(page.locator('#sh-prose')).toContainText('Under a wide brim');
  await page.locator('#f-make button.primary').click();

  await visible(page, 'spell');
  const spell = (await page.locator('#spell-out').textContent()).trim();
  expect(spell.split(' ')).toHaveLength(4);
  await expect(page.locator('#s-spell')).toContainText('A crow is bringing a confirm link');
  expect(await sql(`select confirmed from wb.emails where email = $1`, [addr])).toEqual([{confirmed: false}]);
  await expect(page.locator('#go-place')).toBeDisabled();       // must promise to write it down
  await page.locator('#wrote').check();
  await page.locator('#go-place').click();

  await visible(page, 'map');
  await clickWorld(page, 60, 60);                                // the sea
  await expect(page.locator('#e-place')).toContainText('sea');
  await expect(page.locator('#place-btn')).toBeHidden();
  await clickWorld(page, 720, 520);
  await expect(page.locator('#place-btn')).toBeVisible();
  await page.locator('#place-btn').click();

  await visible(page, 'tower');
  await expect(page.locator('#tower-chron')).toContainText('The Chronicle');
  await expect(page.locator('#chipL')).toContainText(`Gwendolyn the Moderately Damp ${title}`);
  const [row] = await sql(`select w.look, t.x, t.y from wb.wizards w join wb.towers t on t.wizard_id = w.id where w.name = 'Gwendolyn the Moderately Damp'`);
  expect(row.look).toMatchObject({hat: 'wide', school: 'weather'});
  expect(Math.abs(row.x - 720)).toBeLessThan(5);
  expect(Math.abs(row.y - 520)).toBeLessThan(5);

  // reload: the device remembers the wizard
  await page.reload();
  await visible(page, 'tower');
});

test('the maker needs an email, and turns away a second wizard on the same address', async ({page, request}) => {
  const first = await makeWizard(request, 'Already Here');
  const [{email: addr}] = await sql('select email from wb.emails where wizard_id = $1', [first.id]);
  await asMember(page);
  await page.goto('/play/?db=local');
  await page.locator('#go-make').click();
  await visible(page, 'maker');
  await page.locator('#name-in').fill('Second Try');
  await expect(page.locator('#make-mail')).toHaveAttribute('required', '');
  await page.locator('#make-mail').fill(addr.toUpperCase());
  await page.locator('#f-make button.primary').click();
  await expect(page.locator('#e-make')).toContainText('That address already has a wizard');
  await expect(page.locator('#e-make')).toContainText('Lost its Spell of Return');
  expect(await sql(`select 1 from wb.wizards where name = 'Second Try'`)).toHaveLength(0);
});

test('a neighbour\'s garden cannot be built on', async ({page, request}) => {
  const n = await makeWizard(request, 'Neighbour');
  await call(request, 'wb_place', {spell: n.spell, x: 800, y: 470});
  const w = await makeWizard(request, 'Newcomer');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'map');
  await clickWorld(page, 830, 480);
  await expect(page.locator('#e-place')).toContainText('Too close');
  await expect(page.locator('#place-btn')).toBeHidden();
});

test('a patch kept for everyone cannot be built on', async ({page, request}) => {
  const w = await makeWizard(request, 'Hopeful Hob');
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'map');
  await clickWorld(page, 640, 310);
  await expect(page.locator('#e-place')).toContainText('kept for everyone');
  await expect(page.locator('#place-btn')).toBeHidden();
  await clickWorld(page, 640, 420);
  await expect(page.locator('#place-btn')).toBeVisible();
});

test('a returning wizard comes back with the spell', async ({page, request}) => {
  const w = await makeWizard(request, 'Returning Rowan');
  await call(request, 'wb_place', {spell: w.spell, x: 640, y: 450});
  await makeWizard(request, 'Plotless Pat');   // joined, but no plot yet
  await asMember(page);
  await page.goto('/play/?db=local');
  await page.locator('#spell-in').fill('these words are wrong');
  await page.locator('#f-return button').click();
  await expect(page.locator('#e-return')).toContainText('opens no door');
  await page.locator('#spell-in').fill(w.spell.toUpperCase());
  await page.locator('#f-return button').click();
  await visible(page, 'tower');
  await expect(page.locator('#chipL')).toContainText('Returning Rowan');
  await nav(page, 'map');
  await expect(page.locator('#map-note')).toContainText('1 tower on the map');
  // the chip counts the same towers: a wizard who has not placed a plot yet is not on the map
  await expect(page.locator('#chipL')).toHaveText('1 wizard on the map');
});

test('a lost spell is replaced from the email link', async ({page, request}, info) => {
  const email = `fern-${info.project.name}@example.com`;
  const w = await makeWizard(request, 'Forgetful Fern');
  await call(request, 'wb_email_set', {spell: w.spell, email: email, level: 'bigbad'});
  const [{token}] = await sql('select token from wb.emails where wizard_id = $1', [w.id]);
  await call(request, 'wb_email_token', {token, confirm: true});
  await asMember(page);
  await page.goto('/play/?db=local');
  await page.getByText('Lost your spell?').click();
  await page.locator('#lost-in').fill(email);
  await page.locator('#f-lost button').click();
  await expect(page.locator('#e-lost')).toContainText('a crow is on its way');
  const [mail] = await sql(`select body from wb.outbox where to_email = $1 and kind = 'lost'`, [email]);
  const rekey = mail.body.match(/rekey=([0-9a-f]+)/)[1];
  await page.goto(`/play/?db=local&rekey=${rekey}`);
  await visible(page, 'spell');
  const spell = (await page.locator('#spell-out').textContent()).trim();
  expect(spell).not.toBe(w.spell);
  expect(page.url()).not.toContain('rekey');                     // the one-time link is cleared from the address bar
});
