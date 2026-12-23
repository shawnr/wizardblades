// Decorations bought in the Odd Things shop, and pranks other wizards played, drawn on the
// whole-tower view. Decorations are pixel sprites (tools/art/decor.py) placed in whole art pixels;
// pranks are still a few shapes each, squeezed onto the pixel layer.
import { c, glow } from './art.js';
import { sprite, sheet } from './pixel.js';
import { drawWizard, wizardLook } from './figures.js';

export const DECOR = ['bunting', 'teapot_flag', 'banner', 'lanterns', 'window_boxes', 'ivy', 'chimes', 'fairy_lights', 'topiary',
  'vane_rooster', 'vane_dragon', 'vane_fish', 'stained_glass', 'gargoyle', 'clock', 'balloon', 'fountain', 'moat', 'statue', 'fern',
  'pride_flag'];
// the rainbow flag's six stripes, top to bottom
export const RAINBOW = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'];
export const PRANK_ART = ['goose', 'duck', 'pink', 'cloud', 'confetti', 'bubbles', 'hat', 'notes', 'snow', 'frogs', 'glitter', 'moustache', 'crows',
  'googly', 'chickens', 'cushion', 'ghost'];

const circle = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const tri = (a, b, d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.fill(); };

// ---------------------------------------------------------------- decorations
const INK = '#120a1a', POLE = '#e8dcc0', POLE_DARK = '#8a7a68';
const VANES = ['vane_rooster', 'vane_dragon', 'vane_fish'];
const VANE_FOOT = 20, VANE_STEP = 38;   // how far above the roof's tip the first vane turns, and each one above it
const vanesOf = keys => keys.filter(k => VANES.includes(k));   // in the order they were bought
// how far decorations reach above the roof's tip, so the tower can scroll far enough to show them
export function decorHeadroom(keys = []){
  const v = vanesOf(keys).length;
  return Math.max(v ? VANE_FOOT + VANE_STEP*v : 0, keys.includes('balloon') ? 46 : 0, keys.includes('pride_flag') || keys.includes('teapot_flag') ? 24 : 0);
}
// how much further right a floor's label sits to clear wind chimes hung on that side
export const labelNudge = (keys, floors, i) => { if (!keys.includes('chimes')) return 0; const p = wallPlan(new Set(keys), floors).chimes; return p && p.i === i && p.side > 0 ? 7 : 0; };
// decorations that stand on the ground to the right of the door, where the ground floor's label goes
export const crowdsLabel = (keys = []) => keys.includes('topiary') || keys.includes('fountain');

// a sprite with only its bottom h rows showing, or drawn narrower than it is (a vane turning)
function part(L, name, x, y, {h = 0, squash = 1, flip = false} = {}){
  const s = sprite(name); if (!s) return;
  const hh = h ? Math.min(h, s.h) : s.h, X = L.x, w = Math.max(2, Math.round(s.w*Math.abs(squash))), ax = Math.round(s.ax*w/s.w);
  X.save(); X.translate(Math.round(x), Math.round(y)); if (flip) X.scale(-1, 1);
  X.drawImage(sheet(s.s), s.x, s.y + s.h - hh, s.w, hh, -ax, s.h - s.ay - hh, w, hh); X.restore();
}
// which side of a floor has nothing built on it (hodge.js add-ons); -1 left, 1 right
const RIGHT = ['stairs', 'telescope', 'pipe', 'sign', 'bell'];
const clear = (f, side) => !(f.ex || []).some(e => side < 0 ? e.endsWith('_l') : e.endsWith('_r') || RIGHT.includes(e));

