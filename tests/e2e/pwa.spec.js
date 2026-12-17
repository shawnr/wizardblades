// The site can be added to a home screen: a manifest, icons, and an offline-ready service worker.
import { test, expect } from '@playwright/test';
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
