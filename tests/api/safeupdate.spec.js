// Supabase runs every Data API request with pg_safeupdate: a DELETE or UPDATE with no
// WHERE clause is refused ("DELETE requires a WHERE clause"). The local stack has no
// pg_safeupdate, so a bare one passes every other test and breaks only on the live
// site (it broke apprentice diaries on Dec 18). This reads every database function
// as it ends up after all migrations and fails on any bare DELETE or UPDATE.
import { test, expect } from '@playwright/test';
import { sql } from '../helpers.js';

// the DELETE and UPDATE statements in a function body that have no WHERE
function bareWrites(src){
  const body = src.replace(/--[^\n]*/g, ' ').replace(/'(?:[^']|'')*'/g, "''");
  const found = [];
  for (const st of body.split(';')){
    const m = st.match(/\b(delete\s+from|update)\s+[\w."]+/i);
    if (!m) continue;
    const rest = st.slice(m.index);
    if (/^insert\b/i.test(st.trim()) || /\bon\s+conflict\b/i.test(st)) continue;  // upserts are fine
    if (/^update/i.test(m[1]) && !/\bset\b/i.test(rest)) continue;                  // "for update" locks, not writes
    if (!/\bwhere\b/i.test(rest)) found.push(rest.trim().replace(/\s+/g, ' ').slice(0, 80));
  }
  return found;
}

test('the checker spots bare deletes and updates, and lets the rest through', () => {
  expect(bareWrites('begin delete from sim_crew; end')).toEqual(['delete from sim_crew']);
  expect(bareWrites('update wb.towers set tea = 1;')).toEqual(['update wb.towers set tea = 1']);
  expect(bareWrites('delete from wb.diary where apprentice_id = aid;')).toEqual([]);
  expect(bareWrites('truncate sim_crew; select * from wb.towers for update;')).toEqual([]);
  expect(bareWrites(`insert into wb.plans values (1) on conflict (wizard_id) do update set spells = excluded.spells;`)).toEqual([]);
  expect(bareWrites(`-- delete from wb.towers;\nperform wb.say('update the towers set right');`)).toEqual([]);
});

test('no database function has a DELETE or UPDATE without a WHERE', async () => {
  const fns = await sql(`select p.oid::regprocedure::text as f, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname in ('wb', 'public') and p.prokind in ('f', 'p')
                           and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`);
  expect(fns.length).toBeGreaterThan(50);
  const bad = fns.flatMap(r => bareWrites(r.prosrc).map(s => `${r.f}: ${s}`));
  expect(bad).toEqual([]);
});