// where things that share the walls go, so they keep out of each other's way: {banner:{side, y}, chimes:{i, side}}
export function wallPlan(has, floors){
  const n = floors.length, plan = {};
  if (has.has('banner')){
    const top = floors[n - 1], below = floors[Math.max(0, n - 2)];
    // low towers hang it on the right, clear of the wizard at the door
    const side = n < 4 ? 1 : clear(top, -1) && clear(below, -1) ? -1 : clear(top, 1) && clear(below, 1) ? 1 : -1;
    plan.banner = {side, y:n > 1 ? top.y0 + 3 : top.y1 - 67};
  }
  if (has.has('chimes')){
    // not on the two floors the banner covers, unless there is nowhere else
    const spots = [];
    for (const i of [2, 3, 4, 1, 0]) for (const side of [-1, 1]) if (i < n && !(i < 2 && side < 0))
      spots.push({i, side, bad:(clear(floors[i], side) ? 0 : 1) + (plan.banner && plan.banner.side === side && i >= n - 3 ? 2 : 0)});
    plan.chimes = spots.sort((a, b) => a.bad - b.bad)[0];
  }
  return plan;
}

// a flag rippling on its pole: cols one art pixel wide, each a little up or down, the backs of the waves in shade
function ripple(L, x, y, w, h, t, column, k2 = 1){
  for (let k = 0; k < w; k++){
    const a = t*3 - k*.42*k2, dy = Math.round(Math.sin(a)*2*k2*Math.min(1, k/8));
    column(k, y + dy);
    const s = Math.cos(a)*Math.min(1, k/6);
    if (s > .35) L.rect(x + k, y + dy, 1, h, `rgba(20,8,40,${.22*k2})`); else if (s < -.6) L.rect(x + k, y + dy, 1, h, `rgba(255,255,255,${.18*k2})`);
    L.rect(x + k, y + dy - 1, 1, 1, INK); L.rect(x + k, y + dy + h, 1, 1, INK);
    if (k === w - 1) L.rect(x + w, y + dy, 1, h, INK);
  }
}

const FLAG_COLS = ['red', 'gold', 'teal', 'purple'], LANTERNS = ['red', 'gold', 'teal'];
const BULBS = ['#ff5a6e', '#ffd23c', '#4adf8a', '#5ab4ff', '#e07aff'];
const LAMP = {red:[255, 120, 60], gold:[255, 196, 80], teal:[80, 230, 200]};
// the string of lights under a floor's ledge: [{x, y, col, on}]
function bulbs(f, i, t){
  const out = [], w = f.x1 - f.x0, n = Math.max(5, Math.round(w/5));
  for (let k = 0; k <= n; k++){ const p = k/n, s = (p*2) % 1; out.push({x:Math.round(f.x0 + p*(w - 2)), y:f.y0 + 2 + Math.round(4*4*s*(1 - s)), col:BULBS[(k + i*2) % 5], on:.55 + .45*Math.sin(t*2.2 + k*2.1 + i*1.3)}); }
  return out;
}
// the paper lanterns: one on each side of every floor, but not on top of the wizard, the banner,
// the chimes or the topiary: [{x, y, col}]
function lamps(floors, plan, has){
  const out = [];
  floors.forEach((f, i) => { for (const side of [-1, 1]){
    if (i === 0 && (side < 0 || (has.has('topiary') && floors.length > 1))) continue;
    if (plan.banner && plan.banner.side === side && i >= floors.length - 3) continue;
    if (plan.chimes && plan.chimes.i === i && plan.chimes.side === side) continue;
    out.push({side, wall:side < 0 ? f.x0 : f.x1, x:side < 0 ? f.x0 - 8 : f.x1 + 7, y:f.y0 + 3, col:LANTERNS[(i + (side > 0 ? 1 : 0)) % 3], i});
  } });
  return out;
}
const sway = (t, i) => Math.round(Math.sin(t*1.4 + i*1.7)*.8);
const stainedAt = f => ({x:(f.windows[0] ? f.windows[0].x : Math.round((f.x0 + f.x1)/2) + 13) + 1, y:f.y1 - 2});

