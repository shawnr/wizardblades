// The last attack or Big Bad acted out in pixel art (?art=pixel), side-on like an old RPG battle:
// the band comes in from the left, your tower stands at the right with you and any friends in
// front of it, spells arc across, the nervous ones bolt, and the end shows how it went. The
// fight was settled by the server; this only replays it. The words (each round, the result, who
// was there) sit in RPG windows drawn smooth on top, with comic book touches under them (js/play/comic.js).
import { towerPicture, towerKey } from './pixeltower.js';
import { drawWizard, blinks, drawMinion, drawFoe, drawGiant, foeSprite, giantLook, giantSprite, GIANT_HOVER, GIANT_MOUTH, hash, SCHOOLS, LOOK } from '../figures.js';
import { sprite, Layer, loadAtlas, needSheet } from '../pixel.js';
import { drawPower, powerOf } from '../power.js';
import { inset, replay, REPLAY_SECONDS, replayBeats } from '../towerart.js';
import { frame, turnNow } from './state.js';
import { replayHits, replayAct, drawHits, HIT_S } from './health.js';
import { reduce } from '../art.js';
import { Pix, q, hsramp } from '../hodge.js';
import { SEASONS, drift } from '../seasons.js';
import { scenery, front } from './battlefield.js';
import { shadow, castFx, castTap, landed, flingGear } from './battlefx.js';
import { castProp, helpsUs, drawEnding, cheer, lasts } from './spellprops.js';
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
// the ground a fight stands on: a plain attack's meadow is the season's own, a Big Bad brings its own
// ground and lets the season show through (all but those that are weather themselves)
const OWN = new Set(['season', 'deluge', 'dragon', 'blight']);
const blendHex = (a, b, k) => '#' + rgbHex(a).map((v, i) => Math.round(v + (rgbHex(b)[i] - v)*k).toString(16).padStart(2, '0')).join('');
export function fieldOf(sky, key = 'summer'){
  const own = FIELD[sky] || '#33603a', s = SEASONS[key];
  return s.field && !OWN.has(sky) ? blendHex(own, s.field, sky === 'night' ? 1 : .45) : own;
}
export function backdrop(L, W, H, horizon, field, sky, season = 'summer'){
  const bands = (SKIES[sky] || SKIES.night).map(rgbOf), p = new Pix(W, H), R = rand(11);
  const [farCol, nearCol] = HILLS[sky] || ['#2c2454', '#1c2a40'], FAR = hsramp(farCol, 5), NEAR = hsramp(nearCol, 5);
  const GR = hsramp(fieldOf(sky, season)), DIRT = hsramp(sky === 'horde' ? '#6a4a2a' : '#7a5a3a', 4), ROCK = hsramp('#6a6478', 4);
  const moon = ['night', 'sky', 'slumber', 'visitors'].includes(sky), mx = Math.round(W*.3), my = Math.round(horizon*.42), mr = sky === 'sky' || sky === 'slumber' ? 17 : 13;
  // sky: a dithered gradient through the bands, a halo round the moon
  p.fill(0, 0, W, H, (x, y) => {
    let c = q(bands, Math.min(1, y/(horizon + 8)), x, y, .9);
    if (moon){ const d = Math.hypot(x - mx, y - my); if (d < mr*3.2){ const k = (1 - d/(mr*3.2))**2*.35; c = c.map(v => v + (230 - v)*k); } }
    return c;
  });
  if (sky !== 'tempest' && sky !== 'deluge') for (let i = 0; i < W*horizon/160; i++) p.set(R()*W, R()*horizon*.8, R() > .85 ? [255, 246, 200] : [143, 134, 200]);
  if (moon){ p.ellipse(mx - mr, my - mr, mx + mr, my + mr, [244, 236, 200]); p.ellipse(mx - mr*.4, my - mr*.5, mx, my - mr*.1, [226, 214, 176]); p.ellipse(mx + mr*.2, my + mr*.2, mx + mr*.6, my + mr*.55, [226, 214, 176]); }
  scenery(p, W, H, horizon, field, sky, {FAR, NEAR, GR, DIRT, ROCK, moon, mx, BUSH:SEASONS[season].bush && !OWN.has(sky) ? hsramp(blendHex(fieldOf(sky, season), SEASONS[season].bush, sky === 'night' ? 1 : .5)) : null});
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d').putImageData(new ImageData(p.d, W, H), 0, 0);
  L.x.drawImage(c, 0, 0);
}

