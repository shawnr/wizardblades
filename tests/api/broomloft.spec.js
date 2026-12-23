// The Rooftop is now the Broom Loft (Shawn, Dec 23). Only the name and the words changed: the floor key
// is still 'rooftop', so a tower that had one keeps it and its boost, and nothing a player reads in the
// game's catalogues says "Rooftop".
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { call, freeSpot, makeWizard, resetLimits, sql, clearTowers } from '../helpers.js';

test.beforeEach(async () => { await resetLimits(); await clearTowers(); });

async function towerWith(request, kinds){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...freeSpot()});
  for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [w.id, i + 1, k]);
  await sql(`update wb.towers set minions = 60 where wizard_id = $1`, [w.id]);
  return w;
}

test('a tower that had a Rooftop has a Broom Loft, and it still lifts every other floor', async ({request}) => {
  const w = await towerWith(request, ['library', 'rooftop']);
  const lore = async () => (await call(request, 'wb_tower', {spell: w.spell})).rates.lore;
  expect((await sql(`select wb.floor_name(kind) as name from wb.floors where wizard_id = $1 and idx = 2`, [w.id]))[0].name).toBe('Broom Loft');
  const boost = (await sql(`select value->'rooftop' as v from wb.config where key = 'econ'`))[0].v;
  const setBoost = v => sql(`update wb.config set value = jsonb_set(value, '{rooftop}', to_jsonb($1::float)) where key = 'econ'`, [v]);
  const lifted = await lore();
  let plain;
  try { await setBoost(0); plain = await lore(); } finally { await setBoost(boost); }
  expect(plain).toBeGreaterThan(0);
  expect(lifted).toBeGreaterThan(plain);
});

test('no Rooftop in anything the game tells a player', async ({request}) => {
  const old = `~* 'rooftop'`;
  const hits = await sql(`
    select 'defense ' || key as at from wb.defense_kinds where name ${old} or does ${old}
    union all select 'spell ' || key from wb.spell_kinds where name ${old} or does ${old}
    union all select 'study ' || key from wb.upgrades where name ${old} or does ${old}
    union all select 'shop ' || key from wb.shop_items where name ${old} or does ${old} or log ${old}
    union all select 'mess ' || kind from wb.mess_lines where text ${old}
    union all select 'tea ' || key from wb.tea_chaos where text ${old} or diary ${old}
    union all select 'pastime ' || kind from wb.pastimes where doing ${old} or did ${old}
    union all select 'line ' || kind from wb.life_lines where text ${old}
    union all select 'bit ' || kind from wb.life_bits where text ${old}
    union all select 'event ' || key from wb.life_events where say::text ${old} or coalesce(extra::text, '') ${old} or coalesce(memo, '') ${old}
    union all select 'foe ' || key from wb.foes where hint ${old} or mess ${old}
    union all select 'bigbad ' || key from wb.bigbad_kinds where hint ${old}`);
  expect(hits).toEqual([]);
  // the new words are there, not just the old ones gone
  expect((await sql(`select count(*)::int as n from wb.life_lines where kind = 'work_rooftop' and text like '%Broom Loft%'`))[0].n).toBe(4);
  const c = await call(request, 'wb_codex');
  expect(c.studies.find(s => s.name === 'Broom Bristle Drills').does).toContain('Broom Lofts');
  expect(JSON.stringify(c)).not.toMatch(/Rooftop/);   // capital R: the key itself is still 'rooftop'
});

test('two apprentices who met on the Rooftop now met at the Broom Loft', async ({request}) => {
  const w = await towerWith(request, ['rooftop']);
  const ids = [];
  for (const n of ['Bristle', 'Twig']) ids.push((await sql(`insert into wb.apprentices (wizard_id, name, quirk) values ($1, $2, 'hums') returning id`, [w.id, n]))[0].id);
  await sql(`insert into wb.pairs (a, b, seen, met_on, met_at, last) values (least($1::bigint, $2::bigint), greatest($1::bigint, $2::bigint), 1, wb.game_day(now()), 'the Rooftop', wb.game_day(now()))`, ids);
  const file = readFileSync(new URL('../../supabase/migrations/20261223162000_broom_loft.sql', import.meta.url), 'utf8');
  await sql(file.match(/update wb\.pairs[^;]+;/)[0]);
  expect((await sql(`select met_at from wb.pairs where $1::bigint in (a, b)`, [ids[0]]))[0].met_at).toBe('the Broom Loft');
});
