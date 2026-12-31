// The game: make a wizard, raise a tower, look around the map, use the Notice Board.
// The tower, its battles, the Board and Settings live in js/play/; shared state is in js/play/state.js.
import { stage, coverCamera, c, VW, VH, SCH, OPT, glow, lin, plotOk } from './art.js';
import { store, rpc } from './api.js';
import { TRAITS, STATS, describe } from './traits.js';
import { bench } from './bench.js';
import { cam, replay } from './towerart.js';
import { resetZoom } from './play/pixeltower.js';
import { S, $, frame, esc, until, sky, dateName, dayAt, chronWords } from './play/state.js';
import { loadAtlas, ready as atlasReady, pixelScale } from './pixel.js';
import { mapNow, seaTile, isLand, worldSprite, U as MAP_U } from './pixelmap.js';
import { LIGHT, foeSprite } from './figures.js';
import { drawPixelMaker, partThumb, SKIN_SWATCH, HAIR_SWATCH, SKIN_NAMES, HAIR_NAMES } from './play/pixelmaker.js';
import { loadTower, renderTower, closeCard, closeWiz, openWiz, drawTowerScreen, visit, pixelTower, unfollow } from './play/tower.js';
import { renderBoard, badge } from './play/board.js';
import { renderCouncil } from './play/council.js';
import { renderLibrary } from './play/library.js';
import { doorstep } from './play/doorstep.js';
import { renderSettings } from './play/settings.js';
import { sfx, muteButton } from './sound.js';
import { idle, onWake, keepFresh } from './play/awake.js';
import { scene } from './play/sounds.js';
import { leaveSiege } from './play/siege.js';
import { guard as zoomGuard, unzoom } from './play/nozoom.js';

// The game: make a wizard, raise a tower, look around the map, use the Notice Board.

export const SK = Object.keys(SCH);
let preview = false, look = randomLook();
let placing = false, hoverPt = null, chosen = null;
const heroHit = {box:null, until:0}; 
zoomGuard();

function randomLook(){ const r = a => a[Math.floor(Math.random()*a.length)], n = k => Math.floor(Math.random()*k); return {school:r(SK), hat:r(OPT.hat), beard:r(OPT.beard), robe:r(OPT.robe), staff:r(OPT.staff), skin:n(5), hair:n(5), face:'lit'}; }

// ---------------------------------------------------------------- screens
const SCREENS = ['door', 'offline', 'welcome', 'maker', 'spell', 'tower', 'map', 'board', 'settings', 'library'];
const DRAWN = {maker:'maker', map:'map', tower:'tower'};
const SCENES = ['tower', 'map'];   // these fill the screen between the header and the tab bar
export function show(name){
  // a wizard with no tower yet chooses where it will stand first
  if (name === 'tower' && S.me && !S.me.tower && !S.watching){ startPlacing(); return; }
  // the Tower tab again, while on the tower: zoom back out to the whole tower (your own)
  if (name === 'tower' && S.view === 'tower' && !$('s-tower').classList.contains('hidden')){
    const away = !!S.watching; S.floorIdx = null; cam.y = 0; resetZoom();
    if (away){ S.watching = null; S.tw = null; loadTower().catch(() => {}); }
    renderTower(); return;
  }
  if (name === 'tower' && $('s-tower').classList.contains('hidden')) { if (!S.watching) S.floorIdx = null; cam.y = 0; resetZoom(); }
  if (name !== 'tower') { closeCard(); closeWiz(false); leaveSiege(); }
  for (const s of SCREENS) $('s-' + s).classList.toggle('hidden', s !== name);
  S.view = DRAWN[name] || 'none';
  st.wake();
  $('frame').classList.toggle('hidden', !DRAWN[name]);
  $('nav').classList.toggle('hidden', !S.me);
  document.body.classList.toggle('scene', SCENES.includes(name));
  if (SCENES.includes(name) && (scrollX || scrollY)) scrollTo(0, 0);   // a scene never scrolls; undo any drift so the tab bar is back on screen
  if (SCENES.includes(name)) unzoom();   // nor is it ever zoomed by Safari (js/play/nozoom.js)
  document.body.classList.toggle('tabs', !!S.me);
  document.body.dataset.screen = name;
  $('tw-ctl').classList.toggle('hidden', name !== 'tower');
  if (name === 'map' && S.me && S.me.tower && !placing){ mapCam.x = S.me.tower.x; mapCam.y = S.me.tower.y; }
  for (const b of document.querySelectorAll('#nav button')) b.setAttribute('aria-pressed', b.dataset.go === (name === 'library' ? 'map' : name));
  $('tip').classList.add('hidden');
  if (name === 'board'){ renderBoard(); renderCouncil(); }
  if (name === 'library'){ renderLibrary(); scrollTo(0, 0); }
  if (name === 'settings') renderSettings();
  if (name === 'map') renderMapNote();
  if (name === 'tower') loadTower().catch(err => { $('e-tower').textContent = err.message; });
  else S.watching = null;
  chips(); scene();
}
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));
// the "Wizard Blades" title is the home button: back to your own whole tower, from anywhere in the game.
// Only before you have a wizard does it lead out to the front page (and never off the wizard maker by accident).
export function goHome(e){
  if (!S.me){ if (S.view === 'maker') e.preventDefault(); return; }
  e.preventDefault();
  closeCard(); closeWiz(false); unfollow();
  show('tower');
}
$('home').addEventListener('click', goHome);

