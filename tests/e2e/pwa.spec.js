// The site can be added to a home screen: a manifest, icons, and an offline-ready service worker.
import { test, expect } from './fixtures.js';
test.use({serviceWorkers: 'allow'});

test('the manifest and icons are there, and the service worker takes charge', async ({page, request}) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m).toMatchObject({name: 'Wizard Blades', start_url: '/play/', display: 'standalone'});
  for (const icon of m.icons){
    const r = await request.get(icon.src);
    expect(r.ok()).toBe(true);
    expect(r.headers()['content-type']).toContain('image/png');
  }
  await page.goto('/play/?preview=maker');
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '../manifest.webmanifest');
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(new URL(scope).pathname).toBe('/');
});

test('the tab icon, phone icon and link preview are the new emblem and load', async ({page, request}) => {
  await page.goto('/');
  const fav = await page.locator('link[rel=icon][sizes="32x32"]').evaluate(l => l.href);
  const phone = await page.locator('link[rel=apple-touch-icon]').evaluate(l => l.href);
  for (const u of [fav, phone, '/favicon.ico']){
    const r = await request.get(u);
    expect(r.ok(), u).toBe(true);
  }
  // the preview image is named with the live address; it is served from this checkout too
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  const r = await request.get(new URL(og).pathname);
  expect(r.headers()['content-type']).toContain('image/png');
  expect((await r.body()).readUInt32BE(16)).toBe(1200);
});