// the Big Bad on its way, behind its heralds: a dark shape on the horizon that grows as it gets nearer
const DARK = {};
function loom(L, b, x, y, t){
  const name = giantSprite(b.giant, giantLook(b.traits)), s = sprite(name); if (!s) return;
  if (!DARK[name]){
    const D = new Layer(s.w, s.h); if (!D.spr(name, s.ax, s.ay)) return;   // its sheet is still on its way
    D.x.globalCompositeOperation = 'source-in'; D.rect(0, 0, s.w, s.h, '#0b0718'); DARK[name] = D.cv;
  }
  const k = Math.min(1, 96/s.h)*(.5 + .5*b.near), w = Math.round(s.w*k), h = Math.round(s.h*k);
  L.x.save(); L.x.globalAlpha = .7 + .3*b.near; L.x.drawImage(DARK[name], x - w/2, y - h + (reduce ? 0 : Math.round(Math.abs(Math.sin(t*1.6))*-2)), w, h); L.x.restore();
}

const TAP_FLIES = .35;   // seconds from your staff to the foe
// where everyone is, at p (0 to 1) through the show
// (reach: how far a big one's picture goes to the left of its feet, so all of it fits on a phone)
export function battleState(r, kind, p, W, gy, reach = 0){
  const march = ease(p/.2), end = ease((p - .72)/.28), foes = [];
  // one big beast, or a Big Bad with nobody behind it: it lumbers in alone, gets rattled but never runs early
  const boss = kind === 'bigbad' && !!r.giant;
  if (r.solo || boss){
    const near = Math.round(Math.max(W*.3, Math.min(W*.42, reach + 2))), far = -Math.max(90, reach + 24);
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
      else if (p > .72 && r.outcome === 'shenanigans'){ cx += (W*.86 - cx)*end; al = end < .75 ? 1 : 1 - (end - .75)*4; }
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
      else if (r.outcome === 'shenanigans'){ x += (W*.86 - x)*end; alpha = end < .75 ? 1 : 1 - (end - .75)*4; }   // they barge in through the door
    }
    foes.push({x, y, flip, alpha, nervous, i});
  }
  return {foes, fight:p > .5 && p < .72, n, shy};
}

