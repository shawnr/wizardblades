// Crows, not owls: the Codex shows a Rookery card, and the Gossiping Crows prank draws black crows on the roof.
import { test, expect } from './fixtures.js';

test('the Codex lists the Rookery and never an owl', async ({page}) => {
  await page.goto('/codex/?db=local#floors');
  await expect(page.locator('.cx-floor[data-kind=rookery] h3')).toHaveText('Rookery');
  await expect(page.locator('.cx-floor[data-kind=rookery] .small').last()).toContainText('Crows carry the letters');
  await expect(page.locator('.cx-floor[data-kind=owlery]')).toHaveCount(0);
  await expect.poll(() => page.locator('.cx-floor[data-kind=rookery] canvas[data-drawn]').count()).toBe(1);
  const text = await page.evaluate(() => [...document.querySelectorAll('.cx-page')].map(p => p.textContent).join(' '));
  expect(text).not.toMatch(/\bowl/i);
  expect(text).toMatch(/Rookery/);
});

test('Gossiping Crows sit on the roof as black crows', async ({page}) => {
  await page.goto('/play/?db=local');
  const got = await page.evaluate(async () => {
    const X = await import('/js/pixel.js'), PT = await import('/js/play/pixeltower.js');
    const look = {school: 'fire', hat: 'cone', beard: 'none', robe: 'slim', staff: 'orb'};
    const floors = [0, 1].map(i => ({idx: i, kind: i ? 'rookery' : 'hearth', staff: 4}));
    const draw = pranks => {
      const p = {layer: new X.Layer(300, 500), static: new X.Layer(300, 500), lights: [], post: [], scale: 3, k: 2, w: 300, h: 500, bloomK: .45};
      let crow = 0; const fills = [p.layer.x, p.static.x];
      for (const x of fills){ const fill = x.fill.bind(x); x.fill = (...a) => { if (x.fillStyle === '#16141c') crow++; return fill(...a); }; }
      PT.drawPixelTower(p, 0, .016, {id: 'x', look, floors, decor: [], pranks});
      return crow;
    };
    return {with: draw([{art: 'crows'}]), without: draw([])};
  });
  expect(got.without).toBe(0);
  expect(got.with).toBeGreaterThanOrEqual(3);
});
