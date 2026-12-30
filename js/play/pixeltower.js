// The whole tower in pixel art (?art=pixel): a sky that follows the game clock (js/daylight.js), the hodge-podge tower from js/hodge.js,
// figures jostling behind lit windows, the wizard at the door, minions hauling stone up the
// scaffold, and any band in sight gathering at the foot. Taps and scrolling work as before.
import { VW } from '../art.js';
import { drawTower as hodgeTower, WARM, Pix, q, hsramp } from '../hodge.js';
import { drawMinion, drawFoe, drawGoose } from '../figures.js';
import { drawPower, powerOf } from '../power.js';
import { KINDS, cam, inset, view, mill, stepMill, setHits } from '../towerart.js';
import { frame, sky as daylight, festivalNow } from './state.js';
import { Layer, tint, sprite, sheet } from '../pixel.js';
import { step, rgb as css } from '../daylight.js';
import { SEASONS, between, patchwork, drift } from '../seasons.js';

// ---------------------------------------------------------------- zoom
// Pinch, ctrl+scroll or the +/- buttons bring the whole tower up to MAX_ZOOM times closer, so
// the decorations read. tz.x/tz.y: where the zoomed picture's top left sits, in CSS px from the
// frame's top left (0 or less). The picture is drawn at whole canvas pixels per art pixel, so the
// art stays crisp; taps and the floor labels follow the zoom.
export const MAX_ZOOM = 3;
export const tz = {z:1, x:0, y:0};
let lastScale = 1;
// the zoom the picture is actually drawn at: a whole number of canvas pixels per art pixel
const shown = z => Math.max(1, Math.round(lastScale*Math.min(MAX_ZOOM, Math.max(1, z)))/lastScale);
export const zoomShown = () => shown(tz.z);
export function resetZoom(){ tz.z = 1; tz.x = 0; tz.y = 0; }
// zoom by a factor, keeping the point (fx, fy) (CSS px in the frame) still
export function zoomAt(f, fx, fy){
  const a = shown(tz.z); tz.z = Math.min(MAX_ZOOM, Math.max(1, tz.z*f)); const b = shown(tz.z);
  tz.x = fx - (fx - tz.x)*b/a; tz.y = fy - (fy - tz.y)*b/a;
  clampZoom();
}
// the part of the frame the tower is laid out in (what the control panel leaves clear)
function free(){ const r = frame.getBoundingClientRect(); return {w:Math.max(1, (r.width || 1) - inset.r), h:Math.max(1, (r.height || 1) - inset.b), cssW:r.width || 1}; }
function clampZoom(){
  const Z = shown(tz.z), {w, h} = free();
  if (Z <= 1){ tz.x = 0; tz.y = 0; return; }
  tz.x = Math.min(0, Math.max(w*(1 - Z), tz.x)); tz.y = Math.min(0, Math.max(h*(1 - Z), tz.y));
}
// drag the picture by (dx, dy) CSS px: zoomed in, it pans; what's left of an up or down drag
// (or all of it, not zoomed) climbs the tower the way scrolling always has
export function panTower(dx, dy){
  const Z = shown(tz.z), y0 = tz.y;
  tz.x += dx; tz.y += dy; clampZoom();
  const rest = dy - (tz.y - y0);
  if (rest) cam.y = Math.max(0, cam.y + rest/Z*VW/free().cssW/view().z);
}
import { drawGarlands, drawDance, festivalLights } from '../festival.js';
import { drawCapers, paint } from '../capers.js';
import { begin, drawAntics, drawSays, spots, under } from '../antics.js';
import { drawDecor, drawDecorLights, decorHeadroom, crowdsLabel, labelNudge } from '../decor.js';
import { snowLies, drawPranks, drawPranksFront, drawPrankLights, pinkTower, prankHeadroom } from '../pranks.js';

// a visiting goose waddles to and fro along the ground in front of the tower. It walks a step in
// front of the wizard (its feet sit lower on the screen), so it passes over the wizard's robe and
// the door instead of slipping behind them; it is drawn after the wizard for the same reason.
// (drawGoose's flip:true leaves the sprite as drawn, which faces left, so a goose heading right
// walks with flip:false; tests check the head leads)
export function goosePath(T, ox, ground, t){
  const half = (T.floors[0] ? T.floors[0].x1 - T.floors[0].x0 : 50)/2;
  return {x:T.cx + ox + Math.sin(t*.35)*(half + 22), y:ground + 3, dir:Math.cos(t*.35) > 0 ? 1 : -1, flip:Math.cos(t*.35) <= 0, frame:Math.floor(t*2) % 2};
}

// tap the goose and it dances to a funky beat for a few seconds (tower.js plays the music). It
// keeps its own walking clock, which stops while it dances, so it walks on from the same spot.
export const DANCE_SECONDS = 5, DANCE_BEAT = 60/122;   // goose_dance is 122 BPM
export const gooseState = {clock:0, until:0, box:null};
export function danceGoose(now = performance.now()){ gooseState.until = now + DANCE_SECONDS*1000; }
export const gooseDancing = (now = performance.now()) => now < gooseState.until;
function gooseMoves(g, now){
  const b = (DANCE_SECONDS*1000 - (gooseState.until - now))/1000/DANCE_BEAT;   // beats since it began
  g.y -= Math.round(Math.abs(Math.sin(b*Math.PI))*4);   // a hop on every beat
  g.flip = Math.floor(b/2) % 2 === 0; g.dir = g.flip ? -1 : 1;   // turns about every two beats
  g.frame = Math.floor(b) % 2; g.dancing = true;
  return b;
}

