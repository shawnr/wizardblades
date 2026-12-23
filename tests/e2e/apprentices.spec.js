// Tap a named apprentice to read their life and diary, then follow them on screen.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call } from './util.js';

test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); });

test('an apprentice\'s life, diary, and following them on screen', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Diary Dee');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  const t = await call(request, 'wb_tower', {spell: w.spell});
  // the game clock started a few days ago (a game day is 3 real hours), and they came 3 game days back
  const [{value: clock}] = await sql(`select value from wb.config where key = 'clock'`);
  await sql(`update wb.config set value = value || jsonb_build_object('epoch', now() - interval '100 hours') where key = 'clock'`);
  await sql(`update wb.apprentices set joined_at = wb.game_start(wb.game_day(now()) - 3) + interval '1 minute' where wizard_id = $1`, [w.id]);
  // a life story so far, and a cold today
  await sql(`update wb.apprentices set story = '[{"day": "2026-12-10", "text": "Got a new wand"}]' where wizard_id = $1`, [w.id]);
  await sql(`insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values ($1, wb.game_day(now()), 'sick', 'hiccups', 1, 2)`, [t.apprentices[0].id]);
  // and a long-running rival
  const [riv] = await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Bramble Rook', 'hums') returning id`, [w.id]);
  await sql(`insert into wb.bonds (a, b, kind, since) values ($1, $2, 'rival', wb.game_day(now()) - 5)`, [t.apprentices[0].id, riv.id]);
  // a best friend, and a secret crush (only this card shows it)
  const [bf] = await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Moss Wren', 'hums') returning id`, [w.id]);
  const [cr] = await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Juniper Vale', 'hums') returning id`, [w.id]);
  await sql(`insert into wb.bonds (a, b, kind, since) values ($1, $2, 'best', wb.game_day(now()))`, [t.apprentices[0].id, bf.id]);
  await sql(`insert into wb.bonds (a, b, kind, since, by_id) values ($1, $2, 'crush', wb.game_day(now()), $1)`, [t.apprentices[0].id, cr.id]);
  await sql(`update wb.bigbads set arrives_at = now() + interval '13 hours', variant = (select key from wb.bigbad_variants order by length(name) desc limit 1) where outcome is null`);
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  await page.locator(`#named button[data-app="${t.apprentices[0].id}"]`).click();
  const card = page.locator('#app-card');
  await expect(card).toBeVisible();
  await expect(page.locator('#ap-name')).toHaveText(t.apprentices[0].name);
  // their picture is on the card, beside the name and inside the card
  const pic = page.locator('#ap-pic'); await expect(pic).toBeVisible();
  expect(await pic.evaluate(async i => { await i.decode(); return i.naturalWidth; })).toBeGreaterThan(40);
  const pb = await pic.boundingBox(), nb = await page.locator('#ap-name').boundingBox();
  expect(pb.x >= nb.x + nb.width || pb.x + pb.width <= nb.x).toBe(true);
  await expect(page.locator('#ap-traits')).toContainText('Likes');
  await expect(page.locator('#ap-traits')).toContainText('Afraid of');
  await expect(page.locator('#ap-bio')).toContainText('Grew up');
  await expect(page.locator('#ap-now')).toContainText('has the hiccups');
  await expect(page.locator('#ap-story')).toContainText('Got a new wand');
  await expect(page.locator('#ap-people')).toContainText('Rival: Bramble Rook.');
  await expect(page.locator('#ap-people')).toContainText('Sweet on: Juniper Vale.');
  await expect(page.locator('#ap-people')).toContainText('Best friend: Moss Wren.');
  await expect(page.locator('#ap-diary li')).toHaveCount(3);   // three finished days; today's page comes tomorrow
  await expect(page.locator('#ap-diary li').first()).toContainText(/hearth/i);
  // pages are headed by the game date on the wizards' calendar, yesterday's on top; the old story
  // line, from before the clock, sits under "Long ago"
  const today = (await sql(`select wb.game_day_n(wb.game_day(now())) n`))[0].n;
  const [{d: yday}] = await sql(`select to_char(wb.game_date($1), 'FMDay, FMMonth FMDD') || ', Year ' || extract(year from wb.game_date($1))::int d`, [today - 1]);
  await expect(page.locator('#ap-diary li b').first()).toHaveText(yday);
  // (the life sim may have added a line of its own today, under today's date)
  const old = page.locator('#ap-story > li.day').filter({has: page.locator('b.dh', {hasText: 'Long ago'})});
  await expect(old).toHaveCount(1);
  await expect(old.locator('li')).toHaveText(['Got a new wand']);
  await page.locator('#ap-follow').click();
  await expect(card).toBeHidden();
  await expect(page.locator('#tw-where')).toContainText('Hearth');
  expect(await page.evaluate(() => window.wbFollowing())).toBe(t.apprentices[0].name);
  // a Big Bad with a long name, due today: its alarm must not cover the zoom-out button
  await expect(page.locator('#tw-alert')).toBeVisible();
  const up = await page.locator('#tw-up').boundingBox(), alarm = await page.locator('#tw-alert').boundingBox();
  expect(up.x + up.width).toBeLessThanOrEqual(alarm.x);
  await page.waitForTimeout(500);
  await page.locator('#tw-up').click();
  expect(await page.evaluate(() => window.wbFollowing())).toBeNull();
  // the whole tower shows the game clock
  const [{d: now}] = await sql(`select to_char(wb.game_date($1), 'FMMon FMDD') || ', Year ' || extract(year from wb.game_date($1))::int d`, [today]);
  await expect(page.locator('#tw-clock')).toHaveText(new RegExp(`^\\d{1,2}:\\d\\d (am|pm) ${now.replace(/, Year.*/, '')}$`));
  await sql(`update wb.config set value = $1 where key = 'clock'`, [clock]);
  expect(errors).toEqual([]);
});

