// Screenshots of the real game for the Codex (/codex/), with the places its callouts point at.
// Start the test stack first (PORT=4300 node tests/stack/up.mjs), then:
//   TEST_DATABASE_URL=... node tools/codex/shots.mjs
// Writes art/codex/<shot>.webp and art/codex/shots.json ({shot: {w, h, boxes: {key: [x, y, w, h]}}},
// in the image's own pixels). The Codex draws a numbered box for each legend line that names a key.
import { chromium, devices, request as req } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sql, call, makeWizard, closeSql } from './helpers.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const OUT = root + 'art/codex/', BASE = `http://localhost:${process.env.PORT || 4300}`;
const DSF = 2;
mkdirSync(OUT, {recursive: true});
const api = await req.newContext({baseURL: BASE});

// ---------------------------------------------------------------- a lived-in tower
await sql('delete from wb.towers'); await sql('delete from wb.invasions'); await sql('delete from wb.bigbads');
const look = {school: 'trickery', hat: 'bent', beard: 'forked', robe: 'bell', staff: 'orb', skin: 2, hair: 0};
const me = await makeWizard(api, 'Merriwether', look);
const pal = await makeWizard(api, 'Bramblewick', {school: 'hedge', hat: 'wide', beard: 'none', robe: 'cloak', staff: 'crook', skin: 4, hair: 1});
await call(api, 'wb_place', {spell: me.spell, x: 800, y: 470});
await call(api, 'wb_place', {spell: pal.spell, x: 1000, y: 520});
const kinds = ['kitchen', 'library', 'garden', 'forge', 'observatory', 'mirrors', 'workshop', 'belfry', 'tearoom'];
for (const [i, k] of kinds.entries()) await sql('insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)', [me.id, i + 1, k]);
for (const [i, k] of ['kitchen', 'garden', 'library', 'forge'].entries()) await sql('insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)', [pal.id, i + 1, k]);
await sql(`update wb.towers set minions = 170, mana = 312, lore = 96, odd = 7, blades = 41, gear = '{"swordstaff": 22, "wandsword": 9, "tea": 6, "broom": 4}', tea = .82, foreman = true, clipboard = 1, queue = '{menagerie}' where wizard_id = $1`, [me.id]);
await sql(`update wb.towers set minions = 40, mana = 80 where wizard_id = $1`, [pal.id]);
// one floor left untidy by a band, so the mop shows on the scene and in the Mood lane
await sql(`update wb.floors set mess = 'teacups', mess_until = now() + interval '1 day' where wizard_id = $1 and idx = 5`, [me.id]);
await call(api, 'wb_tower', {spell: me.spell});
await call(api, 'wb_tower', {spell: pal.spell});
// a band of geese on its way to the neighbour, and the Big Bad on the calendar
await sql('delete from wb.invasions');
await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) select 'geese', now() - interval '3 minutes', now() + interval '24 minutes', array[$1::uuid], t.x, t.y from wb.towers t where t.wizard_id = $1`, [pal.id]);
await call(api, 'wb_tower', {spell: me.spell});

// ---------------------------------------------------------------- the browser
const browser = await chromium.launch();
const ctx = await browser.newContext({...devices['Pixel 7'], deviceScaleFactor: DSF, serviceWorkers: 'block'});
await ctx.addInitScript(([card, spell]) => {
  if (sessionStorage.getItem('wb.started')) return;
  sessionStorage.setItem('wb.started', '1');
  localStorage.setItem('wb.cfg', JSON.stringify({prod: {url: 'https://prod.invalid', key: 'test'}}));
  localStorage.setItem('wb.card', card); localStorage.setItem('wb.env', 'local'); localStorage.setItem('wb.spell.local', spell);
  localStorage.setItem('wb.seen', JSON.stringify({raid: 'x', bigbad: 'x'}));
}, [(await import('../../tests/stack/testcard.mjs')).TEST_CARD, me.spell]);
const page = await ctx.newPage();
page.on('pageerror', e => console.error('page error:', e.message));
await page.goto(`${BASE}/play/?db=local`);
await page.locator('#s-tower').waitFor();
await page.waitForFunction(() => (window.wbTowerHits() || []).length > 8);
const wait = ms => page.waitForTimeout(ms);
await wait(1500);

const shots = {};
// where an element is, in the screenshot's pixels (relative to clip)
async function box(sel, clip){
  const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error(`no box for ${sel}`);
  return [b.x - clip.x, b.y - clip.y, b.width, b.height].map(v => Math.round(v*DSF));
}
async function shot(name, targets, clip = null){
  const vp = page.viewportSize(); clip = clip || {x: 0, y: 0, width: vp.width, height: vp.height};
  const boxes = {};
  for (const [k, sel] of Object.entries(targets)) boxes[k] = typeof sel === 'string' ? await box(sel, clip) : sel.map(v => Math.round(v*DSF));
  const png = `/tmp/codex-${name}.png`;
  await page.screenshot({path: png, clip});
  execFileSync('python3', ['-c', `from PIL import Image; Image.open('${png}').convert('RGB').save('${OUT}${name}.webp', quality=82, method=6)`]);
  shots[name] = {w: Math.round(clip.width*DSF), h: Math.round(clip.height*DSF), boxes};
  console.log('shot', name);
}

// 1. the whole tower, drawer tucked away
if (await page.locator('#tw-handle').getAttribute('aria-expanded') === 'true') await page.locator('#tw-handle').click();
await wait(1200);
const hits = await page.evaluate(() => window.wbTowerHits());
const fr = await page.locator('#frame').boundingBox(), k = fr.width/1600;
const kitchen = hits.find(h => h.idx === 1);
await shot('tower', {name: '#chipL', clock: '#tw-where', codex: '#codex-link', zoom: '#tw-zoom', floor: [fr.x + kitchen.x*k, fr.y + kitchen.y*k, kitchen.w*k, kitchen.h*k], drawer: '#tw-peek', mop: '#tw-tidy', tabs: '#nav'});

// 2. the drawer, open at the top
await page.locator('#tw-handle').click(); await wait(800);
await shot('drawer', {res: '#res', stats: '#tw-stats', jump: '#tw-jump', conjure: '#conjure', mood: '#lane-tea h3'});

// 3. the Floors lane
await page.locator('#tw-jump button', {hasText: 'Floors'}).first().click(); await wait(800);
await shot('floors', {queue: '#queue', picks: '#build-pick'});

// 4. inside the Kitchen
await page.locator('#tw-handle').click(); await wait(500);
await page.evaluate(() => window.wbDebugFloor(1)); await wait(2500);
await shot('room', {up: '#tw-up', prev: '#tw-prev', next: '#tw-next', where: '#tw-where'});

// 5. an apprentice's card
const named = await page.evaluate(() => (window.wbFloorView && window.wbFloorView.named[0] || {}).name);
await page.evaluate(() => window.wbDebugFloor(null)); await wait(400);
await page.locator('#tw-handle').click(); await wait(400);
await page.locator('#named-wrap summary').click(); await wait(300);
await page.locator('#named button[data-app]').first().click(); await page.locator('#app-card').waitFor(); await wait(1500);
await shot('card', {about: '#ap-about', traits: '#ap-traits', follow: '#ap-follow', today: '#ap-day-wrap', diary: '#ap-diary'});
await page.locator('#ap-close').click(); await wait(300);

// 6. the Defenses lane: a band on its way to a neighbour, and the Big Bad
await page.locator('#tw-jump button', {hasText: 'Defenses'}).first().click(); await wait(800);
await shot('defenses', {band: '#attacks .attack', help: '#attacks .help', bigbad: '#bigbad h4', odds: '#bigbad .odds', pledge: '#pledges'});

// 7. the Map
await page.locator('#nav [data-go=map]').click(); await wait(2500);
await shot('map', {chip: '#chipL', tabs: '#nav'});

writeFileSync(OUT + 'shots.json', JSON.stringify(shots, null, 1) + '\n');
console.log('named apprentice in the kitchen:', named);
await browser.close(); await api.dispose(); await closeSql();
