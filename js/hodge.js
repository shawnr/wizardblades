// Hodge-podge towers in pixel art. Wizards are clever but poor builders: every floor gets its own
// width, material and add-ons (balconies, awnings, chimneys, turrets...), picked by a seed from the
// tower's id and the floor number, so a tower looks the same on every visit and no two match.
// Ported from the mock-up generator (tools/art and art/rpg-test hodge.py). Pixels are written
// straight into a buffer once per change of the tower, then cached as a canvas.
import { hash } from './figures.js';

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);
export const RAMPS = {
  stone: ramp('#1e1c2a', '#36324a', '#544e6a', '#7a728e', '#a49cb4'),
  brick: ramp('#3a140e', '#6a2a1a', '#94402a', '#b85c3a', '#d88a5a'),
  plaster: ramp('#6a5a48', '#9a8a70', '#c8b894', '#e4d6b2', '#f6ecd0'),
  timber: ramp('#1a0e08', '#2e1a10', '#4a2c18', '#664024', '#845834'),
  slate: ramp('#141a26', '#222c3e', '#344258', '#4a5c76', '#687e98'),
  mossy: ramp('#1a2018', '#2e3a2a', '#465440', '#62705a', '#828e74'),
  wood: ramp('#2a160c', '#4e2c16', '#7a4a24', '#a46c38', '#c8925a'),
  gold: ramp('#5a3a10', '#9a6a1c', '#d8a030', '#f6d060', '#fff4b0'),
  metal: ramp('#22283a', '#46506a', '#7a86a2', '#b0bcd4', '#eaf0ff'),
  red: ramp('#3a0c14', '#6e1620', '#a8242a', '#d8443a', '#f4785a'),
  green: ramp('#0e2a1a', '#1a4a2a', '#2a7438', '#46a04a', '#80cc6a'),
  blue: ramp('#0e1440', '#1a2a74', '#2a48a8', '#4874d8', '#80aaf4'),
  purple: ramp('#1e0c34', '#3a1a5e', '#5e2e8e', '#8a4cbc', '#b882e4'),
  teal: ramp('#0a2a32', '#124a54', '#1e7480', '#34a4a8', '#6ad4cc'),
  plum: ramp('#2a0e22', '#4e1a3a', '#7a2e58', '#a84a7a', '#d47aa4'),
};
const ROOF = {fire:'red', hedge:'green', seeing:'blue', trickery:'purple', weather:'teal'};
const INK = [14, 8, 22];
const B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map(r => r.map(v => v/16 - .5));
// a colour from a ramp at brightness v (0-1), ordered-dithered by position
export const q = (r, v, x, y, dith = .6) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v*(r.length - 1) + .5 + B4[y & 3][x & 3]*dith)))];

// a plain RGBA pixel buffer with the few drawing calls the tower needs
export class Pix {
  constructor(w, h){ this.w = w; this.h = h; this.d = new Uint8ClampedArray(w*h*4); }
  set(x, y, c, a = 255){ x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y*this.w + x)*4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; }
  get(x, y){ const i = (y*this.w + x)*4; return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]]; }
  // fn(x, y) -> colour or null, over [x0, x1) x [y0, y1)
  fill(x0, y0, x1, y1, fn){ for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(this.w, x1); x++){ const c = fn(x, y); if (c) this.set(x, y, c); } }
  rect(x0, y0, x1, y1, c){ this.fill(x0, y0, x1 + 1, y1 + 1, () => c); }   // inclusive, like PIL
  line(x0, y0, x1, y1, c){
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;){ this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2*e; if (e2 >= dy){ e += dy; x0 += sx; } if (e2 <= dx){ e += dx; y0 += sy; } }
  }
  ellipse(x0, y0, x1, y1, c, outline = false){
    const cx = (x0 + x1)/2, cy = (y0 + y1)/2, rx = (x1 - x0)/2 + .5, ry = (y1 - y0)/2 + .5;
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++){
      const v = ((x - cx)/rx)**2 + ((y - cy)/ry)**2;
      if (v <= 1 && (!outline || v > .5)) this.set(x, y, c);
    }
  }
  darken(x0, y0, x1, y1, k){ for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(this.w, x1); x++){ const i = (y*this.w + x)*4; if (this.d[i + 3]){ this.d[i] *= k; this.d[i + 1] *= k; this.d[i + 2] *= k; } } }
}

