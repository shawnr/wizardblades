// The Odd Things shop: pranks, decorations and gifts. Mischief haggles, one prank a day,
// the No Pranks gnome, and every prank has an upside for its target.
import { test, expect } from '@playwright/test';
import { call, rpc, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});
test.beforeEach(async () => {
  await resetLimits(); await clearTowers();

});

async function towerFor(request, odd = 500){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  await sql(`update wb.towers set odd = $2 where wizard_id = $1`, [w.id, odd]);
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const shop = (request, w, item, to) => rpc(request, 'wb_shop', {spell: w.spell, item, tower: to ? to.id : null});
const item = (t, key) => t.shop.items.find(i => i.key === key);

test('the shop has a big variety of pranks, decorations and gifts', async ({request}) => {
  const w = await towerFor(request);
  const t = await tower(request, w);
  const kinds = k => t.shop.items.filter(i => i.kind === k).length;
  expect(kinds('prank')).toBeGreaterThanOrEqual(12);
  expect(kinds('decoration')).toBeGreaterThanOrEqual(15);
  expect(kinds('gift')).toBeGreaterThanOrEqual(8);
  expect(t.shop.odd).toBe(500);
  expect(t.shop.prank_ready).toBe(true);
  expect(t.decor).toEqual([]);
  expect(t.pranks).toEqual([]);
  expect(t.no_pranks).toBe(false);
});

test('Mischief takes 3% off per point, never more than half', async ({request}) => {
  const w = await towerFor(request);
  const [{base}] = await sql(`select price as base from wb.shop_items where key = 'statue'`);
  const [{m}] = await sql(`select (wb.tower_stats($1)->>'mischief')::float as m`, [w.id]);
  const t = await tower(request, w);
  expect(item(t, 'statue').price).toBe(Math.ceil(base * (1 - Math.min(0.5, 0.03 * m))));
  const [{p}] = await sql(`select wb.shop_price(100, '{"mischief": 40}'::jsonb) as p`);
  expect(p).toBe(50);
});

test('a decoration goes on your tower for good, once', async ({request}) => {
  const w = await towerFor(request);
  let r = await shop(request, w, 'gargoyle');
  expect(r.ok).toBe(true);
  expect(r.body.decor).toEqual(['gargoyle']);
  expect(item(r.body, 'gargoyle').owned).toBe(true);
  expect(r.body.odd).toBeLessThan(500 - 29);
  r = await shop(request, w, 'gargoyle');
  expect(r.error).toContain('already has one');
  const poor = await towerFor(request, 3);
  r = await shop(request, poor, 'moat');
  expect(r.error).toContain('Odd Things');
  r = await shop(request, w, 'not_a_thing');
  expect(r.error).toContain('never heard');
});

test('a prank lands on another tower with its upside, once a day, and never past the gnome', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request), c = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'garden')`, [b.id]);
  await sql(`update wb.towers set minions = 40 where wizard_id = $1`, [b.id]);
  const before = await tower(request, b);
  let r = await shop(request, a, 'raincloud', a);
  expect(r.error).toContain('other wizards');
  r = await shop(request, a, 'raincloud', b);
  expect(r.ok).toBe(true);
  expect(r.body.pranks.map(p => p.item)).toEqual(['raincloud']);
  expect(r.body.pranks[0].art).toBe('cloud');
  const after = await tower(request, b);
  expect(after.floors[1].staff).toBeGreaterThan(0);
  expect(after.rates.brew / before.rates.brew).toBeGreaterThan(1.1);   // Gardens grow 20% better (the Hearth brews a little too)
  expect(after.rates.brew / before.rates.brew).toBeLessThan(1.2001);
  const [log] = await sql(`select text from wb.chronicle where wizard_id = $1 order by id desc limit 1`, [b.id]);
  expect(log.text).toContain('raincloud');
  expect((await tower(request, a)).shop.prank_ready).toBe(false);
  r = await shop(request, a, 'goose', c);
  expect(r.error).toContain('One prank a day');
  // the gnome
  await call(request, 'wb_prefs', {spell: c.spell, no_pranks: true});
  r = await shop(request, b, 'goose', c);
  expect(r.error).toContain('gnome');
  // a gift still gets past the gnome
  r = await shop(request, b, 'moonlight', c);
  expect(r.ok).toBe(true);
  expect(r.body.mana).toBeGreaterThanOrEqual(100);
  // and nobody gets the same prank twice at once
  await sql(`update wb.sent_items set at = at - interval '1 day' where from_id = $1`, [a.id]);   // yesterday's prank
  r = await shop(request, a, 'raincloud', b);
  expect(r.error).toContain('already have one');
});

test('pranks lift their target: a goose lays Odd Things, a duck and a hat turn up more', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'mirrors')`, [b.id]);
  await sql(`update wb.towers set minions = 40 where wizard_id = $1`, [b.id]);
  const t0 = await tower(request, b);
  await shop(request, a, 'goose', b);
  const t1 = await tower(request, b);
  expect(t1.rates.odd - t0.rates.odd).toBeCloseTo(1 / 60, 4);
  await sql(`insert into wb.sent_items (item, from_id, to_id, until) values ('duckify', $1, $2, now() + interval '1 day')`, [a.id, b.id]);
  const t2 = await tower(request, b);
  expect((t2.rates.odd - 1 / 60) / t0.rates.odd).toBeCloseTo(1.25, 3);
  // once it ends, the tower is back to normal
  await sql(`update wb.sent_items set until = now() - interval '1 second' where to_id = $1`, [b.id]);
  const t3 = await tower(request, b);
  expect(t3.rates.odd).toBeCloseTo(t0.rates.odd, 5);
  expect(t3.pranks).toEqual([]);
});

