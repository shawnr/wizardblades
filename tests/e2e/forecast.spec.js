// The Big Bad's forecast in the tower panel, and its announcement in the Chronicle: both in the reader's own time.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

const AT = '2030-01-10T14:57:00Z';   // Thursday: 6:57 AM Pacific, 9:57 AM in New York, 11:57 PM in Tokyo
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.odds_cache');
  await sql(`delete from wb.chronicle where not wb.tower_news(kind)`); await sql('delete from wb.bigbads'); await sql('select wb.schedule_bigbad()'); });
test.afterAll(async () => { await sql('delete from wb.odds_cache'); await sql(`delete from wb.chronicle where kind = 'bigbad'`); await sql('delete from wb.bigbads'); await sql('select wb.schedule_bigbad()'); });
async function enter(page, request, name){
  const w = await makeWizard(request, name, {school: 'fire', hat: 'cone', beard: 'long', robe: 'slim', staff: 'crystal'});
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470}); await call(request, 'wb_tower', {spell: w.spell});
  await asWizard(page, w.spell); return w;
}
const open = async page => { await page.goto('/play/?db=local'); await visible(page, 'tower'); };

for (const [zone, day, time, name, words] of [
  ['America/New_York', 'Thursday, Jan 10', '9:57 AM', 'Eastern', 'Thursday the 10th of January at 9:57 in the morning, your time'],
  ['Asia/Tokyo', 'Thursday, Jan 10', '11:57 PM', 'Japan', 'Thursday the 10th of January at 11:57 in the evening, your time'],
  ['Pacific/Auckland', 'Friday, Jan 11', '3:57 AM', 'New Zealand', 'Friday the 11th of January at 3:57 in the morning, your time'],
]) test.describe(zone, () => {
  test.use({timezoneId: zone, locale: 'en-US'});
  test('the panel and the Chronicle both give the time on the reader\'s own clock', async ({page, request}) => {
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await enter(page, request, 'Zoned Zed');
    await sql(`update wb.bigbads set variant = 'tall_visitors', arrives_at = $1 where outcome is null`, [AT]);
    await sql(`update wb.chronicle set when_at = $1, text = 'Be it known that the Very Tall Visitors shall come upon the land on Thursday the 10th of January at 6:57 in the morning, Pacific reckoning (a day yet uncounted by the wizards'' calendar). Bring biscuits.' where kind = 'bigbad'`, [AT]);
    await open(page);
    const when = page.locator('#bb-when');
    await expect(when.locator('time')).toHaveText(time);
    await expect(when.locator('.bb-lead')).toHaveText(day);
    await expect(when.locator('.bb-yours')).toHaveText(`Your time ${name}`);
    // the whole fight is on the same clock
    await expect(page.locator('#bb-clock span').first()).toContainText(time);
    await page.locator('#nav button[data-go="board"]').click();
    const line = page.locator('#chron li', {hasText: 'Very Tall Visitors'}).last();
    await expect(line).toContainText(`shall come upon the land on ${words} (a day yet uncounted by the wizards' calendar). Bring biscuits.`);
    await expect(line).not.toContainText('Pacific reckoning');
    expect(errors).toEqual([]);
  });
});

