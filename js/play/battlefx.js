// What magic looks like in a battle (js/play/pixelbattle.js). Each school has a missile and a
// landing of its own, big enough to read on a phone: Fire throws fireballs that burst, Hedge lobs
// seed pods that sprout, Seeing sends stars that open an eye, Trickery deals cards and confetti,
// Weather parks a small thundercloud over them. It keeps the same beat as comic.js's hits(), so the
// sound words land with the flash. Nothing here decides anything.
import { drawMinion } from '../figures.js';
import { reduce } from '../art.js';

const D = (L, x, y, r, c) => { r = Math.max(.6, r); L.x.fillStyle = c; x = Math.round(x); y = Math.round(y); const R = Math.ceil(r); for (let j = -R; j <= R; j++){ const w = Math.floor(Math.sqrt(Math.max(0, r*r - j*j))); if (Math.abs(j) <= r) L.x.fillRect(x - w, y + j, w*2 + 1, 1); } };
const spark = (L, x, y, r, c, core = '#ffffff') => { L.rect(x - r, y, r*2 + 1, 1, c); L.rect(x, y - r, 1, r*2 + 1, c); L.rect(x - 1, y - 1, 3, 3, c); L.rect(x, y, 1, 1, core); };
const star = (L, x, y, r, a, c, line) => {   // a chunky five-pointed star, turned by a
  const X = L.x, pts = k => { X.beginPath(); for (let i = 0; i < 10; i++){ const b = a + i*.6283, q = (i & 1 ? .48 : 1)*k; X.lineTo(Math.round(x + Math.cos(b)*q) + .5, Math.round(y + Math.sin(b)*q) + .5); } X.closePath(); };
  X.fillStyle = line; pts(r + 1.6); X.fill(); X.fillStyle = c; pts(r); X.fill();
};
const TINT = {fire:[255, 150, 60], hedge:[140, 240, 110], seeing:[130, 180, 255], trickery:[255, 130, 220], weather:[150, 240, 255]};
const CONF = ['#ff5a7a', '#ffd84a', '#5ad0ff', '#8aff7a', '#d08aff'];
const out = x => 1 - (1 - x)**3;

// a soft shadow on the grass, so nobody floats
export function shadow(L, x, y, w, h, a = 1){
  L.x.save(); L.x.globalAlpha = .42*a;
  for (let j = -h; j <= h; j++){ const k = Math.round(w*Math.sqrt(1 - (j/(h + 1))**2)); L.rect(x - k, y + j - 1, k*2, 1, '#06081c'); }
  L.x.restore();
}

// the three spells in the air. cyc counts throws; ph is how far this one has got (it lands at .9)
const flights = (t, targets) => [0, 1, 2].map(s => { const cyc = t*1.6 + s/3, n = Math.floor(cyc); return {n, s, ph:cyc - n, now:targets[(n + s) % targets.length], was:targets[(((n - 1 + s) % targets.length) + targets.length) % targets.length]}; });
// who is being hit, and how hard: 1 as it lands, fading to 0
export function landed(t, targets){
  const m = new Map(); if (!targets.length) return m;
  for (const f of flights(t, targets)){
    const age = f.ph >= .9 ? f.ph - .9 : f.ph + .1, tg = f.ph >= .9 ? f.now : f.was;
    if (age < .22) m.set(tg, Math.max(m.get(tg) || 0, 1 - age/.22));
  }
  return m;
}

export function castFx(P, school, targets, sx, sy, t, gy){
  const L = P.layer, col = TINT[school], light = (x, y, r, a) => P.lights.unshift({x, y, r, col, a});
  const over = f => f.y - Math.max(48, (f.top || 0)*1.3) - 6;   // the thundercloud hangs over their heads, never over a face
  const spot = f => [f.x + (f.big ? 26 : 2), f.y - (f.big ? 48 : 18)];
  for (const f of flights(t, targets)){
    // landings first, so the next missile flies over them
    const age = f.ph >= .9 ? f.ph - .9 : f.ph + .1, hit = f.ph >= .9 ? f.now : f.was;
    if (age < .5){ const [x, y] = spot(hit); land(L, school, x, y, hit.y, age/.5, f.n*3 + f.s, light, hit.big ? 1.6 : 1.15, over(hit)); }
    if (f.ph >= .9) continue;
    const u = f.ph/.9, [ex, ey] = spot(f.now), arc = school === 'hedge' ? 44 : 26, at = v => [sx + (ex - sx)*v, sy + (ey - sy)*v - Math.sin(v*Math.PI)*arc];
    if (school === 'weather'){ cloud(L, ex, over(f.now), u, t, light); continue; }
    fly(L, school, at, u, t, f, light);
  }
}

