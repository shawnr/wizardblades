// The resource bar and the hold-to-repeat buttons on the tower panel: every tile fits on a phone
// without sideways scrolling or text spilling out, Mood reads as a word, and the Lay a stone button
// stays put (and keeps laying) while the numbers above it grow.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, pick } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.invasions'); await sql('delete from wb.towers'); });

async function enter(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`update wb.towers set duty_day = wb.pacific_day(now()), duty_mult = 1 where wizard_id = $1`, [w.id]);
  return w;
}

// the web fonts may be late or missing on a slow phone, so the tiles must fit with the fallback fonts too
for (const fonts of [true, false])
test(`the resource tiles fit the bar, nothing spills, and Mood says how the apprentices feel (${fonts ? 'web fonts' : 'fallback fonts'})`, async ({page, request}) => {
  if (!fonts) await page.route(/\.(woff2?|ttf)(\?|$)|fonts\.(googleapis|gstatic)/, r => r.abort());
  const w = await enter(page, request, 'Tidy Tamsin');
  await sql(`update wb.towers set mana = 12345, lore = 1830, odd = 2, blades = 159, tea = 0.9, minions = 10, settled_at = now() where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  if (fonts) await page.evaluate(() => document.fonts.ready);
  // without the web fonts, try a wide one (DejaVu Sans, Linux's usual fallback) as a worst case
  else await page.addStyleTag({content: '.tower .stat, .tower .stat *{font-family:"DejaVu Sans", system-ui, sans-serif !important}'});
  await expect(page.locator('#res .stat')).toHaveCount(5);
  await expect(page.locator('#res .stat.tea span')).toHaveText('Mood');
  await expect(page.locator('#res .stat.tea .feel')).toHaveText('Calm');
  await expect(page.locator('#res .stat.tea')).toHaveAttribute('aria-label', /^Mood: Calm, \d+%$/);
  // no sideways scrolling in the bar, every tile on screen, and no line wider than its tile
  // on this device, and on an iPhone-sized and a small phone
  for (const size of [null, {width: 393, height: 852}, {width: 360, height: 780}]){
  if (size){ await page.setViewportSize(size); await page.waitForTimeout(100); }
  const fit = await page.evaluate(() => {
    const res = document.getElementById('res'), vw = innerWidth;
    const tiles = [...res.querySelectorAll('.stat')].map(t => {
      const r = t.getBoundingClientRect();
      return {onScreen: r.left >= 0 && r.right <= vw + .5, spills: [...t.children].filter(c => c.tagName !== 'METER' && c.scrollWidth > c.clientWidth + 1).map(c => c.textContent)};
    });
    return {scrolls: res.scrollWidth > res.clientWidth + 1, tiles};
  });
  expect(fit.scrolls).toBe(false);
  for (const t of fit.tiles){ expect(t.onScreen).toBe(true); expect(t.spills).toEqual([]); }
  }
  // every tile is the same height, so the bar never jumps when a rate line comes or goes
  const heights = await page.locator('#res .stat').evaluateAll(ts => ts.map(t => Math.round(t.getBoundingClientRect().height)));
  expect(new Set(heights).size).toBe(1);
});

test('the Lay a stone button stays still as the count grows, and holding it keeps laying', async ({page, request}) => {
  const w = await enter(page, request, 'Steady Stellan');
  await sql(`update wb.towers set mana = 500, minions = 10, settled_at = now() where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await pick(page.locator('#build-pick button', {hasText: 'Kitchen'}));
  await expect(page.locator('#building')).toBeVisible();
  // a big floor, so the count runs into four digits
  await sql(`update wb.towers set click_at = now() - interval '1 minute', building = jsonb_set(jsonb_set(building, '{need}', '2280'), '{done}', '5') where wizard_id = $1`, [w.id]);
  await page.locator('#stone').click();
  await expect(page.locator('#build-count')).toHaveText('6 / 2280');
  await expect(page.locator('#ln-floor')).toHaveText(/^Raising a Kitchen\./);
  const before = await page.locator('#stone').boundingBox();
  await sql(`update wb.towers set click_at = now() - interval '1 minute', building = jsonb_set(building, '{done}', '1526') where wizard_id = $1`, [w.id]);
  await page.locator('#stone').click();
  await expect(page.locator('#build-count')).toHaveText('1527 / 2280');
  const after = await page.locator('#stone').boundingBox();
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  expect(Math.abs(after.height - before.height)).toBeLessThan(1);
  // hold the button, let the finger slide off it, and it keeps laying until let go
  await sql(`update wb.towers set click_at = now() - interval '1 minute' where wizard_id = $1`, [w.id]);
  await page.locator('#stone').scrollIntoViewIfNeeded();
  const b = await page.locator('#stone').boundingBox();
  await page.mouse.move(b.x + b.width/2, b.y + b.height/2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width/2, b.y - 120, {steps: 3});
  await page.waitForTimeout(900);
  await page.mouse.up();
  await expect.poll(async () => Number((await page.locator('#build-count').textContent()).split(' / ')[0]), {timeout: 5_000}).toBeGreaterThanOrEqual(1531);
});

// Safari shows a brand-new <img> empty for a frame or two, so an icon rebuilt by the once-a-second
// redraw blinks once a second. The numbers may change; the icons must be the same elements throughout.
test('the icons on the tiles, the clock and the tidy button stay put while the numbers move', async ({page, request}) => {
  const w = await enter(page, request, 'Steady Stella');
  await sql(`update wb.towers set mana = 100, lore = 50, odd = 2, blades = 159, tea = 0.9, minions = 60, settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`update wb.floors set mess = 'confetti', mess_until = now() + interval '3 hours' where wizard_id = $1`, [w.id]);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await expect(page.locator('#res .stat')).toHaveCount(5);
  await expect(page.locator('#tw-tidy img')).toHaveCount(1);
  const out = await page.evaluate(async () => {
    const {S} = await import('/js/play/state.js');
    // a rate high enough that Mana reads differently every second
    S.tw.rates.mana = 600;
    const spots = ['#res', '#tw-clock', '#tw-tidy'], icons = () => spots.map(q => [...document.querySelectorAll(q + ' img')]);
    const mana = () => document.querySelector('#res .stat b').textContent;
    const before = icons(), was = mana(); let added = 0;
    const mo = new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeName === 'IMG' || (n.querySelector && n.querySelector('img'))) added++; });
    for (const q of spots) mo.observe(document.querySelector(q), {childList: true, subtree: true});
    await new Promise(r => setTimeout(r, 3300));
    const after = icons();
    return {counts: before.map(l => l.length), same: before.map((l, i) => l.every((x, j) => x === after[i][j])), added, moved: mana() !== was};
  });
  expect(out).toEqual({counts: [5, 2, 1], same: [true, true, true], added: 0, moved: true});
});

test('repaint changes only what differs, and still swaps, adds and drops what it should', async ({page}) => {
  await page.goto('/play/?db=local');
  const out = await page.evaluate(async () => {
    const {repaint} = await import('/js/play/state.js');
    const el = document.createElement('div');
    repaint(el, '<img src="a.png" alt=""><b title="x">1</b> one');
    const img = el.firstChild, b = el.children[1];
    repaint(el, '<img src="a.png" alt=""><b class="y">2</b> two<i>new</i>');
    const kept = el.firstChild === img && el.children[1] === b, grown = el.innerHTML;
    repaint(el, '<b>3</b>');
    const swapped = el.innerHTML;
    repaint(el, '');
    return {kept, grown, swapped, empty: el.innerHTML};
  });
  expect(out).toEqual({kept: true, grown: '<img src="a.png" alt=""><b class="y">2</b> two<i>new</i>', swapped: '<b>3</b>', empty: ''});
});