test('a fake forecast lands in their tower log, signed by a concerned citizen', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  const lore0 = (await tower(request, b)).lore;
  const r = await shop(request, a, 'forecast', b);
  expect(r.ok).toBe(true);
  expect(r.body.lore).toBeGreaterThanOrEqual(lore0 + 30);
  expect(r.body.log[0].text).toContain('concerned citizen');
});

test('gifts: scones fill the Tea, a fern decorates, a crate surprises, a frog finds an apprentice', async ({request}) => {
  const a = await towerFor(request), b = await towerFor(request);
  await sql(`update wb.towers set tea = 0.3 where wizard_id = $1`, [b.id]);
  let r = await shop(request, a, 'scones', b);
  expect(r.body.tea).toBeGreaterThan(0.99);
  r = await shop(request, a, 'fern', b);
  expect(r.body.decor).toContain('fern');
  const res0 = (await tower(request, b));
  r = await shop(request, a, 'crate', b);
  const gained = (r.body.mana - res0.mana) + (r.body.lore - res0.lore) + (r.body.blades - res0.blades);
  expect(gained).toBeGreaterThanOrEqual(8);
  const [log] = await sql(`select text from wb.chronicle where wizard_id = $1 order by id desc limit 1`, [b.id]);
  expect(log.text).toMatch(/mystery crate\. It contained \d+ (Mana|Lore|pieces of Arsenal gear)\./);
  // a frog: one of their apprentices adopts it
  await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, 'Pip', 'hums')`, [b.id]);
  r = await shop(request, a, 'frog', b);
  expect(r.ok).toBe(true);
  const [app] = await sql(`select p.apprentice_id as id from wb.pets p join wb.apprentices x on x.id = p.apprentice_id where x.wizard_id = $1`, [b.id]);
  const card = await call(request, 'wb_apprentice', {spell: b.spell, id: app.id});
  expect(card.pets).toHaveLength(1);
  expect(card.pets[0].kind).toBe('frog');
  const [note] = await sql(`select text from wb.tea_notes where apprentice_id = $1 and text like 'A present%'`, [app.id]);
  expect(note.text).toContain(card.pets[0].name);
  // gifts aren't limited to one a day
  r = await shop(request, a, 'stick', b);
  expect(r.ok).toBe(true);
});

// Shawn, Dec 19: a rainbow flag a wizard can be proud of
test('the Rainbow Flag is a decoration you can fly from your roof', async ({request}) => {
  const w = await towerFor(request);
  const t = await tower(request, w);
  const flag = item(t, 'pride_flag');
  expect(flag).toBeTruthy();
  expect(flag.kind).toBe('decoration');
  expect(flag.name).toBe('Rainbow Flag');
  const r = await shop(request, w, 'pride_flag');
  expect(r.ok).toBe(true);
  expect(r.body.decor).toEqual(['pride_flag']);
  expect(r.body.odd).toBe(500 - flag.price);
});