// ---------------------------------------------------------------- the canvas

// how each screen frames the 1600x900 world: the map pans and zooms,
// the maker stands its wizard where the page leaves room (makerSpot), the tower draws its own camera
const mapCam = {x:800, y:470, zoom:1};
function camera(cw, ch){
  if (S.view === 'map'){
    const cover = Math.max(cw/VW, ch/VH), contain = Math.min(cw/VW, ch/VH);
    mapCam.zoom = Math.min(3, Math.max(contain/cover, mapCam.zoom));
    const k = coverCamera(cw, ch, mapCam.x, mapCam.y, mapCam.zoom);
    // keep the centre where the clamp put it, so panning never feels stuck
    mapCam.x = (cw/2 - k.ox)/k.s; mapCam.y = (ch/2 - k.oy)/k.s;
    return k;
  }
  return null;
}
// ?art=pixel turns on the new pixel art on this device while it is being built. Screens add their
// pixel draw functions to PIXEL as they are ported (each returns a draw function, or null to use
// the old art for now); until then each screen keeps its old art.
// (the first measurement can come before the canvas knows the screen's pixel ratio, so measure again when that changes)
const pixelMakerDraw = (P, t) => { if (P.k !== spotK) placeWizard(); drawPixelMaker(P, t, look, heroHit, makerSpot); };
pixelMakerDraw.zoom = () => makerSpot.zoom;
// where the maker's wizard stands (feet, in css pixels inside the frame) and how big: the middle of the gap the
// page leaves for it on wide screens (#mk-stage), or the whole strip on a phone. The biggest whole zoom that fits.
let makerSpot = {x:0, y:0, zoom:1}, spotK = 0;
function placeWizard(){
  if (S.view !== 'maker') return;
  spotK = st.k;
  const f = frame.getBoundingClientRect(), g = $('mk-stage').getBoundingClientRect(), wideGap = g.height > 0;
  const [x, top, w, h] = wideGap ? [g.left - f.left + g.width/2, g.top + scrollY - f.top, g.width, g.height] : [f.width/2, 0, f.width, f.height];
  const px = pixelScale(st.k)/st.k, zoom = Math.max(1, Math.min(5, Math.floor(Math.min((h - 4)/(68*px), w/(64*px)))));   // 68 x 64 art px: the wizard, staff, hop and dais
  makerSpot = {x, y:top + Math.min(h - 9*zoom*px, h/2 + 28*zoom*px), zoom};
}
const spotWatch = new ResizeObserver(placeWizard); spotWatch.observe(frame); spotWatch.observe($('mk-stage'));
// the clock's words change width with the date and the hour: the wizard's name takes the room that is left
new ResizeObserver(() => { const w = $('tw-clock').offsetWidth; if (w) frame.style.setProperty('--clock-w', w + 'px'); }).observe($('tw-clock'));
const PIXEL = {tower:pixelTower, map:() => pixelMapDraw, maker:() => pixelMakerDraw};
loadAtlas().then(() => { if (S.view === 'maker') buildMaker(); }).catch(() => {});
const pixelDraw = () => {
  const f = atlasReady() && PIXEL[S.view] ? PIXEL[S.view]() : null;
  if (f) S.nowT = performance.now()/1000;   // the old draw() keeps this clock; the pixel path skips draw()
  return f;
};
const st = stage($('cv'), frame, draw, {pixel:pixelDraw, fps:() => idle() ? 30 : 60, idle:() => S.view === 'none', bloom:() => S.view === 'map' ? .35 : 1, camera, backdrop:() => S.view === 'map' ? '#0a1430' : '#0b0920'});
window.wbStage = st;   // tests use st.toScreen to click on world spots
function draw(t, dt){
  S.nowT = t;
  if (S.view === 'maker') drawMaker();
  else if (S.view === 'map') drawMap();
  else if (S.view === 'tower') drawTowerScreen(t, dt);
  else { c.fillStyle = '#0b0920'; c.fillRect(0, 0, VW, VH); }
}
// until the pixel art has loaded, the maker is just its dusk
function drawMaker(){ c.fillStyle = lin(0, 0, 0, VH, ['#140f34', '#0b0920']); c.fillRect(0, 0, VW, VH); }
function towers(){ return (S.world && S.world.towers) || []; }
const works = () => (S.world && S.world.public) || [];   // the public works standing on the Map
// how far apart towers stand comes from the server (wb.config plot_gap), which checks the same
// is this point on a public work? (its drawing fills the patch kept for it)
const workAt = p => works().find(w => Math.abs(w.x - p.x) < 92 && p.y > w.y - 70 && p.y < w.y + 56);
const heldAt = (x, y) => (S.world && S.world.held || []).some(h => Math.hypot(h.x - x, h.y - y) < h.r);   // kept for everyone (wb.config held_spots)
function plotFree(x, y){ const gap = S.world ? S.world.plot_gap : Infinity; return plotOk(x, y) && !heldAt(x, y) && !towers().some(p => Math.hypot(p.x - x, p.y - y) < gap); }
// until the pixel art has loaded, the map is just sea
function drawMap(){ c.fillStyle = '#0a1430'; c.fillRect(0, 0, VW, VH); }
// what sits on top of the island, in world units: names, the
// bands' dashed lines, and the placement rings. The pixel map paints towers and foes itself.
function mapMarks(P, t, foes = []){
  const T = towers();
  if (placing){
    for (const h of S.world && S.world.held || []){ c.strokeStyle = 'rgba(255,211,110,.7)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.arc(h.x, h.y, h.r, 0, 7); c.stroke(); c.setLineDash([]); }
    for (const p of T){ c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.ellipse(p.x, p.y, 60, 20, 0, 0, 7); c.stroke(); c.setLineDash([]); }
  }
  [...T].sort((a, b) => a.y - b.y).forEach(p => {
    c.font = '600 20px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,8,30,.7)'; c.strokeText(p.name, p.x, p.y + 32, 220);
    c.fillStyle = p.you ? '#ffd36e' : 'rgba(240,232,255,.92)'; c.fillText(p.name, p.x, p.y + 32, 220);
  });
  // bands on the move: a little knot of trouble beside the towers it is after
  if (!placing && S.world && S.world.attacks) for (const a of foes){
    const hx = a.x - 80, hy = a.y + 30;
    c.save(); c.strokeStyle = 'rgba(255,140,110,.45)'; c.lineWidth = 2; c.setLineDash([5, 7]); c.lineDashOffset = -(t*20 % 12);
    for (const g of a.targets){ c.beginPath(); c.moveTo(hx, hy - 10); c.lineTo(g.x, g.y - 10); c.stroke(); }
    c.restore();
  }
  if (placing){
    const ring = (x, y, ok, strong) => { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = ok ? `rgba(166,242,138,${strong ? .9 : .55})` : 'rgba(255,120,110,.6)'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 60, 20, 0, 0, 7); c.stroke(); glow(x, y, 50, ok ? '#a6f28a' : '#ff7a6a', .15); c.restore(); };
    if (hoverPt) ring(hoverPt.x, hoverPt.y, plotFree(hoverPt.x, hoverPt.y), false);
    if (chosen){ ring(chosen.x, chosen.y, true, true); worldSprite(c, 'scaffold', chosen.x, chosen.y + 6, P.cam); glow(chosen.x, chosen.y - 40, 34, SCH[S.me.look.school].light, .3 + .1*Math.sin(t*2)); }
  }
}
// the map in pixel art: the island picture under the map camera, soft lights for lit towers and
// bands, pixel foes, then the smooth marks (names, rings) on top at full resolution
function pixelMapDraw(P, t){
  const k = P.cam, D = sky(), pic = mapNow(towers(), D.turn, works());
  P.vignette = Math.min(.4, D.vignette); P.bloomK = 0;
  P.under.push(cv => {
    cv.setTransform(1, 0, 0, 1, 0, 0); cv.fillStyle = '#0a1430'; cv.fillRect(0, 0, cv.canvas.width, cv.canvas.height);
    cv.imageSmoothingEnabled = false;
    { const pat = cv.createPattern(seaTile(), 'repeat'); cv.setTransform(k.s*MAP_U, 0, 0, k.s*MAP_U, k.ox, k.oy); const u = k.s*MAP_U; cv.fillStyle = pat; cv.fillRect(-k.ox/u, -k.oy/u, cv.canvas.width/u, cv.canvas.height/u); }
    cv.imageSmoothingEnabled = false; cv.setTransform(k.s*MAP_U, 0, 0, k.s*MAP_U, k.ox, k.oy); cv.drawImage(pic.canvas, 0, 0);
    cv.setTransform(1, 0, 0, 1, 0, 0);
    // the time of day (js/daylight.js) lies over the whole island and the sea around it
    if (D.tint.some(v => v < 255)){ cv.globalCompositeOperation = 'multiply'; cv.fillStyle = `rgb(${D.tint})`; cv.fillRect(0, 0, cv.canvas.width, cv.canvas.height); cv.globalCompositeOperation = 'source-over'; }
  });
  // lights in art pixels of the stage layer: world point -> canvas pixel -> art pixel
  const light = (x, y, r, col, a) => P.lights.push({x:(k.ox + x*k.s)/P.scale - .5, y:(k.oy + y*k.s)/P.scale - .5, r:r*k.s/P.scale, col, a});
  // a stronger wizard's tower glows wider and brighter (its tier, from the server)
  const tierOf = new Map(towers().map(x => [x.id, x.tier || 0]));
  for (const m of pic.marks){
    const k2 = tierOf.get(m.id) || 0;
    light(m.x, m.y - 20, (m.you ? 70 : 40) + k2*12, m.you ? [255, 211, 110] : LIGHT[m.school] || [255, 200, 140], ((m.you ? .22 : .1) + k2*.03)*(.5 + .5*D.glow));
    if (k2 >= 2) light(m.x, m.y - 46, 18 + k2*4, LIGHT[m.school] || [255, 200, 140], (.06 + k2*.03)*(.6 + .4*Math.sin(t*1.5 + m.x)));
  }
  // a band waits on open grass near its mark: the first place that hides no tower and no name
  const boxes = pic.marks.map(m => [m.x - 34, m.top - 10, m.x + 34, m.y + 8]).concat(towers().map(p => [p.x - p.name.length*5 - 4, p.y + 12, p.x + p.name.length*5 + 4, p.y + 40]), (pic.sights || []).map(([x, y]) => [x - 34, y - 40, x + 34, y + 16]));
  const taken = [], foes = !placing && S.world && S.world.attacks ? S.world.attacks.map(a => {
    const w = a.solo ? 76 : 62, h = a.solo ? 122 : 62; let best = null, bs = 1e9;
    for (const dx of [-80, 80, -120, 120, -160, 160, 0]) for (const dy of [30, 0, 70, -40, 110, 160]){ const X = a.x + dx, Y = a.y + dy, hit = [...boxes, ...taken].reduce((t, b) => t + Math.max(0, Math.min(X + w, b[2]) - Math.max(X - w, b[0]))*Math.max(0, Math.min(Y + 10, b[3]) - Math.max(Y - h, b[1])), 0), score = hit + Math.hypot(dx, dy)*2 + (isLand(X - 60, Y) && isLand(X + 60, Y) ? 0 : 9e4); if (score < bs){ bs = score; best = [X, Y]; } }
    taken.push([best[0] - w, best[1] - h, best[0] + w, best[1] + 10]); return {...a, x:best[0] + 80, y:best[1] - 30}; }) : [];
  for (const a of foes) light(a.x - 80, a.y + 20, 60, a.you ? [255, 122, 106] : [255, 176, 112], .16 + .06*Math.sin(t*3));
  P.post.push(cv => {
    for (const a of foes) for (let i = 0; i < (a.solo ? 1 : 3); i++)
      worldSprite(cv, foeSprite(a.foe, i, Math.floor(t*3 + i)), a.x - 108 + i*28, a.y + 34 + (i % 2)*6, k, {scale:.5});
    cv.setTransform(k.s, 0, 0, k.s, k.ox, k.oy);
    if (!placing) for (const w of works()){ c.font = '600 20px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,8,30,.7)'; c.strokeText('The Island Library', w.x, w.y + 72); c.fillStyle = '#c9f0ff'; c.fillText('The Island Library', w.x, w.y + 72); }
    mapMarks(P, t, foes);
    cv.setTransform(1, 0, 0, 1, 0, 0);
  });
  window.wbMap = {season:D.turn.key, turn:D.turn.k, tiers:Object.fromEntries(tierOf), marks:pic.marks, works:pic.works, land:isLand, bands:foes, sky:{phase:D.phase, m:D.m, tint:D.tint}};
}
frame.addEventListener('pointermove', e => {
  const p = st.toWorld(e); hoverPt = p;
  if (S.view !== 'map') return;
  let best = null, bd = 50; for (const tw of towers()){ const d = Math.hypot(tw.x - p.x, tw.y - 25 - p.y); if (d < bd){ bd = d; best = tw; } }
  const tip = $('tip');
  const wk = !best && !placing && workAt(p);
  if (!best && !wk){ tip.classList.add('hidden'); return; }
  const fr = frame.getBoundingClientRect(), sp = st.toScreen((best || wk).x, (best || wk).y - 60);
  tip.classList.remove('hidden'); tip.style.left = (sp.x - fr.left) + 'px'; tip.style.top = (sp.y - fr.top) + 'px';
  tip.textContent = wk ? 'The Island Library · come in' : `${best.name}${best.title ? ' ' + best.title : ''} · ${SCH[best.look.school].name} school`;
});
frame.addEventListener('pointerleave', () => { hoverPt = null; $('tip').classList.add('hidden'); });
// the map: drag to pan, pinch or scroll to zoom, tap to choose
const touches = new Map(); let mapDrag = null;
frame.addEventListener('pointerdown', e => {
  if (S.view !== 'map') return;
  touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
  mapDrag = {moved:0, pinch:touches.size === 2 ? dist() : 0};
  frame.setPointerCapture?.(e.pointerId);
});
const dist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
frame.addEventListener('pointermove', e => {
  if (S.view !== 'map' || !mapDrag || !touches.has(e.pointerId)) return;
  const prev = touches.get(e.pointerId), dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
  const s = st.toWorld({clientX:1, clientY:0}).x - st.toWorld({clientX:0, clientY:0}).x;   // world units per CSS pixel
  if (touches.size === 2){ const d = dist(); if (mapDrag.pinch) mapCam.zoom *= d/mapDrag.pinch; mapDrag.pinch = d; mapDrag.moved += 99; return; }
  mapDrag.moved += Math.abs(dx) + Math.abs(dy);
  if (mapDrag.moved > 8){ mapCam.x -= dx*s; mapCam.y -= dy*s; }
});
const endTouch = e => { touches.delete(e.pointerId); if (!touches.size) setTimeout(() => { mapDrag = null; }, 0); };
frame.addEventListener('pointercancel', endTouch);
frame.addEventListener('wheel', e => { if (S.view === 'map'){ e.preventDefault(); mapCam.zoom *= Math.exp(-e.deltaY*.0015); } }, {passive:false});
frame.addEventListener('pointerup', e => {
  const tap = S.view !== 'map' || (mapDrag && mapDrag.moved <= 8);
  if (S.view === 'map') endTouch(e);
  if (!tap || S.view !== 'map') return;
  const p = st.toWorld(e);
  if (S.view === 'map' && placing){
    if (plotFree(p.x, p.y)){ chosen = {x:Math.round(p.x), y:Math.round(p.y)}; $('place-btn').classList.remove('hidden'); $('e-place').textContent = ''; }
    else $('e-place').textContent = heldAt(p.x, p.y) ? 'That patch is being kept for everyone. Pick a spot outside the gold ring.' : plotOk(p.x, p.y) ? 'Too close to a neighbour. Everyone needs a little garden.' : 'That spot is in the sea or the mountains.';
    return;
  }
  if (S.view === 'map' && S.world){
    let best = null, bd = 60; for (const tw2 of towers()){ const d = Math.hypot(tw2.x - p.x, tw2.y - 25 - p.y); if (d < bd){ bd = d; best = tw2; } }
    if (best){ visit(best.you ? null : best.id); return; }
    if (workAt(p)) show('library');
  }
});
// tap your wizard for a little surprise
frame.addEventListener('pointerdown', e => {
  if (S.view !== 'maker') return;
  const p = st.toWorld(e);
  const b = heroHit.box;
  if (b && p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h){
    heroHit.until = S.nowT + 1.4;
  }
});

