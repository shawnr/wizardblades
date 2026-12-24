// The database as it stands today, written out from the migrations into docs/db/.
//
// The migrations are history: wb.tower_view has been redefined 15 times, so the newest definition
// of a function is hard to find by reading them. This builds a scratch database from
// supabase/migrations and writes what it ends up with:
//   docs/db/functions/<schema>.<name>.sql  the live definition of every function, and who may call it
//   docs/db/tables.sql                     every table: columns, keys, indexes, triggers
//   docs/db/config.json                    wb.config as the migrations leave it (the econ numbers and more)
// Read these to see how the game works now. Change the game with a new migration, then run
//   npm run schema
// tests/api/schema.spec.js fails when these files are out of date.
import pg from 'pg';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rebuild, dbUrl } from '../tests/stack/db.mjs';

export const OUT = fileURLToPath(new URL('../docs/db/', import.meta.url));
export const SCRATCH = 'wbschema';
// config rows that are secrets (hashes of the card and the founder's key) or that the clock rewrites
const SKIP_CONFIG = ['card_hash', 'early_hash', 'clock_at'];

// path (inside docs/db/) -> file contents
export async function snapshot({name: db = SCRATCH, blank = []} = {}){
  await rebuild({name: db, plain: true, blank});
  const c = new pg.Client({connectionString: dbUrl(db)});
  await c.connect();
  const files = {};
  try {
    const fns = (await c.query(`
      select n.nspname || '.' || p.proname as name, pg_get_functiondef(p.oid) as def,
             pg_get_function_identity_arguments(p.oid) as args,
             coalesce((select string_agg(distinct case when a.grantee = 0 then 'public' else pg_get_userbyid(a.grantee) end, ', ')
                       from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                       where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner), 'nobody but the owner') as callers
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('wb', 'public') and p.prokind = 'f'
        and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      order by 1, 3`)).rows;
    const byName = {};
    for (const f of fns) (byName[f.name] ||= []).push(f);
    for (const [name, list] of Object.entries(byName))
      files[`functions/${name}.sql`] = list.map(f => `-- callable by: ${f.callers}\n${f.def.trim()};\n`).join('\n');
    files['tables.sql'] = await tables(c);
    const cfg = (await c.query(`select key, value from wb.config where key <> all($1) order by key`, [SKIP_CONFIG])).rows;
    files['config.json'] = JSON.stringify(Object.fromEntries(cfg.map(r => [r.key, sorted(r.value)])), null, 2) + '\n';
  } finally { await c.end(); }
  return files;
}

// keys in a stable order, so the file only changes when a value does
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;

async function tables(c){
  const rows = (await c.query(`
    select c.oid, n.nspname || '.' || c.relname as name, obj_description(c.oid, 'pg_class') as note
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('wb', 'public') and c.relkind in ('r', 'p') order by 2`)).rows;
  const out = ['-- Every table, as the migrations leave it. Written by tools/schema.mjs (npm run schema); do not edit.', ''];
  for (const t of rows){
    const cols = (await c.query(`
      select a.attname as col, format_type(a.atttypid, a.atttypmod) as type, a.attnotnull as nn,
             pg_get_expr(d.adbin, d.adrelid) as def, a.attidentity as ident, a.attgenerated as gen
      from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where a.attrelid = $1 and a.attnum > 0 and not a.attisdropped order by a.attnum`, [t.oid])).rows;
    const cons = (await c.query(`select pg_get_constraintdef(oid) as def from pg_constraint where conrelid = $1 order by contype desc, conname`, [t.oid])).rows;
    const idx = (await c.query(`select pg_get_indexdef(i.indexrelid) as def from pg_index i where i.indrelid = $1
      and not exists (select 1 from pg_constraint k where k.conindid = i.indexrelid) order by 1`, [t.oid])).rows;
    const trg = (await c.query(`select pg_get_triggerdef(oid) as def from pg_trigger where tgrelid = $1 and not tgisinternal order by tgname`, [t.oid])).rows;
    const lines = cols.map(k => `  ${k.col} ${k.type}${k.ident ? ' generated ' + (k.ident === 'a' ? 'always' : 'by default') + ' as identity' : ''}`
      + `${k.gen ? ` generated always as (${k.def}) stored` : k.def != null ? ` default ${k.def}` : ''}${k.nn ? ' not null' : ''}`);
    lines.push(...cons.map(k => `  ${k.def}`));
    if (t.note) out.push(`-- ${t.note}`);
    out.push(`create table ${t.name} (\n${lines.join(',\n')}\n);`);
    for (const k of [...idx, ...trg]) out.push(k.def + ';');
    out.push('');
  }
  return out.join('\n');
}

// write the files, and remove any left over from functions that are gone
export async function write(){
  const files = await snapshot();
  rmSync(OUT + 'functions', {recursive: true, force: true});
  mkdirSync(OUT + 'functions', {recursive: true});
  for (const [p, body] of Object.entries(files)) writeFileSync(OUT + p, body);
  return Object.keys(files).length;
}

// what is on disk now, in the same shape as snapshot()
export function onDisk(){
  const files = {};
  const read = p => { try { return readFileSync(OUT + p, 'utf8'); } catch { return null; } };
  for (const f of (() => { try { return readdirSync(OUT + 'functions'); } catch { return []; } })()) files[`functions/${f}`] = read(`functions/${f}`);
  // README.md is written by hand
  for (const p of ['tables.sql', 'config.json']) { const b = read(p); if (b != null) files[p] = b; }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)){
  const n = await write();
  console.log(`wrote ${n} files to docs/db/`);
}
