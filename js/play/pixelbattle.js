// The last attack or Big Bad acted out in pixel art (?art=pixel), side-on like an old RPG battle:
// the band comes in from the left, your tower stands at the right with you and any friends in
// front of it, spells arc across, the nervous ones bolt, and the end shows how it went. The
// fight was settled by the server; this only replays it. The words (each round, the result, who
// was there) sit in RPG windows drawn smooth on top, with comic book touches under them (js/play/comic.js).
import { towerPicture, towerKey } from './pixeltower.js';
import { drawWizard, drawMinion, drawFoe, drawGiant, foeSprite, giantLook, giantSprite, GIANT_HOVER, GIANT_MOUTH, hash, SCHOOLS, LOOK } from '../figures.js';
import { sprite } from '../pixel.js';
import { drawPower, powerOf } from '../power.js';
import { inset, replay, REPLAY_SECONDS, replayBeats } from '../towerart.js';
import { frame } from './state.js';
import { replayHits, drawHits, HIT_S } from './health.js';
import { reduce } from '../art.js';
import { Pix, q, hsramp } from '../hodge.js';
import { comicPlan, comicUnder, comicOver, comicPost, burst } from './comic.js';

const ease = x => x < 0 ? 0 : x > 1 ? 1 : x*x*(3 - 2*x);
// each Big Bad kind brings its own sky; attacks come under a plain night
const SKIES = {
  night:   ['#0a0826', '#110d36', '#1a1448', '#251a58', '#33205f'],
  deluge:  ['#060c1c', '#0a1428', '#101e38', '#162a48', '#1e3858'],
  tempest: ['#0c0c18', '#141626', '#1e2234', '#2a3044', '#384056'],
  curse:   ['#12061e', '#1e0a30', '#2c1044', '#3c1858', '#50206a'],
  sky:     ['#04041a', '#080a2a', '#0e123c', '#161c50', '#202866'],
  horde:   ['#140608', '#220c10', '#341418', '#4a1e1c', '#602a20'],
  wild:    ['#04140e', '#081e16', '#0e2a1e', '#163828', '#1e4832'],
  blight:  ['#0e100a', '#181c10', '#242a16', '#30381c', '#3e4824'],
  dragon:  ['#1a0606', '#2c0c0a', '#40140e', '#5a2012', '#7a3216'],
  colossus:['#0e0c14', '#18141e', '#24202a', '#322c34', '#443a40'],
  rift:    ['#08041a', '#140830', '#200e4a', '#2e1066', '#3e1488'],
  visitors:['#020a10', '#04141e', '#08202e', '#0e3040', '#164454'],
  season:  ['#1a1408', '#2a200c', '#3c2e12', '#544018', '#70561e'],
  plainfolk:['#101014', '#18181e', '#22222a', '#2e2e38', '#3c3c48'],
  recruiters:['#0e0a1c', '#18122c', '#241c3e', '#302852', '#3e3466'],
  rustlers:['#100a06', '#1c120c', '#2a1c12', '#3a2818', '#4c3620'],
  developers:['#0c0e10', '#14181c', '#1e242a', '#2a323a', '#38424c'],
  feast:   ['#160a04', '#241208', '#341c0c', '#482a12', '#603a18'],
  carnival:['#14061a', '#220a2a', '#32103c', '#461852', '#5e226a'],
  slumber: ['#06061a', '#0c0c28', '#141438', '#1e1e4a', '#2a2a5e'],
};
const FX = {deluge:[122, 184, 255], tempest:[207, 224, 255], curse:[197, 138, 255], sky:[255, 224, 138], horde:[255, 154, 106], wild:[122, 255, 200],
  blight:[200, 210, 120], dragon:[255, 150, 70], colossus:[200, 180, 150], rift:[210, 130, 255], visitors:[130, 255, 190], season:[255, 236, 190],
  plainfolk:[236, 230, 214], recruiters:[255, 220, 150], rustlers:[214, 190, 150], developers:[255, 170, 80], feast:[255, 210, 120],
  carnival:[255, 140, 220], slumber:[170, 180, 255]};
// how each kind's weather moves across the sky while it is here
const STORM = {deluge:'rain', tempest:'wind', sky:'meteors', curse:'motes', wild:'motes', rift:'motes', dragon:'embers', colossus:'dust',
  rustlers:'dust', visitors:'meteors', season:'snow', plainfolk:'paper', recruiters:'paper', developers:'paper', feast:'crumbs',
  carnival:'confetti', slumber:'zzz', blight:'leaves'};
