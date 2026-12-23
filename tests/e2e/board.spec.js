// The Notice Board in the browser.
import { test, expect } from './fixtures.js';
import { asWizard, nav, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.posts'); });

async function wizardWithTower(request, name, x){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x, y: 470});
  return w;
}

// on a phone the board opens on the notices, with the form behind a button
async function pen(page){ const b = page.locator('#write-btn'); if (await b.isVisible()) await b.click(); await expect(page.locator('#h-in')).toBeVisible(); }

test('post by raven and goose; text stays text', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Poster Pip', 600);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await nav(page, 'board');
  await pen(page);
  await expect(page.locator('#posts')).toContainText('The board is empty');
  await page.locator('#h-in').fill('Hello <b>Reaches</b>');
  await page.locator('#b-in').fill('<img src=x onerror="window.pwned=1"> I brought biscuits.');
  await page.locator('#sig-in').fill('Pip');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toHaveText('The raven is off.');
  const first = page.locator('#posts li.post').first();
  await expect(first.locator('h3')).toHaveText('Hello <b>Reaches</b>');
  await expect(first).toContainText('— Pip');
  expect(await first.locator('img, b').count()).toBe(0);
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();

  await page.locator('input[value=goose]').check();
  await page.locator('#h-in').fill('HONK');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('Pinned for an hour');
  await expect(page.locator('#posts li.post').first()).toHaveClass(/pinned/);
  await page.locator('#h-in').fill('HONK again');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('once a day');
  await expect(page.locator('#e-post')).toHaveClass('err');
});

test('snail post waits a day and says so', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Slow Sal', 600);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'board');
  await pen(page);
  await page.locator('input[value=snail]').check();
  await page.locator('#h-in').fill('Eventually');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('See you tomorrow');
  await expect(page.locator('#posts')).not.toContainText('Eventually');
  await page.reload();
  await nav(page, 'board');
  await pen(page);
  await expect(page.locator('#e-post')).toContainText('1 of your notices is still on the way');
});

test('a paper dragon letter reaches one tower, with a badge', async ({page, request, browser}) => {
  const a = await wizardWithTower(request, 'Sender Sage', 500);
  const b = await wizardWithTower(request, 'Receiver Reed', 900);
  await asWizard(page, a.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'board');
  await pen(page);
  await page.locator('input[value=dragon]').check();
  await expect(page.locator('#to-wrap')).toBeVisible();
  await page.locator('#to-in').selectOption({label: 'Receiver Reed'});
  await page.locator('#h-in').fill('For your eyes');
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toContainText('paper dragon has flown');
  await expect(page.locator('#posts')).not.toContainText('For your eyes');

  const ctx = await browser.newContext(page.context()._options || {});
  const p2 = await ctx.newPage();
  await asWizard(p2, b.spell);
  await p2.goto('/play/?db=local');
  await visible(p2, 'tower');
  await expect(p2.locator('#nletters')).toHaveText('1');
  await nav(p2, 'board');
  await expect(p2.locator('#letters')).toContainText('For your eyes');
  await expect(p2.locator('#nletters')).toBeHidden();
  await ctx.close();
});

test('flagging a notice', async ({page, request}) => {
  const a = await wizardWithTower(request, 'Flagger Flo', 600);
  await call(request, 'wb_post', {spell: a.spell, courier: 'raven', heading: 'Questionable', body: '', signature: ''});
  await asWizard(page, a.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'board');
  await pen(page);
  const flag = page.locator('#posts li.post', {hasText: 'Questionable'}).getByRole('button', {name: 'Flag this notice for review'});
  await flag.click();
  await expect(flag).toHaveText('Flagged');
  await expect(flag).toBeDisabled();
  const [{flags}] = await sql(`select flags from wb.posts where heading = 'Questionable'`);
  expect(flags).toBe(1);
});

test('notice text is dark ink on parchment, readable in every kind of note', async ({page, request}) => {
  const w = await wizardWithTower(request, 'Ink Ivy', 600);
  await call(request, 'wb_post', {spell: w.spell, heading: 'Readable heading', body: 'Readable body', signature: 'Ivy', courier: 'raven'});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await nav(page, 'board');
  await pen(page);
  const post = page.locator('#posts li.post').first();
  await expect(post.locator('h3')).toHaveText('Readable heading');
  await post.locator('.meta button.flag').click();
  await expect(post.locator('.meta button.flag')).toHaveText('Flagged');
  // WCAG contrast of each piece of text against the note's own paper
  const ratios = await post.evaluate(li => {
    const rgb = c => c.match(/[\d.]+/g).map(Number);
    const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= .03928 ? v/12.92 : ((v + .055)/1.055) ** 2.4; })
      .reduce((a, v, i) => a + v*[.2126, .7152, .0722][i], 0);
    const paper = rgb(getComputedStyle(li).backgroundColor);
    const out = {};
    for (const [k, sel] of Object.entries({heading:'h3', body:'p', meta:'.meta span', date:'.meta button.date', flag:'.meta button.flag'})){
      const el = li.querySelector(sel), cs = getComputedStyle(el);
      const a = Number(cs.opacity), ink = rgb(cs.color).slice(0, 3).map((v, i) => v*a + paper[i]*(1 - a));
      const [hi, lo] = [lum(ink), lum(paper)].sort((x, y) => y - x);
      out[k] = (hi + .05)/(lo + .05);
    }
    return out;
  });
  for (const [k, r] of Object.entries(ratios)) expect(r, k).toBeGreaterThanOrEqual(4.5);
});

test('typing @ suggests wizards; a tagged wizard sees the badge and the mark', async ({page, request, browser}) => {
  const a = await wizardWithTower(request, 'Tagger Tam', 500);
  const b = await wizardWithTower(request, 'Tagged Tilly', 900);
  await asWizard(page, a.spell);
  await page.goto('/play/?db=local');
  await nav(page, 'board');
  await pen(page);
  await page.locator('#b-in').pressSequentially('Tea later, @tagged t');
  const pick = page.locator('#tag-suggest button', {hasText: '@Tagged Tilly'});
  await expect(pick).toBeVisible();
  await expect(page.locator('#tag-suggest button', {hasText: 'Tagger Tam'})).toHaveCount(0);   // not yourself
  await pick.click();
  await expect(page.locator('#b-in')).toHaveValue('Tea later, @Tagged Tilly ');
  await expect(page.locator('#tag-suggest')).toBeHidden();
  await page.locator('#f-post button.primary').click();
  await expect(page.locator('#e-post')).toHaveText('The raven is off.');
  const mine = page.locator('#posts li.post').first();
  await expect(mine.locator('.tag')).toHaveText('@Tagged Tilly');
  await expect(mine).not.toHaveClass(/tagged/);

  const ctx = await browser.newContext(page.context()._options || {});
  const p2 = await ctx.newPage();
  await asWizard(p2, b.spell);
  await p2.goto('/play/?db=local');
  await visible(p2, 'tower');
  await expect(p2.locator('#nletters')).toHaveText('1');
  await nav(p2, 'board');
  const theirs = p2.locator('#posts li.post').first();
  await expect(theirs).toHaveClass(/tagged/);
  await expect(theirs.locator('.tagmark')).toHaveText('tagged you');
  await expect(p2.locator('#nletters')).toBeHidden();
  await ctx.close();
});
