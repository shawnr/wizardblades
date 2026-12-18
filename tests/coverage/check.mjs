// Code coverage gate. Run after the full test suite (npm test does both).
//   JavaScript: how much of js/*.js ran in the browser tests (V8 coverage,
//               saved by tests/e2e/fixtures.js), counting non-blank characters.
//   SQL:        how many of the database's own functions (schemas wb and public),
//               PL/pgSQL and plain SQL, were called at least once (Postgres
//               track_functions). Postgres inlines plain SQL functions, which hides
//               their calls, so the test database gives each one a SET clause that
//               stops the inlining (tests/stack/db.mjs).
// Fails when either number is 5 or more points below tests/coverage/baseline.json.
//   node tests/coverage/check.mjs           check
//   node tests/coverage/check.mjs --update  write the current numbers as the new baseline
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { dbUrl } from '../stack/db.mjs';
import { RAW_DIR } from '../e2e/fixtures.js';

const BASELINE = fileURLToPath(new URL('./baseline.json', import.meta.url));
const ALLOWED_DROP = 5;

// ---- JavaScript
function jsCoverage(){
  if (!existsSync(RAW_DIR)) throw new Error('No browser coverage was recorded. Run the whole suite first (npm test).');
  const files = new Map();   // url -> {source, hit: Uint8Array}
  for (const f of readdirSync(RAW_DIR).filter(f => f.endsWith('.json'))){
    for (const e of JSON.parse(readFileSync(RAW_DIR + f, 'utf8'))){
      let file = files.get(e.url);
      if (!file || file.source !== e.source){ file = {source: e.source, hit: new Uint8Array(e.source.length)}; files.set(e.url, file); }
      // V8 lists outer ranges before the blocks inside them, so later ranges win
      const count = new Int32Array(e.source.length);
      for (const fn of e.functions) for (const r of fn.ranges) count.fill(r.count, r.startOffset, Math.min(r.endOffset, e.source.length));
      for (let i = 0; i < count.length; i++) if (count[i] > 0) file.hit[i] = 1;
    }
  }
  const per = {}; let all = 0, ran = 0;
  for (const [url, {source, hit}] of [...files].sort()){
    let a = 0, b = 0;
    for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) > 32){ a++; if (hit[i]) b++; }
    per[url] = pct(b, a); all += a; ran += b;
  }
  return {total: pct(ran, all), per};
}

// ---- SQL
async function sqlCoverage(){
  const c = new pg.Client({connectionString: dbUrl()});
  await c.connect();
  const rows = (await c.query(`
    select n.nspname || '.' || p.proname as name, coalesce(s.calls, 0) as calls
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang and l.lanname in ('plpgsql', 'sql')
    left join pg_stat_user_functions s on s.funcid = p.oid
    where n.nspname in ('wb', 'public') and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    order by 1`)).rows;
  await c.end();
  const missed = rows.filter(r => Number(r.calls) === 0).map(r => r.name);
  return {total: pct(rows.length - missed.length, rows.length), functions: rows.length, missed};
}

const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;

const js = jsCoverage(), sql = await sqlCoverage();
const now = {js: js.total, sql: sql.total};
console.log('\nCode coverage');
console.log(`  JavaScript ${js.total}%`); for (const [u, p] of Object.entries(js.per)) console.log(`    ${u.padEnd(22)} ${p}%`);
console.log(`  SQL (functions called, PL/pgSQL and plain SQL) ${sql.total}% of ${sql.functions}`);
if (sql.missed.length) console.log(`    never called: ${sql.missed.join(', ')}`);

if (process.argv.includes('--update')){
  writeFileSync(BASELINE, JSON.stringify(now, null, 2) + '\n');
  console.log(`\nBaseline updated: ${JSON.stringify(now)}`);
  process.exit(0);
}
const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
let bad = false;
for (const k of ['js', 'sql']){
  const drop = Math.round((base[k] - now[k]) * 10) / 10;
  const line = `  ${k}: baseline ${base[k]}%, now ${now[k]}%`;
  if (drop >= ALLOWED_DROP){ bad = true; console.log(`✘${line} (down ${drop} points; the limit is ${ALLOWED_DROP})`); }
  else console.log(`✓${line}${now[k] > base[k] + 1 ? ' (up: raise the baseline with --update)' : ''}`);
}
if (bad){ console.log('\nCoverage dropped too far. Add tests for the new code.'); process.exit(1); }
