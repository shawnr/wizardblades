// What a decoration does when somebody taps it. js/decor.js draws the decorations, reports where each
// one is (spot) and asks act(key) whether it is up to something; this file keeps the clock, the extra
// sprites, the particles and the sounds. Every antic is worked out from its age alone, so nothing piles up.
import { sprite, sheet } from './pixel.js';
import { drawMinion } from './figures.js';
import { sfx } from './sound.js';
import { reduce } from './art.js';

const INK = '#120a1a';
// how long each one lasts, in seconds
export const LIFE = {vane_rooster:4.2, vane_dragon:4, vane_fish:4.4, teapot_flag:4.6, pride_flag:5, bunting:2.6, banner:2.2, lanterns:6, window_boxes:4.6, ivy:3,
  chimes:4, fairy_lights:4.6, topiary:4, stained_glass:4.6, gargoyle:3.4, clock:4.4, balloon:5.5, fountain:4.6, moat:9, statue:4.4, fern:3.4};
// these finish what they are doing first; the rest start over on every tap
const BUSY = new Set(['vane_fish', 'balloon', 'statue', 'gargoyle', 'clock', 'pride_flag', 'teapot_flag']);
export const finishes = (...keys) => keys.forEach(k => BUSY.add(k));
export const spots = [], says = [], at = {};
const live = {};
export const count = {};      // how many times each has been tapped this visit; the second tricks go by it
let now = 0, queue = [], owned = new Set(), tower = null, tapped = new Set(), finale = false;
// a frame begins. Another tower: whatever the last one's decorations were up to is forgotten
export function begin(t, keys, id = null){
  if (id !== tower || t < now){ tower = id; queue = []; finale = false; tapped = new Set(); for (const k of Object.keys(live)) delete live[k]; for (const k of Object.keys(count)) delete count[k]; }
  now = t; owned = new Set(keys); const due = queue.filter(q => q.t <= t); queue = queue.filter(q => q.t > t); for (const q of due) q.f();
  spots.length = 0; says.length = 0;
}
export const later = (s, f) => queue.push({t:now + s, f});
export const spot = (key, x, y, w, h, o = {}) => spots.push({key, x, y, w, h, ...o});
export const busy = () => Object.keys(live).some(act);
export function act(key){ const a = live[key]; if (!a || a.still) return null; a.p = now - a.t0; if (a.p > LIFE[key] || a.p < 0){ delete live[key]; return null; } return a; }
export const say = (x, y, text, big = false) => says.push({x, y, text, big});

