// Every browser test runs through this fixture: it records which parts of the
// site's JavaScript ran (Chromium's built-in V8 coverage) and saves the raw data
// for tests/coverage/check.mjs, which adds it up and compares it to the baseline.
import { test as base, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RAW_DIR = fileURLToPath(new URL('../../.coverage/js/', import.meta.url));
let n = 0;

export const test = base.extend({
  // a test tagged '@once' would do exactly the same at both sizes (it draws on its own canvas, or checks
  // data or rules), so the phone run skips it. Anything about layout, taps, scrolling or speed runs at both.
  once: [async ({}, use, info) => { info.skip(info.project.name === 'phone' && info.tags.includes('@once'), 'the same at any size: runs on desktop'); await use(); }, {auto: true}],
  // sound starts off in browser tests, so every test doesn't fetch and decode the music;
  // tests/e2e/sound.spec.js turns it on with test.use({sound: true})
  sound: [false, {option: true}],
  // the game clock's hour the scenes are lit for (js/daylight.js), pinned so colours a test samples
  // don't depend on when it runs; tests/e2e/daylight.spec.js sets null to follow the real clock
  hour: [0, {option: true}],
  // the season the land is dressed for (js/seasons.js), pinned for the same reason; tests/e2e/seasons.spec.js sets null
  season: ['summer', {option: true}],
  page: async ({page, sound, hour, season}, use, info) => {
    if (season !== null) await page.addInitScript(s => localStorage.setItem('wb.season', s), season);
    if (hour !== null) await page.addInitScript(h => { if (!new URLSearchParams(location.search).has('hour')) localStorage.setItem('wb.hour', h); else localStorage.removeItem('wb.hour'); }, String(hour));
    if (!sound) await page.addInitScript(() => { if (!localStorage.getItem('wb.sound')) localStorage.setItem('wb.sound', '{"on":false}'); });
    const on = page.coverage && info.project.use.browserName !== 'firefox';
    if (on) await page.coverage.startJSCoverage({resetOnNavigation: false});
    await use(page);
    if (!on) return;
    const entries = (await page.coverage.stopJSCoverage().catch(() => []))
      .filter(e => { try { return new URL(e.url).pathname.startsWith('/js/'); } catch { return false; } })
      .map(e => ({url: new URL(e.url).pathname, source: e.source, functions: e.functions}));
    if (!entries.length) return;
    mkdirSync(RAW_DIR, {recursive: true});
    writeFileSync(`${RAW_DIR}${process.pid}-${++n}.json`, JSON.stringify(entries));
  },
});
export { expect };
