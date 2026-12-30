// Measurement only. "shrink OUT DB": this machine's coverage as one small file. "merge DIR": add the files up.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import pg from 'pg';
import { dbUrl } from '../stack/db.mjs';
const [mode, a, db] = process.argv.slice(2);
if (mode === 'shrink'){
  const js = {}, raw = process.env.COV_DIR + '/js/';
  for (const f of existsSync(raw) ? readdirSync(raw) : []) for (const e of JSON.parse(readFileSync(raw + f, 'utf8'))){
    const h = js[e.url] ||= {source: e.source, hit: new Uint8Array(e.source.length)};
    const n = new Int32Array(e.source.length);
    for (const fn of e.functions) for (const r of fn.ranges) n.fill(r.count, r.startOffset, Math.min(r.endOffset, e.source.length));
    n.forEach((c, i) => { if (c > 0) h.hit[i] = 1; });
  }
  const c = new pg.Client({connectionString: dbUrl(db)}); await c.connect();
  const rows = (await c.query(`select n.nspname || '.' || p.oid::regprocedure::text as name, coalesce(s.calls, 0)::int as calls
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang and l.lanname in ('plpgsql', 'sql')
    left join pg_stat_user_functions s on s.funcid = p.oid where n.nspname in ('wb', 'public') and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`)).rows; await c.end();
  writeFileSync(a, JSON.stringify({js: Object.fromEntries(Object.entries(js).map(([u, h]) => [u, {source: h.source, hit: h.hit.join('')}])), sql: rows}));
} else {
  const js = {}, sql = {};
  for (const f of readdirSync(a, {recursive: true}).filter(f => f.endsWith('.json'))){
    const d = JSON.parse(readFileSync(`${a}/${f}`, 'utf8'));
    for (const [u, h] of Object.entries(d.js)){ const m = js[u] ||= {source: h.source, hit: new Uint8Array(h.source.length)}; for (let i = 0; i < h.hit.length; i++) if (h.hit[i] === '1') m.hit[i] = 1; }
    for (const r of d.sql) sql[r.name] = (sql[r.name] || 0) + r.calls;
  }
  let all = 0, ran = 0;
  for (const {source, hit} of Object.values(js)) for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) > 32){ all++; ran += hit[i]; }
  const n = Object.values(sql);
  console.log(`MERGED js ${(100*ran/all).toFixed(1)}% sql ${(100*n.filter(x => x).length/n.length).toFixed(1)}% of ${n.length}`);
}