// the Statue of Yourself: this wizard's own sprite, carved in marble (redrawn only when the look changes)
let marble = null, marbleKey = '';
function statue(look){
  const key = JSON.stringify(wizardLook(look));
  if (key !== marbleKey || !marble){
    const cv = document.createElement('canvas'); cv.width = 60; cv.height = 64;
    const x = cv.getContext('2d'), keep = document.createElement('canvas'); keep.width = 60; keep.height = 64;
    const L = {x, spr:(name, px, py) => { const s = sprite(name); if (s) x.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, px - s.ax, py - s.ay, s.w, s.h); }};
    drawWizard(L, look, 30, 62);
    keep.getContext('2d').drawImage(cv, 0, 0);
    x.globalCompositeOperation = 'color'; x.fillStyle = '#8c88a4'; x.fillRect(0, 0, 60, 64);          // all one stone
    x.globalCompositeOperation = 'screen'; x.fillStyle = '#5c5870'; x.fillRect(0, 0, 60, 64);         // pale, with the shading kept
    x.globalCompositeOperation = 'destination-in'; x.drawImage(keep, 0, 0);
    marble = cv; marbleKey = key;
  }
  return marble;
}

// g: {floors (hodge.js floor boxes, moved to the screen, bottom up), cx, ground, tip, look, m (minute of the game day)}, all in art pixels
export function drawDecor(L, keys, t, g){
  const {floors, cx, ground, tip, look} = g;
  if (!floors.length) return;
  const base = floors[0], topF = floors[floors.length - 1], has = new Set(keys), plan = wallPlan(has, floors);
  const pole = (x, y0, y1) => { L.rect(x - 1, y0, 4, y1 - y0, INK); L.rect(x, y0, 1, y1 - y0, POLE); L.rect(x + 1, y0, 1, y1 - y0, POLE_DARK); };

  // ---- the walls, bottom layer first
  if (has.has('ivy')){
    const up = Math.max(1, Math.ceil(floors.length*.7));
    floors.slice(0, up).forEach((f, i) => { const h = Math.min(40, f.y1 - f.y0 + 1);
      part(L, `dec_ivy_${i % 3}`, f.x0, f.y1, {h}); if (i % 2 === 0) part(L, `dec_ivy_${(i + 1) % 3}`, f.x1, f.y1, {h:i ? Math.round(h*.7) : h, flip:true}); });
  }
  if (has.has('stained_glass')){ const s = stainedAt(base); L.spr('dec_stained', s.x, s.y); }
  if (has.has('window_boxes')) floors.forEach((f, i) => { if (i || !has.has('stained_glass')) for (const w of f.windows) if (!w.small) L.spr('dec_window_box', w.x, w.y + Math.ceil(w.h/2) + 1); });
  if (has.has('fern')){   // on a windowsill; a floor up when the ground floor's window is stained glass
    const f = has.has('stained_glass') && floors[1] ? floors[1] : base, w = f.windows[0]; if (w) L.spr('dec_fern', w.x, w.y + Math.ceil(w.h/2) + 2);
  }
  if (has.has('fairy_lights')) floors.forEach((f, i) => {
    if (f.y1 < 0 || f.y0 > L.h) return;
    let last = null; for (const b of bulbs(f, i, t)){ if (last) L.rect(last.x, Math.min(last.y, b.y), b.x - last.x, 1, INK); last = b; }
    for (const b of bulbs(f, i, t)){ L.rect(b.x - 1, b.y, 4, 4, INK); L.rect(b.x, b.y + 1, 2, 2, b.col); }
  });
  if (has.has('bunting')){
    const x0 = base.x0 - 2, x1 = base.x1 + 2, n = 7;
    for (let x = x0; x <= x1; x++){ const p = (x - x0)/(x1 - x0); L.rect(x, base.y0 + 1 + Math.round(5*4*p*(1 - p)), 1, 1, '#fff6dc'); }
    for (let k = 0; k < n; k++){ const p = (k + .5)/n; L.spr(`dec_pennant_${FLAG_COLS[k % 4]}_${1 + sway(t*1.6, k)}`, x0 + p*(x1 - x0), base.y0 + 1 + Math.round(5*4*p*(1 - p))); }
  }
  if (plan.banner){ const f = topF, {side, y} = plan.banner; L.spr(`dec_banner_${wizardLook(look).school}`, side < 0 ? f.x0 - 5 : f.x1 + 4, y); }
  if (has.has('lanterns')) for (const l of lamps(floors, plan, has)){
    L.rect(Math.min(l.wall, l.x), l.y, Math.abs(l.x - l.wall) + 1, 1, INK); L.spr(`dec_lantern_${l.col}`, l.x + sway(t, l.i), l.y);
  }
  if (plan.chimes){ const {i, side} = plan.chimes, f = floors[i]; part(L, `dec_chimes_${Math.floor(t*3) % 12 < 8 ? Math.floor(t*3) % 4 : 0}`, side < 0 ? f.x0 : f.x1, f.y0 + 3, {flip:side > 0}); }

  // ---- the roof
  if (has.has('clock')){
    const x = Math.round((topF.x0 + topF.x1)/2) + 1, y = topF.y0 - 16; L.spr('dec_clock', x, y);
    // the game's own time, always slightly wrong
    const m = ((g.m ?? 0) + 17) % 720, hand = (a, r, col) => { for (let k = 0; k <= r; k++) L.rect(x + Math.sin(a)*k, y - Math.cos(a)*k, 1, 1, col); };
    hand(m/720*Math.PI*2, 5, '#28183c'); hand((m % 60)/60*Math.PI*2, 8, '#a8242a'); L.rect(x, y, 1, 1, '#28183c');
  }
  // both flags share one tall pole on the right-hand eave, the rainbow on top
  if (has.has('pride_flag') || has.has('teapot_flag')){
    const x = topF.x1 - 1, top = tip.y - 20; let y = top + 3;
    pole(x, top, topF.y0 - 6); L.rect(x - 1, top - 3, 4, 4, INK); L.rect(x, top - 2, 2, 2, '#ffdc6a');
    if (has.has('pride_flag')){ ripple(L, x + 3, y, 34, 24, t, (k, yy) => RAINBOW.forEach((col, j) => L.rect(x + 3 + k, yy + j*4, 1, 4, col))); y += 29; }
    if (has.has('teapot_flag')){ const s = sprite('dec_teapot_flag'); ripple(L, x + 3, y, s.w, s.h, t + 1, (k, yy) => L.x.drawImage(sheet(s.s), s.x + k, s.y, 1, s.h, x + 3 + k, yy, 1, s.h), .6); }
  }
  // every weathervane you own turns on the same mast, one above the other in the order you bought them
  const vanes = vanesOf(keys);
  if (vanes.length){
    if (vanes.length > 1) pole(tip.x - 1, tip.y - VANE_FOOT - VANE_STEP*(vanes.length - 1) - 1, tip.y - VANE_FOOT);
    L.spr('dec_vane_mast', tip.x, tip.y + 5);
    vanes.forEach((v, i) => {
      // mostly it noses about in the breeze; every so often it swings right round
      const a = t*.16 + i*2.1 + 1.2, turn = Math.max(-1, Math.min(1, Math.sin(a)*4)), wob = .94 + .06*Math.sin(t*1.7 + i);
      part(L, `dec_${v}`, tip.x, tip.y - VANE_FOOT - VANE_STEP*i, {squash:Math.max(.16, Math.abs(turn)*wob), flip:turn < 0});
    });
  }
  if (has.has('gargoyle')){
    // on the eave, or out on a stone bracket of its own when the clock needs the room
    const x = has.has('clock') ? Math.min(topF.x0 - 2, Math.round((topF.x0 + topF.x1)/2) - 34) : topF.x0 - 2, y = topF.y0 - 1;
    if (x < topF.x0 - 4){ L.rect(x - 15, y, topF.x0 - x + 15, 4, INK); L.rect(x - 14, y, topF.x0 - x + 14, 2, '#8480a0'); L.rect(x - 14, y + 2, topF.x0 - x + 14, 1, '#565270'); }
    L.spr(`dec_gargoyle_${(t % 7) > 6.8 ? 1 : 0}`, x, y);
  }
  if (has.has('balloon')){
    const x = Math.round(topF.x0 - 42 + Math.sin(t*.5)*3), y = Math.round(tip.y + 22 + Math.cos(t*.4)*3), ex = topF.x0 - 2, ey = topF.y0 - 1;
    for (let k = 0; k <= 20; k++){ const p = k/20; L.rect(x + (ex - x)*p, y - 3 + (ey - y + 3)*p + 5*4*p*(1 - p), 2, 1, '#f2e6c0'); }
    L.spr('dec_balloon', x, y);
  }

  // ---- the ground
  if (has.has('statue')){
    const x = base.x0 - 52, p = sprite('dec_plinth'), m = statue(look); L.spr('dec_plinth', x, ground + 1);
    L.x.drawImage(m, x - 28, ground + 1 - p.h - 60);
  }
  if (has.has('topiary')){
    const x = base.x1 + 34; L.spr('dec_topiary', x, ground + 1);
    // a puff of smoke from its nose now and then
    const p = (t*.45) % 3; if (p < 1) for (let k = 0; k < 3; k++){ const q = p - k*.12; if (q > 0) L.rect(x + 26 + q*9 + k, ground - 42 - q*12 + k, 3 - Math.floor(q*2), 3 - Math.floor(q*2), `rgba(240,240,250,${.9*(1 - q)})`); }
  }
  if (has.has('fountain')) L.spr(`dec_fountain_${(t % 40) > 28 ? 'tea_' : ''}${Math.floor(t*7) % 3}`, base.x1 + (has.has('topiary') ? 86 : 46), ground + 1);
  if (has.has('moat')) moat(L, cx, ground + 1, (base.x1 - base.x0)/2, t);
}

