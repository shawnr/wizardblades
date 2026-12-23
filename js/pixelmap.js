// The world map in pixel art (?art=pixel). The island is painted once at one art pixel per 2 world
// units (800 x 450) over the exact shape the server checks (plotOk), with the no-build mountains
// in their box, a river, beaches, shallows and seeded trees. Mini hodge-podge towers stand on it,
// one per wizard, seeded from the tower so each keeps its look. Pan and zoom use the old camera.
import { plotOk, VW, VH } from './art.js';
import { RAMPS, q, Pix, layout } from './hodge.js';
import { hash } from './figures.js';
import { sprite, sheet, needSheet } from './pixel.js';

export const U = 2;                 // world units per art pixel
const AW = VW/U, AH = VH/U;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);
const SEA = ramp('#060c22', '#0a1430', '#0e1c40', '#14284e', '#1c3a62');
const SHALLOW = ramp('#16406a', '#1e5a86', '#2a74a0', '#4a96bc');
const SAND = ramp('#6a5434', '#9a7c50', '#c8a878', '#e2c898');
const ROCK = ramp('#1e1a32', '#2e2848', '#463c66', '#5e5486', '#8a80aa', '#e8e6f4');
const MEADOW = ramp('#1a3a22', '#26502c', '#346a36', '#4a8240', '#64984a', '#86b45c');
const DRY = ramp('#2e3a1e', '#485428', '#646e34', '#828a44', '#a2a45a', '#c2bc74');
const CRAG = ramp('#1a1630', '#2a2446', '#3e3560', '#5a4e7e', '#7e709c', '#a496b8');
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
// The land, sea, river and mountains never change, so they are drawn once and copied for each
// new picture; only the towers, paths and trees (kept clear of plots) are drawn again.
let land0 = null, shade0 = null;
function terrain(){
  if (land0) return land0;
  const p = new Pix(AW, AH);
  const river = riverPts();
  // rolling ground: a height field lit from the upper left, meadows in two greens with dry patches
  const hgt = new Float32Array(AW*AH);
  for (let ay = 0; ay < AH; ay++) for (let ax = 0; ax < AW; ax++) hgt[ay*AW + ax] = fbm(ax, ay, 70, 3);
  for (let ay = 0; ay < AH; ay++) for (let ax = 0; ax < AW; ax++){
    const x = ax*U + 1, y = ay*U + 1, d = islandD(x, y), land = isLand(x, y);
    let col;
    if (!land) col = d < 1.07 ? q(SHALLOW, 1 - (d - 1)/.07, ax, ay) : q(SEA, .6 + .25*Math.sin(ax*.105 + ay*.25)*Math.sin(ay*.065) - (d - 1)*.4, ax, ay, .9);
    else if (d > .965 && plotE(x, y) > .82) col = q(SAND, .5 + (1 - d)*8, ax, ay);
    else if (inMountains(x, y)) col = q(CRAG, .1 + (ridge(x) - y)/320, ax, ay);
    else {
      const i = ay*AW + ax, sx = hgt[Math.min(i + 1, hgt.length - 1)] - hgt[Math.max(i - 1, 0)], sy = hgt[Math.min(i + AW, hgt.length - 1)] - hgt[Math.max(i - AW, 0)];
      const lit = .42 - 10*sx - 7*sy + (1 - Math.min(1, d))*.22, dry = fbm(ax, ay, 46, 9) > .62;
      col = q(dry ? DRY : MEADOW, lit, ax, ay, .45);
      if (hv(ax, ay, 5) < .004) col = hv(ax, ay, 6) < .5 ? [236, 228, 160] : [220, 170, 220];   // a few wildflowers
    }
    p.set(ax, ay, col);
  }
  // the river: a dark bank, a lighter middle and a glint now and then; it stops at the shore
  const wet = river.filter(([rx, ry]) => isLand(rx, ry) && islandD(rx, ry) <= .97).map(([rx, ry]) => [Math.round(rx/U), Math.round(ry/U)]);
  for (const [R0, col] of [[3.2, SAND[1]], [2.4, SHALLOW[1]], [1.3, SHALLOW[2]]])
    for (const [ax, ay] of wet) for (let k = -3; k <= 3; k++) for (let j = -3; j <= 3; j++) if (Math.hypot(k, j) <= R0) p.set(ax + k, ay + j, col);
  wet.forEach(([ax, ay], i) => { if (i % 7 === 0) p.set(ax - 1, ay, SHALLOW[3]); });
  // a far, hazy range behind, then overlapping peaks: a lit face, a shadow face, a ragged snowline
  let s = 21; const R = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  for (let ax = Math.round(500/U); ax < Math.round(1160/U); ax++){
    const top = Math.round((150 + 30*Math.sin(ax*.09) + 18*Math.sin(ax*.23 + 2))/U);
    for (let ay = top; ay < Math.round(ridge(ax*U)/U); ay++) if (inMountains(ax*U, ay*U)) p.set(ax, ay, q(FAR, (ay - top)/40, ax, ay));
  }
  const peaks = [];
  for (let i = 0; i < 26; i++) peaks.push({wx:520 + i*24 + R()*16, top:120 + Math.abs(i - 12.5)*5 + R()*40});
  peaks.sort((a, b) => a.top - b.top);     // the tall ones first, so nearer, lower peaks overlap them
  for (const {wx, top} of peaks){
    const base = ridge(wx) - 4;
    if (!inMountains(wx, base)) continue;
    const mx = Math.round(wx/U), my = Math.round(base/U), mh = Math.round((base - top)/U);
    for (let k = 0; k < mh; k++){
      const half = Math.round((mh - k)*.9), seam = mx + Math.round(Math.sin(k*.7 + wx)*.8);   // the ridge line wanders a little
      const snowAt = mh*(.62 + .14*vn(wx, k, 3, 7));
      for (let xx = mx - half; xx <= mx + half; xx++){
        const lit = xx < seam, edge = xx === mx - half || xx === mx + half, t = k/mh;
        let c;
        if (edge) c = lit ? CRAG[2] : CRAG[0];
        else if (k > snowAt) c = q(SNOW, lit ? .85 - (seam - xx)/half*.2 : .25, xx, my - k);
        else c = q(CRAG, lit ? .55 + t*.35 - (seam - xx)/(half + 1)*.15 : .12 + t*.18, xx, my - k);
        p.set(xx, my - k, c);
      }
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

export function mapPicture(towers = []){
  const key = towers.map(p => `${p.id || p.name}@${Math.round(p.x)},${Math.round(p.y)}:${(p.kinds || []).join(',') || p.floors || 1}:${p.look && p.look.school}`).join('|');
  if (base && key === baseKey) return base;
  const p = new Pix(AW, AH);
  p.d.set(terrain().d);
  const river = riverPts();
  const nearRiver = (x, y) => river.some(([rx, ry]) => Math.abs(rx - x) < 14 && Math.abs(ry - y) < 14 && Math.hypot(rx - x, ry - y) < 10);
  let s = 57; const R = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  // pines along the foot of the mountains
  for (let i = 0; i < 70; i++){
    const x = 500 + R()*660, y = ridge(x) + 2 + R()*30;
    if (!isLand(x, y) || inMountains(x, y) || nearRiver(x, y) || towers.some(t => Math.hypot(t.x - x, t.y - y) < 50)) continue;
    const ax = Math.round(x/U), ay = Math.round(y/U), h = 6 + Math.floor(R()*4);
    p.ellipse(ax - 3, ay - 1, ax + 3, ay + 1, MEADOW[0]);
    for (let k = 0; k < h; k++){ const half = Math.round((h - k)*.45); for (let xx = ax - half; xx <= ax + half; xx++) p.set(xx, ay - k, xx < ax ? PINE[2 + (k & 1)] : PINE[1]); }
  }
  // cart paths between near neighbours, dotted, with a slight bend
  const done = new Set();
  for (const a of towers){
    let best = null, bd = 380;
    for (const b of towers){ if (b === a) continue; const dd = Math.hypot(a.x - b.x, a.y - b.y); if (dd < bd){ bd = dd; best = b; } }
    if (!best) continue;
    const k = [a.id || a.name, best.id || best.name].sort().join('|'); if (done.has(k)) continue; done.add(k);
    const n = Math.round(bd/U), bend = (hv(Math.round(a.x), Math.round(best.y), 4) - .5)*bd*.25;
    for (let i = 4; i < n - 4; i++){
      const t = i/n, nx = -(best.y - a.y)/bd, ny = (best.x - a.x)/bd, off = Math.sin(t*Math.PI)*bend;
      const x = a.x + (best.x - a.x)*t + nx*off, y = a.y + (best.y - a.y)*t + ny*off;
      if (i % 3 === 0 || !isLand(x, y) || inMountains(x, y) || nearRiver(x, y)) continue;
      const ax = Math.round(x/U), ay = Math.round(y/U); p.set(ax, ay, SAND[2]); p.set(ax, ay + 1, SAND[1]);
    }
  }
  // trees, kept clear of tower plots and the river
  s = 77;
  for (let i = 0; i < 260; i++){
    const x = 140 + R()*1320, y = 150 + R()*660;
    if (!isLand(x, y) || inMountains(x, y) || islandD(x, y) > .93 || nearRiver(x, y) || towers.some(t => Math.hypot(t.x - x, t.y - y) < 56)) continue;
    const ax = Math.round(x/U), ay = Math.round(y/U), big = R() < .4, h = big ? 12 : 9, r = big ? 5 : 4;
    p.ellipse(ax - 2, ay - 1, ax + 6, ay + 2, MEADOW[0]);                           // shadow, cast to the lower right
    p.rect(ax, ay - 3, ax + 1, ay, RAMPS.wood[1]);                                   // trunk
    p.ellipse(ax - r, ay - h, ax + r, ay - 3, MEADOW[1]);
    p.ellipse(ax - r + 1, ay - h, ax + r - 2, ay - 5, MEADOW[3]);
    p.ellipse(ax - r + 2, ay - h + 1, ax, ay - h + 4, MEADOW[4 + (i % 2)]);           // lit from the upper left
  }
  // slow cloud shadows over the land (not the sea)
  const sh = cloudShade();
  for (let j = 0; j < sh.length; j += 2){ const i = sh[j]*4, k = sh[j + 1]/255; p.d[i] *= k; p.d[i + 1] *= k; p.d[i + 2] *= k; }
  // the towers
  const marks = [];
  for (const t of [...towers].sort((a, b) => a.y - b.y)) marks.push(miniTower(p, t));
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
  cv.getContext('2d').putImageData(new ImageData(p.d, AW, AH), 0, 0);
  base = {canvas:cv, marks, pix:p}; baseKey = key;
  return base;
}

// a small copy of the tower itself: the same floors bottom up (js/hodge.js layout), each with its
// own width, lean and material, shrunk to a few pixels a floor, and a roof in the school's colours.
// Tall towers squeeze their floors so they still fit the map. Returns where its top and door are.
const MAT = {round:RAMPS.stone, square:RAMPS.stone, octagon:RAMPS.mossy, brick:RAMPS.brick, timber:RAMPS.plaster, planks:RAMPS.wood};
const MAX_MINI = 12;
export function miniTower(p, t){
  const kinds = (t.kinds && t.kinds.length ? t.kinds : ['hearth']).slice(0, MAX_MINI);
  const L = layout(t.id || t.name, kinds.map((kind, idx) => ({kind, idx})));
  const ax = Math.round(t.x/U), ay = Math.round(t.y/U), n = L.length, fh = n > 8 ? 5 : 6;
  const INK = [14, 8, 22], WIN = hex('#ffd88a');
  let y = ay;
  // a shadow and a little clearing
  p.ellipse(ax - 12, ay - 2, ax + 14, ay + 4, MEADOW[0]);
  L.forEach((f, i) => {
    const w = Math.max(7, Math.round(f.w*.24)), h = i === 0 ? fh + 3 : fh, cx = ax + Math.round(f.dx*.24), x0 = cx - (w >> 1), m = MAT[f.mat] || RAMPS.stone;
    for (let yy = y - h; yy < y; yy++) for (let xx = x0; xx < x0 + w; xx++){
      let c = q(m, .82 - (xx - x0)/w*.6, xx, yy);
      if (f.mat === 'timber' && (xx === x0 || xx === x0 + w - 1 || yy === y - h || (xx - x0) % 5 === 0)) c = q(RAMPS.timber, .6 - (xx - x0)/w*.3, xx, yy);
      if (f.mat === 'brick' && (yy - y) % 2 === 0 && (xx + yy) % 4 === 0) c = RAMPS.brick[1];
      p.set(xx, yy, c);
    }
    for (let yy = y - h; yy < y; yy++){ p.set(x0 - 1, yy, INK); p.set(x0 + w, yy, INK); }
    for (let xx = x0 - 1; xx <= x0 + w; xx++) p.set(xx, y - h - 1, INK);    // a ledge between floors
    if (i === 0){ p.rect(cx - 1, y - 5, cx + 1, y - 1, INK); p.set(cx, y - 5, RAMPS.wood[2]); }   // the door
    else { const wx = cx + (i % 2 ? 1 : -2); p.rect(wx, y - h + 2, wx + 1, y - 2, WIN); }        // a lit window
    if (f.ex.some(e => e.startsWith('balcony'))){ const bx = f.ex.includes('balcony_l') ? x0 - 3 : x0 + w + 1; p.rect(bx, y - 2, bx + 2, y - 1, RAMPS.wood[1]); }
    if (f.ex.some(e => e.startsWith('turret'))){ const tx = f.ex.includes('turret_l') ? x0 - 2 : x0 + w; p.rect(tx, y - h - 3, tx + 1, y - 1, RAMPS.stone[3]); p.set(tx, y - h - 4, INK); }
    if (f.ex.some(e => e.startsWith('chimney'))){ const tx = f.ex.includes('chimney_l') ? x0 + 1 : x0 + w - 2; p.rect(tx, y - h - 3, tx + 1, y - h - 1, RAMPS.brick[2]); }
    y -= h + 1;
  });
  // a pointed roof in the school's colours, with a crooked tip
  const top = L[n - 1], cx = ax + Math.round(top.dx*.24), r = RAMPS[ROOF[t.look && t.look.school] || 'red'], rh = 11;
  for (let k = 0; k < rh; k++){ const half = Math.max(0, Math.round((rh - k)*.62)), lean = k > rh*.65 ? 1 : 0;
    for (let xx = cx - half; xx <= cx + half; xx++) p.set(xx + lean, y - k, xx === cx - half || xx === cx + half ? INK : q(r, .8 - (xx - cx + half)/(2*half + 1)*.6, xx, y - k)); }
  p.set(cx + 1, y - rh, INK);
  return {id:t.id, x:t.x, y:t.y, top:(y - rh)*U, you:!!t.you, school:t.look && t.look.school, kinds};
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