// What a tap on the whole tower lands on, (x, y) in CSS px from the frame's top left: a decoration ({decor}), or a
// room by its wall or by its name beside the tower ({room}). In a crowded spot what is drawn on top wins: the duck, then the
// names, then a decoration hit exactly, then the walls. Off the walls a near miss still finds a decoration.
const signs = [];
let art = {per:1, x:0, y:0};
export const NEAR = 14;      // how near a miss may be, in CSS px
export function tapOn(x, y, walls){
  const X = (x - art.x)/art.per, Y = (y - art.y)/art.per, on = b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h, at = s => ({decor:s, x:X, y:Y});
  const hit = under(X, Y), sign = signs.find(on), wall = walls.find(on);
  if (hit && hit.dive) return at(hit);
  if (sign) return {room:sign.idx};
  if (hit) return at(hit);
  if (wall) return {room:wall.idx};
  const near = under(X, Y, NEAR/art.per);
  if (near) return at(near);
  const air = spots.find(s => s.low && X >= s.x && X <= s.x + s.w && Y >= s.y && Y <= s.y + s.h);   // what fills the air counts last of all
  return air ? at(air) : null;
}

const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
let built = null, builtKey = '', towerCanvas = null;

// the tower is redrawn only when its floors, school or building progress (in 5% steps) change
export function towerKey(tw){
  const b = tw.building ? `${tw.building.kind}:${Math.floor(20*Math.min(1, tw.building.done/Math.max(1, tw.building.need)))}` : '-';
  return `${tw.id}|${tw.look.school}|${(tw.floors || []).map(f => `${f.idx}${f.kind}`).join(',')}|${b}`;
}
export function towerPicture(tw){
  const key = towerKey(tw);
  if (key !== builtKey){
    built = hodgeTower(tw.id, tw.floors || [], tw.look.school, tw.building || null);
    if (towerCanvas) towerCanvas.width = 0;   // hand the old picture's memory back now, not when the browser gets round to it
    towerCanvas = document.createElement('canvas'); towerCanvas.width = built.w; towerCanvas.height = built.h;
    towerCanvas.getContext('2d').putImageData(new ImageData(built.pix.d, built.w, built.h), 0, 0);
    builtKey = key;
  }
  return {built, canvas:towerCanvas};
}

