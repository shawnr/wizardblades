// The Codex asks the server for the few numbers it prints. Anyone may ask, card or not,
// and the answer is the game's own rulebook (wb.config econ), never anything about a wizard.
import { test, expect } from '@playwright/test';
import { call, sql } from '../helpers.js';

test('wb_codex answers without a spell, straight from econ', async ({request}) => {
  const c = await call(request, 'wb_codex');
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  expect(c.unlock).toEqual(e.unlock);
  expect(c.conjure_at).toBe(e.conjure_at);
  expect(c.floor_cost).toBe(e.floor_cost);
  expect(c.named_at).toBe(e.named_at[0]);
  expect(c.builders_after).toBe(e.builders_after);
  expect(c.floors_per_defense).toBe(e.floors_per_defense);
  expect(c.foreman_lore).toBe(e.foreman_lore);
  expect(c.queue_slots).toBe(e.queue_slots);
  expect(c.clipboard_lore).toBe(e.clipboard_lore[0]);
  expect(c.clipboard_more).toBe(e.clipboard_slots);
  expect(c.archivist_lore).toBe(e.research.archivist_lore);
  expect(c.list_slots).toBe(e.research.list_slots);
  expect(c.list_lore).toBe(e.research.list_lore[0]);
  expect(c.list_more).toBe(e.research.list_extra);
  expect(c.cap_hours).toBe(e.cap_hours);
  expect(c.affinity_pct).toBe(Math.round((e.affinity - 1) * 100));
  expect(c.schools).toEqual({fire: 'forge', hedge: 'garden', seeing: 'observatory', trickery: 'mirrors', weather: 'rooftop'});
  // the same rules every tower answer carries
  expect(c.rules.tidy_mana).toBe(e.tidy_mana);
  expect(c.rules.waves).toBe(e.siege_waves);
  expect(c.rules.clock.day_s).toBeGreaterThan(0);
  // the game's lists, straight from its own tables
  const n = async t => (await sql(`select count(*)::int n from ${t}`))[0].n;
  expect(c.studies.length).toBe(await n('wb.upgrades'));
  expect(c.defenses.length).toBe(await n('wb.defense_kinds'));
  expect(c.spells.length).toBe((await sql('select count(*)::int as k from wb.spell_kinds where gear is null'))[0].k);
  expect(c.bigbads.length).toBe(await n('wb.bigbad_kinds'));
  expect(c.foes.length).toBe(await n('wb.foes'));
  expect(c.shop.length).toBe(await n('wb.shop_items'));
  for (const s of c.spells){ expect(s.name).toBeTruthy(); expect(Array.isArray(s.kinds)).toBe(true); expect(['might', 'wisdom', 'mending', 'mischief', 'luck', 'any']).toContain(s.stat); }
  for (const i of c.shop){ expect(['decoration', 'prank', 'gift']).toContain(i.kind); expect(i.price).toBeGreaterThan(0); }
  expect(c.per_address).toBe(e.wizards_per_email);   // how many wizards one address can make
  // nothing about anyone
  expect(JSON.stringify(c)).not.toMatch(/email|wizard_id|"spell"|"card"/i);
  expect(Object.keys(c).sort()).toEqual(['affinity_pct', 'archivist_lore', 'bigbads', 'builders_after', 'cap_hours', 'clipboard_lore', 'clipboard_more', 'conjure_at', 'crew', 'defenses', 'floor_cost',
    'floors_per_defense', 'foes', 'foreman_lore', 'list_lore', 'list_max', 'list_more', 'list_slots', 'named_at', 'per_address', 'queue_max', 'queue_slots', 'rules', 'schools', 'shop', 'spells', 'start_mana', 'studies', 'unlock', 'works']);
  expect(c.works).toBeNull();   // nothing about the public works until they open
});

test('a change to econ shows up in the Codex at once', async ({request}) => {
  const [{value: e}] = await sql(`select value from wb.config where key = 'econ'`);
  try {
    await sql(`update wb.config set value = jsonb_set(value, '{conjure_at}', '21') where key = 'econ'`);
    expect((await call(request, 'wb_codex')).conjure_at).toBe(21);
  } finally {
    await sql(`update wb.config set value = $1 where key = 'econ'`, [e]);
  }
});