// the moat: a ring of water seen from the front, a plank bridge at the door, and the one duck on patrol
function moat(L, cx, y0, half, t){
  const R = half + 62, r = half + 40, H = 14, h = 4, span = (w, hh, y) => y >= hh ? 0 : w*Math.sqrt(1 - (y/hh)**2);
  for (let y = 0; y <= H; y++){
    const out = Math.round(span(R, H + .5, y)), inn = Math.round(span(r, h, y));
    const seg = (a, b, col) => { if (b > a) L.rect(a, y0 + y, b - a, 1, col); };
    const col = y < 5 ? '#1e5aa8' : y < 9 ? '#2a78c8' : '#3a94de';
    const rim = '#8a86a0', dark = '#3a364e';
    if (inn){ seg(cx - out, cx - inn, col); seg(cx + inn, cx + out, col); seg(cx - inn - 2, cx - inn, dark); seg(cx + inn, cx + inn + 2, dark); }
    else { seg(cx - out, cx + out, col); if (y <= h + 1) seg(cx - r*.8, cx + r*.8, dark); }
    const nx = Math.round(span(R, H + .5, y + 1)), lip = Math.max(2, out - nx);
    seg(cx - out - 1, cx - out + lip, rim); seg(cx + out - lip, cx + out + 1, rim);
  }
  L.rect(cx - R*.36, y0 + H, R*.72, 1, '#8a86a0'); L.rect(cx - R*.36, y0 + H + 1, R*.72, 1, INK);
  for (let k = 0; k < 16; k++){   // ripples drifting along
    const p = ((k*.618 + t*.02) % 1)*2 - 1, y = 6 + (k*5) % 7, x = cx + p*span(R - 8, H, y); L.rect(x, y0 + y, 4 + k % 3, 1, k % 2 ? '#8ad4f8' : '#d4f4ff');
  }
  const bx = cx - 13;             // the bridge, on the path to the door
  for (let y = 0; y <= H + 1; y++) L.rect(bx, y0 + y, 16, 1, y % 3 === 2 ? '#4e2c16' : y % 3 ? '#a46c38' : '#c8925a');
  L.rect(bx - 1, y0, 1, H + 2, INK); L.rect(bx + 16, y0, 1, H + 2, INK);
  // the duck paddles from one end to the other and back, and stops to look about
  const s = Math.sin(t*.22), x = cx + 12 + 24 + (s + 1)/2*(R - 58), right = Math.cos(t*.22) > 0, dy = y0 + 11 - Math.round((s + 1)*1.5) + Math.round(Math.sin(t*2)*.6);
  L.rect(x - 9, dy, 18, 1, '#d4f4ff'); L.spr('dec_duck', x, dy, {flip:!right});
}