// ---------------------------------------------------------------- chips
export function chips(){
  const L = $('chipL'), R = $('chipR');
  if (S.view === 'maker'){ L.textContent = 'Tap your wizard'; R.textContent = ''; return; }
  if (!S.me || !S.world){ L.textContent = ''; R.textContent = ''; return; }
  // on the tower the name is a button that opens the wizard's character sheet
  const tap = S.view === 'tower' && !!S.tw; L.classList.toggle('tap', tap);
  if (tap){ L.setAttribute('role', 'button'); L.tabIndex = 0; L.setAttribute('aria-label', `${S.tw.name}: open the character sheet`); }
  else { L.removeAttribute('role'); L.removeAttribute('tabindex'); L.removeAttribute('aria-label'); }
  if (S.view === 'tower'){ L.innerHTML = S.tw ? `${esc(S.tw.name + (S.tw.title ? ' ' + S.tw.title : ''))} · <i>${SCH[S.tw.look.school].name}</i> <span class="more" aria-hidden="true">›</span>` : ''; R.innerHTML = S.tw && !S.tw.you ? 'Visiting' : ''; return; }
  // count the towers standing, the same number the map's caption gives (a wizard who has not placed a plot is not on the map)
  const n = S.world.towers.length;
  L.innerHTML = S.view === 'map' ? `<i>${n}</i> ${n === 1 ? 'wizard' : 'wizards'} on the map` : `${esc(S.me.name + (S.me.title ? ' ' + S.me.title : ''))} · <i>${SCH[S.me.look.school].name}</i>`;
  R.textContent = '';
}
setInterval(chips, 20000);

