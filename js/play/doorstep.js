// The scene behind the pages a visitor meets before they have a tower: the night sky and hills of the
// tower screen, an empty plot with scaffolding waiting, and three wizards (Welcome) or a crow (Crow post).
import { Layer, loadAtlas, needSheet, sprite, lights } from '../pixel.js';
import { drawWizard, blinks, LOOK, SCHOOLS } from '../figures.js';
import { light } from '../daylight.js';
import { sky } from './pixeltower.js';

const HOUR = 21.4*60, reduce = matchMedia('(prefers-reduced-motion: reduce)');
const HILLS = [['#2b2a66', 30, .021, 9], ['#22305c', 18, .034, 6], ['#1c3a4c', 8, .05, 4]];
const pick = (a, n) => a[n % a.length];

export function doorstep(el, {crow = false} = {}){
  const cv = document.createElement('canvas'); cv.className = 'doorstep'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  let back = null, L = null, k = 3, ground = 0, seen = '', last = 0;
  const seed = Math.floor(Math.random()*997);
  const looks = [0, 1, 2].map(i => ({school:pick(SCHOOLS, seed + i*2), hat:pick(LOOK.hat, seed*3 + i), beard:pick(LOOK.beard, seed + i*3), robe:pick(LOOK.robe, seed + i), staff:pick(LOOK.staff, seed*2 + i), skin:(seed + i*2) % 5, hair:(seed*3 + i) % 5}));
  function build(){
    const w = innerWidth, h = innerHeight, d = Math.max(1, devicePixelRatio || 1); k = Math.max(2, Math.round((w < 700 ? 2 : 3)*d));
    const W = Math.ceil(w*d/k), H = Math.ceil(h*d/k); ground = H - 26;
    cv.width = Math.round(w*d); cv.height = Math.round(h*d);
    back = new Layer(W, H); L = new Layer(W, H);
    sky(back, W, H, ground, light(HOUR));
    HILLS.forEach(([col, up, f, a], i) => { for (let x = 0; x < W; x++){ const y = Math.round(ground - up - Math.sin(x*f + i*2)*a - Math.sin(x*f*2.7 + i)*a*.4); back.rect(x, y, 1, H - y, col); if ((x*7 + i*3) % 11 < 2) back.rect(x, y - 1, 1, 1, col); } });
    back.rect(0, ground, W, H - ground, '#24523a'); back.rect(0, ground, W, 1, '#4f9a54'); back.rect(0, ground + 1, W, 2, '#357046');
    for (let i = 0; i < W/3; i++){ const x = (i*37 + 11) % W, y = ground + 4 + (i*53) % 20; back.rect(x, y, 2, 1, i % 3 ? '#1c4432' : '#38764a'); if (i % 9 === 0) back.rect(x, y - 1, 1, 1, pick(['#ffd36e', '#e07aff', '#efe8ff'], i)); }
    for (let x = 0; x < W; x += 3) if ((x*13) % 7 < 4) back.rect(x, ground - 1 - (x*5) % 2, 1, 2, '#4f9a54');
  }
  // everyone stands on the grass where the card leaves room for them
  function draw(now){
    const t = reduce.matches ? 2 : now/1000, W = L.w, d = Math.max(1, devicePixelRatio || 1), c = cv.getContext('2d'), glow = [];
    L.x.clearRect(0, 0, W, L.h); L.x.drawImage(back.cv, 0, 0);
    if (crow){
      const r = el.getBoundingClientRect(), x = Math.round((r.right*d)/k - 34), y = Math.round(r.top*d/k) + 2;
      L.spr('pr_crow_' + (Math.sin(t*1.3) > .8 ? 1 : 0), x, y, {flip:true});
    } else {
      const m = W >> 1, gy = ground + 9, wide = W > 300, at = wide ? [m - 74, m + 66, m + 112] : [m - 58, m + 34, m + 72];
      L.spr('scaffold', wide ? m - 4 : m - 12, ground + 3);
      looks.forEach((look, i) => glow.push(...drawWizard(L, look, at[i], gy + (i & 1)*3, {frame:reduce.matches ? 0 : Math.floor(t*1.6 + i*.7) & 1, flip:i > 0, mood:blinks(t, i)})));
    }
    c.imageSmoothingEnabled = false; c.drawImage(L.cv, 0, 0, L.w*k, L.h*k); lights(c, glow, k);
  }
  function tick(now){
    const on = el.getClientRects().length > 0; cv.hidden = !on;
    // off screen (most of the time, once you have a tower): look in now and then, and hold no full-screen picture
    if (!on){ if (seen){ seen = ''; cv.width = cv.height = 0; back = L = null; } setTimeout(() => requestAnimationFrame(tick), 250); return; }
    requestAnimationFrame(tick);
    if (document.hidden || now - last < 120) return;
    const size = `${innerWidth}x${innerHeight}x${devicePixelRatio}`; if (size !== seen){ seen = size; build(); }
    last = now; draw(now);
  }
  loadAtlas().then(() => crow ? needSheet(sprite('pr_crow_0').s) : null).then(() => requestAnimationFrame(tick)).catch(() => {});
}
