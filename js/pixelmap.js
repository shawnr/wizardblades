// The world map in pixel art (?art=pixel). The island is painted once at one art pixel per 2 world
// units (800 x 450) over the exact shape the server checks (plotOk), with the no-build mountains
// in their box, a river, beaches, shallows and seeded trees. Mini hodge-podge towers stand on it,
// one per wizard, seeded from the tower so each keeps its look. Pan and zoom use the old camera.
import { plotOk, VW, VH } from './art.js';
import { RAMPS, q, Pix } from './hodge.js';
import { hash } from './figures.js';
import { sprite, sheet } from './pixel.js';

export const U = 2;                 // world units per art pixel
const AW = VW/U, AH = VH/U;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);
const SEA = ramp('#060c22', '#0a1430', '#0e1c40', '#14284e', '#1c3a62');
const SHALLOW = ramp('#16406a', '#1e5a86', '#2a74a0', '#4a96bc');
const SAND = ramp('#6a5434', '#9a7c50', '#c8a878', '#e2c898');
const GRASS = ramp('#14301e', '#1e4428', '#2a5a34', '#3a7040', '#4e884c', '#68a25a');
const ROCK = ramp('#1e1a32', '#2e2848', '#463c66', '#5e5486', '#8a80aa', '#e8e6f4');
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

let base = null, baseKey = '';
// the island with its towers' clearings; cached until the set of towers changes
export function mapPicture(towers = []){
  const key = towers.map(p => `${p.id || p.name}@${Math.round(p.x)},${Math.round(p.y)}:${p.floors || 1}:${p.look && p.look.school}`).join('|');
  if (base && key === baseKey) return base;
  const p = new Pix(AW, AH);
  const river = riverPts();
  const nearRiver = (x, y) => river.some(([rx, ry]) => Math.abs(rx - x) < 14 && Math.abs(ry - y) < 14 && Math.hypot(rx - x, ry - y) < 10);
  for (let ay = 0; ay < AH; ay++) for (let ax = 0; ax < AW; ax++){
    const x = ax*U + 1, y = ay*U + 1, d = islandD(x, y), land = isLand(x, y);
    let col;
    if (!land) col = d < 1.07 ? q(SHALLOW, 1 - (d - 1)/.07, ax, ay) : q(SEA, .6 + .25*Math.sin(ax*.105 + ay*.25)*Math.sin(ay*.065) - (d - 1)*.4, ax, ay, .9);
    else if (d > .965 && plotE(x, y) > .82) col = q(SAND, .5 + (1 - d)*8, ax, ay);
    else if (inMountains(x, y)) col = q(ROCK, .12 + (ridge(x) - y)/300, ax, ay);
    else col = q(GRASS, .35 + (1 - Math.min(1, d))*.55 + .08*Math.sin(ax*.15)*Math.cos(ay*.185), ax, ay);
    p.set(ax, ay, col);
  }
  // the river, with a lighter middle
  for (const [rx, ry] of river){ const ax = Math.round(rx/U), ay = Math.round(ry/U); for (let k = -2; k <= 2; k++){ const c = SHALLOW[Math.abs(k) > 1 ? 1 : k ? 2 : 3]; p.set(ax + k, ay, c); p.set(ax, ay + k, c); } }
  // mountains: overlapping peaks along the ridge, lit from the upper left, snow on top
  let s = 21; const R = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  for (let i = 0; i < 26; i++){
    const wx = 520 + i*24 + R()*16, top = 120 + Math.abs(i - 12.5)*5 + R()*40, base = ridge(wx) - 4;
    if (!inMountains(wx, base)) continue;
    const mx = Math.round(wx/U), my = Math.round(base/U), mh = Math.round((base - top)/U);
    for (let k = 0; k < mh; k++){ const half = Math.round((mh - k)*.9); for (let xx = mx - half; xx <= mx + half; xx++){
      const lit = xx < mx - (k & 1), snow = k > mh*.74, edge = xx === mx - half || xx === mx + half;
      p.set(xx, my - k, edge && !lit ? ROCK[1] : snow ? ROCK[lit ? 5 : 4] : q(ROCK, lit ? .62 - k/mh*.1 : .28, xx, my - k)); } }
  }
  // trees, kept clear of tower plots and the river
  s = 77;
  for (let i = 0; i < 260; i++){
    const x = 140 + R()*1320, y = 150 + R()*660;
    if (!isLand(x, y) || inMountains(x, y) || islandD(x, y) > .93 || nearRiver(x, y) || towers.some(t => Math.hypot(t.x - x, t.y - y) < 56)) continue;
    const ax = Math.round(x/U), ay = Math.round(y/U), big = R() < .4, h = big ? 12 : 9, r = big ? 5 : 4;
    p.ellipse(ax - 4, ay - 1, ax + 4, ay + 2, GRASS[0]);                            // shadow
    p.rect(ax, ay - 3, ax + 1, ay, RAMPS.wood[1]);                                   // trunk
    p.ellipse(ax - r, ay - h, ax + r, ay - 3, GRASS[1]);
    p.ellipse(ax - r + 1, ay - h, ax + r - 2, ay - 5, GRASS[3]);
    p.ellipse(ax - r + 2, ay - h + 1, ax, ay - h + 4, GRASS[4 + (i % 2)]);           // lit from the upper left
  }
  // the towers
  const marks = [];
  for (const t of [...towers].sort((a, b) => a.y - b.y)) marks.push(miniTower(p, t));
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
  cv.getContext('2d').putImageData(new ImageData(p.d, AW, AH), 0, 0);
  base = {canvas:cv, marks, pix:p}; baseKey = key;
  return base;
}