// ---------------------------------------------------------------- the chronicle line on the tower
let ci = 0;

function chronTick(){
  if (!S.world || !S.world.chronicle.length) return;
  const e = S.world.chronicle[ci % S.world.chronicle.length]; ci++;
  for (const el of [$('tower-chron')]){ el.innerHTML = ''; const b = document.createElement('b'); b.textContent = 'The Chronicle, ' + dateName(dayAt(e.at)) + '. '; el.append(b, ...chronWords(e)); }
}
setInterval(chronTick, 9000);

// ---------------------------------------------------------------- the maker
// a choice's short name on its button ("Long" under Beard); its full name is what screen readers hear
const shortName = n => n.replace(/^No .*/, 'None').replace(/ (hat|beard|robe|staff)$/, '');
function buildMaker(){
  // redrawing replaces the buttons, so a keyboard player keeps their place
  const on = document.activeElement, held = on && on.closest && on.closest('.grp') && [on.closest('.grp'), [...on.closest('.grp').querySelectorAll('button')].indexOf(on)];
  const group = (id, key, vals, make) => {
    const g = $(id); g.querySelectorAll('button').forEach(b => b.remove());
    vals.forEach((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', look[key] === v);
      make(b, v, i); b.onclick = () => { look[key] = v; buildMaker(); }; g.appendChild(b); });
  };
  const tile = (key, name, tip) => (b, v) => {
    b.className = 'tile'; b.setAttribute('aria-label', name(v)); b.title = tip(v);
    const th = partThumb(key, v, look), s = document.createElement('span'); s.textContent = shortName(name(v)); if (th) b.append(th); b.append(s);
  };
  group('g-school', 'school', SK, (b, v) => {
    const o = document.createElement('i'), s = document.createElement('span'), C = SCH[v];
    b.className = 'tile'; b.setAttribute('aria-label', C.name); b.title = TRAITS.school[v].good; s.textContent = C.name;
    o.className = 'orb'; o.style.background = `radial-gradient(circle at 60% 35%, ${C.light}, ${C.mid} 55%, ${C.deep})`; o.style.setProperty('--c', C.mid); b.append(o, s);
  });
  for (const key of ['hat', 'beard', 'robe', 'staff']) group('g-' + key, key, OPT[key], tile(key, v => TRAITS[key][v].name, v => TRAITS[key][v].good));
  // the face: lit by default, or shadowed under the hat with glowing eyes
  look.face = look.face || 'lit';
  const FACE = {lit:'Plain', shadow:'Shadow'}, face = tile('face', v => FACE[v], v => v === 'lit' ? 'A face like anyone\'s' : 'Two glowing eyes under the hat');
  group('g-face', 'face', Object.keys(FACE), (b, v) => { b.dataset.face = v; face(b, v); });
  // body and hair colours: swatches, with the picked one named beside the heading
  for (const [id, key, label, cols, names] of [['g-body', 'skin', 'Body', SKIN_SWATCH, SKIN_NAMES], ['g-hair', 'hair', 'Hair', HAIR_SWATCH, HAIR_NAMES]]){
    group(id, key, cols.map((_, i) => i), (b, v) => {
      b.className = 'dot'; b.dataset[key] = v; b.title = names[v]; b.setAttribute('aria-label', `${label}: ${names[v]}`);
      b.style.setProperty('--c', cols[v]); b.append(document.createElement('i'));
    });
    $(id).querySelector('h3 span').textContent = names[look[key]];
  }
  if (held){ const b = held[0].querySelectorAll('button')[held[1]]; if (b) b.focus({preventScroll:true}); }
  renderSheet();
}

