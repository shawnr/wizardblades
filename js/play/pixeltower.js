// The whole tower in pixel art (?art=pixel): a sky that follows the game clock (js/daylight.js), the hodge-podge tower from js/hodge.js,
// figures jostling behind lit windows, the wizard at the door, minions hauling stone up the
// scaffold, and any band in sight gathering at the foot. Taps and scrolling work as before.
import { VW, cv as mainCanvas, bind } from '../art.js';
import { drawTower as hodgeTower, WARM, Pix, q, hsramp } from '../hodge.js';
import { drawMinion, drawFoe, drawGoose } from '../figures.js';
import { drawPower, powerOf } from '../power.js';
import { KINDS, cam, inset, view, mill, stepMill, setHits } from '../towerart.js';
import { frame, sky as daylight } from './state.js';
import { Layer, tint } from '../pixel.js';
import { step, rgb as css } from '../daylight.js';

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
import { drawDecor, drawDecorLights, decorHeadroom, crowdsLabel, labelNudge, drawPranks } from '../decor.js';

// decor.js draws pranks in the old art's units (a floor about 200 wide); here one art pixel is 1/DS of those
const DS = 4;
function pranks(L, T, ox, oy, ground, arts, t, scroll){
  // pink walls: the floors take on a pink hue but keep their light and shade
  if (arts.has('pink')){
    L.x.save(); L.x.globalCompositeOperation = 'color'; L.x.fillStyle = '#ff6ab8';
    for (const f of T.floors) L.x.fillRect(f.x0 + ox, f.y0 + oy, f.x1 - f.x0, f.y1 - f.y0);
    L.x.restore();
  }
  const geo = T.floors.map(f => ({x0:(f.x0 + ox)*DS, w:(f.x1 - f.x0)*DS, top:(f.y0 + oy)*DS, bot:(f.y1 + oy)*DS}));
  const g = {geo, cx:(T.cx + ox)*DS, ground:(scroll ? T.ground + oy : ground)*DS, W:L.w*DS, tip:{x:(T.roofTip.x + ox)*DS, y:(T.roofTip.y + oy)*DS}};
  const back = mainCanvas;
  bind(L.cv);   // decor.js draws on art.js's context: point it at the layer for a moment
  try {
    const x = L.x; x.save(); x.setTransform(1/DS, 0, 0, 1/DS, 0, 0);
    // the goose is a sprite on the ground with the wizard (see goose() below), so it isn't drawn here
    const flat = new Set([...arts].filter(a => a !== 'goose'));
    if (flat.size) drawPranks(flat, t, g);
    x.restore();
  } finally { bind(back); }
}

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
    towerCanvas = document.createElement('canvas'); towerCanvas.width = built.w; towerCanvas.height = built.h;
    towerCanvas.getContext('2d').putImageData(new ImageData(built.pix.d, built.w, built.h), 0, 0);
    builtKey = key;
  }
  return {built, canvas:towerCanvas};
}

