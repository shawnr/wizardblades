// Pranks other wizards played on a tower (tw.pranks[].art), drawn for a day on the whole-tower view.
// The sprites come from tools/art/pranks.py; everything here is in whole art pixels. The goose is
// drawn with the wizard in js/play/pixeltower.js, because it walks about and can be tapped.
import { sprite, sheet } from './pixel.js';
import { wizardLayers } from './figures.js';

export const PRANK_ART = ['goose', 'duck', 'pink', 'cloud', 'confetti', 'bubbles', 'hat', 'notes', 'snow', 'frogs', 'glitter', 'moustache', 'crows',
  'googly', 'chickens', 'cushion', 'ghost'];
// how far each one reaches above the roof's tip, so the tower can scroll far enough to show it
const REACH = {duck:46, hat:80, cloud:52, cushion:30, bubbles:40, crows:22};
export const prankHeadroom = arts => Math.max(0, ...[...arts].map(a => REACH[a] || 0));

const INK = '#120a1a';
const frac = v => v - Math.floor(v);
const noise = (i, s = 0) => frac(Math.sin(i*127.1 + s*311.7)*43758.5453);

// ---------------------------------------------------------------- the pink tower
// a bubblegum copy of the tower picture (redrawn only when the tower changes): roof and all, keeping
// its light and shade, with wet drips under every ledge. The windows keep their own light.
let pink = null, pinkOf = null;
export function pinkTower(canvas, T){
  if (pinkOf === canvas) return pink;
  const cv = document.createElement('canvas'); cv.width = canvas.width; cv.height = canvas.height;
  const x = cv.getContext('2d'), fill = (op, col) => { x.globalCompositeOperation = op; x.fillStyle = col; x.fillRect(0, 0, cv.width, cv.height); };
  x.drawImage(canvas, 0, 0); fill('color', '#ff86c4'); fill('soft-light', '#ffb4da'); fill('screen', '#4a1430');
  x.globalCompositeOperation = 'destination-in'; x.drawImage(canvas, 0, 0); x.globalCompositeOperation = 'source-over';
  T.floors.forEach((f, i) => {
    for (const w of f.windows){ const a = w.x - (w.w >> 1), b = w.y - (w.h >> 1); x.drawImage(canvas, a, b, w.w, w.h, a, b, w.w, w.h); }
    for (let k = f.x0 + 1; k < f.x1 - 1; k += 3 + Math.floor(noise(k, i)*4)){ const h = 2 + Math.floor(noise(k, i + 9)*7);
      x.fillStyle = '#ffc2e2'; x.fillRect(k, f.y0, 2, h); x.fillStyle = '#ff5cae'; x.fillRect(k + 1, f.y0 + 1, 1, h); x.fillRect(k, f.y0 + h, 2, 1); }
  });
  pink = cv; pinkOf = canvas;
  return pink;
}

// ---------------------------------------------------------------- shared bits
// things falling past the tower: n of them, each {x, y, k}, looping from above the roof to the ground
function falling(n, t, g, speed, drift, fn){
  const top = g.tip.y - 46, h = g.ground - top, half = 66;
  for (let k = 0; k < n; k++){
    const p = frac(t*speed*(.75 + noise(k, 1)*.5) + noise(k, 2)), x = g.cx + (noise(k, 3)*2 - 1)*half + Math.sin(t*1.3 + k*1.9)*drift;
    fn(Math.round(x), Math.round(top + p*h), k, p);
  }
}
// the roof's slope at a height: the x of its left and right edges k pixels up from its foot (hodge.js: 40 high, 6 wider than the floor)
const roofEdge = (f, k) => { const u = k/40, cx = (f.x0 + f.x1)/2, half = ((f.x1 - f.x0)/2 + 6)*(1 - u), bend = 6*u*u; return [Math.round(cx - half + bend), Math.round(cx + half + bend)]; };
const SPARKS = ['gold', 'pink', 'blue'];
// the glitter's twinkles this moment: [{x, y, name, a}]
function twinkles(g, t){
  const out = [], top = g.tip.y - 8, h = g.ground - top, w = 48;
  for (let k = 0; k < 54; k++){
    const life = t*.55 + noise(k, 5), n = Math.floor(life), p = life - n, a = Math.sin(p*Math.PI); if (a < .25) continue;
    const r = [2, 4, 4, 6][k % 4], q = noise(k*13 + n, 7), u = noise(k*7 + n, 8);
    out.push({x:Math.round(g.cx + (q*2 - 1)*w), y:Math.round(top + u*h), name:`pr_spark_${a < .6 ? 2 : r}_${SPARKS[k % 3]}`, a});
  }
  return out;
}
const ghostAt = (g, t) => { const f = g.floors[Math.min(1, g.floors.length - 1)], half = (f.x1 - f.x0)/2 + 14;
  return {x:Math.round(g.cx + Math.sin(t*.35)*half), y:Math.round(f.y1 - 2 + Math.sin(t*1.3)*3), right:Math.cos(t*.35) > 0}; };