// ---------------------------------------------------------------- titles: rolled, never typed
let rolled = {title:'', hold:null};
const PREVIEW_TITLES = ['the Damp', 'the Mildly Alarming', 'of the Third Teapot', 'the Kettle-Watcher', 'the Unhurried', 'of the Leaky Roof', 'the Moth-Charmer', 'the Occasionally Correct'];
async function rollTitle(){
  const btn = $('roll'); btn.disabled = true; $('e-make').textContent = '';
  try {
    if (preview){ const pool = PREVIEW_TITLES.filter(t => t !== rolled.title); rolled = {title:pool[Math.floor(Math.random()*pool.length)], hold:null}; }
    else rolled = await rpc('wb_roll_title', {card:store.card, hold:rolled.hold});
    $('title-out').textContent = rolled.title; renderSheet();
  } catch (err){ $('e-make').textContent = err.message; }
  btn.disabled = false;
}
$('roll').onclick = rollTitle;

// ---------------------------------------------------------------- the character sheet
let lastLook = null;
function renderSheet(){
  const P = SCH[look.school], d = describe(look, $('name-in').value.trim(), P.name, rolled.title);
  const sh = $('sheet'); sh.style.setProperty('--hue', P.light);
  $('sh-school').textContent = `${P.name} school · ${d.best ? 'strongest in ' + d.best : 'a bit of everything'}`;
  $('sh-title').textContent = d.title;
  $('sh-prose').textContent = d.prose;
  const dl = $('sh-stats'); dl.innerHTML = '';
  for (const [k, label, what] of STATS){
    const dt = document.createElement('dt'); dt.textContent = label; dt.title = what;
    const dd = document.createElement('dd'); dd.className = 'pips'; dd.setAttribute('aria-label', `${label} starts at ${d.stats[k]}`);
    for (let i = 0; i < 7; i++){ const pip = document.createElement('i'); if (i < d.stats[k]) pip.className = 'on'; dd.appendChild(pip); }
    const n = document.createElement('dd'); n.className = 'n'; n.textContent = d.stats[k];
    dl.append(dt, dd, n);
  }
  const list = (id, items) => { const ul = $(id); ul.innerHTML = '';
    for (const it of items){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = it.from + ': '; li.append(b, it.text);
      if (lastLook && lastLook[it.part] !== look[it.part]) li.className = 'new'; ul.appendChild(li); } };
  list('sh-good', d.strengths); list('sh-bad', d.quirks);
  lastLook = {...look};
}
$('name-in').addEventListener('input', () => { if (S.view === 'maker') renderSheet(); });
// on a phone the form starts out of sight under the choices, so until there is a name the gold button leads to it
let fieldsSeen = false;
function becomeLabel(){ $('become').textContent = !fieldsSeen && !$('name-in').value.trim() ? 'Name your wizard' : 'Become this wizard'; }
new IntersectionObserver(l => { fieldsSeen = l[l.length - 1].isIntersecting; becomeLabel(); }, {rootMargin:'0px 0px -90px'}).observe($('name-in'));
$('become').addEventListener('click', e => {
  if (fieldsSeen || $('name-in').value.trim()) return;
  e.preventDefault(); $('name-in').focus({preventScroll:true}); document.querySelector('.mk-fields').scrollIntoView({block:'start'});
});
$('rnd').onclick = () => { look = {...randomLook(), face:look.face || 'lit'}; buildMaker(); };
doorstep($('s-welcome'));
$('go-make').onclick = () => { buildMaker(); show('maker'); if (!rolled.title) rollTitle(); scrollTo(0, 0); if ($('mk-stage').offsetHeight) $('name-in').focus(); };   // on a phone the keyboard would hide the wizard
$('f-make').onsubmit = async e => {
  e.preventDefault(); const btn = e.submitter; btn.disabled = true; $('e-make').textContent = '';
  try {
    const r = await rpc('wb_join', {card:store.card, name:$('name-in').value, look, hold:rolled.hold, early:store.early || null, email:$('make-mail').value}); rolled = {title:'', hold:null};
    store.spell = r.spell; await loadMe(); await refresh(); sfx('floor_built'); showSpell(r.spell);
  } catch (err){ $('e-make').textContent = err.message; }
  btn.disabled = false;
};

