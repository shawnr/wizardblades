// The inside of a floor (floor view): a back wall in the floor's own material, lit blocks and
// seams, a floor with depth, and wall dressing that tells you what the room is for (pans and
// herbs in a kitchen, shelves of books in a library, star charts in an observatory...).
// Colours slide toward violet in the shadows and warm cream in the lights, like the characters
// (tools/art/hs.py). Drawn once per room into a Pix; js/play/pixelfloor.js caches it.
import { Pix, q, RAMPS, STYLE, WARM, archWindow, hsramp } from './hodge.js';
import { SETS } from './roomset.js';

const INK = [22, 12, 30];
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const R = {};
const ramp = hex => R[hex] || (R[hex] = hsramp(hex));

// value noise, so walls are not flat
const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
function vn(x, y, sc, s){
  const gx = x/sc, gy = y/sc, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0, u = fx*fx*(3 - 2*fx), v = fy*fy*(3 - 2*fy);
  const a = hv(x0, y0, s), b = hv(x0 + 1, y0, s), c = hv(x0, y0 + 1, s), d = hv(x0 + 1, y0 + 1, s);
  return a + (b - a)*u + (c - a)*v + (a - b - c + d)*u*v;
}
function rand(seed){ let s = seed >>> 0 || 1; return () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296; }

// the back wall by the floor's material: block size, colour, mortar
const WALLS = {
  square: {hex:'#5e5870', bw:12, bh:6},
  round: {hex:'#6a5048', bw:12, bh:6},
  octagon: {hex:'#56604c', bw:10, bh:7},
  brick: {hex:'#8a3e2a', bw:8, bh:4},
  timber: {hex:'#a89878', plaster:true},
  planks: {hex:'#7a4a24', boards:true},
};
// what each kind of room has on its walls and floor
const DRESS = {
  hearth: {deco:['hats', 'frames', 'clock'], rug:'#9a3a3a', floor:'flag'},
  kitchen: {deco:['pans', 'herbs', 'jars', 'plates'], rug:'#9a3a3a', floor:'flag'},
  library: {deco:['books', 'books', 'books'], rug:'#3a4a8a', floor:'boards'},
  garden: {deco:['plants', 'herbs', 'plants'], floor:'earth'},
  observatory: {deco:['charts', 'moons', 'charts'], rug:'#2a3a7a', floor:'boards'},
  forge: {deco:['tools', 'weapons', 'shields'], floor:'flag'},
  mirrors: {deco:['mirror', 'mirror', 'mirror'], rug:'#7a2e58', floor:'tile'},
  rooftop: {deco:['lanterns', 'plants'], floor:'boards'},
  hall: {deco:['banners', 'shields', 'banners'], rug:'#8a2a2a', floor:'flag'},
  workshop: {deco:['tools', 'pipes', 'frames'], floor:'boards'},
  bathhouse: {deco:['pipes', 'towels'], floor:'tile'},
  armory: {deco:['weapons', 'shields', 'weapons'], floor:'flag'},
  scriptorium: {deco:['scrolls', 'books', 'scrolls'], rug:'#5a3a6a', floor:'boards'},
  belfry: {deco:['ropes', 'clock'], floor:'boards'},
  alchemy: {deco:['jars', 'herbs', 'jars'], floor:'tile'},
  dormitory: {deco:['frames', 'hats', 'lanterns'], rug:'#4a6a3a', floor:'boards'},
  menagerie: {deco:['cages', 'plants', 'cages'], floor:'earth'},
  music: {deco:['lutes', 'frames', 'lutes'], rug:'#7a2e58', floor:'boards'},
  tearoom: {deco:['plates', 'jars', 'frames'], rug:'#8a5a2a', floor:'boards'},
  nooks: {deco:['books', 'lanterns', 'frames'], rug:'#5a3a6a', floor:'boards'},
  gameroom: {deco:['board', 'frames', 'board'], rug:'#2a6a4a', floor:'boards'},
  sauna: {deco:['towels', 'pipes'], floor:'boards'},
  gym: {deco:['weapons', 'banners', 'clock'], floor:'boards'},
  laundry: {deco:['towels', 'towels', 'pipes'], floor:'tile'},
  pantry: {deco:['jars', 'herbs', 'jars'], floor:'flag'},
  jokeshop: {deco:['masks', 'banners', 'masks'], rug:'#7a3a8a', floor:'tile'},
  lostfound: {deco:['hats', 'frames', 'clock'], floor:'boards'},
  gallery: {deco:['frames', 'frames', 'frames'], rug:'#8a2a2a', floor:'flag'},
  ballroom: {deco:['banners', 'mirror', 'lanterns'], rug:'#8a2a5a', floor:'tile'},
  hatroom: {deco:['hats', 'hats', 'mirror'], rug:'#5a3a6a', floor:'boards'},
  trophy: {deco:['cups', 'shields', 'cups'], rug:'#8a2a2a', floor:'flag'},
  rookery: {deco:['perches', 'perches'], floor:'boards'},
  maze: {deco:['map', 'plants'], floor:'earth'},
};
const FLOORS = {flag:'#6e5e54', boards:'#8a5a32', tile:'#6a6a8a', earth:'#5a4a2a'};
const BRIGHT = ['#c86a3a', '#4a8a5a', '#d8c070', '#6a7ab8', '#b85a8a', '#e8e0d0', '#5ab0a8', '#c84a4a'];

