// Decorations bought in the Odd Things shop, drawn on the whole-tower view: pixel sprites
// (tools/art/decor.py) placed in whole art pixels. Pranks are in js/pranks.js.
import { sprite, sheet } from './pixel.js';
import { drawWizard, wizardLook } from './figures.js';
import { act, at, begin, boing, DUCK_HATS, duckAct, ease, fade, fishAt, passenger, ramp, ring, spot, stamp, turned } from './antics.js';

export const DECOR = ['bunting', 'teapot_flag', 'banner', 'lanterns', 'window_boxes', 'ivy', 'chimes', 'fairy_lights', 'topiary',
  'vane_rooster', 'vane_dragon', 'vane_fish', 'stained_glass', 'gargoyle', 'clock', 'balloon', 'fountain', 'moat', 'statue', 'fern',
  'pride_flag'];
// the rainbow flag's six stripes, top to bottom
export const RAINBOW = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'];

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
export const labelNudge = (keys, floors, i) => { if (keys.includes('banner') && i >= floors.length - 2){ const b = wallPlan(new Set(keys), floors).banner; if (b && b.side > 0) return 12; }
  if (!keys.includes('chimes')) return 0; const p = wallPlan(new Set(keys), floors).chimes; return p && p.i === i && p.side > 0 ? 7 : 0; };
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
const RIGHT = ['stairs'];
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
  for (let k = 0; k <= n; k++){ const p = k/n, s = (p*2) % 1; out.push({x:Math.round(f.x0 + p*(w - 2)), y:f.y0 + 2 + Math.round(4*4*s*(1 - s)), col:BULBS[(k + i*2) % 5], on:.55 + .45*Math.sin(t*2.2 + k*2.1 + i*1.3), i, k}); }
  const a = act('fairy_lights');   // the one you touched bobs on its wire, and a wave of light runs away from it
  if (a) for (const b of out){ const d = Math.abs(b.i - a.i)*7 + Math.abs(b.k - a.k), p = a.p - d*.045, me = d === 0; if (p > 0){ b.y += Math.round(ring(p, me ? 15 : 13, me ? 1.6 : 3)*(me ? 6 : 3)); b.hot = Math.max(0, 1 - p*1.3) + (me ? fade(p, 3, 1)*.8 : 0); b.on = Math.min(1, b.on + b.hot); } }
  return out;
}
// the paper lanterns: one on each side of every floor, but not on top of the wizard, the banner,
// the chimes, the topiary or anything a floor hangs out over its side: [{x, y, col}]
function lamps(floors, plan, has){
  const out = [];
  floors.forEach((f, i) => { for (const side of [-1, 1]){
    if (i === 0 && (side < 0 || (has.has('topiary') && floors.length > 1))) continue;
    if (plan.banner && plan.banner.side === side && i >= floors.length - 3) continue;
    if (plan.chimes && plan.chimes.i === i && plan.chimes.side === side) continue;
    if ((f.ex || []).includes(side < 0 ? 'feature_l' : 'feature_r')) continue;
    out.push({side, wall:side < 0 ? f.x0 : f.x1, x:side < 0 ? f.x0 - 8 : f.x1 + 7, y:f.y0 + 3, col:LANTERNS[(i + (side > 0 ? 1 : 0)) % 3], i});
  } });
  return out;
}
const sway = (t, i) => Math.round(Math.sin(t*1.4 + i*1.7)*.8);
const stainedAt = f => ({x:(f.windows[0] ? f.windows[0].x : Math.round((f.x0 + f.x1)/2) + 13) + 1, y:f.y1 - 2});

// the Statue of Yourself: this wizard's own sprite, carved in marble (redrawn only when the look changes)
let marble = null;
const marbles = new Map();
export function statue(look, mood = ''){
  const key = JSON.stringify(wizardLook(look)) + mood; marble = marbles.get(key);
  if (!marble){
    if (marbles.size > 3) marbles.clear();
    const cv = document.createElement('canvas'); cv.width = 60; cv.height = 64;
    const x = cv.getContext('2d'), keep = document.createElement('canvas'); keep.width = 60; keep.height = 64;
    const L = {x, spr:(name, px, py) => { const s = sprite(name); if (s) x.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, px - s.ax, py - s.ay, s.w, s.h); }};
    drawWizard(L, look, 30, 62, {mood});
    keep.getContext('2d').drawImage(cv, 0, 0);
    x.globalCompositeOperation = 'color'; x.fillStyle = '#8c88a4'; x.fillRect(0, 0, 60, 64);          // all one stone
    x.globalCompositeOperation = 'screen'; x.fillStyle = '#5c5870'; x.fillRect(0, 0, 60, 64);         // pale, with the shading kept
    x.globalCompositeOperation = 'destination-in'; x.drawImage(keep, 0, 0);
    marble = cv; marbles.set(key, cv);
  }
  return marble;
}

