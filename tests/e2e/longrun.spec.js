// A tab left open for days: it comes back from sleep, eases off while nobody is there, moves on to a
// new version of the game by itself, and doesn't pile up pictures, page parts or listeners.
import { test, expect } from './fixtures.js';
import { asWizard, visible, sql, resetLimits, makeWizard, call, nav } from './util.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => { await resetLimits(); await sql('delete from wb.towers'); await sql('delete from wb.invasions'); });

async function tower(page, request, name){
  const w = await makeWizard(request, name);
  await call(request, 'wb_place', {spell: w.spell, x: 800, y: 470});
  await asWizard(page, w.spell);
  return w;
}
const open = async page => { await page.goto('/play/?db=local'); await visible(page, 'tower'); await expect(page.locator('#res .stat').first()).toBeVisible(); };
const asked = (page, name) => { const n = {n: 0}; page.on('request', r => { if (r.url().endsWith('/rpc/' + name)) n.n++; }); return n; };
// the page's clock jumps on, and each timer that came due goes off once, the way it does after a sleep
const jump = async (page, ms) => { await page.clock.fastForward(ms); await page.waitForTimeout(60); };

test('after a sleep the tower catches up at once, even if a question was left hanging', async ({page, request}) => {
  await page.clock.install(); await tower(page, request, 'Dozy Dot'); await open(page);
  // the next look at the tower is never answered
  let hung = 0; await page.route('**/rpc/wb_tower', r => { if (hung++) return r.continue(); });
  await jump(page, 15000);
  await expect.poll(() => hung).toBe(1);
  await jump(page, 15000);
  expect(hung).toBe(1);   // one at a time: it waits for the first
  await jump(page, 31000);   // but not for ever
  await jump(page, 15000);
  await expect.poll(() => hung).toBeGreaterThan(1);
  // the computer sleeps for three hours: the first thing it does is ask again, for the tower and the world
  await page.waitForTimeout(300);
  const t = asked(page, 'wb_tower'), w = asked(page, 'wb_world');
  await page.clock.fastForward(3*36e5);
  await expect.poll(() => t.n > 0 && w.n > 0).toBe(true);
});

test('with nobody there it asks a quarter as often and draws half as much, until somebody is back', async ({page, request}) => {
  await page.clock.install(); await tower(page, request, 'Nobody Home'); await open(page);
  const t = asked(page, 'wb_tower');
  // it asks one thing at a time, so each question must be answered before the clock jumps again
  let waiting = 0; const isTower = r => r.url().endsWith('/rpc/wb_tower');
  page.on('request', r => { if (isTower(r)) waiting++; });
  for (const over of ['requestfinished', 'requestfailed']) page.on(over, r => { if (isTower(r)) waiting--; });
  const answered = async () => { await expect.poll(() => waiting, {intervals: [10, 20, 50]}).toBeLessThanOrEqual(0); await page.waitForTimeout(30); };
  const polls = async () => { const a = t.n; for (let i = 0; i < 12; i++){ await jump(page, 15000); await answered(); } return t.n - a; };   // three minutes
  const drawn = async () => { const a = await page.evaluate(() => window.wbStage.frames); await page.clock.runFor(1000); return await page.evaluate(() => window.wbStage.frames) - a; };
  await page.mouse.move(200, 200);
  const busyFrames = await drawn(), busy = await polls();
  expect(busy).toBeGreaterThanOrEqual(10);
  await jump(page, 40000); await jump(page, 40000); await jump(page, 40000);
  const idle = await polls(), idleFrames = await drawn();
  expect(idle).toBeGreaterThanOrEqual(2); expect(idle).toBeLessThanOrEqual(4);
  expect(idleFrames).toBeLessThan(busyFrames*.75);
  // a hand on the mouse: a fresh look straight away
  const before = t.n; await page.mouse.move(260, 260);
  await expect.poll(() => t.n).toBeGreaterThan(before);
});

