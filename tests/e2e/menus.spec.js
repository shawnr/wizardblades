// The menus as pictures: every floor, shop item, prank, spell, defense and study card has its art,
// nothing that floats covers the tower or its door, the Notice Board opens on the notices, and the
// pages before you have a tower have a scene behind them.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, asMember } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });
async function towered(request, name){
  const w = await makeWizard(request, name); await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library'), ($1, 3, 'forge')`, [w.id]);
  await sql('update wb.towers set mana = 900, lore = 200, odd = 50 where wizard_id = $1', [w.id]);
  return w;
}
const tall = 'canvas => { const d = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3]) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return s.size; }';

test('every card in the tower panel shows a picture of what it is', async ({page, request}) => {
  test.setTimeout(60000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await towered(request, 'Pictured Pru');
  await asWizard(page, w.spell); await page.goto('/play/?db=local'); await visible(page, 'tower');
  // what the server can offer: each key must have its own art, so a new item can't ship as a blank card
  const keys = {shop: (await sql(`select key from wb.shop_items`)).map(r => r.key), study: (await sql('select key from wb.upgrades')).map(r => r.key),
    defense: (await sql('select key from wb.defense_kinds')).map(r => r.key), spell: (await sql('select key from wb.spell_kinds')).map(r => r.key), foe: (await sql('select key from wb.foes')).map(r => r.key)};
  const blank = await page.evaluate(async ([keys, fn]) => {
    const { cardPic } = await import('/js/play/cardart.js'), { KINDS } = await import('/js/towerart.js'), colours = eval(fn), bad = [];
    keys.floor = Object.keys(KINDS);
    const all = Object.entries(keys).flatMap(([kind, ks]) => ks.map(k => [kind, k, cardPic(kind, k)]));
    for (const [kind, k, el] of all){
      for (let i = 0; i < 100 && !el.firstChild; i++) await new Promise(r => setTimeout(r, 30));
      const pic = el.firstChild; if (!pic){ bad.push(`${kind} ${k}: nothing`); continue; }
      let cv = pic; if (pic.tagName === 'IMG'){ await pic.decode(); cv = document.createElement('canvas'); cv.width = pic.naturalWidth; cv.height = pic.naturalHeight; cv.getContext('2d').drawImage(pic, 0, 0); }
      const n = colours(cv); if (n < (kind === 'shop' ? 10 : kind === 'floor' ? 20 : 3)) bad.push(`${kind} ${k}: ${n} colours`);
    }
    return bad;
  }, [keys, tall]);
  expect(blank).toEqual([]);
  // and the panel really uses them, with the holder there from the start so nothing jumps
  for (const q of ['[data-item]', '[data-up]', '#picks button, .picks button.pictured']) await expect(page.locator(q).first().locator('.pic')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('nothing that floats covers the tower or its door', async ({page, request}) => {
  const w = await towered(request, 'Clear View Cleo');
  await sql(`update wb.floors set mess = 'goose', mess_until = now() + interval '1 hour' where wizard_id = $1 and idx = 1`, [w.id]);
  await sql(`select wb.schedule_bigbad()`); await sql(`update wb.bigbads set arrives_at = now() + interval '13 hours' where outcome is null`);
  await asWizard(page, w.spell); await page.goto('/play/?db=local'); await visible(page, 'tower');
  await expect(page.locator('#tw-tidy')).toHaveText('1 messy room ›'); await expect(page.locator('#tw-alert')).toBeVisible(); await expect(page.locator('#tw-clock')).toBeVisible();
  await page.waitForFunction(() => (window.wbTowerHits() || []).length > 3);
  // the clock's chip is as wide as its words, so try the widest date and hour as well as whatever it is now
  const gap = () => page.evaluate(() => document.querySelector('#tw-clock').getBoundingClientRect().left - document.querySelector('#chipL').getBoundingClientRect().right);
  await expect.poll(gap).toBeGreaterThanOrEqual(4);
  const wide = await page.evaluate(async () => {
    const ck = document.querySelector('#tw-clock'); ck.querySelector('b').textContent = '10:00 am'; ck.querySelector('span').textContent = 'Nov 28';
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return ck.getBoundingClientRect().left - document.querySelector('#chipL').getBoundingClientRect().right;
  });
  expect(wide).toBeGreaterThanOrEqual(4);
  const r = await page.evaluate(() => {
    const box = q => { const b = document.querySelector(q).getBoundingClientRect(); return {q, x0: b.left, x1: b.right, y0: b.top, y1: b.bottom}; };
    return {pills: ['#chipL', '#tw-clock', '#tw-alert', '#tw-tidy'].map(box), handle: box('#tw-handle'), w: innerWidth};
  });
  for (const [i, a] of r.pills.entries()) for (const b of r.pills.slice(i + 1)) expect(a.x1 <= b.x0 + 1 || b.x1 <= a.x0 + 1 || a.y1 <= b.y0 + 1 || b.y1 <= a.y0 + 1, `${a.q} is on ${b.q}`).toBe(true);
  const top = r.pills[2].y0, low = r.pills[3].y1;
  expect(r.pills[2].x0).toBeLessThan(30); expect(r.pills[3].x0).toBeLessThan(30);   // the left gutter
  expect(low - top).toBeLessThan(110);                                               // up by the roof, far from the door
  await page.locator('#tw-tidy').click(); await expect(page.locator('#tw-where')).toContainText('Kitchen');
});

test('the Notice Board opens on the notices, and each names its courier with a picture', async ({page, request, isMobile}) => {
  const w = await towered(request, 'Board First Bo');
  await call(request, 'wb_post', {spell: w.spell, courier: 'raven', heading: 'Found: one sock', body: 'Striped.', signature: 'Bo'});
  await asWizard(page, w.spell); await page.goto('/play/?db=local'); await visible(page, 'tower');
  await page.locator('#nav [data-go=board]').click();
  await expect(page.locator('#posts li.post').first()).toBeInViewport();
  await expect(page.locator('#posts li.post', {hasText: 'Found: one sock'}).first().locator('.by.raven')).toBeVisible();
  if (isMobile){ await expect(page.locator('#h-in')).toBeHidden(); await page.locator('#write-btn').click(); await expect(page.locator('#write-btn')).toHaveAttribute('aria-expanded', 'true'); }
  await expect(page.locator('#h-in')).toBeVisible();
  await expect(page.locator('#courier-says')).toHaveText('Posts right away.');
  await page.locator('.couriers.tiles label', {hasText: 'Paper Dragon'}).click();
  await expect(page.locator('#courier-says')).toHaveText('A sealed letter to one tower only.');
  await expect(page.locator('#to-in')).toBeVisible();
});

test('the apprentice list has a face on every row', async ({page, request}) => {
  const w = await towered(request, 'Faces Fay');
  await asWizard(page, w.spell); await page.goto('/play/?db=local'); await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  const n = await page.locator('#named > li').count(); expect(n).toBeGreaterThan(0);
  await expect(page.locator('#named canvas.face[data-on]')).toHaveCount(n);
  expect(await page.locator('#named canvas.face').first().evaluate((c, fn) => eval(fn)(c), tall)).toBeGreaterThan(6);
});

test('Welcome and Crow post have a scene behind them', async ({page}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await asMember(page); await page.goto('/play/?db=local'); await visible(page, 'welcome');
  await expect(page.locator('canvas.doorstep')).toBeVisible();
  await expect.poll(() => page.locator('canvas.doorstep').evaluate((c, fn) => c.width > 300 && eval(fn)(c), tall)).toBeGreaterThan(60);
  await page.locator('#go-make').click(); await expect(page.locator('canvas.doorstep')).toBeHidden();
  await page.goto('/play/mail.html?t=nope&db=local');
  await expect.poll(() => page.locator('canvas.doorstep').evaluate((c, fn) => c.width > 300 && eval(fn)(c), tall)).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});