// g: {floors (hodge.js floor boxes, moved to the screen, bottom up), cx, ground, tip, look, m (minute of the game day)}, all in art pixels
export function drawDecor(L, keys, t, g){
  const {floors, cx, ground, tip, look} = g; let a;
  begin(t, keys, g.id); for (const k of Object.keys(at)) delete at[k];
  if (!floors.length) return;
  const base = floors[0], topF = floors[floors.length - 1], has = new Set(keys), plan = wallPlan(has, floors);
  const pole = (x, y0, y1) => { L.rect(x - 1, y0, 4, y1 - y0, INK); L.rect(x, y0, 1, y1 - y0, POLE); L.rect(x + 1, y0, 1, y1 - y0, POLE_DARK); };

  // ---- the walls, bottom layer first
  if (has.has('ivy')){
    const up = Math.max(1, Math.ceil(floors.length*.7));
    floors.slice(0, up).forEach((f, i) => { const h = Math.min(40, f.y1 - f.y0 + 1);
      const k0 = i*2, a = act('ivy'), shake = k => a && a.k === k ? Math.round(Math.sin(a.p*46)*2*fade(a.p, 1.3, 1)) : 0, h2 = i ? Math.round(h*.7) : h;
      const leaf = (k, x, hh, side) => { (at.ivy ||= [])[k] = {x, y:f.y1 - hh, h:hh, side}; spot('ivy', side < 0 ? x - 4 : x - 7, f.y1 - hh, 11, hh, {wall:true, k}); };
      part(L, `dec_ivy_${i % 3}`, f.x0 + shake(k0), f.y1, {h}); leaf(k0, f.x0, h, -1); if (i % 2 === 0){ part(L, `dec_ivy_${(i + 1) % 3}`, f.x1 + shake(k0 + 1), f.y1, {h:h2, flip:true}); leaf(k0 + 1, f.x1, h2, 1); } });
  }
  if (has.has('stained_glass')){ const s = stainedAt(base); L.spr('dec_stained', s.x, s.y); at.stained_glass = s; spot('stained_glass', s.x - 10, s.y - 31, 21, 31, {wall:true}); }
  const box = (x, y) => { L.spr('dec_window_box', x, y); const l = at.window_boxes ||= []; spot('window_boxes', x - 10, y - 8, 20, 15, {wall:true, k:l.length}); l.push({x, y}); };
  if (has.has('window_boxes')) floors.forEach((f, i) => { if (i || !has.has('stained_glass')) {
    // a floor whose front has something to show off gets one box, low on the left, clear of it
    if (f.noBoxes) box(f.x0 + 9, f.y1 - 3); else for (const w of f.windows) if (!w.small) box(w.x, w.y + Math.ceil(w.h/2) + 1); } });
  if (has.has('fern')){   // on a windowsill; a floor up when the ground floor's window is stained glass
    const f = has.has('stained_glass') && floors[1] ? floors[1] : base, w = f.windows[0]; if (w){ const y = w.y + Math.ceil(w.h/2) + 2; at.fern = {x:w.x, y}; spot('fern', w.x - 13, y - 19, 26, 19, {wall:true});
      a = act('fern'); if (!a) L.spr('dec_fern', w.x, y); else { const k = boing(a.p, 13, 3)*(1 - ease(ramp(a.p, 2.7, 3.3))); turned(L, 'dec_fern', w.x, y, Math.sin(a.p*12)*.13*fade(a.p, 2.8, 1), {ax:13, ay:19, scale:[1 + .55*k, 1 + .8*k]}); } }
  }
  at.fairy_lights = [];
  if (has.has('fairy_lights')) floors.forEach((f, i) => {
    if (f.y1 < 0 || f.y0 > L.h) return;
    let last = null; for (const b of bulbs(f, i, t)){ if (last) L.rect(last.x, Math.min(last.y, b.y), b.x - last.x, 1, INK); last = b; }
    for (const b of bulbs(f, i, t)){ L.rect(b.x - 1, b.y, 4, 4, INK); L.rect(b.x, b.y + 1, 2, 2, b.col); if (b.hot > .1){ L.rect(b.x - 1, b.y, 4, 4, b.col); L.rect(b.x, b.y + 1, 2, 2, '#ffffff'); if (b.hot > .5){ L.rect(b.x - 2, b.y + 1, 6, 1, b.col); L.rect(b.x, b.y - 1, 1, 6, b.col); } } (at.fairy_lights ||= []).push(b); spot('fairy_lights', b.x - 2, b.y - 1, 6, 6, {wall:true, i:b.i, k:b.k}); }
  });
  if (has.has('bunting')){
    const x0 = base.x0 - 2, x1 = base.x1 + 2, n = 7;
    for (let x = x0; x <= x1; x++){ const p = (x - x0)/(x1 - x0); L.rect(x, base.y0 + 1 + Math.round(5*4*p*(1 - p)), 1, 1, '#fff6dc'); }
    at.bunting = {pts:[]}; a = act('bunting');
    for (let k = 0; k < n; k++){ const p = (k + .5)/n, x = x0 + p*(x1 - x0), y = base.y0 + 1 + Math.round(5*4*p*(1 - p)); at.bunting.pts.push({x, y}); spot('bunting', x - 4, y, 8, 11, {wall:true, k});
      const d = a ? Math.abs(k - a.k) : 0, q = a ? a.p - d*.07 : 0;
      if (q > 0) turned(L, `dec_pennant_${FLAG_COLS[k % 4]}_1`, x, y, ring(q, 13, 1.7)*2.3/(1 + d*.7), {ax:4, ay:0}); else L.spr(`dec_pennant_${FLAG_COLS[k % 4]}_${1 + sway(t*1.6, k)}`, x, y); }
  }
  if (plan.banner){ const f = topF, {side, y} = plan.banner; const x = side < 0 ? f.x0 - 5 : f.x1 + 4, name = `dec_banner_${wizardLook(look).school}`, s = sprite(name); at.banner = {x, y}; spot('banner', x - 10, y, 21, 66); a = act('banner');
    if (!a) L.spr(name, x, y); else {   // snaps up like a blind, thinks about it, and drops
      const up = ease(ramp(a.p, 0, .3)), k = a.p < 1.2 ? 1 - .86*up : .14 + .86*ease(ramp(a.p, 1.2, 1.38)), hh = Math.max(6, Math.round(s.h*k)), st = a.p > 1.38 ? 1 + .14*ring(a.p - 1.38, 20, 5) : 1;
      L.x.drawImage(sheet(s.s), s.x, s.y, s.w, hh, x - s.ax, y, s.w, Math.round(hh*st));
      if (k < .98){ const w = 12 + Math.round((1 - k)*2), sp = Math.floor(a.p*20) % 3; L.rect(x - w, y + hh - 2, w*2 + 1, 8, INK); L.rect(x - w + 1, y + hh - 1, w*2 - 1, 6, '#c89a48'); L.rect(x - w + 1, y + hh - 1 + sp*2, w*2 - 1, 1, '#fff0c0'); L.rect(x - w + 1, y + hh + 4, w*2 - 1, 1, '#8a5a24'); } } }
  if (has.has('lanterns')) lamps(floors, plan, has).forEach((l, k) => {
    (at.lanterns ||= [])[k] = {...l, next:LANTERNS[(LANTERNS.indexOf(l.col) + 1) % 3]}; spot('lanterns', l.x - 7, l.y, 15, 24, {k}); const a = act('lanterns');
    L.rect(Math.min(l.wall, l.x), l.y, Math.abs(l.x - l.wall) + 1, 1, INK);
    if (a && a.k === k && a.p < 3.5) turned(L, `dec_lantern_${l.col}`, l.x, l.y, ring(a.p, 7, 1)*1.1, {ax:7, ay:0}); else L.spr(`dec_lantern_${l.col}`, l.x + sway(t, l.i), l.y);
  });
  if (plan.chimes){ const {i, side} = plan.chimes, f = floors[i]; a = act('chimes'); const x = side < 0 ? f.x0 : f.x1; at.chimes = {x, y:f.y0 + 3, side}; spot('chimes', side < 0 ? x - 23 : x - 2, f.y0 + 3, 25, 36);
    const swing = a ? Math.round(ring(a.p, 9, .9)*4) : 0; part(L, `dec_chimes_${a && a.p < 3 ? Math.floor(a.p*13) % 4 : Math.floor(t*3) % 12 < 8 ? Math.floor(t*3) % 4 : 0}`, x + swing*side, f.y0 + 3 - Math.abs(swing >> 1), {flip:side > 0}); }

  // ---- the roof
  if (has.has('clock')){
    const x = Math.round((topF.x0 + topF.x1)/2) + 1, wob = (a = act('clock')) ? Math.round(Math.sin(a.p*30)*1.2*fade(a.p, 1.3, .5)) : 0, y = topF.y0 - 16 + Math.min(0, wob); L.spr('dec_clock', x, y); at.clock = {x, y}; spot('clock', x - 18, y - 27, 37, 43);
    // the game's own time, always slightly wrong
    const m = ((g.m ?? 0) + 17 + (a ? Math.floor(ease(ramp(a.p, 0, 1.2))*720*2) : 0)) % 720, hand = (a, r, col) => { for (let k = 0; k <= r; k++) L.rect(x + Math.sin(a)*k, y - Math.cos(a)*k, 1, 1, col); };
    hand(m/720*Math.PI*2, 5, '#28183c'); hand((m % 60)/60*Math.PI*2, 8, '#a8242a'); L.rect(x, y, 1, 1, '#28183c');
  }
  // both flags share one tall pole on the right-hand eave, the rainbow on top
  if (has.has('pride_flag') || has.has('teapot_flag')){
    const x = topF.x1 - 1, top = tip.y - 20; let y = top + 3;
    pole(x, top, topF.y0 - 6); L.rect(x - 1, top - 3, 4, 4, INK); L.rect(x, top - 2, 2, 2, '#ffdc6a');
    if (has.has('pride_flag')){ at.pride_flag = {x:x + 3, y}; spot('pride_flag', x - 1, y - 6, 38, 34); a = act('pride_flag'); if (a) rainbow(L, x + 2, y + 12, a.p);
      ripple(L, x + 3, y, 34, 24, a ? t + ease(ramp(a.p, 0, 1.8))*6*2*Math.PI/3 : t, (k, yy) => RAINBOW.forEach((col, j) => L.rect(x + 3 + k, yy + j*4, 1, 4, col)), a ? 1 + .9*fade(a.p, 2, 1) : 1); y += 29; }
    if (has.has('teapot_flag')){ const s = sprite('dec_teapot_flag'); at.teapot_flag = {x:x + 3, y}; spot('teapot_flag', x - 1, y - 1, 34, 24); ripple(L, x + 3, y, s.w, s.h, t + 1, (k, yy) => L.x.drawImage(sheet(s.s), s.x + k, s.y, 1, s.h, x + 3 + k, yy, 1, s.h), .6); }
  }
  // every weathervane you own turns on the same mast, one above the other in the order you bought them
  const vanes = vanesOf(keys);
  if (vanes.length){
    if (vanes.length > 1) pole(tip.x - 1, tip.y - VANE_FOOT - VANE_STEP*(vanes.length - 1) - 1, tip.y - VANE_FOOT);
    L.spr('dec_vane_mast', tip.x, tip.y + 5);
    vanes.forEach((v, i) => {
      // mostly it noses about in the breeze; every so often it swings right round
      const y = tip.y - VANE_FOOT - VANE_STEP*i, hit = act(v), jog = vanes.map(act).find(q => q && q.p < 1.6), spin = hit && v !== 'vane_fish' ? ease(hit.p/2.6)*Math.PI*2*7 : jog && !hit ? Math.sin(ramp(jog.p, 0, 1.6)*Math.PI*2)*1.1 : 0;
      at[v] = {x:tip.x, y}; spot(v, tip.x - 24, y - 34, 48, 36);
      if (hit && v === 'vane_fish'){ if (fishAt(hit, tip.x, y, has.has('moat'))) return; if (hit.p < .35 || hit.p > 3.7){ turned(L, 'dec_vane_fish', tip.x, y - 14, Math.sin(hit.p*40)*.3*(hit.p < .35 ? 1 : fade(hit.p, 4.4, .7))); return; } }
      const a = t*.16 + i*2.1 + 1.2 + spin, sharp = hit && hit.p < 2.3 ? 1 : 4, turn = Math.max(-1, Math.min(1, Math.sin(a)*sharp)), wob = .94 + .06*Math.sin(t*1.7 + i);
      part(L, `dec_${v}`, tip.x, y, {squash:Math.max(.16, Math.abs(turn)*wob), flip:turn < 0});
    });
  }
  if (has.has('gargoyle')){
    // on the eave, or out on a stone bracket of its own when the clock needs the room
    const x = has.has('clock') ? Math.min(topF.x0 - 2, Math.round((topF.x0 + topF.x1)/2) - 40) : topF.x0 - 6, y = topF.y0 - 1;
    if (x < topF.x0 - 4){ L.rect(x - 15, y, topF.x0 - x + 15, 4, INK); L.rect(x - 14, y, topF.x0 - x + 14, 2, '#8480a0'); L.rect(x - 14, y + 2, topF.x0 - x + 14, 1, '#565270'); }
    a = act('gargoyle'); at.gargoyle = {x, y}; spot('gargoyle', x - 25, y - 50, 50, 50);
    L.spr(`dec_gargoyle_${(a ? a.p < .45 || (a.p > 2.9 && a.p < 3.1) : (t % 7) > 6.8) ? 1 : 0}`, x, y);
  }
  if (has.has('balloon')){
    const x = Math.round(topF.x0 - 42 + Math.sin(t*.5)*3), up = (a = act('balloon')) ? ease(ramp(a.p, .2, 2))*(1 - ease(ramp(a.p, 3.2, 5.4)))*34 + (a.p > 1.6 && a.p < 3.2 ? ring(a.p - 1.6, 12, 2)*3 : 0) : 0, y = Math.round(tip.y + 22 + Math.cos(t*.4)*3 - up), ex = topF.x0 - 2, ey = topF.y0 - 1;
    for (let k = 0; k <= 20; k++){ const p = k/20; L.rect(x + (ex - x)*p, y - 3 + (ey - y + 3)*p + Math.max(0, 5 - up*.15)*4*p*(1 - p), 2, up > 6 ? 3 : 1, '#f2e6c0'); }
    at.balloon = {x, y}; spot('balloon', x - 23, y - 69, 46, 69); if (a && a.p < 5){ const q = ease(ramp(a.p, .1, .5))*(1 - ease(ramp(a.p, 4.4, 5))); passenger(L, x, y - 5 - q*7, t); }
    L.spr('dec_balloon', x, y);
  }

  // ---- the ground
  if (has.has('statue')){
    const x = base.x0 - 52, p = sprite('dec_plinth'), m = statue(look); L.spr('dec_plinth', x, ground + 1);
    const y = ground + 1 - p.h; at.statue = {x, y, top:sprite('dec_plinth') ? 54 : 50}; spot('statue', x - 20, y - 54, 42, 54 + p.h);
    a = act('statue'); const X = L.x, put = (cv, sx, sy, hop) => { X.save(); X.translate(x + 2, y - Math.round(hop)); X.scale(sx, sy); X.drawImage(cv, -30, -60); X.restore(); };
    if (!a) X.drawImage(m, x - 28, y - 60);
    else {   // stretches, jumps round to look the other way with a grin, and is a statue again before anyone can prove it
      const q = a.p, hop = q > .3 && q < .62 ? Math.sin(ramp(q, .3, .62)*Math.PI)*15 : q > 3.44 && q < 3.72 ? Math.sin(ramp(q, 3.44, 3.72)*Math.PI)*13 : 0, squash = q < .3 ? 1 - .2*Math.sin(ramp(q, 0, .3)*Math.PI) : q > .62 && q < 1.1 ? 1 - .22*Math.exp(-(q - .62)*9)*Math.cos((q - .62)*22) : 1;
      const alive = q > .46 && q < 3.58, face = !alive ? '' : a.n % 3 === 0 ? (q > 1.8 ? 'fierce' : 'wow') : (q % 1.3) > 1.12 ? 'blink' : 'joy'; put(statue(look, face), (alive ? -1 : 1)*(2 - squash), squash, hop); }
  }
  if (has.has('topiary')){
    const x = base.x1 + 34; a = act('topiary'); at.topiary = {x, y:ground + 1}; spot('topiary', x - 26, ground - 55, 52, 56);
    if (!a) L.spr('dec_topiary', x, ground + 1); else { const q = a.p, k = q < .5 ? -.1*Math.sin(ramp(q, 0, .5)*Math.PI/2) : .1*ring(q - .5, 24, 2.4); turned(L, 'dec_topiary', x, ground + 1, 0, {ax:26, ay:56, scale:[1 - k*.7, 1 + k]}); }
    // a puff of smoke from its nose now and then
    const p = (t*.45) % 3; if (!a && p < 1) for (let k = 0; k < 3; k++){ const q = p - k*.12; if (q > 0) L.rect(x + 26 + q*9 + k, ground - 42 - q*12 + k, 3 - Math.floor(q*2), 3 - Math.floor(q*2), `rgba(240,240,250,${.9*(1 - q)})`); }
  }
  if (has.has('fountain')){ a = act('fountain'); const x = base.x1 + (has.has('topiary') ? 86 : 46), tea = a && a.p > .75 ? a.n % 2 === 0 : (t % 40) > 28; at.fountain = {x, y:ground + 1, tea}; spot('fountain', x - 24, ground - 47, 48, 48); L.spr(`dec_fountain_${tea ? 'tea_' : ''}${Math.floor(t*(a ? 14 : 7)) % 3}`, x, ground + 1); }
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
  const D = duckAct(), lo = cx + 26, hi = cx + R - 14; let dx = x, face = right;
  if (D.to != null){ const to = Math.max(lo, Math.min(hi, D.to + (D.to > x ? -12 : 12))); dx = x + (to - x)*ease(D.k); if (D.k > .02) face = D.to > dx; }
  const hot = act('moat'); if (hot && hot.dive){ hot.hx ??= x; dx = hot.hx + (x - hot.hx)*ease(ramp(hot.p, 4, 8)); face = hot.face ??= right; }
  at.moat = {y:y0, duckX:dx, duckY:dy, fishX:cx - Math.round(R*.7)}; spot('moat', cx - R, y0, R*2, H + 1, {water:true}); spot('moat', dx - 13, dy - 18, 26, 22, {dive:true});
  const s1 = sprite('dec_duck'); if (D.sink > 0){ const h = Math.round(s1.h*(1 - D.sink)); if (h > 0){ const X = L.x; X.save(); X.translate(Math.round(dx), dy - h); if (!face) X.scale(-1, 1); X.drawImage(sheet(s1.s), s1.x, s1.y, s1.w, h, -s1.ax, 0, s1.w, h); X.restore(); } }
  else { L.rect(dx - 9, dy, 18, 1, '#d4f4ff'); L.spr('dec_duck', dx, dy, {flip:!face}); }
  if (D.hat && D.sink < .3){ const [art, ox, oy] = DUCK_HATS[(D.hat - 1) % DUCK_HATS.length], w = art.indexOf('/'), h = art.split('/').length; stamp(L, dx + (face ? 4 : -4) - w/2, dy - 14 - h + 3, art, {flip:!face}); }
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
  const lampsNow = has.has('lanterns') ? lamps(floors, wallPlan(has, floors), has) : [];
  if (has.has('lanterns')) for (const l of lampsNow) if (seen(l.y)){
    const a = act('lanterns'), me = a && a.k === lampsNow.indexOf(l); if (me && a.p < 3.5) continue; const x = l.x + sway(t, l.i); X.globalAlpha = k; L.spr(`dec_lantern_${l.col}`, x, l.y, {alpha:k*.9});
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

// the flag sends a rainbow over the roof, behind the tower
function rainbow(L, x0, y0, p){
  const X = L.x, R = 60, cx = x0 - R + 4, from = 0, to = Math.PI*ease(ramp(p, .2, 1.5)), al = .85*fade(p, 5, 1); X.save(); X.globalCompositeOperation = 'destination-over'; X.globalAlpha = al;
  RAINBOW.forEach((col, j) => { const r = R - j*3; X.fillStyle = col; for (let a = from; a < to; a += .7/r) X.fillRect(Math.round(cx + Math.cos(a)*r), Math.round(y0 - Math.sin(a)*r*.9), 2, 3); }); X.restore();
}