// ---------------------------------------------------------------- the spell
function showSpell(sp){ $('spell-out').textContent = sp; $('wrote').checked = false; $('go-place').disabled = true; show('spell'); }
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('spell-out').textContent); $('copied').textContent = 'Copied. Now put it somewhere safe.'; } catch { $('copied').textContent = 'Copy did not work here. Select the words and copy them yourself.'; } };
$('wrote').onchange = () => $('go-place').disabled = !$('wrote').checked;
$('go-place').onclick = () => { S.me && S.me.tower ? show('tower') : startPlacing(); };

// ---------------------------------------------------------------- returning
$('f-return').onsubmit = async e => {
  e.preventDefault(); $('e-return').className = 'err'; $('e-return').textContent = '';
  store.spell = $('spell-in').value;
  try { await loadMe(); enter(); } catch (err){ store.spell = null; $('e-return').textContent = err.message; }
};
$('f-lost').onsubmit = async e => {
  e.preventDefault();
  try { await rpc('wb_lost_spell', {email:$('lost-in').value}); $('e-lost').textContent = 'If that address belongs to a confirmed wizard, a crow is on its way. Check your inbox (and the spam folder, where crows sometimes nap).'; }
  catch (err){ $('e-lost').textContent = err.message; }
};

// no crow on file: the distress beacon reaches the founder
$('f-beacon').onsubmit = async e => {
  e.preventDefault();
  try { await rpc('wb_plea', {name:$('beacon-name').value, note:$('beacon-note').value}); $('e-beacon').textContent = 'The beacon blazes on the hilltop. The founder has been summoned, and will find you with new words.'; e.target.reset(); }
  catch (err){ $('e-beacon').textContent = err.message; }
};

