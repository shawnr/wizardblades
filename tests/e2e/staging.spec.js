// The live site and the private staging copy each stick to their own database, whatever
// ?db= says, and the staging copy marks itself with a tab back to the live site.
import { test, expect } from './fixtures.js';

const LIVE = 'https://wizardblades.com', STAGE = 'https://wizardblades-staging.pages.dev';
// serve both public addresses from this checkout, and never let a test reach a real database
async function hosts(page, baseURL){
  await page.route(/supabase\.co/, r => r.abort());
  await page.route(/^https:\/\/(wizardblades\.com|wizardblades-staging\.pages\.dev)\//, async r => {
    const u = new URL(r.request().url());
    r.fulfill({response: await r.fetch({url: baseURL + u.pathname + u.search})});
  });
}
const env = page => page.evaluate(async () => (await import('/js/api.js')).store.env);

test('the staging copy uses staging, even when asked for prod, and links back to the live site', async ({page, baseURL}) => {
  await hosts(page, baseURL);
  await page.goto(STAGE + '/codex/?db=prod');
  expect(await env(page)).toBe('staging');
  const tab = page.locator('#wb-staging');
  await expect(tab).toBeVisible();
  await expect(tab).toHaveAttribute('href', LIVE + '/codex/');
  // the tab sits halfway down the left edge and stays thin, clear of every button in the top bar
  const box = await tab.boundingBox();
  expect(box.x).toBe(0);
  expect(box.width).toBeLessThan(26);
  const vh = page.viewportSize().height;
  expect(box.y).toBeGreaterThan(vh*.25);
  expect(box.y + box.height).toBeLessThan(vh*.75);
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveCount(0);
  await page.goto(STAGE + '/');
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'WB Staging');
  await expect(page.locator('#wb-staging')).toHaveCount(1);
});

test('the live site ignores ?db=staging and a saved choice, and shows no staging tab', {tag: '@once'}, async ({page, baseURL}) => {
  await hosts(page, baseURL);
  await page.addInitScript(() => localStorage.setItem('wb.env', 'staging'));
  await page.goto(LIVE + '/?db=staging');
  expect(await env(page)).toBe('prod');
  await expect(page.locator('#wb-staging')).toHaveCount(0);
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Wizard Blades');
});

test('on your own machine ?db= still picks, staging is the default, and there is no tab', {tag: '@once'}, async ({page}) => {
  await page.route(/supabase\.co/, r => r.abort());
  await page.goto('/codex/');
  expect(await env(page)).toBe('staging');
  await page.goto('/codex/?db=local');
  expect(await env(page)).toBe('local');
  await expect(page.locator('#wb-staging')).toHaveCount(0);
});
