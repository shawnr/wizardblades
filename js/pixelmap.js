// The world map in pixel art (?art=pixel). The island is painted once at one art pixel per 2 world
// units (800 x 450) over the exact shape the server checks (plotOk), with the no-build mountains
// in their box, a river, beaches, shallows and seeded trees. Mini hodge-podge towers stand on it,
// one per wizard, seeded from the tower so each keeps its look. Pan and zoom use the old camera.
import { plotOk, VW, VH } from './art.js';
import { RAMPS, q, Pix, layout } from './hodge.js';
import { hash } from './figures.js';
import { wall, R7, WALL } from './facade.js';
import { sprite, sheet, needSheet } from './pixel.js';
import { SEASONS, patchwork } from './seasons.js';
import { drawLibrary } from './worksart.js';

export const U = 2;                 // world units per art pixel
const AW = VW/U, AH = VH/U;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);
const SEA = ramp('#0e2148', '#122a56', '#173564', '#1f4676', '#2a5c8c');
const SHALLOW = ramp('#1f5684', '#2c78a4', '#3f9cbc', '#74c6cc', '#dcf6ee');
const SAND = ramp('#8a6c44', '#b8955e', '#dcbc82', '#f0d9a4');
const ROCK = ramp('#1e1a32', '#2e2848', '#463c66', '#5e5486', '#8a80aa', '#e8e6f4');
// the season the island is dressed for: its grass, trees and flowers (js/seasons.js)
let worn = '', SE, MEADOW, DRY;
function wear(key){ worn = key; SE = SEASONS[key]; MEADOW = SE.meadow; DRY = SE.dry; land0 = base = null; }
const CRAG = ramp('#322c54', '#463e6c', '#5e5486', '#7c709e', '#a094b8', '#c4b8cc');
const OLD = ramp('#5c6a4c', '#74805a', '#8c946a', '#a6a87c', '#c0be98');
const SNOW = ramp('#8a8cb8', '#b4b8d8', '#d8dcf0', '#f4f6ff');
const FAR = ramp('#1a1a3a', '#24244a', '#30305c');
const PINE = ramp('#0e2018', '#183424', '#244a30', '#346040');
const ROOF = {fire:'red', hedge:'green', seeing:'blue', trickery:'purple', weather:'teal'};

// the island's own outline (the same curve the old map drew), at scale sc
const rOf = a => 1 + .1*Math.sin(a*3 + 1) + .07*Math.sin(a*5 + 2) + .04*Math.sin(a*9);
function islandD(x, y){ const nx = (x - 800)/640, ny = (y - 470)/350; return Math.hypot(nx, ny)/rOf(Math.atan2(ny, nx)); }
const plotE = (x, y) => ((x - 800)/620)**2 + ((y - 470)/340)**2;
// land: inside the island outline, and always wherever the server lets you build
export const isLand = (x, y) => islandD(x, y) <= 1 || plotE(x, y) <= .9;
// the mountains: a ragged ridge filling the no-build box (y < 260, 500 < x < 1160) without its square corners
const ridge = x => 238 + 14*Math.sin(x*.031) + 9*Math.sin(x*.077 + 1) - 70*Math.max(0, Math.abs(x - 830)/330 - .82)/.18;
const inMountains = (x, y) => x > 492 && x < 1168 && y < ridge(x) && isLand(x, y);

// the river, as a list of points in world units
function riverPts(){
  const bez = (p0, p1, p2, p3, n) => Array.from({length:n}, (_, i) => { const t = i/(n - 1), u = 1 - t; return [u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]]; });
  return [...bez([820, 230], [760, 380], [900, 460], [820, 560], 60), ...bez([820, 560], [760, 640], [700, 700], [640, 840], 60)];
}