// ---------------------------------------------------------------- behind the wizard
// g: {floors (hodge.js floor boxes moved to the screen, bottom up), cx, ground, tip, look, roof (false while a floor is going up)}
export function drawPranks(L, arts, t, g){
  const {floors, tip, ground} = g; if (!floors.length) return;
  const topF = floors[floors.length - 1];
  if (arts.has('snow')) snowCaps(L, g);
  if (arts.has('confetti')) floors.forEach((f, i) => { for (let k = 0; k < 11; k++){ const x = f.x0 - 2 + Math.floor(noise(k, i)*(f.x1 - f.x0 + 4)); L.rect(x, f.y0 - 3 - (k % 2), 2, 2, CONFETTI[(k + i) % CONFETTI.length]); } });
  if (arts.has('chickens')) floors.forEach((f, i) => { for (const side of i ? [-1, 1] : [1]){
    const x = side < 0 ? f.x0 - 9 : f.x1 + 8; L.rect(Math.min(x, side < 0 ? f.x0 : f.x1), f.y0 + 1, 10, 1, INK); L.spr(`pr_chicken_${1 + Math.round(Math.sin(t*2.2 + i*1.7 + side))}`, x, f.y0 + 1, {flip:side < 0}); } });
  if (arts.has('notes')) floors.forEach((f, i) => { for (let k = 0; k < 3; k++){
    const p = frac(t*.28 + k/3 + i*.21), side = (i + k) % 2 ? 1 : -1, x = (side < 0 ? f.x0 - 7 : f.x1 + 7) + side*Math.sin(p*7 + i)*5;
    L.spr(`pr_note_${(i + k) % 2}_${['gold', 'pink', 'cyan', 'lime'][(i*2 + k) % 4]}`, x, f.y1 - 2 - p*34, {alpha:Math.min(1, (1 - p)*3, p*8)}); } });
  if (arts.has('bubbles')){
    const f = topF, e = roofEdge(f, 16)[0], x = g.roof ? e + 6 : f.x0 + 8, y = g.roof ? f.y0 - 10 : f.y0; L.spr('pr_chimney', x, y);
    for (let k = 0; k < 22; k++){ const p = frac(t*.13*(.8 + noise(k, 1)*.5) + k/22), r = [2, 4, 6, 9, 4, 2][k % 6]; if (p > .96) continue;
      L.spr(`pr_soap_${p < .12 ? 2 : r}`, x + Math.sin(t*.9 + k*2.3)*(3 + p*16) - p*p*34 + (noise(k, 4) - .5)*44*p, y - 30 - p*88, {alpha:Math.min(1, (1 - p)*4)}); }
  }
  if (arts.has('cushion')){
    const beat = (t*.32) % 1, f = beat > .72 ? 1 : 0; L.spr(`pr_cushion_${f}`, tip.x + 4, tip.y + 9);
    if (f) for (let k = 0; k < 2; k++){ const p = (beat - .72)/.28; L.spr(`pr_puff_${p > .5 ? 1 : 0}`, tip.x + 46 + p*22 + k*8, tip.y - 6 - p*9*k + k*6, {alpha:1 - p*.8}); }
  }
  if (arts.has('duck')) L.spr('pr_duck', tip.x - 1, tip.y + 13 + Math.round(Math.sin(t*2)*1.2));
  if (arts.has('hat')) L.spr('pr_hat', tip.x + 1, tip.y + 28);
  if (arts.has('crows')) crows(L, t, g);
  if (arts.has('ghost')){ const q = ghostAt(g, t); L.spr(`pr_ghost_${Math.floor(t*2) % 2}`, q.x, q.y, {alpha:.94, flip:!q.right}); if ((t*.2) % 1 < .55) L.spr('pr_say_sorry', q.x + 30, q.y - 40); }
  if (arts.has('cloud')){
    const x = Math.round(tip.x - 4 + Math.sin(t*.4)*5), y = Math.round(tip.y - 9 + Math.cos(t*.7)*1.5);
    for (let k = 0; k < 64; k++){ const p = frac(t*1.1 + k*.56984), rx = x - 26 + Math.floor(frac(k*.75488)*58), ry = y + p*(ground - y); L.rect(rx - p*5, ry, k % 4 ? 1 : 2, 6, k % 3 ? '#9cd2ff' : '#e4f6ff'); if (p > .95) L.rect(rx - 7, ground, 4, 1, '#e4f6ff'); }
    L.spr(`pr_cloud_${(t % 5) > 4.6 ? 1 : 0}`, x, y);
  }
  if (arts.has('glitter')) for (const s of twinkles(g, t)) L.spr(s.name, s.x, s.y, {alpha:Math.min(1, s.a*1.6)});
}
const CONFETTI = ['#ff4a5e', '#ffd23c', '#3ad0ff', '#5ae07a', '#ff7ae0', '#ffffff'];

