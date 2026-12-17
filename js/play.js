// The Muddled Reaches, pre-launch: make a wizard, claim a plot, use the Notice Board.
import { stage, c, VW, VH, reduce, SCH, OPT, glow, lin, hexA, wizard, scaffold, miniScaffold, mapBase, plotOk, dusk, fireflies, foreground, stepParts, spawn, parts, goose } from './art.js';
import { store, rpc } from './api.js';
import { TRAITS, STATS, describe } from './traits.js';

const $ = id => document.getElementById(id);
const SK = Object.keys(SCH);
let preview = false, me = null, world = null, look = randomLook(), view = 'none', clockSkew = 0;
let placing = false, hoverPt = null, chosen = null;
const heroHit = {box:null, until:0}; let nowT = 0;

function randomLook(){ const r = a => a[Math.floor(Math.random()*a.length)]; return {school:r(SK), hat:r(OPT.hat), beard:r(OPT.beard), robe:r(OPT.robe), staff:r(OPT.staff)}; }

// ---------------------------------------------------------------- screens
const SCREENS = ['door', 'welcome', 'maker', 'spell', 'plot', 'map', 'board', 'settings'];
const DRAWN = {maker:'maker', plot:'plot', map:'map'};
function show(name){
  for (const s of SCREENS) $('s-' + s).classList.toggle('hidden', s !== name);
  view = DRAWN[name] || 'none';
  $('frame').classList.toggle('hidden', !DRAWN[name]);
  $('nav').classList.toggle('hidden', !me);
  $('sheet').classList.toggle('hidden', name !== 'maker');
  for (const b of document.querySelectorAll('#nav button')) b.setAttribute('aria-pressed', b.dataset.go === name);
  $('tip').classList.add('hidden'); parts.length = 0;
  if (name === 'board') renderBoard();
  if (name === 'settings') renderSettings();
  if (name === 'map') renderMapNote();
  chips();
}
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));

// ---------------------------------------------------------------- the canvas
const frame = $('frame');
const st = stage($('cv'), frame, draw, {bloom:() => view === 'map' ? .35 : 1});
function draw(t, dt){
  nowT = t;
  if (view === 'maker') drawMaker(t, dt);
  else if (view === 'plot') drawPlot(t, dt);
  else if (view === 'map') drawMap(t, dt);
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
    miniScaffold(p.x, p.y, p.look.school, t, p.you);
    c.font = '600 20px Nunito, sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,8,30,.7)'; c.strokeText(p.name, p.x, p.y + 32, 220);
    c.fillStyle = p.you ? '#ffd36e' : 'rgba(240,232,255,.92)'; c.fillText(p.name, p.x, p.y + 32, 220);
  });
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
  tip.classList.remove('hidden'); tip.style.left = (best.x/VW*100) + '%'; tip.style.top = ((best.y - 60)/VH*100) + '%';
  tip.textContent = `${best.name}${best.title ? ' ' + best.title : ''} · ${SCH[best.look.school].name} school`;
});
frame.addEventListener('pointerleave', () => { hoverPt = null; $('tip').classList.add('hidden'); });
frame.addEventListener('pointerdown', e => {
  const p = st.toWorld(e);
  if (view === 'map' && placing){
    if (plotFree(p.x, p.y)){ chosen = {x:Math.round(p.x), y:Math.round(p.y)}; $('place-btn').classList.remove('hidden'); $('e-place').textContent = ''; }
    else $('e-place').textContent = plotOk(p.x, p.y) ? 'Too close to a neighbour. Everyone needs a little garden.' : 'That spot is in the sea or the mountains.';
    return;
  }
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
  if (ms <= 0) return 'The towers are rising';
  const d = Math.floor(ms/864e5), h = Math.floor(ms%864e5/36e5), m = Math.floor(ms%36e5/6e4);
  return `Towers rise in <i>${d}d ${h}h ${m}m</i>`;
}
function chips(){
  const L = $('chipL'), R = $('chipR');
  if (view === 'maker'){ L.textContent = 'The wizard maker · click your wizard'; R.textContent = ''; return; }
  if (!me || !world){ L.textContent = ''; R.textContent = ''; return; }
  L.innerHTML = view === 'map' ? `<i>${world.wizards}</i> wizards in the Reaches` : `${esc(me.name + (me.title ? ' ' + me.title : ''))} · <i>${SCH[me.look.school].name}</i>`;
  R.innerHTML = countdown();
}
setInterval(chips, 20000);
const esc = s => s.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));