// smooth value noise for meadows, hills and cloud shadows (cheap, seeded, the same every time)
const hv = (i, j, k) => { let h = (i*374761393 + j*668265263 + k*982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
const sm = t => t*t*(3 - 2*t);
function vn(x, y, sc, k){
  x /= sc; y /= sc; const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
  const a = hv(i, j, k), b = hv(i + 1, j, k), c = hv(i, j + 1, k), d = hv(i + 1, j + 1, k);
  return (a + (b - a)*fx)*(1 - fy) + (c + (d - c)*fx)*fy;
}
const fbm = (x, y, sc, k) => vn(x, y, sc, k)*.6 + vn(x, y, sc/2.3, k + 1)*.28 + vn(x, y, sc/5.1, k + 2)*.12;

let base = null, baseKey = '';
// the island with its towers' clearings; cached until the set of towers changes
// The land, sea, river and mountains change only with the season, so they are drawn once and copied for each
// new picture; only the towers, paths and trees (kept clear of plots) are drawn again.
let land0 = null, shade0 = null;
function terrain(){
  if (land0) return land0;
  const p = new Pix(AW, AH);
  const river = riverPts();
  // rolling ground: a height field lit from the upper left, meadows in two greens with dry patches
  const hgt = new Float32Array(AW*AH);
  for (let ay = 0; ay < AH; ay++) for (let ax = 0; ax < AW; ax++) hgt[ay*AW + ax] = fbm(ax, ay, 70, 3);
  // how far every spot is from the other side of the shore, so the beach and the shallows keep
  // their width all the way round, wherever the coast bulges to make room for a tower
  const isl = new Uint8Array(AW*AH), dist = new Float32Array(AW*AH).fill(99);
  for (let i = 0; i < isl.length; i++) isl[i] = isLand((i % AW)*U + 1, Math.floor(i/AW)*U + 1) ? 1 : 0;
  for (let i = 0; i < isl.length; i++){ const ax = i % AW; if ((ax && isl[i - 1] !== isl[i]) || (ax < AW - 1 && isl[i + 1] !== isl[i]) || (i >= AW && isl[i - AW] !== isl[i]) || (i + AW < isl.length && isl[i + AW] !== isl[i])) dist[i] = 0; }
  const relax = (i, j, c) => { if (j >= 0 && j < dist.length && dist[j] + c < dist[i]) dist[i] = dist[j] + c; };
  for (let i = 0; i < dist.length; i++){ relax(i, i - 1, 1); relax(i, i - AW, 1); relax(i, i - AW - 1, 1.41); relax(i, i - AW + 1, 1.41); }
  for (let i = dist.length - 1; i >= 0; i--){ relax(i, i + 1, 1); relax(i, i + AW, 1); relax(i, i + AW + 1, 1.41); relax(i, i + AW - 1, 1.41); }
  const beachAt = (ax, ay) => 4 + 5*vn(ax, ay, 24, 31);
  for (let ay = 0; ay < AH; ay++) for (let ax = 0; ax < AW; ax++){
    const i = ay*AW + ax, x = ax*U + 1, y = ay*U + 1, e = dist[i], n = vn(ax, ay, 9, 33);
    if (!isl[i]){
      const w = 13 + 9*vn(ax, ay, 30, 32), k = e/w;                       // surf, bright shallows, then the deep (left clear: the sea is drawn under it)
      if (k > 1.25) continue;
      if (e < 1.5 || (Math.abs(e - 5 - n*3) < .7 && vn(ax, ay, 6, 34) > .42)) p.set(ax, ay, SHALLOW[4]);
      else p.set(ax, ay, k > 1.1 ? SHALLOW[0] : q(SHALLOW, .78 - k*.72, ax, ay, .3));
      continue;
    }
    const bw = beachAt(ax, ay), cliff = inMountains(x, y);
    if (e < (cliff ? 2.5 : bw)){ p.set(ax, ay, cliff ? CRAG[e < 1 ? 0 : 2] : e < 1.4 ? SAND[0] : e > bw - 1.2 ? SAND[1] : hv(ax, ay, 35) < .03 ? SAND[1] : SAND[e < 3.4 ? 2 : 3]); continue; }
    const sx = hgt[Math.min(i + 1, hgt.length - 1)] - hgt[Math.max(i - 1, 0)], sy = hgt[Math.min(i + AW, hgt.length - 1)] - hgt[Math.max(i - AW, 0)];
    const lit = .56 - 9*sx - 6*sy, dry = fbm(ax, ay, 46, 9) > .61;
    p.set(ax, ay, q(dry ? DRY : MEADOW, Math.max(.2, Math.min(.86, lit)), ax, ay, .28));
    if (SE.snow && e < bw + 5 + 7*vn(ax, ay, 12, 77) && hv(ax, ay, 78) < .8 - (e - bw)*.06) p.set(ax, ay, q(OLD, .5 + (lit - .5), ax, ay, .4));   // by the warm sea the snow gives out
  }
  // drifts of flowers, a few together, and small tufts of grass
  for (let i = 0; i < 900; i++){ const ax = hv(i*13, 41, 1)*AW | 0, ay = hv(i*17, 43, 2)*AH | 0, j = ay*AW + ax; if (!isl[j] || dist[j] < 11 || inMountains(ax*U, ay*U)) continue; p.set(ax, ay, MEADOW[1]); p.set(ax + 2, ay, MEADOW[1]); p.set(ax + 1, ay + 1, MEADOW[1]); }
  for (let i = 0; i < 46*SE.drifts; i++){ const cx = hv(i*31, 47, 3)*AW, cy = hv(i*37, 53, 4)*AH, col = hex(SE.flowers[i % SE.flowers.length]);
    for (let k = 0; k < 12; k++){ const ax = Math.round(cx + (hv(i, k*11, 5) - .5)*18), ay = Math.round(cy + (hv(i, k*19, 6) - .5)*9), j = ay*AW + ax; if (j < 0 || j >= isl.length || !isl[j] || dist[j] < 11 || inMountains(ax*U, ay*U)) continue; p.set(ax, ay, col); if (k % 3 === 0) p.set(ax + 1, ay, col); } }
  // the river: starts as a stream, widens to a mouth, with a sandy bank and ripples
  const wet = river.map(([rx, ry], i) => [Math.round(rx/U), Math.round(ry/U), 1.6 + i/river.length*2.6]).filter(([ax, ay]) => isl[ay*AW + ax]);
  for (const [grow, col] of [[1.7, SAND[1]], [.8, SHALLOW[0]], [-.1, SHALLOW[1]], [-1.3, SHALLOW[2]]])
    for (const [ax, ay, w] of wet) for (let k = -7; k <= 7; k++) for (let j = -7; j <= 7; j++) if (Math.hypot(k, j) <= w + grow) p.set(ax + k, ay + j, col);
  if (SE.snow) for (const [ax, ay, w] of wet) for (let k = -6; k <= 6; k++) for (let j = -6; j <= 6; j++){ const d = Math.hypot(k, j); if (d <= w - .1 && d > w - 1.7) p.set(ax + k, ay + j, [206, 230, 246]); }
  wet.forEach(([ax, ay, w], i) => { if (i % 5 === 0){ p.set(ax - 1, ay, SHALLOW[3]); p.set(ax, ay, SHALLOW[3]); } });
  // the mountains: foothills first, then peaks from the back row to the front. Each has a wandering
  // ridge, spurs running down it, a bright side, a shaded side and snow that follows the gullies.
  const rows = [[118, 25, .5], [162, 21, .85], [206, 15, 1.1]], peaks = [];
  rows.forEach(([base, step, k], row) => { for (let x = 520 + row*22, i = 0; x < 1150; x += step*2 + hv(i*29, row*7, 61)*step*1.6, i++) peaks.push({x, base:base + 22 + hv(i*23, row*5, 62)*14, h:(row === 0 ? 38 : row === 1 ? 44 : 24)*(.7 + hv(i*41, row*3, 63)*.75), row}); });
  const hump = 1; for (const {x, base, h, row} of peaks){
    if (!inMountains(x, Math.min(base, ridge(x) - 3)) ) continue;
    const mx = Math.round(x/U), my = Math.round(Math.min(base, ridge(x) - 2)/U), mh = Math.round(h), far = row === 0;
    let seam = mx, l = mx, rr = mx;
    for (let k = mh; k >= -2; k--){
      const down = mh - k; seam += [0, 0, 1, -1, 1][Math.floor(hv(k*13, mx*7, 64)*5)]*(down > 3 && down % 2 ? 1 : 0);
      l -= hv(k*17, mx, 65) < .78 ? 1 : 0; rr += hv(k*19, mx, 66) < .82 ? 1 : 0; if (seam <= l) seam = l + 1; if (seam >= rr) seam = rr - 1;
      for (let xx = l; xx <= rr; xx++){
        const lit = xx < seam, t = lit ? (seam - xx)/(seam - l + 1) : (xx - seam)/(rr - seam + 1), spur = Math.sin(xx*.5 - k*(lit ? .36 : -.42) + mx + vn(xx, k, 5, 68 + row)*5) > .5;
        const snowy = down < mh*((far ? .3 : .42) + SE.snow*.4) + (spur ? 3 : -2) + (lit ? 2 : -1);
        let c = snowy ? SNOW[lit ? 3 : spur ? 1 : 0] : CRAG[lit ? (spur ? 3 : 4) : (spur ? 2 : 1)];
        if (!snowy && lit && t < .12) c = CRAG[5];
        if (k < 4 && hv(xx, k, 67) < (4 - k)*.22) c = MEADOW[lit ? 2 : 1];     // grass creeping up the foot
        if (far) c = c.map((v, i) => Math.round(v*.72 + [120, 140, 190][i]*.28));
        p.set(xx, my - k, c);
      }
      p.set(rr + 1, my - k, CRAG[0]);
    }
  }
  return (land0 = p);
}
function cloudShade(){
  if (shade0) return shade0;
  const out = [];
  for (let ay = 0; ay < AH; ay++) for (let ax = 0; ax < AW; ax++){
    const c = fbm(ax, ay, 110, 50); if (c < .6 || !isLand(ax*U, ay*U)) continue;
    out.push(ay*AW + ax, Math.round(255*(1 - Math.min(.2, (c - .6)*1.2))));
  }
  return (shade0 = Uint32Array.from(out));
}

// the public works standing on the Map (wb.works_map): where, and a key that changes when they look different
const worksKey = works => works.map(w => `${w.work}@${w.x},${w.y}:${w.built.join(',')}+${w.next ? w.next.key + w.next.part : ''}`).join('|');
const WORK_FOOT = 34;   // a work's front step stands this far below the middle of its patch
export function mapPicture(towers = [], season = 'summer', works = []){
  if (season !== worn) wear(season);
  const key = towers.map(p => `${p.id || p.name}@${Math.round(p.x)},${Math.round(p.y)}:${(p.kinds || []).join(',') || p.floors || 1}:${p.look && p.look.school}`).join('|') + '#' + worksKey(works);
  if (base && key === baseKey) return base;
  const p = new Pix(AW, AH);
  p.d.set(terrain().d);
  const river = riverPts();
  const nearRiver = (x, y) => river.some(([rx, ry]) => Math.abs(rx - x) < 14 && Math.abs(ry - y) < 14 && Math.hypot(rx - x, ry - y) < 12);
  let s = 57; const R = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  // cart paths between near neighbours, dotted, with a slight bend
  const done = new Set(), walked = [], bridges = [], rd = river.map(([x, y]) => [x, y]);
  for (const a of towers){
    let best = null, bd = 380;
    for (const b of towers){ if (b === a) continue; const dd = Math.hypot(a.x - b.x, a.y - b.y); if (dd < bd){ bd = dd; best = b; } }
    if (!best) continue;
    const k = [a.id || a.name, best.id || best.name].sort().join('|'); if (done.has(k)) continue; done.add(k);
    const n = Math.round(bd/U), bend = (hv(Math.round(a.x), Math.round(best.y), 4) - .5)*bd*.25;
    for (let i = 4; i < n - 4; i++){
      const t = i/n, nx = -(best.y - a.y)/bd, ny = (best.x - a.x)/bd, off = Math.sin(t*Math.PI)*bend;
      const x = a.x + (best.x - a.x)*t + nx*off, y = a.y + (best.y - a.y)*t + ny*off;
      if (!isLand(x, y) || inMountains(x, y)) continue;
      const ax = Math.round(x/U), ay = Math.round(y/U);
      if (nearRiver(x, y)){ const [rx, ry] = rd.reduce((m, r) => Math.hypot(r[0] - x, r[1] - y) < Math.hypot(m[0] - x, m[1] - y) ? r : m); if (!bridges.some(([bx, by]) => Math.hypot(bx - rx/U, by - ry/U) < 22)) bridges.push([Math.round(rx/U), Math.round(ry/U)]); continue; }
      walked.push([x, y]);
    }
  }
  for (const [x, y] of walked) p.rect(Math.round(x/U) - 1, Math.round(y/U) - 1, Math.round(x/U) + 2, Math.round(y/U) + 2, SAND[0]);
  walked.forEach(([x, y], i) => p.rect(Math.round(x/U) - 1, Math.round(y/U) - 1, Math.round(x/U) + 1, Math.round(y/U) + 1, i % 5 ? SAND[2] : SAND[3]));
  // bridges where a path crosses the river
  for (const [bx, by] of bridges){ for (let i = -7; i <= 7; i++) for (let k = -2; k <= 2; k++) p.set(bx + i, by + k - Math.round((1 - (i/7)**2)*2), Math.abs(k) === 2 ? R7('#7a4a28')[k < 0 ? 5 : 1] : i % 3 === 0 ? R7('#b07a44')[2] : R7('#b07a44')[4]); }
  // woods: trees keep company, each wood with its own kind, a few loners between. Lit from the upper left.
  const KIND = SE.trees, trees = [];
  const free = (x, y, gap = 40) => !works.some(w => Math.abs(w.x - x) < 112 && y > w.y - 60 && y < w.y + WORK_FOOT + 40) && isLand(x, y) && isLand(x + 18, y + 14) && isLand(x - 18, y + 14) && isLand(x, y - 20) && !inMountains(x, y - 4) && !nearRiver(x, y) && !nearRiver(x + 10, y - 4) && !nearRiver(x - 10, y - 4) && !towers.some(t => Math.abs(t.x - x) < gap && y < t.y + 58 && y > t.y - 20) && !walked.some(([wx, wy]) => Math.abs(wx - x) < 9 && y - wy > -4 && y - wy < 14);
  for (let i = 0; i < 34; i++){ const cx = 200 + hv(i*31, 7, 71)*1240, cy = 230 + hv(i*47, 11, 72)*560, kind = i % 7, n = 5 + hv(i*3, 13, 73)*9;
    for (let k = 0; k < n; k++){ const a = hv(i*61, k*7, 74)*6.3, r = Math.sqrt(hv(i*67, k*11, 75))*(26 + n*3); trees.push([cx + Math.cos(a)*r*1.4, cy + Math.sin(a)*r*.6, KIND[hv(i, k*5, 76) < .85 ? kind : (kind + 2) % 7], hv(k*7, i*13, 77)]); } }
  for (let i = 0; i < 90; i++){ const x = 500 + hv(i*19, 3, 78)*660; trees.push([x, ridge(x) + 6 + hv(i*23, 5, 79)*22, KIND[i % 3 ? 1 : 4], hv(i*7, 9, 80)]); }
  for (let i = 0; i < 40; i++) trees.push([180 + hv(i*83, 3, 81)*1260, 240 + hv(i*89, 5, 82)*560, KIND[(i*5) % 7], hv(i*7, 3, 83)]);
  const sights = landmarks(p, free, towers);
  for (const [x, y, [col, pine], k] of trees.sort((a, b) => a[1] - b[1])){
    if (!free(x, y) || sights.some(([a, b]) => Math.hypot(a - x, (b - y)*1.4) < 52)) continue;
    const ax = Math.round(x/U), ay = Math.round(y/U), c = R7(col);
    p.darken(ax - 2, ay - 1, ax + 7, ay + 2, .72);
    if (pine === 2){   // bare branches, a line of snow along the top of each
      const h = 8 + Math.floor(k*4), dk = c[1], md = c[3], B = (x0, y0, dx, n) => { for (let j = 0; j < n; j++){ p.set(x0 + dx*j, y0 - Math.floor(j*.8), md); p.set(x0 + dx*j, y0 - Math.floor(j*.8) - 1, [250, 252, 255]); } };
      p.rect(ax, ay - h, ax, ay, md); p.rect(ax + 1, ay - h + 3, ax + 1, ay, dk); B(ax - 1, ay - 4, -1, 4); B(ax + 2, ay - 5, 1, 4); B(ax - 1, ay - 7, -1, 3); B(ax + 1, ay - 8, 1, 3); p.set(ax, ay - h - 1, [250, 252, 255]);
    }
    else if (pine){ const h = 9 + Math.floor(k*5); p.rect(ax, ay - 1, ax, ay, RAMPS.wood[1]);
      for (let j = 0; j < h; j++){ const half = Math.max(0, Math.round((h - j)*.4 + (j % 3 === 0 ? .8 : -.4))); for (let xx = -half; xx <= half; xx++) p.set(ax + xx, ay - 1 - j, xx === half || (j % 3 === 0 && xx > -half) ? c[1] : xx < 0 ? c[4] : c[2]); p.set(ax + half + 1, ay - 1 - j, c[0]); if (pine === 3) for (let xx = -half; xx <= half; xx++) if (j > h - 3 || (j % 3 === 2 && xx < half) || (j % 3 === 1 && xx < 0 && hv(ax + xx, ay + j, 88) < .6)) p.set(ax + xx, ay - 1 - j, xx < 1 ? [252, 254, 255] : [200, 214, 238]); } }
    else { const r = 3 + Math.round(k*2); p.rect(ax, ay - 3, ax + 1, ay, RAMPS.wood[1]); const cy = ay - 3 - r;
      for (let yy = -r - 1; yy <= r + 1; yy++) for (let xx = -r - 2; xx <= r + 2; xx++){ const d = Math.hypot(xx/1.12, yy) + (hv(ax + xx, ay + yy, 84) - .5)*1.1; if (d > r + .9) continue; const l = -xx*.55 - yy*.75; p.set(ax + xx, cy + yy, d > r - .1 ? c[l > 1 ? 2 : 0] : l > r*.55 ? c[5] : l > -r*.05 ? c[4] : l > -r*.6 ? c[3] : c[2]); } }
  }
  // slow cloud shadows over the land (not the sea)
  const sh = cloudShade();
  for (let j = 0; j < sh.length; j += 2){ const i = sh[j]*4, k = sh[j + 1]/255; p.d[i] *= k; p.d[i + 1] *= k; p.d[i + 2] *= k; }
  // the public works, then the towers
  const stands = works.filter(w => w.work === 'library').map(w => ({...w, top:drawLibrary(p, Math.round(w.x/U), Math.round((w.y + WORK_FOOT)/U), w, {snow:!!SE.snow, meadow:MEADOW}).top*U}));
  const marks = [];
  for (const t of [...towers].sort((a, b) => a.y - b.y)) marks.push(miniTower(p, t));
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
  cv.getContext('2d').putImageData(new ImageData(p.d, AW, AH), 0, 0);
  base = {canvas:cv, marks, pix:p, sights, works:stands}; baseKey = key;
  return base;
}

// a small copy of the tower itself: the same floors bottom up (js/hodge.js layout), each with its
// own width, lean and material, shrunk to a few pixels a floor, and a roof in the school's colours.
// Tall towers squeeze their floors so they still fit the map. Returns where its top and door are.
const MAT = {round:RAMPS.stone, square:RAMPS.stone, octagon:RAMPS.mossy, brick:RAMPS.brick, timber:RAMPS.plaster, planks:RAMPS.wood};
const MAX_MINI = 12, SKY = [150, 204, 236], WINS = [[255, 224, 130], [255, 206, 110], [255, 238, 170]];
// small sights that belong to nobody: standing stones, a mill, a jetty, cottages with a field, a lighthouse, islets
function house(p, ax, ay, roof, k = 1){ const r = R7(roof), w = R7('#e6d6b4'); p.darken(ax - 4, ay, ax + 8, ay + 2, .7); p.rect(ax - 4, ay - 4, ax + 4, ay, INK2); p.rect(ax - 3, ay - 4, ax, ay - 1, w[4]); p.rect(ax + 1, ay - 4, ax + 3, ay - 1, w[2]); for (let j = 0; j < 4; j++){ p.line(ax - 5 + j, ay - 5 - j, ax + 5 - j, ay - 5 - j, r[j === 3 ? 5 : j === 0 ? 2 : 4]); p.set(ax + 5 - j, ay - 5 - j, r[1]); if (SE.snow) p.line(ax - 5 + j, ay - 5 - j, ax + 2 - j, ay - 5 - j, [248, 251, 255]); } p.set(ax - 2, ay - 2, [255, 226, 130]); p.rect(ax + 1, ay - 3, ax + 1, ay - 1, INK2); }
const INK2 = [24, 16, 34];
function landmarks(p, free, towers){
  const roomy = (x, y) => [[0, 0], [40, 0], [-40, 0], [0, 26], [0, -26], [30, 20], [-30, 20]].every(([a, b]) => free(x + a, y + b, 62)) && !towers.some(t => Math.abs(t.x - x) < 74 && y > t.y - 190 && y < t.y + 78), spot = (x, y) => { for (let r = 0; r < 160; r += 12) for (let a = 0; a < 6.2; a += .7){ const X = x + Math.cos(a)*r, Y = y + Math.sin(a)*r*.6; if (roomy(X, Y) && !used.some(([u, v]) => Math.hypot(u - X, v - Y) < 110)){ used.push([X, Y]); return [Math.round(X/U), Math.round(Y/U)]; } } return null; }, used = [];
  const clear = (ax, ay, rx, ry) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x/rx)**2 + (y/ry)**2 <= 1) p.set(ax + x, ay + y, q(MEADOW, .66, ax + x, ay + y, .25)); };
  let s = spot(1320, 640); if (s){ const [x, y] = s; clear(x, y, 20, 12); const st = R7('#9a94b0'); for (let i = 0; i < 8; i++){ const a = i/8*6.283 + .3, X = x + Math.round(Math.cos(a)*12), Y = y + Math.round(Math.sin(a)*6), h = 5 + i % 3; p.darken(X, Y, X + 5, Y + 2, .7); p.rect(X - 2, Y - h, X, Y, st[5]); p.rect(X + 1, Y - h + 1, X + 2, Y, st[2]); p.rect(X - 2, Y + 1, X + 3, Y + 1, MEADOW[0]); } }
  s = spot(560, 470); if (s){ const [x, y] = s; clear(x, y, 22, 12); [['#d8b84a', -18, -5], ['#8ab84a', -6, -5], ['#c89a4a', -18, 3]].forEach(([c, a, b]) => { for (let j = 0; j < 7; j++) for (let i = 0; i < 11; i++) p.set(x + a + i, y + b + j, SE.snow ? MEADOW[i % 2 ? 4 : 2] : R7(c)[i % 2 ? 4 : 2]); }); house(p, x + 12, y + 1, '#c8543c'); house(p, x + 1, y + 10, '#4a78b8'); }
  s = spot(1230, 480); if (s){ const [x, y] = s; clear(x, y, 14, 9); const w = R7('#e0d0b0'); p.darken(x - 4, y, x + 10, y + 3, .7); for (let k = 0; k < 13; k++){ const h = 5 - (k >> 2); p.rect(x - h, y - k, x + h, y - k, INK2); p.rect(x - h + 1, y - k, x, y - k, w[4]); p.rect(x + 1, y - k, x + h - 1, y - k, w[2]); } for (let k = 0; k < 4; k++) p.rect(x - 3 + k, y - 13 - k, x + 3 - k, y - 13 - k, R7('#b8483c')[k ? 4 : 2]); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let k = 1; k < 9; k++){ p.set(x + a*k, y - 11 + b*k, INK2); p.set(x + a*k + b, y - 11 + b*k, [250, 242, 220]); if (k > 3) p.set(x + a*k + 2*b, y - 11 + b*k, [214, 196, 170]); } }
  s = spot(980, 760); if (s){ const [x, y] = s; clear(x, y, 18, 10); house(p, x - 8, y, '#c8903a'); house(p, x + 7, y + 4, '#8a54b0'); house(p, x + 4, y - 6, '#4a9a5c'); }
  const seen = used.slice();
  // islets with a palm or a rock, clear of the shore
  for (const [wx, wy, k] of [[120, 700, 0], [1500, 760, 0], [330, 110, 1], [1440, 120, 1], [90, 180, 1]]){ const x = Math.round(wx/U), y = Math.round(wy/U); if (isLand(wx, wy)) continue;
    p.ellipse(x - 13, y - 5, x + 13, y + 6, SHALLOW[1]); p.ellipse(x - 10, y - 4, x + 10, y + 4, SHALLOW[3]); if (k){ const c = CRAG; for (let j = 0; j < 9; j++) for (let i = -7 + (j*.7 | 0); i <= 6 - (j*.8 | 0); i++) p.set(x + i, y + 2 - j, i < 0 ? c[4] : c[2]); p.rect(x - 8, y + 3, x + 7, y + 3, SHALLOW[4]); continue; }
    p.ellipse(x - 8, y - 3, x + 8, y + 3, SAND[2]); p.ellipse(x - 6, y - 3, x + 5, y + 1, SAND[3]); for (let j = 0; j < 10; j++) p.rect(x + (j > 5 ? 1 : 0), y - j, x + (j > 5 ? 1 : 0), y - j, RAMPS.wood[2]); for (const [a, b] of [[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, -1], [1, -1]]) for (let j = 0; j < 6; j++) p.set(x + 1 + a*j, y - 10 + Math.round(b*j*.5 + j*j*.09), R7('#4aa048')[a < 0 ? 5 : 3]); }
  return seen;
}
// open water, drawn under the island and over the whole screen: a square that repeats without a seam
let sea0 = null;
export function seaTile(){
  if (sea0) return sea0; const N = 192, p = new Pix(N, N), T = Math.PI*2/N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){ const v = .34 + .13*Math.sin(x*T*2 + Math.sin(y*T*3)*1.4) + .11*Math.sin(y*T*4 + Math.sin(x*T*2)*1.7); p.set(x, y, q(SEA, v, x, y, .22)); }
  // little wave marks, like the ones on an old chart
  for (let i = 0; i < 34; i++){ const x = hv(i*29, 3, 91)*N | 0, y = hv(i*43, 7, 92)*N | 0, c = SEA[3 + (i % 3 === 0 ? 1 : 0)], put = (a, b) => p.set((x + a + N) % N, (y + b + N) % N, c); for (let k = 0; k < 9; k++) put(k, k % 4 === 0 || k === 8 ? -1 : 0); if (i % 2) for (let k = 0; k < 5; k++) put(k + 5, k % 4 === 0 ? 3 : 4); }
  sea0 = document.createElement('canvas'); sea0.width = sea0.height = N; sea0.getContext('2d').putImageData(new ImageData(p.d, N, N), 0, 0); return sea0;
}
export function miniTower(p, t){
  const kinds = (t.kinds && t.kinds.length ? t.kinds : ['hearth']).slice(0, MAX_MINI);
  const L = layout(t.id || t.name, kinds.map((kind, idx) => ({kind, idx})));
  const ax = Math.round(t.x/U), ay = Math.round(t.y/U), n = L.length, fh = n > 8 ? 5 : 6;
  const INK = [18, 10, 28], roofCol = {red:'#d84a3c', green:'#4aa852', blue:'#4870d8', purple:'#9450cc', teal:'#34aab0'}[ROOF[t.look && t.look.school] || 'red'], R = R7(roofCol);
  let y = ay;
  // a clearing of worn grass and a shadow falling to the lower right
  for (let j = -6; j <= 7; j++) for (let i = -17; i <= 17; i++){ const d = (i/17)**2 + (j/7)**2; if (d < 1) p.set(ax + i, ay + j - 1, q(MEADOW, d > .8 ? .5 : .74, ax + i, ay + j, .25)); }
  for (let j = 0; j < 7; j++) p.darken(ax + 4 + j, ay - 5 + j, ax + 20 - j, ay - 4 + j, .74);
  const WIDE = .3, lit = new Map();
  L.forEach((f, i) => {
    const w = Math.max(9, Math.round(f.w*WIDE)), h = i === 0 ? fh + 3 : fh, cx = ax + Math.round(f.dx*.28), x0 = cx - (w >> 1), W = WALL[f.kind] || WALL.hearth, m = R7(W[1]), x1 = x0 + w;
    for (let yy = y - h; yy < y; yy++) for (let xx = x0; xx < x1; xx++){
      const u = (xx - x0)/w; let v = 4.6 - u*3; if (W[0] === 'stone' || W[0] === 'brick') v -= (xx*3 + yy*5) % 7 === 0 ? .9 : 0; if (W[0] === 'log' || W[0] === 'plank') v -= (W[0] === 'log' ? yy : xx) % 3 === 0 ? .8 : 0;
      p.set(xx, yy, m[Math.max(1, Math.min(6, Math.round(v)))]);
      if (W[0] === 'timber' && (xx === x0 || xx === x1 - 1 || (xx - x0) % 6 === 5)) p.set(xx, yy, R7(W[2])[3]);
    }
    for (let yy = y - h; yy < y; yy++){ p.set(x0 - 1, yy, INK); p.set(x1, yy, INK); }
    const led = R7(i % 3 === 1 ? '#b8583c' : i % 3 ? '#6a6494' : '#8a5a34');       // a ledge between floors, sticking out both sides
    for (let xx = x0 - 2; xx <= x1 + 1; xx++) p.set(xx, y - h - 1, xx === x0 - 2 || xx === x1 + 1 ? INK : led[xx < cx ? 5 : 3]);
    if (i === 0){ p.rect(cx - 3, y - 6, cx + 2, y - 1, INK); p.rect(cx - 2, y - 5, cx + 1, y - 1, R7('#b0683a')[4]); p.set(cx - 2, y - 5, INK); p.set(cx + 1, y - 5, INK); }
    else if (f.kind === 'forge'){ p.rect(cx - 3, y - 4, cx + 2, y - 1, [255, 150, 60]); p.rect(cx - 2, y - 3, cx + 1, y - 1, [255, 232, 120]); }
    else if (f.kind === 'garden') for (let xx = x0 + 1; xx < x1 - 1; xx++) p.rect(xx, y - h + 1, xx, y - 2, (xx - x0) % 3 === 0 ? [232, 246, 226] : (xx + 1) % 4 ? [132, 206, 160] : [70, 156, 72]);
    else if (f.kind === 'rooftop') { p.rect(cx - 4, y - h + 1, cx + 3, y - 2, INK); p.rect(cx - 3, y - h + 1, cx + 2, y - 2, [255, 206, 120]); for (const xx of [cx - 3, cx, cx + 2]) p.rect(xx, y - h + 1, xx, y - 3, [224, 176, 64]); p.rect(x0 - 5, y - 2, cx - 4, y - 1, R7('#a86c38')[4]); p.rect(x0 - 5, y, cx - 4, y, INK); }
    else for (const wx of w >= 14 ? [cx - 4, cx + 2] : [cx - 1]){ p.rect(wx - 1, y - h + 1, wx + 2, y - 2, INK); p.rect(wx, y - h + 1, wx + 1, y - 2, WINS[i % 3]); }
    if (f.ex.some(e => e.startsWith('balcony'))){ const left = f.ex.includes('balcony_l'), bx = left ? x0 - 4 : x1 + 1; p.rect(bx, y - 2, bx + 3, y - 1, R7('#a86c38')[4]); p.rect(bx, y, bx + 3, y, INK); }
    if (f.ex.some(e => e.startsWith('chimney'))){ const tx = f.ex.includes('chimney_l') ? x0 - 3 : x1 + 1; p.rect(tx - 1, y - h - 4, tx + 2, y - 2, INK); p.rect(tx, y - h - 3, tx + 1, y - 2, R7('#b8543c')[4]); p.rect(tx + 1, y - h - 3, tx + 1, y - 2, R7('#b8543c')[2]); }
    if (f.kind === 'observatory') { p.line(x1 - 2, y - 3, x1 + 4, y - h - 1, INK); p.line(x1 - 2, y - 4, x1 + 4, y - h - 2, [246, 200, 90]); }
    y -= h + 1;
  });
  // the roof: a wide crooked hat in the school's colour, so whose tower it is reads from far off
  const top = L[n - 1], cx = ax + Math.round(top.dx*.28), base = Math.max(9, Math.round(top.w*WIDE*.5) + 4), rh = 15;
  for (let k = 0; k < rh; k++){ const half = Math.max(0, Math.round((1 - k/rh)**1.15*base)), lean = Math.round(3*(k/rh)**2);
    for (let xx = cx - half - 1; xx <= cx + half + 1; xx++){ const u = (xx - cx + half)/(2*half + 1), edge = xx < cx - half || xx > cx + half; p.set(xx + lean, y - k, edge ? INK : R[Math.max(0, Math.min(6, Math.round(5 - u*3.6 - (k % 4 === 0 ? 1 : 0))))]); } }
  if (SE.snow) for (let k = 0; k < rh; k++){ const half = Math.max(0, Math.round((1 - k/rh)**1.15*base)), lean = Math.round(3*(k/rh)**2); for (let xx = cx - half; xx <= cx + half; xx++) if (k > rh*.62 + hv(xx, 3, 89)*2 || xx < cx - half + 2 + hv(k, 5, 89)*3) p.set(xx + lean, y - k, xx < cx + half*.4 ? [250, 252, 255] : [196, 210, 236]); }
  p.rect(cx - base, y + 1, cx + base, y + 1, INK); p.rect(cx + 3, y - rh - 1, cx + 4, y - rh, [255, 224, 120]);
  return {id:t.id, x:t.x, y:t.y, top:(y - rh)*U, you:!!t.you, school:t.look && t.look.school, kinds};
}

