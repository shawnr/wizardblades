// The live database has the two Big Bad migrations marked as done but never ran them: the seasons went
// live first. 20261224213417_bigbad_phases_again.sql brings it the real thing. Both roads must meet.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { dbUrl } from '../stack/db.mjs';
import { snapshot, onDisk } from '../../tools/schema.mjs';

const DB = 'wbagain';
const again = readFileSync(new URL('../../supabase/migrations/20261224213417_bigbad_phases_again.sql', import.meta.url), 'utf8');

test('the live database ends up the same as staging, and running it again changes nothing', async () => {
  test.setTimeout(60_000);
  // the live road: both files passed over, then everything after them
  const live = await snapshot({name: DB, blank: ['20261224161511', '20261224163107']}), have = onDisk();
  expect(Object.keys(live).sort()).toEqual(Object.keys(have).sort());
  expect(Object.keys(have).filter(p => live[p] !== have[p])).toEqual([]);

  const c = new pg.Client({connectionString: dbUrl(DB)});
  await c.connect();
  try {
    const one = async q => (await c.query(q)).rows[0];
    expect((await one(`select count(*)::int as n from wb.bigbad_kinds
      where cardinality(heralds) <> 2 or cardinality(herald_says) <> 2 or arrival not like '%\\%s%'`)).n).toBe(0);

    // the staging road: numbers tuned since, and a Big Bad already forecast, stay as they are
    await c.query(`update wb.config set value = value || '{"live_share": 0.5}' where key = 'econ'`);
    const { variant } = await one(`select key as variant from wb.bigbad_variants order by key limit 1`);
    await c.query(`insert into wb.bigbads(variant, arrives_at, luck) values ($1, now() + interval '1 day', 1.04)`, [variant]);
    await c.query(again);
    expect((await one(`select (value->>'live_share')::float as v from wb.config where key = 'econ'`)).v).toBe(0.5);
    expect((await one(`select luck from wb.bigbads`)).luck).toBeCloseTo(1.04, 6);
  } finally { await c.end(); }
});