// the sky at this time of day: its colour bands, stars fading out at dawn, the sun or the moon on
// its arc across the part of the screen the tower stands in
export function sky(L, W, H, ground, D, freeW = W){
  // one long fade from the top to the horizon: 40 close shades, each pair mixed in a fine checker so
  // no edge shows, then clouds lit by the sun or moon
  const p = new Pix(W, H), S = D.sky, N = 40, B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v)*k);
  const shade = Array.from({length:N + 1}, (_, i) => { const u = Math.pow(i/N, 1.15)*(S.length - 1), j = Math.min(S.length - 2, Math.floor(u)); return mix(S[j], S[j + 1], u - j).map(Math.round); });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, shade[Math.min(N, Math.floor(Math.min(1, y/ground)*N + B[y & 3][x & 3]/16))]);
  let s = 7; const R = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  // stars: mostly faint dust, a few bright ones with four points; they thin out toward the horizon
  if (D.stars > .02) for (let i = 0; i < W*ground/330; i++){
    const x = R()*W | 0, y = R()*R()*ground | 0, k = R(), a = D.stars*(1 - y/ground*.7)*(k > .97 ? 1 : k > .7 ? .75 : .4), c = k > .85 ? [255, 244, 206] : [176, 176, 236];
    const dot = (x, y, a) => { if (x >= 0 && y >= 0 && x < W && y < H) p.set(x, y, mix(p.get(x, y).slice(0, 3), c, Math.min(1, a))); };
    dot(x, y, a); if (k > .97) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + i, y + j, a*.55);
  }
  const orb = sunMoon(D, freeW, ground);
  if (orb){
    const r = orb.sun ? 11 : 10, halo = orb.sun ? [255, 240, 190] : [150, 160, 235];
    for (let y = -34; y <= 34; y++) for (let x = -34; x <= 34; x++){
      const d = Math.hypot(x, y), X = orb.x + x, Y = orb.y + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      if (d > r + .4){ const ring = [[17, .26], [24, .14], [32, .07]].find(q => d + B[Y & 3][X & 3]/16*2 < q[0]); if (ring) p.set(X, Y, mix(p.get(X, Y).slice(0, 3), halo, ring[1])); continue; }
      if (orb.sun) p.set(X, Y, d < r - 4 ? [255, 255, 244] : d < r - 1.4 ? [255, 248, 206] : [255, 228, 140]);
      else { const dark = Math.hypot(x - 6, y + 3) < 9.4, crater = Math.hypot(x + 6, y - 2) < 1.7 || Math.hypot(x + 2, y - 7) < 1.4 || Math.hypot(x + 7, y + 3) < 1;
        p.set(X, Y, dark ? mix(p.get(X, Y).slice(0, 3), [110, 110, 170], .22) : crater ? [206, 198, 190] : d > r - 1.2 ? [226, 216, 200] : [250, 244, 220]); }
    }
  }
  // clouds: heaps of round puffs on a flat foot, lit on top, taking the horizon's colour underneath
  const day = 1 - D.stars, top = mix(S[4], [255, 255, 255], .25 + .6*day), low = mix(S[2], S[4], .55), tones = [low, mix(low, top, .35), mix(low, top, .7), top];
  const cloud = (cx, cy, w, sd, a) => {
    const puffs = []; let q = sd; const Q = () => (q = (q*1664525 + 1013904223) >>> 0)/4294967296;
    const n = 4 + Math.round(w/9); for (let i = 0; i < n; i++){ const u = i/(n - 1)*2 - 1, r = (1 - u*u*.8)*w*.17 + 2 + Q()*w*.05; puffs.push([cx + u*w*.45, cy - r*.45 - Q()*w*.05*(1 - u*u), r]); }
    for (let y = Math.floor(cy - w*.4); y <= cy; y++) for (let x = Math.floor(cx - w*.7); x <= cx + w*.7; x++){
      if (x < 0 || y < 0 || x >= W || y >= H) continue; let lit = -9;
      for (const [px, py, r] of puffs){ const dx = (x - px)/r, dy = (y - py)/r, d = dx*dx + dy*dy; if (d <= 1) lit = Math.max(lit, .62 - dy*.62 - dx*.18 - (d > .8 ? .05 : 0)); }
      if (lit < -5) continue;
      if (y > cy - 1.5 - 1.5*Math.sin(x*.31 + sd) - (Math.abs(x - cx)/w)*4) continue;   // a soft, uneven foot
      lit -= Math.max(0, 1 - (cy - y)/(w*.1))*.45;
      const c = tones[Math.max(0, Math.min(3, Math.floor(lit*3.4 + (B[y & 3][x & 3]/16 - .5)*.5)))];
      p.set(x, y, mix(p.get(x, y).slice(0, 3), c, a));
    }
  };
  const m = Math.max(1, Math.round(W/270)), strength = .3 + .62*day;
  for (let i = 0; i < m; i++) for (const [u, v, w] of [[.1, .2, 62], [.93, .31, 50], [.2, .47, 38], [.84, .56, 66], [.08, .7, 54], [.98, .76, 40]]) { const k = hv(i*131 + 7, w*17, 5); if (m > 1 && k < .42) continue; const big = m > 1 ? .55 + hv(i*57, w*29, 8)*1.5 : 1; cloud(Math.round((i + u + (i ? hv(i*31, w*13, 1)*.4 : 0))*W/m), Math.round(ground*(v + (i ? (hv(i*41, w*7, 2) - .5)*.2 : 0))), Math.round(w*big), w*31 + i*77, strength*(1 - .25*v)); }
  // thin streaks low over the hills
  for (let i = 0; i < W/22; i++){ const x0 = hv(i, 1, 41)*W, y = Math.round(ground*(.6 + hv(i, 2, 41)*.2)), l = 14 + hv(i, 3, 41)*34; for (let x = 0; x < l; x++){ const X = Math.round(x0 + x); if (X < W && (x > 3 && x < l - 4 || (X & 1))) p.set(X, y, mix(p.get(X, y).slice(0, 3), top, .3*strength + .08)); } }
  L.x.putImageData(new ImageData(p.d, W, H), 0, 0);
}
// where the sun (by day) or the moon (by night) is, in art pixels: low at the edges, high at noon or midnight
export function sunMoon(D, freeW, ground){
  const k = D.sun ?? D.moon; if (k == null) return null;
  return {sun:D.sun != null, x:Math.round(8 + k*(freeW - 16)), y:Math.round(ground*(.7 - .42*Math.sin(k*Math.PI)))};
}
// the hills, the grass and the trees, on their own layer: LAND_TOP art pixels of hill above the
// ground line, then the ground down to the bottom of the screen. It slides down as you climb the tower.
const LAND_TOP = 96;
const ROCK = hsramp('#8a86a0', 5);
// the season the land is dressed for (js/seasons.js)
let SK = '', SE, DIRT, HAZE, GRASS;
function wear(key){
  if (key === SK) return;
  SK = key; SE = SEASONS[key]; DIRT = hsramp(SE.dirt, 5); HAZE = [hsramp('#6a78b4', 6), hsramp(SE.mid, 6), hsramp(SE.near, 6)];
  GRASS = SE.snow ? ['#8494bc', '#9cacd0', '#b4c4e2', '#cad8f0', '#dce8f8', '#ecf4fe', '#ffffff'].map(rgb) : hsramp(SE.grass, 7);
}
const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
const pickTone = (r, v, x, y) => q(r, v, x, y, .35);
function land(L, W, freeW, D){
  const g = LAND_TOP, H = L.h, T = D.turn;
  let d = ground(W, H, freeW, D, T.key).d;
  if (T.k < 1) d = patchwork(ground(W, H, freeW, D, T.from).d, d, W, H, T.k, 7, 5);
  L.x.putImageData(new ImageData(d, W, H), 0, 0);   // straight onto the layer: this runs every ten game minutes
  // the trees turn one at a time
  let i = 0; const put = (n, x, y) => { wear(hv(++i, 9, 99) <= T.k ? T.key : T.from); tree(L, n, x, y); };
  for (const [x, n] of [[.08, 1], [.2, 3], [.86, 2], [.95, 1]]) put(n, x*freeW, g + 2);
  // wide screens get more trees, in twos and threes, so the meadow is not empty
  for (let i = 0, x = freeW + 20; x < W; i++, x += 26 + hv(i, 1, 95)*70) put(1 + i % 3, x, g + 2 + (i % 2)*3);
}
// everything but the trees, as one season has it
function ground(W, H, freeW, D, season){
  wear(season);
  const g = LAND_TOP, p = new Pix(W, H), door = Math.floor(freeW/2) - 6;
  // distance: each range takes on some of the horizon's colour, the farthest the most (undoing the tint the layer gets later)
  const air = D.sky[3].map((v, i) => Math.min(255, v*255/D.tint[i])), mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v)*k)), haze = (r, k) => r.map(c => mix(c, air, k));
  const FAR = haze(HAZE[0], .5), SNOW = haze([[176, 186, 226], [214, 222, 246], [250, 252, 255]], .22), MID = haze(HAZE[1], .3), NEAR = haze(HAZE[2], .1);
  // 1. snowy peaks: each has a lit left face, a shaded right face and a ragged snowline
  const peaks = []; for (let x = -20, i = 0; x < W + 50; x += 26 + hv(i, 1, 21)*30, i++) peaks.push([Math.round(x), 38 + Math.round(hv(i, 2, 21)*46), .75 + hv(i, 3, 21)*.35]);
  peaks.sort((a, b) => b[1] - a[1]);
  for (const [px, ph, sl] of peaks) for (let k = 0; k <= ph; k++){
    const half = Math.round((ph - k)*sl), y = g - 8 - k, ridge = px + Math.round(Math.sin(k*.55 + px)*1.6 + (ph - k)*.12), snow = k > ph*((SE.snow ? .2 : .64) + .1*Math.sin((px + k)*.9));
    for (let x = px - half; x <= px + half; x++){ const jag = hv(x >> 1, k >> 1, 31), lit = x < ridge, sn = snow && k > ph*(SE.snow ? .15 : .6) + jag*7 - (lit ? 3 : 0);
      const gully = Math.abs((x - ridge)/(half + 1) - (lit ? -.5 : .45)) < .09 && k < ph*.7;
      p.set(x, y, sn ? SNOW[lit ? 2 : jag > .7 ? 1 : 0] : FAR[lit ? (gully ? 2 : jag > .75 ? 4 : 3) : (gully ? 2 : 1)]); }
  }
  // 2. wooded hills, with the tops of the trees along the skyline
  const h2 = x => g - 20 - 9*Math.sin(x/41 + 2) - 5*Math.sin(x/17), h3 = x => g - 6 - 7*Math.sin(x/33 + 4.4) - 3*Math.sin(x/12 + 1);
  for (let x = 0; x < W; x++){ const c = x % 5, bump = [0, 2, 3, 2, 0][c] + Math.round(hv(x/5 | 0, 1, 51)*3), y0 = Math.round(h2(x) - bump);
    for (let y = y0; y < g; y++){ const l = (y - y0) % 6, row = (y - y0)/6 | 0, cc = (x + row*3) % 5; p.set(x, y, pickTone(MID, .62 - (y - y0)/60 + (l < 2 && cc > 0 && cc < 3 ? .22 : l > 4 || cc === 4 ? -.16 : 0), x, y)); } }
  // 3. the near hills: open fields in strips, hedges, and a cottage or two
  for (let x = 0; x < W; x++){ const y0 = Math.round(h3(x));
    for (let y = y0; y < g; y++){ const f = Math.floor((x + (y - y0)*1.6)/27), k = hv(f, 1, 61), hedge = ((x + (y - y0)*1.6) % 27) < 2 && y > y0 + 1; p.set(x, y, y === y0 ? NEAR[5] : hedge ? NEAR[1] : pickTone(NEAR, .55 + (k - .5)*.35 - (y - y0)/70 + ((x + y*2) % 6 < 1 && k > .6 ? -.12 : 0), x, y)); } }
  const cot = (x, roof) => { const y = Math.round(h3(x)) + 3, r = haze(hsramp(roof), .12), w = haze(hsramp('#e8d8b4'), .12); p.rect(x - 5, y - 5, x + 5, y, w[3]); p.rect(x + 1, y - 5, x + 5, y, w[2]); for (let k = 0; k < 5; k++) p.line(x - 6 + k, y - 6 - k, x + 6 - k, y - 6 - k, r[k > 2 ? 3 : 2]); p.rect(x + 3, y - 12, x + 4, y - 9, r[1]); p.rect(x - 3, y - 4, x - 2, y - 2, [255, 226, 140]); p.rect(x + 2, y - 3, x + 3, y, r[0]); };
  for (let i = 0, x = Math.round(freeW*.27); x < W; i++, x += 150 + Math.round(hv(i, 5, 71)*90)) if (Math.abs(x - door) > 34) cot(x, ['#c8583c', '#4a78b8', '#c89038'][i % 3]);
  // the meadow: soft swathes of light and dark, a sunlit rim, tufts, flowers in drifts, and the path to the door
  for (let x = 0; x < W; x++) for (let y = g; y < H; y++){
    const d = (y - g)/Math.max(1, H - g), pathW = 6 + (y - g)*.5, off = x - door - (y - g)*.15 - Math.sin(y*.3)*.8;
    if (Math.abs(off) < pathW){ const st = hv(x >> 2, y >> 1, 3); p.set(x, y, pickTone(DIRT, .72 - d*.25 + (Math.abs(off) > pathW - 1.5 ? -.3 : 0) + (st < .18 ? -.16 : st > .85 ? .16 : 0), x, y)); continue; }
    const sw = Math.sin(x*.05 + y*.21) + Math.sin(x*.021 - y*.13); p.set(x, y, pickTone(GRASS, .66 - d*.34 + sw*.07, x, y));
  }
  for (let i = 0; i < W*(H - g)/26; i++){ const x = hv(i, 1, 81)*W | 0, y = g + 2 + (hv(i, 2, 81)*(H - g - 3) | 0); if (Math.abs(x - door - (y - g)*.15) < 8 + (y - g)*.5) continue; p.set(x, y, GRASS[5]); p.set(x, y - 1, GRASS[5]); p.set(x + 1, y, GRASS[2]); if (i % 3 === 0){ p.set(x + 2, y - 1, GRASS[4]); } }
  const FL = SE.flowers.map(rgb);
  for (let i = 0; i < W/7*SE.drifts; i++){ const c = i/4 | 0, x = (hv(c, 3, 91)*W + (hv(i, 4, 91) - .5)*22) | 0, y = g + 3 + (hv(i, 5, 91)*Math.min(26, H - g - 5) | 0); if (Math.abs(x - door) < 14) continue; p.set(x, y, FL[c % FL.length]); p.set(x + 1, y, FL[c % FL.length]); p.set(x, y - 1, FL[c % FL.length]); p.set(x, y + 1, GRASS[1]); }
  for (let x = 0; x < W; x++){ if (Math.abs(x - door) < 7) continue; p.set(x, g, GRASS[6]); p.set(x, g + 1, GRASS[5]); const t = hv(x, 0, 4); if (t < .55) p.set(x, g - 1, GRASS[5]); if (t < .22) p.set(x, g - 2, GRASS[4]); }
  for (let i = 0; i < W/34; i++){
    const x = Math.floor(hv(i*37 + 5, 211, 6)*W), y = g + 6 + Math.floor(hv(i*53 + 3, 307, 6)*Math.min(24, H - g - 9)), r = 1 + Math.floor(hv(i*71, 401, 6)*2.4); if (Math.abs(x - door) < 20) continue;
    p.ellipse(x - r - 2, y - r - 1, x + r + 2, y + 1, GRASS[1]); p.ellipse(x - r - 1, y - r - 1, x + r + 1, y, ROCK[1]); p.ellipse(x - r - 1, y - r - 1, x + r - 1, y - 1, ROCK[2]); p.ellipse(x - r, y - r - 1, x, y - r, ROCK[4]);
  }
  return p;
}
// the tree sprites are drawn in summer green: spring and autumn repaint the leaves by how light each
// pixel is, winter leaves the trunk, bare branches and a line of snow
const dressed = new Map();
function tree(L, n, x, y){
  if (SK === 'summer') return L.spr(`tree${n}`, x, y);
  const key = `${SK}${n}`; let t = dressed.get(key);
  if (!t){
    const s = sprite(`tree${n}`), im = s && sheet(s.s); if (!im) return L.spr(`tree${n}`, x, y);
    const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const cx = c.getContext('2d'); cx.drawImage(im, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
    const d = cx.getImageData(0, 0, s.w, s.h), R = hsramp(SE.leaf[n % 3], 7), green = i => d.data[i + 3] > 0 && d.data[i + 1] > d.data[i] && Math.max(d.data[i + 1], d.data[i + 2]) > d.data[i] + 6;
    if (SE.snow){
      for (let i = 0; i < d.data.length; i += 4) if (green(i)) d.data[i + 3] = 0;
      cx.putImageData(d, 0, 0);
      const base = s.h - 2, put = (X, Y, col) => { cx.fillStyle = col; cx.fillRect(Math.round(X), Math.round(Y), 1, 1); };
      const twig = (X, Y, a, len, w, depth) => { for (let k = 0; k < len; k++){ X += Math.cos(a); Y += Math.sin(a); a += (hv(k, depth*7 + n, 97) - .5)*.22; for (let q = 0; q < w; q++) put(X + q, Y, q ? '#4a3a48' : '#6c5660'); if (Math.abs(Math.cos(a)) > .45 || depth > 2) put(X, Y - 1, '#f6faff'); }
        if (depth < 4) for (const da of [-.62, .5]) twig(X, Y, a + da + (hv(depth, n + Math.round(da*9), 98) - .5)*.4, len*.68, Math.max(1, w - 1), depth + 1); };
      twig(s.ax, base - 1, -Math.PI/2, s.h*.3, 3, 0);
    } else {
      for (let i = 0; i < d.data.length; i += 4) if (green(i)){ const l = (d.data[i]*.3 + d.data[i + 1]*.59 + d.data[i + 2]*.11)/255, c = R[Math.max(0, Math.min(6, Math.round(l*11)))]; [d.data[i], d.data[i + 1], d.data[i + 2]] = c; }
      cx.putImageData(d, 0, 0);
    }
    dressed.set(key, t = {c, ax:s.ax, ay:s.ay});
  }
  L.x.drawImage(t.c, Math.round(x - t.ax), Math.round(y - t.ay));
}
const landLayer = new Layer();

export function drawPixelTower(P, t, dt, tw){
  const W = P.w, H = P.h, ps = P.scale, k = P.k;
  lastScale = ps; clampZoom();
  const Z = shown(tz.z), zx = Math.round(tz.x*k), zy = Math.round(tz.y*k);   // the zoom, and its offset in canvas px
  P.view = {z:Z, ox:zx, oy:zy};
  const box = frame.getBoundingClientRect(), cssW = box.width || 1;
  const toArt = ps/k;                       // CSS px per art pixel
  const freeW = Math.max(40, Math.floor((cssW - inset.r)/toArt)), freeH = Math.max(40, Math.floor(((box.height || 1) - inset.b)/toArt));
  const ground = Math.min(H - 6, freeH - 16);
  // scrolling: the drag code moves cam.y in old scene units; turn that into art pixels here
  const {z} = view(), perArt = toArt*VW/cssW/z;   // scene units per art pixel
  const {built: T, canvas} = towerPicture(tw);
  const decor = tw.decor || [];
  // high enough to see whatever flies from the roof, clear of the date and the threat signs at the top of the screen
  const arts = new Set((tw.pranks || []).map(p => p.art).filter(Boolean)), above = Math.max(decorHeadroom(decor), prankHeadroom(arts));
  const maxUp = Math.max(0, T.h - ground - 10 + (above && above + 72));
  cam.y = Math.min(maxUp*perArt, Math.max(0, cam.y + cam.vy*dt)); cam.vy *= .9;
  const scroll = Math.round(cam.y/perArt);
  // the sky moves only with the clock: cached in the static layer (a step every ten game minutes),
  // which bloom also reads. It goes in behind everything else once the land and tower are tinted.
  const D = daylight(), T0 = D.turn;
  P.static.cached(`${W}x${H}:${ground}:${freeW}:${step(D.m)}`, L => sky(L, W, H, ground, D, freeW));
  P.bloomK = D.bloom; P.vignette = D.vignette;
  // the hills, grass and trees move with the tower when you climb it
  landLayer.size(W, H - ground + LAND_TOP);
  landLayer.cached(`${T0.id}:${W}x${H}:${ground}:${freeW}:${step(D.m)}`, L => land(L, W, freeW, D));
  if (ground + scroll - LAND_TOP < H) P.layer.blit(landLayer, 0, ground + scroll - LAND_TOP);
  const cx = Math.floor(freeW/2), ox = cx - T.cx, oy = ground - T.ground + scroll;
  begin(t, [...decor, ...[...arts].map(a => 'p_' + a)], tw.id);
  if (!arts.has('pink')) P.layer.x.drawImage(canvas, ox, oy);
  else { // a new coat runs down over the pink, and later the pink runs down over it
    const X = P.layer.x, c = paint(), h = canvas.height, coat = (k, a, b) => { if (b > a) X.drawImage(pinkTower(canvas, T, k), 0, a, canvas.width, b - a, ox, oy + a, canvas.width, b - a); };
    if (!c) coat(-1, 0, h); else { const p = Math.round(h*c.k), q = Math.round(h*c.back); coat(-1, 0, q); coat(c.coat, q, p); coat(-1, p, h); }
  }
  // decorations bought in the shop and pranks played by visitors (js/pranks.js)
  const fest = festivalNow();
  const trim = {floors:decor.length || arts.size || fest ? T.floors.map(f => ({...f, x0:f.x0 + ox, x1:f.x1 + ox, y0:f.y0 + oy, y1:f.y1 + oy, windows:f.windows.map(w => ({...w, x:w.x + ox, y:w.y + oy}))})) : [],
    cx, ground:ground + scroll, tip:{x:T.roofTip.x + ox, y:T.roofTip.y + oy}, look:tw.look, id:tw.id, m:D.m, roof:!T.scaffold};
  const snow = between(T0, s => s.snow);
  if (snow > 0) snowLies(P.layer, {snow, ...trim, floors:T.floors.map(f => ({...f, x0:f.x0 + ox, x1:f.x1 + ox, y0:f.y0 + oy, y1:f.y1 + oy}))});
  signs.length = 0; art = {per:ps*Z/k, x:zx/k, y:zy/k};
  if (decor.length) drawDecor(P.layer, decor, t, trim);
  const party = fest && {...trim, aside:!crowdsLabel(decor), folk:(tw.apprentices || []).map(a => a.name), turn:T0, calm:!(tw.attacks || []).some(a => a.targets && a.targets.some(x => x.id === tw.id))}, swags = fest ? drawGarlands(P.layer, fest.key, t, party) : 0;
  if (arts.size) drawPranks(P.layer, arts, t, trim);
  // hit boxes in screen (1600-wide) units, zoom included, so a tap needs no unzooming
  const hits = [], unit = toArt*VW/cssW*Z, hx = zx/k*VW/cssW, hy = zy/k*VW/cssW;
  // at a festival the wizard steps round to the right of the door, to leave the grass on the left for dancing
  const aside = !!fest && !crowdsLabel(decor);
  // floors: hit boxes, lit windows, figures inside, labels
  for (const [i, f] of T.floors.entries()){
    const y0 = f.y0 + oy, y1 = f.y1 + oy;
    hits.push({idx:f.idx, x:hx + (f.x0 + ox)*unit, y:hy + y0*unit, w:(f.x1 - f.x0)*unit, h:(y1 - y0)*unit});
    if (y1 < -20 || y0 > H) continue;
    const data = (tw.floors || []).find(q => q.idx === f.idx) || {}, warm = rgb(WARM[f.kind] || '#ffb060');
    const busy = Math.min(1, (data.staff || 0)/8);
    const big = f.windows.filter(w => !w.small);
    big.forEach((w, j) => {
      P.lights.push({x:w.x + ox, y:w.y + oy, r:12 + 6*busy, col:warm, a:(.18 + .3*busy + .04*Math.sin(t*3 + i + j))*D.glow});
      // figures pass behind the glass, each on its own errand
      const crew = mill(f.idx*4 + j, Math.min(big.length > 1 ? 3 : 4, Math.ceil((data.staff || 0)/3)));
      for (const m of crew){ stepMill(m, dt); const fx = Math.round(w.x + ox - w.w/2 + 1 + m.x*(w.w - 2)), fy = Math.round(w.y + oy + w.h/2 - 1);
        P.layer.rect(fx, fy - 4, 2, 4, '#1a1020'); P.layer.rect(fx, fy - 6, 2, 2, m.app ? '#2a1a26' : '#1a1020'); }
      if (data.mess_level >= 3) P.layer.rect(w.x + ox - w.w/2, w.y + oy - w.h/2, w.w, w.h, 'rgba(20,10,30,.55)');
    });
    const K = KINDS[f.kind] || KINDS.hearth, lx = (Math.max(f.x1, ...f.windows.map(w => w.x + 6)) + ox + 22 + labelNudge(decor, T.floors, i))*toArt, ly = ((y0 + y1)/2 - (i === 1 && (aside || crowdsLabel(decor)) ? 12 : 0))*toArt;
    const label = data.level > 1 ? `Level ${data.level} · ` : '';
    // a big thing standing right of the door takes the ground floor's label's place: that label
    // goes on the grass, on one line, and the next floor's moves up a little to clear its head
    const low = i === 0 && (aside || crowdsLabel(decor)), gy = (ground + scroll + 11)*toArt, gx = Math.min(freeW - 4, f.x1 + ox + 88)*toArt;
    P.post.push((c, ps) => {
      const kk = ps/toArt;   // canvas px per CSS px
      // the labels stay the same size and ride along with the zoom
      c.save(); c.setTransform(kk, 0, 0, kk, zx, zy); c.textAlign = 'left'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,6,24,.8)';
      const sub = `${label}${Math.round(data.staff || 0)} at work${f.kind === tw.affinity ? ' · ✦' : ''}`;
      const NAME = '700 15px Almendra, serif', SUB = '500 12px "Alegreya Sans", sans-serif', say = (s, x, y, font, col) => { c.font = font; c.fillStyle = col; c.strokeText(s, x, y); c.fillText(s, x, y); };
      const subCol = f.kind === tw.affinity ? '#ffd36e' : 'rgba(200,190,240,.85)';
      const sign = (x, y, w, h) => signs.push({idx:f.idx, x:zx/kk + x - 5, y:zy/kk + y - 5, w:w + 10, h:h + 10});   // where the name can be tapped
      if (low){ c.textAlign = 'right'; say(sub, gx*Z, gy*Z, SUB, subCol); const w = c.measureText(sub).width; say(K.name, gx*Z - w - 7, gy*Z, NAME, 'rgba(240,232,255,.95)'); const n = c.measureText(K.name).width; sign(gx*Z - w - 7 - n, gy*Z - 13, w + 7 + n, 16); }
      else { say(K.name, lx*Z, ly*Z, NAME, 'rgba(240,232,255,.95)'); say(sub, lx*Z, ly*Z + 15, SUB, subCol); const w = c.measureText(sub).width; c.font = NAME; sign(lx*Z, ly*Z - 13, Math.max(w, c.measureText(K.name).width), 31); }
      c.restore();
    });
  }
  setHits(hits);
  // the wizard waits by the door
  const door = T.floors[0];
  const wizard = !!door && ground + scroll < H + 40;
  const power = powerOf(tw.stats, tw.rules);
  if (wizard) P.lights.push(...drawPower(P.layer, tw.look, aside ? door.x1 + ox + 22 : door.x0 + ox - 20, ground + 1 + scroll, power, t, {flip:aside, frame:Math.floor(t*1.5) % 2}));
  const dance = fest && wizard ? drawDance(P.layer, fest.key, t, party) : null;
  if (arts.size) drawPranksFront(P.layer, arts, t, trim);
  let goose = null;
  gooseState.box = null;
  if (arts.has('goose') && ground + scroll < H + 40){
    const now = performance.now(), dancing = gooseDancing(now);
    if (!dancing) gooseState.clock += dt;
    goose = goosePath(T, ox, ground + 1 + scroll, gooseState.clock);
    if (dancing){
      const b = gooseMoves(goose, now);
      // party lights swing over the dance floor
      for (let i = 0; i < 3; i++) P.lights.push({x:goose.x + Math.sin(b*1.6 + i*2.1)*14, y:goose.y - 20 + Math.cos(b*1.2 + i)*6, r:14,
        col:[[255, 90, 200], [90, 220, 255], [255, 220, 90]][i], a:.45});
    }
    drawGoose(P.layer, goose.x, goose.y, goose);
    // its tap box in screen units, at least a fingertip wide
    const min = 48*VW/cssW, w = Math.max(min, 30*unit), h = Math.max(min, 30*unit);
    gooseState.box = {x:hx + goose.x*unit - w/2, y:hy + (goose.y - 14)*unit - h/2, w, h};
  }
  // building: minions haul stone up the scaffold, and the new stones glow a little
  if (T.scaffold){
    const s = T.scaffold, n = Math.min(6, Math.ceil((tw.rates || {}).idle || 0));
    for (let m = 0; m < n; m++){ const ph = (t*.25 + m/n) % 1, side = m % 2 ? 1 : -1, x = (side > 0 ? s.x1 + 4 : s.x0 - 4) + ox, y = door ? door.y1 + oy - ph*(door.y1 - s.top) : s.top + oy;
      drawMinion(P.layer, m, x, y, {frame:Math.floor(t*6 + m) % 3, flip:side > 0}); }
    P.lights.push({x:s.cx + ox, y:s.top - s.built + oy, r:26, col:[255, 176, 96], a:.3});
  } else P.lights.push({x:T.roofTip.x + ox, y:T.roofTip.y + oy, r:22, col:[255, 230, 160], a:(.35 + .1*Math.sin(t*2))*D.glow});
  // a band in sight gathers at the foot, closer as it nears
  const inv = (tw.attacks || []).find(a => a.targets && a.targets.some(x => x.id === tw.id));
  if (inv && ground + scroll < H + 40){
    const left = (new Date(inv.arrives_at).getTime() - Date.now())/6e4, p = Math.max(0, Math.min(1, 1 - left/45));
    const n = inv.solo ? 1 : Math.max(3, Math.min(10, Math.round((inv.size || 20)/6)));
    for (let i = 0; i < n; i++){ const side = i % 2 ? 1 : -1, rank = Math.floor(i/2), far = side < 0 ? -20 : freeW + 20, near = cx + side*(inv.solo ? 72 : 46 + rank*22);
      drawFoe(P.layer, inv.foe, far + (near - far)*p*.9, ground + scroll + 4 + (rank % 2)*3, {frame:Math.floor(t*3 + i) % 2, flip:side > 0, who:i}); }
  }
  // the time of day: the land, the tower and everyone on it take the light's colour, then the sky
  // goes in behind them, and the sun or moon glows
  const drifting = {kind:SEASONS[T0.key].air, n:drift(T0, W, ground + scroll, t, D.stars, (x, y, w, h, c) => P.layer.rect(x, y, w, h, c), (x, y, a) => P.lights.push({x, y, r:7, col:[220, 255, 120], a:.35*a}))};
  tint(P.layer, D.tint);
  if (decor.length){ drawDecorLights(P.layer, decor, t, trim, Math.min(1, D.glow)); }
  if (arts.size) drawCapers(P, t, trim, arts);
  if (decor.length || arts.size){ drawAntics(P, t, trim); drawSays(P); }
  if (fest) festivalLights(P, fest.key, t, party, Math.min(1, D.glow));
  if (arts.size) drawPrankLights(P.layer, arts, t, trim, Math.min(1, D.glow));
  P.layer.x.save(); P.layer.x.globalCompositeOperation = 'destination-over'; P.layer.blit(P.static); P.layer.x.restore();
  const orb = sunMoon(D, freeW, ground);
  if (orb) P.lights.push(orb.sun ? {x:orb.x, y:orb.y, r:40, col:[255, 236, 180], a:.35} : {x:orb.x, y:orb.y, r:24, col:[200, 210, 255], a:.18});
  // where the ground line is (screen units, like the hit boxes) and whether the wizard is drawn, for tests
  window.wbTowerScene = {signs, decor:spots.map(s => ({...s, x:art.x + s.x*art.per, y:art.y + s.y*art.per, w:s.w*art.per, h:s.h*art.per})), power, ground:hy + (ground + 1 + scroll)*unit, wizard, goose:goose && {...goose, box:gooseState.box}, festival:fest && {key:fest.key, nth:fest.nth, swags, ...dance}, season:T0.key, turn:T0.k, snow, drifting, sky:{phase:D.phase, m:D.m, tint:D.tint, sun:!!(orb && orb.sun), moon:!!(orb && !orb.sun)}};
  return {scrollable:maxUp > 0 || Z > 1};
}