// what is under a tap at (x, y), in art pixels: only what is hit exactly, or with a pad, whatever stands clear of
// the walls and is no further off than that. What hangs on a wall has to be hit exactly, so the rest of the floor still opens
export function under(x, y, pad = 0){
  const inside = (s, m) => x >= s.x - m && x <= s.x + s.w + m && y >= s.y - m && y <= s.y + s.h + m;
  const hit = spots.filter(s => !s.low && inside(s, 0)).sort((a, b) => a.w*a.h - b.w*b.h)[0]; if (hit) return hit;
  const far = s => Math.hypot(Math.max(s.x - x, 0, x - s.x - s.w), Math.max(s.y - y, 0, y - s.y - s.h));
  return spots.filter(s => !s.wall && !s.low && inside(s, Math.max(0, pad))).sort((a, b) => far(a) - far(b))[0] || null;
}
const ALL = Object.keys(LIFE), shuffled = l => l.map((k, i) => [noise(i, 77), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
// the sound of each: most have one, a few change with what happens
const voice = (key, a) => key.startsWith('p_') ? `prk_${key.slice(2)}${key === 'p_notes' ? `_${(a.n - 1) % 2}` : ''}` : key === 'bunting' ? `dec_bunting_${(a.k || 0) % 7}` : key === 'topiary' && a.n % 4 === 0 ? 'dec_hiccup' : key === 'moat' && !a.dive ? 'dec_ripple'
  : key === 'statue' && a.n % 3 === 0 ? 'dec_pigeon' : key === 'fairy_lights' && a.n % 3 === 0 ? 'dec_fairy' : `dec_${key}`;
export const SOUNDS = [...ALL.filter(k => k !== 'bunting').map(k => `dec_${k}`), ...[0, 1, 2, 3, 4, 5, 6].map(i => `dec_bunting_${i}`), 'dec_hiccup', 'dec_ripple', 'dec_pigeon', 'dec_fairy'];
const SCORES = ['7', '9½', '3', '10', '6', '8', '2', 'Hm.', '4¾', '11'];
export function poke(key, o = {}){
  if (BUSY.has(key) && act(key)) return false;
  // tapping the water while the duck is under does nothing new
  if (key === 'moat' && act('moat') && live.moat.dive && live.moat.p < 3) return false;
  const n = count[key] = (count[key] || 0) + 1;
  const a = live[key] = {t0:now, n, p:0, ...o};
  sfx(voice(key, a));
  if (reduce) a.still = true;      // this device asked for less motion: a few sparkles where it was tapped (drawAntics)
  if (o.echo || a.still) return true;
  // tap every one the shop sells (the fern is a gift, so it isn't counted) and the whole tower goes off at once, one time a visit
  tapped.add(key);
  if (!finale && ALL.every(k => k === 'fern' || tapped.has(k))){ finale = true; later(4.5, () => shuffled(ALL).forEach((k, i) => later(i*.11, () => { const l = spots.filter(s => s.key === k); if (l.length) poke(k, {...pick(l, noise(i, 3)*l.length), echo:true}); }))); }
  // the hedge dragon answers the brass one
  if (key === 'vane_dragon' && owned.has('topiary')) later(2.6, () => { if (!act('topiary')) poke('topiary', {echo:true}); });
  // the gargoyle marks other people's work, when it feels like it
  if (key !== 'gargoyle' && owned.has('gargoyle') && (n + key.length) % 3 === 0) later(1.9, () => { if (!act('gargoyle')) poke('gargoyle', {echo:true, of:key}); });
  return true;
}

// ---------------------------------------------------------------- small helpers
export const ease = p => 1 - (1 - Math.min(1, Math.max(0, p)))**3;
export const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a)/(b - a)));
export const fade = (p, end, len = .5) => ramp(end - p, 0, len);
export const boing = (p, f = 14, d = 3) => p <= 0 ? 0 : 1 - Math.exp(-p*d)*Math.cos(p*f);   // 0 to 1, overshooting
export const ring = (p, f = 9, d = 1.4) => Math.sin(p*f)*Math.exp(-p*d);                      // a swing dying down
export const noise = (a, b = 0) => { let h = (a*374761393 + b*668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
const PAL = {K:INK, W:'#ffffff', w:'#d4d8ec', S:'#a4a8c4', Y:'#ffd23c', y:'#d8961e', R:'#e8423c', r:'#982030', O:'#ff9638', B:'#5a9cf0', b:'#2c5cb0', P:'#ff8ec0', T:'#c47a34', t:'#8a4a18', G:'#5cc05c', g:'#2c7a3c', C:'#fff0cc', c:'#e0c090', s:'#7a7a9c', V:'#c8a0ff'};
export function stamp(L, x, y, art, o = {}){
  const rows = art.split('/'), w = rows[0].length; x = Math.round(x); y = Math.round(y);
  if (o.alpha != null) L.x.globalAlpha = Math.max(0, o.alpha);
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') L.rect(x + (o.flip ? w - 1 - i : i), y + j, 1, 1, (o.pal && o.pal[r[i]]) || PAL[r[i]]); });
  L.x.globalAlpha = 1;
}
const CUP = '.KKKKKKKK..../KCCCCCCCCKKK./KWWWWWWWcK.cK/KWWPWPWWcK.cK/KWWWPWWWcKKK./.KWWWWWcK..../..KKKKKK...../KccccccccK...';
const EGG = '..KKK../.KWWCK./KWWWCCK/KWWCCcK/KWCCCcK/.KCccK./..KKK..';
const BEE = [ '..ww.ww../.KKKKKK../KYKYKYKK./KYKYKYWKK/.KKKKKK..', '........./.KKKKKK../KYKYKYKK./KYKYKYWKK/.KKwKwK..'];
const BIRD = ['KK....KK./KBK..KBKK/.KBKKBBWKO/..KBBBBK./...KKKK..', '...KKK.../..KBBBKK./.KBBBBWKO/KBKBBKK../KK.KK....'];
const PIGEON = ['....KKK../...KSVKKO/KKKKSGK../KSSSSSK../KwSSSwK../.KKSSK.../..K.K....', '..KKKKK../.KwwKVKKO/..KwSGK../KSSSSSK../KSSSSwK../.KKKKK...'];
const COIN = ['.KKKK./KYYYyK/KYWYyK/KYYYyK/KyyyyK/.KKKK.', '..KK../.KYYK./.KYYK./.KYYK./.KYyK./..KK..'];
const CUCKOO = '..KKKK.../.KYYYYK../.KYKYYKKK/.KYYYYOOK/KYYYYYKK./KyYYYYK../.KKKKK...';
const HELMET = '....KRK..../..KKRRKK.../.KSwwwSSK../KSwwwwSSsK./KKKKKKKKKKK', CROWN = 'K..K..K/KYKYKYK/KYYRYYK/KyyyyyK/KKKKKKK', BOOT = '..KKKK/..KTtK/..KTtK/KKKTtK/KTTTtK/KKKKKK';
const FAIRY = ['WW...WW/WwW.WwW/.WWCWW./...P.../..WPW../..W.W..', '......./WW.C.WW/.WwPwW./..WPW../.W.P.W./......'];
const HEART = '.R.R./RRPRR/RRRRR/.RRR./..R..', LEAF = '.G/Gg', FLOWER = '.W./WYW/.W.';
const BUTTER = ['PP.PP/PVKVP/.PKP./PP.PP', '.P.P./.VKV./..K../.P.P.'];
const pick = (list, f) => list[Math.floor(f) % list.length];

// a burst of drops thrown up from (x, y) and falling back
export function splash(L, x, y, p, o = {}){
  const {n = 18, up = 60, wide = 26, cols = ['#d4f4ff', '#8ad4f8', '#4aa4e8'], g = 150, size = 2} = o; if (p < 0 || p > 2) return;
  for (let k = 0; k < n; k++){ const vx = (noise(k, 1)*2 - 1)*wide, vy = -up*(.45 + noise(k, 2)*.55), yy = vy*p + g*p*p/2; if (yy > 3) continue; L.rect(x + vx*p, y + yy, k % 3 ? size : 1, k % 3 ? size : 1, cols[k % cols.length]); }
}
export const glow = (P, x, y, r, col, a) => { if (a > .01) P.lights.unshift({x, y, r, col, a}); };
// a sprite turned about its middle
export function turned(L, name, x, y, a, o = {}){
  const s = sprite(name); if (!s) return; const X = L.x; X.save(); X.translate(Math.round(x), Math.round(y)); X.rotate(a); if (o.flip) X.scale(-1, 1); if (o.scale) X.scale(...o.scale);
  X.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, -(o.ax ?? Math.round(s.w/2)), -(o.ay ?? Math.round(s.h/2)), s.w, s.h); X.restore();
}

// where the leaping fish is: down into the moat (or just a high loop) and back up to its rod. null: on the rod; hide: under water
export function fishAt(a, x, y, pool){
  const p = a.p; if (p < .35 || p > 3.7) return null;
  if (!pool){ const q = ramp(p, .35, 3.7), ang = q*Math.PI*2; return {x:x + Math.sin(ang)*52, y:y - 18 - (1 - Math.cos(ang))*24, a:ang*2}; }
  const arc = (q, x0, y0, x1, y1, h) => ({x:x0 + (x1 - x0)*q, y:y0 + (y1 - y0)*q - h*4*q*(1 - q)});
  if (p < 1.6){ const q = ramp(p, .35, 1.6); return {...arc(q, x, y - 14, pool.x, pool.y, 46), a:-.5 + q*2.1 + (q < .5 ? 0 : .1), flip:pool.x < x}; }
  if (p < 2.4) return {hide:true, x:pool.x, y:pool.y};
  const q = ramp(p, 2.4, 3.7); return {...arc(q, pool.x, pool.y, x, y - 14, 54), a:-1.4 + q*(1.4 + Math.PI*2), flip:false};
}
// the duck: null, or how far under it is, what it wears and where it is heading
export function duckAct(){
  const a = act('moat'); if (!a) return {};
  if (!a.dive) return {to:a.x, k:ramp(a.p, .2, 1.6)*fade(a.p, 8, 2), p:a.p};
  const p = a.p; return {sink:p < .5 ? ramp(p, .1, .5) : p < 1.7 ? 1 : 1 - ease(ramp(p, 1.7, 2)), up:p > 1.7, hat:p > 1.7 && p < 8.6 ? a.n : 0, p};
}
export const DUCK_HATS = [[HELMET, -1, -5], [CROWN, 1, -5], [CUP, -1, -8], [BOOT, 1, -6]];

// ---------------------------------------------------------------- everything loose: in front of the tower, after the light has tinted it
export function drawAntics(P, t, g){
  const L = P.layer, X = L.x; let a, s;
  if (reduce){ for (const [k, q] of Object.entries(live)){ const p = now - q.t0; if (p > 1 || q.x == null){ delete live[k]; continue; } for (let i = 0; i < 4; i++) L.spr(`pr_spark_${i % 2 ? 4 : 6}_gold`, q.x + [-9, 8, -4, 11][i], q.y + [-7, -10, 6, 4][i], {alpha:1 - p}); } return; }
  const flame = (k, p) => p < .25 ? '#fffbe0' : p < .45 ? '#ffe060' : p < .68 ? '#ff9a2c' : p < .86 ? '#e0481c' : 'rgba(90,70,90,.6)';
  if ((a = act('vane_rooster')) && (s = at.vane_rooster)){
    if (a.p > 2.3 && a.p < 4.1) say(s.x + 26, s.y - 30, a.n % 4 === 0 ? 'Oh! An egg.' : 'Cock-a-doodle-doo!');
    if (a.n % 4 === 0 && a.p > 2){ // it rolls off the roof and bounces
      const p = a.p - 2, y0 = s.y, fall = g.ground - 6 - y0, y = Math.min(fall, 190*p*p), hit = Math.sqrt(fall/190), b = p > hit ? Math.abs(Math.sin((p - hit)*7))*12*Math.exp(-(p - hit)*3) : 0; stamp(L, s.x + 12 + p*22, y0 + y - b, EGG); }
    for (let k = 0; k < 5; k++){ const p = a.p*.7 - k*.13; if (p > 0 && p < 1) stamp(L, s.x + (noise(k, 5) - .5)*60 + Math.sin(p*7 + k)*6, s.y - 14 + p*46, '.W/WS', {alpha:1 - p}); }
  }
  if ((a = act('vane_dragon')) && (s = at.vane_dragon) && a.p < 3){ // a pinwheel of sparks
    const big = Math.sin(ramp(a.p, 0, 3)*Math.PI);
    for (let k = 0; k < 150; k++){ const age = (a.p*1.5 + k*.618) % 1, ang = noise(k, 8)*6.283 - (a.p - age*.6)*8, r = 18 + age*44*big; if (big > .12) L.rect(s.x + Math.cos(ang)*r, s.y - 16 + Math.sin(ang)*r*.8 + age*age*12, age < .5 ? 2 : 1, age < .5 ? 2 : 1, flame(k, age)); }
    glow(P, s.x, s.y - 16, 46, [255, 150, 50], .22*big);
  }
  if ((a = act('vane_fish')) && (s = at.vane_fish)){
    const pool = at.moat && {x:at.moat.fishX, y:at.moat.y + 7}, f = fishAt(a, s.x, s.y, pool);
    if (f && !f.hide){ turned(L, 'dec_vane_fish', f.x, f.y, f.a, {flip:f.flip}); for (let k = 0; k < 6; k++) L.rect(f.x + (noise(k, Math.floor(t*12)) - .5)*34, f.y + 6 + noise(k, Math.floor(t*12) + 9)*16, 2, 2, k % 2 ? '#8ad4f8' : '#d4f4ff'); }
    if (pool){ splash(L, pool.x, pool.y, a.p - 1.55, {n:26, up:84, wide:36}); splash(L, pool.x, pool.y, a.p - 2.4, {n:18, up:60}); }
    if (a.p > 3.7) for (let k = 0; k < 8; k++){ const p = a.p - 3.7 + noise(k)*.2; L.rect(s.x - 20 + k*6, s.y - 4 + p*70, 1, 3, '#8ad4f8'); }
  }
  if ((a = act('teapot_flag')) && (s = at.teapot_flag)){ // the pot on the flag pours; a cup comes up to catch it
    const p = a.p, sx = s.x + 6, sy = s.y + 7, cy = s.y + 30 + (1 - ease(ramp(p, 0, .7)))*70 + ease(ramp(p, 3.6, 4.6))*90, full = ramp(p, .9, 2.7), cx = sx - 6;
    if (p > .7 && p < 2.8) for (let y = sy; y < cy + 1; y++) if (y - sy < (p - .7)*160) L.rect(sx + Math.round(Math.sin(y*.5 - t*16)*.6), y, 2, 1, y % 5 < 2 ? '#ffd890' : '#d08430');
    stamp(L, cx, cy, CUP); if (full > 0) L.rect(cx + 1, cy + 1, Math.round(8*full), 1, '#c07020');
    if (p > 1.2) for (let k = 0; k < 3; k++){ const q = (t*.8 + k/3) % 1; L.rect(cx + 2 + k*2 + Math.sin(q*6 + k)*1.5, cy - 2 - q*13, 1, 2, `rgba(255,255,255,${(1 - q)*.9*fade(p, 4.6, .5)})`); }
    if (p > 2.8 && p < 4) stamp(L, cx + 2, cy - 12 - (p - 2.8)*9, HEART, {alpha:fade(p, 4, .5)});
  }
  if ((a = act('bunting')) && (s = at.bunting)){ const m = s.pts[a.k]; if (m && a.p < 1.4) L.spr(`pr_note_${a.k % 2}_${['gold', 'pink', 'cyan', 'lime'][a.k % 4]}`, m.x + 4 + Math.sin(a.p*5)*4, m.y - 2 - a.p*26, {alpha:fade(a.p, 1.4, .5)}); }
  if ((a = act('banner')) && (s = at.banner) && a.p > 1.3) for (let k = 0; k < 12; k++){ const p = a.p - 1.3; if (p < .8) L.rect(s.x + (k/11 - .5)*22 + (noise(k) - .5)*p*24, s.y + 66 + noise(k, 2)*8 + p*14, 2, 1, `rgba(240,232,210,${.8 - p})`); }
  if ((a = act('lanterns')) && (s = at.lanterns && at.lanterns[a.k])){ // a little one lets go and floats off
    const p = a.p, q = ramp(p, .4, 6), x = s.x + (s.side || 1)*q*26 + Math.sin(p*1.7)*5, y = s.y - ease(q)*30 - q*120, al = ramp(p, .3, .8)*fade(p, 6, 1.4);
    L.spr(`dec_lantern_${s.next}`, x, y, {alpha:al}); glow(P, x, y + 11, 24, [255, 190, 100], .6*al);
  }
  if ((a = act('window_boxes')) && (s = at.window_boxes && at.window_boxes[a.k])){ // the flowers shoot up, and a bee comes to see
    const h = 17*boing(a.p*1.1, 12, 3)*(1 - ease(ramp(a.p, 3.7, 4.5))), cols = ['P', 'Y', 'V', 'R', 'W'];
    for (let k = 0; k < 5; k++){ const x = s.x - 8 + k*4, hh = Math.round(h*(.65 + .35*Math.abs(Math.sin(k*2 + 1)))), lean = Math.round(Math.sin(t*3 + k)*1.2), top = s.y - 5 - hh; if (hh < 1) continue;
      L.rect(x, top, 1, hh, '#2c7a3c'); if (hh > 8) L.rect(x + (k % 2 ? 1 : -2), top + 6, 2, 1, '#5cc05c'); stamp(L, x - 2 + lean, top - 3, '.KKK./KWWWK/KWyWK/KWWWK/.KKK.', {pal:{W:PAL[cols[k]], y:'#fff6a0'}}); }
    const q = a.p - .7; if (q > 0){ const out = ramp(a.p, 3.4, 4.6), x = s.x + Math.sin(q*3.1)*17 + out*70, y = s.y - 26 + Math.sin(q*5.3)*7 - out*60 - (1 - ramp(q, 0, .5))*50; stamp(L, x - 4, y, pick(BEE, t*18), {flip:Math.cos(q*3.1) < 0 && !out}); }
  }
  if ((a = act('ivy')) && (s = at.ivy && at.ivy[a.k])){
    for (let k = 0; k < 12; k++){ const p = a.p*.8 - noise(k)*.35; if (p > 0 && p < 1) stamp(L, s.x + s.side*(noise(k, 2)*8) + Math.sin(p*8 + k)*5, s.y + noise(k, 3)*s.h*.6 + p*44, LEAF, {alpha:1.3 - p}); }
    if (a.p < 1.1 && a.p > .15) for (const [dx, dy] of [[1, 9], [2, 21]]) if (s.h > dy + 6 && (a.p*3 + dy) % 2 > .25){ const x = s.x + s.side*dx - 2, y = s.y + dy; L.rect(x - 1, y - 1, 8, 4, INK); L.rect(x, y, 2, 2, '#ffe060'); L.rect(x + 4, y, 2, 2, '#ffe060'); }
    for (let k = 0; k < 4; k++){ const p = a.p - 1 - k*.12; if (p > 0) stamp(L, s.x + s.side*p*(30 + k*17) - 4, s.y + 14 - p*(38 + k*10) + Math.sin(p*9 + k)*3, pick(BIRD, t*11 + k), {flip:s.side < 0, pal:k % 2 ? {B:'#f0a040', W:'#fff0cc'} : null, alpha:fade(a.p, 3, .4)}); }
  }
  if ((a = act('chimes')) && (s = at.chimes)) for (let k = 0; k < 6; k++){ const p = a.p*.75 - k*.22; if (p > 0 && p < 1) L.spr(`pr_note_${k % 2}_${['gold', 'cyan', 'pink', 'lime'][k % 4]}`, s.x + s.side*(16 + p*16) + Math.sin(p*6 + k*2)*7, s.y + 26 - p*44, {alpha:Math.min(1, 2.4*(1 - p))}); }
  if ((a = act('fairy_lights')) && a.n % 3 === 0 && at.fairy_lights){ // real fairies not included. Usually
    const b = at.fairy_lights.find(b => b.i === a.i && b.k === a.k); if (b){ const p = a.p, q = ramp(p, .3, 4.3), r = Math.sin(q*Math.PI), x = b.x + Math.sin(q*Math.PI*4)*34*r, y = b.y - r*30 + Math.sin(q*Math.PI*6)*8*r;
      for (let k = 1; k < 9; k++){ const z = Math.max(0, q - k*.012), rr = Math.sin(z*Math.PI); L.rect(b.x + Math.sin(z*Math.PI*4)*34*rr, b.y - rr*30 + Math.sin(z*Math.PI*6)*8*rr + k*.6, 1, 1, k % 2 ? '#fff6a0' : '#ffb0e0'); }
      if (p > .3){ stamp(L, x - 3, y - 3, pick(FAIRY, t*14)); glow(P, x, y, 17, [255, 220, 255], .7); } } }
  if ((a = act('topiary')) && (s = at.topiary)){
    const mx = s.x + 25, my = s.y - 41, p = a.p - .5;
    if (a.n % 4 === 0){ // hiccups. It is a very gentle hedge
      for (let k = 0; k < 9; k++){ const q = p*.42 - k*.05; if (q > 0 && q < 1) stamp(L, mx + q*62 + Math.sin(q*13 + k)*7, my - q*(26 + noise(k)*46) + Math.cos(q*9 + k*2)*5, pick(BUTTER, t*9 + k), {alpha:fade(q, 1, .25), pal:[null, {P:'#ffd23c', V:'#ff9638'}, {P:'#8ad4f8', V:'#5a9cf0'}][k % 3]}); }
      if (p > 0 && p < 1.4) say(mx - 6, my - 26, 'Hic!');
    } else {
      const on = p > 0 && p < 1.5;
      if (p > 0 && p < 2.1) for (let k = 0; k < 210; k++){ const age = (p*2.4 + k*.618) % 1, born = p - age/2.4; if (born < 0 || born > 1.5) continue; const w = 2 + age*13, sz = age < .15 ? 2 : age < .75 ? 4 : 3; L.rect(mx + age*58 + noise(k, 4)*4, my + (noise(k, 7) - .5)*w*1.5 - age*age*8 - sz/2, sz, sz, flame(k, age + (noise(k, 9) - .5)*.26)); }
      if (on){ glow(P, mx + 24, my, 52, [255, 120, 30], .3); glow(P, mx, my, 14, [255, 220, 140], .3); }
      if (at.fountain && p > .7 && p < 3) for (let k = 0; k < 7; k++){ const q = (p - .7)*.6 - k*.08; if (q > 0 && q < 1) L.spr(`pr_puff_${q > .5 ? 1 : 0}`, at.fountain.x - 14 + noise(k, 6)*30, s.y - 44 - noise(k, 5)*8 - q*34, {alpha:(1 - q)*.85}); }   // the fountain turns to steam
      if (p > 1.6) for (let k = 0; k < 3; k++){ const q = (p - 1.6)*.7 - k*.16; if (q > 0 && q < 1) L.rect(mx + q*7, my - 3 - q*20, 3, 3, `rgba(70,60,80,${.8*(1 - q)})`); }
    }
  }
  if ((a = act('stained_glass')) && (s = at.stained_glass)){ // beams of coloured light, turning
    const k = ramp(a.p, 0, .3)*fade(a.p, 4.6, .8); X.save(); X.globalCompositeOperation = 'lighter';
    ['255,63,98', '255,181,46', '56,200,106', '58,140,255', '180,92,255', '255,120,220'].forEach((col, j) => { const ang = j/6*Math.PI*2 + a.p*1.5, w = .17, r = 96, x = s.x, y = s.y - 16;
      const gr = X.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, `rgba(${col},${.62*k})`); gr.addColorStop(1, `rgba(${col},0)`); X.fillStyle = gr; X.beginPath(); X.moveTo(x, y); X.lineTo(x + Math.cos(ang - w)*r, y + Math.sin(ang - w)*r); X.lineTo(x + Math.cos(ang + w)*r, y + Math.sin(ang + w)*r); X.fill(); });
    X.restore(); L.spr('dec_stained_lit', s.x, s.y - 3, {alpha:k*(.6 + .4*Math.sin(a.p*13))}); glow(P, s.x, s.y - 18, 30, [255, 190, 240], .5*k);
  }
  if ((a = act('gargoyle')) && (s = at.gargoyle)){ // holds up a card with a mark on it
    const up = ease(ramp(a.p, .5, .8))*(1 - ease(ramp(a.p, 2.9, 3.3))), y = s.y - 34 - up*28, x = s.x; if (up > .02){ const h = Math.round(up*20); L.rect(x - 1, y + 12, 3, 16, INK); L.rect(x, y + 12, 1, 16, '#c8925a'); L.rect(x - 15, y - 8, 31, 22, INK); L.rect(x - 14, y - 7, 29, 20, '#fff8e4'); L.rect(x - 14, y + 11, 29, 2, '#dcc8a0'); if (up > .3) say(x, y + 3, SCORES[(a.n*3 + (a.of || '').length) % SCORES.length], 'card'); }
  }
  if ((a = act('clock')) && (s = at.clock)){ const p = a.p - 1.2, beat = p/.85, k = Math.floor(beat), on = p > 0 && k < 3, out = on ? Math.sin(Math.min(1, (beat % 1)*1.25)*Math.PI)**.5 : 0;
    if (on){ const x = s.x + 14 + out*12; L.rect(s.x + 15, s.y + 3, Math.max(0, x - s.x - 14), 2, '#8a8098'); stamp(L, x, s.y - 2, CUCKOO); L.rect(s.x + 11, s.y - 4, 5, 11, INK); if (out > .7) say(s.x + 46, s.y - 30, 'Cuckoo!'); } }
  if ((a = act('balloon')) && (s = at.balloon)){ const p = a.p, on = p < 1.7 && Math.sin(p*22) > -.75;
    if (on){ for (let k = 0; k < 14; k++){ const q = (p*4 + k*.618) % 1; L.rect(s.x - 2 + (noise(k) - .5)*5*(1 - q), s.y - 17 - q*12, 2, 2, flame(k, q*.9)); } glow(P, s.x, s.y - 40, 34, [255, 190, 90], .7); }
    if (p > 1.6 && p < 4.2) say(s.x + 6, s.y - 74, 'Higher!'); }
  if ((a = act('fountain')) && (s = at.fountain)){
    const p = a.p, top = s.y - 44; if (p < .75){ const q = p/.75, x = s.x + 34*(1 - q), y = s.y - 50 - 4*46*q*(1 - q)*.8 + q*8; stamp(L, x - 3, y - 3, pick(COIN, t*16)); }
    const gush = ramp(p, .75, 1.05)*(1 - ease(ramp(p, 3.2, 4.2))), tea = s.tea, cols = tea ? ['#ffe0a0', '#e8a448', '#c07020'] : ['#e4fbff', '#80d0f6', '#3a9cdc'];
    if (gush > 0){ const h = 58*gush; for (let k = 0; k < 170; k++){ const q = (t*1.25 + k*.618) % 1, vx = (noise(k, 3) - .5)*50, y = top - h*4*q*(1 - q)*(.6 + noise(k)*.4) + q*q*30; L.rect(s.x + vx*q, y, 2, q < .5 ? 3 : 2, cols[k % 3]); }
      for (let y = 0; y < h*.8; y++) for (let j = 0; j < 4; j++) L.rect(s.x - 2 + j, top - y, 1, 1, cols[Math.floor(noise(j, y + Math.floor(t*40))*1.6 + (j === 3 ? 1 : 0))]); if (!tea) for (let r = 0; r < 5; r++){ const R = 27 + r*2; for (let an = 0; an < 1; an += .025) L.rect(s.x + 16 - Math.cos(an*Math.PI)*R, top - 14 - Math.sin(an*Math.PI)*R*.8, 2, 2, ['rgba(255,90,90,.5)', 'rgba(255,200,80,.5)', 'rgba(110,220,120,.5)', 'rgba(90,160,255,.5)', 'rgba(190,120,255,.5)'][4 - r]); } }
    if (p > .7 && p < 1.5) stamp(L, s.x - 2, top - 22 - (p - .7)*14, '..Y../.YWY./YWWWY/.YWY./..Y..', {alpha:fade(p, 1.5, .3)});
  }
  if ((a = act('moat')) && (s = at.moat)){
    const cx = a.dive ? s.duckX : a.x, cy = a.dive ? s.duckY : a.y, rings = (from, x, y) => { for (let r = 0; r < 3; r++){ const q = (a.p - from)*.9 - r*.22; if (q > 0 && q < 1){ const R = q*20; for (let an = 0; an < 24; an++){ const X1 = x + Math.cos(an/24*Math.PI*2)*R, Y1 = y + Math.sin(an/24*Math.PI*2)*R*.28; if (Y1 > s.y + 4 && Y1 < s.y + 14) L.rect(X1, Y1, 2, 1, `rgba(228,250,255,${1 - q})`); } } } };
    if (a.dive){ rings(.3, cx, cy); rings(1.7, cx, cy); splash(L, cx, cy, a.p - .35, {n:10, up:36, wide:18, size:1}); splash(L, cx, cy, a.p - 1.7, {n:18, up:52, wide:24});
      if (a.p > .7 && a.p < 1.7) for (let k = 0; k < 4; k++){ const q = (t*1.6 + k*.27) % 1; L.rect(cx - 5 + k*3, cy - q*5, 2, 2, `rgba(228,250,255,${1 - q})`); }
      if (a.p > 2.1 && a.p < 3.8) say(cx + 6, cy - 24, ['Quack!', 'Halt!', 'Who goes there?', 'Quack?'][a.n % 4]);
    } else { rings(0, cx, cy); splash(L, cx, cy, a.p, {n:9, up:34, wide:14}); if (a.p > 1.7 && a.p < 3) say(s.duckX + 6, s.duckY - 22, 'Quack?'); }
  }
  if ((a = act('statue')) && (s = at.statue)){
    const p = a.p; for (const t0 of [.62, 3.72]) if (p > t0 && p < t0 + .6) for (let k = 0; k < 10; k++){ const q = (p - t0)/.6; L.rect(s.x + (k/9 - .5)*(26 + q*26), s.y - 2 - noise(k)*8*q, 2, 2, `rgba(220,216,236,${.9*(1 - q)})`); }
    if (a.n % 3 === 0 && p > .9 && p < 4.3){ const inn = ease(ramp(p, .9, 1.6)), out = ramp(p, 3.6, 4.3), x = s.x + (1 - inn)*70 - 3 - out*60, y = s.y - s.top - 5 - (1 - inn)*46 - out*50; stamp(L, x, y, pick(PIGEON, inn < 1 || out > 0 ? t*12 : t*1.5), {flip:true}); if (p > 1.8 && p < 3.4) say(x + 6, y - 10, 'Coo.'); }
    else if (p > 1 && p < 3.5){ const f = Math.sin((p - 1)*7); L.spr(`pr_spark_${f > 0 ? 6 : 4}_gold`, s.x - 17, s.y - s.top + 4); L.spr(`pr_spark_${f > 0 ? 2 : 4}_gold`, s.x + 15, s.y - s.top + 14); glow(P, s.x - 16, s.y - s.top + 5, 18, [255, 220, 140], .5); }
  }
  if ((a = act('fern')) && (s = at.fern)) for (let k = 0; k < 4; k++){ const q = a.p*.55 - k*.16; if (q > 0 && q < 1) stamp(L, s.x - 3 + Math.sin(q*7 + k*2)*9, s.y - 24 - q*30, HEART, {alpha:Math.min(1, 2*(1 - q))}); }
}
export const passenger = (L, x, y, t) => drawMinion(L, 3, x, y - Math.round(Math.abs(Math.sin(t*6))*2), {frame:Math.floor(t*8) % 3});

// the words, at the screen's own sharpness
export function drawSays(P){
  if (!says.length) return; const list = says.slice();
  P.post.push((c, ps) => { const V = P.view, kk = P.k, z = ps*V.z; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const s of list){ const card = s.big === 'card', fs = (card ? 21 : 15)*kk*(card ? V.z : 1); c.font = `700 ${fs}px Almendra, serif`; let x = V.ox + s.x*z, y = V.oy + s.y*z;
      if (!card){ const w = c.measureText(s.text).width + 16*kk, h = 25*kk; x = Math.min(c.canvas.width - w/2 - 4*kk, Math.max(w/2 + 4*kk, x)); c.fillStyle = '#fff8e4'; c.strokeStyle = INK; c.lineWidth = 2*kk; c.beginPath(); c.roundRect(x - w/2, y - h/2, w, h, 6*kk); c.fill(); c.stroke(); }
      c.fillStyle = '#28183c'; c.fillText(s.text, x, y + kk); }
    c.restore(); });
}
