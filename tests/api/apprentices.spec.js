// Apprentice lives: no stats, no fighting. Likes, a fear, a goal, friends and
// sweethearts, and a daily diary that anyone can read. Never births, never deaths.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}
const life = (request, w, id) => call(request, 'wb_apprentice', {spell: w.spell, id});

test('every apprentice has a life: likes, a fear, a goal, a strength and a weakness', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const a = t.apprentices[0];
  expect(a.id).toBeTruthy();
  const p = await life(request, w, a.id);
  expect(p.name).toBe(a.name);
  expect(p.likes).toHaveLength(2);
  expect(p.likes[0]).not.toBe(p.likes[1]);
  for (const k of ['fear', 'goal', 'strength', 'weakness']) expect(p[k]).toBeTruthy();
  expect(p.floor.kind).toBe('hearth');
  expect(p).not.toHaveProperty('might');
  // a stranger can read it too
  const v = await makeWizard(request);
  expect((await life(request, v, a.id)).name).toBe(a.name);
  expect((await rpc(request, 'wb_apprentice', {spell: v.spell, id: 999999})).error).toContain('Nobody');
});

test('a diary page for each day, the same every time it is read', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  const id = t.apprentices[0].id;
  await sql(`update wb.apprentices set joined_at = now() - interval '9 days' where id = $1`, [id]);
  const p = await life(request, w, id);
  expect(p.diary.length).toBeGreaterThanOrEqual(9);
  expect(p.diary.length).toBeLessThanOrEqual(11);
  expect(new Date(p.diary[0].day) >= new Date(p.diary[1].day)).toBe(true);
  for (const d of p.diary) expect(d.text).toMatch(/Hearth/i);
  const again = await life(request, w, id);
  expect(again.diary).toEqual(p.diary);
});

test('friends, sweethearts, shows and sniffles turn up over the weeks, and nobody ever dies', async ({request}) => {
  const w = await towerFor(request);
  await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, 1, 'music'), ($1, 2, 'bathhouse')`, [w.id]);
  const names = ['Pim', 'Bryony', 'Odo', 'Wren', 'Ludo', 'Hester'];
  for (const n of names) await sql(`insert into wb.apprentices (wizard_id, name, quirk, joined_at) values ($1, $2, 'hums', now() - interval '13 days')`, [w.id, n]);
  const ids = (await sql(`select id from wb.apprentices where wizard_id = $1 order by id`, [w.id])).map(r => r.id);
  let all = [];
  for (const id of ids) all = all.concat((await life(request, w, id)).diary.map(d => d.text));
  const text = all.join(' ');
  expect(text).toMatch(/friends now/);
  expect(text).toMatch(/in the Music Room/);
  expect(text).not.toMatch(/\b(died|dead|death|baby|babies|pregnant|funeral|killed)\b/i);
  const bonds = await sql(`select * from wb.bonds b join wb.apprentices x on x.id = b.a where x.wizard_id = $1`, [w.id]);
  expect(bonds.length).toBeGreaterThan(0);
  const p = await life(request, w, bonds[0].a);
  expect(p.people.map(q => q.kind)).toContain(bonds[0].kind);
  // a sweetheart is only ever one at a time
  const hearts = await sql(`select a, b from wb.bonds where kind = 'sweetheart'`);
  const seen = hearts.flatMap(h => [h.a, h.b]);
  expect(new Set(seen).size).toBe(seen.length);
});

test('an attack turns up in the diary that day', async ({request}) => {
  const w = await towerFor(request);
  const t = await call(request, 'wb_tower', {spell: w.spell});
  await sql('delete from wb.invasions');
  await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y) values ('geese', now() - interval '40 minutes', now() - interval '1 second', array[$1::uuid], 0, 0)`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});
  const p = await life(request, w, t.apprentices[0].id);
  expect(p.diary[0].text).toContain('Gaggle of Geese came to the tower');
  await sql('delete from wb.invasions');
});
