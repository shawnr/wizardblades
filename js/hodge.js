// Hodge-podge towers in pixel art. Wizards are clever but poor builders: every floor gets its own
// width, material and add-ons (balconies, awnings, chimneys, turrets...), picked by a seed from the
// tower's id and the floor number, so a tower looks the same on every visit and no two match.
// Ported from the mock-up generator (tools/art and art/rpg-test hodge.py). Pixels are written
// straight into a buffer once per change of the tower, then cached as a canvas.
import { hash } from './figures.js';
import { wall, front, R7 } from './facade.js';

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);
// a ramp from one colour: shadows slide toward violet, lights toward warm cream, the way the
// characters are shaded (tools/art/hs.py hsramp)
export function hsramp(h, n = 5, dark = .7, light = .36){
  const c = hex(h), cool = [40, 22, 70], warm = [255, 246, 214], out = [];
  for (let i = 0; i < n; i++){
    const t = i/(n - 1)*2 - 1;
    if (t < 0){ const k = -t*dark*1.15; out.push(c.map((v, j) => v*(1 - k) + (v*.35 + cool[j]*.65)*k)); }
    else out.push(c.map((v, j) => v*(1 - t*light) + warm[j]*t*light));
  }
  return out.map(c => c.map(v => Math.max(0, Math.min(255, Math.round(v)))));
}
export const RAMPS = {
  stone: hsramp('#625a78'),
  brick: hsramp('#a04a30'),
  plaster: hsramp('#c8b894', 5, .6, .4),
  timber: hsramp('#5a3620', 5, .8, .3),
  slate: hsramp('#3e4e68'),
  mossy: hsramp('#56664c'),
  wood: hsramp('#86532a'),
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
const ROOF_COL = {red:'#cc4438', green:'#3f9448', blue:'#3f66c8', purple:'#8444b8', teal:'#2c98a0'};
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
  hearth:      {mat:'square',  w:[50],     h:34, ex:['stairs']},
  kitchen:     {mat:'round',   w:[40, 44], h:30, ex:[['chimney_l', 'chimney_r']]},
  library:     {mat:'timber',  w:[58, 64], h:34, ex:[]},
  garden:      {mat:'planks',  w:[48, 54], h:30, ex:['balcony', 'plants']},
  observatory: {mat:'round',   w:[28, 32], h:28, ex:['balcony', 'turret']},
  forge:       {mat:'brick',   w:[40, 46], h:28, ex:[['chimney_l', 'chimney_r']]},
  mirrors:     {mat:'octagon', w:[34, 40], h:30, ex:[]},
  rooftop:     {mat:'planks',  w:[48, 54], h:26, ex:['balcony', 'plants']},
  hall:        {mat:'octagon', w:[40, 44], h:32, ex:[]},
  workshop:    {mat:'planks',  w:[42, 48], h:28, ex:[]},
  bathhouse:   {mat:'timber',  w:[44, 48], h:28, ex:[]},
  armory:      {mat:'brick',   w:[38, 42], h:28, ex:[]},
  scriptorium: {mat:'square',  w:[32, 36], h:30, ex:[]},
  belfry:      {mat:'square',  w:[28, 30], h:34, ex:[]},
  alchemy:     {mat:'round',   w:[32, 36], h:28, ex:[]},
  dormitory:   {mat:'timber',  w:[44, 50], h:30, ex:[]},
  menagerie:   {mat:'planks',  w:[46, 52], h:30, ex:['balcony', 'plants']},
  music:       {mat:'planks',  w:[38, 42], h:28, ex:['balcony']},
  tearoom:     {mat:'timber',  w:[46, 50], h:30, ex:[]},
  nooks:       {mat:'round',   w:[40, 46], h:28, ex:[]},
  gameroom:    {mat:'planks',  w:[42, 48], h:28, ex:[]},
  sauna:       {mat:'timber',  w:[34, 38], h:26, ex:[]},
  gym:         {mat:'brick',   w:[42, 46], h:28, ex:[]},
  laundry:     {mat:'planks',  w:[44, 50], h:28, ex:['balcony']},
  pantry:      {mat:'square',  w:[34, 38], h:26, ex:[]},
  jokeshop:    {mat:'octagon', w:[36, 40], h:30, ex:[]},
  lostfound:   {mat:'timber',  w:[38, 44], h:28, ex:[]},
  gallery:     {mat:'square',  w:[50, 56], h:32, ex:[]},
  ballroom:    {mat:'octagon', w:[52, 58], h:34, ex:['balcony']},
  hatroom:     {mat:'round',   w:[34, 38], h:30, ex:['turret']},
  trophy:      {mat:'brick',   w:[38, 42], h:30, ex:[]},
  rookery:     {mat:'round',   w:[30, 34], h:30, ex:['turret', 'balcony']},
  maze:        {mat:'planks',  w:[54, 60], h:30, ex:['plants', 'balcony']},
};
export const WARM = {hearth:'#ffb060', kitchen:'#ffbf70', library:'#ffd88a', garden:'#c8ff9a', observatory:'#9cc6ff', forge:'#ff8a40', mirrors:'#ff9ee8',
  rooftop:'#8ff6ee', hall:'#ffe08a', workshop:'#ffc070', bathhouse:'#a8e0ff', armory:'#c8d0f0', scriptorium:'#ffe0a8', belfry:'#ffd36e', alchemy:'#9effa8',
  dormitory:'#e0c8ff', menagerie:'#ffe08a', music:'#ffa8d8', tearoom:'#ffc8a0',
  nooks:'#c8b0ff', gameroom:'#b8ff9a', sauna:'#ffb080', gym:'#ffd0a0', laundry:'#bfe6ff', pantry:'#ffd890', jokeshop:'#ff9ee8', lostfound:'#e8d8a0',
  gallery:'#ffd8a8', ballroom:'#ffe0f0', hatroom:'#d8b8ff', trophy:'#ffe070', rookery:'#c8d0e0', maze:'#9cff9a'};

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
    prevW = w;
    return {kind:f.kind, idx:f.idx, mat:S.mat, w, h:S.h, dx:cx, ex, seed:hash(`${id}:${f.idx}`)};
  });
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
    p.fill(x0, y0, x1, y1, wall(s.kind, s.mat, x0, x1, y0, y1, s.seed));
    // a soft shadow under the ledge, a little grime low down, and the sky's rim light on the left edge
    p.darken(x0, y0 + 1, x1, y0 + 3, .72); p.darken(x0, y0 + 3, x1, y0 + 4, .86);
    for (let yy = y0 + 1; yy < y1; yy++){ const i = (yy*p.w + x0)*4; for (let c = 0; c < 3; c++) p.d[i + c] = Math.min(255, p.d[i + c]*1.18 + 14); }
    for (let xx = x0; xx < x1; xx++) for (let yy = y1 - 4; yy < y1; yy++) if (((xx*7 + yy*13 + s.seed) & 7) < 3){ const i = (yy*p.w + xx)*4; for (let c = 0; c < 3; c++) p.d[i + c] *= .82; }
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
    const warm = hex(WARM[s.kind] || '#ffb060');
    const face = front(p, s, x0, x1, y0, y1, cx, warm), windows = [...face.windows];
    const has = e => ex.includes(e) && !(face.skip || []).includes(e);
    // add-ons
    if (ex.includes('stairs')) for (let k = 0; k < 6; k++) p.rect(x1 + k*3, y1 - 3, x1 + 3 + k*3, y1 - 1, RAMPS.stone[3 - (k % 2)]);
    const chim = ex.find(e => e.startsWith('chimney'));
    if (chim){
      const left = chim === 'chimney_l', chx = left ? x0 - 6 : x1 + 1;
      p.fill(chx, y0 - 10, chx + 6, y1 - 6, (X, Y) => q(RAMPS.brick, .7 - (X - chx)*.08 - (Y % 3 === 2 ? .25 : 0), X, Y));
      p.rect(chx - 1, y0 - 12, chx + 6, y0 - 10, RAMPS.slate[3]);
    }
    const bal = ex.find(e => e.startsWith('balcony') && has(e));
    if (bal){
      const right = bal === 'balcony_r', bx0 = right ? x1 : x0 - 14, bx1 = right ? x1 + 14 : x0, by = y1 - 4;
      p.rect(bx0, by, bx1, by + 1, RAMPS.wood[3]); p.line(bx0, by + 2, bx1, by + 2, RAMPS.wood[0]); p.line(bx0, by - 7, bx1, by - 7, RAMPS.wood[3]);
      for (let xx = bx0; xx <= bx1; xx += 3) p.line(xx, by - 7, xx, by, RAMPS.wood[2]);
      for (let k = 0; k < 5; k++) p.set(right ? bx0 + 2 : bx1 - 2, by + 3 + k, RAMPS.wood[1]);
      if (ex.includes('plants')) for (let j = 0; j < 8; j++){ const px = bx0 + 1 + j*2 - (right ? 0 : 1); p.line(px, by - 1, px + (j % 3) - 1, by - 5 - (j % 4), RAMPS.green[2 + j % 3]); if (j % 3 === 0) p.set(px, by - 6 - (j % 4), RAMPS.red[4]); }
    }
    const tur = ex.find(e => e.startsWith('turret') && has(e));
    if (tur){
      const tx0 = tur === 'turret_l' ? x0 - 9 : x1, tx1 = tx0 + 9;
      p.fill(tx0, y0 + 6, tx1, y1 - 2, (X, Y) => q(RAMPS.stone, .7 - (X - tx0)*.05 - (Y % 5 === 4 ? .2 : 0), X, Y));
      for (let k = 0; k < 12; k++){ const hf = Math.floor(6*(1 - k/12)); for (let xx = tx0 + 4 - hf; xx < tx0 + 5 + hf; xx++) p.set(xx, y0 + 6 - k, q(RAMPS.plum, .75 - (xx - tx0)*.06, xx, y0 + 6 - k)); }
      p.rect(tx0 + 3, y0 + 12, tx0 + 5, y0 + 16, hex('#ffd88a'));
      p.set(tx0 + 4, y0 - 7, RAMPS.gold[4]);
      windows.push({x:tx0 + 4, y:y0 + 14, w:3, h:4, small:true});
    }
    if (face.after){ face.after(); ex.push('feature_r'); if (face.both) ex.push('feature_l'); }   // something hangs out over the side: lanterns keep off it
    out.push({idx:s.idx, kind:s.kind, x0, y0, x1, y1, windows, ex:ex.filter(e => !(face.skip || []).includes(e)), noBoxes:!!face.noBoxes, cx});
    prev = [x0, x1];
    y = y0 - 2;
  });
  // on top: scaffolding for a floor going up, or a crooked roof in the school's colours
  const top = y, last = out[out.length - 1] || {x0:cx0 - 25, x1:cx0 + 25, cx:cx0};
  let scaffold = null, roofTip;
  if (building){
    const k = Math.max(0, Math.min(1, building.done/Math.max(1, building.need))), x0 = last.x0, x1 = last.x1, cx = last.cx;
    const built = Math.round(26*k), pole = R7('#b8803e'), plank = R7('#caa05e'), rope = R7('#d8c49a'), l = x0 - 7, r = x1 + 3, deck = top - 30;
    // the coming floor's own wall, laid from the bottom, with loose stones along its ragged top
    if (built > 0){
      const kind = building.kind, face = wall(kind, (STYLE[kind] || STYLE.hearth).mat, x0 + 2, x1 - 2, top - 26, top, hash(kind || ''));
      p.fill(x0 + 2, top - built, x1 - 2, top, (X, Y) => Y < top - built + 3 && built < 26 && Math.floor((X - x0)/6) % 3 === 1 ? null : face(X, Y));
      p.line(x0 + 1, top - built + 2, x0 + 1, top - 1, INK); p.line(x1 - 2, top - built + 2, x1 - 2, top - 1, INK);
    }
    // three stout poles, lashed to two levels of planks
    for (const xx of [l, cx - 1, r]){ p.rect(xx - 1, deck - 4, xx + 3, top, INK); p.rect(xx, deck - 3, xx, top - 1, pole[5]); p.rect(xx + 1, deck - 3, xx + 1, top - 1, pole[4]); p.rect(xx + 2, deck - 3, xx + 2, top - 1, pole[2]); }
    for (const yy of [top - 15, deck]){
      p.rect(l - 4, yy - 1, r + 6, yy + 3, INK); p.rect(l - 3, yy, r + 5, yy, plank[5]); p.rect(l - 3, yy + 1, r + 5, yy + 2, plank[3]);
      for (let xx = l + 6; xx < r + 4; xx += 13) p.line(xx, yy, xx, yy + 2, plank[1]);
      for (const xx of [l, cx - 1, r]){ p.rect(xx - 1, yy - 2, xx + 3, yy + 1, rope[2]); p.line(xx - 1, yy - 1, xx + 3, yy - 1, rope[5]); p.line(xx - 1, yy + 1, xx + 3, yy + 1, rope[5]); }
    }
    // a striped canvas sheet over the left end keeps the rain off the mortar
    for (let i = 0; i < 19; i++){ const xx = l - 3 + i, y0 = deck - 14 + Math.round(((i - 9)/9)**2*4), y1 = y0 + 5 + (i % 5 === 2 ? 1 : 0), c = R7(Math.floor(i/4) % 2 ? '#f0e4c8' : '#d8604a'); p.rect(xx, y0 - 1, xx, y1 + 1, INK); p.rect(xx, y0, xx, y1, c[3]); p.rect(xx, y0, xx, y0 + 1, c[5]); }
    for (const xx of [l - 2, l + 14]){ p.line(xx, deck - 5, xx, deck - 2, pole[4]); p.line(xx + 1, deck - 5, xx + 1, deck - 2, INK); }
    // the crane: a post, an arm with a brace, a wheel, and a bucket of stones that rises with the work
    const px = r, py = deck - 26, hx = r + 21, by = top - 6 - Math.round(20*k);
    p.rect(px - 1, py - 1, px + 3, deck - 3, INK); p.rect(px, py, px, deck - 3, pole[5]); p.rect(px + 1, py, px + 2, deck - 3, pole[3]);
    p.rect(px - 6, py - 1, hx + 3, py + 3, INK); p.rect(px - 5, py, hx + 2, py, pole[5]); p.rect(px - 5, py + 1, hx + 2, py + 2, pole[3]);
    for (let i = 0; i < 10; i++){ p.rect(px + 3 + i, py + 12 - i, px + 4 + i, py + 13 - i, pole[3]); p.set(px + 5 + i, py + 13 - i, INK); }
    p.ellipse(hx - 5, py + 1, hx + 4, py + 9, INK); p.ellipse(hx - 4, py + 2, hx + 3, py + 8, RAMPS.gold[3]); p.rect(hx - 1, py + 4, hx, py + 5, INK);
    p.line(hx + 3, py + 6, hx + 3, by - 7, rope[4]); p.line(px + 3, py + 15, hx - 4, py + 6, rope[2]);
    p.line(hx + 3, by - 7, hx - 1, by - 1, rope[3]); p.line(hx + 3, by - 7, hx + 7, by - 1, rope[3]);
    for (const [sx, sy] of [[-2, -3], [2, -4], [5, -3]]){ p.ellipse(hx + sx - 1, by + sy - 1, hx + sx + 4, by + sy + 4, INK); p.ellipse(hx + sx, by + sy, hx + sx + 3, by + sy + 3, RAMPS.stone[4]); }
    for (let j = 0; j < 9; j++){ const s = Math.floor(j/4); p.rect(hx - 3 + s, by + j, hx + 9 - s, by + j, INK); if (j < 8) p.rect(hx - 2 + s, by + j, hx + 8 - s, by + j, j === 2 || j === 6 ? RAMPS.metal[3] : pole[j < 2 ? 5 : 4]); if (j < 8) p.rect(hx + 5 - s, by + j, hx + 8 - s, by + j, j === 2 || j === 6 ? RAMPS.metal[1] : pole[2]); }
    scaffold = {x0, x1, top, built, k, cx};
    roofTip = {x:cx, y:deck - 3};
  } else {
    // the crooked hat of a roof: rows of rounded tiles that wander a little, bright on the left, deep on the right
    const r = R7(ROOF_COL[ROOF[school] || 'red']), cx = last.cx, half0 = Math.floor((last.x1 - last.x0)/2) + 6, rh = 40;
    for (let k = 0; k < rh; k++){
      const t = k/rh, half = Math.floor(half0*(1 - t)), bend = Math.floor(6*t*t);
      for (let xx = cx - half + bend; xx <= cx + half + bend; xx++){ const n = (xx - cx - bend)/Math.max(1, half), row = Math.floor(k/5), l = k % 5, u = xx - cx + 200 + (row % 2)*3, s = u % 6, odd = ((Math.floor(u/6)*7 + row*13) % 11) < 2;
        let v = 3.5 - n*1.9 + (odd ? 1 : 0); if (s === 5 || (l === 0 && (s === 0 || s === 4))) v -= 1.8; else if (l === 0) v -= .2; else if (l === 4) v -= 1.2; else if (l === 1 && s < 3) v += .9;
        if (k < 2) v -= .8;
        p.set(xx, top - k, r[Math.max(0, Math.min(6, Math.round(v)))]); }
      p.set(cx - half + bend - 1, top - k, INK); p.set(cx + half + bend + 1, top - k, INK);
    }
    p.line(cx - half0 - 1, top + 1, cx + half0 + 1, top + 1, INK);
    roofTip = {x:cx + 6, y:top - rh - 2};
  }
  return {pix:p, w:W, h:H, ground, cx:cx0, floors:out, roofTip, scaffold};
}
