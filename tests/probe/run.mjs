// Measurement only: run bin I of N, split over W side-by-side stacks (own port + database each).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import pg from 'pg';
const [i, n, w] = process.argv.slice(2).map(Number);
const t = JSON.parse(readFileSync('tests/probe/timings.json', 'utf8'));
const pack = (items, k) => { const b = Array.from({length: k}, () => ({s: 0, f: []})); for (const [f, s] of items.sort((a, z) => z[1] - a[1])){ const m = b.reduce((a, z) => z.s < a.s ? z : a); m.s += s + .3; m.f.push([f, s]); } return b; };
const mine = pack(Object.entries(t), n)[i - 1], lanes = pack(mine.f, w);
console.log(`bin ${i}/${n}: ${Math.round(mine.s)}s on one lane; lanes ${lanes.map(l => Math.round(l.s))}`);
const { rebuild } = {}; mkdirSync('.cov', {recursive: true});
const t0 = Date.now(); let bad = 0;
await Promise.all(lanes.map(async (l, k) => {
  const port = 4173 + k*10, db = `wbtest${k}`, env = {...process.env, PORT: port, TEST_DB_NAME: db, COV_DIR: `${process.cwd()}/.cov/${i}-${k}`};
  for (const p of ['api', 'desktop', 'phone']){
    const files = l.f.map(x => x[0].split('|')).filter(x => x[0] === p).map(x => x[1].replace('.', '\\.') + '$');
    if (!files.length) continue;
    const s = Date.now();
    const code = await new Promise(r => { const c = spawn('npx', ['playwright', 'test', '--trace', 'off', '--reporter=list', `--project=${p}`, `--output=test-results/${k}-${p}`, ...files], {env, stdio: 'inherit'}); c.on('exit', r); });
    console.log(`LANE ${k} ${p}: ${files.length} files, ${Math.round((Date.now() - s)/1000)}s, exit ${code}`);
    if (code) bad = 1;
  }
}));
console.log(`TOTAL bin ${i}/${n} x${w}: ${Math.round((Date.now() - t0)/1000)}s exit ${bad}`);
process.exit(bad);
