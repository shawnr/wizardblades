// Crows, not owls (Shawn, Dec 21): the Owlery is now the Rookery, the lookout and gossip birds are
// crows, and nothing a player reads in the game's catalogues speaks of owls. A title like
// "the Owl-Doubter" is fine; it is on the crows' side.
import { test, expect } from '@playwright/test';
import { call, sql } from '../helpers.js';

test('the Rookery stands where the Owlery was: same height, same stats, carries the post', async () => {
  const [r] = await sql(`select wb.floor_name('rookery') as name, wb.floor_kind_ok('rookery') as ok, wb.floor_kind_ok('owlery') as old,
                               (select value->'unlock' from wb.config where key = 'econ') as unlock`);
  expect(r.name).toBe('Rookery');
  expect(r.ok).toBe(true);
  expect(r.old).toBe(false);
  expect(r.unlock.rookery).toBe(19);
  expect(r.unlock.owlery).toBeUndefined();
  const stats = await sql(`select stat from wb.floor_stats where kind = 'rookery' order by stat`);
  expect(stats.map(s => s.stat)).toEqual(['mending', 'wisdom']);
  for (const t of ['wb.pastimes', 'wb.mess_lines']) expect((await sql(`select count(*)::int as n from ${t} where kind = 'rookery'`))[0].n).toBeGreaterThan(0);
  expect((await sql(`select count(*)::int as n from wb.life_lines where kind = 'work_rookery'`))[0].n).toBe(3);
  const [bb] = await sql(`select floors from wb.bigbad_kinds where key = 'visitors'`);
  expect(bb.floors).toContain('rookery');
});

test('Lookout Crows and Gossiping Crows replace the owls, with the same effects', async () => {
  const [d] = await sql(`select name, round, effect, amount from wb.defense_kinds where key = 'crows'`);
  expect(d).toMatchObject({name: 'Lookout Crows', round: 'wisdom', effect: 'home_ward', amount: 15});
  const [s] = await sql(`select name, price, effect from wb.shop_items where key = 'crows'`);
  expect(s.name).toBe('Gossiping Crows');
  expect(s.effect).toMatchObject({art: 'crows', kind: {observatory: 0.25}, hours: 24});
  expect(await sql(`select key from wb.defense_kinds where key = 'owls' union all select key from wb.shop_items where key = 'owls'`)).toEqual([]);
});

test('no owls in anything the game tells a player', async ({request}) => {
  const owl = `~* '\\mowl'`;
  const hits = await sql(`
    select 'defense ' || key as at from wb.defense_kinds where name ${owl} or does ${owl}
    union all select 'shop ' || key from wb.shop_items where name ${owl} or does ${owl} or log ${owl}
    union all select 'mess ' || kind from wb.mess_lines where text ${owl} or kind ${owl}
    union all select 'pastime ' || kind from wb.pastimes where doing ${owl} or did ${owl} or kind ${owl}
    union all select 'line ' || kind from wb.life_lines where text ${owl} or kind ${owl}
    union all select 'bit ' || kind from wb.life_bits where text ${owl}
    union all select 'event ' || key from wb.life_events where key ${owl} or say::text ${owl} or coalesce(extra::text, '') ${owl} or coalesce(memo, '') ${owl}
    union all select 'bigbad ' || key from wb.bigbad_kinds where hint ${owl} or array_to_string(floors, ' ') ${owl}
    union all select 'word ' || word from wb.spell_words where word ${owl}
    union all select 'title ' || title from wb.titles where title ${owl} and title <> 'the Owl-Doubter'`);
  expect(hits).toEqual([]);
  expect(JSON.stringify(await call(request, 'wb_codex'))).not.toMatch(/\bowl/i);
});
