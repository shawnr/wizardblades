// The whole game on one port, for tests and local hacking:
//   static site  http://localhost:4173/            (open with ?db=local)
//   database API http://localhost:4173/rest/v1/... (PostgREST, like Supabase)
// Rebuilds the test database from supabase/migrations each time it starts.
//   TEST_DATABASE_URL  admin connection (default postgres://postgres:postgres@localhost:5432/postgres)
//   POSTGREST_BIN      path to a postgrest binary (downloaded to .cache/ if missing)
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rebuild, dbUrl } from './db.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const PORT = Number(process.env.PORT || 4173), PGRST_PORT = PORT + 1;
const PGRST_VERSION = 'v12.2.3';

function postgrestBin(){
  if (process.env.POSTGREST_BIN) return process.env.POSTGREST_BIN;
  const dir = join(root, '.cache'), bin = join(dir, 'postgrest');
  if (existsSync(bin)) return bin;
  mkdirSync(dir, {recursive: true});
  const url = `https://github.com/PostgREST/postgrest/releases/download/${PGRST_VERSION}/postgrest-${PGRST_VERSION}-linux-static-x64.tar.xz`;
  console.log('downloading PostgREST', PGRST_VERSION);
  execFileSync('sh', ['-c', `curl -sSfL "${url}" | tar -xJ -C "${dir}"`], {stdio: 'inherit'});
  return bin;
}

await rebuild();
console.log('database rebuilt from migrations');

const conf = join(root, '.cache', `postgrest-${PORT}.conf`);
mkdirSync(join(root, '.cache'), {recursive: true});
writeFileSync(conf, [
  `db-uri = "${dbUrl()}"`, `db-schemas = "public"`, `db-anon-role = "anon"`,
  `server-port = ${PGRST_PORT}`, `server-host = "127.0.0.1"`, `db-pool = 5`, `log-level = "warn"`
].join('\n'));
const pgrst = spawn(postgrestBin(), [conf], {stdio: 'inherit'});
pgrst.on('exit', code => { console.error('postgrest exited', code); process.exit(1); });
const stop = () => { pgrst.kill(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);

// wait for PostgREST
for (let i = 0; ; i++){
  try { const r = await fetch(`http://127.0.0.1:${PGRST_PORT}/`); if (r.status < 500) break; } catch {}
  if (i > 100) throw new Error('PostgREST did not start');
  await new Promise(r => setTimeout(r, 100));
}

const TYPES = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.ico':'image/x-icon', '.txt':'text/plain', '.mp3':'audio/mpeg'};
http.createServer((req, res) => {
  if (req.url.startsWith('/rest/v1/')){
    // like the Supabase gateway: forward to PostgREST, keep the caller's x-forwarded-for
    const headers = {'content-type': req.headers['content-type'] || 'application/json', accept: 'application/json'};
    for (const k of ['x-forwarded-for', 'cf-connecting-ip']) if (req.headers[k]) headers[k] = req.headers[k];
    if (req.headers.authorization) headers.authorization = req.headers.authorization;
    const p = http.request({host: '127.0.0.1', port: PGRST_PORT, path: req.url.slice('/rest/v1'.length), method: req.method, headers},
      r => { res.writeHead(r.statusCode, {'content-type': r.headers['content-type'] || 'application/json'}); r.pipe(res); });
    p.on('error', e => { res.writeHead(502); res.end(String(e)); });
    return req.pipe(p);
  }
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, path);
  if (!file.startsWith(root) || file.includes('/.')) { res.writeHead(404); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'});
  createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Wizard Blades test stack on http://localhost:${PORT}/?db=local`));