// a season's snow: a thin line on each ledge and a dusting on the roof (Private Snowfall lies deeper, with icicles)
// g.snow: how much of it has come, or is left to melt, 0 to 1
export function snowLies(L, g){
  const {floors, snow = 1} = g; if (!floors.length) return; const topF = floors[floors.length - 1], W = '#f6fbff', S = '#c4d8f0';
  floors.forEach((f, i) => { const next = floors[i + 1]; for (let x = f.x0 - 2; x < f.x1 + 2; x++){ if (noise(x >> 2, i + 11) > snow || (next && x > next.x0 - 1 && x < next.x1) || (!next && g.roof)) continue; const h = 1 + Math.round(noise(x >> 1, i)); L.rect(x, f.y0 - 1 - h, 1, h, W); } });
  if (g.roof) for (let k = 0; k <= 40; k++){
    const [a, b] = roofEdge(topF, k), y = topF.y0 - 2 - k;
    if (k > 40 - 7*snow){ L.rect(a, y, b - a + 1, 1, W); continue; }
    if (k < 40*(1 - snow)) continue;      // it melts from the eaves up
    const w = 3 + Math.round(noise(k >> 1, 4)*5); L.rect(a, y, w, 1, W); L.rect(a + w, y, 1, 1, S);
    if (k % 5 === 0) for (let x = a + w; x < b; x++) if (noise(x, k) < .34) L.rect(x, y, 1, 1, W);
  }
}