// Their day goes on: Follow walks with them from floor to floor, says what they are doing and until
// when, and the card shows today's whole timetable. Sleepers lie still with z's over them.
test('following an apprentice through their day, floor to floor', async ({page, request}) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const w = await makeWizard(request, 'Routine Rue');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'kitchen'), ($1, 2, 'library')`, [w.id]);
  await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Snoozy Moss', 'snores')`, [w.id]);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const [me, sleeper] = t.apprentices;
  // The real timetable is only known on the day, so the test moves them by hand: first at work in
  // the Library with the shift already over, then (when the page asks again) gone down to supper.
  let moved = false;
  await page.route('**/rest/v1/rpc/wb_tower', async route => {
    const res = await route.fetch(), body = await res.json();
    if (body && body.apprentices) for (const a of body.apprentices){
      if (a.id === me.id) Object.assign(a, moved
        ? {at: 1, what: 'meal', doing: 'having supper in the Kitchen', until: new Date(Date.now() + 3600e3).toISOString(), until_m: 1200}
        : {at: 2, what: 'work', doing: 'at work in the Library', until: new Date(Date.now() - 5e3).toISOString()});
      if (a.id === sleeper.id) Object.assign(a, {at: 2, what: 'sleep', doing: 'asleep by the Hearth', until: new Date(Date.now() + 3600e3).toISOString()});
    }
    await route.fulfill({response: res, json: body});
  });
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  await page.locator('#named-wrap summary').click();
  await expect(page.locator('#named')).toContainText('Now at work in the Library.');
  await page.locator(`#named button[data-app="${me.id}"]`).click();
  // the card: their day so far, ending with what they are doing now, and nothing later
  await expect(page.locator('#ap-day-wrap')).toBeVisible();
  await expect(page.locator('#ap-day li.now')).toHaveCount(1);
  await expect(page.locator('#ap-day li').last()).toHaveClass('now');
  await expect(page.locator('#ap-day li').first()).toContainText(/asleep/i);
  await expect(page.locator('#ap-day li b').first()).toHaveText('12:00 am');   // game times: the day starts at midnight
  await expect(page.locator('#ap-day-note')).toContainText('no Dormitory');
  moved = true;
  await page.locator('#ap-follow').click();
  // their shift was over, so the page asks where they went, and the view goes down with them
  await expect(page.locator('#tw-where')).toContainText('Kitchen');
  await expect(page.locator('#tw-follow')).toContainText(`Down to the Kitchen. Following ${me.name}: having supper in the Kitchen, until 8:00 pm.`);
  await expect.poll(() => page.evaluate(() => window.wbFloorView && window.wbFloorView.followed && window.wbFloorView.followed.name)).toBe(me.name);
  // tapping the line opens their card again
  await page.locator('#tw-follow').click();
  await expect(page.locator('#app-card')).toBeVisible();
  await page.locator('#ap-close').click();
  // the floor above has a sleeper, lying still with z's
  await page.locator('#tw-next').click();
  expect(await page.evaluate(() => window.wbFollowing())).toBeNull();   // looking elsewhere stops following
  await expect(page.locator('#tw-follow')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.wbFloorView && window.wbFloorView.kind)).toBe('library');
  await expect.poll(() => page.evaluate(() => (window.wbFloorView.named || []).find(a => a.name === 'Snoozy Moss'))).toEqual({name: 'Snoozy Moss', what: 'sleep', asleep: true});
  expect(errors).toEqual([]);
});
