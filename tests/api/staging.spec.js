// The private staging copy (wizardblades-staging.pages.dev, see docs/staging.md) swaps in
// its own manifest and amber icons through _redirects, which only Cloudflare Pages reads.
import { test, expect } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = f => readFileSync(join(root, f));
const size = f => { const b = read(f); expect(b.subarray(1, 4).toString()).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('every _redirects rule swaps a live file for a staging file that exists and matches it', () => {
  const rules = read('_redirects').toString().split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => l.trim().split(/\s+/));
  expect(rules.length).toBeGreaterThanOrEqual(6);
  for (const [from, to, code] of rules){
    expect(code).toBe('200');
    expect(existsSync(join(root, from.slice(1))), from).toBe(true);
    expect(existsSync(join(root, to.slice(1))), to).toBe(true);
    if (from.endsWith('.png')) expect(size(to.slice(1))).toEqual(size(from.slice(1)));
  }
  expect(rules.map(r => r[0])).toContain('/manifest.webmanifest');
});

test('the staging manifest is the live one with its own name and the staging icons', () => {
  const live = JSON.parse(read('manifest.webmanifest')), stage = JSON.parse(read('manifest-staging.webmanifest'));
  expect(stage.short_name).toBe('WB Staging');
  expect(stage.name).not.toBe(live.name);
  expect({...stage, name: 0, short_name: 0, description: 0, icons: 0}).toEqual({...live, name: 0, short_name: 0, description: 0, icons: 0});
  expect(stage.icons.length).toBe(live.icons.length);
  stage.icons.forEach((i, n) => {
    expect(i.src).toBe(live.icons[n].src.replace('/icons/', '/icons/staging/'));
    const [w] = i.sizes.split('x').map(Number);
    expect(size(i.src.slice(1))).toEqual([w, w]);
  });
});