// a seeded random source for one floor
function rand(seed){ let s = seed >>> 0 || 1; return () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296; }

// each floor kind: its usual material, the widths it comes in, its height, and its add-ons.
// An add-on given as a list means "one of these".
export const STYLE = {
  hearth:      {mat:'square',  w:[50],     h:34, ex:['door', 'stairs']},
  kitchen:     {mat:'round',   w:[40, 44], h:30, ex:[['chimney_l', 'chimney_r'], 'awning']},
  library:     {mat:'timber',  w:[58, 64], h:34, ex:['boxes']},
  garden:      {mat:'planks',  w:[48, 54], h:30, ex:['balcony', 'plants', 'awning']},
  observatory: {mat:'round',   w:[28, 32], h:28, ex:['telescope', 'balcony', 'turret']},
  forge:       {mat:'brick',   w:[40, 46], h:28, ex:[['chimney_l', 'chimney_r']]},
  mirrors:     {mat:'octagon', w:[34, 40], h:30, ex:['banner']},
  rooftop:     {mat:'planks',  w:[48, 54], h:26, ex:['balcony', 'plants']},
  hall:        {mat:'octagon', w:[40, 44], h:32, ex:['banner']},
  workshop:    {mat:'planks',  w:[42, 48], h:28, ex:['pipe', 'sign']},
  bathhouse:   {mat:'timber',  w:[44, 48], h:28, ex:['pipe', 'steam']},
  armory:      {mat:'brick',   w:[38, 42], h:28, ex:['banner', 'sign']},
  scriptorium: {mat:'square',  w:[32, 36], h:30, ex:['sign']},
  belfry:      {mat:'square',  w:[28, 30], h:34, ex:['bell']},
  alchemy:     {mat:'round',   w:[32, 36], h:28, ex:['bubbles']},
  dormitory:   {mat:'timber',  w:[44, 50], h:30, ex:['boxes', 'awning']},
  menagerie:   {mat:'planks',  w:[46, 52], h:30, ex:['balcony', 'plants']},
  music:       {mat:'planks',  w:[38, 42], h:28, ex:['balcony', 'notes']},
  tearoom:     {mat:'timber',  w:[46, 50], h:30, ex:['awning', 'steam']},
  nooks:       {mat:'round',   w:[40, 46], h:28, ex:['boxes']},
  gameroom:    {mat:'planks',  w:[42, 48], h:28, ex:['sign', 'awning']},
  sauna:       {mat:'timber',  w:[34, 38], h:26, ex:['pipe', 'steam']},
  gym:         {mat:'brick',   w:[42, 46], h:28, ex:['sign']},
  laundry:     {mat:'planks',  w:[44, 50], h:28, ex:['balcony', 'steam']},
  pantry:      {mat:'square',  w:[34, 38], h:26, ex:['boxes']},
  jokeshop:    {mat:'octagon', w:[36, 40], h:30, ex:['sign', 'awning']},
  lostfound:   {mat:'timber',  w:[38, 44], h:28, ex:['boxes', 'sign']},
  gallery:     {mat:'square',  w:[50, 56], h:32, ex:['banner']},
  ballroom:    {mat:'octagon', w:[52, 58], h:34, ex:['balcony', 'notes']},
  hatroom:     {mat:'round',   w:[34, 38], h:30, ex:['turret']},
  trophy:      {mat:'brick',   w:[38, 42], h:30, ex:['banner']},
  owlery:      {mat:'round',   w:[30, 34], h:30, ex:['turret', 'balcony']},
  maze:        {mat:'planks',  w:[54, 60], h:30, ex:['plants', 'balcony']},
};
const AWNINGS = ['red', 'green', 'teal', 'purple'];
export const WARM = {hearth:'#ffb060', kitchen:'#ffbf70', library:'#ffd88a', garden:'#c8ff9a', observatory:'#9cc6ff', forge:'#ff8a40', mirrors:'#ff9ee8',
  rooftop:'#8ff6ee', hall:'#ffe08a', workshop:'#ffc070', bathhouse:'#a8e0ff', armory:'#c8d0f0', scriptorium:'#ffe0a8', belfry:'#ffd36e', alchemy:'#9effa8',
  dormitory:'#e0c8ff', menagerie:'#ffe08a', music:'#ffa8d8', tearoom:'#ffc8a0',
  nooks:'#c8b0ff', gameroom:'#b8ff9a', sauna:'#ffb080', gym:'#ffd0a0', laundry:'#bfe6ff', pantry:'#ffd890', jokeshop:'#ff9ee8', lostfound:'#e8d8a0',
  gallery:'#ffd8a8', ballroom:'#ffe0f0', hatroom:'#d8b8ff', trophy:'#ffe070', owlery:'#f0d0a0', maze:'#9cff9a'};

