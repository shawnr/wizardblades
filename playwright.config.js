// Tests run against the local stack (tests/stack/up.mjs): a fresh database built
// from supabase/migrations, PostgREST in front of it, and the static site.
import { defineConfig, devices } from '@playwright/test';

const PICK = process.env.PICK ? JSON.parse(process.env.PICK) : null;   // probe: {project: [files]}
const only = (name, p) => !PICK ? [{name, ...p}] : PICK[name] ? [{name, ...p, testMatch: PICK[name].map(f => '**/' + f)}] : [];
const PORT = Number(process.env.PORT || 4173);
export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 1,                 // one shared database; tests clean up what they need
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 30_000,
  expect: {timeout: 7_000},
  reporter: process.env.CI ? [['list'], ['github'], ['html', {open: 'never'}]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',     // the offline cache would hide routed test files; tests/e2e/pwa.spec.js allows it
    launchOptions: process.env.PW_CHROMIUM ? {executablePath: process.env.PW_CHROMIUM} : {},
  },
  projects: [
    ...only('api', {testDir: 'tests/api'}),
    ...only('desktop', {testDir: 'tests/e2e', use: {...devices['Desktop Chrome'], viewport: {width: 1280, height: 900}}}),
    ...only('phone', {testDir: 'tests/e2e', use: {...devices['Pixel 7']}}),
  ],
  webServer: {
    command: 'node tests/stack/up.mjs',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
  },
});