// ---------------------------------------------------------------- the chronicle line under the plot
let ci = 0;
function day(iso){ const d = new Date(iso); return d.toLocaleDateString('en-US', {month:'long', day:'numeric'}); }
function chronTick(){
  const el = $('plot-chron'); if (!world || !world.chronicle.length) return;
  const e = world.chronicle[ci % world.chronicle.length]; ci++;
  el.innerHTML = ''; const b = document.createElement('b'); b.textContent = 'The Chronicle, ' + day(e.at) + '. '; el.append(b, document.createTextNode(e.text));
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
    else rolled = await rpc('wb_roll_title', {hold:rolled.hold});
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
    const dd = document.createElement('dd'); dd.className = 'pips'; dd.setAttribute('aria-label', `${label} ${d.stats[k]} of 7`);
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
    const r = await rpc('wb_join', {card:store.card, name:$('name-in').value, look, hold:rolled.hold}); rolled = {title:'', hold:null};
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
    : `${world ? world.towers.length : 0} towers are going up in the Reaches. Hover over one to see whose it is.`;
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
  localStorage.setItem('wb.seenLetters', String(world.letters.length)); badge();
}
function badge(){ const n = world ? world.letters.length - Number(localStorage.getItem('wb.seenLetters') || 0) : 0; const b = $('nletters'); b.textContent = n; b.classList.toggle('hidden', n <= 0); }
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
  $('e-mail').textContent = e ? (e.confirmed ? 'Confirmed.' : 'Waiting for you to confirm. Check your inbox.') : '';
  $('gnome').checked = !!me.no_pranks;
  $('my-spell').classList.add('hidden'); $('show-spell').textContent = 'Show it';
}
$('f-mail').onsubmit = async ev => {
  ev.preventDefault(); const level = ev.target.level.value;
  try { const r = await rpc('wb_email_set', {spell:store.spell, email:$('mail-in').value, level}); me.email = r; $('e-mail').textContent = r.confirmed ? 'Saved.' : 'Saved. A crow is bringing a confirmation link to your inbox.'; }
  catch (err){ $('e-mail').textContent = err.message; }
};
$('gnome').onchange = async () => { try { const r = await rpc('wb_prefs', {spell:store.spell, no_pranks:$('gnome').checked}); me.no_pranks = r.no_pranks; } catch { $('gnome').checked = !$('gnome').checked; } };
$('show-spell').onclick = () => { const s = $('my-spell'); s.textContent = store.spell; s.classList.toggle('hidden'); $('show-spell').textContent = s.classList.contains('hidden') ? 'Show it' : 'Hide it'; };
function logout(){ store.spell = null; me = null; world = null; show(store.cfg ? 'welcome' : 'door'); }
$('logout').onclick = logout;
$('nav-logout').onclick = logout;
$('f-forget').onsubmit = async ev => {
  ev.preventDefault(); $('e-forget').textContent = '';
  try { await rpc('wb_forget', {spell:store.spell, name:$('forget-in').value}); $('forget-in').value = ''; logout(); $('e-return').className = 'ok'; $('e-return').textContent = 'Your wizard has wandered off. Make a new one whenever you like.'; }
  catch (err){ $('e-forget').textContent = err.message; }
};

// ---------------------------------------------------------------- data
async function loadMe(){ me = await rpc('wb_me', {spell:store.spell}); }
async function refresh(){
  if (!store.spell) return;
  world = await rpc('wb_world', {spell:store.spell});
  clockSkew = Date.parse(world.now) - Date.now();
  if (me){ const mine = world.towers.find(t => t.you); if (mine) me.tower = {x:mine.x, y:mine.y}; }
  chips(); badge();
  if (view === 'map') renderMapNote();
  if (!$('s-board').classList.contains('hidden') && document.activeElement?.closest('#f-post') == null) renderBoard();
  if (!$('plot-chron').textContent) chronTick();
}
setInterval(() => { if (me && !document.hidden) refresh().catch(() => {}); }, 30000);
document.addEventListener('visibilitychange', () => { if (me && !document.hidden) refresh().catch(() => {}); });

async function enter(){ await refresh(); if (me.tower) show('plot'); else startPlacing(); }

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
    catch (err){ if (/no door/.test(err.message)) store.spell = null; else { $('e-return').textContent = err.message; } }
  }
  show(store.cfg ? 'welcome' : 'door');
})();
function alertMsg(m){ $('e-return').textContent = m; }
