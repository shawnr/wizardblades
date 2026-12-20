// Browser test helpers.
import { expect } from '@playwright/test';
import { sql, resetLimits, makeWizard, call, CARD, closeDoors, openDoors, setFounderKey, FOUNDER_KEY, newEmail } from '../helpers.js';
export { sql, resetLimits, makeWizard, call, CARD, closeDoors, openDoors, setFounderKey, FOUNDER_KEY, newEmail };

// start as someone who already got through the card gate
export async function asMember(page){
  await page.addInitScript(card => {
    if (!localStorage.getItem('wb.card')){
      localStorage.setItem('wb.cfg', JSON.stringify({prod: {url: 'https://prod.invalid', key: 'test'}}));
      localStorage.setItem('wb.card', card);
      localStorage.setItem('wb.env', 'local');
    }
  }, CARD);
}
// start as a member who is already logged in with this spell
export async function asWizard(page, spell){
  await asMember(page);
  await page.addInitScript(s => { if (!sessionStorage.getItem('wb.started')){ sessionStorage.setItem('wb.started', '1'); localStorage.setItem('wb.spell.local', s); } }, spell);
}
// where a 1600x900 world point is on the page right now (the map pans and zooms)
export const worldToPage = (page, x, y) => page.evaluate(([x, y]) => window.wbStage.toScreen(x, y), [x, y]);
// click a point given in the game's world units, dragging the map first if it is off screen or
// under a panel (on phones the map caption covers the bottom), until the canvas itself is there
export async function clickWorld(page, x, y){
  const box = await page.locator('#frame').boundingBox();
  const clear = q => q.x > box.x + 20 && q.x < box.x + box.width - 20 && q.y > box.y + 20 && q.y < box.y + box.height - 20 &&
    page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.id === 'cv', [q.x, q.y]);
  // the map camera can still be gliding (to your plot, or after a drag): wait until it holds still
  const still = async () => { let a = await worldToPage(page, x, y);
    for (let i = 0; i < 40; i++){ await page.waitForTimeout(50); const b = await worldToPage(page, x, y);
      if (Math.abs(a.x - b.x) < .5 && Math.abs(a.y - b.y) < .5) return b; a = b; }
    return a; };
  let p = await still();
  for (let i = 0; i < 4 && !(await clear(p)); i++){
    const cx = box.x + box.width/2, cy = box.y + box.height*.45;
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.mouse.move(cx + (cx - p.x)/2, cy + (cy - p.y)/2, {steps: 4});
    await page.mouse.move(cx + (cx - p.x), cy + (cy - p.y), {steps: 4});
    await page.mouse.up();
    p = await still();
  }
  await page.mouse.click(p.x, p.y);
}
export const nav = (page, where) => page.locator(`#nav [data-go=${where}]`).click();
export const visible = (page, screen) => expect(page.locator('#s-' + screen)).toBeVisible();
// wait for the play page's canvas to draw n more frames (instead of a fixed wait)
export async function frames(page, n = 10){
  const start = await page.evaluate(() => window.wbStage.frames);
  await page.waitForFunction(([s, k]) => window.wbStage.frames >= s + k, [start, n]);
}

// spending choices in the tower panel ask first: tap to pick, tap again to do it
export async function pick(button){
  await button.click();
  await expect(button).toHaveClass(/armed/);
  await button.click();
}
