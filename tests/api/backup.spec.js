// A backup must come back whole and locked: dump with the nightly job's own flags, restore it into a
// database set up like a new Supabase project, run tools/restore-locks.sql, and compare.
import { test, expect } from '@playwright/test';
import pg from 'pg';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ADMIN_URL, dbUrl, rebuild } from '../stack/db.mjs';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SRC = 'wbbackup_src', DST = 'wbbackup_dst';
const flags = read('.github/workflows/backup.yml').match(/pg_dump (.*?) "\$URL"/)[1].split(' ');

async function on(url, fn){
  const c = new pg.Client({connectionString: url});
  await c.connect();
  try { return await fn(c); } finally { await c.end(); }
}
const run = (cmd, args, input) => {
  const r = spawnSync(cmd, args, {input, encoding: 'utf8', maxBuffer: 1 << 28});
  if (r.error) throw r.error;
  return r;
};
const drop = name => on(ADMIN_URL, c => c.query(`drop database if exists ${name} with (force)`));

// who may do what, and how many rows each table holds
const picture = name => on(dbUrl(name), async c => {
  const fns = (await c.query(`select p.oid::regprocedure::text f, r.role from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    cross join (values ('anon'), ('service_role')) r(role)
    where n.nspname = 'public' and p.proname like 'wb\\_%' and has_function_privilege(r.role, p.oid, 'execute') order by 1, 2`)).rows;
  const wb = (await c.query(`select has_schema_privilege('anon', 'wb', 'usage') a, has_schema_privilege('authenticated', 'wb', 'usage') b`)).rows[0];
  const rows = {};
  for (const {t} of (await c.query(`select format('%I.%I', schemaname, tablename) t from pg_tables where schemaname = 'wb' order by 1`)).rows)
    rows[t] = (await c.query(`select count(*)::int n from ${t}`)).rows[0].n;
  return {may: role => fns.filter(x => x.role === role).map(x => x.f), wb, rows};
});

async function restore(dumpFlags){
  const dump = run('pg_dump', [...dumpFlags, dbUrl(SRC)]);
  expect(dump.status, dump.stderr).toBe(0);
  await drop(DST);
  await on(ADMIN_URL, c => c.query(`create database ${DST}`));
  await on(dbUrl(DST), async c => {
    await c.query(read('tests/stack/bootstrap.sql'));
    await c.query('create extension if not exists pgcrypto schema extensions');
    // what every new Supabase project does
    await c.query('alter default privileges in schema public grant execute on functions to anon, authenticated, service_role');
  });
  const load = run('psql', ['-q', dbUrl(DST)], dump.stdout);
  expect(load.stderr.split('\n').filter(l => /ERROR/.test(l) && !/schema "public" already exists/.test(l))).toEqual([]);
}

test.beforeAll(async () => { test.setTimeout(90_000); await rebuild({name: SRC, plain: true}); });
test.afterAll(async () => { await drop(SRC); await drop(DST); });

for (const [age, dumpFlags] of [['tonight\'s', flags], ['an older', [...flags, '--no-privileges']]])
  test(`${age} backup restores every table, and the lock script closes the server-only functions`, async () => {
    test.setTimeout(90_000);
    await restore(dumpFlags);
    // the trap this guards against: before the script, anyone could read the mail queue
    expect((await picture(DST)).may('anon').join()).toContain('wb_outbox_take');
    const locks = run('psql', ['-q', '-v', 'ON_ERROR_STOP=1', dbUrl(DST)], read('tools/restore-locks.sql'));
    expect(locks.status, locks.stderr).toBe(0);
    const want = await picture(SRC), got = await picture(DST);
    expect(got.rows).toEqual(want.rows);
    expect(got.may('anon')).toEqual(want.may('anon'));
    expect(got.may('anon').join()).not.toContain('wb_outbox_take');
    for (const f of want.may('service_role')) expect(got.may('service_role')).toContain(f);
    expect(got.wb).toEqual({a: false, b: false});
  });

test('the nightly backup keeps the permissions', () => {
  expect(flags).not.toContain('--no-privileges');
  expect(flags).toEqual(expect.arrayContaining(['--schema=wb', '--schema=public']));
});
