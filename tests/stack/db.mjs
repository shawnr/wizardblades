// Test database helpers: build a fresh database from the migrations, and a
// small client for tests that need to look behind the curtain.
import pg from 'pg';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const ADMIN_URL = process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/postgres';
export const DB_NAME = process.env.TEST_DB_NAME || 'wbtest';
export const dbUrl = (name = DB_NAME) => { const u = new URL(ADMIN_URL); u.pathname = '/' + name; return u.toString(); };

// drop and recreate the test database, then apply bootstrap + every migration in order.
// plain: true builds the database exactly as the migrations leave it, with none of the test
// changes below (tools/schema.mjs uses it for docs/db/).
// blank: migrations (by number) to pass over, for a database that has them marked as done but never ran them.
export async function rebuild({name = DB_NAME, plain = false, blank = []} = {}){
  const admin = new pg.Client({connectionString: ADMIN_URL});
  await admin.connect();
  await admin.query(`select pg_terminate_backend(pid) from pg_stat_activity where datname = $1 and pid <> pg_backend_pid()`, [name]);
  await admin.query(`drop database if exists ${name}`);
  await admin.query(`create database ${name}`);
  // count calls to every function, for the coverage gate (tests/coverage/check.mjs)
  if (!plain) await admin.query(`alter database ${name} set track_functions = 'all'`);
  await admin.end();
  const c = new pg.Client({connectionString: dbUrl(name)});
  await c.connect();
  await c.query(readFileSync(root + 'tests/stack/bootstrap.sql', 'utf8'));
  const dir = root + 'supabase/migrations/';
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()){
    if (blank.includes(f.split('_')[0])) continue;
    try { await c.query(readFileSync(dir + f, 'utf8')); }
    catch (e){ throw new Error(`migration ${f} failed: ${e.message}`); }
  }
  if (plain){ await c.end(); return; }
  // Postgres inlines plain SQL functions into the query that calls them, so their calls go uncounted.
  // A SET clause stops the inlining (and changes nothing else), so the coverage gate can see them too.
  await c.query(`do $$ declare r record; begin
    for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
             where l.lanname = 'sql' and n.nspname in ('wb', 'public') and p.prokind = 'f'
               and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
      execute format('alter function %s set wb.coverage = %L', r.f, 'on');
    end loop; end $$`);
  // accept the test card, never the real one
  const { TEST_CARD } = await import('./testcard.mjs');
  await c.query(`update wb.config set value = to_jsonb(wb.sha('join:' || $1::text)) where key = 'card_hash'`, [TEST_CARD]);
  // the doors stand open in tests, except where a test closes them (tests/api/doors.spec.js)
  await c.query(`update wb.config set value = '"2000-01-01T00:00:00Z"' where key = 'doors_open_at'`);
  // every diary day written, so life tests can read each day's page; tests/api/scribe.spec.js checks the skipping
  await c.query(`update wb.config set value = value || '{"ordinary": 100}'::jsonb where key = 'life'`);
  await c.end();
}

let client;
// one shared connection per test worker
export async function sql(text, params = []){
  if (!client){ client = new pg.Client({connectionString: dbUrl()}); await client.connect(); }
  return (await client.query(text, params)).rows;
}
export async function closeSql(){ if (client){ await client.end(); client = null; } }

// rate limits are per hour; tests make lots of wizards, so clear them when needed
export const resetLimits = () => sql('delete from wb.limits');