// ------------------------------------------------------------------ wall dressing
// each piece: its width, and draw(p, x, top, h, r) with x its left edge, top the beam's
// underside, h the height of the wall band it may use. r is the room's random source.
const box = (p, x0, y0, x1, y1, rp, lit = true) => {   // a lit block with a dark outline
  p.rect(x0, y0, x1, y1, INK);
  p.fill(x0 + 1, y0 + 1, x1, y1, (x, y) => q(rp, (lit ? .78 : .55) - (x - x0)/(x1 - x0 + 1)*.4 - (y - y0)/(y1 - y0 + 1)*.15, x, y, .3));
};
const shelf = (p, x0, x1, y) => {
  const w = ramp('#6e4426'); p.rect(x0, y, x1, y + 1, w[2]); p.line(x0, y, x1, y, w[3]); p.line(x0, y + 2, x1, y + 2, w[0]);
  p.line(x0 + 2, y + 3, x0 + 3, y + 5, w[1]); p.line(x1 - 2, y + 3, x1 - 3, y + 5, w[1]);
};
const PIECES = {
  pans: {hang:true, w:30, draw(p, x, top, h, r){ const cu = ramp('#c8743a');
    for (const [dx, rr] of [[4, 4], [15, 5], [26, 3]]){ const cx = x + dx; p.line(cx, top, cx, top + 3, INK); p.line(cx, top + 3, cx, top + 6, cu[1]);
      p.ellipse(cx - rr, top + 7, cx + rr, top + 7 + rr*2, cu[0]); p.ellipse(cx - rr + 1, top + 8, cx + rr - 1, top + 6 + rr*2, cu[2]); p.set(cx - (rr >> 1), top + 9, cu[4]); p.set(cx - (rr >> 1) + 1, top + 9, cu[3]); } }},
  herbs: {hang:true, w:16, draw(p, x, top){ const g = ramp('#6a9a3a');
    for (let i = 0; i < 3; i++){ const cx = x + 3 + i*5; p.line(cx, top, cx, top + 3, [90, 70, 40]);
      for (let k = 0; k < 7; k++){ const hw = Math.round(2.5 - Math.abs(k - 3)*.6); p.line(cx - hw, top + 4 + k, cx + hw, top + 4 + k, g[k < 3 ? 3 : 2]); } p.line(cx - 1, top + 9, cx, top + 10, g[1]); } }},
  jars: {w:40, draw(p, x, top, h, r){ const y = top + Math.round(h*.45); shelf(p, x, x + 39, y);
    for (let i = 0, xx = x + 2; xx < x + 36; i++){ const c = ramp(BRIGHT[Math.floor(r()*BRIGHT.length)]), jh = 4 + Math.floor(r()*4), jw = 3 + (i % 2);
      p.rect(xx, y - jh, xx + jw, y - 1, c[2]); p.line(xx, y - jh, xx, y - 1, c[3]); p.line(xx + jw, y - jh + 1, xx + jw, y - 1, c[1]); p.rect(xx, y - jh - 1, xx + jw, y - jh - 1, c[0]); xx += jw + 2; } }},
  plates: {w:36, draw(p, x, top, h){ const y = top + Math.round(h*.5); shelf(p, x, x + 35, y); const c = ramp('#e6e0d4');
    for (let xx = x + 2; xx < x + 32; xx += 7){ p.ellipse(xx, y - 6, xx + 5, y - 1, c[1]); p.ellipse(xx + 1, y - 5, xx + 4, y - 2, c[3]); p.set(xx + 2, y - 4, c[4]); } }},
  books: {w:40, draw(p, x, top, h, r){ const w = ramp('#5a3820');
    box(p, x, top + 2, x + 39, top + h, w, false);
    const rows = Math.max(1, Math.floor((h - 4)/11));
    for (let k = 0; k < rows; k++){ const y = top + 3 + k*11 + 10; p.line(x + 1, y, x + 38, y, w[3]); p.line(x + 1, y + 1, x + 38, y + 1, w[0]);
      for (let xx = x + 2; xx < x + 37;){ const c = ramp(BRIGHT[Math.floor(r()*BRIGHT.length)]), bw = 2 + Math.floor(r()*2), bh = 6 + Math.floor(r()*3);
        if (r() < .12){ xx += 3; continue; }
        p.rect(xx, y - bh, xx + bw - 1, y - 1, c[2]); p.line(xx, y - bh, xx, y - 1, c[3]); p.set(xx + (bw >> 1), y - bh + 2, c[4]); xx += bw; } } }},
  scrolls: {w:30, draw(p, x, top, h){ const y = top + Math.round(h*.5); shelf(p, x, x + 29, y); const c = ramp('#e6d6a8');
    for (let i = 0; i < 6; i++){ const xx = x + 2 + i*4 + (i % 2), yy = y - 3 - (i % 3)*2; p.ellipse(xx, yy, xx + 3, yy + 3, c[1]); p.ellipse(xx + 1, yy + 1, xx + 2, yy + 2, c[3]); } }},
  hats: {w:30, draw(p, x, top, h){ const y = top + Math.round(h*.35), w = ramp('#6e4426'); p.rect(x, y, x + 29, y + 1, w[2]);
    ['#7a44b4', '#3e9a4a', '#c8343a'].forEach((hx, i) => { const c = ramp(hx), cx = x + 5 + i*10; p.set(cx, y + 2, INK);
      p.rect(cx - 4, y + 9, cx + 4, y + 10, c[1]); for (let k = 0; k < 7; k++){ const hw = Math.max(0, 3 - (k >> 1)); p.line(cx - hw, y + 8 - k, cx + hw, y + 8 - k, c[k < 2 ? 1 : 2]); } p.set(cx - 1, y + 5, c[4]); }); }},
  frames: {w:30, draw(p, x, top, h, r){ const g = RAMPS.gold;
    for (const [dx, fw, fh, dy] of [[0, 13, 10, 4], [17, 11, 14, 2]]){ const x0 = x + dx, y0 = top + dy + Math.round(h*.12);
      p.rect(x0, y0, x0 + fw, y0 + fh, g[1]); p.line(x0, y0, x0 + fw, y0, g[3]); p.line(x0, y0, x0, y0 + fh, g[3]);
      const sky = ramp(BRIGHT[Math.floor(r()*BRIGHT.length)]);
      p.fill(x0 + 2, y0 + 2, x0 + fw - 1, y0 + fh - 1, (xx, yy) => q(sky, .8 - (yy - y0)/fh*.6, xx, yy, .5));
      p.ellipse(x0 + 3, y0 + fh - 5, x0 + fw - 3, y0 + fh + 2, ramp('#4a7a3a')[1]); } }},
  clock: {w:12, draw(p, x, top, h){ const y = top + Math.round(h*.18), w = ramp('#6e4426'), f = ramp('#efe4c8');
    p.rect(x + 2, y, x + 9, y + 20, w[1]); p.line(x + 2, y, x + 2, y + 20, w[3]); p.ellipse(x + 2, y + 1, x + 9, y + 8, f[3]);
    p.line(x + 5, y + 4, x + 5, y + 2, INK); p.line(x + 5, y + 4, x + 7, y + 4, INK); p.rect(x + 5, y + 11, x + 6, y + 16, RAMPS.gold[2]); }},
  charts: {w:26, draw(p, x, top, h){ const y = top + Math.round(h*.1), c = ramp('#1a2a5a');
    p.rect(x, y, x + 25, y + 18, ramp('#e6d6a8')[1]); p.fill(x + 1, y + 1, x + 25, y + 18, (xx, yy) => q(c, .35 + .15*Math.sin(xx*.3), xx, yy, .4));
    p.ellipse(x + 4, y + 3, x + 21, y + 16, c[3], true);
    for (const [sx, sy] of [[6, 5], [11, 8], [17, 4], [20, 12], [9, 13], [14, 14]]) p.set(x + sx, y + sy, [255, 240, 190]);
    p.line(x + 6, y + 5, x + 11, y + 8, c[4]); p.line(x + 11, y + 8, x + 17, y + 4, c[4]); }},
  moons: {w:24, draw(p, x, top, h){ const y = top + Math.round(h*.3), m = ramp('#e8dcb0');
    for (let i = 0; i < 4; i++){ const cx = x + 3 + i*6; p.ellipse(cx - 2, y - 2, cx + 2, y + 2, m[3]); if (i < 3) p.ellipse(cx - 2 + i, y - 2, cx + 2 + i, y + 2, [24, 20, 48]); } }},
  tools: {w:28, draw(p, x, top, h){ const y = top + Math.round(h*.25), w = ramp('#6e4426'), m = RAMPS.metal;
    p.rect(x, y, x + 27, y + 16, w[1]); p.fill(x + 1, y + 1, x + 27, y + 16, (xx, yy) => (xx + yy) % 4 === 0 ? w[0] : w[2]);
    p.line(x + 5, y + 3, x + 5, y + 13, w[3]); p.rect(x + 3, y + 2, x + 7, y + 4, m[2]);          // hammer
    p.line(x + 13, y + 3, x + 13, y + 13, m[3]); p.rect(x + 12, y + 11, x + 14, y + 14, w[3]);  // chisel
    p.ellipse(x + 18, y + 3, x + 24, y + 9, m[2], true); p.line(x + 21, y + 9, x + 21, y + 14, w[3]); }},   // tongs
  weapons: {w:26, draw(p, x, top, h){ const y = top + Math.round(h*.15), m = RAMPS.metal, g = RAMPS.gold;
    p.line(x + 2, y + 2, x + 22, y + 20, m[3]); p.line(x + 3, y + 2, x + 23, y + 20, m[1]);
    p.line(x + 22, y + 2, x + 2, y + 20, m[3]); p.line(x + 23, y + 2, x + 3, y + 20, m[1]);
    p.line(x + 17, y + 13, x + 21, y + 17, g[2]); p.line(x + 3, y + 17, x + 7, y + 13, g[2]);
    p.ellipse(x + 8, y + 6, x + 17, y + 16, ramp('#3a62c8')[1]); p.ellipse(x + 10, y + 8, x + 15, y + 14, ramp('#3a62c8')[3]); p.set(x + 12, y + 11, g[4]); }},
  shields: {w:24, draw(p, x, top, h){ const y = top + Math.round(h*.2);
    ['#c8343a', '#3e9a4a'].forEach((hx, i) => { const c = ramp(hx), x0 = x + i*12;
      p.fill(x0, y, x0 + 10, y + 13, (xx, yy) => { const k = (yy - y)/13, half = 5 - Math.max(0, k - .5)*9; return Math.abs(xx - x0 - 5) <= half ? (Math.abs(xx - x0 - 5) >= half - 1 || yy === y ? RAMPS.gold[2] : q(c, .75 - (xx - x0)/12*.5, xx, yy)) : null; });
      p.line(x0 + 5, y + 2, x0 + 5, y + 10, RAMPS.gold[3]); }); }},
  banners: {w:14, draw(p, x, top, h, r){ const c = ramp(BRIGHT[Math.floor(r()*BRIGHT.length)]), bh = Math.round(h*.6);
    p.line(x, top + 1, x + 13, top + 1, RAMPS.wood[3]);
    p.fill(x + 1, top + 2, x + 13, top + bh + 4, (xx, yy) => { const notch = yy > top + bh && Math.abs(xx - x - 7) < (yy - top - bh)*1.3; return notch ? null : q(c, .8 - (xx - x)/14*.55, xx, yy, .4); });
    p.ellipse(x + 4, top + 6, x + 10, top + 12, RAMPS.gold[2], true); }},
  mirror: {w:14, draw(p, x, top, h){ const y = top + Math.round(h*.12), g = RAMPS.gold, s = ramp('#9ab0d8');
    p.ellipse(x, y, x + 13, y + 20, g[2]); p.ellipse(x + 2, y + 2, x + 11, y + 18, s[2]);
    p.line(x + 4, y + 6, x + 7, y + 3, s[4]); p.line(x + 4, y + 9, x + 9, y + 4, s[3]); }},
  pipes: {w:44, draw(p, x, top, h){ const cu = ramp('#c8743a'), y = top + Math.round(h*.3);
    p.rect(x, y, x + 43, y + 2, cu[2]); p.line(x, y, x + 43, y, cu[4]); p.line(x, y + 2, x + 43, y + 2, cu[0]);
    p.rect(x + 30, y, x + 32, y + h, cu[2]); p.line(x + 30, y, x + 30, y + h, cu[4]);
    for (const xx of [x + 8, x + 22]){ p.rect(xx, y - 1, xx + 2, y + 3, cu[1]); }
    p.ellipse(x + 12, y - 5, x + 18, y + 1, RAMPS.metal[2]); p.line(x + 15, y - 6, x + 15, y - 5, INK); }},
  towels: {hang:true, w:40, draw(p, x, top){ const y = top + 4; p.line(x, y, x + 39, y + 2, [200, 190, 160]);
    for (let i = 0; i < 4; i++){ const c = ramp(BRIGHT[(i*3) % BRIGHT.length]), x0 = x + 2 + i*10, yy = y + Math.round(i*.5) + 1;
      p.fill(x0, yy, x0 + 7, yy + 9 + (i % 2)*2, (xx, y2) => q(c, .8 - (xx - x0)/8*.45, xx, y2, .4)); p.line(x0, yy + 7, x0 + 6, yy + 7, c[4]); } }},
  plants: {hang:true, w:24, draw(p, x, top, h){ const g = ramp('#4a9a44'), pot = ramp('#b8643a');
    for (const [dx, dy] of [[4, 0], [16, 6]]){ const cx = x + dx, y = top + dy; p.line(cx, top, cx, y + 4, [90, 70, 40]);
      p.rect(cx - 3, y + 5, cx + 3, y + 9, pot[2]); p.line(cx - 3, y + 5, cx + 3, y + 5, pot[4]);
      for (let k = 0; k < 6; k++){ p.set(cx - 4 + k*1.6, y + 10 + (k % 3), g[2 + (k % 2)]); p.set(cx - 3 + k*1.4, y + 12 + (k % 2)*2, g[1]); } } }},
  lanterns: {hang:true, w:20, draw(p, x, top){ for (const [dx, dy] of [[4, 4], [15, 8]]){ const cx = x + dx, y = top + dy;
    p.line(cx, top, cx, y, INK); p.rect(cx - 2, y + 1, cx + 2, y + 6, RAMPS.metal[1]); p.rect(cx - 1, y + 2, cx + 1, y + 5, [255, 210, 120]); p.set(cx, y + 3, [255, 246, 200]); } },
    light:[[4, 8], [15, 12]]},
  cages: {hang:true, w:14, draw(p, x, top){ const y = top + 6, g = RAMPS.gold; p.line(x + 6, top, x + 6, y, INK);
    p.ellipse(x + 1, y, x + 12, y + 8, g[2], true); p.fill(x + 1, y + 4, x + 13, y + 14, (xx, yy) => (xx - x) % 3 === 1 || yy === y + 13 ? g[2] : null);
    p.rect(x + 5, y + 8, x + 8, y + 11, ramp('#e8c040')[3]); p.set(x + 8, y + 9, INK); p.set(x + 9, y + 10, [240, 140, 40]); }},
  perches: {w:26, draw(p, x, top, h){ const y = top + Math.round(h*.35), w = ramp('#6e4426'), o = ramp('#a07a4a');
    p.rect(x, y, x + 25, y + 1, w[3]);
    for (const dx of [4, 17]){ const cx = x + dx; p.ellipse(cx - 3, y - 8, cx + 3, y - 1, o[2]); p.ellipse(cx - 3, y - 11, cx + 3, y - 6, o[3]);
      p.set(cx - 1, y - 9, [255, 220, 120]); p.set(cx + 1, y - 9, [255, 220, 120]); p.set(cx, y - 8, [220, 150, 40]); } }},
  lutes: {w:20, draw(p, x, top, h){ const y = top + Math.round(h*.15), w = ramp('#b87a3a');
    p.line(x + 10, y, x + 10, y + 8, w[1]); p.ellipse(x + 5, y + 8, x + 15, y + 20, w[2]); p.ellipse(x + 6, y + 9, x + 10, y + 14, w[4]);
    p.ellipse(x + 9, y + 13, x + 11, y + 15, INK); p.rect(x + 8, y - 2, x + 12, y, w[0]); }},
  board: {w:16, draw(p, x, top, h){ const y = top + Math.round(h*.2), c = ramp('#c8343a'), cr = ramp('#efe4c8');
    for (let k = 0; k < 4; k++) p.ellipse(x + k*2, y + k*2, x + 15 - k*2, y + 15 - k*2, k % 2 ? cr[3] : c[2]); p.set(x + 7, y + 7, INK);
    p.line(x + 11, y + 4, x + 14, y + 1, RAMPS.wood[3]); }},
  masks: {w:26, draw(p, x, top, h){ const y = top + Math.round(h*.2);
    [['#e8c040', 1], ['#5ab0a8', -1]].forEach(([hx, mood], i) => { const c = ramp(hx), x0 = x + i*13;
      p.ellipse(x0, y, x0 + 11, y + 13, c[2]); p.ellipse(x0 + 1, y + 1, x0 + 6, y + 8, c[3]);
      p.rect(x0 + 3, y + 4, x0 + 4, y + 5, INK); p.rect(x0 + 7, y + 4, x0 + 8, y + 5, INK);
      for (let k = 0; k < 5; k++) p.set(x0 + 3 + k, y + 9 + (mood > 0 ? (k === 0 || k === 4 ? -1 : 0) : (k === 0 || k === 4 ? 0 : -1)), INK); }); }},
  cups: {w:30, draw(p, x, top, h){ const y = top + Math.round(h*.5), g = RAMPS.gold; shelf(p, x, x + 29, y);
    for (const [dx, s] of [[3, 3], [13, 4], [23, 3]]){ const cx = x + dx; p.ellipse(cx - s, y - 5 - s*2, cx + s, y - 5, g[2]); p.ellipse(cx - s + 1, y - 4 - s*2, cx, y - 6, g[4]);
      p.rect(cx - 1, y - 5, cx + 1, y - 2, g[1]); p.rect(cx - 2, y - 1, cx + 2, y - 1, g[1]); } }},
  ropes: {hang:true, w:16, draw(p, x, top, h){ const c = ramp('#c8a86a'); for (const dx of [4, 11]){ p.line(x + dx, top, x + dx, top + h + 6, c[2]); p.line(x + dx + 1, top, x + dx + 1, top + h + 6, c[1]);
    p.ellipse(x + dx - 2, top + h + 4, x + dx + 3, top + h + 10, c[3]); } }},
  map: {w:30, draw(p, x, top, h){ const y = top + Math.round(h*.12), pa = ramp('#e6d6a8'), g = ramp('#4a9a44');
    p.rect(x, y, x + 29, y + 20, pa[2]); p.line(x, y, x + 29, y, pa[4]); p.rect(x - 1, y - 1, x + 30, y, RAMPS.wood[2]); p.rect(x - 1, y + 20, x + 30, y + 21, RAMPS.wood[2]);
    for (let k = 0; k < 5; k++){ p.line(x + 3 + k*5, y + 3, x + 3 + k*5, y + 16 - (k % 2)*6, g[1]); p.line(x + 3, y + 3 + k*3, x + 24 - (k % 2)*8, y + 3 + k*3, g[1]); }
    p.set(x + 25, y + 17, [220, 60, 60]); p.set(x + 26, y + 17, [220, 60, 60]); }},
};