function fly(L, school, at, u, t, f, light){
  const [x, y] = at(u); light(x, y, 20, .6);
  if (school === 'fire'){
    for (let k = 11; k > 0; k--){ const [a, b] = at(Math.max(0, u - k*.022)), w = Math.sin(t*30 + k*2)*1.2; D(L, a, b + w - k*.3, 5.2 - k*.42, k > 8 ? '#6a2030' : k > 5 ? '#c8341e' : k > 2 ? '#ff7a22' : '#ffb53a'); }
    D(L, x, y, 5.4, '#ff7a22'); D(L, x - 1, y, 4, '#ffd04a'); D(L, x - 1, y - 1, 2, '#fffbe0');
  } else if (school === 'hedge'){
    for (let k = 1; k < 8; k++){ const [a, b] = at(Math.max(0, u - k*.04)), s = (k + f.n) & 1; L.rect(a + (s ? 2 : -2), b + k*.6, 3, 2, s ? '#7ae05a' : '#3f9a3e'); L.rect(a + (s ? 3 : -1), b + k*.6 - 1, 1, 1, '#c8ff90'); }
    D(L, x, y, 5.4, '#1e4420'); D(L, x, y, 4.4, '#4fae44'); D(L, x - 1, y - 1, 2.4, '#9cf070');
    for (let k = 0; k < 6; k++){ const a = t*9 + k*1.047; L.rect(x + Math.cos(a)*6, y + Math.sin(a)*6, 2, 2, '#e8ffb0'); }
  } else if (school === 'seeing'){
    for (let k = 1; k < 12; k++){ const [a, b] = at(Math.max(0, u - k*.028)); if (k % 3 === 0) spark(L, a, b + Math.sin(k*2)*3, k < 6 ? 2 : 1, '#8ab8ff'); else L.rect(a, b, k < 6 ? 2 : 1, k < 6 ? 2 : 1, k & 1 ? '#5a80e8' : '#cfe0ff'); }
    star(L, x, y, 6, t*7, '#ffe88a', '#2a3a9a'); D(L, x, y, 1.6, '#ffffff');
  } else {
    for (let k = 1; k < 13; k++){ const [a, b] = at(Math.max(0, u - k*.03)); L.rect(a + Math.sin(k*2.4 + f.n)*3, b + Math.cos(k*1.7 + t*8)*3, 2, k & 1 ? 1 : 2, CONF[(k + f.n) % 5]); }
    // a playing card, turning over as it flies
    const w = Math.abs(Math.cos(t*11 + f.s)), h = 5; const cw = Math.max(1, Math.round(4*w)), face = Math.cos(t*11 + f.s) > 0;
    L.rect(x - cw - 1, y - h - 1, cw*2 + 3, h*2 + 3, '#2a0e3a'); L.rect(x - cw, y - h, cw*2 + 1, h*2 + 1, face ? '#fff8ec' : '#d048b0');
    if (cw > 2) if (face){ L.rect(x - 1, y - 1, 3, 2, '#e8304a'); L.rect(x, y - 2, 1, 5, '#e8304a'); L.rect(x - 3, y - 4, 1, 2, '#e8304a'); L.rect(x + 3, y + 3, 1, 2, '#e8304a'); } else { L.rect(x - 2, y - 3, 5, 7, '#ff9ae0'); L.rect(x - 1, y - 1, 3, 3, '#d048b0'); }
  }
}

// a small thundercloud blows over from your staff's side, swells, and lets go
function cloud(L, x, y, u, t, light){
  const g = out(Math.min(1, u*1.6)), cx = x + (1 - g)*36, r = 3 + g*3.4;
  for (const [dx, dy, k] of [[-9, 2, .8], [9, 2, .85], [-4, -2, 1.05], [4, -3, 1.2], [0, 2, 1]]) D(L, cx + dx*g, y + dy*g, r*k + 1, '#1c2440');
  for (const [dx, dy, k] of [[-9, 2, .8], [9, 2, .85], [-4, -2, 1.05], [4, -3, 1.2], [0, 2, 1]]) D(L, cx + dx*g, y + dy*g, r*k, '#66789c');
  for (const [dx, dy, k] of [[-10, 0, .5], [-5, -4, .7], [3, -6, .8]]) D(L, cx + dx*g, y + dy*g, r*k, '#b8cade');
  for (let i = 0; i < 6; i++){ const ph = (t*2.4 + i/6) % 1; L.rect(cx - 9 + i*3.6 - ph*3, y + 7 + ph*20, 1, 3, '#9adcff'); }
  light(cx, y, 20, .2 + u*.2);
}