// what glows after dark: drawn after the time of day has tinted everything, so it stays bright.
// k: how dark it is (0 at noon, 1 at night)
export function drawDecorLights(L, keys, t, g, k){
  const {floors} = g, has = new Set(keys);
  if (!floors.length || k <= .02) return;
  const X = L.x, seen = y => y > -30 && y < L.h + 30;
  const halo = (x, y, r, col, a) => { const gr = X.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); X.fillStyle = gr; X.fillRect(x - r, y - r, r*2, r*2); };
  X.save();
  if (has.has('fairy_lights')) floors.forEach((f, i) => { if (seen(f.y0)) for (const b of bulbs(f, i, t)){
    X.globalAlpha = k*b.on; L.rect(b.x, b.y + 1, 2, 2, b.col); L.rect(b.x, b.y + 1, 1, 1, '#ffffff'); X.globalAlpha = k*b.on*.3; L.rect(b.x - 2, b.y, 6, 4, b.col); L.rect(b.x - 1, b.y - 1, 4, 6, b.col); } });
  if (has.has('lanterns')) for (const l of lamps(floors, wallPlan(has, floors), has)) if (seen(l.y)){
    const x = l.x + sway(t, l.i); X.globalAlpha = k; L.spr(`dec_lantern_${l.col}`, x, l.y, {alpha:k*.9});
    X.globalCompositeOperation = 'lighter'; halo(x, l.y + 10, 17, LAMP[l.col], .5 + .06*Math.sin(t*5 + l.i)); X.globalCompositeOperation = 'source-over';
  }
  if (has.has('stained_glass') && seen(floors[0].y0)){
    const s = stainedAt(floors[0]); X.globalCompositeOperation = 'lighter'; L.spr('dec_stained_lit', s.x, s.y - 3, {alpha:k*.7});
    // its colours spill onto the grass
    ['255,63,98', '255,181,46', '56,200,106', '58,140,255', '180,92,255'].forEach((col, j) => { X.fillStyle = `rgba(${col},${.3*k})`; for (let y = 0; y < 11; y++) X.fillRect(Math.round(s.x - 11 + j*5 + (j - 2)*y*.35 + y*.3), g.ground + 1 + y, 5 + (y >> 3), 1); });
    X.globalAlpha = k; halo(s.x, s.y - 18, 24, '255,170,220', .28);
  }
  if (has.has('clock')){ const f = floors[floors.length - 1]; X.globalCompositeOperation = 'lighter'; X.globalAlpha = k; halo((f.x0 + f.x1)/2 + 1, f.y0 - 16, 17, '255,224,150', .42); }
  X.restore();
}

