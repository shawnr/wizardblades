// The split of the test files over CI's machines (tests/stack/shards.mjs): every file has exactly one
// home, new files included, and the load is even.
import { test, expect } from '@playwright/test';
import { everything, plan } from '../stack/shards.mjs';

test('every test file goes to exactly one machine, and none sits idle', () => {
  const all = everything(), machines = plan(8);
  expect(all).toContain('api|tests/api/shards.spec.js');
  expect(machines.flatMap(m => m.work).sort()).toEqual([...all].sort());
  const secs = machines.map(m => m.secs);
  expect(Math.max(...secs)).toBeLessThan(Math.min(...secs)*1.25);
});

test('a file nobody has timed yet still gets a home, and the slow ones are kept apart', () => {
  const machines = plan(2, ['a', 'b', 'c', 'new'], {a: 60, b: 50, c: 5});
  expect(machines.map(m => m.work).flat().sort()).toEqual(['a', 'b', 'c', 'new']);
  expect(machines.find(m => m.work.includes('a')).work).not.toContain('b');
});
