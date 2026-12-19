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
  expect(c.cap_hours).toBe(e.cap_hours);
  expect(c.affinity_pct).toBe(Math.round((e.affinity - 1) * 100));
  expect(c.schools).toEqual({fire: 'forge', hedge: 'garden', seeing: 'observatory', trickery: 'mirrors', weather: 'rooftop'});
  // the same rules every tower answer carries
  expect(c.rules.tidy_mana).toBe(e.tidy_mana);
  expect(c.rules.waves).toBe(e.siege_waves);
  expect(c.rules.clock.day_s).toBeGreaterThan(0);
  // nothing about anyone
  expect(JSON.stringify(c)).not.toMatch(/spell|email|wizard_id|card/i);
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
