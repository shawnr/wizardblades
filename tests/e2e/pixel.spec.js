// The pixel stage (js/pixel.js through stage() in js/art.js), seen on the art sheet page:
// every sprite draws, the scene runs, a phone keeps up, and ?art=pixel is remembered.
import { test, expect } from './fixtures.js';

async function artPage(page){
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/play/art.html');
  await page.waitForFunction(() => window.wbArt && (window.wbArt.ready || window.wbArt.error));
  expect(await page.evaluate(() => window.wbArt.error || null)).toBeNull();
  return errors;
}

test('every sprite in the atlas draws something', async ({page}) => {
  const errors = await artPage(page);
  const atlas = await (await page.request.get('/art/atlas.json')).json();
  const n = Object.keys(atlas.sprites).length;
  expect(await page.evaluate(() => window.wbArt.sprites)).toBe(n);
  await expect(page.locator('.sprites li')).toHaveCount(n);
  expect(await page.evaluate(() => window.wbArt.blank)).toEqual([]);
  expect(errors).toEqual([]);
});

test('the pixel scene runs: sharp pixels, lights on top, not a blank canvas', async ({page}) => {
  const errors = await artPage(page);
  await page.waitForFunction(() => window.wbArt.st.frames > 10);
  const look = await page.evaluate(() => {
    const cv = document.getElementById('art-cv'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let lit = 0, colours = new Set();
    for (let i = 0; i < d.length; i += 4*97){ if (d[i] + d[i + 1] + d[i + 2] > 60) lit++; colours.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); }
    return {lit, colours: colours.size, w: cv.width};
  });
  expect(look.w).toBeGreaterThan(100);
  expect(look.lit).toBeGreaterThan(50);
  expect(look.colours).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('a phone with a slow CPU still draws a frame in under 16 ms', async ({page}, info) => {
  test.skip(info.project.name !== 'phone', 'phones only');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await artPage(page);
  await page.waitForFunction(() => window.wbArt.st.frames > 90, null, {timeout: 20000});
  const ms = await page.evaluate(() => window.wbArt.st.medianMs());
  console.log(`pixel stage median frame on a 4x slower phone: ${ms.toFixed(2)} ms`);
  expect(ms).toBeLessThan(16);
});

test('?art=pixel is remembered on this device and ?art=old forgets it', async ({page}) => {
  await page.goto('/play/art.html');
  const mode = q => page.evaluate(async q => (await import('/js/pixel.js')).artMode(q), q);
  expect(await mode('')).toBe('old');
  expect(await mode('?art=pixel')).toBe('pixel');
  expect(await mode('')).toBe('pixel');
  expect(await page.evaluate(() => localStorage.getItem('wb.art'))).toBe('pixel');
  expect(await mode('?art=old')).toBe('old');
  expect(await mode('')).toBe('old');
});
