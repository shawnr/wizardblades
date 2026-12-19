// docs/db/ shows the database as the migrations leave it (see tools/schema.mjs).
// When this fails, a migration changed something: run `npm run schema` and commit the files.
import { test, expect } from '@playwright/test';
import { snapshot, onDisk } from '../../tools/schema.mjs';

test('docs/db matches the migrations (run npm run schema if not)', async () => {
  test.setTimeout(60_000);
  const want = await snapshot(), have = onDisk();
  const stale = Object.keys(want).filter(p => want[p] !== have[p]);
  const extra = Object.keys(have).filter(p => !(p in want));
  expect({stale, extra}).toEqual({stale: [], extra: []});
});

test('only the wb_ functions face the outside world', async () => {
  const files = onDisk();
  const open = Object.entries(files).filter(([p, b]) => p.startsWith('functions/') && /^-- callable by: .*\banon\b/m.test(b)).map(([p]) => p);
  expect(open.length).toBeGreaterThan(20);
  expect(open.filter(p => !p.startsWith('functions/public.wb_'))).toEqual([]);
});