// a small hodge-podge tower: up to 8 stubby floors, each its own width, offset and material,
// and a roof in the school's colours. Returns where its top and its door are, in world units.
const MATS = [RAMPS.stone, RAMPS.brick, RAMPS.plaster, RAMPS.wood, RAMPS.mossy, RAMPS.slate];
export function miniTower(p, t){
  const R = (() => { let s = hash(`${t.id || t.name}:mini`) || 1; return () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296; })();
  const n = Math.max(1, Math.min(8, t.floors || 1)), ax = Math.round(t.x/U), ay = Math.round(t.y/U);
  let y = ay, cx = ax;
  const INK = [14, 8, 22], WIN = hex('#ffd88a');
  // a shadow and a little clearing
  p.ellipse(ax - 13, ay - 2, ax + 13, ay + 4, GRASS[0]);
  for (let i = 0; i < n; i++){
    const w = i === 0 ? 14 : 10 + Math.floor(R()*7), h = i === 0 ? 9 : 6 + Math.floor(R()*2), m = MATS[Math.floor(R()*MATS.length)];
    if (i) cx = Math.max(ax - 4, Math.min(ax + 4, cx + Math.round((R() - .5)*5)));
    const x0 = cx - (w >> 1);
    for (let yy = y - h; yy < y; yy++) for (let xx = x0; xx < x0 + w; xx++) p.set(xx, yy, q(m, .8 - (xx - x0)/w*.55, xx, yy));
    for (let yy = y - h; yy < y; yy++){ p.set(x0 - 1, yy, INK); p.set(x0 + w, yy, INK); }
    for (let xx = x0 - 2; xx <= x0 + w + 1; xx++) p.set(xx, y - h - 1, INK);    // a ledge between floors
    for (let xx = x0 - 1; xx <= x0 + w; xx++) p.set(xx, y - h, q(m, .95, xx, y - h));
    if (i === 0){ p.rect(cx - 1, y - 5, cx + 1, y - 1, INK); p.set(cx, y - 5, RAMPS.wood[2]); }   // the door
    else { const wx = cx + (i % 2 ? 2 : -3); p.rect(wx, y - h + 2, wx + 1, y - 2, WIN); p.set(wx, y - 2, RAMPS.gold[2]); }   // a lit window
    if (R() < .25 && i){ const bx = R() < .5 ? x0 - 3 : x0 + w + 1; p.rect(bx, y - 2, bx + 2, y - 1, RAMPS.wood[1]); }   // a little balcony
    y -= h + 1;
  }
  // a pointed roof in the school's colours, with a crooked tip
  const r = RAMPS[ROOF[t.look && t.look.school] || 'red'], rh = 11;
  for (let k = 0; k < rh; k++){ const half = Math.max(0, Math.round((rh - k)*.62)), lean = k > rh*.65 ? 1 : 0;
    for (let xx = cx - half; xx <= cx + half; xx++) p.set(xx + lean, y - k, xx === cx - half || xx === cx + half ? INK : q(r, .8 - (xx - cx + half)/(2*half + 1)*.6, xx, y - k)); }
  p.set(cx + 1, y - rh, INK);
  return {id:t.id, x:t.x, y:t.y, top:(y - rh)*U, you:!!t.you, school:t.look && t.look.school};
}

// draw one atlas sprite straight onto the screen canvas at a world point, scaled with the map
export function worldSprite(c, name, x, y, cam, o = {}){
  const s = sprite(name); if (!s) return;
  const k = cam.s*U*(o.scale || 1);
  c.save(); c.imageSmoothingEnabled = false;
  c.setTransform(o.flip ? -k : k, 0, 0, k, cam.ox + x*cam.s, cam.oy + y*cam.s);
  c.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, -s.ax, -s.ay, s.w, s.h);
  c.restore();
}
