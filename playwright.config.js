// Tests run against the local stack (tests/stack/up.mjs): a fresh database built
// from supabase/migrations, PostgREST in front of it, and the static site.
import { defineConfig, devices } from '@playwright/test';
import { DIRS, share } from './tests/stack/shards.mjs';

const PORT = 4173;
// SHARD=3/8 runs one machine's share of the files (tests/stack/shards.mjs); without it, everything runs
const files = process.env.SHARD ? share(process.env.SHARD) : null;
const project = (name, use = {}) => !files ? [{name, testDir: DIRS[name], use}] : files[name] ? [{name, testDir: DIRS[name], testMatch: files[name], use}] : [];
export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 1,                 // one shared database; tests clean up what they need
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 30_000,
  expect: {timeout: 7_000},
  reporter: [['list'], ['./tests/stack/ran.mjs'], ...(process.env.CI ? [['github'], ['html', {open: 'never'}]] : [])],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',     // the offline cache would hide routed test files; tests/e2e/pwa.spec.js allows it
    launchOptions: process.env.PW_CHROMIUM ? {executablePath: process.env.PW_CHROMIUM} : {},
  },
  projects: [
    ...project('api'),
    ...project('desktop', {...devices['Desktop Chrome'], viewport: {width: 1280, height: 900}}),
    ...project('phone', {...devices['Pixel 7']}),
  ],
  webServer: {
    command: 'node tests/stack/up.mjs',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
  },
});
