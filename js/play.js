// The game: make a wizard, raise a tower, look around the map, use the Notice Board.
import { stage, coverCamera, c, VW, VH, reduce, SCH, OPT, glow, lin, hexA, wizard, scaffold, miniScaffold, miniTower, mapBase, plotOk, dusk, fireflies, foreground, stepParts, spawn, parts, goose } from './art.js';
import { store, rpc } from './api.js';
import { TRAITS, STATS, describe } from './traits.js';
import { bench } from './bench.js';
import { KINDS, drawTower, drawFloor, hits, cam, inset, view as towerView, foeFigure, replay, REPLAY_SECONDS, follow } from './towerart.js';

const $ = id => document.getElementById(id);
const SK = Object.keys(SCH);
let preview = false, me = null, world = null, look = randomLook(), view = 'none', clockSkew = 0;
let placing = false, hoverPt = null, chosen = null;
const heroHit = {box:null, until:0}; let nowT = 0;

function randomLook(){ const r = a => a[Math.floor(Math.random()*a.length)]; return {school:r(SK), hat:r(OPT.hat), beard:r(OPT.beard), robe:r(OPT.robe), staff:r(OPT.staff)}; }

// ---------------------------------------------------------------- screens
const SCREENS = ['door', 'offline', 'welcome', 'maker', 'spell', 'plot', 'tower', 'map', 'board', 'settings'];
const DRAWN = {maker:'maker', plot:'plot', map:'map', tower:'tower'};
const SCENES = ['plot', 'tower', 'map'];   // these fill the screen between the header and the tab bar
function show(name){
  // once the towers are open, "your plot" is your tower
  if (name === 'plot' && world && world.towers_open && me && me.tower) name = 'tower';
  // the Tower tab again, while on the tower: zoom back out to the whole tower (your own)
  if (name === 'tower' && view === 'tower' && !$('s-tower').classList.contains('hidden')){
    const away = !!watching; floorIdx = null; cam.y = 0;
    if (away){ watching = null; tw = null; loadTower().catch(() => {}); }
    renderTower(); return;
  }
  if (name === 'tower' && $('s-tower').classList.contains('hidden')) { if (!watching) floorIdx = null; cam.y = 0; }
  if (name !== 'tower') closeCard();
  for (const s of SCREENS) $('s-' + s).classList.toggle('hidden', s !== name);
  view = DRAWN[name] || 'none';
  st.wake();
  $('frame').classList.toggle('hidden', !DRAWN[name]);
  $('nav').classList.toggle('hidden', !me);
  document.body.classList.toggle('scene', SCENES.includes(name));
  document.body.classList.toggle('tabs', !!me);
  document.body.dataset.screen = name;
  $('tw-ctl').classList.toggle('hidden', name !== 'tower');
  if (name === 'map' && me && me.tower && !placing){ mapCam.x = me.tower.x; mapCam.y = me.tower.y; }
  $('sheet').classList.toggle('hidden', name !== 'maker');
  for (const b of document.querySelectorAll('#nav button')) b.setAttribute('aria-pressed', b.dataset.go === name);
  $('tip').classList.add('hidden'); parts.length = 0;
  if (name === 'board') renderBoard();
  if (name === 'settings') renderSettings();
  if (name === 'map') renderMapNote();
  if (name === 'tower') loadTower().catch(err => { $('e-tower').textContent = err.message; });
  else watching = null;
  if (name === 'plot' || name === 'tower') for (const b of document.querySelectorAll('#nav [data-go=plot]')) b.setAttribute('aria-pressed', 'true');
  chips();
}
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));

// ---------------------------------------------------------------- the canvas
const frame = $('frame');
// how each screen frames the 1600x900 world: the map pans and zooms, the plot and the maker
// keep their subject in the middle of a tall phone screen, the tower draws its own camera
const mapCam = {x:800, y:470, zoom:1};
function camera(cw, ch){
  if (view === 'map'){
    const cover = Math.max(cw/VW, ch/VH), contain = Math.min(cw/VW, ch/VH);
    mapCam.zoom = Math.min(3, Math.max(contain/cover, mapCam.zoom));
    const k = coverCamera(cw, ch, mapCam.x, mapCam.y, mapCam.zoom);
    // keep the centre where the clamp put it, so panning never feels stuck
    mapCam.x = (cw/2 - k.ox)/k.s; mapCam.y = (ch/2 - k.oy)/k.s;
    return k;
  }
  if (view === 'plot') return coverCamera(cw, ch, 760, 700);
  if (view === 'maker' && !sheetOver) return coverCamera(cw, ch, 800, 600);
  return null;
}
const st = stage($('cv'), frame, draw, {idle:() => view === 'none', bloom:() => view === 'map' ? .35 : 1, camera, backdrop:() => view === 'map' ? '#0a1430' : '#0b0920'});
window.wbStage = st;   // tests use st.toScreen to click on world spots
function draw(t, dt){
  nowT = t;
  if (view === 'maker') drawMaker(t, dt);
  else if (view === 'plot') drawPlot(t, dt);
  else if (view === 'map') drawMap(t, dt);
  else if (view === 'tower') drawTowerScreen(t, dt);
  else { c.fillStyle = '#0b0920'; c.fillRect(0, 0, VW, VH); }
}
function drawMaker(t, dt){
  c.fillStyle = lin(0, 0, 0, VH, ['#140f34', '#0b0920']); c.fillRect(0, 0, VW, VH);
  const P = SCH[look.school], X = sheetOver ? 440 : 800;
  c.save(); c.globalCompositeOperation = 'lighter'; glow(X, 700, 420, P.light, .22); c.restore();
  c.fillStyle = lin(X - 180, 0, X + 180, 0, ['#2a2156', '#3a2f72', '#2a2156']); c.beginPath(); c.ellipse(X, 760, 200, 40, 0, 0, 7); c.fill();
  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = hexA(P.light, .6); c.lineWidth = 3; c.beginPath(); c.ellipse(X, 760, 200, 40, 0, 0, 7); c.stroke(); c.restore();
  wizard(X, 760, 230, look, t, {hit:heroHit, mood:t < heroHit.until ? 'surprised' : undefined});
  if (!reduce && Math.random() < .2) spawn({x:X + (Math.random()-.5)*360, y:760, vx:0, vy:-40 - Math.random()*40, life:3, r:2.5, col:P.light});
  stepParts(dt);
}
function drawPlot(t, dt){
  dusk(t);
  const L = me.look;
  scaffold(640, 790, L.school, t);
  c.save(); c.globalCompositeOperation = 'lighter'; c.translate(640, 800); c.scale(1, .2); glow(0, 0, 340, '#ff9a50', .35 + .04*Math.sin(t*7)); c.restore();
  wizard(920, 860, 120, L, t, {hit:heroHit, mood:t < heroHit.until ? 'surprised' : undefined, light:{x:700, y:600, r:420, col:'#ff9a50', a:.25}});
  if (world && world.posts.some(p => p.pinned)) goose(1180, 850, 80, t);
  foreground(t); fireflies(t); stepParts(dt);
}
function towers(){ return (world && world.towers) || []; }
function plotFree(x, y){ return plotOk(x, y) && !towers().some(p => Math.hypot(p.x - x, p.y - y) < 120); }
function drawMap(t, dt){
  const T = towers();
  mapBase(t, T);
  if (placing){
    for (const p of T){ c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.ellipse(p.x, p.y, 60, 20, 0, 0, 7); c.stroke(); c.setLineDash([]); }
  }
  [...T].sort((a, b) => a.y - b.y).forEach(p => {
    if (world && world.towers_open) miniTower(p.x, p.y, p.look.school, t, p.you, p.floors || 1); else miniScaffold(p.x, p.y, p.look.school, t, p.you);
    c.font = '600 20px Nunito, sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,8,30,.7)'; c.strokeText(p.name, p.x, p.y + 32, 220);
    c.fillStyle = p.you ? '#ffd36e' : 'rgba(240,232,255,.92)'; c.fillText(p.name, p.x, p.y + 32, 220);
  });
  // bands on the move: a little knot of trouble beside the towers it is after
  if (!placing && world && world.attacks) for (const a of world.attacks){
    const hx = a.x - 80, hy = a.y + 30;
    c.save(); c.globalCompositeOperation = 'lighter'; glow(hx, hy, 46, a.you ? '#ff7a6a' : '#ffb070', .18 + .08*Math.sin(t*3)); c.restore();
    c.save(); c.strokeStyle = 'rgba(255,140,110,.45)'; c.lineWidth = 2; c.setLineDash([5, 7]); c.lineDashOffset = -t*20;
    for (const g of a.targets){ c.beginPath(); c.moveTo(hx, hy - 10); c.lineTo(g.x, g.y - 10); c.stroke(); }
    c.restore();
    for (let i = 0; i < 3; i++) foeFigure(a.foe, hx - 16 + i*16, hy + (i % 2)*6, .5, t, i, 1);
  }
  if (placing){
    const ring = (x, y, ok, strong) => { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = ok ? `rgba(166,242,138,${strong ? .9 : .55})` : 'rgba(255,120,110,.6)'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 60, 20, 0, 0, 7); c.stroke(); glow(x, y, 50, ok ? '#a6f28a' : '#ff7a6a', .15); c.restore(); };
    if (hoverPt) ring(hoverPt.x, hoverPt.y, plotFree(hoverPt.x, hoverPt.y), false);
    if (chosen){ ring(chosen.x, chosen.y, true, true); miniScaffold(chosen.x, chosen.y, me.look.school, t, true); }
  }
  stepParts(dt);
}
frame.addEventListener('pointermove', e => {
  const p = st.toWorld(e); hoverPt = p;
  if (view !== 'map') return;
  let best = null, bd = 50; for (const tw of towers()){ const d = Math.hypot(tw.x - p.x, tw.y - 25 - p.y); if (d < bd){ bd = d; best = tw; } }
  const tip = $('tip');
  if (!best){ tip.classList.add('hidden'); return; }
  const fr = frame.getBoundingClientRect(), sp = st.toScreen(best.x, best.y - 60);
  tip.classList.remove('hidden'); tip.style.left = (sp.x - fr.left) + 'px'; tip.style.top = (sp.y - fr.top) + 'px';
  tip.textContent = `${best.name}${best.title ? ' ' + best.title : ''} · ${SCH[best.look.school].name} school`;
});
frame.addEventListener('pointerleave', () => { hoverPt = null; $('tip').classList.add('hidden'); });
// the map: drag to pan, pinch or scroll to zoom, tap to choose
const touches = new Map(); let mapDrag = null;
frame.addEventListener('pointerdown', e => {
  if (view !== 'map') return;
  touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
  mapDrag = {moved:0, pinch:touches.size === 2 ? dist() : 0};
  frame.setPointerCapture?.(e.pointerId);
});
const dist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
frame.addEventListener('pointermove', e => {
  if (view !== 'map' || !mapDrag || !touches.has(e.pointerId)) return;
  const prev = touches.get(e.pointerId), dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  touches.set(e.pointerId, {x:e.clientX, y:e.clientY});
  const s = st.toWorld({clientX:1, clientY:0}).x - st.toWorld({clientX:0, clientY:0}).x;   // world units per CSS pixel
  if (touches.size === 2){ const d = dist(); if (mapDrag.pinch) mapCam.zoom *= d/mapDrag.pinch; mapDrag.pinch = d; mapDrag.moved += 99; return; }
  mapDrag.moved += Math.abs(dx) + Math.abs(dy);
  if (mapDrag.moved > 8){ mapCam.x -= dx*s; mapCam.y -= dy*s; }
});
const endTouch = e => { touches.delete(e.pointerId); if (!touches.size) setTimeout(() => { mapDrag = null; }, 0); };
frame.addEventListener('pointercancel', endTouch);
frame.addEventListener('wheel', e => { if (view === 'map'){ e.preventDefault(); mapCam.zoom *= Math.exp(-e.deltaY*.0015); } }, {passive:false});
frame.addEventListener('pointerup', e => {
  const tap = view !== 'map' || (mapDrag && mapDrag.moved <= 8);
  if (view === 'map') endTouch(e);
  if (!tap || view !== 'map') return;
  const p = st.toWorld(e);
  if (view === 'map' && placing){
    if (plotFree(p.x, p.y)){ chosen = {x:Math.round(p.x), y:Math.round(p.y)}; $('place-btn').classList.remove('hidden'); $('e-place').textContent = ''; }
    else $('e-place').textContent = plotOk(p.x, p.y) ? 'Too close to a neighbour. Everyone needs a little garden.' : 'That spot is in the sea or the mountains.';
    return;
  }
  if (view === 'map' && world && world.towers_open){
    let best = null, bd = 60; for (const tw2 of towers()){ const d = Math.hypot(tw2.x - p.x, tw2.y - 25 - p.y); if (d < bd){ bd = d; best = tw2; } }
    if (best){ visit(best.you ? null : best.id); return; }
  }
});
// tap your wizard for a little surprise
frame.addEventListener('pointerdown', e => {
  if (view !== 'maker' && view !== 'plot') return;
  const p = st.toWorld(e);
  const b = heroHit.box;
  if (b && p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h){
    heroHit.until = nowT + 1.4; const P = SCH[(view === 'maker' ? look : me.look).school];
    for (let i = 0; i < 24; i++){ const a = Math.random()*7; spawn({x:b.x + b.w/2, y:b.y + b.h*.3, vx:Math.cos(a)*120, vy:Math.sin(a)*120 - 40, life:1, r:3, col:P.light}); }
  }
});

