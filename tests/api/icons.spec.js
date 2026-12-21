// The site emblem (tools/art/emblem.py): favicons, home-screen icons and the link preview
// image. Every page must point at them, and they must be the sizes the browsers ask for.
import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = f => readFileSync(join(root, f));
// width and height from a PNG's header
const size = f => { const b = read(f); expect(b.subarray(1, 4).toString()).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const PAGES = ['index.html', 'card/index.html', 'play/index.html', 'play/mail.html', 'codex/index.html'];
const SHARED = ['index.html', 'card/index.html', 'play/index.html', 'codex/index.html'];

test('the icons are the sizes their names and the manifest promise', () => {
  expect(size('icons/favicon-32.png')).toEqual([32, 32]);
  expect(size('icons/icon-180.png')).toEqual([180, 180]);
  expect(size('icons/share.png')).toEqual([1200, 630]);
  expect(size('icons/codex.png')).toEqual([1200, 630]);   // the Codex's cover and its own preview card
  const manifest = JSON.parse(read('manifest.webmanifest'));
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  expect(manifest.icons.some(i => i.purpose === 'maskable')).toBe(true);
  for (const i of manifest.icons){
    const [w] = i.sizes.split('x').map(Number);
    expect(size(i.src.slice(1))).toEqual([w, w]);
  }
  // a .ico at the root for browsers that ask for it without being told
  const ico = read('favicon.ico');
  expect(ico.readUInt16LE(2)).toBe(1);
  expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(2);
});

test('every page links the tab icon, the 192 icon and the phone icon, and they exist', () => {
  for (const page of PAGES){
    const html = read(page).toString();
    const links = [...html.matchAll(/<link rel="(icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)];
    const hrefs = links.map(m => normalize(join(dirname(page), m[2])).split('\\').join('/'));
    expect(hrefs, page).toEqual(expect.arrayContaining(['icons/favicon-32.png', 'icons/icon-192.png', 'icons/icon-180.png']));
    for (const h of hrefs) expect(existsSync(join(root, h)), h).toBe(true);
  }
});

test('shared links get a large preview card with the emblem', () => {
  for (const page of SHARED){
    const html = read(page).toString();
    const meta = k => html.match(new RegExp(`<meta (?:property|name)="${k}" content="([^"]*)"`))?.[1];
    expect(meta('og:image'), page).toBe(`https://wizardblades.com/icons/${page.startsWith('codex') ? 'codex' : 'share'}.png`);
    expect(meta('og:image:width')).toBe('1200');
    expect(meta('og:image:height')).toBe('630');
    expect(meta('og:title')).toBeTruthy();
    expect(meta('og:description')).toBeTruthy();
    expect(meta('og:url')).toBe('https://wizardblades.com/' + page.replace(/index\.html$/, ''));
    expect(meta('twitter:card')).toBe('summary_large_image');
  }
});

test('the old smooth hat-and-eyes icon is gone', () => {
  // the emblem is pixel art on a few dozen colours; the old canvas icon had thousands of gradient shades
  expect(existsSync(join(root, 'tools/icons.mjs'))).toBe(false);
  expect(read('icons/icon-512.png').length).toBeLessThan(40000);
});
