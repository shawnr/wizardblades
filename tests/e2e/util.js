// Browser test helpers.
import { expect } from '@playwright/test';
import { sql, resetLimits, makeWizard, call, CARD } from '../helpers.js';
export { sql, resetLimits, makeWizard, call, CARD };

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
// click a point given in the game's 1600x900 world units
export async function clickWorld(page, x, y){
  const box = await page.locator('#frame').boundingBox();
  await page.mouse.click(box.x + box.width * x / 1600, box.y + box.height * y / 900);
}
export const nav = (page, where) => page.locator(`#nav [data-go=${where}]`).click();
export const visible = (page, screen) => expect(page.locator('#s-' + screen)).toBeVisible();
// the pre-launch screens (scaffolding, countdown) show while the towers are closed
export const towersOpen = open => sql(`update wb.config set value = $1 where key = 'towers_open'`, [JSON.stringify(!!open)]);
