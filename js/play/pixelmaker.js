// The wizard maker in pixel art: your wizard big on a little stone dais under a dusk sky, lit in
// the school's colour, with motes drifting up. Tap the wizard for a hop and a burst of sparks.
// Also the small pictures on the maker's hat buttons, and the skin and hair swatch colours.
import { drawWizard, LIGHT, wizardLook } from '../figures.js';
import { sprite, sheet } from '../pixel.js';
import { reduce } from '../art.js';

// one swatch per skin tone and hair colour, in the order the sprites number them (light to deep)
export const SKIN_SWATCH = ['#f8d2b0', '#f0b888', '#d8a070', '#a8703e', '#6e4630'];
export const HAIR_SWATCH = ['#eeeaf4', '#9a98a8', '#8a5430', '#2e2a3c', '#d8682e'];
export const SKIN_NAMES = ['Pale', 'Fair', 'Tan', 'Brown', 'Deep'];
export const HAIR_NAMES = ['White', 'Grey', 'Brown', 'Black', 'Red'];

// a hat on its own, scaled up sharp, for the hat buttons; null until the art has loaded
export function hatThumb(kind, school, scale = 2){
  const s = sprite(`wiz_hat_${kind}_${school}`); if (!s) return null;
  const cv = document.createElement('canvas'); cv.width = s.w*scale; cv.height = s.h*scale;
  const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, 0, 0, s.w*scale, s.h*scale);
  cv.className = 'thumb'; cv.setAttribute('aria-hidden', 'true');
  return cv;
}

function dusk(L, W, H, floor){
  const bands = ['#120c30', '#1a1240', '#24184e', '#2e1e58', '#3a2460', '#462a62'], bh = Math.ceil(floor/bands.length);
  bands.forEach((col, i) => {
    L.rect(0, i*bh, W, bh, col);
    if (i) for (let y = i*bh - 2; y < i*bh + 2; y++) for (let x = y & 1; x < W; x += 2) L.rect(x, y, 1, 1, bands[i - 1]);
  });
  let s = 5; const R = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  for (let i = 0; i < W*floor/260; i++) L.rect(R()*W, R()*floor*.7, 1, 1, R() > .85 ? '#fff6c8' : '#8f86c8');
  L.rect(0, floor, W, H - floor, '#140f2c');
  for (let y = floor; y < H; y += 3) for (let x = (y*5) % 7; x < W; x += 7) L.rect(x, y, 1, 1, '#1e1640');
}

// hero: {box, until} shared with the tap handler, box in world units (it uses the stage camera)
export function drawPixelMaker(P, t, look, hero, cx = .5){
  const W = P.w, H = P.h, floor = Math.round(H*.74), x = Math.round(W*cx), L = wizardLook(look), col = LIGHT[L.school];
  P.static.cached(`maker:${W}x${H}`, Lr => {
    dusk(Lr, W, H, floor);
    // the dais: an oval of old stones
    const rx = 30, ry = 7;
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++){
      const v = (xx/rx)**2 + (yy/ry)**2; if (v > 1) continue;
      const stone = ((xx + 40 + (yy & 1)*4) >> 3) + yy*3;
      Lr.rect(x + xx, floor + yy, 1, 1, v > .82 ? '#2a2250' : stone % 3 ? '#4a4070' : '#564a80');
    }
  });
  P.layer.blit(P.static);
  const hop = t < hero.until ? Math.round(Math.abs(Math.sin((hero.until - t)*9))*6) : 0;
  P.lights.push({x, y:floor - 20, r:60, col, a:.18});
  P.lights.push(...drawWizard(P.layer, L, x, floor + 2 - hop, {frame:Math.floor(t*1.5) % 2}));
  // motes drift up in the school's colour
  for (let i = 0; i < 14; i++){
    const ph = (t*.12 + i*.071) % 1, mx = x + Math.round(Math.sin(i*2.3 + t*.7)*34), my = Math.round(floor - ph*floor*.8);
    P.layer.rect(mx, my, 1, 1, `rgb(${col.join(',')})`);
    if (i % 4 === 0) P.lights.push({x:mx, y:my, r:5, col, a:.3*(1 - ph)});
  }
  if (hop) P.lights.push({x, y:floor - 30, r:40, col, a:.4});
  // the burst of sparks: thrown out from the wizard, falling and fading over the hop
  const age = 1.4 - (hero.until - t);
  let sparks = 0;
  if (t < hero.until && !reduce) for (let i = 0; i < 24; i++){
    if (i/24 < age - .5) continue;   // they wink out one by one
    sparks++;
    const a = i*2.4, v = 26 + (i*7) % 22;
    P.layer.rect(x + Math.cos(a)*v*age, floor - 34 + Math.sin(a)*v*age - 12*age + 26*age*age, i % 3 ? 1 : 2, i % 3 ? 1 : 2, i % 4 ? `rgb(${col.join(',')})` : '#fff6d8');
  }
  // where the wizard stands, in world units, for the tap handler
  const k = P.cam, toWorld = (ax, ay) => k ? [(ax*P.scale - k.ox)/k.s, (ay*P.scale - k.oy)/k.s] : [ax, ay];
  const [x0, y0] = toWorld(x - 16, floor - 50), [x1, y1] = toWorld(x + 16, floor + 2);
  hero.box = {x:x0, y:y0, w:x1 - x0, h:y1 - y0};
  window.wbMaker = {look:L, box:hero.box, hop:t < hero.until, sparks};
}