// ---------------------------------------------------------------- chips and countdown
function countdown(){
  if (!world) return '';
  const ms = Date.parse(world.launch_at) - (Date.now() + clockSkew);
  if (world.towers_open) return '';
  if (ms <= 0) return 'The towers are rising';
  const d = Math.floor(ms/864e5), h = Math.floor(ms%864e5/36e5), m = Math.floor(ms%36e5/6e4);
  return `Towers rise in <i>${d}d ${h}h ${m}m</i>`;
}
function chips(){
  const L = $('chipL'), R = $('chipR');
  if (view === 'maker'){ L.textContent = 'The wizard maker · click your wizard'; R.textContent = ''; return; }
  if (!me || !world){ L.textContent = ''; R.textContent = ''; return; }
  if (view === 'tower'){ L.innerHTML = tw ? `${esc(tw.name + (tw.title ? ' ' + tw.title : ''))} · <i>${SCH[tw.look.school].name}</i>` : ''; R.innerHTML = tw && !tw.you ? 'Visiting' : ''; return; }
  L.innerHTML = view === 'map' ? `<i>${world.wizards}</i> ${world.wizards === 1 ? 'wizard' : 'wizards'} on the map` : `${esc(me.name + (me.title ? ' ' + me.title : ''))} · <i>${SCH[me.look.school].name}</i>`;
  R.innerHTML = countdown();
}
setInterval(chips, 20000);
const esc = s => s.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));

// ---------------------------------------------------------------- the chronicle line under the plot
let ci = 0;
function day(iso){ const d = new Date(iso); return d.toLocaleDateString('en-US', {month:'long', day:'numeric'}); }
function chronTick(){
  if (!world || !world.chronicle.length) return;
  const e = world.chronicle[ci % world.chronicle.length]; ci++;
  for (const el of [$('plot-chron'), $('tower-chron')]){ el.innerHTML = ''; const b = document.createElement('b'); b.textContent = 'The Chronicle, ' + day(e.at) + '. '; el.append(b, document.createTextNode(e.text)); }
}
setInterval(chronTick, 9000);

// ---------------------------------------------------------------- the maker
function buildMaker(){
  const mk = (gid, key, vals, swatch) => { const g = $(gid); g.querySelectorAll('button').forEach(b => b.remove());
    vals.forEach(v => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', look[key] === v);
      if (swatch){ b.className = 'sw'; b.style.background = `radial-gradient(circle at 60% 40%, ${SCH[v].light}, ${SCH[v].mid} 55%, ${SCH[v].deep})`; b.setAttribute('aria-label', SCH[v].name); b.style.outline = look[key] === v ? '3px solid #ffd36e' : ''; }
      else { b.textContent = TRAITS[key][v].name; b.title = TRAITS[key][v].good; }
      b.onclick = () => { look[key] = v; buildMaker(); }; g.appendChild(b); }); };
  mk('g-school', 'school', SK, true); mk('g-hat', 'hat', OPT.hat); mk('g-beard', 'beard', OPT.beard); mk('g-robe', 'robe', OPT.robe); mk('g-staff', 'staff', OPT.staff);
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
// wide screens: the sheet floats beside the wizard; narrow: it drops below the scene
let sheetOver = true;
const wide = matchMedia('(min-width: 900px)');
function placeSheet(){ sheetOver = wide.matches; (sheetOver ? $('frame') : $('sheet-below')).appendChild($('sheet')); }
wide.addEventListener('change', placeSheet); placeSheet();
$('name-in').addEventListener('input', () => { if (view === 'maker') renderSheet(); });
$('rnd').onclick = () => { look = randomLook(); buildMaker(); };
$('go-make').onclick = () => { buildMaker(); show('maker'); if (!rolled.title) rollTitle(); $('name-in').focus(); };
$('f-make').onsubmit = async e => {
  e.preventDefault(); const btn = e.submitter; btn.disabled = true; $('e-make').textContent = '';
  try {
    const r = await rpc('wb_join', {card:store.card, name:$('name-in').value, look, hold:rolled.hold, early:store.early || null}); rolled = {title:'', hold:null};
    store.spell = r.spell; await loadMe(); await refresh(); showSpell(r.spell);
  } catch (err){ $('e-make').textContent = err.message; }
  btn.disabled = false;
};

// ---------------------------------------------------------------- the spell
function showSpell(sp){ $('spell-out').textContent = sp; $('wrote').checked = false; $('go-place').disabled = true; show('spell'); }
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('spell-out').textContent); $('copied').textContent = 'Copied. Now put it somewhere safe.'; } catch { $('copied').textContent = 'Copy did not work here. Select the words and copy them yourself.'; } };
$('wrote').onchange = () => $('go-place').disabled = !$('wrote').checked;
$('go-place').onclick = () => { me && me.tower ? show('plot') : startPlacing(); };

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

// ---------------------------------------------------------------- placing the tower
function renderMapNote(){
  $('place-btn').classList.toggle('hidden', !(placing && chosen));
  $('map-note').textContent = placing
    ? 'Choose where your tower will stand. Click an open spot on the island. Each tower keeps a garden around it, and once raised, a tower does not move.'
    : (world && world.towers_open ? `${world.towers.length} ${world.towers.length === 1 ? 'tower' : 'towers'} on the map. Tap one to look inside.` : `${world ? world.towers.length : 0} ${world && world.towers.length === 1 ? 'tower is' : 'towers are'} going up. Tap one to see whose it is.`)
      + (world && world.attacks && world.attacks.length ? ` ${world.attacks.length === 1 ? 'A band of marauders is' : `${world.attacks.length} bands of marauders are`} on the move.` : '')
      + (world && world.bigbad ? (new Date(world.bigbad.arrives_at) <= Date.now() ? ` The Big Bad, ${world.bigbad.name}, is here. Every tower is in the fight.` : ` The Big Bad, ${world.bigbad.name}, comes in ${until(world.bigbad.arrives_at)}.`) : '');
}
function startPlacing(){ placing = !(me && me.tower); chosen = null; show('map'); }
$('place-btn').onclick = async () => {
  if (!chosen) return; $('place-btn').disabled = true;
  try { await rpc('wb_place', {spell:store.spell, x:chosen.x, y:chosen.y}); placing = false; chosen = null; await loadMe(); await refresh(); show('plot'); }
  catch (err){ $('e-place').textContent = err.message; }
  $('place-btn').disabled = false;
};

// ---------------------------------------------------------------- the Notice Board
const COURIER = {raven:'by raven', snail:'by snail post', goose:'by carrier goose', dragon:'by paper dragon'};
function postEl(p, letter){
  const li = document.createElement('li'); li.className = 'post' + (p.pinned ? ' pinned' : '') + (letter ? ' letter' : '');
  li.style.setProperty('--r', (((p.id*37) % 7) - 3)*.25 + 'deg');
  if (p.heading){ const h = document.createElement('h3'); h.textContent = p.heading; li.appendChild(h); }
  if (p.body){ const b = document.createElement('p'); b.textContent = p.body; li.appendChild(b); }
  const m = document.createElement('div'); m.className = 'meta';
  const s = document.createElement('span'); s.className = 'sig'; s.textContent = '— ' + p.signature; m.appendChild(s);
  const w = document.createElement('span'); w.textContent = `${letter ? 'sealed letter' : COURIER[p.courier]}, ${day(p.at)}`; m.appendChild(w);
  if (!letter){
    const f = document.createElement('button'); f.textContent = p.flagged ? 'Flagged' : 'Flag'; f.disabled = p.flagged;
    f.setAttribute('aria-label', 'Flag this notice for review');
    f.onclick = async () => { try { await rpc('wb_flag', {spell:store.spell, post_id:p.id}); p.flagged = true; f.textContent = 'Flagged'; f.disabled = true; } catch (err){ f.textContent = err.message; } };
    m.appendChild(f);
  }
  li.appendChild(m); return li;
}
function renderBoard(){
  if (!world) return;
  const ul = $('posts'); ul.innerHTML = '';
  if (!world.posts.length){ const li = document.createElement('li'); li.className = 'muted'; li.textContent = 'The board is empty. A raven is waiting.'; ul.appendChild(li); }
  for (const p of world.posts) ul.appendChild(postEl(p, false));
  $('letters-wrap').classList.toggle('hidden', !world.letters.length);
  const lu = $('letters'); lu.innerHTML = ''; for (const p of world.letters) lu.appendChild(postEl(p, true));
  const sel = $('to-in'), cur = sel.value; sel.innerHTML = '';
  for (const t of world.towers.filter(t => !t.you).sort((a, b) => a.name.localeCompare(b.name))){ const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.appendChild(o); }
  sel.value = cur;
  if (world.pending && !$('e-post').textContent) $('e-post').textContent = `${world.pending} of your notices ${world.pending > 1 ? 'are' : 'is'} still on the way by snail.`;
  const cl = $('chron'); cl.innerHTML = '';
  for (const e of world.chronicle){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = day(e.at); li.append(b, document.createTextNode(e.text)); cl.appendChild(li); }
  if (world.letters.length) localStorage.setItem(seenKey(), world.letters[0].at); badge();
}
// the newest letter this wizard has read, so the badge counts only newer ones (the server sends at most 30)
const seenKey = () => 'wb.seenLetterAt.' + ((me && me.id) || 'anon');
function badge(){
  const seen = localStorage.getItem(seenKey()) || '';
  const n = world ? world.letters.filter(p => p.at > seen).length : 0;
  const b = $('nletters'); b.textContent = n; b.classList.toggle('hidden', n <= 0);
}
$('f-post').addEventListener('change', () => { const v = $('f-post').courier.value; $('to-wrap').classList.toggle('hidden', v !== 'dragon'); });
$('f-post').onsubmit = async e => {
  e.preventDefault(); const f = e.target, btn = e.submitter; btn.disabled = true; $('e-post').textContent = '';
  const courier = f.courier.value;
  try {
    if (courier === 'dragon' && !$('to-in').value) throw new Error('Choose a tower for the paper dragon.');
    await rpc('wb_post', {spell:store.spell, courier, heading:$('h-in').value, body:$('b-in').value, signature:$('sig-in').value, to_id:courier === 'dragon' ? $('to-in').value : null});
    $('h-in').value = ''; $('b-in').value = '';
    $('e-post').className = 'ok'; $('e-post').textContent = {raven:'The raven is off.', snail:'The snail has set out. See you tomorrow.', goose:'HONK. Pinned for an hour.', dragon:'The paper dragon has flown.'}[courier];
    await refresh(); renderBoard();
  } catch (err){ $('e-post').className = 'err'; $('e-post').textContent = err.message; }
  btn.disabled = false;
};