// snow lying on every ledge and thick on the roof, with icicles
function snowCaps(L, g){
  const {floors} = g, topF = floors[floors.length - 1], W = '#f6fbff', S = '#b4d0ee';
  floors.forEach((f, i) => { const next = floors[i + 1], a = f.x0 - 2, b = f.x1 + 2;
    for (let x = a; x < b; x++){
      if ((next && x > next.x0 - 1 && x < next.x1) || (!next && g.roof)) continue;      // only where the ledge sticks out
      const h = 2 + Math.round(noise(x >> 1, i)*1.4); L.rect(x, f.y0 - 2 - h, 1, h, W); L.rect(x, f.y0 - 2, 1, 1, S); }
    for (let x = f.x0; x < f.x1; x += 5 + Math.floor(noise(x, 6)*5)){ const h = 2 + Math.floor(noise(x, i + 3)*5); L.rect(x, f.y0 + 1, 2, h, '#dff0ff'); L.rect(x, f.y0 + 1 + h, 1, 2, '#ffffff'); }
  });
  if (g.roof) for (let k = 0; k <= 40; k++){
    const [a, b] = roofEdge(topF, k), y = topF.y0 - 2 - k, full = k > 22;
    if (full) L.rect(a, y, b - a + 1, 1, W);
    else { const w = 5 + Math.round(noise(k >> 1, 4)*5); L.rect(a - 1, y, w, 1, W); L.rect(a + w - 1, y, 1, 1, S); L.rect(b - 3, y, 5, 1, k % 5 ? '#dce9f8' : S); }
  }
  // the ragged bottom of the roof's snow cap
  if (g.roof){ const [a, b] = roofEdge(topF, 23); for (let x = a; x <= b; x++){ const h = Math.round(2 + 3*Math.sin(x*.7) + noise(x >> 1, 2)*4); if (h > 0){ L.rect(x, topF.y0 - 24, 1, h, W); L.rect(x, topF.y0 - 24 + h, 1, 1, S); } } }
}

// the portrait from the Hall, hung outside where everyone can see it: the wizard's own face, and a moustache
let sitter = null, sitterKey = '';
function portrait(L, t, g){
  const key = wizardLayers(g.look).join();
  if (key !== sitterKey || !sitter){
    const cv = document.createElement('canvas'); cv.width = 26; cv.height = 26; const x = cv.getContext('2d');
    x.fillStyle = '#5a3a6a'; x.fillRect(0, 0, 26, 26); x.fillStyle = '#7a5088'; x.fillRect(3, 0, 20, 26); x.fillStyle = '#94669c'; x.fillRect(7, 2, 12, 24);
    for (const n of wizardLayers(g.look)){ if (n.startsWith('wiz_staff')) continue; const s = sprite(n); if (s) x.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, 14 - s.ax, 47 - s.ay, s.w, s.h); }
    sitter = cv; sitterKey = key;
  }
  const f = g.floors[Math.min(1, g.floors.length - 1)], x = Math.round((f.x0 + f.x1)/2), y = g.floors.length > 1 ? f.y1 + 2 : f.y1 - 14;
  L.rect(x, y - 42, 1, 6, INK);
  L.x.drawImage(sitter, x - 13, y - 31); L.spr('pr_frame', x, y);
  L.spr('pr_moustache', x, y - 5 - (Math.sin(t*2) > .92 ? 1 : 0));   // it twitches
}

// five gossiping crows: three along the eaves, two on ledges lower down, taking turns to tell
function crows(L, t, g){
  const {floors} = g, topF = floors[floors.length - 1], low = floors[Math.max(0, floors.length - 2)];
  const [a, b] = g.roof ? roofEdge(topF, 0) : [topF.x0, topF.x1], mid = roofEdge(topF, 27);
  const spots = [[a - 3, topF.y0, false], [b + 3, topF.y0, true], g.roof ? [mid[0] - 1, topF.y0 - 25, false] : [topF.x0 + 14, topF.y0, false], [low.x0 - 9, low.y0 + 1, false], [low.x1 + 9, low.y0 + 1, true]];
  const turn = Math.floor(t/1.6), who = [0, 1, 2, 4, 3, 1, 0, 4][turn % 8];
  spots.forEach(([x, y, left], k) => {
    if (k > 2) L.rect(k === 3 ? x - 7 : low.x1, y, 17, 2, INK);     // a perch
    const telling = k === who && (t*4 % 2) < 1.2, hop = k === who ? Math.max(0, Math.round(Math.sin(t*8)*1.4)) : 0;
    L.spr(`pr_crow_${telling ? 1 : 0}`, x, y - hop, {flip:left});
  });
  const [x, y, left] = spots[who]; L.spr(turn % 2 ? 'pr_say_no' : 'pr_say_psst', x + (left ? -4 : 14), y - 24);
}