// the sky at this time of day: its colour bands, stars fading out at dawn, the sun or the moon on
// its arc across the part of the screen the tower stands in
export function sky(L, W, H, ground, D, freeW = W){
  const bands = D.sky.map(css), bh = Math.ceil(ground/bands.length);
  bands.forEach((col, i) => {
    L.rect(0, i*bh, W, bh, col);
    if (i) for (let y = i*bh - 2; y < i*bh + 2; y++) for (let x = y & 1; x < W; x += 2) L.rect(x, y, 1, 1, bands[i - 1]);
  });
  L.rect(0, bands.length*bh, W, H, bands[bands.length - 1]);   // more of the horizon below, shown as the land slides down
  let s = 7; const R = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  if (D.stars > .02){
    L.x.globalAlpha = Math.min(1, D.stars);
    for (let i = 0; i < W*H*H/(187*ground); i++){ const x = R()*W, y = R()*H; L.rect(x, y, 1, 1, R() > .85 ? '#fff6c8' : '#8f86c8'); }
    L.x.globalAlpha = 1;
  }
  const orb = sunMoon(D, freeW, ground);
  if (orb && orb.sun){
    L.x.fillStyle = '#fff4c4'; L.x.beginPath(); L.x.arc(orb.x, orb.y, 6, 0, 7); L.x.fill();
    L.x.fillStyle = '#ffffff'; L.x.beginPath(); L.x.arc(orb.x - 1, orb.y - 1, 4, 0, 7); L.x.fill();
  } else if (orb){
    L.x.fillStyle = '#f4ecd0'; L.x.beginPath(); L.x.arc(orb.x, orb.y, 5, 0, 7); L.x.fill();
    L.x.fillStyle = bands[0]; L.x.beginPath(); L.x.arc(orb.x + 2, orb.y - 1, 4, 0, 7); L.x.fill();   // a crescent
  }
}
// where the sun (by day) or the moon (by night) is, in art pixels: low at the edges, high at noon or midnight
export function sunMoon(D, freeW, ground){
  const k = D.sun ?? D.moon; if (k == null) return null;
  return {sun:D.sun != null, x:Math.round(8 + k*(freeW - 16)), y:Math.round(ground*(.7 - .42*Math.sin(k*Math.PI)))};
}
// the hills, the grass and the trees, on their own layer: LAND_TOP art pixels of hill above the
// ground line, then the ground down to the bottom of the screen. It slides down as you climb the tower.
const LAND_TOP = 40;
const FAR = hsramp('#2a2458', 4), NEAR = hsramp('#24403a', 5), GRASS = hsramp('#3a6a3a'), DIRT = hsramp('#7a5a3a', 4), ROCK = hsramp('#6a6478', 4);
const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
function land(L, W, freeW){
  const g = LAND_TOP, H = L.h, p = new Pix(W, H), door = Math.floor(freeW/2) - 6;
  const far = x => Math.round(g - 20 - 9*Math.sin(x/37) - 5*Math.sin(x/11)), near = x => Math.round(g - 7 - 5*Math.sin(x/23 + 1) - 3*Math.sin(x/7));
  for (let x = 0; x < W; x++){
    // a far, hazy range, then a nearer dark hill with its top edge catching the moon
    for (let y = far(x); y < g; y++) p.set(x, y, q(FAR, .55 - (y - far(x))/30, x, y, .5));
    for (let y = near(x); y < g; y++) p.set(x, y, y - near(x) < 1 ? NEAR[3] : q(NEAR, .45 - (y - near(x))/14, x, y, .5));
    // the meadow: lit near the top, darker toward the front, a few tufts and flowers
    for (let y = g; y < H; y++){
      const d = (y - g)/Math.max(1, H - g), pathW = 5 + (y - g)*.45, onPath = Math.abs(x - door - (y - g)*.15) < pathW;
      let c = onPath ? q(DIRT, .6 - d*.4 + (hv(x, y, 3) < .1 ? -.2 : 0), x, y, .4) : q(GRASS, .62 - d*.55 + (hv(x >> 2, y >> 1, 5) - .5)*.18, x, y, .5);
      if (!onPath && y > g + 2 && hv(x, y, 9) < .006) c = hv(x, y, 8) < .5 ? [236, 222, 150] : [210, 160, 220];
      p.set(x, y, c);
    }
    if (hv(x, 0, 4) < .5) p.set(x, g - 1, GRASS[3]);          // grass tufts on the ridge
    if (hv(x, 1, 4) < .2) p.set(x, g - 2, GRASS[2]);
  }
  p.fill(0, g, W, g + 1, (x, y) => GRASS[4]);
  for (let i = 0; i < W/30; i++){            // stones in the grass
    const x = Math.floor(hv(i, 2, 6)*W), y = g + 4 + Math.floor(hv(i, 3, 6)*Math.min(30, H - g - 6)), r = 1 + Math.floor(hv(i, 4, 6)*2);
    if (Math.abs(x - door) < 14) continue;
    p.ellipse(x - r - 1, y - r, x + r + 1, y + 1, ROCK[1]); p.ellipse(x - r, y - r, x + r - 1, y, ROCK[2]); p.set(x - r + 1, y - r + 1, ROCK[3]);
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d').putImageData(new ImageData(p.d, W, H), 0, 0);
  L.x.drawImage(c, 0, 0);
  for (const [x, n] of [[.08, 1], [.2, 3], [.86, 2], [.95, 1]]) L.spr(`tree${n}`, x*freeW, g + 2);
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
  const above = decorHeadroom(decor);
  const maxUp = Math.max(0, T.h - ground - 10 + (above && above + 72));
  cam.y = Math.min(maxUp*perArt, Math.max(0, cam.y + cam.vy*dt)); cam.vy *= .9;
  const scroll = Math.round(cam.y/perArt);
  // the sky moves only with the clock: cached in the static layer (a step every ten game minutes),
  // which bloom also reads. It goes in behind everything else once the land and tower are tinted.
  const D = daylight();
  P.static.cached(`${W}x${H}:${ground}:${freeW}:${step(D.m)}`, L => sky(L, W, H, ground, D, freeW));
  P.bloomK = D.bloom; P.vignette = D.vignette;
  // the hills, grass and trees move with the tower when you climb it
  landLayer.size(W, H - ground + LAND_TOP);
  landLayer.cached(`${W}x${H}:${ground}:${freeW}`, L => land(L, W, freeW));
  if (ground + scroll - LAND_TOP < H) P.layer.blit(landLayer, 0, ground + scroll - LAND_TOP);
  const cx = Math.floor(freeW/2), ox = cx - T.cx, oy = ground - T.ground + scroll;
  P.layer.x.drawImage(canvas, ox, oy);
  // decorations bought in the shop and pranks played by visitors (js/decor.js)
  const trim = {floors:decor.length ? T.floors.map(f => ({...f, x0:f.x0 + ox, x1:f.x1 + ox, y0:f.y0 + oy, y1:f.y1 + oy, windows:f.windows.map(w => ({...w, x:w.x + ox, y:w.y + oy}))})) : [],
    cx, ground:ground + scroll, tip:{x:T.roofTip.x + ox, y:T.roofTip.y + oy}, look:tw.look, m:D.m};
  if (decor.length) drawDecor(P.layer, decor, t, trim);
  const arts = new Set((tw.pranks || []).map(p => p.art).filter(Boolean));
  if (arts.size) pranks(P.layer, T, ox, oy, ground + 1, arts, t, scroll);
  // hit boxes in screen (1600-wide) units, zoom included, so a tap needs no unzooming
  const hits = [], unit = toArt*VW/cssW*Z, hx = zx/k*VW/cssW, hy = zy/k*VW/cssW;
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
      const crew = mill(f.idx*4 + j, Math.min(3, Math.ceil((data.staff || 0)/3)));
      for (const m of crew){ stepMill(m, dt); const fx = Math.round(w.x + ox - w.w/2 + 1 + m.x*(w.w - 2)), fy = Math.round(w.y + oy + w.h/2 - 1);
        P.layer.rect(fx, fy - 4, 2, 4, '#1a1020'); P.layer.rect(fx, fy - 6, 2, 2, m.app ? '#2a1a26' : '#1a1020'); }
      if (data.mess_level >= 3) P.layer.rect(w.x + ox - w.w/2, w.y + oy - w.h/2, w.w, w.h, 'rgba(20,10,30,.55)');
    });
    const K = KINDS[f.kind] || KINDS.hearth, lx = (Math.max(f.x1, ...f.windows.map(w => w.x + 6)) + ox + 22 + labelNudge(decor, T.floors, i))*toArt, ly = ((y0 + y1)/2 - (i === 1 && crowdsLabel(decor) ? 12 : 0))*toArt;
    const label = data.level > 1 ? `Level ${data.level} · ` : '';
    // a big thing standing right of the door takes the ground floor's label's place: that label
    // goes on the grass, on one line, and the next floor's moves up a little to clear its head
    const low = i === 0 && crowdsLabel(decor), gy = (ground + scroll + 11)*toArt, gx = (freeW - 4)*toArt;
    P.post.push((c, ps) => {
      const kk = ps/toArt;   // canvas px per CSS px
      // the labels stay the same size and ride along with the zoom
      c.save(); c.setTransform(kk, 0, 0, kk, zx, zy); c.textAlign = 'left'; c.lineWidth = 3; c.strokeStyle = 'rgba(8,6,24,.8)';
      const sub = `${label}${Math.round(data.staff || 0)} at work${f.kind === tw.affinity ? ' · ✦' : ''}`;
      const NAME = '700 15px Almendra, serif', SUB = '500 12px "Alegreya Sans", sans-serif', say = (s, x, y, font, col) => { c.font = font; c.fillStyle = col; c.strokeText(s, x, y); c.fillText(s, x, y); };
      const subCol = f.kind === tw.affinity ? '#ffd36e' : 'rgba(200,190,240,.85)';
      if (low){ c.textAlign = 'right'; say(sub, gx*Z, gy*Z, SUB, subCol); const w = c.measureText(sub).width; say(K.name, gx*Z - w - 7, gy*Z, NAME, 'rgba(240,232,255,.95)'); }
      else { say(K.name, lx*Z, ly*Z, NAME, 'rgba(240,232,255,.95)'); say(sub, lx*Z, ly*Z + 15, SUB, subCol); }
      c.restore();
    });
  }
  setHits(hits);
  // the wizard waits by the door
  const door = T.floors[0];
  const wizard = !!door && ground + scroll < H + 40;
  const power = powerOf(tw.stats, tw.rules);
  if (wizard) P.lights.push(...drawPower(P.layer, tw.look, door.x0 + ox - 14, ground + 1 + scroll, power, t, {frame:Math.floor(t*1.5) % 2}));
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
    for (let i = 0; i < n; i++){ const side = i % 2 ? 1 : -1, rank = Math.floor(i/2), far = side < 0 ? -20 : freeW + 20, near = cx + side*(inv.solo ? 72 : 40 + rank*12);
      drawFoe(P.layer, inv.foe, far + (near - far)*p*.9, ground + scroll + 4 + (rank % 2)*3, {frame:Math.floor(t*3 + i) % 2, flip:side > 0}); }
  }
  // the time of day: the land, the tower and everyone on it take the light's colour, then the sky
  // goes in behind them, and the sun or moon glows
  tint(P.layer, D.tint);
  if (decor.length) drawDecorLights(P.layer, decor, t, trim, Math.min(1, D.glow));
  P.layer.x.save(); P.layer.x.globalCompositeOperation = 'destination-over'; P.layer.blit(P.static); P.layer.x.restore();
  const orb = sunMoon(D, freeW, ground);
  if (orb) P.lights.push(orb.sun ? {x:orb.x, y:orb.y, r:40, col:[255, 236, 180], a:.35} : {x:orb.x, y:orb.y, r:24, col:[200, 210, 255], a:.18});
  // where the ground line is (screen units, like the hit boxes) and whether the wizard is drawn, for tests
  window.wbTowerScene = {power, ground:hy + (ground + 1 + scroll)*unit, wizard, goose:goose && {...goose, box:gooseState.box}, sky:{phase:D.phase, m:D.m, tint:D.tint, sun:!!(orb && orb.sun), moon:!!(orb && !orb.sun)}};
  return {scrollable:maxUp > 0 || Z > 1};
}
