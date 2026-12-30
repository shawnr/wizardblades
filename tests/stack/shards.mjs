// Deals the test files out over several machines (CI runs eight), longest first, so they all finish
// close together. SHARD=3/8 npx playwright test runs the third machine's share. Every machine works
// out the same plan from the files on disk, so a new test file always has a home; it counts as an
// average one until tests/stack/timings.json is refreshed (npm run timings, after a full npm test).
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const TIMINGS = root + 'tests/stack/timings.json';
export const DIRS = {api: 'tests/api', desktop: 'tests/e2e', phone: 'tests/e2e'};

// every piece of work there is: 'phone|tests/e2e/gate.spec.js'
export const everything = () => Object.entries(DIRS).flatMap(([project, dir]) =>
  readdirSync(root + dir).filter(f => f.endsWith('.spec.js')).sort().map(f => `${project}|${dir}/${f}`));

export function plan(n, all = everything(), timings = JSON.parse(readFileSync(TIMINGS, 'utf8'))){
  const known = all.map(k => timings[k]).filter(s => s !== undefined);
  const usual = known.length ? known.reduce((a, b) => a + b, 0)/known.length : 1;
  const secs = k => (timings[k] ?? usual) + .3;   // a little for opening each file
  const machines = Array.from({length: n}, () => ({secs: 0, work: []}));
  for (const k of [...all].sort((a, b) => secs(b) - secs(a) || (a < b ? -1 : 1))){
    const m = machines.reduce((a, b) => b.secs < a.secs ? b : a);
    m.secs += secs(k); m.work.push(k);
  }
  return machines;
}

// '3/8' -> {api: ['**/tests/api/...'], desktop: [...], phone: [...]}, for playwright.config.js
export function share(shard){
  const [i, n] = shard.split('/').map(Number);
  if (!(i >= 1 && i <= n)) throw new Error(`SHARD should look like 3/8, not ${shard}`);
  const files = {};
  for (const k of plan(n)[i - 1].work){ const [project, file] = k.split('|'); (files[project] ||= []).push('**/' + file); }
  return files;
}
