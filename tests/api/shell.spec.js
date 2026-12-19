// The service worker's offline list (SHELL in sw.js) must hold everything the pages need to
// start: every script module they import, every stylesheet, and the pixel art. A file missing
// from the list breaks an installed app the first time it opens without a connection.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, relative } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const shell = () => {
  const src = readFileSync(join(root, 'sw.js'), 'utf8');
  return new Set(JSON.parse(src.match(/const SHELL = (\[[^\]]*\])/)[1].replace(/'/g, '"')));
};
const PAGES = ['index.html', 'card/index.html', 'play/index.html', 'play/mail.html', 'codex/index.html'];
const web = file => '/' + relative(root, file).split('\\').join('/');

// every module a page loads, following static imports
function modules(){
  const seen = new Set(), todo = [];
  for (const page of PAGES){
    const html = readFileSync(join(root, page), 'utf8');
    for (const m of html.matchAll(/<script type="module" src="([^"]+)"/g)) todo.push(normalize(join(root, dirname(page), m[1])));
    for (const m of html.matchAll(/from '([^']+\.js)'/g)) todo.push(normalize(join(root, dirname(page), m[1])));
  }
  while (todo.length){
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/^import [^;]*? from '([^']+)'/gm)) todo.push(normalize(join(dirname(f), m[1])));
  }
  return [...seen].map(web);
}

test('every script module the pages import is in the offline list', () => {
  const list = shell(), mods = modules();
  expect(mods.length).toBeGreaterThan(20);
  expect(mods.filter(m => !list.has(m))).toEqual([]);
});

test('the stylesheets, the pixel art atlas, its sheets and the icons are in the offline list', () => {
  const list = shell(), need = [];
  for (const page of PAGES){
    const html = readFileSync(join(root, page), 'utf8');
    for (const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) if (!m[1].startsWith('http')) need.push(web(normalize(join(root, dirname(page), m[1]))));
  }
  const atlas = JSON.parse(readFileSync(join(root, 'art/atlas.json'), 'utf8'));
  need.push('/art/atlas.json', ...Object.values(atlas.sheets).map(s => '/art/' + s.file));
  // the tab and resource icons (heart.png is drawn by tools/art/icons.py but no screen uses it yet)
  for (const f of readdirSync(join(root, 'art/ui')).filter(f => f.endsWith('.png') && f !== 'heart.png')) need.push('/art/ui/' + f);
  expect(need.filter(f => !list.has(f))).toEqual([]);
});

test('everything in the offline list exists', () => {
  const missing = [...shell()].filter(f => !f.endsWith('/') && !existsSync(join(root, f)));
  expect(missing).toEqual([]);
});