test('an old tab moves on to a new version, but only when left alone and with nothing half written', async ({page, request}) => {
  let version = 'Thu, 24 Dec 2026 10:00:00 GMT';
  await page.route('**/js/play.js', r => r.request().method() === 'HEAD' ? r.fulfill({status: 200, headers: {'last-modified': version}, body: ''}) : r.continue());
  await page.clock.install(); await tower(page, request, 'Old Tab Olly');
  const first = page.waitForRequest(r => r.method() === 'HEAD'); await open(page); await first;
  await page.evaluate(() => { window.oldTab = true; });
  const old = () => page.evaluate(() => !!window.oldTab).catch(() => false);
  const later = async () => { await jump(page, 10*6e4 + 1000); await jump(page, 5000); };
  await later(); await later();
  expect(await old()).toBe(true);           // nothing new: it stays
  await nav(page, 'board'); if (await page.locator('#write-btn').isVisible()) await page.locator('#write-btn').click();   // folded away on a phone
  await page.locator('#b-in').fill('Dear everyone, about the geese');
  version = 'Fri, 25 Dec 2026 10:00:00 GMT';
  await later();
  expect(await old()).toBe(true);           // seen once: the site may still be catching up
  await later(); await later();
  expect(await old()).toBe(true);           // a half-written notice is never thrown away
  await page.locator('#b-in').fill('');
  await jump(page, 5000);
  expect(await old()).toBe(true);           // somebody was just typing
  await later();
  await expect.poll(old).toBe(false);
  await visible(page, 'tower');
});

test('the lists in the panel keep their buttons and pictures while the numbers tick', async ({page, request}) => {
  const w = await tower(page, request, 'Steady Sue'); await page.clock.install();
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('knights', now(), now() + interval '40 minutes 25 seconds', array[$1::uuid], 800, 470)`, [w.id]);
  await sql('update wb.towers set mana = 500 where wizard_id = $1', [w.id]);
  await open(page);
  await expect(page.locator('#attacks .attack')).toHaveCount(1);
  await page.locator('#named-wrap').evaluate(d => { d.open = true; });
  await expect(page.locator('#named canvas.face[data-on]').first()).toBeAttached();
  await page.evaluate(() => { document.querySelector('#attacks .help button').kept = true; window.face = document.querySelector('#named canvas.face'); document.getElementById('named').dataset.sig = 'stale'; });
  const mana = () => page.locator('#res .stat b').first().textContent(), was = await mana();
  await sql('update wb.towers set mana = mana + 40 where wizard_id = $1', [w.id]);
  await expect.poll(async () => { await jump(page, 15000); return mana(); }, {intervals: [1000]}).not.toBe(was);   // the next look at the tower, with time to answer: a card is rightly written again when its minutes change
  expect(await page.evaluate(() => !!document.querySelector('#attacks .help button').kept)).toBe(true);
  // the apprentices' list was written again, with the same picture in it
  expect(await page.evaluate(() => document.getElementById('named').dataset.sig !== 'stale' && document.contains(window.face))).toBe(true);
});

test('going round the whole game again and again leaves nothing behind', async ({page, request}) => {
  test.setTimeout(90_000);
  await tower(page, request, 'Roundabout Ray');
  await page.addInitScript(() => { const add = EventTarget.prototype.addEventListener; window.heard = 0; EventTarget.prototype.addEventListener = function(...a){ if (this === window || this === document) window.heard++; return add.apply(this, a); }; });
  await open(page);
  const lap = () => page.evaluate(async () => {
    const rest = ms => new Promise(ok => setTimeout(ok, ms)), $ = s => document.querySelector(s);
    for (const go of ['map', 'board', 'settings', 'tower']){ $(`#nav [data-go=${go}]`).click(); await rest(150); }
    $('#chipL').click(); await rest(100); $('#wz-close').click();
    $('#sb-open').click(); await rest(50); $('#bk-close').click();
    $('#named button').click(); for (let i = 0; i < 40 && $('#app-card').classList.contains('hidden'); i++) await rest(50);
    $('#ap-follow').click(); await rest(150); $('#tw-up').click(); await rest(50);
  });
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const left = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); return {nodes: m.Nodes, heap: m.JSHeapUsedSize/1e6, heard: await page.evaluate(() => window.heard)}; };
  for (let i = 0; i < 3; i++) await lap();
  const a = await left();
  for (let i = 0; i < 12; i++) await lap();
  const b = await left();
  expect(b.heard).toBe(a.heard);
  expect(b.nodes - a.nodes).toBeLessThan(200);
  expect(b.heap - a.heap).toBeLessThan(3);
});