// ---------------------------------------------------------------- settings
function renderSettings(){
  if (!me) return;
  const e = me.email;
  if (e){ $('mail-in').value = e.address; for (const r of document.querySelectorAll('input[name=level]')) r.checked = r.value === e.level; }
  if (e && e.alerts) for (const x of document.querySelectorAll('input[name=alert]')) x.checked = e.alerts.includes(x.value);
  showAlerts();
  $('e-mail').textContent = e ? (e.confirmed ? 'Confirmed.' : 'Waiting for you to confirm. Check your inbox.') : '';
  $('gnome').checked = !!me.no_pranks;
  $('my-spell').classList.add('hidden'); $('show-spell').textContent = 'Show it';
  renderWardrobe();
}
// the alert choices only matter when alerts are on
function showAlerts(){ const lv = (document.querySelector('input[name=level]:checked') || {}).value; $('alerts').classList.toggle('hidden', lv === 'none'); }
for (const r of document.querySelectorAll('input[name=level]')) r.onchange = showAlerts;
$('f-mail').onsubmit = async ev => {
  ev.preventDefault(); const level = ev.target.level.value;
  const alerts = [...document.querySelectorAll('input[name=alert]:checked')].map(x => x.value);
  try { const r = await rpc('wb_email_set', {spell:store.spell, email:$('mail-in').value, level, alerts}); me.email = r; $('e-mail').textContent = r.confirmed ? 'Saved.' : 'Saved. A crow is bringing a confirmation link to your inbox.'; }
  catch (err){ $('e-mail').textContent = err.message; }
};
$('gnome').onchange = async () => { try { const r = await rpc('wb_prefs', {spell:store.spell, no_pranks:$('gnome').checked}); me.no_pranks = r.no_pranks; } catch { $('gnome').checked = !$('gnome').checked; } };
$('show-spell').onclick = () => { const s = $('my-spell'); s.textContent = store.spell; s.classList.toggle('hidden'); $('show-spell').textContent = s.classList.contains('hidden') ? 'Show it' : 'Hide it'; };
function logout(){
  clearTimeout(flushT); pend.conjure = pend.stone = pend.page = 0;
  store.spell = null; me = null; world = null; tw = null; watching = null; floorIdx = null; follow.name = null; closeCard();
  benchCheck();
  show(store.cfg ? 'welcome' : 'door');
}
$('logout').onclick = logout;
$('f-forget').onsubmit = async ev => {
  ev.preventDefault(); $('e-forget').textContent = '';
  try { await rpc('wb_forget', {spell:store.spell, name:$('forget-in').value}); $('forget-in').value = ''; logout(); $('e-return').className = 'ok'; $('e-return').textContent = 'Your wizard has wandered off. Make a new one whenever you like.'; }
  catch (err){ $('e-forget').textContent = err.message; }
};