// The shape of every floor: {kind, idx, mat, w, h, dx (offset of its middle), ex (add-ons), awning}.
// Pure: the same tower id and floor list always give the same shapes.
export function layout(id, floors){
  let cx = 0, prevW = null;
  return floors.map((f, i) => {
    const S = STYLE[f.kind] || STYLE.hearth, R = rand(hash(`${id}:${f.idx}:${f.kind}`));
    const w = i === 0 ? S.w[0] : S.w[Math.floor(R()*S.w.length)];
    // lean a little left or right, but never hang more than half off the floor below
    if (i > 0){ const lim = Math.max(2, Math.floor((prevW - w)/2) + Math.floor(Math.min(w, prevW)*.3)); cx = Math.max(-lim, Math.min(lim, cx + Math.round((R() - .5)*12))); cx = Math.max(-24, Math.min(24, cx)); }
    const ex = S.ex.map(e => Array.isArray(e) ? e[Math.floor(R()*e.length)] : e);
    if (ex.includes('balcony')) ex[ex.indexOf('balcony')] = R() < .5 ? 'balcony_l' : 'balcony_r';
    if (ex.includes('turret')) ex[ex.indexOf('turret')] = R() < .5 ? 'turret_l' : 'turret_r';
    if (i > 0 && R() < .25) ex.push('patch');   // somebody mended it with whatever was lying about
    prevW = w;
    return {kind:f.kind, idx:f.idx, mat:S.mat, w, h:S.h, dx:cx, ex, awning:AWNINGS[Math.floor(R()*AWNINGS.length)], seed:hash(`${id}:${f.idx}`)};
  });
}

export function wallFn(mat, x0, x1, y0, y1, seed){
  const st = RAMPS.stone, w = x1 - x0, R = rand(seed), jit = Array.from({length:400}, () => (R() - .5)*.12);
  const rel = x => (x - x0)/Math.max(1, w - 1);
  if (mat === 'round') return (x, y) => {
    const n = rel(x)*2 - 1, row = Math.floor((y - y0)/5), off = 3*(row % 2);
    const mortar = (y - y0) % 5 === 4 || (x - x0 + off) % 9 === 8;
    return q(st, .66 - n*.4 - Math.abs(n)**3*.3 + (mortar ? -.18 : jit[(row*7 + Math.floor((x - x0 + off)/9)) % 400]), x, y);
  };
  if (mat === 'square') return (x, y) => {
    const side = x >= x1 - 5, row = Math.floor((y - y0)/5), off = 4*(row % 2);
    const mortar = (y - y0) % 5 === 4 || (x - x0 + off) % 10 === 9;
    const quoin = (x - x0 < 4 || (x1 - 5 - x >= 0 && x1 - 5 - x < 3)) && row % 2 === 0;
    let v = (side ? .28 : .62) - rel(x)*.12 + (mortar ? -.18 : jit[(row*5 + Math.floor((x - x0 + off)/10)) % 400]);
    if (quoin && !mortar) v += .16;
    return q(st, v, x, y);
  };
  if (mat === 'octagon') return (x, y) => {
    const t = rel(x), face = t < .22 ? 0 : t < .78 ? 1 : 2, row = Math.floor((y - y0)/5), off = 3*(row % 2);
    const mortar = (y - y0) % 5 === 4 || (x - x0 + off) % 8 === 7;
    let v = [.74, .5, .26][face] + (mortar ? -.18 : jit[(row*3 + Math.floor((x - x0)/8)) % 400]);
    if (Math.abs(t - .22) < .02 || Math.abs(t - .78) < .02) v -= .25;
    return q(RAMPS.mossy, v, x, y);
  };
  if (mat === 'brick') return (x, y) => {
    const row = Math.floor((y - y0)/3), off = 3*(row % 2);
    const mortar = (y - y0) % 3 === 2 || (x - x0 + off) % 6 === 5;
    return q(RAMPS.brick, .62 - rel(x)*.35 + (mortar ? -.3 : jit[(row*11 + Math.floor((x - x0 + off)/6)) % 400]*2), x, y);
  };
  if (mat === 'timber') return (x, y) => {
    const lx = x - x0, ly = y - y0, h = y1 - y0;
    let beam = ly < 2 || ly >= h - 2 || lx < 2 || lx >= w - 2 || lx % 12 < 2;
    const bay = Math.floor(lx/12);
    let d = (lx % 12) - Math.floor(ly*12/Math.max(1, h));
    if (bay % 2 === 0) d = (lx % 12) - (11 - Math.floor(ly*12/Math.max(1, h)));
    if (Math.abs(d) < 1 && lx % 12 > 2 && lx % 12 < 11) beam = true;
    if (beam) return q(RAMPS.timber, .6 - rel(x)*.35, x, y);
    return q(RAMPS.plaster, .66 - rel(x)*.3 + ((x*3 + y*7) % 13 === 0 ? -.12 : 0), x, y);
  };
  return (x, y) => {   // planks
    const lx = x - x0, seam = lx % 5 === 4;
    let v = .6 - rel(x)*.35 + (seam ? -.3 : 0) + ((Math.floor(lx/5)*7) % 5)*.03;
    if ((y - y0) % 9 === 3 && lx % 5 === 1) v += .3;
    return q(RAMPS.wood, v, x, y);
  };
}

