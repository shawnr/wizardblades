// The dusk behind the card gate, in pixel art: a banded sky going down to a low sun, hills with
// a few far-off towers whose windows are lit, and fireflies. No sprites, so it shows at once.
import { reduce, rng } from './art.js';

const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const SKY = ['#0b0920', '#120e30', '#1b1444', '#281a58', '#3a2266', '#52296c', '#6e3270', '#8e3e70', '#b0506c', '#d06a66', '#ea8c66', '#f8b478'].map(hex);
const HILLS = [['#5a2c64', '#6e3870'], ['#3a2056', '#4a2a62'], ['#241642', '#30204e'], ['#130d28', '#1c1436']].map(p => p.map(hex));   // far to near: body, sunlit lip
const B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map(r => r.map(v => v/16 - .5));
const SUN = [[255, 250, 220], [255, 226, 160]];

const hillY = (i, x, H) => H*(.64 + i*.095) - H*(.05 - i*.006)*Math.sin(x/(58 - i*9) + i*2.1) - H*.022*Math.sin(x/(23 - i*3) + i*4.7);

// paint the still part of the scene; returns the windows that twinkle and the stars
function paint(L, W, H){
  const im = L.x.createImageData(W, H), d = im.data, put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y*W + x)*4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; };
  const sx = Math.round(W*.74), sy = Math.round(H*.57), sr = Math.max(9, Math.round(Math.min(W, H)*.055)), horizon = H*.68;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    // the sky warms toward the horizon, and a little more round the sun
    const near = Math.max(0, 1 - Math.hypot((x - sx)/1.6, y - sy)/(H*.42));
    const v = Math.min(1, y/horizon)**1.25*9.5 + near*2.6 + B4[y & 3][x & 3]*.9;
    const r2 = Math.hypot(x - sx + .5, y - sy + .5);
    put(x, y, r2 < sr*.72 ? SUN[0] : r2 < sr ? SUN[1] : SKY[Math.max(0, Math.min(SKY.length - 1, Math.floor(v)))]);
  }
  const R = rng(11), stars = [], windows = [];
  // long thin clouds, lit from below
  for (let i = 0; i < 9; i++){
    const cx = R()*W, cy = H*(.2 + R()*.36), len = 18 + R()*40, dark = SKY[4 + Math.floor(cy/H*6)], lip = SKY[Math.min(11, 5 + Math.floor(cy/H*6))];
    for (let row = 0; row < 3; row++){ const l = len*[.55, 1, .7][row], o = (R() - .5)*8; for (let x = -l/2; x < l/2; x++) put(Math.round(cx + x + o), Math.round(cy) + row, row === 2 ? lip : dark); }
  }
  for (let i = 0; i < W*H/900; i++){ const s = {x:Math.floor(R()*W), y:Math.floor(R()**1.4*H*.42), p:R()*6, big:R() > .9}; stars.push(s); put(s.x, s.y, s.big ? [255, 246, 200] : [143, 134, 200]); }
  HILLS.forEach(([body, lip], i) => {
    // far towers stand on the two middle ridges, in the ridge's own colour
    if (i === 1 || i === 2) for (let n = 0; n < 2 + W/260; n++){
      const x = Math.round((n + .2 + R()*.6)*W/(2 + Math.floor(W/260))), w = 4 + i + Math.floor(R()*3), h = 16 + i*7 + Math.floor(R()*14), y0 = Math.round(hillY(i, x, H)) + 4;
      for (let y = 0; y < h; y++) for (let k = 0; k < w; k++) put(x + k + (Math.floor(y/7) % 3 === 1 ? 1 : 0), y0 - y, k === w - 1 ? lip : body);
      for (let y = 0; y < w; y++) for (let k = -1; k < w + 1; k++) if (Math.abs(k - (w - 1)/2) <= (w - y)*.6) put(x + k, y0 - h - y, body);
      for (let y = 6; y < h - 2; y += 7) if (R() > .3) windows.push({x:x + 1 + Math.floor(R()*(w - 2)), y:y0 - y, p:R()*6});
    }
    for (let x = 0; x < W; x++){
      let y = Math.round(hillY(i, x, H));
      if (i === 3 && x % 9 < 5) y -= [1, 4, 8, 4, 1][x % 9]*((x*7 >> 3) % 3) >> 1;   // pines along the nearest hill
      for (let yy = y; yy < H; yy++) put(x, yy, yy === y || yy === y + 1 && (x + yy) & 1 ? lip : body);
    }
  });
  L.x.putImageData(im, 0, 0);
  return {stars, windows, sun:{x:sx, y:sy, r:sr}};
}

const R0 = rng(23);
const flies = Array.from({length:16}, () => ({x:R0(), y:R0(), p:R0()*6, s:.3 + R0()*.5}));
let still = null;
export function gateScene(P, now){
  const W = P.w, H = P.h, t = reduce ? 0 : now;
  P.static.cached(`gate:${W}x${H}`, L => { still = paint(L, W, H); });
  P.layer.blit(P.static);
  P.bloomK = .3; P.vignette = .5;
  const {stars, windows, sun} = still;
  for (const s of stars) if (s.big && Math.sin(t*1.7 + s.p) > .2){ P.layer.rect(s.x - 1, s.y, 3, 1, '#b8aee8'); P.layer.rect(s.x, s.y - 1, 1, 3, '#b8aee8'); P.layer.rect(s.x, s.y, 1, 1, '#fff6c8'); }
  P.lights.push({x:sun.x, y:sun.y, r:sun.r*6, col:[255, 160, 110], a:.4});
  for (const w of windows){ P.layer.rect(w.x, w.y, 1, 2, '#ffd36e'); if (P.lights.length < 8) P.lights.push({x:w.x, y:w.y, r:6, col:[255, 190, 110], a:.3 + .08*Math.sin(t*2 + w.p)}); }
  for (const f of flies){
    const b = Math.sin(t*2*f.s + f.p*3); if (b <= 0) continue;
    const x = f.x*W + Math.sin(t*f.s + f.p)*8, y = H*(.74 + f.y*.24) + Math.cos(t*f.s*1.3 + f.p)*4;
    P.layer.rect(x, y, 1, 1, '#eaffb0'); P.lights.push({x, y, r:6, col:[216, 255, 138], a:.55*b});
  }
}
gateScene.zoom = () => 2;