// ------------------------------------------------------------------ the room
// tod: the time of day (js/daylight.js light()); the window and the rooftop's open sky follow it.
// Left out, it is night, as it always was.
const NIGHT = {sky:[[10, 8, 38], [17, 13, 54], [26, 20, 72], [37, 26, 88], [51, 32, 95]], stars:1, sun:null, moon:.5};
const skyAt = (D, k) => { const b = D.sky, f = Math.max(0, Math.min(.999, k))*(b.length - 1), i = Math.floor(f), t = f - i;
  return b[i].map((v, j) => Math.round(v + (b[Math.min(b.length - 1, i + 1)][j] - v)*t)); };
// the beam, the posts and the soft corners every room shares
function frameRoom(p, w, h, floorY){
  const tim = ramp('#6e4426');
  p.rect(0, 0, w, 4, tim[1]); p.line(0, 1, w, 1, tim[3]); p.line(0, 4, w, 4, tim[0]); p.line(0, 5, w, 5, INK);
  for (const bx of [0, w - 6]){ p.rect(bx, 0, bx + 5, floorY, tim[1]); p.line(bx + 1, 0, bx + 1, floorY, tim[3]); p.line(bx + 5, 0, bx + 5, floorY, tim[0]); }
  p.fill(0, 0, w, h, (x, y) => { const i = (y*w + x)*4, k = 1 - .26*Math.min(1, ((x - w/2)/(w/2))**4*.7 + ((y - h*.5)/(h*.62))**4); p.d[i] *= k; p.d[i + 1] *= k; p.d[i + 2] *= k; return null; });
}
export function drawRoom(kind, w, h, floorY, seed = 1, tod = NIGHT){
  const S = STYLE[kind] || STYLE.hearth, D = DRESS[kind] || DRESS.hearth, mat = S.mat, W0 = WALLS[mat] || WALLS.square;
  const set = SETS[kind];
  if (set){
    // a set needs some height to stand up in; in a short room (the panel is up on a phone) you see its lower part
    const tall = Math.max(h, 200), cut = tall - h, g = {w, h:tall, floorY:floorY + cut, tod, sky:k => skyAt(tod, k)}, P = new Pix(w, tall);
    // open air: which pixels look outdoors once everything is painted, so the season's weather can pass behind the room
    const seen = new Map(); g.open = (x0, y0, x1, y1, inside) => { for (let y = Math.max(0, Math.ceil(y0)); y < Math.min(P.h, y1); y++) for (let x = Math.max(0, Math.ceil(x0)); x < Math.min(w, x1); x++) if (inside(x, y)) seen.set(y*w + x, P.get(x, y).slice(0, 3).join()); };
    P.rect(0, g.floorY - 4, w - 1, g.floorY, [26, 14, 32]);
    const lights = set.build(P, g).map(l => ({...l, y:l.y - cut})), props = set.props(g).map(s => ({...s, y:s.y - cut, ...(s.hang == null ? {} : {hang:s.hang - cut})})), p = new Pix(w, h), air = [];
    for (const [i, c] of seen) if (i >= cut*w && P.get(i % w, i/w | 0).slice(0, 3).join() === c) air.push(i - cut*w);
    p.d.set(P.d.subarray(cut*w*4)); frameRoom(p, w, h, floorY);
    return {pix:p, lights, props, air, window:{x:w >> 1, y:floorY >> 1}};
  }
  const p = new Pix(w, h), r = rand(seed), wr = ramp(W0.hex), mortar = hsramp(W0.hex, 4, .95, .05).slice(0, 2);
  const light = (x, y) => .55 + .25*vn(x, y, 18, seed & 255) - .35*Math.abs(x - w/2)/(w/2)*Math.abs(x - w/2)/(w/2) - .15*(1 - y/floorY);
  // the back wall
  if (W0.plaster){
    const tim = ramp('#4a2c18');
    p.fill(0, 0, w, floorY, (x, y) => {
      const bay = x % 26;
      if (bay < 3) return q(tim, .3 + light(x, y)*.7 + (bay === 0 ? .2 : 0), x, y, .3);
      const brace = Math.abs((bay - 3) - (y % 23)*.95) < 1.4 && (Math.floor(x/26) % 2 === 0);
      if (brace || y % 23 === 0) return q(tim, .45 + light(x, y)*.4, x, y, .3);
      return q(wr, light(x, y), x, y, .45);
    });
  } else if (W0.boards){
    p.fill(0, 0, w, floorY, (x, y) => { const bx = (x + 600) % 7, seam = bx === 0; return q(seam ? mortar : wr, light(x, y) + (bx === 1 ? .12 : 0) + (hv(Math.floor(x/7), 0, 3) - .5)*.15, x, y, .4); });
    for (let i = 0; i < w/12; i++){ const x = Math.floor(r()*w), y = Math.floor(r()*floorY); p.set(x, y, wr[0]); p.set(x + 1, y, wr[1]); }   // knots
  } else {
    const {bw, bh} = W0;
    p.fill(0, 0, w, floorY, (x, y) => {
      const row = Math.floor(y/bh), off = (row % 2)*(bw >> 1), bx = (x + off) % bw, by = y % bh;
      if (bx === 0 || by === 0) return q(mortar, light(x, y), x, y, .3);
      let k = light(x, y) + (hv(Math.floor((x + off)/bw), row, 5) - .5)*.18;
      if (bx === 1 || by === 1) k += .12;            // the top-left lip of each block catches the light
      if (bx === bw - 1 || by === bh - 1) k -= .08;
      return q(wr, k, x, y, .35);
    });
    if (mat === 'octagon') for (let i = 0; i < w*floorY/90; i++){ const x = Math.floor(r()*w), y = Math.floor(r()*floorY); p.set(x, y, ramp('#4a7a3a')[1 + (i % 2)]); }   // moss
  }
  // the floor, darker at the front, with a little perspective
  const fl = ramp(FLOORS[D.floor] || FLOORS.boards), fh = h - floorY;
  p.fill(0, floorY, w, h, (x, y) => {
    const ly = y - floorY, cx = (x - w/2)*(1 + ly*.03) + w/2;
    let seam = false;
    if (D.floor === 'boards') seam = Math.floor(cx + 1000) % 14 === 0 || (ly % 6 === 0 && Math.floor((cx + 1000)/14) % 2 === (ly/6) % 2);
    else if (D.floor === 'tile') seam = Math.floor(cx + 1000) % 10 === 0 || ly % 5 === 0;
    else if (D.floor === 'flag') seam = Math.floor(cx + 1000 + (Math.floor(ly/6) % 2)*8) % 16 === 0 || [0, 5, 12, 21, 32].includes(ly);
    let k = .62 - ly/fh*.42 + .12*vn(x, y, 14, 7);
    if (D.floor === 'tile' && (Math.floor((cx + 1000)/10) + Math.floor(ly/5)) % 2) k -= .12;
    if (D.floor === 'earth'){ k += (hv(x, y, 11) < .06 ? -.2 : 0); if (hv(x, y, 12) < .02) return ramp('#4a9a44')[2]; }
    return q(fl, seam ? k - .3 : k, x, y, .35);
  });
  // ceiling beam, posts, skirting
  const tim = ramp('#6e4426');
  p.rect(0, 0, w, 4, tim[1]); p.line(0, 1, w, 1, tim[3]); p.line(0, 4, w, 4, tim[0]); p.line(0, 5, w, 5, INK);
  for (const bx of [0, w - 6]){ p.rect(bx, 0, bx + 5, floorY, tim[1]); p.line(bx + 1, 0, bx + 1, floorY, tim[3]); p.line(bx + 5, 0, bx + 5, floorY, tim[0]); }
  p.rect(0, floorY - 2, w, floorY - 1, tim[1]); p.line(0, floorY - 3, w, floorY - 3, tim[3]); p.line(0, floorY, w - 1, floorY, INK);
  // a window onto the sky outside: stars and a moon by night, blue and the sun by day; a deep sill
  const lights = [], ww = Math.max(16, Math.min(26, Math.floor(w*.11))), wh = Math.min(Math.floor(floorY*.4), Math.round(ww*1.7)), wx = Math.floor(w/2), wy = Math.floor(floorY*.14);
  const day = tod.sun != null, starry = tod.stars;
  if (kind !== 'rooftop'){
    const stars = new Set();
    // (the stars use the same draws whatever the hour, so the rest of the room stays put)
    for (let i = 0; i < ww*wh/30; i++){ const k = `${wx - (ww >> 1) + Math.floor(r()*ww)},${wy + Math.floor(r()*wh)}`; if (hv(i, 3, 17) < starry) stars.add(k); }
    const ox = wx + 4, oy = wy + 9;
    archWindow(p, wx, wy, ww, wh, (x, y) => {
      if ((x - ox)**2 + (y - oy)**2 <= 12){
        if (day) return (x - ox)**2 + (y - oy)**2 > 4 ? [255, 236, 170] : [255, 252, 232];
        return (x - (ox + 1))**2 + (y - (oy - 1))**2 > 3 ? [255, 246, 216] : [232, 220, 176];
      }
      if (stars.has(`${x},${y}`)) return [220, 220, 255];
      if (x === wx || y === wy + (wh >> 1)) return tim[0];
      const c = skyAt(tod, (y - wy)/wh*.9 + .05), n = (hv(x, y, 21) - .5)*10;
      return [c[0] + n, c[1] + n, c[2] + n];
    }, ramp('#5a5462'));
    p.rect(wx - (ww >> 1) - 2, wy + wh, wx + (ww >> 1) + 2, wy + wh + 1, ramp('#5a5462')[3]); p.line(wx - (ww >> 1) - 2, wy + wh + 2, wx + (ww >> 1) + 2, wy + wh + 2, INK);
    lights.push(day ? {x:wx, y:wy + (wh >> 1), r:ww*1.6, col:[255, 240, 200], a:.22} : {x:wx, y:wy + (wh >> 1), r:ww, col:[110, 130, 220], a:.18});
  } else {
    p.fill(6, 6, w - 6, floorY - 3, (x, y) => { const c = skyAt(tod, y/floorY), n = (hv(x, y, 21) - .5)*8; return [c[0] + n, c[1] + n, c[2] + n]; });
    for (let i = 0; i < w*floorY/60; i++){ const sx = 6 + Math.floor(r()*(w - 12)), sy = 6 + Math.floor(r()*(floorY*.7)); if (hv(i, 4, 17) < starry) p.set(sx, sy, [220, 220, 255]); }
  }
  // wall dressing: the room's pieces, left and right of the window, kept off the posts. A tall room
  // (a big screen) gets a second row lower down, of pieces that don't hang from the beam.
  const band = Math.max(14, Math.min(34, Math.floor(floorY*.52) - 6));
  const rows = [{top:6, hang:true}];
  if (floorY - (6 + band) - 34 > band + 6) rows.push({top:6 + band + Math.floor((floorY - 6 - band - 34 - band)/2), hang:false});
  let i = 0;
  for (const row of rows){
    const clearWin = row.top < wy + wh + 4;
    const spans = clearWin ? [[8, wx - (ww >> 1) - 6], [wx + (ww >> 1) + 6, w - 8]] : [[8, w - 8]];
    for (const [a, b] of spans){
      let x = a + 2 + (row.hang ? 0 : 6);
      for (let tries = 0; tries < 12; tries++){
        const piece = PIECES[D.deco[i % D.deco.length]]; i++;
        if (!piece || (piece.hang && !row.hang)) continue;
        if (x + piece.w > b) break;
        piece.draw(p, x, row.top, band, r);
        for (const [lx, ly] of piece.light || []) lights.push({x:x + lx, y:row.top + ly, r:14, col:[255, 200, 110], a:.35});
        x += piece.w + 4 + Math.floor(r()*6);
      }
    }
  }
  // a rug in front of the work
  if (D.rug){
    const rg = ramp(D.rug), x0 = Math.floor(w*.3), x1 = Math.floor(w*.7), y0 = floorY + Math.max(4, Math.floor(fh*.2)), y1 = Math.min(h - 3, y0 + Math.max(6, Math.floor(fh*.35)));
    p.fill(x0 - 8, y0, x1 + 9, y1 + 1, (x, y) => { const t = (y - y0)/(y1 - y0 || 1), lx = x0 - t*8, rx = x1 + t*8; if (x < lx || x > rx) return null;
      const edge = x - lx < 1.5 || rx - x < 1.5 || y === y0 || y === y1, inner = x - lx < 4 || rx - x < 4 || y - y0 < 2 || y1 - y < 2;
      return edge ? rg[3] : inner ? rg[1] : q(rg, .55 + .1*Math.sin(x*.8)*Math.sin(y*1.3), x, y, .4); });
    for (let x = x0 - 8; x <= x1 + 8; x += 3) p.set(x, y1 + 1, rg[4]);
  }
  // sconces with candles
  for (const sx of [Math.floor(w*.08) + 6, w - Math.floor(w*.08) - 7]){
    const sy = Math.floor(floorY*.55);
    p.rect(sx - 1, sy, sx + 1, sy + 3, RAMPS.metal[2]); p.rect(sx - 2, sy + 3, sx + 2, sy + 4, RAMPS.metal[1]);
    p.rect(sx, sy - 3, sx, sy - 1, [240, 230, 200]); p.set(sx, sy - 4, [255, 244, 176]); p.set(sx, sy - 5, [255, 176, 96]);
    lights.push({x:sx, y:sy - 4, r:22, col:hexRGB(WARM[kind] || '#ffb060'), a:.45});
  }
  // a soft darkening into the corners, so the middle of the room reads first
  p.fill(0, 0, w, h, (x, y) => { const i = (y*w + x)*4, k = 1 - .35*Math.min(1, ((x - w/2)/(w/2))**2*.8 + ((y - h*.45)/(h*.75))**2); p.d[i] *= k; p.d[i + 1] *= k; p.d[i + 2] *= k; return null; });
  return {pix:p, lights, window:{x:wx, y:wy + (wh >> 1)}};
}