export function archWindow(p, cx, top, w, h, inner, frame = RAMPS.stone){
  const r = Math.floor(w/2);
  const inside = (x, y, pad = 0) => { const rr = r - pad; return y < top + r ? (x - cx)**2 + (y - (top + r))**2 <= rr*rr : Math.abs(x - cx) <= rr && y < top + h - pad; };
  p.fill(cx - r - 1, top - 1, cx + r + 2, top + h + 1, (x, y) => inside(x, y, 2) ? inner(x, y) : inside(x, y) ? q(frame, x < cx ? .7 : .35, x, y) : null);
}

const MARGIN = 34, ROOF_H = 46;
// Draw a whole tower. floors: the game's floor list; building: {kind, done, need} or null.
// Returns {pix, w, h, ground (y of the ground line), cx, floors:[{idx, kind, x0, y0, x1, y1, windows:[{x, y}]}], roofTip, scaffold}
export function drawTower(id, floors, school = 'fire', building = null){
  const shapes = layout(id, floors);
  const maxW = Math.max(60, ...shapes.map(s => s.w + 2*Math.abs(s.dx)));
  const W = maxW + MARGIN*2, H = shapes.reduce((a, s) => a + s.h + 2, 0) + ROOF_H + 34;
  const p = new Pix(W, H), cx0 = Math.floor(W/2), ground = H - 4;
  const out = [];
  let y = ground, prev = null;
  shapes.forEach((s, i) => {
    const R = rand(s.seed + 1), cx = cx0 + s.dx, half = Math.floor(s.w/2);
    const x0 = cx - half, x1 = cx + half, y0 = y - s.h, y1 = y, ex = s.ex;
    p.fill(x0, y0, x1, y1, wallFn(s.mat, x0, x1, y0, y1, s.seed));
    p.line(x0 - 1, y0, x0 - 1, y1 - 1, INK); p.line(x1, y0, x1, y1 - 1, INK);
    // the ledge on top
    const lr = s.mat === 'timber' ? RAMPS.timber : RAMPS.slate;
    for (let xx = x0 - 2; xx < x1 + 2; xx++){ const n = (xx - x0)/Math.max(1, s.w); p.set(xx, y0 - 1, q(lr, .85 - n*.4, xx, y0)); p.set(xx, y0, q(lr, .45 - n*.35, xx, y0)); }
    p.line(x0 - 2, y0 - 2, x1 + 1, y0 - 2, INK);
    // jetty brackets where this floor juts out over the one below
    if (prev && (x0 < prev[0] - 1 || x1 > prev[1] + 1)){
      for (const [bx, sg] of [[x0 + 2, 1], [x1 - 3, -1]]){
        if ((sg === 1 && x0 < prev[0] - 1) || (sg === -1 && x1 > prev[1] + 1))
          for (let k = 0; k < 7; k++){ p.set(bx + sg*Math.floor(k/2), y1 + k, RAMPS.timber[k < 3 ? 3 : 2]); p.set(bx + sg*Math.floor(k/2) + sg, y1 + k, RAMPS.timber[1]); }
      }
      p.line(x0, y1, x1 - 1, y1, RAMPS.timber[1]);
      p.darken(prev[0], y1 + 1, prev[1], y1 + 4, .6);
    }
    // windows, lit in the floor's own colour
    const warm = hex(WARM[s.kind] || '#ffb060'), rr = [hex('#2a1a10'), hex('#7a4a20'), warm, hex('#fff8e0')];
    const windows = [];
    if (ex.includes('door')){
      // the front door, and one window beside it
      const dx0 = cx - 14, dtop = y1 - 22;
      p.fill(dx0, dtop, dx0 + 16, y1, (x, yy) => { const r = 8; const inArch = yy < dtop + r ? (x - (dx0 + 8))**2 + (yy - (dtop + r))**2 <= r*r : true; if (!inArch) return null;
        const edge = yy < dtop + r ? (x - (dx0 + 8))**2 + (yy - (dtop + r))**2 > (r - 2)**2 : x < dx0 + 2 || x > dx0 + 13;
        return edge ? q(RAMPS.stone, x < dx0 + 8 ? .7 : .35, x, yy) : q(RAMPS.wood, .55 - ((x - dx0) % 4 === 0 ? .25 : 0), x, yy); });
      p.set(dx0 + 11, y1 - 10, RAMPS.gold[4]);
      const wx = cx + 13;
      archWindow(p, wx, y1 - 26, 12, 14, (X, Y) => q(rr, .95 - (Y - (y1 - 26))/16, X, Y));
      windows.push({x:wx, y:y1 - 19, w:8, h:12});
    } else {
      const nwin = s.w >= 46 ? 2 : 1;
      for (let k = 0; k < nwin; k++){
        const wx = cx + (nwin === 1 ? 0 : -Math.floor(s.w/4) + k*Math.floor(s.w/2)) + (nwin === 2 ? Math.floor(R()*5) - 2 : 0);
        const wy = y0 + 6 + Math.floor(R()*4), wh = s.h - 14;
        if (s.mat === 'square' || s.mat === 'brick' || s.mat === 'planks'){
          p.rect(wx - 4, wy, wx + 4, wy + wh, INK);
          p.fill(wx - 3, wy + 1, wx + 4, wy + wh, (X, Y) => X === wx || Y === wy + (wh >> 1) ? hex('#3a2418') : q(rr, .92 - (Y - wy)/(wh*2.6), X, Y));
          p.line(wx - 5, wy + wh + 1, wx + 5, wy + wh + 1, RAMPS.slate[3]);
        } else if (s.mat === 'timber'){
          p.rect(wx - 5, wy, wx + 5, wy + wh - 2, RAMPS.timber[1]);
          p.fill(wx - 4, wy + 1, wx + 5, wy + wh - 2, (X, Y) => (X - wx) % 3 === 0 || (Y - wy) % 4 === 0 ? RAMPS.timber[2] : q(rr, .95 - (Y - wy)/18, X, Y));
        } else {
          archWindow(p, wx, wy, 12, wh, (X, Y) => X === wx ? hex('#3a2418') : q(rr, .92 - (Y - wy)/(wh*2.6), X, Y));
        }
        windows.push({x:wx, y:wy + (wh >> 1), w:8, h:wh - 2});
        if (ex.includes('boxes')){ p.rect(wx - 6, wy + wh - 1, wx + 6, wy + wh + 1, RAMPS.wood[2]); for (let j = 0; j < 6; j++) p.set(wx - 5 + j*2, wy + wh - 2, [RAMPS.red[4], RAMPS.gold[4], RAMPS.green[3]][j % 3]); }
      }
    }
    const win = windows[0];
    // add-ons
    if (ex.includes('stairs')) for (let k = 0; k < 6; k++) p.rect(x1 + k*3, y1 - 3, x1 + 3 + k*3, y1 - 1, RAMPS.stone[3 - (k % 2)]);
    const chim = ex.find(e => e.startsWith('chimney'));
    if (chim){
      const left = chim === 'chimney_l', chx = left ? x0 - 6 : x1 + 1;
      p.fill(chx, y0 - 10, chx + 6, y1 - 6, (X, Y) => q(RAMPS.brick, .7 - (X - chx)*.08 - (Y % 3 === 2 ? .25 : 0), X, Y));
      p.rect(chx - 1, y0 - 12, chx + 6, y0 - 10, RAMPS.slate[3]);
    }
    if (ex.includes('awning') && win){
      const col = RAMPS[s.awning], ax0 = win.x - 8, ay = y0 + 3;
      for (let xx = ax0; xx < ax0 + 17; xx++){
        const stripe = Math.floor((xx - ax0)/3) % 2;
        for (let k = 0; k < 5; k++) p.set(xx, ay + k, stripe ? col[3 - Math.floor(k/3)] : RAMPS.plaster[4 - Math.floor(k/3)]);
        if ((xx - ax0) % 3 === 1) p.set(xx, ay + 5, stripe ? col[2] : RAMPS.plaster[3]);
      }
    }
    const bal = ex.find(e => e.startsWith('balcony'));
    if (bal){
      const right = bal === 'balcony_r', bx0 = right ? x1 : x0 - 14, bx1 = right ? x1 + 14 : x0, by = y1 - 4;
      p.rect(bx0, by, bx1, by + 1, RAMPS.wood[3]); p.line(bx0, by + 2, bx1, by + 2, RAMPS.wood[0]); p.line(bx0, by - 7, bx1, by - 7, RAMPS.wood[3]);
      for (let xx = bx0; xx <= bx1; xx += 3) p.line(xx, by - 7, xx, by, RAMPS.wood[2]);
      for (let k = 0; k < 5; k++) p.set(right ? bx0 + 2 : bx1 - 2, by + 3 + k, RAMPS.wood[1]);
      if (ex.includes('plants')) for (let j = 0; j < 8; j++){ const px = bx0 + 1 + j*2 - (right ? 0 : 1); p.line(px, by - 1, px + (j % 3) - 1, by - 5 - (j % 4), RAMPS.green[2 + j % 3]); if (j % 3 === 0) p.set(px, by - 6 - (j % 4), RAMPS.red[4]); }
    }
    const tur = ex.find(e => e.startsWith('turret'));
    if (tur){
      const tx0 = tur === 'turret_l' ? x0 - 9 : x1, tx1 = tx0 + 9;
      p.fill(tx0, y0 + 6, tx1, y1 - 2, (X, Y) => q(RAMPS.stone, .7 - (X - tx0)*.05 - (Y % 5 === 4 ? .2 : 0), X, Y));
      for (let k = 0; k < 12; k++){ const hf = Math.floor(6*(1 - k/12)); for (let xx = tx0 + 4 - hf; xx < tx0 + 5 + hf; xx++) p.set(xx, y0 + 6 - k, q(RAMPS.plum, .75 - (xx - tx0)*.06, xx, y0 + 6 - k)); }
      p.rect(tx0 + 3, y0 + 12, tx0 + 5, y0 + 16, hex('#ffd88a'));
      p.set(tx0 + 4, y0 - 7, RAMPS.gold[4]);
      windows.push({x:tx0 + 4, y:y0 + 14, w:3, h:4, small:true});
    }
    if (ex.includes('telescope')){ p.line(x1 - 4, y0 + 8, x1 + 12, y0 - 6, RAMPS.gold[3]); p.line(x1 - 4, y0 + 9, x1 + 12, y0 - 5, RAMPS.gold[2]); p.line(x1 + 10, y0 - 6, x1 + 14, y0 - 9, RAMPS.gold[4]); }
    if (ex.includes('pipe')){ p.line(x1 + 1, y0 + 4, x1 + 3, y0 + 4, RAMPS.metal[2]); p.line(x1 + 3, y0 + 4, x1 + 3, y1 + 10, RAMPS.metal[2]); p.line(x1 + 4, y0 + 4, x1 + 4, y1 + 10, RAMPS.metal[1]); }
    if (ex.includes('patch')){ const px = x0 + 3 + Math.floor(R()*7), py = y0 + 8; p.fill(px, py, px + 8, py + 7, (X, Y) => q(RAMPS.brick, .55 - ((Y - py) % 3 === 2 ? .3 : 0) - ((X + Math.floor((Y - py)/3)*3) % 6 === 5 ? .25 : 0), X, Y)); }
    if (ex.includes('sign')){ p.line(x1, y0 + 6, x1 + 8, y0 + 6, RAMPS.wood[1]); p.rect(x1 + 3, y0 + 7, x1 + 11, y0 + 13, RAMPS.wood[3]); p.line(x1 + 5, y0 + 10, x1 + 9, y0 + 10, RAMPS.wood[0]); }
    if (ex.includes('banner')){ const bx = x0 + 3; p.rect(bx, y0 + 3, bx + 5, y1 - 8, RAMPS.purple[3]); p.set(bx + 1, y1 - 7, RAMPS.purple[3]); p.rect(bx + 1, y1 - 7, bx + 4, y1 - 7, RAMPS.purple[3]); p.set(bx + 2, y1 - 6, RAMPS.purple[3]); p.line(bx + 5, y0 + 3, bx + 5, y1 - 8, RAMPS.purple[1]); }
    if (ex.includes('bell')){ const bx = x1 + 2; p.line(x1, y0 + 4, bx + 5, y0 + 4, RAMPS.wood[1]); p.ellipse(bx, y0 + 5, bx + 6, y0 + 12, RAMPS.gold[3]); p.rect(bx, y0 + 10, bx + 6, y0 + 11, RAMPS.gold[2]); p.set(bx + 3, y0 + 13, RAMPS.gold[1]); }
    out.push({idx:s.idx, kind:s.kind, x0, y0, x1, y1, windows, ex, cx});
    prev = [x0, x1];
    y = y0 - 2;
  });
  // on top: scaffolding for a floor going up, or a crooked roof in the school's colours
  const top = y, last = out[out.length - 1] || {x0:cx0 - 25, x1:cx0 + 25, cx:cx0};
  let scaffold = null, roofTip;
  if (building){
    const k = Math.max(0, Math.min(1, building.done/Math.max(1, building.need))), x0 = last.x0, x1 = last.x1, cx = last.cx;
    const built = Math.round(26*k);
    if (built > 0) p.fill(x0 + 2, top - built, x1 - 2, top, (X, Y) => q(RAMPS.stone, .6 - (Y % 5 === 4 ? .2 : 0) - (X - x0)/80, X, Y));
    for (const xx of [x0 - 2, cx, x1 + 1]) p.line(xx, top, xx, top - 26, RAMPS.wood[3]);
    for (const yy of [top - 9, top - 18, top - 26]) p.line(x0 - 4, yy, x1 + 3, yy, RAMPS.wood[2]);
    p.line(x1 + 1, top - 26, x1 + 1, top - 44, RAMPS.wood[3]); p.line(x1 + 2, top - 26, x1 + 2, top - 44, RAMPS.wood[2]);
    p.line(x1 + 1, top - 44, x1 + 26, top - 40, RAMPS.wood[3]); p.line(x1 + 24, top - 40, x1 + 24, top - 20, hex('#b4aa96'));
    p.rect(x1 + 20, top - 20, x1 + 28, top - 13, RAMPS.wood[2]); p.line(x1 + 20, top - 20, x1 + 28, top - 13, RAMPS.wood[1]);
    scaffold = {x0, x1, top, built, k, cx};
    roofTip = {x:cx, y:top - 26};
  } else {
    const r = RAMPS[ROOF[school] || 'red'], cx = last.cx, half0 = Math.floor((last.x1 - last.x0)/2) + 6, rh = 40;
    for (let k = 0; k < rh; k++){
      const t = k/rh, half = Math.floor(half0*(1 - t)), bend = Math.floor(6*t*t);
      for (let xx = cx - half + bend; xx <= cx + half + bend; xx++){ const n = (xx - cx - bend)/Math.max(1, half); p.set(xx, top - k, q(r, .7 - n*.4 + ((top - k) % 4 === 0 ? -.2 : 0), xx, top - k)); }
      p.set(cx - half + bend - 1, top - k, INK); p.set(cx + half + bend + 1, top - k, INK);
    }
    p.line(cx - half0 - 1, top + 1, cx + half0 + 1, top + 1, INK);
    roofTip = {x:cx + 6, y:top - rh - 2};
  }
  return {pix:p, w:W, h:H, ground, cx:cx0, floors:out, roofTip, scaffold};
}