function land(L, school, x, y, ground, a, seed, light, big, top = y - 34){
  const e = out(a), fade = a > .6 ? (1 - a)/.4 : 1, r = (9 + e*13)*big, X = L.x; light(x, y, 40*big, .8*(1 - a));
  X.save(); X.globalAlpha *= reduce ? .7*fade : fade;
  if (school === 'weather'){      // the bolt, forked, for the first blink; then splashes where it earthed
    if (a < .55){ cloud(L, x, top, 1, a, light); let bx = x, by = top; const pts = [[bx, by]]; for (let i = 0; i < 6; i++){ bx = x + ((seed*7 + i*13) % 15 - 7)*Math.max(1, (ground - top)/60)*(1 - i/7); by += (ground - top)/6; pts.push([bx, by]); }
      for (const [w, c] of [[5, '#2a6ad0'], [3, '#9af4ff'], [1, '#ffffff']]) for (let i = 1; i < pts.length; i++){ const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let k = 0; k <= n; k++) L.rect(x0 + (x1 - x0)*k/n - (w >> 1), y0 + (y1 - y0)*k/n, w, 1, c); if (i === 3 && w < 5) for (let k = 0; k < 11; k++) L.rect(x1 + k, y1 + k*.9, w, 1, c); } }
    for (let i = 0; i < 9; i++){ const b = i/9*6.283; L.rect(x + Math.cos(b)*r, ground - 1 + Math.sin(b)*r*.28 - Math.sin(a*3.14)*6*(i & 1), 2, 2, i & 1 ? '#e8ffff' : '#6ad0f0'); }
  } else if (school === 'fire'){
    for (let i = 0; i < 9; i++){ const b = i*.698 + seed, d = r*(.55 + (i % 3)*.18); D(L, x + Math.cos(b)*d, y + Math.sin(b)*d*.85 - e*5, (6.4 - a*3.6)*big, a > .5 ? '#8a2a28' : '#e8481e'); }
    for (let i = 0; i < 7; i++){ const b = i*.898 + seed, d = r*.46; D(L, x + Math.cos(b)*d, y + Math.sin(b)*d*.85 - e*4, (5.8 - a*4.6)*big, '#ffa52e'); }
    if (a < .8) D(L, x, y - e*4, (8 - a*7)*big, '#ffd24a'); if (a < .5) D(L, x, y - e*3, (6.5 - a*10)*big, '#fff6c8');
    for (let i = 0; i < 8; i++){ const b = i*.785 + seed*.7; L.rect(x + Math.cos(b)*r*1.35, y + Math.sin(b)*r*1.1 + a*a*14, 2, 2, i & 1 ? '#ffe27a' : '#ff8a3a'); }
  } else if (school === 'hedge'){      // vines shoot up out of the road and curl over; each ends in a flower
    for (let v = 0; v < 3; v++){ const dir = v - 1, h = (18 + (seed + v*5) % 9)*big*out(Math.min(1, a*2)), bx = x + dir*9*big; let px = bx, py = ground;
      for (let k = 0; k <= h; k++){ const q = k/h; px = bx + Math.sin(q*3.4 + v)*3.4*(1 + q) + dir*q*q*8; py = ground - k; L.rect(px - 1, py, 4, 1, '#143a1c'); L.rect(px, py, 2, 1, k % 5 < 3 ? '#58c048' : '#a6f07a'); if (k % 7 === 5){ const s = k % 2 ? 1 : -1; L.rect(px + (s > 0 ? 2 : -4), py - 1, 4, 2, '#3f9a3e'); L.rect(px + (s > 0 ? 3 : -3), py - 2, 2, 1, '#a6f07a'); } }
      const c = ['#ff9ad0', '#ffe06a', '#ffffff'][(v + seed) % 3]; D(L, px + 1, py - 2, 3.6, '#5a1a4a'); for (const [i, j] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) L.rect(px + i, py - 3 + j, 3, 3, c); L.rect(px, py - 3, 2, 2, '#e8902a'); }
    for (let i = 0; i < 7; i++){ const b = i*.898 + seed; L.rect(x + Math.cos(b)*r*1.1, y + Math.sin(b)*r*.8 + a*8, 3, 2, i & 1 ? '#8af06a' : '#3f9a3e'); }
  } else if (school === 'seeing'){      // an eye opens where the star struck, and everyone feels looked at
    const o = Math.sin(Math.min(1, a*1.5)*Math.PI*.5 + (a > .66 ? (a - .66)*4.6 : 0)), w = 13*big, h = Math.max(0, 8*big*o);
    for (let i = -w - 1; i <= w + 1; i++){ const k = Math.sqrt(Math.max(0, 1 - (i/(w + 1.5))**2)), hh = Math.round(h*k*k + .5); L.rect(x + i, y - hh - 1, 1, hh*2 + 3, '#1c2a80'); if (Math.abs(i) <= w - 1 && hh > 0) L.rect(x + i, y - hh, 1, hh*2 + 1, '#f4f8ff'); }
    if (h > 3){ D(L, x, y, h*.72, '#3a6af0'); D(L, x, y, h*.38, '#0c1040'); L.rect(x - 2, y - 3, 2, 2, '#ffffff'); }
    for (let i = 0; i < 8; i++){ const b = i*.785, d = (17 + e*8)*big; spark(L, x + Math.cos(b)*d, y + Math.sin(b)*d*.8, i & 1 ? 1 : 3, i & 1 ? '#8ab8ff' : '#ffe88a'); }
  } else {      // trickery: a puff of pink smoke, and everything up the sleeve
    for (let i = 0; i < 8; i++){ const b = i*.785 + seed, d = r*.62; D(L, x + Math.cos(b)*d, y + Math.sin(b)*d*.8 - e*4, (7.4 - a*3.4)*big, '#a03a98'); }
    for (let i = 0; i < 8; i++){ const b = i*.785 + seed, d = r*.54; D(L, x + Math.cos(b)*d - 1, y + Math.sin(b)*d*.8 - e*4 - 1, (6.6 - a*3.8)*big, i & 1 ? '#ffb0ec' : '#ff78d0'); }
    D(L, x, y - e*4, (8.5 - a*5)*big, '#ff9ae0'); D(L, x - 2, y - e*4 - 2, (6 - a*5)*big, '#fff0fc');
    for (let i = 0; i < 14; i++){ const b = i*.449 + seed, d = r*(.9 + (i % 4)*.18); L.rect(x + Math.cos(b)*d, y + Math.sin(b)*d*.9 + a*a*22 - e*6, i % 3 ? 2 : 3, i % 3 ? 2 : 1, CONF[i % 5]); }
    star(L, x + r*.7, y - r*.7, 4, a*6, '#ffe06a', '#6a1a6a');
  }
  X.restore();
}

