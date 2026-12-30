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

test('every sprite in the atlas draws something', {tag: '@once'}, async ({page}) => {
  const errors = await artPage(page);
  const atlas = await (await page.request.get('/art/atlas.json')).json();
  const n = Object.keys(atlas.sprites).length;
  expect(await page.evaluate(() => window.wbArt.sprites)).toBe(n);
  await expect(page.locator('.sprites li')).toHaveCount(n);
  expect(await page.evaluate(() => window.wbArt.blank)).toEqual([]);
  expect(errors).toEqual([]);
});

// they insist on it: each unicorn is one connected drawing, with no twinkles floating around it
test('the Unicorns Who Are Not Sparkly have no sparkles', {tag: '@once'}, async ({page}) => {
  await artPage(page);
  const pieces = await page.evaluate(async () => {
    const atlas = await (await fetch('/art/atlas.json')).json(), out = {};
    for (const [name, r] of Object.entries(atlas.sprites).filter(([n]) => n.startsWith('foe_unicorns_'))){
      const img = new Image(); img.src = `/art/${atlas.sheets[r.s].file}`; await img.decode();
      const cv = new OffscreenCanvas(r.w, r.h), c = cv.getContext('2d'); c.drawImage(img, -r.x, -r.y);
      const d = c.getImageData(0, 0, r.w, r.h).data, seen = new Set(); out[name] = 0;
      for (let i = 0; i < r.w*r.h; i++){
        if (!d[i*4 + 3] || seen.has(i)) continue;
        out[name]++; seen.add(i);
        for (const todo = [i]; todo.length;){
          const at = todo.pop(), x = at % r.w, y = (at - x)/r.w;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){
            const nx = x + dx, ny = y + dy, n = ny*r.w + nx;
            if (nx >= 0 && ny >= 0 && nx < r.w && ny < r.h && d[n*4 + 3] && !seen.has(n)){ seen.add(n); todo.push(n); }
          }
        }
      }
    }
    return out;
  });
  expect(Object.keys(pieces)).toHaveLength(6);
  for (const [name, n] of Object.entries(pieces)) expect(n, name).toBe(1);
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