// The inside of a floor, as a cutaway: the back wall in the floor's own material (dimmer, it's
// indoors), a plank floor, an arched window onto the night, and sconces either side.
// w, h in art pixels; floorY is where the floor boards start. Returns {pix, lights, window}.
export function drawRoom(kind, w, h, floorY, seed = 1){
  const S = STYLE[kind] || STYLE.hearth, p = new Pix(w, h);
  const wall = wallFn(S.mat === 'round' ? 'square' : S.mat, 0, w, 0, floorY, seed);
  p.fill(0, 0, w, floorY, (x, y) => { const c = wall(x, y), k = .55 + .25*(y/floorY); return [c[0]*k, c[1]*k, c[2]*k]; });
  // a beam along the ceiling and posts at the sides
  p.fill(0, 0, w, 5, (x, y) => q(RAMPS.timber, .55 - y*.08, x, y));
  for (const x0 of [0, w - 6]) p.fill(x0, 0, x0 + 6, floorY, (x, y) => q(RAMPS.timber, .6 - (x - x0)*.07, x, y));
  // the floor boards, darker towards the front
  p.fill(0, floorY, w, h, (x, y) => { const ly = y - floorY, board = Math.floor((x + (ly >> 3)*7)/14); return q(RAMPS.wood, .5 - ly/(h - floorY)*.35 + ((x + (ly >> 3)*7) % 14 === 0 ? -.25 : 0) + (board % 3)*.04, x, y); });
  p.line(0, floorY, w - 1, floorY, INK);
  // a window onto the night sky, with a moon
  const lights = [], ww = Math.max(16, Math.min(28, Math.floor(w*.12))), wh = Math.floor(floorY*.42), wx = Math.floor(w/2), wy = Math.floor(floorY*.16);
  if (kind !== 'rooftop'){
    const sky = ramp('#0a0a2a', '#141448', '#22286a', '#3a3a8a');
    let st = seed >>> 0 || 1; const stars = new Set(); for (let i = 0; i < ww*wh/30; i++){ st = (st*1664525 + 1013904223) >>> 0; stars.add(`${wx - (ww >> 1) + st % ww},${wy + (st >> 8) % wh}`); }
    archWindow(p, wx, wy, ww, wh, (x, y) => {
      if ((x - (wx + 4))**2 + (y - (wy + 9))**2 <= 12) return (x - (wx + 5))**2 + (y - (wy + 8))**2 > 3 ? hex('#fff6d8') : hex('#e8dcb0');
      if (stars.has(`${x},${y}`)) return [220, 220, 255];
      if (x === wx || y === wy + (wh >> 1)) return hex('#3a2418');
      return q(sky, (y - wy)/wh*.9 + .05, x, y);
    });
  } else {
    // the rooftop is open to the sky
    p.fill(6, 5, w - 6, floorY, (x, y) => q(ramp('#0a0826', '#110d36', '#1a1448', '#251a58'), y/floorY, x, y, .9));
  }
  // sconces
  for (const sx of [Math.floor(w*.2), Math.floor(w*.8)]){
    const sy = Math.floor(floorY*.38);
    p.rect(sx - 1, sy, sx + 1, sy + 4, RAMPS.metal[2]); p.rect(sx - 2, sy + 4, sx + 2, sy + 5, RAMPS.metal[1]);
    p.set(sx, sy - 1, hex('#fff4b0')); p.set(sx, sy - 2, hex('#ffb060'));
    lights.push({x:sx, y:sy - 2, r:22, col:hex(WARM[kind] || '#ffb060'), a:.45});
  }
  return {pix:p, lights, window:{x:wx, y:wy + (wh >> 1)}};
}