// live (js/play/siege.js) is a siege or a fight at the gate going on right now: the foe marches in, then the fight goes on
// until the siege ends, with a burst for each spell this wizard casts; no beats, no result
export function drawPixelBattle(P, t, dt, tw, live = null){
  const kind = live ? live.kind || 'bigbad' : replay.kind, act = live ? null : replayAct(replay.r, kind, Math.min(1, (t - replay.start)/REPLAY_SECONDS));
  // the first act of a Big Bad's replay is its heralds: drawn as a crowd, with the Big Bad on the horizon
  const early = act && act.act === 'heralds', r = live ? live.r : !early ? replay.r : {...replay.r, giant:null, band:replay.r.heralds[0], health:null,
    outcome:replay.r.rounds.waves.some(w => w.wave <= replay.r.rounds.heralds && w.power < w.size) ? 'standoff' : 'rout', looms:{giant:replay.r.giant, traits:replay.r.traits, near:act.at}};
  // live: three seconds to march in, a moment for your battle cry, then the clash goes on
  const age = live ? t - live.start : 0;
  const p = live ? (age < 3 ? Math.max(0, age)/3*.2 : .505 + Math.min(1, (age - 3)/3)*.145) : early ? act.at : act.p;
  const W = P.w, H = P.h, ps = P.scale, k = P.k, toArt = ps/k;
  const box = frame.getBoundingClientRect();
  // a folded panel is only a strip along the top, so the fight may run on under it
  const strip = inset.r && document.getElementById('s-tower').classList.contains('closed') ? .4 : 1;
  const freeW = Math.max(60, Math.floor(((box.width || 1) - inset.r*strip)/toArt)), freeH = Math.max(60, Math.floor(((box.height || 1) - inset.b)/toArt));
  const horizon = Math.round(freeH*.48), gy = Math.round(freeH*.73), sky = kind === 'bigbad' ? r.kind : 'night', T0 = turnNow(), year = T0.k < .5 ? T0.from : T0.key;
  const {built: T, canvas} = towerPicture(tw);
  // your tower stands at the right edge, stepped in a little so most of it shows
  const tx = Math.round(freeW + 4 - T.cx - Math.min(T.cx*.6, freeW*.14));
  // the sky, the hills and your tower don't move: cached in the static layer, which bloom reads
  P.static.cached(`battle:${W}x${H}:${freeW}x${freeH}:${tx}:${sky}:${year}:${towerKey(tw)}`, L => {
    backdrop(L, W, H, horizon, gy, sky, year);
    shadow(L, tx + T.cx, gy - 11, 42, 4);
    L.x.drawImage(canvas, tx, gy - 14 - T.ground);
    front(L, W, H, gy, sky, fieldOf(sky, year), tx + T.cx, !!SEASONS[year].snow && !OWN.has(sky));
  });
  P.layer.blit(P.static);
  if (sky === 'night') drift(T0, W, gy, t, 1, (x, y, w, h, c) => P.layer.rect(x, y, w, h, c));
  P.bloomK = .35;
  // the lit tower windows still glow
  for (const f of T.floors) for (const w of f.windows) if (!w.small && f.y0 + gy - 14 - T.ground > -10) P.lights.push({x:w.x + tx, y:w.y + gy - 14 - T.ground, r:12, col:[255, 190, 110], a:.22});
  const bossArt = kind === 'bigbad' && r.giant ? sprite(giantSprite(r.giant, giantLook(r.traits))) : null;
  const crowd = kind === 'bigbad' ? r.band || 'knights' : r.foe, crowdArt = sprite(foeSprite(crowd)), bigArt = bossArt || (r.solo ? crowdArt : null);
  const st = battleState(r, kind, p, freeW, gy, bigArt ? bigArt.ax : 0), boss = kind === 'bigbad' && r.giant ? st.foes[0] : null;
  if (crowdArt) for (const f of st.foes){ f.top = Math.round(crowdArt.h*.72); f.tall = crowdArt.ay; f.wide = crowdArt.w; }
  if (boss && bigArt){ boss.tall = bigArt.ay; boss.wide = bigArt.w; }
  if (bossArt) boss.top = Math.round(bossArt.h*.8) + (GIANT_HOVER[r.giant] || 0);
  // a Big Bad darkens the sky and fills it with its weather, then lifts
  if (kind === 'bigbad'){
    const storm = ease(p/.25)*(1 - ease((p - .8)/.2)*(r.outcome === 'shenanigans' ? .3 : 1)), col = FX_OWN[r.giant] || FX[r.kind] || [255, 211, 110];
    P.layer.x.save(); P.layer.x.globalAlpha = .1*storm; P.layer.rect(0, 0, W, H, '#05040e'); P.layer.x.restore();
    const R = rand(3), n = Math.round(90*Math.max(1, W/300)*storm), style = STORM_OWN[r.giant] || STORM[r.kind];
    for (let i = 0; i < n; i++){
      const sx = R()*W, sp = .4 + R()*.6, ph = (t*sp*.6 + R()) % 1, sy = ph*gy*1.1;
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
  if (r.looms && r.looms.giant) P.lights.push({x:freeW*.3, y:horizon - 30, r:46 + 26*r.looms.near, col:FX_OWN[r.looms.giant] || FX[r.kind] || [255, 211, 110], a:.3 + .25*r.looms.near});
  if (r.looms && r.looms.giant) loom(P.layer, r.looms, Math.round(freeW*.3), horizon + 3, t);
  // the comic book touches: one ink and one set of words per battle (js/play/comic.js)
  const plan = comicPlan(r, kind, tw.look && tw.look.school), lines = comicUnder(P.layer, st, p, t, r);
  // a spell you tapped takes a moment to fly there
  const taps = live ? live.fx.filter(f => t >= f.t0 && t - f.t0 < TAP_FLIES + .25) : [], tapHit = taps.some(f => !helpsUs(f) && t - f.t0 >= TAP_FLIES);
  // who the spells are landing on just now: they light up and get shoved back
  const school = SPELL[tw.look && tw.look.school] ? tw.look.school : 'fire', targets = st.foes.filter(f => !f.nervous), hurt = st.fight ? landed(t, targets) : new Map();
  for (const f of st.foes) if (f !== boss) shadow(P.layer, f.x, f.y, crowdArt ? crowdArt.w*.34 : 10, f.big ? 5 : 3, f.alpha);
  // the band
  for (const f of [...st.foes].sort((a, b) => a.y - b.y)){
    P.layer.x.save(); P.layer.x.globalAlpha = f.alpha;
    const ow = hurt.get(f) || 0; let x = f.x - Math.round(ow*(f.big ? 3 : 5)); if (st.fight) x += Math.round(Math.sin(t*14 + f.i*1.7)*2);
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
    if (ow > .35){ const X = P.layer.x; X.globalCompositeOperation = 'lighter'; X.globalAlpha = f.alpha*ow*(f === boss ? .3 : .6);
      if (f === boss) P.layer.spr(giantSprite(r.giant, giantLook(r.traits || {}), Math.floor(t*2) % 2), x, f.y - (GIANT_HOVER[r.giant] || 0) + (GIANT_HOVER[r.giant] ? Math.round(Math.sin(t*1.7)*3) : 0), {flip:f.flip});
      else P.layer.spr(foeSprite(crowd, f.i, fr), x, f.y, {flip:f.flip}); }
    P.layer.x.restore();
  }
  // the near rain and snow falls in front of everyone, and the rain splashes on the road
  if (kind === 'bigbad' && !reduce){
    const style = STORM_OWN[r.giant] || STORM[r.kind], wet = style === 'rain', R = rand(17), storm = ease(p/.25)*(1 - ease((p - .8)/.2)), col = FX_OWN[r.giant] || FX[r.kind] || [255, 255, 255];
    if (wet || style === 'snow') for (let i = 0; i < W/7*storm; i++){ const sp = .9 + R()*.6, ph = (t*sp*(wet ? 1.1 : .35) + R()) % 1, x = R()*(W + 40), y = ph*H*.95; P.layer.x.globalAlpha = wet ? .55 : .85;
      if (wet){ for (let k = 0; k < 4; k++) P.layer.rect(x - ph*22 - k*.7, y + k*2, 1, 2, hex(col)); const s = (t*2.3 + i*.37) % 1; if (i % 2 && s < .35) for (const d of [-1, 1]) P.layer.rect(x + d*(1 + s*9), gy + 2 + (i*7 % 22) - Math.sin(s*9)*3, 1, 1, '#dff0ff'); }
      else P.layer.rect(x + Math.sin(t*1.2 + i)*9, y, 2, 2, '#ffffff'); }
    P.layer.x.globalAlpha = 1;
  }
  const marks = comicOver(P, st, p, t, r);
  // your side: you, up to two friends who stood with you, and a couple of minions
  const look = tw.look, wx = Math.round(boss ? Math.max(freeW*.68, Math.min(freeW*.78, boss.x + (bossArt.w - bossArt.ax) + 14)) : freeW*.68), friends = (r.with || []).slice(0, 2);
  const power = powerOf(tw.stats, tw.rules);
  shadow(P.layer, wx, gy, 15, 3); friends.forEach((_, i) => shadow(P.layer, wx + 27 + i*25, gy + (i ? 3 : 13), 10, 3));
  const over = live ? 0 : Math.max(0, (p - .75)/.25), glad = i => cheer(r.outcome, over, t, i);
  // how your side looks about it: fierce in the fight, delighted by a rout, astonished by the rest
  const feel = i => st.fight ? 'fierce' : over > .3 && r.outcome === 'rout' ? 'joy' : over > .3 && r.outcome === 'shenanigans' ? 'wow' : blinks(t, i);
  const last = live || early || p < .75 ? null : drawEnding(P, r.outcome, over, {W:freeW, gy, wx, near:Math.max(...st.foes.map(f => f.x)), door:T.floors[0] && {x:T.floors[0].cx + tx, y:gy - 14}, windows:T.floors.flatMap(f => f.windows.map(w => ({x:w.x + tx, y:w.y + gy - 14 - T.ground}))).filter(w => w.y > 0), seed:hash(r.name || '')}, t);
  P.lights.push(...drawPower(P.layer, look, wx, gy - glad(0), power, t, {flip:true, mood:feel(0), frame:st.fight ? 2 + (Math.floor(t*6) & 1) : Math.floor(t*1.5) % 2}));
  friends.forEach((name, i) => P.lights.push(...drawWizard(P.layer, friendLook(name), wx + 27 + i*25, gy + (i ? 3 : 13) - glad(i + 1), {flip:true, mood:feel(i + 1), frame:Math.floor(t*1.5 + i) % 2})));
  for (let m = 0; m < 2; m++) drawMinion(P.layer, m, wx - 22 + m*13, gy + 14 + m*6 - glad(m + 3), {frame:Math.floor(t*6 + m) % 3, flip:true});
  // spells arc from the staff to the band while they clash
  const spell = SPELL[school];
  if (st.fight && targets.length) castFx(P, school, targets, wx - 16, gy - 52, t, gy);
  // the spell you tapped: a big bright bolt, straight at it
  if (targets.length) for (const f of taps) if (!helpsUs(f) && !f.gear) castTap(P, school, targets[0], wx - 16, gy - 52, (t - f.t0)/TAP_FLIES, t);
  // and what that spell brings along: a goose, a kettle, a wall of light over your side
  const props = live ? live.fx.filter(f => t >= f.t0 && t - f.t0 < lasts(f)).map(f => castProp(P, f, {tg:targets[0] || null, wx, gy, W:freeW, icon:gearIcon, foe:i => foeSprite(crowd, i)}, t)) : [];
  // the gear flies in with the spells: brooms and carpets loop, the rest are flung
  const gear = kind === 'bigbad' ? [] : battleGear(tw);
  if (st.fight && targets.length) flingGear(P, gear, gearIcon, targets, wx - 4, gy - 30, t);
  // what each side took, as numbers over the fighters; a tap's number waits for its bolt to land
  const hits = live ? (live.hits || []).map(h => ({...h, age:t - h.t0 - TAP_FLIES})).filter(h => h.age >= 0 && h.age < HIT_S) : replayHits(r.health, p);
  // the words: this round's beat at the top, who came and how it ended below
  const beats = live || early ? [] : replayBeats(kind, r).filter(([a, b]) => p >= a && p < b);
  const word = !live && !early && p > .75 ? (kind === 'bigbad' ? {rout:'Held off!', standoff:'Weathered it', shenanigans:'What a mess!'} : {rout:'Routed!', standoff:'A Standoff', shenanigans:'Shenanigans!'})[r.outcome] || '' : '';
  const title = kind === 'bigbad' || st.solo ? r.name : `${r.name}${st.n ? ` ×${Math.max(0, r.size ? Math.round(r.size - (p > .4 ? r.scared || 0 : 0)) : st.n - (p > .4 ? st.shy : 0))}` : ''}`;
  P.post.push((c, ps2) => {
    const kk = ps2/toArt, cw = freeW*toArt;   // canvas px per CSS px; the free width in CSS px
    c.save(); c.setTransform(kk, 0, 0, kk, 0, 0);
    // the comic layer goes first, so the windows with the facts in them always sit on top
    const comic = comicPost(c, {toArt, cw, top:live ? inset.t : 0, horizon, gy, st, p, t, r, kind, wx, targets, word}, plan);
    const win = (x, y, w, h) => { c.fillStyle = 'rgba(16,20,58,.88)'; c.strokeStyle = '#c9a24a'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); c.stroke(); };
    // the band's name and size, top left
    // the band's window sits on the field below them, clear of the chips along the top
    c.font = '700 17px Almendra, serif'; const tw2 = Math.min(cw - 24, c.measureText(title).width + 24), ty = (gy + 30)*toArt;
    if (!live && !(p > .9 && r.outcome === 'rout')){ win(12, ty, tw2, 34); c.fillStyle = '#f0e8ff'; c.textAlign = 'left'; c.fillText(title, 24, ty + 23, tw2 - 24); }   // live, the siege's own window names it
    // the spells this wizard just cast, each a burst over the foe for a moment
    if (live) for (const f of live.fx){
      const age = t - f.t0 - (targets.length ? TAP_FLIES : 0); if (age < 0 || age > 1.6) continue;
      const tg = targets[0], ours = helpsUs(f), x = ours ? Math.min(cw - 70, (wx + 6)*toArt) : tg ? Math.min(cw - 80, (tg.x + (tg.big ? 34 : 0))*toArt) : cw*.35, y = ours ? (gy - 118)*toArt : tg ? (tg.y - (tg.top || 40) - (tg.big ? 6 : 26))*toArt : horizon*toArt*.7;
      burst(c, x + (f.n % 3 - 1)*30, y - (f.n % 2)*24, f.text, plan.ink, {size:22, pop:age/.25, alpha:1 - Math.max(0, age - 1.2)/.4, seed:f.n, rot:((f.n % 5) - 2)*.06});
    }
    const mark = targets[0];   // low on the foe, clear of the bursts over its head
    drawHits(c, hits, {foe:mark ? [Math.max(40, mark.x*toArt), (mark.y - (mark.big ? 4 : 0))*toArt] : [cw*.35, horizon*toArt], us:[Math.min(cw - 44, (wx + 18)*toArt), (gy - 50)*toArt]}, reduce);
    for (const [, , words] of beats){
      c.font = '600 15px "Alegreya Sans", sans-serif'; const bw = Math.min(cw - 24, c.measureText(words).width + 28);
      const by = ty + (live ? 0 : 42); win((cw - bw)/2, by, bw, 30); c.fillStyle = '#e8f4ff'; c.textAlign = 'center'; c.fillText(words, cw/2, by + 20, bw - 20);
    }
    c.restore();
    window.wbComic = {ink:plan.ink, words:plan, lines, ...marks, ...comic};
  });
  window.wbBattle = {season:year, power, kind, live:!!live, heralds:r.looms ? r.band : null, casts:live ? live.fx.length : 0, hits:hits.map(h => h.text), p, gear, foes:st.foes.length, solo:!!st.solo, rattled:!!st.rattled, shy:st.shy, fight:st.fight, word, friends:friends.length, sky, props, title, ending:last};
}

// the picture along the top of the results card: whoever came, looking the way it went, on their own sky
export function drawResult(cv, kind, r, t = 0){
  const W = 212, H = 60, L = new Layer(W, H), sky = kind === 'bigbad' ? r.kind : 'night', gy = 50, boss = kind === 'bigbad' && r.giant, big = boss || r.solo;
  backdrop(L, W, H, 34, gy, sky);
  const name = boss ? giantSprite(r.giant, giantLook(r.traits)) : foeSprite(kind === 'bigbad' ? r.band || 'knights' : r.foe), art = sprite(name); if (!art) return false;
  const run = r.outcome === 'rout', inside = r.outcome === 'shenanigans'; let ok = true;
  // a big one leans in from below, so its face shows; a band is three of them on the road
  const k = big ? Math.min(1, 58/art.h) : Math.min(1, 46/art.h);
  for (const i of big ? [0] : [0, 1, 2]){
    const x = big ? 104 : 70 + i*32, y = gy + 4 + (big ? 3 : (i % 2)*3); L.x.save(); L.x.translate(x, y); L.x.scale(k, k);
    ok = L.spr(big && !boss ? foeSprite(r.foe, 0, t & 1) : boss ? giantSprite(r.giant, giantLook(r.traits), t & 1) : foeSprite(kind === 'bigbad' ? r.band || 'knights' : r.foe, i, (t + i) & 1), 0, 0, {flip:run}) && ok; L.x.restore();
    if (run) for (let d = 0; d < 4; d++) L.rect(x + (big ? art.w*k*.4 : 10) + d*4, y - 1 - (d*5 % 4), 3, 2, '#d8c8a8');
    if (inside) for (let d = 0; d < 9; d++) L.rect(x - 9 + d*2, y - (big ? 38 : 24) + Math.round(Math.abs(d - 4)*.8), 2, 8, d % 3 ? '#c03a4a' : '#ffd070');   // wearing your curtains
  }
  drawEnding({layer:L, lights:[]}, r.outcome === 'shenanigans' ? '' : r.outcome, 1, {W:W*1.9, gy:gy - 2, wx:206, near:160, door:null, windows:[], seed:hash(r.name || '')}, .4);
  cv.width = W; cv.height = H; cv.getContext('2d').drawImage(L.cv, 0, 0);
  return ok;
}

// the forecast's picture: whoever is coming, under its own sky, standing at the right so the time has the left
export async function portrait(cv, bb, W, H = 132){
  await loadAtlas();
  const boss = !!bb.giant, name = boss ? giantSprite(bb.giant, giantLook(bb.traits)) : foeSprite(bb.band || 'knights'), art = sprite(name);
  if (!art) return false;
  await needSheet(art.s);
  const L = new Layer(W, H), gy = H - 14, k = Math.min(1, (H - 12)/art.h, W*.42/art.w);
  backdrop(L, W, H, Math.round(H*.62), gy, bb.kind);
  L.x.save(); L.x.translate(Math.round(W - Math.max(62, art.w*k/2 + 8)), gy + 5); L.x.scale(k, k);
  const ok = L.spr(name, 0, 0, {flip:true}); L.x.restore();
  cv.width = W; cv.height = H; cv.getContext('2d').drawImage(L.cv, 0, 0);
  return ok;
}