// the spell you tapped in the live siege: the same magic, half as big again. q runs 0 to 1 in the air, then past 1 as it lands
export function castTap(P, school, tg, sx, sy, q, t){
  const L = P.layer, light = (x, y, r, a) => P.lights.unshift({x, y, r:r*1.6, col:TINT[school], a}), ex = tg.x + (tg.big ? 20 : 2), ey = tg.y - (tg.big ? 60 : 18), top = tg.y - Math.max(48, (tg.top || 0)*1.3) - 6;
  if (q >= 1){ land(L, school, ex, ey, tg.y, Math.min(1, (q - 1)/.72), 5, light, 2.3, top); return; }
  if (school === 'weather'){ cloud(L, ex, top, q, t, light); return; }
  const at = v => [sx + (ex - sx)*v, sy + (ey - sy)*v - Math.sin(v*Math.PI)*22];
  for (const d of [0, .05]) fly(L, school, v => { const [a, b] = at(Math.max(0, v - d)); return [a, b + (d ? 7 : -3)]; }, q, t, {n:1, s:d ? 1 : 0}, light);
}

// the Arsenal joins in: blades fly point first and spinning, brooms and carpets swoop with a mote aboard
export function flingGear(P, gear, icon, targets, sx, sy, t){
  const L = P.layer;
  gear.forEach((key, gi) => {
    const im = icon(key); if (!im.complete || !im.naturalWidth) return;
    const ride = key === 'broom' || key === 'carpet', turn = ride ? 0 : Math.round(t*16 + gi*3)*(Math.PI/4);
    for (let s = 0; s < 2; s++){
      const ph = (t*(ride ? .8 : 1.1) + s/2 + gi/4) % 1, tg = targets[(gi + s) % targets.length], ex = tg.x, ey = tg.y - (tg.big ? 36 : 12);
      const at = v => [sx + (ex - sx)*v, sy + (ey - sy)*v - Math.sin(v*Math.PI)*(ride ? 46 : 30)], [x, y] = at(ph);
      for (let k = 1; k < 6; k++){ const [a, b] = at(Math.max(0, ph - k*.03)); L.x.globalAlpha = .7 - k*.12; L.rect(a - 1, b + (k & 1 ? 2 : -2), 4, 1, ride ? '#ffe6a0' : '#dff0ff'); }
      L.x.globalAlpha = 1; L.x.save(); L.x.imageSmoothingEnabled = false; L.x.translate(Math.round(x), Math.round(y)); L.x.rotate(turn); L.x.drawImage(im, -7, -7); L.x.restore();
      if (ride) drawMinion(L, s + gi, Math.round(x), Math.round(y) + 1, {frame:Math.floor(t*8) % 3, flip:true});
      P.lights.push({x, y, r:8, col:[255, 230, 170], a:.3});
    }
  });
}
