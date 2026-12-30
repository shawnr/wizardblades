// The Codex: the players' guide at /codex/, one chapter at a time, in the game's own art.
// It opens in a new tab from the tower's top bar.
import { test, expect } from './fixtures.js';
import { asWizard, makeWizard, call, sql, resetLimits, visible } from './util.js';

test.beforeEach(async () => { await resetLimits(); });

const watch = page => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  return errors;
};

test('getting started comes first, with the server\'s numbers and the game\'s art', async ({page}) => {
  const errors = watch(page);
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await page.goto('/codex/?db=local');
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#start h1')).toHaveText('Getting started');
  await expect(page.locator('.cx-page:visible')).toHaveCount(1);
  await expect(page).toHaveTitle(/Getting started · The Wizard Blades Codex/);
  // numbers come from wb_codex, never typed into the page
  await expect(page.locator('#start [data-n=conjure_at]').first()).toHaveText(`${e.conjure_at} minions`);
  await expect(page.locator('#start [data-n=floor_cost]').first()).toHaveText(`about ${e.floor_cost} Mana`);
  await expect(page.locator('#start [data-n=builders_after]').first()).toHaveText(`${e.builders_after} floors`);
  // the hero picture is drawn from the atlas
  await expect.poll(() => page.evaluate(() => window.wbCodex.art)).toBe(true);
  const lit = await page.locator('#start canvas[data-art=hero]').evaluate(cv => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++;
    return {w: cv.width, n};
  });
  expect(lit.w).toBe(960); expect(lit.n).toBeGreaterThan(500);
  // the Codex nudges players to experiment, but never promises they can't fail (Shawn, Dec 19)
  const book = await page.locator('main').evaluate(m => m.textContent);
  // readers are past the card gate already, so the Codex never explains it (Shawn, Dec 19)
  expect(book).not.toMatch(/card gate|rebuild your card|pieces back together/i);
  expect(book).not.toMatch(/soot/i);   // minions are just sprites (Shawn, Dec 19)
  expect(book).not.toMatch(/knock your tower down|nobody (ever )?gets hurt|can(no|')t fail|never more than everyone can handle/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('chapters turn by link and by address, and the next link walks through them all', async ({page}) => {
  const errors = watch(page);
  await page.goto('/codex/?db=local#trouble');
  await expect(page.locator('#trouble')).toBeVisible();
  await expect(page.locator('#start')).toBeHidden();
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await expect(page.locator('#trouble [data-n="rules.tidy_mana"]').first()).toHaveText(`${e.tidy_mana} Mana`);
  await expect(page.locator('#trouble [data-n="rules.waves"]').first()).toHaveText(`${e.siege_waves} waves`);
  // the chapter list: a button on phones, a sidebar on wide screens
  const menu = page.locator('#cx-menu');
  if (await menu.isVisible()){ await menu.click(); await expect(menu).toHaveAttribute('aria-expanded', 'true'); }
  await page.locator('#cx-chapters > li > a[href="#folk"]').click();
  await expect(page.locator('#folk')).toBeVisible();
  await expect(page.locator('#cx-chapters > li > a[href="#folk"]')).toHaveAttribute('aria-current', '');
  if (await menu.isVisible()) await expect(page.locator('#cx-toc')).toBeHidden();
  // a game day in real hours, from the game clock
  const [{value: clock}] = await sql(`select value from wb.config where key = 'clock'`);
  await expect(page.locator('#folk [data-n=game_hours]').first()).toHaveText(`${clock.day_s / 3600} real hours`);
  // walk every chapter with the Next links and land back at the start
  await page.goto('/codex/?db=local#start');
  const seen = [];
  for (let i = 0; i < 13; i++){
    const id = await page.locator('.cx-page:visible').getAttribute('id'); seen.push(id);
    await page.locator(`#${id} .cx-next a`).click();
    await expect(page.locator('#' + id)).toBeHidden();
  }
  expect(seen).toEqual(['start', 'controls', 'stuff', 'mood', 'floors', 'folk', 'running', 'trouble', 'wizard', 'neighbours', 'spell', 'tips', 'glossary']);
  await expect(page.locator('#start')).toBeVisible();
  // an unknown chapter shows the first one
  await page.goto('/codex/?db=local#nowhere');
  await expect(page.locator('#start')).toBeVisible();
  expect(errors).toEqual([]);
});

test('every floor kind has a card with its room, when it unlocks, and your school\'s favourite', async ({page}) => {
  const errors = watch(page);
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await page.goto('/codex/?db=local#floors');
  const kinds = await page.evaluate(async () => Object.keys((await import('/js/towerart.js')).KINDS));
  await expect(page.locator('.cx-floor')).toHaveCount(kinds.length);
  await expect(page.locator('.cx-floor[data-kind=maze] .when')).toHaveText(`Unlocks at ${e.unlock.maze} floors`);
  await expect(page.locator('.cx-floor[data-kind=kitchen] .when')).toHaveText('Ready from the start');
  await expect(page.locator('.cx-floor[data-kind=hearth] .when')).toHaveText('Every tower starts with one');
  // in unlock order
  const at = await page.locator('.cx-floor').evaluateAll((els, U) => els.map(el => U[el.dataset.kind] || 0), e.unlock);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  // every room is drawn
  await expect.poll(() => page.locator('.cx-floor canvas[data-drawn]').count()).toBe(kinds.length);
  await expect(page.locator('canvas[data-art=tower]')).toHaveJSProperty('width', await page.locator('canvas[data-art=tower]').evaluate(cv => cv.width));
  expect(await page.locator('canvas[data-art=tower]').evaluate(cv => cv.height > cv.width)).toBe(true);
  // no favourite until you say your school; Fire likes the Forge, and the Codex remembers
  await expect(page.locator('.cx-floor.fav')).toHaveCount(0);
  await page.locator('#cx-school-pick button[data-school=fire]').click();
  await expect(page.locator('.cx-floor.fav')).toHaveAttribute('data-kind', 'forge');
  await expect(page.locator('.cx-floor.fav .fav-note')).toHaveText('Your school\'s favourite');
  await expect(page.locator('#floors [data-n=affinity_pct]').first()).toHaveText(`${Math.round((e.affinity - 1) * 100)}% better`);
  await page.reload();
  await expect(page.locator('#cx-school-pick button[data-school=fire]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cx-floor.fav')).toHaveAttribute('data-kind', 'forge');
  await page.locator('#cx-school-pick button[data-school=weather]').click();
  await expect(page.locator('.cx-floor.fav')).toHaveAttribute('data-kind', 'rooftop');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('without the crows the Codex still reads, in words instead of numbers', {tag: '@once'}, async ({page}) => {
  await page.route('**/rest/v1/rpc/wb_codex', r => r.abort());
  await page.goto('/codex/?db=local#start');
  await expect(page.locator('#start [data-n=conjure_at]').first()).toHaveText('enough minions');
  await page.goto('/codex/?db=local#running');
  await expect(page.locator('#cx-spells tbody')).toContainText('The crows could not fetch this list');
  await page.goto('/codex/?db=local#floors');
  await expect(page.locator('.cx-floor[data-kind=maze]')).toBeVisible();
  await expect(page.locator('.cx-floor[data-kind=maze] .when')).toHaveCount(0);
});

test('the tower\'s top bar opens the Codex in a new tab', async ({page, request}) => {
  await sql('delete from wb.towers');
  const w = await makeWizard(request, 'Reading Rowan');
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  await page.goto('/play/?db=local');
  await visible(page, 'tower');
  const link = page.locator('#codex-link');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('target', '_blank');
  const [tab] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
  await tab.waitForLoadState();
  expect(new URL(tab.url()).pathname).toBe('/codex/');
  await expect(tab.locator('#start h1')).toBeVisible();
  // the link sits in the top bar without pushing anything off a phone screen
  const bar = await page.locator('.appbar').boundingBox(), box = await link.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(bar.y); expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('the search finds sections, glossary words and list rows, and Enter goes there', async ({page}) => {
  const errors = watch(page);
  await page.goto('/codex/?db=local#start');
  const menu = page.locator('#cx-menu');
  if (await menu.isVisible()) await menu.click();
  const q = page.locator('#cx-q');
  await q.fill('foreman');
  await expect(page.locator('#cx-results a').first()).toContainText('Foreman');
  await q.press('Enter');
  await expect(page.locator('#running')).toBeVisible();
  await expect(page).toHaveURL(/#foreman$/);
  await expect(page.locator('#cx-results')).toBeHidden();
  // a spell from the server's list is a place too
  await expect.poll(() => page.locator('#cx-spells tbody tr').count()).toBeGreaterThan(1);
  const spell = await page.locator('#cx-spells tbody tr').nth(1).locator('th').textContent();
  if (await menu.isVisible()) await menu.click();
  await q.fill(spell.toLowerCase());
  await q.press('Enter');
  await expect(page.locator('#running')).toBeVisible();
  await expect(page.locator(`#cx-spells tbody tr`).nth(1)).toHaveClass(/cx-hit/);
  // nonsense finds nothing, politely
  if (await menu.isVisible()) await menu.click();
  await q.fill('zzyzx');
  await expect(page.locator('#cx-results')).toContainText('Nothing in the Codex by that name');
  await q.press('Escape');
  await expect(page.locator('#cx-results')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a deep link opens the right chapter at the right place, with its sections listed', async ({page}) => {
  const errors = watch(page);
  await page.goto('/codex/?db=local#t-mood');
  await expect(page.locator('#tips')).toBeVisible();
  await expect(page.locator('#t-mood')).toBeInViewport();
  await expect(page.locator('#cx-chapters > li > a[href="#tips"]')).toHaveAttribute('aria-current', '');
  const secs = page.locator('#cx-chapters .cx-sections a');
  await expect(secs).toHaveCount(await page.locator('#tips h2[id]').count());
  await expect(secs.first()).toHaveAttribute('href', '#good-habits');
  // a glossary word links back into the chapters
  await page.goto('/codex/?db=local#mana');
  await expect(page.locator('#mana')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the lists come straight from the game: studies, defenses, spells, Big Bads, attackers and the shop', async ({page}) => {
  const errors = watch(page);
  const n = async t => (await sql(`select count(*)::int n from ${t}`))[0].n;
  await page.goto('/codex/?db=local#running');
  await expect(page.locator('#cx-studies tbody tr')).toHaveCount(await n('wb.upgrades'));
  await expect(page.locator('#cx-defenses tbody tr')).toHaveCount(await n('wb.defense_kinds'));
  await expect(page.locator('#cx-spells tbody tr')).toHaveCount((await sql('select count(*)::int as k from wb.spell_kinds where gear is null'))[0].k);
  const [fb] = await sql(`select name from wb.spell_kinds where 'forge' = any(kinds) order by ord limit 1`);
  await expect(page.locator('#cx-spells tbody tr', {hasText: fb.name})).toContainText('Forge');
  await page.goto('/codex/?db=local#trouble');
  await expect(page.locator('#cx-bigbads tbody tr')).toHaveCount(await n('wb.bigbad_kinds'));
  await expect(page.locator('#cx-foes li')).toHaveCount(await n('wb.foes'));
  await expect(page.locator('#foe-medusas')).toContainText('dark spectacles as a courtesy');
  // the rank words and the look steps, from econ.power
  const [{power}] = await sql(`select value->'power' as power from wb.config where key = 'econ'`);
  await page.goto('/codex/?db=local#ranks');
  await expect(page.locator('#cx-ranks tbody tr')).toHaveCount(power.ranks.length);
  await expect(page.locator('#cx-ranks tbody tr').last()).toContainText(`${power.ranks.at(-1).word}${power.ranks.at(-1).at} and up`);
  await expect(page.locator('#cx-tiers tbody tr')).toHaveCount(power.tiers.length);
  await expect(page.locator('#cx-tiers tbody tr').nth(1)).toContainText(`${power.tiers[1].at} to ${power.tiers[2].at - 1}`);
  await page.goto('/codex/?db=local#neighbours');
  for (const kind of ['decoration', 'prank', 'gift'])
    await expect(page.locator(`#cx-shop-${kind} tbody tr`)).toHaveCount((await sql(`select count(*)::int n from wb.shop_items where kind = $1`, [kind]))[0].n);
  await page.goto('/codex/?db=local#wizard');
  await expect(page.locator('#cx-schools li[data-school=fire] .fav')).toHaveText('Favourite floor: Forge.');
  expect(await page.evaluate(() => window.wbCodex.recipe({kinds: ['forge', 'forge'], min_level: 2}))).toBe('2 Forges, at level 2');
  expect(await page.evaluate(() => window.wbCodex.recipe({kinds: [], distinct_kinds: 0}))).toBe('Every wizard knows it');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('screenshots carry numbered callouts that match their legends', async ({page}) => {
  const errors = watch(page);
  await page.goto('/codex/?db=local#start');
  const fig = page.locator('#start figure.cx-fig[data-shot=tower]');
  await expect(fig.locator('img')).toBeVisible();
  await expect.poll(() => fig.locator('svg.cx-callouts g.co').count()).toBeGreaterThan(3);
  const legend = await fig.locator('.cx-legend li[data-n]').count();
  await expect(fig.locator('svg.cx-callouts g.co')).toHaveCount(legend);
  await expect(fig.locator('.cx-legend li[data-n]').first()).toHaveAttribute('data-n', '1');
  await expect(fig.locator('svg .co-num').first()).toHaveText('1');
  // the picture loaded and fits the column
  expect(await fig.locator('img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  const shot = await fig.locator('.cx-shot').boundingBox(), page_ = await page.locator('#start').boundingBox();
  expect(shot.x + shot.width).toBeLessThanOrEqual(page_.x + page_.width + 1);
  // every figure in the book has a picture on disk and boxes for every legend item
  const shots = await page.evaluate(() => window.wbCodex.shots);
  const figs = await page.locator('figure.cx-fig').evaluateAll(fs => fs.map(f => ({shot: f.dataset.shot, keys: [...f.querySelectorAll('.cx-legend li[data-co]')].map(l => l.dataset.co)})));
  expect(figs.length).toBeGreaterThanOrEqual(7);
  for (const f of figs){
    expect(shots[f.shot], f.shot).toBeTruthy();
    const missing = f.keys.filter(k => !shots[f.shot].boxes[k]);
    expect(missing.length, `${f.shot}: ${missing}`).toBeLessThanOrEqual(1);
  }
  // hovering a legend line lights its box
  await fig.locator('.cx-legend li[data-co=drawer]').hover();
  await expect(fig.locator('g.co[data-co=drawer]')).toHaveClass(/on/);
  expect(errors).toEqual([]);
});

test('the Codex keeps up with the game: tags, the home title, day and night, Arsenal readiness', async ({page}) => {
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await page.goto('/codex/?db=local#tags');
  await expect(page.locator('#neighbours')).toBeVisible();
  await expect(page.locator('#tags')).toContainText('@');
  await expect(page.locator('#g-tag')).toHaveText('Tag');
  const book = await page.locator('main').evaluate(m => m.textContent);
  expect(book).toContain('Wizard Blades');                       // the title goes home
  expect(book).toMatch(/whole tower from anywhere/);
  expect(book).toMatch(/Dawn comes up pink/);
  // the readiness words on an attack card are the game's own, first and last
  expect(book).toContain(e.gear.ready[0][1]);
  expect(book).toContain(e.gear.ready[e.gear.ready.length - 1][1]);
  // every craze it names is one apprentices can catch
  expect(book).not.toMatch(/kite flying|competitive knitting/);
  for (const k of ['yoyo', 'kendama', 'begleri', 'snail_racing', 'silly_walks', 'backwards_talk'])
    expect((await sql(`select count(*)::int n from wb.life_events where key = $1`, [k]))[0].n, k).toBeGreaterThan(0);
});

test('the Codex keeps up with the game: the mop, fewer diary pages, the tower log, the Tomes, one wizard per address', async ({page}) => {
  const errors = watch(page);
  // the mop on the scene has its own callout in the tower picture
  await page.goto('/codex/?db=local#tower-screen');
  const fig = page.locator('#start figure.cx-fig[data-shot=tower]');
  await expect.poll(() => fig.locator('svg.cx-callouts g.co[data-co=mop]').count()).toBe(1);
  await expect(fig.locator('.cx-legend li[data-co=mop]')).toContainText('Tidy');
  // Tidy lives in the Mood lane now, beside the Tea
  await expect(page.locator('#fixing-mood')).toBeAttached();
  expect(await page.locator('#mood').textContent()).toMatch(/Mood lane lists each messy floor/);
  // the Tomes have a section of their own, found by search and by deep link
  const menu = page.locator('#cx-menu');
  if (await menu.isVisible()) await menu.click();
  await page.locator('#cx-q').fill('tomes');
  await expect(page.locator('#cx-results a').first()).toContainText('Tomes of History');
  await page.goto('/codex/?db=local#tomes');
  await expect(page.locator('#neighbours')).toBeVisible();
  await expect(page.locator('#tomes')).toBeInViewport();
  const book = await page.locator('main').evaluate(m => m.textContent);
  expect(book).toMatch(/EPUB/);
  expect(book).toMatch(/any tower you visit/);
  await expect(page.locator('#tower-log')).toBeAttached();
  await expect(page.locator('#g-tomes')).toHaveText('Tomes of History');
  // diaries skip ordinary days, and the old line that every day goes in the diary is gone
  expect(book).toMatch(/Most ordinary days go unwritten/);
  expect(book).not.toMatch(/it all goes in the diar/);
  // the maker asks for an address, one wizard each, and crow post is no longer called optional
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  await expect(page.locator('#crow-post + p [data-n="per_address"]')).toHaveText(`${e.wizards_per_email} wizard`);
  expect(book).not.toMatch(/Crow post is optional/);
  // the drawer's jump chips include the parts under the lanes, by the names the game gives them
  const chips = await import('node:fs').then(fs => fs.readFileSync(new URL('../../js/play/folds.js', import.meta.url), 'utf8'));
  for (const c of ['Apprentices', 'Tomes', 'Log']){ expect(chips).toContain(`'${c}'`); expect(book).toContain(c); }
  expect(errors).toEqual([]);
});

test('a screenshot never squeezes in beside the tower picture, at any width', async ({page}) => {
  const errors = watch(page);
  for (let width = 540; width <= 1600; width += 60){
    await page.setViewportSize({width, height: 900});
    await page.goto('/codex/?db=local#floors');
    const art = page.locator('#floors canvas.cx-art.tower'), fig = page.locator('#floors figure.cx-fig');
    await expect(fig.locator('.cx-legend li').first()).toBeVisible();
    await expect.poll(async () => (await art.boundingBox()).height).toBeGreaterThan(100);   // painted at full size
    // how far the picture reaches down depends on the reader's fonts and zoom; stretch it, and slim it so there is room beside it, so it always
    // reaches past where the screenshot would start
    await art.evaluate(c => { if (getComputedStyle(c).float !== 'none') { c.style.height = '1100px'; c.style.width = '120px'; } });
    const a = await art.boundingBox(), f = await fig.boundingBox(), li = await fig.locator('.cx-legend li').first().boundingBox();
    // the figure starts below the floated tower picture, never in the strip beside it
    expect(f.y, `width ${width}`).toBeGreaterThanOrEqual(a.y + a.height - 1);
    expect(li.width, `legend width at ${width}`).toBeGreaterThan(160);
  }
  // and every other annotated screenshot in the book clears floats the same way
  for (const c of await page.locator('figure.cx-fig').evaluateAll(fs => fs.map(f => getComputedStyle(f).clear))) expect(c).toBe('both');
  expect(errors).toEqual([]);
});