// a season is not all one weather: these have their own
const STORM_OWN = {endless_summer:'embers', bee_strike:'leaves'};
const FX_OWN = {endless_summer:[255, 200, 90], bee_strike:[255, 214, 90], july_snow:[236, 244, 255], lost_glacier:[190, 230, 255]};
const CONFETTI = ['#ff6a8a', '#ffd84a', '#6ad4ff', '#8aff7a', '#d08aff'];
// what a dragon breathes, by the breath it rolled (wb.bigbad_variants.traits)
const BREATH = {fire:[[255, 150, 60], [255, 220, 120]], frost:[[170, 230, 255], [240, 250, 255]], bubbles:[[150, 210, 255], [220, 245, 255]],
  glitter:[[255, 200, 255], [255, 250, 200]], confetti:CONFETTI.map(rgbHex)};
function rgbHex(h){ return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
const SPELL = {fire:[255, 170, 80], hedge:[150, 240, 120], seeing:[150, 190, 255], trickery:[255, 150, 230], weather:[140, 240, 236]};
const rand = seed => { let s = seed >>> 0 || 1; return () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296; };
const hex = c => `rgb(${c[0]},${c[1]},${c[2]})`;
// the Arsenal joins in: the tower's two biggest piles of gear swoop at the band while they clash
const GEAR_ICON = {};
function gearIcon(key){
  if (!GEAR_ICON[key]){ const im = new Image(); im.src = new URL(`../../art/ui/g_${key}.png`, import.meta.url).href; GEAR_ICON[key] = im; }
  return GEAR_ICON[key];
}
export function battleGear(tw){
  const g = (tw && tw.gear) || {};
  return Object.entries(g).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
}

// a look for a friend we only know by name: the same every time
export function friendLook(name){
  const h = hash(name);
  return {school:SCHOOLS[h % SCHOOLS.length], hat:LOOK.hat[(h >>> 4) % LOOK.hat.length], beard:LOOK.beard[(h >>> 8) % LOOK.beard.length],
    robe:LOOK.robe[(h >>> 12) % LOOK.robe.length], staff:LOOK.staff[(h >>> 16) % LOOK.staff.length]};
}

// the battlefield: a smooth dithered sky in the Big Bad's colours, a moon with a halo, far
// mountains with snow and a lit edge, nearer hills, then a meadow (trampled, soggy, cursed or
// overgrown to match) with a path, stones and flowers. Drawn once into a Pix, then cached.
const HILLS = {horde:['#3a1c1e', '#2a1812'], curse:['#2e1c4a', '#20183a'], wild:['#1c3a34', '#183428'], deluge:['#1c2a48', '#16243a'],
  dragon:['#3a1a14', '#2a120e'], rift:['#2a1a4e', '#1c143a'], visitors:['#16323a', '#10262e'], season:['#4a3a22', '#3a2c18'],
  carnival:['#3a1a3e', '#2a1430'], slumber:['#1e1e44', '#161636'], feast:['#4a2e1a', '#382212'], blight:['#2a2e1c', '#1e2214']};
const FIELD = {curse:'#3a2c58', horde:'#4a4024', deluge:'#2e4a44', wild:'#3a7a3a', tempest:'#344a36', dragon:'#4a3a24', colossus:'#3e4430',
  rift:'#3a3a62', visitors:'#2e4a40', season:'#6a6a34', plainfolk:'#4a4c44', recruiters:'#3a4a3a', rustlers:'#4a4428', developers:'#4e4e48',
  feast:'#5a6a2e', carnival:'#3a5a3a', slumber:'#2e3a52', blight:'#4a4a2a'};
const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
const rgbOf = rgbHex;
export function backdrop(L, W, H, horizon, field, sky){
  const bands = (SKIES[sky] || SKIES.night).map(rgbOf), p = new Pix(W, H), R = rand(11);
  const [farCol, nearCol] = HILLS[sky] || ['#2c2454', '#1c2a40'], FAR = hsramp(farCol, 5), NEAR = hsramp(nearCol, 5);
  const GR = hsramp(FIELD[sky] || '#33603a'), DIRT = hsramp(sky === 'horde' ? '#6a4a2a' : '#7a5a3a', 4), ROCK = hsramp('#6a6478', 4);
  const moon = ['night', 'sky', 'slumber', 'visitors'].includes(sky), mx = Math.round(W*.22), my = Math.round(horizon*.32), mr = sky === 'sky' || sky === 'slumber' ? 14 : 8;
  // sky: a dithered gradient through the bands, a halo round the moon
  p.fill(0, 0, W, H, (x, y) => {
    let c = q(bands, Math.min(1, y/(horizon + 8)), x, y, .9);
    if (moon){ const d = Math.hypot(x - mx, y - my); if (d < mr*3.2){ const k = (1 - d/(mr*3.2))**2*.35; c = c.map(v => v + (230 - v)*k); } }
    return c;
  });
  if (sky !== 'tempest' && sky !== 'deluge') for (let i = 0; i < W*horizon/160; i++) p.set(R()*W, R()*horizon*.8, R() > .85 ? [255, 246, 200] : [143, 134, 200]);
  if (moon){ p.ellipse(mx - mr, my - mr, mx + mr, my + mr, [244, 236, 200]); p.ellipse(mx - mr*.4, my - mr*.5, mx, my - mr*.1, [226, 214, 176]); p.ellipse(mx + mr*.2, my + mr*.2, mx + mr*.6, my + mr*.55, [226, 214, 176]); }
  if (sky === 'tempest' || sky === 'deluge')     // heavy cloud banks
    p.fill(0, 0, W, Math.round(horizon*.7), (x, y) => { const n = Math.sin(x/17 + y/9) + Math.sin(x/7 - y/13)*.6 + hv(x >> 3, y >> 2, 3); return n > 1.1 ? q(hsramp(sky === 'deluge' ? '#2a3a5a' : '#3a3e52', 4), .3 + (n - 1.1)*.4 - y/horizon*.2, x, y) : null; });
  // far mountains: lit left faces, a rim of light on the ridge, snow on the high peaks
  const fr = x => Math.round(horizon - 6 - 26*(.6 + .4*Math.sin(x/31)) - 10*Math.sin(x/13 + 1));
  const nr = x => Math.round(horizon + 4 - 12*(.6 + .4*Math.sin(x/23)) - 5*Math.sin(x/9 + 1));
  for (let x = 0; x < W; x++){
    const top = fr(x), slope = fr(x + 1) - fr(x - 1);
    for (let y = top; y < H; y++){
      const d = y - top;
      let c = q(FAR, (slope > 0 ? .55 : .3) - d/60, x, y, .5);
      if (d === 0) c = FAR[3];
      else if (top < horizon - 26 && d < (horizon - 26 - top)*.7 + 1 && sky !== 'horde') c = q(hsramp('#c8c4e0', 4), slope > 0 ? .8 : .45, x, y);
      p.set(x, y, c);
    }
    const ntop = nr(x);
    for (let y = ntop; y < H; y++) p.set(x, y, y === ntop ? NEAR[3] : q(NEAR, .45 - (y - ntop)/20, x, y, .5));
  }
  // the field
  for (let y = horizon + 6; y < H; y++){
    const d = (y - horizon)/Math.max(1, H - horizon);
    for (let x = 0; x < W; x++){
      const pw = 1.5 + (y - horizon)*.14, onPath = Math.abs(x - W*.62 - (y - horizon)*.35) < pw + (hv(x, y, 12) - .5)*1.5 && sky !== 'deluge';
      let c = onPath ? q(DIRT, .6 - d*.4, x, y, .4) : q(GR, .7 - d*.6 + (hv(x >> 2, y >> 1, 5) - .5)*.2, x, y, .5);
      if (!onPath && hv(x, y, 7) < .012) c = GR[Math.min(4, 3 + (hv(x, y, 8) < .3 ? 1 : 0))];
      if (sky === 'horde' && hv(x >> 2, y >> 2, 6) < .12) c = q(DIRT, .35, x, y);                                              // trampled
      if (sky === 'wild' && hv(x, y, 9) < .01) c = hv(x, y, 2) < .5 ? [250, 200, 90] : [230, 120, 200];
      if (sky === 'curse' && hv(x, y, 9) < .006) c = [200, 150, 255];
      p.set(x, y, c);
    }
  }
  p.fill(0, horizon + 6, W, horizon + 7, (x, y) => GR[3]);
  if (sky === 'deluge'){      // puddles that catch the light
    const PU = hsramp('#4a6aa0', 4);
    for (let i = 0; i < W/14; i++){
      const x = Math.floor(R()*W), y = horizon + 10 + Math.floor(R()*(H - horizon - 12)), rx = 4 + Math.floor(R()*8) + Math.floor((y - horizon)/12), ry = 1 + Math.floor((y - horizon)/30);
      p.ellipse(x - rx, y - ry, x + rx, y + ry, PU[1]); p.ellipse(x - rx + 1, y - ry, x + rx - 2, y + ry - 1, PU[2]); p.line(x - (rx >> 1), y - ry, x, y - ry, PU[3]);
    }
  }
  for (let i = 0; i < W/24; i++){
    const x = Math.floor(R()*W), y = horizon + 10 + Math.floor(R()*(H - horizon - 14)), r = 1 + Math.floor(R()*2);
    p.ellipse(x - r - 1, y - r, x + r + 1, y + 1, ROCK[1]); p.ellipse(x - r, y - r, x + r - 1, y, ROCK[2]); p.set(x - r + 1, y - r + 1, ROCK[3]);
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d').putImageData(new ImageData(p.d, W, H), 0, 0);
  L.x.drawImage(c, 0, 0);
  for (const [fx, n] of [[.06, 3], [.3, 1], [.52, 2]]) L.spr(`tree${n}`, fx*W, horizon + 10);
}

const TAP_FLIES = .35;   // seconds from your staff to the foe
// where everyone is, at p (0 to 1) through the show
// (reach: how far a big one's picture goes to the left of its feet, so all of it fits on a phone)
export function battleState(r, kind, p, W, gy, reach = 0){
  const march = ease(p/.2), end = ease((p - .72)/.28), foes = [];
  // one big beast, or a Big Bad with nobody behind it: it lumbers in alone, gets rattled but never runs early
  const boss = kind === 'bigbad' && !!r.giant;
  if (r.solo || boss){
    const near = Math.round(Math.max(W*.3, Math.min(W*.38, reach + 2))), far = -Math.max(90, reach + 24);
    let x = far + (near - far)*march, flip = false, alpha = 1;
    if (p > .72){
      if (r.outcome === 'rout'){ x += (far - near)*end; flip = true; }
      else if (r.outcome === 'shenanigans'){ x += (W*.86 - x)*end*.6; }
    }
    foes.push({x, y:gy + 6, flip, alpha, nervous:false, i:0, big:true});
    // the crowd that marches with it, in a line along its feet
    if (boss && r.band) for (let i = 0; i < 5; i++){
      const off = -46 + i*23, x0 = near + off; let cx = x0 + (far*2)*(1 - march), fl = false, al = 1;
      if (p > .72 && r.outcome === 'rout'){ cx += (far*2)*end; fl = true; }
      else if (p > .72 && r.outcome === 'shenanigans'){ cx += (W*.86 - cx)*end; al = 1 - end*.9; }
      foes.push({x:cx, y:gy + 20 + (i % 2)*9, flip:fl, alpha:al, nervous:false, i:i + 1});
    }
    return {foes, fight:p > .5 && p < .72, n:foes.length, shy:0, solo:!(boss && r.band), rattled:!boss && (r.scared || 0) > 0};
  }
  const n = kind === 'bigbad' ? (r.band || r.kind === 'horde' ? 8 : 0) : Math.max(4, Math.min(12, Math.round((r.size || 20)/6)));
  const shy = kind === 'bigbad' ? 0 : Math.min(n - 1, Math.round(n*(r.scared || 0)/Math.max(1, r.size || 1)));
  // a small band spreads out in twos, a big one packs in threes
  const files = n <= 6 ? 2 : 3, gap = n <= 6 ? 38 : 26, deep = n <= 6 ? 20 : 13;
  for (let i = 0; i < n; i++){
    const rank = Math.floor(i/files), file = i % files, nervous = i >= n - shy;
    const near = Math.round(W*.42 - rank*gap - file*14), far = -40 - rank*18;
    let x = far + (near - far)*march, y = gy - 8 + file*deep, flip = false, alpha = 1;
    if (nervous && p > .22){ x += (far - near)*ease((p - .22)/.2); flip = true; }
    if (p > .72 && !nervous){
      if (r.outcome === 'rout'){ x += (far - near)*end; flip = true; }
      else if (r.outcome === 'shenanigans'){ x += (W*.86 - x)*end; alpha = 1 - end*.9; }   // they barge in through the door
    }
    foes.push({x, y, flip, alpha, nervous, i});
  }
  return {foes, fight:p > .5 && p < .72, n, shy};
}

// live (js/play/siege.js) is a siege or a fight at the gate going on right now: the foe marches in, then the fight goes on
// until the siege ends, with a burst for each spell this wizard casts; no beats, no result
export function drawPixelBattle(P, t, dt, tw, live = null){
  const r = live ? live.r : replay.r, kind = live ? live.kind || 'bigbad' : replay.kind;
  // live: three seconds to march in, a moment for your battle cry, then the clash goes on
  const age = live ? t - live.start : 0;
  const p = live ? (age < 3 ? Math.max(0, age)/3*.2 : .505 + Math.min(1, (age - 3)/3)*.145) : Math.min(1, (t - replay.start)/REPLAY_SECONDS);
  const W = P.w, H = P.h, ps = P.scale, k = P.k, toArt = ps/k;
  const box = frame.getBoundingClientRect();
  const freeW = Math.max(60, Math.floor(((box.width || 1) - inset.r)/toArt)), freeH = Math.max(60, Math.floor(((box.height || 1) - inset.b)/toArt));
  const horizon = Math.round(freeH*.36), gy = Math.round(freeH*.62), sky = kind === 'bigbad' ? r.kind : 'night';
  const {built: T, canvas} = towerPicture(tw);
  // your tower stands at the right edge, stepped in a little so most of it shows
  const tx = Math.round(freeW + 4 - T.cx - Math.min(T.cx*.6, freeW*.14));
  // the sky, the hills and your tower don't move: cached in the static layer, which bloom reads
  P.static.cached(`battle:${W}x${H}:${freeW}x${freeH}:${tx}:${sky}:${towerKey(tw)}`, L => {
    backdrop(L, W, H, horizon, gy, sky);
    L.x.drawImage(canvas, tx, gy - 14 - T.ground);
  });
  P.layer.blit(P.static);
  P.bloomK = .35;
  // the lit tower windows still glow
  for (const f of T.floors) for (const w of f.windows) if (!w.small && f.y0 + gy - 14 - T.ground > -10) P.lights.push({x:w.x + tx, y:w.y + gy - 14 - T.ground, r:12, col:[255, 190, 110], a:.22});
  const bossArt = kind === 'bigbad' && r.giant ? sprite(giantSprite(r.giant, giantLook(r.traits))) : null;
  const crowd = kind === 'bigbad' ? r.band || 'knights' : r.foe, crowdArt = sprite(foeSprite(crowd)), bigArt = bossArt || (r.solo ? crowdArt : null);
  const st = battleState(r, kind, p, freeW, gy, bigArt ? bigArt.ax : 0), boss = kind === 'bigbad' && r.giant ? st.foes[0] : null;
  if (crowdArt) for (const f of st.foes) f.top = Math.round(crowdArt.h*.72);
  if (bossArt) boss.top = Math.round(bossArt.h*.8) + (GIANT_HOVER[r.giant] || 0);
  // a Big Bad darkens the sky and fills it with its weather, then lifts
  if (kind === 'bigbad'){
    const storm = ease(p/.25)*(1 - ease((p - .8)/.2)*(r.outcome === 'shenanigans' ? .3 : 1)), col = FX_OWN[r.giant] || FX[r.kind] || [255, 211, 110];
    P.layer.x.save(); P.layer.x.globalAlpha = .4*storm; P.layer.rect(0, 0, W, H, '#05040e'); P.layer.x.restore();
    const R = rand(3), n = Math.round(90*storm);
    for (let i = 0; i < n; i++){
      const sx = R()*W, sp = .4 + R()*.6, ph = (t*sp*.6 + R()) % 1, sy = ph*gy*1.1;
      const style = STORM_OWN[r.giant] || STORM[r.kind];
      if (style === 'rain'){ P.layer.rect(sx - ph*6, sy, 1, 4, hex(col)); }
      else if (style === 'wind'){ const x = (sx + t*90*sp) % W; P.layer.rect(x, sy*.8, 7 + (i % 3)*3, 1, hex(col)); }
      else if (style === 'meteors'){ if (i % 6 === 0){ const x = sx - ph*40; for (let k2 = 0; k2 < 5; k2++) P.layer.rect(x + k2, sy - k2, 1, 1, hex(col)); if (i % 18 === 0) P.lights.push({x, y:sy, r:10, col, a:.4}); } }
      else if (style === 'motes'){ const x = sx + Math.sin(t*2 + i)*8, y = gy - ph*gy*.9; P.layer.rect(x, y, 2, 2, hex(col)); if (i % 15 === 0) P.lights.push({x, y, r:8, col, a:.35}); }
      else if (style === 'embers'){ const x = sx + Math.sin(t*3 + i)*5, y = gy - ph*gy; P.layer.rect(x, y, 1, 1, i % 3 ? hex(col) : '#ffe08a'); if (i % 20 === 0) P.lights.push({x, y, r:7, col, a:.4}); }
      else if (style === 'dust' || style === 'crumbs'){ if (i % 2 === 0) P.layer.rect(sx + Math.sin(t + i)*4, sy*.9, 1, 1, style === 'crumbs' && i % 4 ? '#c89a4a' : hex(col)); }
      else if (style === 'snow'){ if (i % 2 === 0) P.layer.rect(sx + Math.sin(t*1.3 + i)*6, ph*gy, i % 6 ? 1 : 2, i % 6 ? 1 : 2, hex(col)); }
      else if (style === 'paper'){ if (i % 4 === 0){ const fl = Math.sin(t*5 + i) > 0; P.layer.rect(sx + Math.sin(t*1.5 + i)*10, sy*.85, fl ? 3 : 1, 2, hex(col)); } }
      else if (style === 'confetti'){ P.layer.rect(sx + Math.sin(t*2 + i)*6, sy*.9, i % 2 ? 2 : 1, i % 2 ? 1 : 2, CONFETTI[i % 5]); }
      else if (style === 'leaves'){ if (i % 3 === 0) P.layer.rect(sx + Math.sin(t*1.7 + i)*9, sy*.9, 2, 1, i % 2 ? hex(col) : '#8a6a2a'); }
      else if (style === 'zzz'){ if (i % 9 === 0){ const x = sx + Math.sin(t + i)*6, y = gy*.9 - ph*gy*.8, c2 = hex(col);   // a little drifting z
        P.layer.rect(x, y, 3, 1, c2); P.layer.rect(x + 1, y + 1, 1, 1, c2); P.layer.rect(x, y + 2, 3, 1, c2); } }
      else P.layer.rect(sx, sy, 1, 3, hex(col));
    }
    P.lights.push({x:W*.4, y:horizon*.5, r:W*.5, col, a:.12*storm});
  }
  // the comic book touches: one ink and one set of words per battle (js/play/comic.js)
  const plan = comicPlan(r, kind, tw.look && tw.look.school), lines = comicUnder(P.layer, st, p, t, r);
  // a spell you tapped takes a moment to fly there
  const taps = live ? live.fx.filter(f => t >= f.t0 && t - f.t0 < TAP_FLIES + .25) : [], tapHit = taps.some(f => t - f.t0 >= TAP_FLIES);
  // the band
  for (const f of [...st.foes].sort((a, b) => a.y - b.y)){
    P.layer.x.save(); P.layer.x.globalAlpha = f.alpha;
    let x = f.x; if (st.fight) x += Math.round(Math.sin(t*14 + f.i*1.7)*2);
    const fr = Math.floor(t*(p < .2 || f.flip ? 8 : 3) + f.i) % 2;
    if (f === boss){
      const tr = r.traits || {};
      if (tapHit) x -= 4;      // your own spell knocks it back a step
      P.lights.push(...drawGiant(P.layer, r.giant, x, f.y, {frame:Math.floor(t*(p < .2 || f.flip ? 6 : 2)) % 2, flip:f.flip, skin:giantLook(tr), t}));
      if (r.giant === 'star_saucer' || r.giant === 'hat_collectors') P.lights.push({x, y:f.y - 10, r:40, col:[150, 255, 190], a:.35 + .1*Math.sin(t*4)});
      // a dragon breathes on the towers while they clash: fire, frost, bubbles, glitter or confetti
      const mouth = GIANT_MOUTH[r.giant];
      if (mouth && st.fight && !f.flip){
        const cols = BREATH[String(tr.breath || 'fire').toLowerCase()] || BREATH.fire, mx = x + mouth[0], my = f.y + mouth[1], R2 = rand(7);
        for (let b = 0; b < 26; b++){
          const ph = (t*1.2 + R2()) % 1, bx = mx + ph*W*.28, by = my + ph*(gy - 30 - my)*.6 + (R2() - .5)*ph*26, c = cols[b % cols.length];
          const sz = tr.breath === 'Bubbles' ? 2 : 1;
          P.layer.rect(bx, by, sz + (b % 3 === 0 ? 1 : 0), sz, hex(c));
          if (b % 6 === 0) P.lights.push({x:bx, y:by, r:10, col:c, a:.45*(1 - ph)});
        }
      }
    }
    else drawFoe(P.layer, crowd, x, f.y, {frame:fr, flip:f.flip, who:f.i});
    P.layer.x.restore();
  }
  const marks = comicOver(P, st, p, t, r);
  // your side: you, up to two friends who stood with you, and a couple of minions
  const look = tw.look, wx = Math.round(freeW*.68), friends = (r.with || []).slice(0, 2);
  const power = powerOf(tw.stats, tw.rules);
  P.lights.push(...drawPower(P.layer, look, wx, gy, power, t, {flip:true, frame:st.fight ? 2 + (Math.floor(t*6) & 1) : Math.floor(t*1.5) % 2}));
  friends.forEach((name, i) => P.lights.push(...drawWizard(P.layer, friendLook(name), wx + 14 + i*12, gy + 16 + i*4, {flip:true, frame:Math.floor(t*1.5 + i) % 2})));
  for (let m = 0; m < 2; m++) drawMinion(P.layer, m, wx - 16 - m*10, gy + 8 + m*5, {frame:Math.floor(t*6 + m) % 3, flip:true});
  // spells arc from the staff to the band while they clash
  const spell = SPELL[look.school] || SPELL.fire, targets = st.foes.filter(f => !f.nervous);
  if (st.fight && targets.length){
    for (let s = 0; s < 3; s++){
      const ph = (t*1.6 + s/3) % 1, tg = targets[(Math.floor(t*1.6 + s/3) + s) % targets.length];
      const sx = wx - 9, sy = gy - 42, ex = tg.x, ey = tg.y - (tg.big ? 40 : 14), x = sx + (ex - sx)*ph, y = sy + (ey - sy)*ph - Math.sin(ph*Math.PI)*24;
      for (let tr = 0; tr < 5; tr++){ const q = Math.max(0, ph - tr*.03), tx = sx + (ex - sx)*q, ty = sy + (ey - sy)*q - Math.sin(q*Math.PI)*24; P.layer.rect(tx, ty, tr ? 1 : 2, tr ? 1 : 2, tr % 2 ? hex(spell) : '#fff4d0'); }
      P.lights.push({x, y, r:9, col:spell, a:.6});
      if (ph > .9) P.lights.push({x:ex, y:ey, r:18, col:[255, 230, 170], a:.7});
    }
  }
  // the spell you tapped: a big bright bolt, straight at it
  if (targets.length) for (const f of taps){
    const q = (t - f.t0)/TAP_FLIES; if (q >= 1) continue;
    const tg = targets[0], sx = wx - 9, sy = gy - 42, ex = tg.x, ey = tg.y - (tg.big ? 56 : 14);
    for (let k = 0; k < 9; k++){ const u = Math.max(0, q - k*.035), s = k < 2 ? 5 : k < 5 ? 3 : 2; P.layer.rect(sx + (ex - sx)*u - s/2, sy + (ey - sy)*u - Math.sin(u*Math.PI)*16 - s/2, s, s, k < 2 ? '#ffffff' : hex(spell)); }
    P.lights.unshift({x:sx + (ex - sx)*q, y:sy + (ey - sy)*q - Math.sin(q*Math.PI)*16, r:22, col:spell, a:.8});
  }
  // the gear flies in with the spells: brooms and carpets loop, the rest are flung
  const gear = kind === 'bigbad' ? [] : battleGear(tw);
  if (st.fight && targets.length) gear.forEach((key, gi) => {
    const im = gearIcon(key); if (!im.complete || !im.naturalWidth) return;
    for (let s = 0; s < 2; s++){
      const ph = (t*1.1 + s/2 + gi/4) % 1, tg = targets[(gi + s) % targets.length];
      const sx = wx - 4, sy = gy - 30, ex = tg.x, ey = tg.y - (tg.big ? 36 : 12);
      const x = sx + (ex - sx)*ph, y = sy + (ey - sy)*ph - Math.sin(ph*Math.PI)*(key === 'broom' || key === 'carpet' ? 34 : 18);
      P.layer.x.drawImage(im, Math.round(x - 7), Math.round(y - 7));
    }
  });
  // what each side took, as numbers over the fighters; a tap's number waits for its bolt to land
  const hits = live ? (live.hits || []).map(h => ({...h, age:t - h.t0 - TAP_FLIES})).filter(h => h.age >= 0 && h.age < HIT_S) : replayHits(r.health, p);
  // the words: this round's beat at the top, who came and how it ended below
  const beats = live ? [] : replayBeats(kind, r).filter(([a, b]) => p >= a && p < b);
  const word = !live && p > .75 ? (kind === 'bigbad' ? {rout:'Held off!', standoff:'Weathered it', shenanigans:'What a mess!'} : {rout:'Routed!', standoff:'A Standoff', shenanigans:'Shenanigans!'})[r.outcome] || '' : '';
  P.post.push((c, ps2) => {
    const kk = ps2/toArt, cw = freeW*toArt;   // canvas px per CSS px; the free width in CSS px
    c.save(); c.setTransform(kk, 0, 0, kk, 0, 0);
    // the comic layer goes first, so the windows with the facts in them always sit on top
    const comic = comicPost(c, {toArt, cw, top:live ? inset.t : 0, horizon, gy, st, p, t, r, kind, wx, targets, word}, plan);
    const win = (x, y, w, h) => { c.fillStyle = 'rgba(16,20,58,.88)'; c.strokeStyle = '#c9a24a'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); c.stroke(); };
    // the band's name and size, top left
    const title = kind === 'bigbad' || st.solo ? r.name : `${r.name}${st.n ? ` ×${Math.max(0, st.n - (p > .4 ? st.shy : 0))}` : ''}`;
    // the band's window sits on the field below them, clear of the chips along the top
    c.font = '700 17px Almendra, serif'; const tw2 = Math.min(cw - 24, c.measureText(title).width + 24), ty = (gy + 30)*toArt;
    if (!live){ win(12, ty, tw2, 34); c.fillStyle = '#f0e8ff'; c.textAlign = 'left'; c.fillText(title, 24, ty + 23, tw2 - 24); }   // live, the siege's own window names it
    // the spells this wizard just cast, each a burst over the foe for a moment
    if (live) for (const f of live.fx){
      const age = t - f.t0 - (targets.length ? TAP_FLIES : 0); if (age < 0 || age > 1.6) continue;
      const tg = targets[0], x = tg ? tg.x*toArt : cw*.35, y = tg ? (tg.y - (tg.big ? 60 : 24))*toArt : horizon*toArt*.7;
      burst(c, x + (f.n % 3 - 1)*30, y - (f.n % 2)*24, f.text, plan.ink, {size:22, pop:age/.25, alpha:1 - Math.max(0, age - 1.2)/.4, seed:f.n, rot:((f.n % 5) - 2)*.06});
    }
    const mark = targets[0];   // low on the foe, clear of the bursts over its head
    drawHits(c, hits, {foe:mark ? [Math.max(40, mark.x*toArt), (mark.y - (mark.big ? 4 : 0))*toArt] : [cw*.35, horizon*toArt], us:[Math.min(cw - 44, (wx + 18)*toArt), (gy - 50)*toArt]}, reduce);
    for (const [, , words] of beats){
      c.font = '600 15px "Alegreya Sans", sans-serif'; const bw = Math.min(cw - 24, c.measureText(words).width + 28);
      const by = horizon*toArt - 24; win((cw - bw)/2, by, bw, 30); c.fillStyle = '#e8f4ff'; c.textAlign = 'center'; c.fillText(words, cw/2, by + 20, bw - 20);
    }
    c.restore();
    window.wbComic = {ink:plan.ink, words:plan, lines, ...marks, ...comic};
  });
  window.wbBattle = {power, kind, live:!!live, casts:live ? live.fx.length : 0, hits:hits.map(h => h.text), p, gear, foes:st.foes.length, solo:!!st.solo, rattled:!!st.rattled, shy:st.shy, fight:st.fight, word, friends:friends.length, sky};
}
