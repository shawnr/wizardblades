// The Scribe: the hourly apprentice job writes every apprentice's diary, so no page is lost
// because nobody happened to open a card. Some milestones happen once in a life.
import { test, expect } from '@playwright/test';
import { call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

let rates;
test.beforeAll(async () => { rates = (await sql(`select value from wb.config where key = 'life'`))[0].value; });
test.beforeEach(async () => { await resetLimits(); await clearTowers();
  await sql(`update wb.config set value = value || '{"hard": 0}'::jsonb where key = 'life'`); });
test.afterEach(async () => { await sql(`update wb.config set value = $1 where key = 'life'`, [rates]); });

async function tower(request, n){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (let i = 0; i < n; i++) await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums')`, [w.id, `Scribed${i} ${w.id.slice(0, 4)}`]);
  // fifteen hours ago: five game days of three hours
  await sql(`update wb.apprentices set joined_at = now() - interval '15 hours' where wizard_id = $1`, [w.id]);
  return w;
}
const pagesOf = w => sql(`select a.id, count(d.day)::int n from wb.apprentices a left join wb.diary d on d.apprentice_id = a.id
                          where a.wizard_id = $1 group by a.id`, [w.id]);

test('the hourly job writes every apprentice a page for each finished day, card opened or not', async ({request}) => {
  const w = await tower(request, 3), v = await tower(request, 2);
  await sql(`select wb.sim_all()`);
  for (const t of [w, v]){
    const rows = await pagesOf(t);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const r of rows) expect(r.n).toBeGreaterThanOrEqual(4);
  }
  // running again writes nothing new until another day is over
  const before = (await pagesOf(w)).reduce((s, r) => s + r.n, 0);
  await sql(`select wb.sim_all()`);
  expect((await pagesOf(w)).reduce((s, r) => s + r.n, 0)).toBe(before);
  // and the card shows the same pages the job wrote
  const [{id}] = await pagesOf(w);
  const p = await call(request, 'wb_apprentice', {spell: w.spell, id});
  const [{n}] = await sql(`select count(*)::int n from wb.diary where apprentice_id = $1 and text <> ''`, [id]);
  expect(p.diary.length).toBe(Math.min(n, 14));
});

test('a first spell, a first charm and the Big Spell Test happen once in a life', async ({request}) => {
  const once = await sql(`select key, cool from wb.life_events where key in ('spell_success', 'charm_success', 'forge_first_blade', 'big_test', 'spellbook_new', 'satchel_gift')`);
  expect(once).toHaveLength(6);
  for (const e of once) expect(e.cool).toBeGreaterThanOrEqual(36500);
  // so the page that tells it outlives the nightly prune, and the event never comes round again
  const w = await tower(request, 1);
  const [{id}] = await pagesOf(w);
  await sql(`insert into wb.diary (apprentice_id, day, text, keys) values ($1, wb.game_day(now() - interval '60 days'), 'Cast my first proper spell!', '{spell_success}'),
             ($1, wb.game_day(now() - interval '60 days') + 1, 'A day.', '{}')`, [id]);
  await sql(`select wb.prune()`);
  const kept = await sql(`select text from wb.diary where apprentice_id = $1 and day < wb.game_day(now() - interval '30 days')`, [id]);
  expect(kept.map(k => k.text)).toEqual(['Cast my first proper spell!']);
});

test('ordinary days mostly go unwritten; anything worth remembering is always written', async ({request}) => {
  await sql(`update wb.config set value = value || '{"ordinary": 0}'::jsonb where key = 'life'`);
  const w = await tower(request, 5);
  await sql(`update wb.apprentices set joined_at = now() - interval '39 hours' where wizard_id = $1`, [w.id]);   // 13 game days
  await sql(`select wb.sim_all()`);
  const rows = await sql(`select d.apprentice_id, d.day, d.text, d.memo, d.tone, d.keys from wb.diary d join wb.apprentices a on a.id = d.apprentice_id where a.wizard_id = $1`, [w.id]);
  const blank = rows.filter(r => r.text === ''), kept = rows.filter(r => r.text !== '');
  expect(blank.length).toBeGreaterThan(0);
  expect(kept.length).toBeGreaterThan(0);
  // a blank page had nothing to remember and was not a bad day, but still keeps its keys for cooldowns
  for (const r of blank){ expect(r.memo).toBeNull(); expect(r.tone).not.toBe('bad'); expect(r.keys.length).toBeGreaterThan(0); }
  // every day still has its row, so the next run starts after it
  const days = new Set(rows.map(r => r.apprentice_id + ':' + r.day.toISOString()));
  expect(days.size).toBe(rows.length);
  const before = rows.length; await sql(`select wb.sim_all()`);
  expect((await sql(`select count(*)::int n from wb.diary d join wb.apprentices a on a.id = d.apprentice_id where a.wizard_id = $1`, [w.id]))[0].n).toBe(before);
  // the card and the annals show only written pages
  for (const id of new Set(rows.map(r => r.apprentice_id))){
    const p = await call(request, 'wb_apprentice', {spell: w.spell, id});
    for (const page of p.diary) expect(page.text).not.toBe('');
  }
  const [{notes}] = await sql(`select wb.annal_notes($1, wb.game_day(now()) - 14, wb.game_day(now())) notes`, [w.id]);
  for (const page of notes.pages) expect(page.text).not.toBe('');
  // with ordinary at 100, every day is written
  await sql(`update wb.config set value = value || '{"ordinary": 100}'::jsonb where key = 'life'`);
  await sql(`delete from wb.diary d using wb.apprentices a where a.id = d.apprentice_id and a.wizard_id = $1`, [w.id]);
  await sql(`update wb.apprentices set story = '[]', life = '{}' where wizard_id = $1`, [w.id]);
  await sql(`select wb.sim_all()`);
  expect((await sql(`select count(*)::int n from wb.diary d join wb.apprentices a on a.id = d.apprentice_id where a.wizard_id = $1 and d.text = ''`, [w.id]))[0].n).toBe(0);
});