// the island at this moment of the year: one season's picture, or in the first days of a new one the
// old picture with patches of the new (both kept until the towers change, then mixed again each step)
let mixed = null;
export function mapNow(towers, T, works = []){
  if (T.k >= 1){ mixed = null; return mapPicture(towers, T.key, works); }
  const id = `${T.from}>${T.key}|${towers.map(p => `${p.id || p.name}@${p.x},${p.y}:${(p.kinds || []).join(',') || p.floors || 1}:${p.look && p.look.school}`).join('|')}#${worksKey(works)}`;
  if (!mixed || mixed.id !== id) mixed = {id, k:0, old:mapPicture(towers, T.from, works).pix.d, pic:mapPicture(towers, T.key, works)};
  if (mixed.k !== T.k){
    const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
    cv.getContext('2d').putImageData(new ImageData(patchwork(mixed.old, mixed.pic.pix.d, AW, AH, T.k), AW, AH), 0, 0);
    if (mixed.now) mixed.now.canvas.width = 0;   // hand the old one's memory back now
    mixed.k = T.k; mixed.now = {...mixed.pic, canvas:cv};
  }
  return mixed.now;
}
// draw one atlas sprite straight onto the screen canvas at a world point, scaled with the map
export function worldSprite(c, name, x, y, cam, o = {}){
  const s = sprite(name); if (!s) return;
  const im = sheet(s.s); if (!im){ needSheet(s.s); return; }    // a lazy sheet: there in a moment
  const k = cam.s*U*(o.scale || 1);
  c.save(); c.imageSmoothingEnabled = false;
  c.setTransform(o.flip ? -k : k, 0, 0, k, cam.ox + x*cam.s, cam.oy + y*cam.s);
  c.drawImage(im, s.x, s.y, s.w, s.h, -s.ax, -s.ay, s.w, s.h);
  c.restore();
}