// ---------------------------------------------------------------- in front of the wizard
export function drawPranksFront(L, arts, t, g){
  const {floors, ground} = g; if (!floors.length) return;
  const base = floors[0], half = (base.x1 - base.x0)/2;
  // these cover windows, so they go over the figures passing behind the glass
  if (arts.has('googly')) floors.forEach((f, i) => f.windows.forEach((w, j) => { if (w.small) return;
    const roll = s => Math.floor(((t*.5 + i*.37 + j*.61 + s*.13) % 1)*3) === 0 ? Math.floor(t*7 + s*3 + i) % 8 : [0, 1, 4, 5, 2][(i + j + Math.floor(t*.5 + i*.37 + j*.61)) % 5];
    for (const s of [0, 1]) L.spr(`pr_googly_${roll(s)}`, w.x - 6 + s*12, w.y - 1 + (s && (i + j) % 2 ? 1 : 0)); }));
  if (arts.has('moustache')) portrait(L, t, g);
  if (arts.has('pink')) L.spr('pr_bucket', base.x1 + 12, ground + 4);
  if (arts.has('snow')){
    for (let x = Math.round(g.cx - 96); x < g.cx + 96; x++){ const h = 1 + Math.round(noise(x >> 2, 3)*2); if (Math.abs(x - g.cx) < 95 - h*6) L.rect(x, ground + 2 - h, 1, h, '#f2f8ff'); }
    L.spr('pr_snow_wizard', base.x1 + 26, ground + 5);
    falling(110, t, g, .09, 5, (x, y, k) => { const r = [1, 2, 1, 3, 2][k % 5]; if (r === 3){ L.rect(x - 1, y, 3, 1, '#ffffff'); L.rect(x, y - 1, 1, 3, '#ffffff'); } else L.rect(x, y, r, r, k % 4 ? '#ffffff' : '#d4e6fa'); });
  }
  if (arts.has('confetti')){
    falling(100, t, g, .13, 9, (x, y, k) => { const flat = Math.floor(t*5 + k) % 3, col = CONFETTI[k % CONFETTI.length]; if (k % 9 === 0){ for (let j = 0; j < 7; j++) L.rect(x + Math.round(Math.sin(j*1.1 + t*4 + k)*1.6), y + j, 2, 1, col); } else L.rect(x, y, flat ? 2 : 3, flat === 1 ? 3 : flat ? 2 : 1, col); });
    for (let k = 0; k < 60; k++) L.rect(g.cx + (noise(k, 11)*2 - 1)*78, ground + noise(k, 12)*9, 2, 1 + (k % 2), CONFETTI[k % CONFETTI.length]);
  }
  if (arts.has('frogs')){
    const cols = ['lime', 'gold', 'teal', 'lime', 'gold'];
    for (let k = 0; k < 5; k++){ const beat = t*2.4 + k*.5, sing = beat % 2 < 1.1 ? 1 : 0, hop = k === Math.floor(t*.7) % 5 ? Math.max(0, Math.round(Math.sin(t*4.4)*5)) : 0, x = g.cx - half - 14 + k*(half*2 + 28)/4;
      L.spr(`pr_frog_${cols[k]}_${sing}`, x, ground + 10 + (k % 2)*3 - hop); if (k % 2 === 0){ const p = frac(t*.5 + k*.23); L.spr(`pr_note_${k ? 1 : 0}_${['gold', 'cyan', 'pink'][k/2]}`, x + 8 + Math.sin(p*6)*3, ground - 8 - p*22, {alpha:Math.min(1, (1 - p)*3)}); } }
  }
}

// after the time of day has tinted everything: what still shines in the dark. k: how dark it is, 0-1
export function drawPrankLights(L, arts, t, g, k){
  if (!g.floors.length || k <= .02) return;
  if (arts.has('glitter')) for (const s of twinkles(g, t)) L.spr(s.name, s.x, s.y, {alpha:s.a*k});
  if (arts.has('ghost')){ const q = ghostAt(g, t); L.spr(`pr_ghost_${Math.floor(t*2) % 2}`, q.x, q.y, {alpha:.4*k, flip:!q.right}); }
}
