// The chronicle keeps to world history; a tower's own small news goes in its log.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); await sql(`update wb.config set value = 'true' where key = 'towers_open'`); });

async function towerFor(request){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  return w;
}

test('tower news goes in the tower log, not the world chronicle', async ({request}) => {
  const w = await towerFor(request);
  await sql(`update wb.towers set lore = 500 where wizard_id = $1`, [w.id]);
  const t = await call(request, 'wb_act', {spell: w.spell, act: 'foreman'});
  expect(t.log.map(e => e.text).join(' ')).toContain('hired a Foreman');
  expect(t.log.map(e => e.text).join(' ')).toContain('scaffolding');
  const world = await call(request, 'wb_world', {spell: w.spell});
  const texts = world.chronicle.map(e => e.text);
  expect(texts.some(x => x.includes(w.name) && x.includes('came into the world'))).toBe(true);
  expect(texts.some(x => x.includes(w.name) && x.includes('Foreman'))).toBe(false);
  expect(texts.some(x => x.includes(w.name) && x.includes('scaffolding'))).toBe(false);
  const [row] = await sql(`select wizard_id from wb.chronicle where kind = 'tower' and text like $1 order by id desc limit 1`, [`%${w.name}%Foreman%`]);
  expect(row.wizard_id).toBe(w.id);
  // someone else looking sees the same log
  const v = await makeWizard(request);
  const seen = await call(request, 'wb_tower', {spell: v.spell, id: w.id});
  expect(seen.log.length).toBe(t.log.length);
});

test('a tenth floor is world news', async ({request}) => {
  const w = await towerFor(request);
  const kinds = ['kitchen', 'library', 'garden', 'forge', 'kitchen', 'library', 'garden', 'forge'];
  for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set building = '{"kind": "kitchen", "need": 1, "done": 1}' where wizard_id = $1`, [w.id]);
  await call(request, 'wb_tower', {spell: w.spell});
  const world = await call(request, 'wb_world', {spell: w.spell});
  expect(world.chronicle.some(e => e.text.includes(`tower of ${w.name} rose to 10 floors`))).toBe(true);
});