// pranks: tw.pranks[].art; some recolour the walls (pink), the rest are drawn over the tower
export function drawPranks(arts, t, g){
  const {geo, cx, ground, tip, W} = g;
  if (!geo.length) return;
  const base = geo[0], topF = geo[geo.length - 1], half = base.w/2, high = topF.top;
  if (arts.has('cloud')){ const x = tip.x - 30 + Math.sin(t*.4)*20, y = tip.y - 80; for (const [dx, r] of [[-30, 22], [0, 30], [30, 22]]) circle(x + dx, y, r, 'rgba(200,205,225,.9)');
    c.strokeStyle = 'rgba(140,190,255,.7)'; c.lineWidth = 2; for (let k = 0; k < 8; k++){ const p = (t*1.4 + k/8) % 1, rx = x - 40 + k*11; c.beginPath(); c.moveTo(rx, y + 20 + p*120); c.lineTo(rx - 3, y + 30 + p*120); c.stroke(); } }
  if (arts.has('duck')){ const x = tip.x, y = tip.y - 30, bob = Math.sin(t*2)*3; c.fillStyle = '#ffe066'; c.beginPath(); c.ellipse(x, y + bob, 46, 30, 0, 0, 7); c.fill(); circle(x + 34, y - 30 + bob, 22, '#ffe066'); tri([x + 52, y - 34 + bob], [x + 74, y - 28 + bob], [x + 52, y - 22 + bob], '#ff9a2a'); circle(x + 40, y - 36 + bob, 4, '#1a1436'); }
  if (arts.has('hat')){ const x = tip.x, y = tip.y + 10; tri([x - 70, y], [x + 70, y], [x + 20, y - 190], '#4a2a8a'); c.fillStyle = '#4a2a8a'; c.beginPath(); c.ellipse(x, y, 110, 16, 0, 0, 7); c.fill(); c.fillStyle = '#ffd36e'; c.fillRect(x - 60, y - 22, 120, 10); }
  if (arts.has('goose')){ const x = cx + Math.sin(t*.35)*(half + 90), y = ground + 30, face = Math.cos(t*.35) > 0 ? 1 : -1; c.save(); c.translate(x, y); c.scale(face, 1);
    c.fillStyle = '#f4f4f8'; c.beginPath(); c.ellipse(0, -14, 18, 11, 0, 0, 7); c.fill(); c.fillRect(10, -40, 6, 26); circle(14, -42, 7, '#f4f4f8'); tri([19, -44], [30, -41], [19, -38], '#ff9a2a'); c.restore(); }
  if (arts.has('frogs')){ for (let k = 0; k < 5; k++){ const x = cx - 80 + k*40, hop = Math.max(0, Math.sin(t*3 + k*1.3))*8, y = ground + 26 - hop; c.fillStyle = '#5ac05a'; c.beginPath(); c.ellipse(x, y, 10, 7, 0, 0, 7); c.fill(); circle(x - 5, y - 6, 3, '#fff'); circle(x + 5, y - 6, 3, '#fff'); } }
  if (arts.has('crows')){ for (let k = 0; k < 3; k++){ const x = topF.x0 + 20 + k*(topF.w - 40)/2, y = high - 12, face = k % 2 ? -1 : 1, hop = Math.max(0, Math.sin(t*2.1 + k*2.4))*4;
    c.save(); c.translate(x, y - hop); c.scale(face, 1); c.fillStyle = '#16141c'; c.beginPath(); c.ellipse(0, 0, 11, 7, -.2, 0, 7); c.fill();
    circle(9, -7, 5, '#16141c'); tri([13, -9], [21, -6], [13, -5], '#3a3640'); tri([-9, -2], [-18, 2], [-9, 4], '#16141c');
    circle(10, -8, 1.4, Math.sin(t*1.3 + k*2) > .95 ? '#16141c' : '#c8d0e0'); c.restore(); } }
  if (arts.has('moustache')){ const f = geo[0], x = cx, y = f.top + (f.bot - f.top)*.55; c.fillStyle = '#2a1a12'; for (const s of [-1, 1]){ c.beginPath(); c.ellipse(x + s*18, y, 18, 7, s*.3, 0, 7); c.fill(); circle(x + s*36, y - 6, 5, '#2a1a12'); } }
  // the Joke Shop's pranks
  if (arts.has('googly')) geo.forEach((f, i) => { for (const s of [-1, 1]){ const x = f.x0 + f.w/2 + s*12, y = f.top + (f.bot - f.top)*.45, a = t*2 + i + s;
    circle(x, y, 9, '#ffffff'); circle(x + Math.cos(a)*4, y + Math.sin(a)*4, 4, '#111'); } });
  if (arts.has('chickens')) geo.forEach((f, i) => { const x = (i % 2 ? f.x0 + f.w + 8 : f.x0 - 8), sw = Math.sin(t*2 + i)*.4, y = f.top + 6;
    c.save(); c.translate(x, y); c.rotate(sw); c.strokeStyle = '#c8c0a0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 14); c.stroke();
    c.fillStyle = '#ffe680'; c.beginPath(); c.ellipse(0, 26, 5, 12, 0, 0, 7); c.fill(); circle(0, 40, 4, '#ffe680'); tri([-3, 14], [3, 14], [0, 10], '#ff5a3a'); c.restore(); });
  if (arts.has('cushion')){ const x = tip.x, y = tip.y - 18, puff = 1 + .06*Math.sin(t*1.5); c.fillStyle = '#ff6a9a'; c.beginPath(); c.ellipse(x, y, 60*puff, 26/puff, 0, 0, 7); c.fill();
    c.fillStyle = '#ff9ac0'; c.beginPath(); c.ellipse(x - 14, y - 8, 22, 8, 0, 0, 7); c.fill(); c.fillStyle = '#e04a7a'; c.fillRect(x + 54*puff, y - 6, 18, 12); }
  if (arts.has('ghost')){ const x = cx + Math.sin(t*.5)*(half + 50), y = high + 40 + Math.sin(t*1.3)*10; c.fillStyle = 'rgba(245,245,255,.85)';
    c.beginPath(); c.arc(x, y, 18, Math.PI, 0); c.lineTo(x + 18, y + 26); for (let k = 0; k < 4; k++) c.lineTo(x + 18 - (k + .5)*9, y + 26 - (k % 2 ? 0 : 6)); c.lineTo(x - 18, y + 26); c.fill();
    circle(x - 6, y - 2, 3, '#222'); circle(x + 6, y - 2, 3, '#222'); }
  const fall = (n, col, r, speed, drift) => { for (let k = 0; k < n; k++){ const p = (t*speed + k*.618) % 1, x = cx + ((k*97) % 400 - 200) + Math.sin(t + k)*drift; circle(x, high - 120 + p*(ground - high + 140), r, typeof col === 'function' ? col(k) : col); } };
  if (arts.has('snow')) fall(40, 'rgba(255,255,255,.85)', 2.5, .12, 12);
  if (arts.has('confetti')) fall(36, k => ['#ff6a6a', '#ffd36e', '#7ad7ff', '#9cff9a', '#ff9ae8'][k % 5], 3, .18, 20);
  if (arts.has('glitter')){ for (let k = 0; k < 30; k++){ const on = Math.sin(t*4 + k*2.1); if (on < .6) continue; const f = geo[k % geo.length]; circle(f.x0 + ((k*53) % 100)/100*f.w, f.top + ((k*31) % 100)/100*(f.bot - f.top), 2 + on*2, '#fff6c0'); } }
  if (arts.has('bubbles')){ for (let k = 0; k < 10; k++){ const p = (t*.2 + k/10) % 1; c.strokeStyle = `rgba(200,230,255,${.8*(1 - p)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(tip.x + Math.sin(t + k)*30*p, tip.y - 20 - p*200, 5 + 6*p, 0, 7); c.stroke(); } }
  if (arts.has('notes')){ c.font = '700 22px serif'; c.textAlign = 'center'; geo.forEach((f, i) => { c.fillStyle = `rgba(255,168,216,${.5 + .4*Math.sin(t*2 + i)})`; c.fillText(i % 2 ? '♪' : '♫', f.x0 - 18, f.top + (f.bot - f.top)/2 + Math.sin(t*2 + i)*6); }); }
  void W;
}