// ---------------------------------------------------------------- placing the tower
function renderMapNote(){
  $('place-btn').classList.toggle('hidden', !(placing && chosen));
  $('map-note').textContent = placing
    ? 'Choose where your tower will stand. Click an open spot on the island. Each tower keeps a garden around it, and once raised, a tower does not move.'
    : (S.world ? `${S.world.towers.length} ${S.world.towers.length === 1 ? 'tower' : 'towers'} on the map. Tap one to look inside.${works().length ? ' The library is by the mountains, and everyone may walk in.' : ''}` : '')
      + (S.world && S.world.attacks && S.world.attacks.length ? ` ${S.world.attacks.length === 1 ? 'A band of marauders is' : `${S.world.attacks.length} bands of marauders are`} on the move.` : '')
      + (S.world && S.world.bigbad ? (new Date(S.world.bigbad.arrives_at) <= Date.now() ? ` The Big Bad, ${S.world.bigbad.name}, is here. Every tower is in the fight.` : ` The Big Bad, ${S.world.bigbad.name}, comes in ${until(S.world.bigbad.arrives_at)}.`) : '');
}
function startPlacing(){ placing = !(S.me && S.me.tower); chosen = null; show('map'); }
$('place-btn').onclick = async () => {
  if (!chosen) return; $('place-btn').disabled = true;
  let placed = false;
  try { await rpc('wb_place', {spell:store.spell, x:chosen.x, y:chosen.y}); placed = true; placing = false; chosen = null; await loadMe(); await refresh(); sfx('floor_built'); show('tower'); }
  // rooted, but the next look failed: go to the tower anyway, the polls catch up
  catch (err){ if (placed) show('tower'); else $('e-place').textContent = err.message; }
  $('place-btn').disabled = false;
};