// ---------------------------------------------------------------- the tower (Drop 1)
// The server keeps the real numbers. Between polls the page counts them up from
// the rates it was given, and clicks are saved in small batches.
let tw = null, twAt = 0, watching = null, floorIdx = null;
const pend = {conjure:0, stone:0, page:0}; let flushT = null, busy = false;
const fmt = n => n >= 1e6 ? (n/1e6).toFixed(1) + 'M' : n >= 1e4 ? (n/1e3).toFixed(1) + 'k' : n >= 100 ? Math.floor(n).toString() : (Math.floor(n*10)/10).toString();
const k8 = s => 1 + .08*s;
const kname = k => (KINDS[k] || KINDS.hearth).name;
const knack = () => 1 + .25*((tw && tw.levels && tw.levels.knack) || 0);
let twSeq = 0;   // bumps whenever a newer answer about the tower arrives or is asked for
function took(r){ twSeq++; tw = r; twAt = Date.now(); }
async function loadTower(){
  if (!store.spell) return;
  const w = watching, s = ++twSeq;
  const r = await rpc('wb_tower', {spell:store.spell, id:w});
  if (s !== twSeq || w !== watching) return;   // a newer answer, or another tower, got here first
  // keep clicks that haven't been saved yet
  took(r); applyPending(); renderTower();
}
// Tea drifts toward what the tower brews against what it drinks, ten points an hour
function teaNow(m){
  const C = tw.teacup; if (!C) return tw.tea;
  const step = (C.drift || .1)/60*m;
  return tw.tea < C.target ? Math.min(C.target, tw.tea + step) : Math.max(C.target, tw.tea - step);
}
const MOODS = {calm:'Calm', fine:'Fine', jittery:'Jittery', frazzled:'Frazzled'};
const teaMood = x => x >= .75 ? 'calm' : x >= .45 ? 'fine' : x >= .2 ? 'jittery' : 'frazzled';
// a tower's numbers now, counted up from the last fetch
function live(){
  if (!tw) return null;
  const m = Math.min((Date.now() - twAt)/6e4, 5), R = tw.rates;
  return {mana:tw.mana + R.mana*m, lore:tw.lore + R.lore*m, odd:tw.odd + R.odd*m, blades:tw.blades + R.blades*m,
    tea:teaNow(m), minions:Math.max(tw.minions, Math.min(tw.beds, tw.minions + R.minions*m)),
    done:tw.building ? Math.min(tw.building.need, tw.building.done + R.stones*m) : 0,
    read:tw.research ? Math.min(tw.research.need, tw.research.done + (R.pages || 0)*m) : 0};
}
function applyPending(){
  if (!tw) return;
  if (pend.conjure) tw.minions = Math.min(tw.beds, tw.minions + pend.conjure*knack()*tw.click_minions*k8(tw.stats.wisdom));
  if (pend.stone && tw.building) tw.building.done = Math.min(tw.building.need, tw.building.done + pend.stone*knack()*k8(tw.stats.might));
  if (pend.page && tw.research) tw.research.done = Math.min(tw.research.need, tw.research.done + pend.page*knack()*k8(tw.stats.wisdom));
}
function click(act){
  if (!tw || !tw.you) return;
  if (act === 'conjure' && live().minions >= tw.beds - .01){ $('e-tower').textContent = 'Every nook is full of minions. Build another floor first.'; return; }
  if (act === 'stone' && !tw.building) return;
  if (act === 'page' && !tw.research) return;
  pend[act]++;
  if (act === 'conjure') tw.minions = Math.min(tw.beds, tw.minions + knack()*tw.click_minions*k8(tw.stats.wisdom));
  else if (act === 'page') tw.research.done = Math.min(tw.research.need, tw.research.done + knack()*k8(tw.stats.wisdom));
  else tw.building.done = Math.min(tw.building.need, tw.building.done + knack()*k8(tw.stats.might));
  renderTower();
  clearTimeout(flushT); flushT = setTimeout(flush, pend[act] >= 20 ? 0 : 1200);
}
let flushing = null;
async function flush(){
  while (flushing) await flushing;   // a batch is on its way: wait for it, then send what is left
  if (!store.spell || !(pend.conjure || pend.stone || pend.page)) return;
  let done; flushing = new Promise(r => done = r); busy = true;
  for (const act of ['conjure', 'stone', 'page']){
    const n = pend[act]; if (!n) continue; pend[act] = 0;
    try { took(await rpc('wb_act', {spell:store.spell, act, n})); applyPending(); $('e-tower').textContent = ''; }
    catch (err){ $('e-tower').textContent = err.message; }
  }
  busy = false; flushing = null; done(); renderTower();
}
// press and hold to keep clicking, about five a second
function holdable(btn, act){
  let iv = null;
  const stop = () => { clearInterval(iv); iv = null; };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); click(act); stop(); iv = setInterval(() => click(act), 200); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, stop);
  document.addEventListener('pointerup', stop); document.addEventListener('pointercancel', stop);
  btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); click(act); } });
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
holdable($('conjure'), 'conjure'); holdable($('stone'), 'stone'); holdable($('page'), 'page');
async function act(args){
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_act', {spell:store.spell, ...args})); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
$('hire').onclick = () => act({act:'foreman'});
$('clipboard').onclick = () => act({act:'clipboard'});
$('archivist').onclick = () => act({act:'archivist'});
$('tw-up').onclick = () => { floorIdx = null; follow.name = null; renderTower(); };
$('tw-mine').onclick = () => { closeCard(); follow.name = null; watching = null; floorIdx = null; tw = null; loadTower().catch(() => {}); };
const stepFloor = d => { if (!tw || floorIdx === null) return; const ids = tw.floors.map(f => f.idx); const i = ids.indexOf(floorIdx) + d; if (i >= 0 && i < ids.length){ floorIdx = ids[i]; renderTower(); } };
$('tw-prev').onclick = () => stepFloor(-1); $('tw-next').onclick = () => stepFloor(1);
setInterval(() => { if (view === 'tower' && !document.hidden) loadTower().catch(() => {}); }, 15000);
setInterval(() => { if (view === 'tower' && tw && !document.hidden) renderTower(); }, 1000);

function renderTower(){
  if (!tw) return;
  const L = live(), mine = tw.you;
  const tea = Math.round(L.tea*100);
  $('res').innerHTML = '';
  const res = [['Mana', fmt(L.mana), tw.rates.mana], ['Lore', fmt(L.lore), tw.rates.lore], ['Odd', Math.floor(L.odd), 0], ['Blades', fmt(L.blades), tw.rates.blades]];
  for (const [label, v, r] of res){ if (label === 'Blades' && !L.blades && !r) continue; if (label === 'Odd' && !L.odd) continue;
    const d = document.createElement('div'); d.className = 'stat'; d.innerHTML = `<span>${label}</span><b>${v}</b>${r > 0 ? `<i>+${fmt(r)}/min</i>` : ''}`; $('res').appendChild(d); }
  const C = tw.teacup || {}, mood = MOODS[teaMood(L.tea)];
  const t = document.createElement('div'); t.className = 'stat tea'; t.dataset.mood = teaMood(L.tea);
  t.title = C.drink != null ? `Brewing ${Math.round(C.brew ?? tw.rates.brew)} cups an hour, drinking ${Math.round(C.drink ?? tw.rates.drink)}. Calm apprentices work faster.` : '';
  t.innerHTML = `<span>Tea · ${mood}</span><b>${tea}%</b><meter min="0" max="100" low="45" high="75" optimum="90" value="${tea}"></meter>`; $('res').appendChild(t);
  // where we are
  const f = floorIdx === null ? null : tw.floors.find(q => q.idx === floorIdx);
  $('tw-where').textContent = f ? `${kname(f.kind)}${f.level ? ` · level ${f.level}` : ''} · floor ${f.idx + 1} of ${tw.floors.length}` : '';
  // the four stats, as they stand now (floors grow them; how much each floor adds is for players to work out)
  $('tw-stats').textContent = `${mine ? 'Your' : 'Their'} stats: ` + STATS.map(([k, label]) => `${label} ${Math.floor(tw.stats[k] ?? 0)}`).join(' · ');
  $('tw-stats').title = STATS.map(([, label, what]) => `${label}: ${what}`).join('\n');
  $('tw-up').classList.toggle('hidden', !f); $('tw-prev').classList.toggle('hidden', !f); $('tw-next').classList.toggle('hidden', !f);
  if (f){ const ids = tw.floors.map(q => q.idx), i = ids.indexOf(f.idx); $('tw-prev').disabled = i <= 0; $('tw-next').disabled = i >= ids.length - 1; }
  $('tw-mine').classList.toggle('hidden', mine);
  const feast = tw.feast_until ? ` Victory feast: every floor works 15% better until ${new Date(tw.feast_until).toLocaleTimeString(undefined, {weekday: 'short', hour: 'numeric', minute: '2-digit'})}.` : '';
  $('tw-hint').textContent = f ? `${messLine(f)}${(KINDS[f.kind] || KINDS.hearth).does}${f.kind === tw.affinity ? ' Your school runs this floor half again as well.' : ''} Swipe sideways for the next floor, or tap “Whole tower” to zoom out.`
    : 'Tap a floor to look inside. Drag to scroll up and down the tower.' + (mine ? '' : ' You are visiting.') + feast;
  $('lanes').classList.toggle('hidden', !mine && !(me && me.tower));
  $('lanes').classList.toggle('visiting', !mine);   // visitors only see the Defenses lane, to help or tidy
  // minions lane
  const named = tw.apprentices.length, wis = tw.stats.wisdom, full = L.minions >= tw.beds - .01;
  $('ln-minions').textContent = `${Math.floor(L.minions)} of ${tw.beds} nooks`;
  $('ln-app').textContent = tw.conjuring
    ? `Your ${named} apprentices are conjuring minions on their own (+${fmt(tw.rates.minions)} a minute).${tw.floors.some(q => q.kind === 'hall') ? ' The Conjuring Hall helps.' : ' A Conjuring Hall would add more.'}`
    : `Conjure minions to do the work. Your Wisdom (${wis}) makes each spell stronger. At ${tw.conjure_at} minions, your apprentices learn to conjure them on their own.`;
  $('conjure').disabled = full;
  if (full) $('ln-app').textContent = `Every nook is full. Each new floor makes room for ${tw.nooks_per_floor} more minions.` + (tw.conjuring ? ' Your apprentices will keep conjuring as room opens up.' : '');
  teaLane(L);
  // floors lane
  $('ln-floors').textContent = `${tw.floors.length} built`;
  $('building').classList.toggle('hidden', !tw.building);
  if (tw.building){
    $('build-prog').value = L.done / tw.building.need;
    $('ln-floor').textContent = `Raising a ${kname(tw.building.kind)}: ${Math.floor(L.done)} of ${tw.building.need} stones laid.`
      + (tw.builders ? ` Builders are laying ${fmt(tw.rates.stones)} a minute.` : ` After ${tw.builders_after} floors, idle minions start building on their own.`);
  } else $('ln-floor').textContent = `The next floor costs ${tw.floor_cost} Mana or more (a kind you already have costs extra).${tw.foreman ? ' Your Foreman starts the next one whenever there is Mana to spare.' : ''}`;
  // with a Foreman you queue floors; he builds the front of the list and picks only when it is empty
  const Q = tw.queue || [], room = Q.length < (tw.queue_slots || 0);
  $('queue-wrap').classList.toggle('hidden', !tw.foreman);
  if (tw.foreman){
    $('queue-note').textContent = Q.length
      ? `The Foreman's list (${Q.length} of ${tw.queue_slots}). He builds from the top whenever there is Mana.`
      : `The Foreman's list is empty, so he will pick (next: ${kname(tw.next_floor)}). Tap a floor below to queue it.`;
    const ol = $('queue'), qsig = Q.join();
    if (ol.dataset.sig !== qsig){ ol.dataset.sig = qsig; ol.innerHTML = '';
    Q.forEach((k, i) => { const li = document.createElement('li'); li.textContent = kname(k) + (k === tw.affinity ? ' ✦' : '');
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Take ${kname(k)} off the list`);
      x.onclick = () => act({act:'unqueue', n:i + 1}); li.appendChild(x); ol.appendChild(li); }); }
  }
  const pick = $('build-pick');
  const picking = tw.foreman ? room : !tw.building;
  pick.classList.toggle('hidden', !picking);
  // floors unlock as the tower grows; counting what is already being built or queued
  const height = tw.floors.length + (tw.foreman ? Q.length + (tw.building ? 1 : 0) : 0), U = tw.unlocks || {};
  const kinds = Object.keys(KINDS).filter(k => k !== 'hearth').sort((a, b) => (height >= (U[a] || 0)) === (height >= (U[b] || 0)) ? 0 : height >= (U[a] || 0) ? -1 : 1);
  const bsig = picking ? JSON.stringify([kinds, height, tw.foreman, tw.affinity, tw.floor_cost, tw.floors.map(f => f.kind), kinds.map(k => L.mana >= Math.round(tw.floor_cost * (tw.kind_growth || 1) ** tw.floors.filter(f => f.kind === k).length))]) : '';
  if (pick.dataset.sig !== bsig){ pick.dataset.sig = bsig; pick.innerHTML = ''; }
  if (picking && !pick.children.length) for (const k of kinds){
    const b = document.createElement('button'); b.type = 'button'; b.dataset.kind = k;
    const locked = height < (U[k] || 0);
    // every floor of a kind already standing makes the next one of it dearer
    const cost = Math.round(tw.floor_cost * (tw.kind_growth || 1) ** tw.floors.filter(f => f.kind === k).length);
    b.innerHTML = `<b>${KINDS[k].name}${k === tw.affinity ? ' ✦' : ''}</b><span>${locked ? `Unlocks at ${U[k]} floors.` : `${KINDS[k].does}${tw.foreman ? '' : ` <i class="cost">${cost} Mana</i>`}`}</span>`;
    b.dataset.cost = cost;
    if (locked){ b.disabled = true; b.classList.add('locked'); }
    else if (tw.foreman) b.onclick = () => act({act:'queue', kind:k});
    else { b.disabled = L.mana < cost; b.onclick = () => act({act:'build', kind:k}); }
    pick.appendChild(b);
  }
  $('clipboard').classList.toggle('hidden', !tw.foreman || tw.clipboard_lore == null);
  if (tw.clipboard_lore != null){ $('clipboard').textContent = `A bigger clipboard (${tw.clipboard_lore} Lore): 2 more places on the Foreman's list`; $('clipboard').disabled = L.lore < tw.clipboard_lore; }
  $('hire').classList.toggle('hidden', tw.foreman);
  $('hire').textContent = `Hire a Foreman (${tw.foreman_lore} Lore): builds floors on their own`;
  $('hire').disabled = L.lore < tw.foreman_lore;
  research(L);
  defenses(L);
  // named apprentices
  $('named-sum').textContent = `${mine ? 'Your' : 'Their'} named apprentices (${named})`;
  const ul = $('named'), away = (C.away || []), nsig = JSON.stringify([tw.id, tw.apprentices, tw.floors.map(f => f.kind), away]);
  if (ul.dataset.sig !== nsig){ ul.dataset.sig = nsig; ul.innerHTML = '';
  let here = 0;
  tw.apprentices.forEach(a => { const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.className = 'who'; b.textContent = a.name;
    b.dataset.app = a.id; b.onclick = () => openApprentice(a.id);
    const gone = a.away && away.find(x => x.id === a.id);
    li.append(b, ` ${a.quirk}. ${gone ? `Away for tea at ${gone.at}.` : `Works in the ${kname(tw.floors[here++ % tw.floors.length].kind)}.`}`); ul.appendChild(li); }); }
  // the tower's own small news; the chronicle keeps to world history
  const log = tw.log || [], lsig = log.length + (log[0] ? log[0].at + log[0].text : '');
  $('log-wrap').classList.toggle('hidden', !log.length);
  if ($('tlog').dataset.sig !== lsig){
    $('tlog').dataset.sig = lsig; $('tlog').innerHTML = '';
    for (const e of log){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = day(e.at) + ' '; li.append(b, e.text); $('tlog').appendChild(li); }
  }
  $('log-sum').textContent = `${mine ? 'Your' : 'Their'} tower's log`;
  if (view === 'tower') maybeReplay();
  chips();
}
// ---------------------------------------------------------------- research
function research(L){
  const ups = tw.upgrades || [], lv = k => (tw.levels || {})[k] || 0;
  const done = ups.reduce((n, u) => n + lv(u.key), 0);
  $('ln-rs').textContent = ups.length ? `${done} of ${ups.reduce((n, u) => n + u.max, 0)} studied` : '';
  const cur = tw.research, U = cur && ups.find(u => u.key === cur.key);
  $('studying').classList.toggle('hidden', !cur);
  if (!tw.can_research) $('rs-note').textContent = 'Build a Library or a Scriptorium to start research. Studies cost Lore and make the whole tower better.';
  else if (cur){
    $('rs-prog').value = L.read / cur.need;
    $('rs-note').textContent = `Studying ${U ? U.name : cur.key} (level ${lv(cur.key) + 1}): ${Math.floor(L.read)} of ${cur.need} pages.`
      + (tw.rates.pages > 0 ? ` Scribes are turning ${fmt(tw.rates.pages)} a minute.` : ' Minions in a Library or Scriptorium turn pages on their own.');
  } else $('rs-note').textContent = `Pick a study. It costs Lore up front, then pages to read.${tw.archivist ? ' Your Archivist starts the cheapest one whenever the scribes are free.' : ''}`;
  const pick = $('rs-pick');
  pick.classList.toggle('hidden', !tw.can_research || !!cur);
  const rsig = tw.can_research && !cur ? JSON.stringify(ups.map(u => [u.key, u.level, u.cost, L.lore >= u.cost])) : '';
  if (pick.dataset.sig !== rsig){ pick.dataset.sig = rsig; pick.innerHTML = ''; }
  if (tw.can_research && !cur && !pick.children.length) for (const u of ups){
    const b = document.createElement('button'); b.type = 'button'; b.dataset.up = u.key;
    const maxed = u.level >= u.max;
    b.innerHTML = `<b>${esc(u.name)} <span class="lv">${'●'.repeat(u.level)}${'○'.repeat(u.max - u.level)}</span></b><span>${esc(u.does)}${maxed ? ' Fully studied.' : ` ${u.cost} Lore.`}</span>`;
    b.disabled = maxed || L.lore < u.cost; b.onclick = () => act({act:'research', kind:u.key}); pick.appendChild(b);
  }
  $('archivist').classList.toggle('hidden', !tw.can_research || tw.archivist);
  $('archivist').textContent = `Hire an Archivist (${tw.archivist_lore} Lore): starts the next study on their own`;
  $('archivist').disabled = L.lore < tw.archivist_lore;
}
// ---------------------------------------------------------------- attacks and the Big Bad
const until = iso => { const m = Math.round((new Date(iso) - Date.now())/6e4); return m <= 0 ? 'any moment' : m < 60 ? `${m}m` : m < 2880 ? `${Math.floor(m/60)}h ${m % 60}m` : `${Math.round(m/1440)} days`; };
const OUTCOME = {rout:'a Rout', standoff:'a Standoff', shenanigans:'Shenanigans'};
const PLURAL = ['auditors', 'knights', 'weeds'];
const short = n => n.replace(/^(The|A) /, '');
const names = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
const oddsWord = r => r >= 1.25 ? 'The towers look strong.' : r >= .8 ? 'Evenly matched.' : 'Outmatched.';
// the bands after this tower, and the Big Bad if it is less than a day off
function towerAlarm(t){
  const here = (t.attacks || []).filter(a => a.targets.some(x => x.id === t.id)).sort((a, b) => new Date(a.arrives_at) - new Date(b.arrives_at));
  if (here.length) return `⚔ ${short(here[0].name)} · ${until(here[0].arrives_at)}`;
  if (t.bigbad && t.bigbad.wave >= 1) return `☄ Wave ${Math.min(t.bigbad.wave, t.bigbad.waves_total)} of ${t.bigbad.waves_total} · ${short(t.bigbad.name)}`;
  if (t.bigbad && new Date(t.bigbad.arrives_at) - Date.now() < 864e5) return `☄ ${short(t.bigbad.name)} · ${until(t.bigbad.arrives_at)}`;
  return '';
}
function defenses(L){
  const list = tw.attacks || [], bb = tw.bigbad, mine = tw.you;
  const purse = mine ? L : {mana: Infinity, blades: Infinity};   // a visitor's own purse isn't on this page; the server checks it
  const alarm = towerAlarm(tw);
  $('tw-alert').classList.toggle('hidden', !alarm || !!replay.r);
  $('tw-alert').textContent = alarm;
  $('ln-def').textContent = list.length ? `${list.length} band${list.length > 1 ? 's' : ''} in sight` : '';
  $('def-note').textContent = list.length ? '' : 'No bands in sight. Small bands of marauders go after a tower or two every hour or so; the lookouts shout half an hour ahead.'
    + (mine ? ' Observatories and Bell Towers see them sooner. Anyone can send Mana or Blades to help, from anywhere on the map.' : '');
  // one card per band, with its odds and the help buttons
  const box = $('attacks'), sig = JSON.stringify(list.map(a => [a.id, a.ratio, a.ward, a.helped, Math.round((new Date(a.arrives_at) - Date.now())/6e4)])) + Math.floor(purse.mana) + Math.floor(purse.blades) + !!me;
  if (box.dataset.sig !== sig){
    box.dataset.sig = sig; box.innerHTML = '';
    for (const a of list){
      const d = document.createElement('div'); d.className = 'attack' + (a.you ? ' you' : ''); d.dataset.attack = a.id;
      const who = a.targets.map(x => x.name), r = Math.max(0, Math.min(2, Number(a.ratio)));
      d.innerHTML = `<p class="small"><b>${esc(a.name)}</b> ${PLURAL.includes(a.foe) ? 'are' : 'is'} after ${a.you ? (who.length > 1 ? `you and ${esc(names(who.filter(n => n !== me.name)))}` : 'you') : esc(names(who))}. ${until(a.arrives_at) === 'any moment' ? 'Any moment now.' : `${until(a.arrives_at)} away.`}</p>
        <div class="odds"><div class="mbar" aria-hidden="true"><i style="width:${Math.round(r/2*100)}%"></i></div>
        <p class="muted small">Defenders ${a.power} against ${a.size}${a.scared ? `, and ${a.scared} of them already look nervous` : ''}. ${oddsWord(r)}${a.helped ? ` You sent ${[a.helped.mana && `${Math.round(a.helped.mana)} Mana`, a.helped.blades && `${Math.round(a.helped.blades)} Blades`].filter(Boolean).join(' and ')}.` : ''}</p></div>`;
      if (me && me.tower){
        const row = document.createElement('div'); row.className = 'pledges help';
        for (const [label, args, ok] of [['Send 10 Mana', {mana: 10}, purse.mana >= 10], ['Send 50 Mana', {mana: 50}, purse.mana >= 50], ['Send 10 Blades', {blades: 10}, purse.blades >= 10]]){
          const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.disabled = !ok;
          b.onclick = () => help(a.id, args); row.appendChild(b);
        }
        d.appendChild(row);
      }
      box.appendChild(d);
    }
  }
  renderShop();
  // messes here that you can reach to tidy
  const messy = tw.floors.filter(f => f.mess_level > 0);
  const tidy = $('tidy'); tidy.classList.toggle('hidden', !messy.length || !me || !me.tower);
  if (messy.length && me && me.tower){
    const far = Math.hypot((tw.x ?? me.tower.x) - me.tower.x, (tw.y ?? me.tower.y) - me.tower.y) > (tw.reach || 200);
    const sig2 = messy.map(f => f.idx + ':' + f.mess_level).join() + far + (purse.mana >= 20);
    if (tidy.dataset.sig !== sig2){
      tidy.dataset.sig = sig2; tidy.innerHTML = `<p class="small">${far ? 'This tower is out of your reach. Mending reaches farther.' : 'Each mop takes a mess down one level: Disaster, Messy, Untidy, tidy.'}</p>`;
      const row = document.createElement('div'); row.className = 'pledges';
      for (const f of messy){
        const b = document.createElement('button'); b.type = 'button'; b.dataset.tidy = f.idx;
        b.textContent = `Tidy ${(KINDS[f.kind] || KINDS.hearth).name}: ${MESS[f.mess_level]} (20 Mana)`; b.disabled = far || purse.mana < 20;
        b.onclick = () => tidyUp(f.idx); row.appendChild(b);
      }
      tidy.appendChild(row);
    }
  }
  // the Big Bad on the calendar
  $('bigbad').classList.toggle('hidden', !bb);
  if (bb){
    const at = new Date(bb.arrives_at);
    $('bb-name').textContent = `The Big Bad: ${bb.name}`;
    $('bb-when').textContent = bb.wave >= 1 ? `It is here, against every tower, until ${new Date(bb.ends_at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})}. Your plan fires each wave even if you look away.`
      : `${at.toLocaleString(undefined, {weekday: 'long', hour: 'numeric', minute: '2-digit'})}, in ${until(bb.arrives_at)}. It comes against every tower in five waves, 3 minutes each.`;
    $('bb-hint').textContent = bb.hint;
    // the wise read more of the forecast
    const STATN = {might:'Might', wisdom:'Wisdom', mending:'Mending', mischief:'Mischief'};
    const wise = [bb.fears && `Your seers say it fears ${STATN[bb.fears]} above all.`,
      bb.omen && (bb.omen === 'as foretold' ? 'They say it will come exactly as foretold.' : `They say it will come ${bb.omen} than it looks.`),
      !bb.wave && (bb.moods || []).filter(Boolean).length > 1 && `The waves will come in these moods: ${bb.moods.map((m, i) => m ? `${i + 1}, ${MOODW[m.key]}` : `${i + 1}, unknown`).join('; ')}.`,
      !bb.wave && bb.moods && bb.moods[0] && (bb.moods.filter(Boolean).length === 1) && `The first wave: ${bb.moods[0].says}`].filter(Boolean).join(' ');
    $('bb-wise').textContent = wise; $('bb-wise').classList.toggle('hidden', !wise);
    const r = Math.max(0, Math.min(2, Number(bb.ratio)));
    $('bb-bar').style.width = `${Math.round(r/2*100)}%`;
    $('bb-vs').textContent = (bb.wave >= 1 ? `When it came, every tower together stood ${bb.power} against ${bb.size}. Spells decide the rest.` : `Every tower together: ${bb.power} against ${bb.size}. ${oddsWord(r)}`)
      + (mine ? ` Your tower adds ${bb.yours}.` : '') + (bb.pledged ? ` You pledged ${Math.round(bb.pledged)} Mana; the Ward holds ${Math.round(bb.ward)}.` : '');
  }
  siege(bb, mine);
  $('pledges').classList.toggle('hidden', !bb || !mine || bb.wave >= 1);
  if (bb && mine && !bb.wave){
    const half = Math.floor(L.mana/2);
    $('pledge-half').textContent = `Pledge half (${fmt(half)})`; $('pledge-half').dataset.pledge = half;
    for (const b of $('pledges').querySelectorAll('button')) b.disabled = L.mana < Math.max(1, Number(b.dataset.pledge));
  }
  towerDefenses(L);
  spellbook();
  const last = tw.last_raid, lb = tw.last_bigbad;
  $('again-raid').classList.toggle('hidden', !(mine && last && last.active && last.id));
  $('again-bb').classList.toggle('hidden', !(mine && lb && lb.active && lb.id));
  $('def-last').textContent = (last ? `Last attack: ${OUTCOME[last.outcome]} against ${last.name.replace(/^The /, 'the ')}. `
    + [last.odd > 0 && `+${Math.round(last.odd)} Odd Things`, last.lore > 0 && `+${Math.round(last.lore)} Lore`,
       last.mana < 0 && `${Math.round(-last.mana)} Mana went missing`, last.blades < 0 && `${Math.round(-last.blades)} Blades blunted`,
       last.mess_floor != null && `floor ${last.mess_floor + 1} left in a mess`].filter(Boolean).join(', ') + '. ' : '')
    + (lb ? `Last Big Bad: ${OUTCOME[lb.outcome]} against ${lb.name.replace(/^The /, 'the ')}. `
       + (!lb.active ? 'This wizard was away.' : [`+${Math.round(lb.mana)} Mana`, lb.odd > 0 && `+${Math.round(lb.odd)} Odd Things`,
          lb.mess_floors && `${lb.mess_floors.length} floors left in a mess`].filter(Boolean).join(', ') + '.') : '');
}
// ---------------------------------------------------------------- the siege: five waves, a plan that fires itself, an extra spell for being there
const MOODW = {charge:'charging (Might)', sneak:'sneaky (Mischief)', scheme:'scheming (Wisdom)', muddle:'muddled (Luck and Any)'};
function siege(bb, mine){
  const on = !!(bb && bb.wave >= 1);
  $('siege').classList.toggle('hidden', !on);
  if (!on) return;
  const n = bb.wave, left = Math.max(0, Math.round((new Date(bb.wave_ends) - Date.now())/1000));
  $('sg-wave').textContent = n > bb.waves_total ? 'The last wave is over.' : `Wave ${n} of ${bb.waves_total}`;
  $('sg-left').textContent = n > bb.waves_total ? 'Counting up…' : `${Math.floor(left/60)}:${String(left % 60).padStart(2, '0')} left`;
  const cur = (bb.moods || [])[n - 1], next = (bb.moods || [])[n];
  $('sg-mood').textContent = cur ? cur.says : '';
  $('sg-next').textContent = next ? `Next wave: ${MOODW[next.key]}.` : n < bb.waves_total ? 'Nobody can tell what the next wave will be like.' : '';
  const others = (bb.online || []).filter(x => !me || x !== me.name);
  $('sg-online').textContent = others.length ? `Here with you: ${names(others)}. Rally: your spells count ${10 + 2*others.length}% more.`
    : 'Nobody else is here this wave. Being here still gives your spells a 10% Rally.';
  $('sg-cast').classList.toggle('hidden', !mine || !!bb.cast);
  $('sg-done').classList.toggle('hidden', !mine || !bb.cast);
  const name = k => ((tw.spells || []).find(x => x.key === k) || {name: k}).name;
  if (mine) $('sg-done').textContent = bb.cast ? `You cast ${name(bb.cast)} this wave. Your plan adds ${name(bb.plan_now || 'spark')}.` : '';
  if (mine && !bb.cast){
    const found = (tw.spells || []).filter(x => x.level > 0), sig = found.map(x => x.key).join();
    if ($('sg-spell').dataset.sig !== sig){
      $('sg-spell').dataset.sig = sig; $('sg-spell').innerHTML = '';
      for (const x of found){ const o = document.createElement('option'); o.value = x.key; o.textContent = x.name; $('sg-spell').appendChild(o); }
    }
  }
  const sig = JSON.stringify(bb.waves || []);
  if ($('sg-waves').dataset.sig !== sig){
    $('sg-waves').dataset.sig = sig; $('sg-waves').innerHTML = '';
    for (const w of bb.waves || []){
      const li = document.createElement('li');
      li.textContent = `Wave ${w.wave}: ${Math.round(w.power)} against ${Math.round(w.size)}${w.scared ? ` (${w.scared} ran off)` : ''}.${w.best ? ` Best: ${w.best}.` : ''}`;
      $('sg-waves').appendChild(li);
    }
  }
}
async function castSpell(){
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_cast', {spell:store.spell, key:$('sg-spell').value})); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
$('sg-go').onclick = castSpell;
// ---------------------------------------------------------------- siege chat: open an hour either side of the Big Bad, then gone
const chat = {since: 0, open: false, at: 0, bigbad: null};
async function loadChat(say){
  if (!store.spell || !me || !me.tower) return;
  const r = await rpc('wb_chat', {spell:store.spell, say: say || null, since: chat.since});
  chat.open = !!r.open; $('chat').classList.toggle('hidden', !r.open);
  if (!r.open) return;
  if (chat.bigbad !== r.bigbad){ chat.bigbad = r.bigbad; chat.since = 0; $('ch-list').innerHTML = ''; }
  $('ch-note').textContent = `Every wizard can read this until ${new Date(r.closes_at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})}, an hour after the siege. Then it's gone for good.`;
  const box = $('ch-list'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  for (const m of r.messages){
    if (m.id <= chat.since) continue;
    const p = document.createElement('p'); p.className = 'small' + (m.name === me.name ? ' mine' : '');
    p.innerHTML = `<b>${esc(m.name)}</b> ${esc(m.text)}`; box.appendChild(p); chat.since = m.id;
  }
  if (atEnd || say) box.scrollTop = box.scrollHeight;
}
$('ch-form').onsubmit = async e => {
  e.preventDefault();
  const t = $('ch-say').value.trim(); if (!t) return;
  $('e-tower').textContent = '';
  try { await loadChat(t); $('ch-say').value = ''; } catch (err){ $('e-tower').textContent = err.message; }
};
setInterval(() => {
  if (view !== 'tower' || document.hidden || Date.now() - chat.at < (chat.open ? 5000 : 60000)) return;
  chat.at = Date.now(); loadChat().catch(() => {});
}, 2500);
// ---------------------------------------------------------------- tower defenses: found through floors, built with Lore
const ROUND = {might:'Might', wisdom:'Wisdom', mischief:'Mischief', mending:'Mending'};
function foundWith(d){
  const n = {}; for (const k of d.kinds || []) n[k] = (n[k] || 0) + 1;
  const parts = Object.entries(n).map(([k, c]) => `${c > 1 ? `${c} ` : ''}${(KINDS[k] || {name:k}).name}${c > 1 ? 's' : ''}`);
  if (d.distinct) parts.push(`${d.distinct} kinds of floor`);
  return `Found with ${parts.join(' + ')}${d.min_level > 1 ? ` at level ${d.min_level}` : ''}.`;
}
function towerDefenses(L){
  const list = tw.defenses || [], mine = tw.you, built = list.filter(d => d.built);
  $('towerdef').classList.toggle('hidden', !mine && !built.length);
  const room = built.length < (tw.defense_slots || 0);
  $('td-note').textContent = !mine ? `${tw.name} has set up ${names(built.map(d => d.name))}.`
    : !tw.defense_slots ? 'Every 5 floors make room for one defense. They act on their own in every attack.'
    : `${built.length} of ${tw.defense_slots} built. ${room ? `The next takes ${tw.defense_lore} Lore.` : 'Every 5 more floors make room for another.'}`;
  const sig = JSON.stringify([list.map(d => [d.key, d.level, d.built]), room, mine, Math.floor(L.lore) >= (tw.defense_lore || 0)]);
  const box = $('td-list'); if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.innerHTML = '';
  for (const d of (mine ? list : built)){
    const row = document.createElement('div'); row.className = 'td' + (d.built ? ' built' : d.level ? '' : ' hidden-yet'); row.dataset.def = d.key;
    row.innerHTML = `<b>${esc(d.name)}${d.level > 1 ? ` · level ${d.level}` : ''}</b><span>${ROUND[d.round]}: ${esc(d.does)}${d.level ? '' : ` ${esc(foundWith(d))}`}</span>`;
    if (mine && (d.built || d.level)){
      const b = document.createElement('button'); b.type = 'button';
      if (d.built){ b.textContent = 'Take down'; b.onclick = () => defend(d.key, true); }
      else { b.textContent = 'Build'; b.disabled = !room || L.lore < tw.defense_lore; b.onclick = () => defend(d.key); }
      row.appendChild(b);
    }
    box.appendChild(row);
  }
}
// the spellbook: a plan of one spell per wave for the Big Bad; it fires even if you can't be there
const STATW = {might:'Might', wisdom:'Wisdom', mischief:'Mischief', mending:'Mending', luck:'Luck', any:'Any'};
function spellbook(){
  const mine = tw.you, all = tw.spells || [];
  $('spellbook').classList.toggle('hidden', !mine);
  if (!mine) return;
  const found = all.filter(x => x.level > 0), plan = tw.plan || [], slots = tw.plan_slots || 5;
  $('sb-note').textContent = `You know ${found.length} of ${all.length} spells. Line up one for each wave of the Big Bad; your plan goes off even if you can't be there. Empty waves cast Spark.`;
  const sig = JSON.stringify([found.map(x => [x.key, x.level]), plan]);
  if ($('sb-plan').dataset.sig === sig) return; $('sb-plan').dataset.sig = sig;
  $('sb-plan').innerHTML = '';
  for (let i = 0; i < slots; i++){
    const l = document.createElement('label'), sel = document.createElement('select');
    sel.dataset.wave = i + 1; sel.setAttribute('aria-label', `Wave ${i + 1}`);
    for (const x of found){ const o = document.createElement('option'); o.value = x.key; o.textContent = `${x.name}${x.level > 1 ? ` (level ${x.level})` : ''}`; sel.appendChild(o); }
    sel.value = plan[i] || 'spark';
    sel.onchange = () => savePlan();
    l.append(Object.assign(document.createElement('span'), {textContent: `Wave ${i + 1}`}), sel);
    $('sb-plan').appendChild(l);
  }
  const box = $('sb-list'); box.innerHTML = '';
  for (const x of all){
    const row = document.createElement('div'); row.className = 'td' + (x.level ? '' : ' hidden-yet'); row.dataset.spell = x.key;
    row.innerHTML = `<b>${esc(x.name)}${x.level > 1 ? ` · level ${x.level}` : ''}</b><span>${STATW[x.stat]}: ${esc(x.does)}${x.level ? '' : ` ${esc(foundWith(x))}`}</span>`;
    box.appendChild(row);
  }
}
async function savePlan(){
  const spells = [...$('sb-plan').querySelectorAll('select')].map(s => s.value);
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_plan', {spell:store.spell, spells})); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
async function defend(key, remove = false){
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_defend', {spell:store.spell, key, remove})); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
// ---------------------------------------------------------------- replays: the last attack acted out, then what it did
const seen = () => { try { return JSON.parse(localStorage.getItem('wb.seen')) || {}; } catch { return {}; } };
function playReplay(kind, r){
  if (!replay.r && $('replay-card').classList.contains('hidden')) replay.drawer = !$('s-tower').classList.contains('closed');
  setDrawer(false, false);   // the panel steps aside so the show can be seen; it comes back after
  replay.r = r; replay.kind = kind; replay.start = nowT; floorIdx = null;
  const s = seen(); s[kind] = r.id; localStorage.setItem('wb.seen', JSON.stringify(s));
  $('replay-card').classList.add('hidden'); $('tw-skip').classList.remove('hidden'); $('tw-alert').classList.add('hidden');
}
// a fresh result this wizard hasn't watched yet plays once, on their own tower
function maybeReplay(){
  if (!tw || !tw.you || replay.r || !$('replay-card').classList.contains('hidden') || !$('app-card').classList.contains('hidden')) return;
  const s = seen(), fresh = x => x && x.active && x.id && x.outcome && Date.now() - new Date(x.at) < 3*864e5;
  if (fresh(tw.last_raid) && s.attack !== tw.last_raid.id) playReplay('attack', tw.last_raid);
  else if (fresh(tw.last_bigbad) && s.bigbad !== tw.last_bigbad.id) playReplay('bigbad', tw.last_bigbad);
}
// the Odd Things shop: decorations at home; pranks and gifts when visiting
const SHELF = {prank: 'Pranks', gift: 'Gifts', decoration: 'Decorations'};
function renderShop(){
  const s = tw.shop, lane = $('lane-odd');
  lane.classList.toggle('hidden', !s);
  if (!s) return;
  const mine = !!tw.you;
  $('ln-odd').textContent = `${Math.floor(s.odd)} Odd Things${s.off ? ` · ${s.off}% off for Mischief` : ''}`;
  $('odd-note').textContent = mine ? `Decorate your tower. Visit another tower to play a prank or send a gift.${tw.no_pranks ? ' Your No Pranks gnome is out (Settings).' : ''}`
    : tw.no_pranks ? 'A No Pranks gnome stands guard here, so gifts only.'
    : s.prank_ready ? 'One prank a day, and every prank has an upside for them.' : 'You have played your prank for today. Gifts are always welcome.';
  const pr = $('odd-pranked'); pr.classList.toggle('hidden', !(tw.pranks || []).length);
  const sigP = (tw.pranks || []).map(p => p.item + p.from).join();
  if (pr.dataset.sig !== sigP){
    pr.dataset.sig = sigP; pr.innerHTML = '';
    for (const p of tw.pranks || []){ const li = document.createElement('li'); li.textContent = `${p.kind === 'gift' ? 'A gift' : 'A prank'} from ${p.from}: ${p.name}. ${p.does}`; pr.appendChild(li); }
  }
  const shelves = mine ? ['decoration'] : ['prank', 'gift'];
  const sig = [mine, Math.floor(s.odd), s.prank_ready, tw.no_pranks, s.items.map(i => i.key + i.price + i.owned + i.active).join()].join('|');
  const box = $('odd-shelves');
  if (box.dataset.sig !== sig){
    box.dataset.sig = sig; box.innerHTML = '';
    for (const k of shelves){
      const h = document.createElement('h4'); h.textContent = SHELF[k] + (k === 'prank' ? ' (one a day)' : ''); box.appendChild(h);
      const row = document.createElement('div'); row.className = 'picks'; row.dataset.shelf = k;
      for (const i of s.items.filter(x => x.kind === k)){
        const b = document.createElement('button'); b.type = 'button'; b.dataset.item = i.key;
        const why = i.owned ? 'On your tower.' : i.active ? 'They already have one.' : '';
        b.innerHTML = `<b>${esc(i.name)}</b><span>${esc(i.does)} ${why ? `<i>${why}</i>` : `<i class="cost">${i.price} Odd Things</i>`}</span>`;
        b.disabled = i.owned || i.active || s.odd < i.price || (k === 'prank' && (!s.prank_ready || tw.no_pranks));
        if (i.owned) b.setAttribute('aria-pressed', 'true');
        b.onclick = () => buy(i.key, k === 'decoration' ? null : tw.id);
        row.appendChild(b);
      }
      box.appendChild(row);
    }
  }
}
async function buy(item, tower){
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_shop', {spell:store.spell, item, tower})); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
// a floor's mess, in words: "Messy: working at 40%. The cauldron is full of goose feathers."
const MESS = ['', 'Untidy', 'Messy', 'Disaster'];
function messLine(f){
  if (!f || !f.mess_level) return '';
  const work = f.mess_level >= 3 ? 'stopped until somebody tidies' : `working at ${Math.round((f.works ?? 1) * 100)}%`;
  return `${MESS[f.mess_level]}: ${work}. ${f.mess_text || ''} `;
}
function endReplay(){
  const r = replay.r, kind = replay.kind; if (!r) return;
  replay.r = null; $('tw-skip').classList.add('hidden');
  $('rc-title').textContent = kind === 'bigbad' ? `The Big Bad: ${OUTCOME[r.outcome]}` : `${OUTCOME[r.outcome][0].toUpperCase()}${OUTCOME[r.outcome].slice(1)} against ${r.name.replace(/^The /, 'the ')}`;
  $('rc-story').textContent = r.story || '';
  const messes = r.mess_floors || (r.mess_floor != null ? [r.mess_floor] : []);
  const roomName = i => (KINDS[(tw.floors[i] || {}).kind] || {name:'floor'}).name;
  const lines = kind === 'bigbad'
    ? [`+${Math.round(r.mana)} Mana`, r.lore > 0 && `+${Math.round(r.lore)} Lore`, r.odd > 0 && `+${Math.round(r.odd)} Odd Things`,
       r.feast && `A victory feast: every floor works ${r.feast_pct || 15}% better for a day`,
       messes.length && `${r.mess_levels || messes.length} level${(r.mess_levels || messes.length) > 1 ? 's' : ''} of mess on ${names(messes.map(roomName))}`]
    : [r.odd > 0 && `+${Math.round(r.odd)} Odd Things`, r.lore > 0 && `+${Math.round(r.lore)} Lore`,
       r.mana < 0 && `${Math.round(-r.mana)} Mana went missing`, r.blades < 0 && `${Math.round(-r.blades)} Blades blunted`,
       messes.length && `${names(messes.map(roomName))} left in a mess`];
  // one line per round of the fight
  const R = r.rounds || {}, STATN = {might:'Might', wisdom:'Wisdom', mending:'Mending', mischief:'Mischief'};
  const luck = R.luck > 1.03 ? (kind === 'bigbad' ? `It came ${Math.round((R.luck - 1)*100)}% bigger than foretold.` : 'They brought their cousins.')
             : R.luck < .97 ? (kind === 'bigbad' ? `It came ${Math.round((1 - R.luck)*100)}% smaller than foretold.` : 'Some of them overslept.') : '';
  const rounds = kind === 'bigbad'
    ? [R.ward > 0 && `Wisdom: the Ward held ${R.ward}.`, R.stat && `It feared ${STATN[R.stat]}, and every other stat helped a little.`, luck && `Luck: ${luck}`]
    : [R.wisdom && `Wisdom: seen ${R.wisdom.warned} minutes out${R.wisdom.ward > 0 ? `, and the Ward held ${Math.round(R.wisdom.ward)}` : ''}.`,
       R.mischief && (R.mischief.scared > 0 ? `Mischief: ${R.mischief.scared} of the ${R.mischief.size} lost their nerve and ran home.` : 'Mischief: nobody ran home this time.'),
       luck && `Luck: ${luck}`,
       R.might && `Might: your side stood ${R.might.odds} to 1.`];
  if (kind === 'bigbad' && R.waves && R.waves.length){
    const won = R.waves.filter(w => w.power >= w.size).length;
    rounds.push(`The siege: your side held ${won} of ${R.waves.length} waves with ${R.spells} spells${R.live ? `, and ${R.live} wizard${R.live > 1 ? 's were' : ' was'} there live` : ''}.`);
    const best = R.waves.map(w => w.best).filter(Boolean); if (best.length) rounds.push(`Best spell: ${best[best.length - 1]}.`);
    if (R.rewrite) rounds.push('Someone rewrote the ending: a Standoff became a Rout.');
    if (R.tidied) rounds.push('Mending: the Moonlit Garden tidied every mess in the world.');
  }
  const stood = (R.defenses || []).map(d => d.name);
  if (stood.length) rounds.push(`Defenses: ${names([...new Set(stood)])} did their bit.`);
  if (r.mess_hours) rounds.push(`Mending: each level of mess fades in ${Math.round(r.mess_hours)} hours, or sooner with a mop.`);
  $('rc-rounds').innerHTML = ''; for (const l of rounds.filter(Boolean)){ const li = document.createElement('li'); li.textContent = l; $('rc-rounds').appendChild(li); }
  $('rc-rounds').classList.toggle('hidden', !rounds.some(Boolean));
  $('rc-tower').innerHTML = ''; for (const l of lines.filter(Boolean)){ const li = document.createElement('li'); li.textContent = l; $('rc-tower').appendChild(li); }
  $('rc-world').textContent = kind === 'bigbad'
    ? `Every tower stood ${r.power} against ${r.size}.${r.hero ? ` ${r.hero} did the most.` : ''} Everyone who was around got Mana and Odd Things.`
    : [r.with && r.with.length && `${names(r.with)} stood with you.`, r.helpers && r.helpers.length ? `${names(r.helpers)} sent help from afar, and the chronicle remembers it.` : 'Nobody else sent help this time.',
       r.outcome === 'rout' ? 'Word gets around: the next bands will be a little bigger.' : r.outcome === 'shenanigans' ? 'The next bands will be a little smaller.' : ''].filter(Boolean).join(' ');
  $('replay-card').classList.remove('hidden');
}
$('tw-skip').onclick = endReplay;
$('rc-ok').onclick = () => { $('replay-card').classList.add('hidden'); if (replay.drawer) setDrawer(true, false); renderTower(); };
$('again-raid').onclick = () => { if (tw && tw.last_raid) playReplay('attack', tw.last_raid); };
$('again-bb').onclick = () => { if (tw && tw.last_bigbad) playReplay('bigbad', tw.last_bigbad); };
window.wbReplayEnd = endReplay;   // tests skip ahead
// ---------------------------------------------------------------- an apprentice's life: tap a name to read it
let app = null;
async function openApprentice(id){
  $('e-tower').textContent = '';
  try { app = await rpc('wb_apprentice', {spell:store.spell, id}); }
  catch (err){ $('e-tower').textContent = err.message; return; }
  $('ap-name').textContent = app.name;
  $('ap-about').textContent = `${app.name} ${app.quirk}. ${app.away ? `Away for tea at ${app.away.at}, until the kettle is on again at home.` : `Works in the ${(KINDS[app.floor.kind] || KINDS.hearth).name}.`}`;
  const tl = $('ap-traits'); tl.innerHTML = '';
  for (const [k, v] of [['Likes', app.likes.join(' and ')], ['Afraid of', app.fear], ['Dreams of', app.goal], ['Strength', app.strength], ['Weakness', app.weakness]]){
    const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = k + ': '; li.append(b, v); tl.appendChild(li);
  }
  $('ap-bio').textContent = app.home ? `Grew up ${app.home}. Used to be ${app.before}. Came to the tower ${app.why}.` : '';
  $('ap-now').textContent = app.now && app.now.length ? `Right now: ${app.now.join(', ')}.` : '';
  const sl = $('ap-story'); sl.innerHTML = '';
  for (const m of app.story || []){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = day(m.day + 'T12:00:00') + ': '; li.append(b, m.text); sl.appendChild(li); }
  $('ap-story-wrap').classList.toggle('hidden', !sl.children.length);
  const hearts = app.people.filter(p => p.kind === 'sweetheart'), friends = app.people.filter(p => p.kind === 'friend'), rivals = app.people.filter(p => p.kind === 'rival');
  $('ap-people').textContent = [hearts.length && `Sweetheart: ${names(hearts.map(p => p.name))}.`, friends.length && `Friends: ${names(friends.map(p => p.name))}.`, rivals.length && `Rival: ${names(rivals.map(p => p.name))}.`,
    (app.pets || []).length && `${app.pets.length > 1 ? 'Pets' : 'Pet'}: ${names(app.pets.map(p => p.kind === 'stick' ? `${p.name}, a very good stick` : `${p.name} the ${p.kind}`))}.`].filter(Boolean).join(' ')
    || 'Still getting to know everyone.';
  const dl = $('ap-diary'); dl.innerHTML = '';
  for (const d of app.diary){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = day(d.day + 'T12:00:00'); li.append(b, d.text); dl.appendChild(li); }
  if (!wideUI.matches && $('app-card').classList.contains('hidden')){ cardDrawer = !$('s-tower').classList.contains('closed'); setDrawer(false, false); }
  if ($('app-card').classList.contains('hidden')) cardFrom = document.activeElement;
  $('app-card').classList.remove('hidden'); $('app-card').scrollTop = 0;
  $('ap-close').focus({preventScroll:true});   // keyboard and screen-reader players land in the card
}
// closes the apprentice card; the drawer comes back if the card pushed it aside
let cardDrawer = false, cardFrom = null;
function closeCard(){
  if ($('app-card').classList.contains('hidden')) return;
  $('app-card').classList.add('hidden');
  if (cardDrawer){ cardDrawer = false; setDrawer(true, false); }
  // back to the name that opened it, if it is still on the page and can be seen
  const from = cardFrom; cardFrom = null;
  if (from && from.isConnected && from.offsetParent) from.focus({preventScroll:true});
}
$('app-card').addEventListener('keydown', e => { if (e.key === 'Escape'){ e.preventDefault(); closeCard(); } });
$('ap-close').onclick = closeCard;
// follow them: open the floor they work on and keep a light on them
$('ap-follow').onclick = () => {
  if (!app) return;
  follow.name = app.name; floorIdx = app.floor.idx;
  closeCard(); renderTower();
};
window.wbFollowing = () => follow.name;   // for tests
async function help(attack, args){
  $('e-tower').textContent = '';
  try { await flush(); await rpc('wb_help', {spell:store.spell, attack, ...args}); await loadTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
// ---------------------------------------------------------------- Tea
function teaLane(L){
  const C = tw.teacup; if (!C) return;
  const mine = tw.you, x = Math.round(L.tea*100), target = Math.round(C.target*100), mood = teaMood(L.tea);
  $('ln-tea').textContent = `${MOODS[mood]} · ${x}%`;
  const say = {calm:'The apprentices are calm and working well.', fine:'The apprentices are fine.',
    jittery:'The apprentices are jittery: slower work, more squabbles.', frazzled:'The apprentices are frazzled. Small accidents happen, and if it lasts, someone may go off to a neighbour\'s for a cup.'}[mood];
  $('tea-note').textContent = `${say} Brewing ${Math.round(C.brew)} cups an hour, drinking ${Math.round(C.drink)}, so Tea is heading for ${target}%.`
    + (mine ? (C.target < .75 ? ' A Kitchen, a Garden or a Tea Room would brew more; a Bathhouse calms the thirst.' : '') + (C.duty ? ` ${C.duty} is on kettle duty today.` : '') : '');
  const who = [...(C.away || []).map(a => `${a.name} is away for tea at ${a.at}.`), ...(C.guests || []).map(g => `${g.name} from ${g.from}'s tower is staying here for the Tea.`)];
  $('tea-away').textContent = who.join(' '); $('tea-away').classList.toggle('hidden', !who.length);
  const boiling = C.kettle_at && new Date(C.kettle_at) > Date.now();
  $('kettle').classList.toggle('hidden', !mine);
  $('kettle').disabled = boiling || L.tea >= .999;
  // a full pot can't take more, so say so instead of showing a dimmed button with no reason
  $('kettle').textContent = boiling ? 'The kettle is boiling…' : L.tea >= .999 ? 'The pot is full: no kettle needed' : `Put the kettle on (+${Math.round(C.kettle*100)}%)`;
  $('party').classList.toggle('hidden', !mine || !C.tearoom);
  $('party').disabled = !C.party_ready;
  $('party').textContent = C.party_ready ? `Throw a tea party (+${Math.round(C.party*100)}% for every tower in reach)` : 'Tea party thrown today';
  const canPot = !mine && me && me.tower;
  $('pot').classList.toggle('hidden', !canPot);
  if (canPot){
    const far = Math.hypot((tw.x ?? me.tower.x) - me.tower.x, (tw.y ?? me.tower.y) - me.tower.y) > (tw.reach || 200);
    $('pot').disabled = far; $('pot').textContent = far ? 'Too far to send a pot (Mending reaches farther)' : `Send a pot of Tea (+${Math.round(C.pot*100)}%, ${C.pot_mana} Mana)`;
  }
}
async function teaAct(args){
  $('e-tower').textContent = '';
  try { await flush(); tw = await rpc('wb_tea', {spell:store.spell, ...args}); twAt = Date.now(); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
$('kettle').onclick = () => teaAct({act:'kettle'});
$('party').onclick = () => teaAct({act:'party'});
$('pot').onclick = () => teaAct({act:'pot', tower:tw.id});
async function tidyUp(idx){
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_tidy', {spell:store.spell, tower:tw.id, idx})); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
for (const b of document.querySelectorAll('#pledges button')) b.onclick = () => act({act:'pledge', n:Number(b.dataset.pledge)});
$('tw-alert').onclick = () => { setDrawer(true); $('lane-def').scrollIntoView({block:'nearest', behavior:'smooth'}); };
// the control panel slides away and back; it remembers how you left it
const wideUI = matchMedia('(min-width: 900px)');
// keep: false for the panel stepping aside by itself (a card, a replay), so the player's own choice is kept
function setDrawer(open, keep = true){
  // on phones the open panel would cover the apprentice's card, so the card closes first
  if (open && !wideUI.matches && !$('app-card').classList.contains('hidden')){ cardDrawer = false; $('app-card').classList.add('hidden'); }
  $('s-tower').classList.toggle('closed', !open);
  $('tw-handle').setAttribute('aria-expanded', open); $('tw-handle').setAttribute('aria-label', open ? 'Hide the controls' : 'Show the controls');
  if (keep) localStorage.setItem('wb.drawer', open ? 'open' : 'closed');
}
setDrawer(localStorage.getItem('wb.drawer') !== 'closed', false);
$('tw-handle').onclick = () => setDrawer($('s-tower').classList.contains('closed'));
$('res').onclick = () => setDrawer($('s-tower').classList.contains('closed'));
// keep the tower and the room clear of whatever part of the scene the panel covers
function measureInset(){
  const d = $('s-tower'); inset.b = 0; inset.r = 0;
  if (d.classList.contains('hidden')) return;
  const fr = frame.getBoundingClientRect(), r = d.getBoundingClientRect();
  if (wideUI.matches) inset.r = Math.max(0, Math.min(fr.width*.6, fr.right - r.left));
  else inset.b = Math.max(0, Math.min(fr.height*.7, fr.bottom - r.top));
  // the on-scene buttons stay in the visible part too
  const ctl = $('tw-ctl'); ctl.style.setProperty('--ib', inset.b + 'px'); ctl.style.setProperty('--ir', inset.r + 'px');
}
function drawTowerScreen(t, dt){
  measureInset();
  if (!tw){ c.fillStyle = '#0b0920'; c.fillRect(0, 0, VW, VH*3); return; }
  if (replay.r && (t - replay.start >= REPLAY_SECONDS || floorIdx !== null || !tw.you)) endReplay();
  if (floorIdx === null) drawTower(t, dt, {...tw, building:tw.building ? {...tw.building, done:live().done} : null});
  else drawFloor(t, dt, tw, floorIdx);
}
// taps, drags and swipes on the tower
let drag = null;
// a tap or scroll that starts on a card or a button over the scene belongs to it, not to the tower behind
const onTop = e => e.target instanceof Element && !!e.target.closest('.replay-card, button, .onscene a');
frame.addEventListener('pointerdown', e => { if (view === 'tower' && !onTop(e)) drag = {x:e.clientX, y:e.clientY, moved:0, t:performance.now()}; });
frame.addEventListener('pointermove', e => {
  if (view !== 'tower' || !drag || !(e.buttons & 1) && e.pointerType === 'mouse') return;
  const dy = e.clientY - drag.y; drag.moved += Math.abs(dy) + Math.abs(e.clientX - drag.x);
  if (floorIdx === null){ const r = frame.getBoundingClientRect(); cam.y += dy*VW/r.width/towerView().z; }
  drag.y = e.clientY; if (floorIdx === null) drag.x = e.clientX;
});
frame.addEventListener('pointerup', e => {
  if (view !== 'tower' || !drag) return;
  const dx = e.clientX - drag.x;
  if (floorIdx !== null && Math.abs(dx) > 50 && drag.moved > 40){ stepFloor(dx < 0 ? 1 : -1); drag = null; return; }
  if (drag.moved < 10 && floorIdx === null){
    const r = frame.getBoundingClientRect(), p = {x:(e.clientX - r.left)/r.width*VW, y:(e.clientY - r.top)/r.width*VW}, h = hits.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (h){ floorIdx = h.idx; renderTower(); }
  }
  drag = null;
});
frame.addEventListener('wheel', e => { if (view === 'tower' && floorIdx === null && !onTop(e)){ e.preventDefault(); cam.y -= e.deltaY*.8; } }, {passive:false});
function visit(id){ closeCard(); follow.name = null; watching = id; floorIdx = null; tw = null; view = 'none'; show('tower'); }
window.wbDebugFloor = i => { floorIdx = i; renderTower(); };   // for screenshot tours
window.wbWatch = visit;   // look in on another tower, for tests
window.wbTowerHits = () => hits;   // where each floor is drawn, for tests
document.addEventListener('keydown', e => { if (e.key === 'Escape' && view === 'tower' && floorIdx !== null){ floorIdx = null; renderTower(); } });

// ---------------------------------------------------------------- the Wardrobe
const PARTS_UI = ['school', 'hat', 'beard', 'robe', 'staff'];
function renderWardrobe(){
  for (const p of PARTS_UI){
    const sel = $('wd-' + p); sel.innerHTML = '';
    for (const v of p === 'school' ? SK : OPT[p]){ const o = document.createElement('option'); o.value = v; o.textContent = p === 'school' ? SCH[v].name : TRAITS[p][v].name; sel.appendChild(o); }
    sel.value = me.look[p];
  }
  const free = Date.parse(me.free_until) > Date.now() + clockSkew;
  $('wd-rule').textContent = free
    ? `Until ${new Date(me.free_until).toLocaleString('en-US', {weekday:'long', hour:'numeric', minute:'2-digit'})}, change anything as often as you like, school included.`
    : 'Hat, beard, robe and staff can change once a day. Changing school takes a Change of Heart: it unlocks once your tower runs a lane on its own (a Foreman or a Conjuring Hall), costs 50 Lore, and works once a month.';
}
$('f-wardrobe').onsubmit = async ev => {
  ev.preventDefault(); $('e-wardrobe').className = 'err'; $('e-wardrobe').textContent = '';
  const look = Object.fromEntries(PARTS_UI.map(p => [p, $('wd-' + p).value]));
  try { await rpc('wb_restyle', {spell:store.spell, look}); await loadMe(); await refresh(); renderWardrobe(); $('e-wardrobe').className = 'ok'; $('e-wardrobe').textContent = 'The tailor bows. Done.'; tw = null; }
  catch (err){ $('e-wardrobe').textContent = err.message; }
};

// ---------------------------------------------------------------- data
async function loadMe(){ me = await rpc('wb_me', {spell:store.spell}); }
async function refresh(){
  if (!store.spell) return;
  world = await rpc('wb_world', {spell:store.spell});
  clockSkew = Date.parse(world.now) - Date.now();
  if (me){ const mine = world.towers.find(t => t.you); if (mine) me.tower = {x:mine.x, y:mine.y}; }
  chips(); badge(); homeLabel();
  if (view === 'map') renderMapNote();
  if (!$('s-board').classList.contains('hidden') && document.activeElement?.closest('#f-post') == null) renderBoard();
  if (!$('plot-chron').textContent) chronTick();
}
setInterval(() => { if (me && !document.hidden) refresh().catch(() => {}); }, 30000);
document.addEventListener('visibilitychange', () => { if (me && !document.hidden) refresh().catch(() => {}); });

async function enter(){ await refresh(); if (me.tower) show('plot'); else startPlacing(); benchCheck(); }
// the founder's bench: after a drill, look again at the world and the tower on screen
const benchCheck = bench({onChange: async () => { await refresh(); if (!$('s-tower').classList.contains('hidden')) await loadTower(); }});
function homeLabel(){ $('nav-home').querySelector('.lbl').textContent = world && world.towers_open ? 'Tower' : 'Plot'; }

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
      if (/no door/.test(err.message)) store.spell = null; else { $('e-return').textContent = err.message; }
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
    if (/no door/.test(err.message)) store.spell = null; else $('e-return').textContent = err.message;
    show(store.cfg ? 'welcome' : 'door');
  }
}
$('go-retry').onclick = retry;
addEventListener('online', retry);
function alertMsg(m){ $('e-return').textContent = m; }
