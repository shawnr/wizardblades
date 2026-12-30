// Health bars in battles: the attacker's on the left and your side's on the right, live at the gate,
// live against the Big Bad, and in the replay, with the damage dealt and what was held off.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.describe.configure({mode: 'serial'});
const clean = async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key in ('threat', 'bb_threat')`); };
test.afterAll(clean);
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await clean(); });

async function enter(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library'), ($1, 3, 'forge')`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});
  await asWizard(page, w.spell);
  return w;
}
const band = (w, foe, secs) => sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck) values ($2, now() - interval '20 minutes', now() + make_interval(secs => $3), array[$1::uuid], 800, 470, 1)`, [w.id, foe, secs]);
const meter = (page, box, who) => page.locator(`${box} .hp-side[data-who=${who}] .hp-bar`);
const value = async m => Number(await m.getAttribute('aria-valuenow'));

test('a band at the gate: both bars show, and your strike takes a bite out of theirs', async ({page, request}, info) => {
  const w = await enter(page, request, 'Healthy Hal');
  await sql('delete from wb.bigbads');
  await sql(`update wb.towers set blades = 60, gear = '{"swordstaff": 60}', settled_at = now() where wizard_id = $1`, [w.id]);
  await sql(`update wb.config set value = '3' where key = 'threat'`);
  await band(w, 'geese', 100);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  const foe = meter(page, '#sg-hp', 'foe'), us = meter(page, '#sg-hp', 'us');
  await expect(foe).toBeVisible(); await expect(us).toBeVisible();
  await expect(foe).toHaveAttribute('aria-label', 'The band: health');
  await expect(us).toHaveAttribute('aria-label', 'Your tower: health');
  await expect(page.locator('#sg-hp')).toContainText('damage dealt');
  await expect(page.locator('#sg-hp')).toContainText(/Held off [\d.]+ of [\d.]+/);
  // the attacker is on the left, as on the field
  expect((await foe.boundingBox()).x).toBeLessThan((await us.boundingBox()).x);
  const was = await value(foe);
  await page.locator('#sg-moves .cmd[data-key=move_swordstaff]').click();
  await expect.poll(() => value(foe)).toBeLessThan(was);
  await expect.poll(() => page.evaluate(() => window.wbBattle.hits.some(h => /^−/.test(h)))).toBe(true);   // the damage floats up over them
  if (process.env.SHOTS) await page.screenshot({path: `${process.env.SHOTS}/gate-${info.project.name}.png`});
});

test('the Big Bad: every tower shares one bar, and the bars leave the battle in view', async ({page, request}, info) => {
  await enter(page, request, 'Sturdy Stu');
  await sql(`update wb.bigbads set arrives_at = now() - interval '7 minutes', luck = 1, variant = 'careers_fair', moods = '{muddle,muddle,muddle,muddle,muddle}' where outcome is null`);
  await page.goto('/play/?db=local');
  await expect(page.locator('#siege-hud')).toBeVisible();
  await expect(page.locator('#sg-hp')).toContainText('The Big Bad');
  await expect(page.locator('#sg-hp')).toContainText('All the towers');
  expect(await value(meter(page, '#sg-hp', 'foe'))).toBeLessThan(100);
  const vh = page.viewportSize().height, top = await page.locator('#siege-hud .sg-top').boundingBox(), bottom = await page.locator('#siege-hud .sg-bottom').boundingBox();
  expect(top.height + bottom.height).toBeLessThan(vh*.3);
  await page.locator('#sg-cmds .cmd[data-key=spark]').click();
  await expect.poll(() => page.evaluate(() => window.wbBattle.casts)).toBe(1);
  if (process.env.SHOTS){ await page.waitForTimeout(700); await page.screenshot({path: `${process.env.SHOTS}/siege-${info.project.name}.png`}); }
});

for (const [threat, outcome, empty] of [['0.05', 'rout', 'foe'], ['10', 'shenanigans', 'us']])
  test(`the replay drains the bars down to the result: ${outcome}`, async ({page, request}, info) => {
    const w = await enter(page, request, 'Replay Rex');
    await sql('delete from wb.bigbads');
    await sql(`update wb.config set value = $1::jsonb where key = 'threat'`, [threat]);
    await band(w, 'dragon', -1);
    await page.goto('/play/?db=local');
    await visible(page, 'tower').catch(() => {});
    await expect(page.locator('#rp-hp')).toBeVisible();
    expect(await value(meter(page, '#rp-hp', 'us'))).toBe(100);   // it starts whole
    await expect(page.locator('#rp-hp')).toContainText('The beast');
    await expect(page.locator('#chipL')).toBeHidden();   // nothing sits on top of the bars
    // the Skip button stays clear of the bars
    const box = await page.locator('#rp-hp').boundingBox(), skip = await page.locator('#tw-skip').boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(skip.x);
    if (process.env.SHOTS){ await page.waitForFunction(() => window.wbBattle.p > .67); await page.screenshot({path: `${process.env.SHOTS}/replay-${outcome}-${info.project.name}.png`}); }
    await page.evaluate(async () => { (await import('/js/towerart.js')).replay.start -= 6; });   // move the show on six seconds
    await expect.poll(() => value(meter(page, '#rp-hp', empty)), {timeout: 20000}).toBe(0);
    expect(await value(meter(page, '#rp-hp', empty === 'foe' ? 'us' : 'foe'))).toBeGreaterThan(0);
    await page.locator('#tw-skip').click();
    await expect(page.locator('#rp-hp')).toBeHidden();
    await expect(page.locator('#replay-card')).toBeVisible();
  });