test('the waves: moods a new wizard can read, the rest unknown, and the current one lit', async ({page, request}) => {
  await enter(page, request, 'Wavy Wes');
  await sql(`update wb.bigbads set variant = 'soup_rain', moods = '{charge,muddle,scheme,sneak,scheme}' where outcome is null`);
  await open(page);
  const waves = page.locator('#bb-waves li');
  await expect(waves).toHaveCount(5);
  await expect(waves.nth(0)).toHaveText('Heralds 1ChargingMight');
  await expect(waves.nth(1)).toHaveText('Heralds 2MuddledLuck, Any');
  await expect(waves.nth(2)).toHaveText('Bar 1Unknown?');
  await expect(page.locator('#bb-key')).toContainText('Wiser wizards can read further ahead');
  await expect(page.locator('#bb-fear')).toBeHidden();
  // its portrait is really drawn, and nothing spills out of the card
  await expect.poll(() => page.evaluate(() => { const c = document.querySelector('#bb-pic'); return c.width > 200 && c.height > 100 && c.getContext('2d').getImageData(c.width - 60, c.height/2, 1, 1).data[3]; })).toBe(255);
  expect(await page.evaluate(() => [...document.querySelectorAll('#bb-waves, #bb-waves li, #bb-clock, #bb-when')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.id || e.textContent))).toEqual([]);

  await sql(`update wb.bigbads set arrives_at = now() - interval '3 minutes' where outcome is null`);
  await page.reload();
  await expect(page.locator('#siege-hud')).toBeVisible();
  await expect(page.locator('#bb-waves li.now')).toHaveText('Heralds 2MuddledLuck, Any');
  await expect(page.locator('#bb-waves li.past')).toHaveCount(1);
  await expect(page.locator('#bb-when')).toContainText('Heralds are here. It lands at');
  await expect(page.locator('#bb-odds')).toHaveText('Spells decide the rest');
});

test('a panel opened from folded still gets its picture', async ({page, request}) => {
  await enter(page, request, 'Folded Fay');
  await page.addInitScript(() => localStorage.setItem('wb.folds', '["bigbad"]'));
  await open(page);
  await expect(page.locator('#bb-pic')).toBeHidden();
  await page.locator('#bigbad h4 .fold').click();
  await expect.poll(() => page.evaluate(() => document.querySelector('#bb-pic').height)).toBe(132);
});

test('who is in, how many wizards each bar needs, and that a pledge makes you one of them', async ({page, request}) => {
  const me = await enter(page, request, 'Handy Hal'), friends = [];
  for (const [i, name] of ['Pledging Pia', 'Idle Ike', 'Idle Una', 'Idle Oz'].entries()){
    const w = await makeWizard(request, name); friends.push(w);
    await call(request, 'wb_place', {spell: w.spell, x: [540, 670, 930, 1060][i], y: 470}); await call(request, 'wb_tower', {spell: w.spell});
  }
  await sql(`update wb.bigbads set arrives_at = now() + interval '3 hours' where outcome is null`);
  await sql('update wb.towers set mana = 5000');
  await open(page);
  const box = page.locator('#bb-hands'), bars = box.locator('li');
  await expect(box.locator('> p')).toHaveText('Nobody is in yet. Pledge, line up a plan or turn up, and you count.');
  await expect(bars).toHaveText(['Bar 1: 1 wizard', 'Bar 2: 2 wizards', 'Bar 3: 3 wizards']);
  await expect(box.locator('.met')).toHaveCount(0);
  await call(request, 'wb_plan', {spell: friends[0].spell, spells: ['spark']});
  await page.locator('#pledge').click();
  await expect(box.locator('> p')).toHaveText('2 wizards in so far: Handy Hal and Pledging Pia. You count.');
  await expect(box.locator('.met')).toHaveCount(2);
  // who brings what, and what nobody has packed
  const rows = box.locator('.bb-bring div');
  await expect(rows.locator('b')).toHaveText(['Handy Hal', 'Pledging Pia']);
  expect(await rows.first().locator('img').evaluateAll(l => l.map(i => i.alt).sort())).toEqual(['Shimmer', 'Spark']);
  await expect(box.locator('.bb-bring')).toContainText('Nobody has packed any Mending or Mischief yet.');
  expect(await page.evaluate(() => [...document.querySelectorAll('#bb-hands, #bb-hands li, #bb-hands .bb-bring div')].filter(e => e.scrollWidth > e.clientWidth + 1).length)).toBe(0);
  if (process.env.SHOTS) await box.screenshot({path: `${process.env.SHOTS}/hands-${test.info().project.name}.png`});
});