// ---------------------------------------------------------------- data
export async function loadMe(){ S.me = await rpc('wb_me', {spell:store.spell}); }
export async function refresh(){
  if (!store.spell) return;
  S.world = await rpc('wb_world', {spell:store.spell});
  S.clockSkew = Date.parse(S.world.now) - Date.now();
  if (S.me){ const mine = S.world.towers.find(t => t.you); if (mine) S.me.tower = {x:mine.x, y:mine.y}; }
  chips(); badge(); renderCouncil();
  if (document.body.dataset.screen === 'library') renderLibrary();
  if (S.view === 'map') renderMapNote();
  if (!$('s-board').classList.contains('hidden') && document.activeElement?.closest('#f-post') == null) renderBoard();
  if (!$('tower-chron').textContent) chronTick();
}
// one look at the world at a time, and on the tower screen (which only needs the badge and the chronicle) half as often
let worldBusy = false, worldTicks = 0;
function lookAround(){
  if (!S.me || document.hidden || worldBusy) return;
  worldBusy = true; refresh().catch(() => {}).finally(() => { worldBusy = false; });
}
// (and every two minutes while nobody is there)
setInterval(() => { if (worldTicks++ % (idle() ? 4 : S.view === 'tower' ? 2 : 1) === 0) lookAround(); }, 30000);
onWake(lookAround);
// a new version of the game: an old tab nobody is using reloads itself, but never in the middle of a
// battle, a replay or some writing, nor on a screen that would be lost (the maker, the Spell of Return)
const writing = () => ['h-in', 'b-in', 'ch-say'].some(id => $(id).value.trim()) ||   // a notice or a word in the siege chat, even folded away
  [...document.querySelectorAll('input, textarea')].some(x => x.offsetParent && !['checkbox', 'radio', 'range'].includes(x.type) && x.value);
keepFresh(() => S.me && ['tower', 'map', 'board', 'settings', 'library'].includes(document.body.dataset.screen) && !placing && !S.siege && !replay.r && !writing());

async function enter(){ await refresh(); if (S.me.tower) show('tower'); else startPlacing(); benchCheck(); }
// the founder's bench: after a drill, look again at the world and the tower on screen
export const benchCheck = bench({onChange: async () => { await refresh(); if (!$('s-tower').classList.contains('hidden')) await loadTower(); }});

(async function init(){
  const q = new URLSearchParams(location.search);
  if (q.get('db')) store.env = q.get('db');
  // ?preview=maker shows the wizard maker without a database, for design reviews
  if (q.get('preview') === 'maker' || window.WB_PREVIEW === 'maker'){ preview = true; buildMaker(); show('maker'); rollTitle(); $('f-make').onsubmit = e => { e.preventDefault(); $('e-make').textContent = 'Preview only. The real maker is behind the card gate.'; }; return; }
  if (q.get('rekey')){
    try { const r = await rpc('wb_rekey', {token:q.get('rekey')}); store.spell = r.spell; await loadMe(); await refresh(); history.replaceState(null, '', location.pathname); showSpell(r.spell); return; }
    catch (err){ alertMsg(err.message); }
  }
  if (store.spell){
    try { await loadMe(); await enter(); return; }
    catch (err){
      // no connection: don't offer to make a new wizard, wait for the crows instead
      if (err.offline){ show('offline'); return; }
      if (/no door/.test(err.message)) store.spell = null;
      // a busy or resting door is not a stranger's door: wait and try again
      else { $('e-offline').textContent = err.message; show('offline'); return; }
    }
  }
  show(store.cfg ? 'welcome' : 'door');
})();
async function retry(){
  if ($('s-offline').classList.contains('hidden')) return;
  $('e-offline').textContent = '';
  try { await loadMe(); await enter(); }
  catch (err){
    if (err.offline){ $('e-offline').textContent = 'Still no crows. Try again in a little while.'; return; }
    if (/no door/.test(err.message)) store.spell = null;
    else { $('e-offline').textContent = err.message; return; }
    show(store.cfg ? 'welcome' : 'door');
  }
}
// a spell that stops working while the page is open (a new spell from a lost-spell crow, Start over on
// another device): stop asking with it, or the old tab's polls would lock the whole house out
addEventListener('wb:denied', e => {
  if (!S.me) return;
  S.me = null;
  if (/no door/.test(e.detail)){ store.spell = null; $('e-return').textContent = e.detail; show(store.cfg ? 'welcome' : 'door'); }
  else { $('e-offline').textContent = e.detail; show('offline'); }
});
$('go-retry').onclick = retry;
addEventListener('online', retry);
function alertMsg(m){ $('e-return').textContent = m; }

// the name on the tower scene opens the character sheet
$('chipL').addEventListener('click', () => { if ($('chipL').classList.contains('tap')) openWiz(); });
$('chipL').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && $('chipL').classList.contains('tap')){ e.preventDefault(); openWiz(); } });

// the speaker in the top bar mutes everything
muteButton($('snd'));
