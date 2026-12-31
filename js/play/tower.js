// The tower screen: resources, lanes, research, the Odd Things shop, apprentices and Tea.
import { c, VW, VH } from '../art.js';
import { store, rpc } from '../api.js';
import { STATS, describe } from '../traits.js';
import { rankOf, tierOf, powerOf, drawPower } from '../power.js';
import { Layer, present, lights, ready as atlasReady } from '../pixel.js';
import { drawApprentice, apprenticeLook, dress } from '../figures.js';
import { SCH } from '../art.js';
import { KINDS, hits, cam, inset, view as towerView, replay, REPLAY_SECONDS, follow } from '../towerart.js';
import { S, $, frame, esc, fmt, names, MESS, wait, toPacificMidnight, gameNow, hm, dayName, dateName, dayAt, dayOf, byDay, stamp, repaint, spend, sky as daylight, seasonNow, turnNow, festivalNow } from './state.js';
import { SEASONS } from '../seasons.js';
import { FESTIVALS } from '../festival.js';
import { show, chips } from '../play.js';
import { welcomeBack } from './welcome.js';
import { defenses, maybeReplay, endReplay, closeBook, replayBars } from './battle.js';
import { syncJump, reveal, later, subFold } from './folds.js';
import { twoTap, say } from './confirm.js';
import { suggestFloors, suggestStudy } from './suggest.js';
import { drawPixelTower, zoomAt, panTower, zoomShown, MAX_ZOOM, gooseState, danceGoose, DANCE_SECONDS, tapOn } from './pixeltower.js';
import { drawPixelFloor, floorZoom, personAt, signAt } from './pixelfloor.js';
import { drawPixelBattle } from './pixelbattle.js';
import { sfx, burst } from '../sound.js';
import { poke } from '../antics.js';
import { portrait } from './bookart.js';
import { liveBattle, join } from './siege.js';
import { idle, onWake } from './awake.js';
import { heard, scene } from './sounds.js';
import { syncTomes } from './tomes.js';
import { cardPic } from './cardart.js';

// ---------------------------------------------------------------- the tower (Drop 1)
// The server keeps the real numbers. Between polls the page counts them up from
// the rates it was given, and clicks are saved in small batches.
let twAt = 0;
export const pend = {conjure:0, stone:0, page:0}; let busy = false;

const k8 = s => 1 + S.tw.rules.stat_k*s;   // each point of a stat, by econ.stat_k
const kname = k => (KINDS[k] || KINDS.hearth).name;
const worksIn = k => k === 'hearth' ? 'Works at the Hearth' : `Works in the ${kname(k)}`;
const knack = () => 1 + .25*((S.tw && S.tw.levels && S.tw.levels.knack) || 0);
let twSeq = 0;   // bumps whenever a newer answer about the tower arrives or is asked for
export function took(r){
  // a late answer about your own tower (a click batch) while you watch a neighbour's: the next poll brings the right one
  if (r && S.watching && r.id && r.id !== S.watching) return;
  heard(S.tw, r); twSeq++; S.tw = r; twAt = Date.now();
}
export async function loadTower(){
  if (!store.spell) return;
  const w = S.watching, s = ++twSeq;
  const r = await rpc('wb_tower', {spell:store.spell, id:w});
  if (s !== twSeq || w !== S.watching) return;   // a newer answer, or another tower, got here first
  // keep clicks that haven't been saved yet
  took(r); applyPending(); renderTower();
}
// Tea drifts toward what the tower brews against what it drinks, ten points an hour
function teaNow(m){
  const C = S.tw.teacup; if (!C) return S.tw.tea;
  const step = (C.drift || .1)/60*m;
  return S.tw.tea < C.target ? Math.min(C.target, S.tw.tea + step) : Math.max(C.target, S.tw.tea - step);
}
const MOODS = {calm:'Calm', fine:'Fine', jittery:'Jittery', frazzled:'Frazzled'};
// the Mood words' thresholds come from the server (econ.teacups calm/fine/jittery)
const teaMood = x => { const M = S.tw.rules.moods; return x >= M.calm ? 'calm' : x >= M.fine ? 'fine' : x >= M.jittery ? 'jittery' : 'frazzled'; };
// Mood: mostly the Tea, partly cosy floors and a tidy tower, less any Dread (the server sends the
// Tea's weight and the rest of the sum, so only the Tea needs counting up between fetches)
function moodNow(tea){
  const C = S.tw.teacup; if (!C || !C.weights || C.rest == null) return tea;
  return Math.min(1, Math.max(0, C.weights.tea*tea + C.rest));
}
// a tower's numbers now, counted up from the last fetch
function live(){
  if (!S.tw) return null;
  const m = Math.min((Date.now() - twAt)/6e4, 5), R = S.tw.rates;
  return {mana:S.tw.mana + R.mana*m, lore:S.tw.lore + R.lore*m, odd:S.tw.odd + R.odd*m, blades:S.tw.blades + R.blades*m,
    tea:teaNow(m), mood:moodNow(teaNow(m)), minions:Math.max(S.tw.minions, Math.min(S.tw.beds, S.tw.minions + R.minions*m)),
    done:S.tw.building ? Math.min(S.tw.building.need, S.tw.building.done + R.stones*m) : 0,
    read:S.tw.research ? Math.min(S.tw.research.need, S.tw.research.done + (R.pages || 0)*m) : 0};
}
function applyPending(){
  if (!S.tw) return;
  if (pend.conjure) S.tw.minions = Math.min(S.tw.beds, S.tw.minions + pend.conjure*knack()*S.tw.click_minions*k8(S.tw.stats.wisdom));
  if (pend.stone && S.tw.building) S.tw.building.done = Math.min(S.tw.building.need, S.tw.building.done + pend.stone*knack()*k8(S.tw.stats.might));
  if (pend.page && S.tw.research) S.tw.research.done = Math.min(S.tw.research.need, S.tw.research.done + pend.page*knack()*S.tw.click_pages*k8(S.tw.stats.wisdom));
}
const CLICK = {conjure:'conjure_minion', stone:'tap_stone', page:'tap_page'};
function click(act){
  if (!S.tw || !S.tw.you) return;
  if (act === 'conjure' && live().minions >= S.tw.beds - .01){ $('e-tower').textContent = 'Every nook is full of minions. Build another floor first.'; return; }
  if (act === 'stone' && !S.tw.building) return;
  if (act === 'page' && !S.tw.research) return;
  pend[act]++; sfx(CLICK[act]);
  if (act === 'conjure') S.tw.minions = Math.min(S.tw.beds, S.tw.minions + knack()*S.tw.click_minions*k8(S.tw.stats.wisdom));
  else if (act === 'page') S.tw.research.done = Math.min(S.tw.research.need, S.tw.research.done + knack()*S.tw.click_pages*k8(S.tw.stats.wisdom));
  else S.tw.building.done = Math.min(S.tw.building.need, S.tw.building.done + knack()*k8(S.tw.stats.might));
  renderTower();
  clearTimeout(S.flushT); S.flushT = setTimeout(flush, pend[act] >= 20 ? 0 : 1200);
}
let flushing = null;
export async function flush(){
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
  // capture the pointer so the hold keeps going even if something on the page shifts under the finger
  btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch {} click(act); stop(); iv = setInterval(() => click(act), 200); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, stop);
  document.addEventListener('pointerup', stop); document.addEventListener('pointercancel', stop);
  addEventListener('blur', stop);   // switching windows mid-press never sends the lift, and it would click for days
  btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); click(act); } });
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
holdable($('conjure'), 'conjure'); holdable($('stone'), 'stone'); holdable($('page'), 'page');
// returns null when it worked, or what went wrong
// (one order at a time: a double tap can't buy two clipboards or take two floors off the list)
const act = args => spend(async () => {
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_act', {spell:store.spell, ...args})); renderTower(); sfx(ACTED[args.act] || 'ui_confirm'); return null; }
  catch (err){ $('e-tower').textContent = err.message; return err.message; }
});
const ACTED = {queue:'queue_add', unqueue:'ui_close', list_study:'queue_add', unlist_study:'ui_close', pledge:'ward_up', crew:'tap_stone', call:'tap_stone'};
$('hire').onclick = () => act({act:'foreman'});
$('callin').onclick = () => act({act:'call'});
$('crew').onclick = () => act({act:'crew', n:Math.min(2e9, Number($('crew').dataset.mana))});
$('clipboard').onclick = () => act({act:'clipboard'});
$('archivist').onclick = () => act({act:'archivist'});
$('longer-list').onclick = () => act({act:'longer_list'});
$('tw-up').onclick = () => { S.floorIdx = null; unfollow(); renderTower(); };
$('tw-mine').onclick = () => { closeCard(); closeWiz(); unfollow(); S.watching = null; S.floorIdx = null; S.tw = null; loadTower().catch(() => {}); };
// looking at another floor by hand stops following
const stepFloor = d => { if (!S.tw || S.floorIdx === null) return; const ids = S.tw.floors.map(f => f.idx); const i = ids.indexOf(S.floorIdx) + d; if (i >= 0 && i < ids.length){ unfollow(); S.floorIdx = ids[i]; renderTower(); } };
$('tw-prev').onclick = () => stepFloor(-1); $('tw-next').onclick = () => stepFloor(1);
// one poll at a time: a slow answer doesn't pile up more questions behind it
let polling = false;
function poll(){
  if (S.view !== 'tower' || document.hidden || polling) return;
  polling = true; loadTower().catch(() => {}).finally(() => { polling = false; });
}
// every 15 seconds; once a minute while nobody is there (the page counts the numbers up in between), and at once when they are back
let pollN = 0;
setInterval(() => { if (!idle() || pollN++ % 4 === 0) poll(); }, 15000);
onWake(poll);
setInterval(() => { if (S.view === 'tower' && S.tw && !document.hidden) renderTower(); }, 1000);

// visiting someone else: the drawer changes colour, the peek says whose tower this is instead of
// showing their numbers, and the lanes are named for what a guest can do (help, send Tea, prank or gift)
const GUEST = {'lane-def': ['Help defend', 'Help'], 'lane-tea': ['Send Tea', 'Tea'], 'lane-odd': ['Pranks and gifts', 'Pranks']};
const HOME = {'lane-def': ['Defenses', ''], 'lane-tea': ['Mood', ''], 'lane-odd': ['Odd Things shop', 'Shop']};
let lastMine = null;
function visitLook(mine, mood, md){
  $('s-tower').classList.toggle('visiting', !mine);
  $('res').classList.toggle('hidden', !mine); $('visit-peek').classList.toggle('hidden', mine);
  $('visit-head').classList.toggle('hidden', mine);
  if (!mine){
    $('vp-name').textContent = `Visiting ${S.tw.name}`;
    $('vp-sub').textContent = `Their apprentices: ${mood} · ${md}%`;
    $('visit-head').textContent = `What you can do at ${S.tw.name}'s tower`;
  }
  if (lastMine === mine) return; lastMine = mine;
  // a guest's lanes come in the order a guest uses them: the fun first, then tea, then help
  const order = mine ? ['lane-min', 'lane-tea', 'lane-odd', 'lane-floors', 'lane-rs', 'lane-def'] : ['lane-odd', 'lane-tea', 'lane-def'];
  for (const id of order) $('lanes').appendChild($(id));
  for (const [id, [name, chip]] of Object.entries(mine ? HOME : GUEST)){
    const lane = $(id), n = lane.querySelector('.fold-name'); if (n) n.textContent = name;
    if (chip) lane.dataset.chip = chip; else delete lane.dataset.chip;
  }
}
// a small picture of an apprentice for the list, drawn once the list is open (a big tower has a lot of them)
function faceOf(name){ const c = document.createElement('canvas'); c.width = c.height = 24; c.className = 'face px'; c.setAttribute('aria-hidden', 'true'); c.dataset.name = name; return c; }
const faceLayer = new Layer(24, 24);
function drawFaces(){
  if (!$('named-wrap').open || !atlasReady()) return;
  const T = turnNow();
  for (const c of $('named').querySelectorAll('canvas.face')){ if (c.dataset.on === T.id) continue; const L = faceLayer, x = c.getContext('2d'); L.clear(); drawApprentice(L, dress(apprenticeLook(c.dataset.name), c.dataset.name, T), 12, 41); x.clearRect(0, 0, 24, 24); x.drawImage(L.cv, 0, 0); c.dataset.on = T.id; }
}
$('named-wrap').addEventListener('toggle', drawFaces);
// a new tower with nothing to tap: how long the Mana will take, and two things to do until then
function meanwhile(L, mine){
  const short = S.tw.floor_cost - L.mana, who = S.tw.apprentices.find(a => !a.away), on = mine && !S.tw.building && S.tw.floors.length <= S.tw.builders_after && short > 0 && S.tw.rates.mana > 0 && !!who;
  $('meanwhile').classList.toggle('hidden', !on); if (!on) return;
  const m = Math.ceil(short / S.tw.rates.mana);
  $('mw-note').textContent = `The Mana for your next floor will be here in about ${m} minute${m > 1 ? 's' : ''}, whether you stay or go. Meanwhile:`;
  $('mw-app').textContent = `Read ${who.name.split(' ')[0]}'s diary`; $('mw-app').onclick = () => openApprentice(who.id);
}
$('mw-map').onclick = () => show('map');
export function renderTower(){
  if (!S.tw) return;
  scene();
  const L = live(), mine = S.tw.you;
  const tea = Math.round(L.tea*100);
  const res = [['Mana', fmt(L.mana), S.tw.rates.mana], ['Lore', fmt(L.lore), S.tw.rates.lore], ['Odd', Math.floor(L.odd), 0], ['Arsenal', fmt(L.blades), S.tw.rates.blades]];
  const ico = k => `<img class="ico" src="../art/ui/${k}.png" alt="" width="14" height="14">`, ICO = {Mana: 'mana', Lore: 'lore', Odd: 'odd', Arsenal: 'blade'};
  let tiles = '';
  for (const [label, v, r] of res){ if (label === 'Arsenal' && !L.blades && !r) continue; if (label === 'Odd' && !L.odd) continue;
    tiles += `<div class="stat${label === 'Arsenal' ? ' arsenal' : ''}"><span>${ico(ICO[label])}${label}</span><b>${v}</b><i>${r > 0 ? `+${fmt(r)}/min` : ''}</i></div>`; }
  const C = S.tw.teacup || {}, mood = MOODS[teaMood(L.mood)], md = Math.round(L.mood*100);
  const teaTip = C.drink != null ? `Tea ${tea}%: brewing ${Math.round(C.brew ?? S.tw.rates.brew)} cups an hour, drinking ${Math.round(C.drink ?? S.tw.rates.drink)}. Happy apprentices work faster.` : '';
  // three short lines like the other tiles: the word "Mood", the percent, and how the apprentices feel
  tiles += `<div class="stat tea" data-mood="${teaMood(L.mood)}" title="${esc(teaTip)}" aria-label="${esc(`Mood: ${mood}, ${md}%`)}"><span>${ico('tea')}Mood</span><b>${md}%</b><i class="feel">${mood}</i><meter min="0" max="100" low="45" high="75" optimum="90" value="${md}"></meter></div>`;
  repaint($('res'), tiles);
  visitLook(mine, mood, md);
  followStep();
  // where we are
  const f = S.floorIdx === null ? null : S.tw.floors.find(q => q.idx === S.floorIdx);
  // on the whole tower, the game clock: a game day every three hours, so a visitor sees day and night
  const g = gameNow();
  $('tw-where').textContent = f ? `${kname(f.kind)}${f.level ? ` · level ${f.level}` : ''} · floor ${f.idx + 1} of ${S.tw.floors.length}` : '';
  $('tw-ctl').classList.toggle('inroom', !!f);
  const ck = $('tw-clock'); ck.classList.toggle('hidden', !!f || !g);
  if (g && !f){ const D = daylight(), up = D.sun != null, fest = festivalNow(), its = fest && fest.name[0].toUpperCase() + fest.name.slice(1); repaint(ck, `<img class="ico" src="../art/ui/${up ? 'sun' : 'moon'}.png" alt="" width="18" height="18"><b>${hm(g.m)}</b> <span>${dateName(g.n, 'short').replace(/, Year.*/, '')}</span>${fest ? `<img class="ico" id="tw-fest" src="../art/ui/${FESTIVALS[fest.key].icon}.png" alt="" width="18" height="18"><em>${esc(its)}</em>` : ''}<img class="ico" id="tw-season" src="../art/ui/${SEASONS[seasonNow()].icon}.png" alt="${SEASONS[seasonNow()].name}" width="18" height="18">`); ck.title = `${fest ? `${its}, day ${fest.nth} of ${fest.days} · ` : ''}${SEASONS[seasonNow()].name}${D.turn.spell ? ', whatever the calendar says' : ''} · ${dateName(g.n, 'short')}`; }
  // the four stats, as they stand now (floors grow them; how much each floor adds is for players to work out)
  $('tw-stats').textContent = `${mine ? 'Your' : 'Their'} stats: ` + STATS.map(([k, label]) => `${label} ${Math.floor(S.tw.stats[k] ?? 0)}`).join(' · ') + ' ›';
  $('tw-stats').title = STATS.map(([, label, what]) => `${label}: ${what}`).join('\n');
  if (!$('wiz-card').classList.contains('hidden')) fillWiz();
  $('tw-zoom').classList.toggle('hidden', !!f); zoomButtons();
  $('tw-up').classList.toggle('hidden', !f); $('tw-prev').classList.toggle('hidden', !f); $('tw-next').classList.toggle('hidden', !f);
  if (f){ const ids = S.tw.floors.map(q => q.idx), i = ids.indexOf(f.idx); $('tw-prev').disabled = i <= 0; $('tw-next').disabled = i >= ids.length - 1; }
  $('tw-mine').classList.toggle('hidden', mine);
  const feast = S.tw.feast_until ? ` Victory feast: every floor works ${S.tw.rules.feast_pct}% better until ${new Date(S.tw.feast_until).toLocaleTimeString(undefined, {weekday: 'short', hour: 'numeric', minute: '2-digit'})}.` : '';
  $('tw-hint').textContent = f ? `${messLine(f)}${(KINDS[f.kind] || KINDS.hearth).does}${f.kind === S.tw.affinity ? ' Your school runs this floor half again as well.' : ''} Swipe sideways for the next floor, or tap “Whole tower” to zoom out.`
    : 'Tap a floor to look inside. Drag to scroll up and down the tower, and pinch or tap + to look closer.' + feast;
  $('lanes').classList.toggle('hidden', !mine && !(S.me && S.me.tower));
  $('lanes').classList.toggle('visiting', !mine);   // visitors only see the Defenses lane, to help or tidy
  // minions lane
  const named = S.tw.apprentices.length, wis = S.tw.stats.wisdom, full = L.minions >= S.tw.beds - .01;
  $('ln-minions').textContent = `${Math.floor(L.minions)} of ${S.tw.beds} nooks`;
  $('ln-app').textContent = S.tw.conjuring
    ? `Your ${named} apprentices are conjuring minions on their own (+${fmt(S.tw.rates.minions)} a minute).${S.tw.floors.some(q => q.kind === 'hall') ? ' The Conjuring Hall helps.' : ' A Conjuring Hall would add more.'}`
    : `Conjure minions to do the work. Your Wisdom (${wis}) makes each spell stronger. At ${S.tw.conjure_at} minions, your apprentices learn to conjure them on their own.`;
  $('conjure').disabled = full;
  if (full) $('ln-app').textContent = `Every nook is full. Each new floor makes room for ${S.tw.nooks_per_floor} more minions${S.tw.nooks_floor ? `, and Minion Nooks for ${S.tw.nooks_per_floor + S.tw.nooks_floor}` : ''}.` + (S.tw.conjuring ? ' Your apprentices will keep conjuring as room opens up.' : '');
  teaLane(L); messes(L, f);
  // floors lane
  $('ln-floors').textContent = `${S.tw.floors.length} built`;
  $('building').classList.toggle('hidden', !S.tw.building);
  if (S.tw.building){
    $('build-prog').value = L.done / S.tw.building.need;
    // the count sits beside the bar at a fixed width, so the button under it never moves while you hold it
    $('build-count').textContent = `${Math.floor(L.done)} / ${S.tw.building.need}`;
    $('ln-floor').textContent = `Raising a ${kname(S.tw.building.kind)}.`
      + (S.tw.builders ? ` Builders are laying ${fmt(S.tw.rates.stones)} stones a minute.` : ` After ${S.tw.builders_after} floors, idle minions start building on their own.`);
    // an extra crew: the price is an hour of the tower's Mana to start with, and climbs until midnight (wb.crew_offer)
    const C = S.tw.crew, b = $('crew'); b.classList.toggle('hidden', !C || !mine);
    if (C){
      const html = `Hire a crew for ${fmt(C.mana)} Mana <span class="small">lays ${fmt(C.stones)} stones at once${C.hired ? `. ${C.hired} hired today, and each asks for more` : ''}</span>`;
      if (b.dataset.html !== html) b.innerHTML = b.dataset.html = html;
      b.disabled = L.mana < C.mana; b.dataset.mana = C.mana;
    }
  } else $('ln-floor').textContent = `The next floor costs ${S.tw.floor_cost} Mana or more (a kind you already have costs extra).${S.tw.foreman ? ' Your Foreman starts the next floor on his list when there is Mana.' : ''}`;
  meanwhile(L, mine);
  // with a Foreman you queue floors; he builds the front of the list, and with nothing on it the builders wait for you
  const Q = S.tw.queue || [], room = Q.length < (S.tw.queue_slots || 0);
  $('queue-wrap').classList.toggle('hidden', !S.tw.foreman);
  if (S.tw.foreman){
    $('queue-note').textContent = Q.length
      ? `The Foreman's list (${Q.length} of ${S.tw.queue_slots}). He starts it once the builders are free and there is Mana.`
      : `The Foreman's list is empty${S.tw.building ? '' : ', so the builders are waiting'}. Tap a floor below to queue it.`;
    const ol = $('queue'), qsig = Q.join();
    if (ol.dataset.sig !== qsig){ ol.dataset.sig = qsig; ol.innerHTML = '';
    Q.forEach((k, i) => { const li = document.createElement('li'); li.textContent = kname(k) + (k === S.tw.affinity ? ' ✦' : '');
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Take ${kname(k)} off the list`);
      x.onclick = () => act({act:'unqueue', n:i + 1, kind:k}); li.appendChild(x); ol.appendChild(li); }); }
  }
  const pick = $('build-pick');
  const picking = S.tw.foreman ? room : !S.tw.building;
  pick.classList.toggle('hidden', !picking);
  // floors unlock as the tower grows; counting what is already being built or queued
  const height = S.tw.floors.length + (S.tw.foreman ? Q.length + (S.tw.building ? 1 : 0) : 0), U = S.tw.unlocks || {};
  const kinds = Object.keys(KINDS).filter(k => k !== 'hearth').sort((a, b) => (height >= (U[a] || 0)) === (height >= (U[b] || 0)) ? 0 : height >= (U[a] || 0) ? -1 : 1);
  const sug = S.tw.you ? suggestFloors(S.tw) : [];
  // how many of each kind stand already, and how many are being raised or wait on the Foreman's list
  const count = (list, k) => list.filter(q => q === k).length, standing = S.tw.floors.map(f => f.kind);
  const coming = [...(S.tw.building ? [S.tw.building.kind] : []), ...(S.tw.foreman ? Q : [])];
  const bsig = picking ? JSON.stringify([sug, kinds, coming, height, S.tw.foreman, S.tw.affinity, S.tw.floor_cost, standing, kinds.map(k => L.mana >= Math.round(S.tw.floor_cost * (S.tw.kind_growth || 1) ** count(standing, k)))]) : '';
  if (pick.dataset.sig !== bsig){ pick.dataset.sig = bsig; pick.innerHTML = ''; }
  // the floors still locked wait in a fold at the end, with the next one to open named on it
  const shut = kinds.filter(k => height < (U[k] || 0)), soon = Math.min(...shut.map(k => U[k]));
  const rest = picking && !pick.children.length && shut.length > 1 ? later('floors', `${shut.length} more floors unlock as the tower grows (next at ${soon} floors)`) : null;
  if (rest){ rest.box.className = 'picks'; }
  if (picking && !pick.children.length) for (const k of kinds){
    const b = document.createElement('button'); b.type = 'button'; b.dataset.kind = k;
    const locked = height < (U[k] || 0);
    // every floor of a kind already standing makes the next one of it dearer
    const have = count(standing, k), due = count(coming, k);
    const cost = Math.round(S.tw.floor_cost * (S.tw.kind_growth || 1) ** have);
    const tally = [have ? `${have} built` : '', due ? `${due} on the way` : ''].filter(Boolean).join(', ') || 'Not built yet';
    const tip = sug.find(x => x.kind === k);   // a gentle star for a good next floor
    b.innerHTML = `<b>${tip ? '<span class="star" aria-hidden="true">★</span> ' : ''}${KINDS[k].name}${k === S.tw.affinity ? ' ✦' : ''}</b>${locked ? '' : `<em class="have${have || due ? '' : ' none'}">${tally}</em>`}<span>${locked ? `Unlocks at ${U[k]} floors.` : `${KINDS[k].does}${S.tw.foreman ? '' : ` <i class="cost">${cost} Mana</i>`}`}</span>${tip ? `<em class="why">Suggested: ${tip.why}</em>` : ''}`;
    b.classList.add('pictured'); b.prepend(cardPic('floor', k));
    if (tip) b.classList.add('suggest');
    b.dataset.cost = cost;
    if (locked){ b.disabled = true; b.classList.add('locked'); }
    else if (S.tw.foreman) twoTap(b, 'floor:' + k, 'Queue?', async () => {
      const err = await act({act:'queue', kind:k}), q = S.tw.queue || [];
      say($('build-pick'), err || `${KINDS[k].name} added to the Foreman's list (number ${q.length} of ${S.tw.queue_slots}).`, !err);
    });
    else { b.disabled = L.mana < cost; twoTap(b, 'floor:' + k, 'Build?', async () => {
      const err = await act({act:'build', kind:k});
      say($('build-pick'), err || `Building a ${KINDS[k].name}. Lay stones to raise it, or wait for builders.`, !err);
    }); }
    (rest && locked ? rest.box : pick).appendChild(b);
  }
  if (rest) pick.appendChild(rest.el);
  $('clipboard').classList.toggle('hidden', !S.tw.foreman || S.tw.clipboard_lore == null);
  if (S.tw.clipboard_lore != null){ $('clipboard').textContent = `A bigger clipboard (${S.tw.clipboard_lore} Lore): ${S.tw.clipboard_more === 1 ? 'one more place' : `${S.tw.clipboard_more} more places`} on the Foreman's list`; $('clipboard').disabled = L.lore < S.tw.clipboard_lore; }
  $('hire').classList.toggle('hidden', S.tw.foreman);
  $('hire').textContent = `Hire a Foreman (${S.tw.foreman_lore} Lore): builds the floors you queue`;
  $('hire').disabled = L.lore < S.tw.foreman_lore;
  research(L);
  defenses(L);
  // named apprentices
  $('named-sum').textContent = `${mine ? 'Your' : 'Their'} named apprentices (${named})`;
  const ul = $('named'), away = (C.away || []), guests = S.tw.visitors || [],
        nsig = JSON.stringify([S.tw.id, S.tw.apprentices.map(a => [a.id, a.name, a.away, a.work, a.doing]), S.tw.floors.map(f => f.kind), away, guests.map(g => g.id)]);
  if (ul.dataset.sig !== nsig){ ul.dataset.sig = nsig;
  // the list is written again whenever anyone starts something new, so the pictures are kept and moved over
  const faces = new Map([...ul.querySelectorAll('canvas.face')].map(c => [c.dataset.name, c])), face = n => { const c = faces.get(n); faces.delete(n); return c || faceOf(n); };
  ul.innerHTML = '';
  let here = 0;
  S.tw.apprentices.forEach(a => { const li = document.createElement('li'); const b = document.createElement('button'); b.type = 'button'; b.className = 'who'; b.textContent = a.name;
    b.dataset.app = a.id; b.onclick = () => openApprentice(a.id);
    const gone = a.away && away.find(x => x.id === a.id);
    const work = a.work != null ? S.tw.floors.find(q => q.idx === a.work) : S.tw.floors[here++ % S.tw.floors.length];
    const say = document.createElement('span'); say.className = 'say'; say.append(b, ` ${a.quirk}. ${gone ? `Away for tea at ${gone.at}.` : `${worksIn(work.kind)}.${a.doing ? ` Now ${a.doing}.` : ''}`}`); li.append(face(a.name), say); ul.appendChild(li); });
  // apprentices from other towers spending the evening here: tap to read their card
  guests.forEach(g => { const li = document.createElement('li'); li.className = 'guest'; const b = document.createElement('button'); b.type = 'button'; b.className = 'who'; b.textContent = g.name;
    b.dataset.app = g.id; b.onclick = () => openApprentice(g.id);
    const fl = S.tw.floors.find(q => q.idx === g.at);
    const say = document.createElement('span'); say.className = 'say'; say.append(b, ` Visiting from ${g.from}'s tower${fl ? `, in the ${(KINDS[fl.kind] || {}).name || fl.kind}` : ''}.`); li.append(face(g.name), say); ul.appendChild(li); }); }
  drawFaces();
  // the tower's own small news; the chronicle keeps to world history
  const log = S.tw.log || [], lsig = log.length + (log[0] ? log[0].at + log[0].text : '');
  $('log-wrap').classList.toggle('hidden', !log.length);
  if ($('tlog').dataset.sig !== lsig){
    $('tlog').dataset.sig = lsig;
    byDay($('tlog'), log, e => dayAt(e.at), (li, e) => { stamp(li, e.at); li.append(e.text); });
  }
  $('log-sum').textContent = `${mine ? 'Your' : 'Their'} tower's log`;
  syncTomes();
  syncJump();
  if (S.view === 'tower' && !welcomeBack()) maybeReplay();
  chips();
}
// ---------------------------------------------------------------- research
const big = n => Math.floor(n).toLocaleString('en-US');   // late studies run to thousands of pages and tens of thousands of Lore
function research(L){
  const ups = S.tw.upgrades || [], lv = k => (S.tw.levels || {})[k] || 0;
  const done = ups.reduce((n, u) => n + lv(u.key), 0);
  $('ln-rs').textContent = ups.length ? `${done} of ${ups.reduce((n, u) => n + u.max, 0)} studied` : '';
  const cur = S.tw.research, U = cur && ups.find(u => u.key === cur.key);
  $('studying').classList.toggle('hidden', !cur);
  if (!S.tw.can_research) $('rs-note').textContent = 'Build a Library or a Scriptorium to start research. Studies cost Lore and make the whole tower better.';
  else if (cur){
    $('rs-prog').value = L.read / cur.need;
    $('rs-count').textContent = `${big(L.read)} / ${big(cur.need)}`;
    $('rs-note').textContent = `Studying ${U ? U.name : cur.key} (level ${lv(cur.key) + 1}).`
      + (S.tw.rates.pages > 0 ? ` Scribes are turning ${S.tw.rates.pages < .1 ? 'less than 0.1' : fmt(S.tw.rates.pages)} pages a minute.` : ' Minions in a Library or Scriptorium turn pages on their own.');
  } else $('rs-note').textContent = S.tw.archivist ? 'Pick a study for the Archivist\'s list. Lore is paid when it starts.' : 'Pick a study. It costs Lore up front, then pages to read.';
  // with an Archivist you list studies; the scribes start the top one when they are free, and wait when the list is empty
  const A = S.tw.archivist && S.tw.can_research, RQ = S.tw.study_queue || [], rroom = RQ.length < (S.tw.study_slots || 0);
  $('rs-queue-wrap').classList.toggle('hidden', !A);
  if (A){
    const top = RQ[0] && ups.find(u => u.key === RQ[0]);
    $('rs-queue-note').textContent = RQ.length
      ? `The Archivist's reading list (${RQ.length} of ${S.tw.study_slots}). The next study starts when the scribes are free${top && L.lore < top.cost ? ` and you have ${big(top.cost)} Lore` : ''}.`
      : `The Archivist's reading list is empty${cur ? '' : ', so the scribes are waiting'}. Tap a study below to list it.`;
    const ol = $('rs-queue'), qsig = RQ.join();
    if (ol.dataset.sig !== qsig){ ol.dataset.sig = qsig; ol.innerHTML = '';
    RQ.forEach((k, i) => { const u = ups.find(x => x.key === k), li = document.createElement('li'); li.textContent = u ? u.name : k;
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Take ${u ? u.name : k} off the list`);
      x.onclick = () => act({act:'unlist_study', n:i + 1, kind:k}); li.appendChild(x); ol.appendChild(li); }); }
  }
  const lb = $('longer-list');
  lb.classList.toggle('hidden', !A || S.tw.list_lore == null);
  if (A && S.tw.list_lore != null){ lb.textContent = `A longer reading list (${S.tw.list_lore} Lore): ${S.tw.list_more === 1 ? 'one more place' : `${S.tw.list_more} more places`} on the Archivist's list`; lb.disabled = L.lore < S.tw.list_lore; }
  // a study counts as spoken for once it is being read or is on the list
  const taken = k => lv(k) + (cur && cur.key === k ? 1 : 0) + RQ.filter(q => q === k).length;
  const picking = S.tw.can_research && (A ? rroom : !cur);
  const pick = $('rs-pick');
  pick.classList.toggle('hidden', !picking);
  const st = S.tw.you ? suggestStudy(S.tw) : null;
  const rsig = picking ? JSON.stringify([st, A, RQ, cur && cur.key, ups.map(u => [u.key, u.level, u.cost, L.lore >= u.cost])]) : '';
  if (pick.dataset.sig !== rsig){ pick.dataset.sig = rsig; pick.innerHTML = ''; }
  const full = ups.filter(u => u.level >= u.max);
  const rest = picking && !pick.children.length && full.length > 1 ? later('studied', `Fully studied (${full.length})`) : null;
  if (rest) rest.box.className = 'picks';
  if (picking && !pick.children.length) for (const u of ups){
    const b = document.createElement('button'); b.type = 'button'; b.dataset.up = u.key;
    const maxed = u.level >= u.max;
    const tip = st && st.key === u.key;
    b.innerHTML = `<b>${tip ? '<span class="star" aria-hidden="true">★</span> ' : ''}${esc(u.name)} <span class="lv">${'●'.repeat(u.level)}${'○'.repeat(u.max - u.level)}</span></b><span>${esc(u.does)}${maxed ? ' Fully studied.' : ` ${big(u.cost)} Lore.`}</span>${tip ? `<em class="why">Suggested: ${st.why}</em>` : ''}`;
    b.classList.add('iconed'); b.prepend(cardPic('study', u.key));
    if (tip) b.classList.add('suggest');
    if (A){ b.disabled = taken(u.key) >= u.max; twoTap(b, 'study:' + u.key, 'List?', async () => {
      const err = await act({act:'list_study', kind:u.key}), q = S.tw.study_queue || [];
      say($('rs-pick'), err || (S.tw.research && S.tw.research.key === u.key && !q.includes(u.key) ? `Studying ${u.name}.` : `${u.name} added to the Archivist's list (number ${q.length} of ${S.tw.study_slots}).`), !err);
    }); (rest && maxed ? rest.box : pick).appendChild(b); continue; }
    b.disabled = maxed || L.lore < u.cost;
    twoTap(b, 'study:' + u.key, 'Study?', async () => {
      const err = await act({act:'research', kind:u.key});
      say($('rs-pick'), err || `Studying ${u.name}. Your scribes will read it, and you can help.`, !err);
    });
    (rest && maxed ? rest.box : pick).appendChild(b);
  }
  if (rest) pick.appendChild(rest.el);
  $('archivist').classList.toggle('hidden', !S.tw.can_research || S.tw.archivist);
  $('archivist').textContent = `Hire an Archivist (${S.tw.archivist_lore} Lore): keeps a reading list of studies for you`;
  $('archivist').disabled = L.lore < S.tw.archivist_lore;
}

const SHELF = {prank: 'Pranks', gift: 'Gifts', decoration: 'Decorations'};
export function renderShop(){
  const s = S.tw.shop, lane = $('lane-odd');
  // the shop opens for a new wizard with their first Odd Thing (or the first present somebody leaves them)
  lane.classList.toggle('hidden', !s || !!S.tw.you && s.odd < 1 && !(S.tw.pranks || []).length && !s.items.some(i => i.owned));
  if (!s) return;
  const mine = !!S.tw.you;
  $('ln-odd').textContent = `${Math.floor(s.odd)} Odd Things${s.off ? ` · ${s.off}% off for Mischief` : ''}`;
  $('odd-note').textContent = mine ? `Decorate your tower. Visit another tower to play a prank or send a gift.${S.tw.no_pranks ? ' Your No Pranks gnome is out (Settings).' : ''}`
    : S.tw.no_pranks ? 'A No Pranks gnome stands guard here, so gifts only.'
    : s.prank_ready ? 'One prank a day, and every prank has an upside for them.' : `You have played your prank for today. The next one is ready in ${wait(toPacificMidnight())}. Gifts are always welcome.`;
  const pr = $('odd-pranked'); pr.classList.toggle('hidden', !(S.tw.pranks || []).length);
  const sigP = (S.tw.pranks || []).map(p => p.item + p.from).join();
  if (pr.dataset.sig !== sigP){
    pr.dataset.sig = sigP; pr.innerHTML = '';
    for (const p of S.tw.pranks || []){ const li = document.createElement('li'); li.textContent = `${p.kind === 'gift' ? 'A gift' : 'A prank'} from ${p.from}: ${p.name}. ${p.does}`; pr.appendChild(li); }
  }
  const shelves = mine ? ['decoration'] : ['prank', 'gift'];
  const sig = [mine, Math.floor(s.odd), s.prank_ready, S.tw.no_pranks, s.items.map(i => i.key + i.price + i.owned + i.active + i.locked).join()].join('|');
  const box = $('odd-shelves');
  if (box.dataset.sig !== sig){
    box.dataset.sig = sig; box.innerHTML = '';
    for (const k of shelves){
      // each shelf folds on its own; the heading says how many you have
      const items = s.items.filter(x => x.kind === k), have = items.filter(i => i.owned).length;
      const shelf = document.createElement('div'); shelf.className = 'sub shelf'; shelf.id = 'shelf-' + k;
      const h = document.createElement('h4'); h.textContent = SHELF[k] + (k === 'prank' ? ' (one a day)' : '') + ' ';
      const n = document.createElement('span'); n.className = 'muted small'; n.textContent = have ? `${have} of ${items.length} on your tower` : `${items.length}`;
      h.appendChild(n); shelf.appendChild(h);
      const row = document.createElement('div'); row.className = 'picks'; row.dataset.shelf = k;
      for (const i of items){
        const b = document.createElement('button'); b.type = 'button'; b.dataset.item = i.key;
        // the Joke Shop's pranks need one in your own tower
        const why = i.owned ? 'On your tower.' : i.active ? 'They already have one.' : i.locked ? `Needs a ${kname(i.needs)} in your tower.` : '';
        b.innerHTML = `<b>${esc(i.name)}</b><span>${esc(i.does)} ${why ? `<i>${why}</i>` : `<i class="cost"><img class="ico" src="../art/ui/odd.png" alt="" width="14" height="14">${i.price} Odd Things</i>`}</span>`;
        b.classList.add('pictured'); b.prepend(cardPic('shop', i.key));
        b.disabled = i.owned || i.active || i.locked || s.odd < i.price || (k === 'prank' && (!s.prank_ready || S.tw.no_pranks));
        if (i.owned) b.setAttribute('aria-pressed', 'true');
        const ask = k === 'prank' ? 'Prank?' : k === 'gift' ? 'Send?' : 'Buy?';
        twoTap(b, 'shop:' + i.key, ask, async () => {
          const err = await buy(i.key, k === 'decoration' ? null : S.tw.id);
          if (!err) sfx(k === 'prank' ? 'prank' : 'ui_confirm');
          say($('odd-shelves'), err || (k === 'prank' ? `${i.name}: prank played on ${S.tw.name}.` : k === 'gift' ? `${i.name} sent to ${S.tw.name}.` : `${i.name} is on your tower.`), !err);
        });
        row.appendChild(b);
      }
      shelf.appendChild(row); box.appendChild(shelf); subFold(shelf);
    }
  }
}
const buy = (item, tower) => spend(async () => {
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_shop', {spell:store.spell, item, tower})); renderTower(); return null; }
  catch (err){ $('e-tower').textContent = err.message; return err.message; }
});
// a floor's mess, in words: "Messy: working at 40%. The cauldron is full of goose feathers."

function messLine(f){
  if (!f || !f.mess_level) return '';
  const work = f.mess_level >= 3 ? 'stopped until it eases or somebody tidies' : `working at ${Math.round((f.works ?? 1) * 100)}%`;
  return `${MESS[f.mess_level]}: ${work}. ${f.mess_text || ''} `;
}

// ---------------------------------------------------------------- an apprentice's life: tap a name to read it
let app = null;
async function openApprentice(id){
  $('e-tower').textContent = '';
  try { app = await rpc('wb_apprentice', {spell:store.spell, id}); sfx('apprentice_chatter'); }
  catch (err){ $('e-tower').textContent = err.message; return; }
  closeBook();   // the two cards sit in the same spot
  $('ap-name').textContent = app.name; $('ap-pic').src = portrait(app.name, app.floor.kind).toDataURL();
  const now = app.today && app.today.now;
  $('ap-about').textContent = `${app.name} ${app.quirk}. ${app.away ? `Away for tea at ${app.away.at}, until the kettle is on again at home.` : `${worksIn(app.floor.kind)}.`}`
    + (now && !app.away ? ` Now ${now.doing}.` : '');
  dayList(app);
  const tl = $('ap-traits'); tl.innerHTML = '';
  for (const [k, v] of [['Likes', app.likes.join(' and ')], ['Afraid of', app.fear], ['Dreams of', app.goal], ['Strength', app.strength], ['Weakness', app.weakness]]){
    const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = k + ': '; li.append(b, v); tl.appendChild(li);
  }
  $('ap-bio').textContent = (app.home ? `Grew up ${app.home}. Used to be ${app.before}. Came to the tower ${app.why}.` : '')
    + (app.condition ? `${app.home ? ' ' : ''}These days ${app.name.split(' ')[0]} ${app.condition}.` : '');
  $('ap-now').textContent = app.now && app.now.length ? `Right now: ${app.now.join(', ')}.` : '';
  const sl = $('ap-story');
  byDay(sl, app.story || [], m => dayOf(m.day), (li, m) => li.append(m.text));
  $('ap-story-wrap').classList.toggle('hidden', !sl.children.length);
  // a crush only ever reaches this card on the side of the one who has it (wb_apprentice)
  const who = k => app.people.filter(p => p.kind === k).map(p => p.tower ? `${p.name} of ${p.tower}` : p.name);
  const people = [['promised', 'Promised to'], ['sweetheart', 'Sweetheart'], ['courting', 'Courting'], ['crush', 'Sweet on'], ['best', 'Best friend'], ['mentor', 'Mentor'],
    ['mentee', 'Looking out for'], ['friend', 'Friends'], ['rival', 'Rival']].map(([k, label]) => who(k).length && `${label}: ${names(who(k))}.`);
  $('ap-people').textContent = [...people,
    (app.pets || []).length && `${app.pets.length > 1 ? 'Pets' : 'Pet'}: ${names(app.pets.map(p => p.kind === 'stick' ? `${p.name}, a very good stick` : `${p.name} the ${p.kind}`))}.`].filter(Boolean).join(' ')
    || 'Still getting to know everyone.';
  const dl = $('ap-diary'); dl.innerHTML = '';
  for (const d of app.diary){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = dayName(d.day, 'long'); li.append(b, d.text); dl.appendChild(li); }
  closeWiz(false);
  if (!wideUI.matches && $('app-card').classList.contains('hidden')){ cardDrawer = !$('s-tower').classList.contains('closed'); setDrawer(false, false); }
  if ($('app-card').classList.contains('hidden')) cardFrom = document.activeElement;
  $('app-card').classList.remove('hidden'); $('app-card').scrollTop = 0;
  $('ap-close').focus({preventScroll:true});   // keyboard and screen-reader players land in the card
}
// closes the apprentice card; the drawer comes back if the card pushed it aside
let cardDrawer = false, cardFrom = null;
// the wizard's character sheet: tap the name on the scene (or the stats line in the panel).
// It shows the four stats as they stand and what each does, never how much a floor adds.
let wizDrawer = false, wizFrom = null;
let wizSig = '', wizPower = null, faceOn = false;
// what a tower is known for (wb.known_for): its own doings, never a place in a list
const times = (n, one, many) => n === 1 ? one : many.replace('#', fmt(n));
const KNOWN = {
  floor: x => `Building one more ${kname(x.kind)}. There are ${fmt(x.n)} so far.`,
  helped: x => times(x.n, 'Coming to a neighbour’s rescue.', 'Coming to the rescue of # neighbours.'),
  bigbads: x => times(x.n, 'Turning up when a Big Bad came.', 'Turning up for # Big Bads.'),
  gifts: x => times(x.n, 'Sending somebody a present this past month.', 'Sending # presents this past month.'),
  pranks: x => times(x.n, 'One prank this past month, never quite proven.', '# pranks this past month, none of them proven.'),
};
// the portrait: the wizard on a little dais under a night sky, with whatever its power brings
const FW = 64, FH = 80, faceL = new Layer(FW, FH), still = matchMedia('(prefers-reduced-motion: reduce)');
function faceBack(L){
  ['#120c30', '#171039', '#1c1442', '#22184b'].forEach((col, i) => L.rect(0, i*18, FW, 18, col));
  let sd = 7; const R = () => (sd = (sd*1664525 + 1013904223) >>> 0)/4294967296;
  for (let i = 0; i < 18; i++) L.rect(R()*FW, R()*56, 1, 1, R() > .8 ? '#fff6c8' : '#5a5290');
  L.rect(0, 71, FW, FH - 71, '#140f2c');
  for (let r = 0; r < 4; r++){ const hw = 22 - r*1.5; for (let x = -hw; x < hw; x += 4) L.rect(FW/2 + x + (r & 1)*2, 69 + r*2, 3, 2, r ? '#3a3360' : '#4c447a'); }
}
function drawFace(ms){
  const cv = $('wz-face'); if (!cv || !S.tw || !wizPower) return;
  const dpr = window.devicePixelRatio || 1, k = Math.max(1, Math.round((cv.clientWidth || 96)*dpr/FW));
  if (cv.width !== FW*k){ cv.width = FW*k; cv.height = FH*k; }
  const t = still.matches ? 2.2 : ms/1000, c = cv.getContext('2d');
  faceL.clear(); faceBack(faceL);
  const lt = drawPower(faceL, S.tw.look, FW/2, 70, wizPower, t, {frame:Math.floor(t*2) & 1});
  c.clearRect(0, 0, cv.width, cv.height); present(c, faceL, k); lights(c, lt, k);
}
function faceLoop(){
  if (faceOn) return; faceOn = true;
  const tick = ms => {
    if ($('wiz-card').classList.contains('hidden') || document.hidden){ faceOn = false; return; }
    drawFace(ms);
    if (still.matches){ faceOn = false; return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// back from another app with the card still open: the portrait moves again
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('wiz-card').classList.contains('hidden')) faceLoop(); });
function fillWiz(force = false){
  // redraw only when something changed: emptying the lists every second made the card jump to the top
  const sig = JSON.stringify([S.tw.id, S.tw.you, S.tw.name, S.tw.title, S.tw.look, STATS.map(([k]) => Math.floor(S.tw.stats[k] ?? 0)), S.tw.known_for, S.tw.rules && S.tw.rules.power]);
  if (!force && sig === wizSig) return; wizSig = sig;
  const t = S.tw, mine = t.you, sch = SCH[t.look.school] || {name: t.look.school}, d = describe(t.look, t.name, sch.name, t.title || '');
  $('wz-school').textContent = `${sch.name} wizard`;
  $('wz-name').textContent = d.title;
  const R = t.rules, st = t.stats || {}, tier = tierOf(st, R), ranks = ((R && R.power && R.power.ranks) || []).length, ul = $('wz-stats'); ul.innerHTML = '';
  for (const [k, label, what] of STATS){
    const v = Math.floor(st[k] ?? 0), r = rankOf(v, R), li = document.createElement('li'); li.dataset.stat = k; li.className = `r${r.i}`;
    li.innerHTML = `<b>${label}</b><span class="val"><span class="n">${v}</span><span class="rk">${esc(r.word)}${'★'.repeat(r.stars)}</span></span><small>${esc(what)}</small>${ranks > 1 ? `<span class="pips" aria-hidden="true">${Array.from({length:ranks}, (_, i) => `<i${i <= r.i ? ' class="on"' : ''}></i>`).join('')}</span>` : ''}`;
    ul.appendChild(li);
  }
  $('wz-tier').innerHTML = tier.word ? `<b>${esc(tier.word)}</b>` : '';
  wizPower = powerOf(st, R);
  $('wz-grow').textContent = mine ? 'Your stats grow as your tower does. Every kind of floor helps a different stat, some more than others.'
    : 'Stats grow as a tower does. Every kind of floor helps a different stat.';
  const list = (id, xs) => { const u = $(id); u.innerHTML = ''; for (const x of xs){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = x.from + ': '; li.append(b, x.text); u.appendChild(li); } };
  const seen = (t.known_for || []).filter(x => KNOWN[x.what]);
  $('wz-known').innerHTML = (seen.length ? seen.map(x => KNOWN[x.what](x)) : ['Nothing yet. The island is watching with interest.']).map(x => `<li>${esc(x)}</li>`).join('');
  list('wz-good', d.strengths); list('wz-bad', d.quirks);
}
export function openWiz(){
  if (!S.tw || !S.tw.look) return;
  closeCard(); closeBook();
  if ($('wiz-card').classList.contains('hidden')){
    wizFrom = document.activeElement;
    if (!wideUI.matches){ wizDrawer = !$('s-tower').classList.contains('closed'); setDrawer(false, false); }
  }
  fillWiz(true);
  $('wiz-card').classList.remove('hidden'); $('wiz-card').scrollTop = 0;
  faceLoop();
  $('wz-close').focus({preventScroll:true});
}
export function closeWiz(back = true){
  if ($('wiz-card').classList.contains('hidden')) return;
  $('wiz-card').classList.add('hidden');
  if (wizDrawer && back){ setDrawer(true, false); }
  wizDrawer = false;
  const from = wizFrom; wizFrom = null;
  if (back && from && from.isConnected && from.offsetParent) from.focus({preventScroll:true});
}
$('wz-close').onclick = () => closeWiz();
$('tw-stats').onclick = openWiz;
$('wiz-card').addEventListener('keydown', e => { if (e.key === 'Escape'){ e.preventDefault(); closeWiz(); } });
export function closeCard(){
  if ($('app-card').classList.contains('hidden')) return;
  $('app-card').classList.add('hidden');
  if (cardDrawer){ cardDrawer = false; setDrawer(true, false); }
  // back to the name that opened it, if it is still on the page and can be seen
  const from = cardFrom; cardFrom = null;
  if (from && from.isConnected && from.offsetParent) from.focus({preventScroll:true});
}
$('app-card').addEventListener('keydown', e => { if (e.key === 'Escape'){ e.preventDefault(); closeCard(); } });
$('ap-close').onclick = closeCard;
// follow them: open the floor they are on now and keep a light on them. As their day goes on
// (work, lunch, a soak in the Bathhouse, bed) the view goes with them from floor to floor.
$('ap-follow').onclick = () => {
  if (!app) return;
  follow.name = app.name; follow.id = app.id; follow.at = null; follow.moved = '';
  const now = app.today && app.today.now;
  S.floorIdx = now ? now.idx : app.floor.idx;
  closeCard(); renderTower();
};
export function unfollow(){ follow.name = null; follow.id = null; follow.at = null; follow.moved = ''; }
// keep the view on the apprentice being followed, and say what they are up to
let followLoad = 0;
function followStep(){
  const line = $('tw-follow'), a = follow.id && S.tw && S.tw.apprentices.find(x => x.id === follow.id);
  if (!a || a.away || a.at == null){ line.classList.add('hidden'); return; }
  if (follow.at !== null && a.at !== follow.at){
    const to = S.tw.floors.find(q => q.idx === a.at);
    follow.moved = to ? `${a.at > follow.at ? 'Up' : 'Down'} to the ${kname(to.kind)}. ` : ''; follow.movedAt = Date.now();
  }
  if (follow.moved && Date.now() - follow.movedAt > 20000) follow.moved = '';
  if (follow.at !== a.at && S.floorIdx !== null) S.floorIdx = a.at;
  follow.at = a.at;
  line.textContent = `${follow.moved}Following ${a.name}: ${a.doing}${a.until_m != null ? `, until ${hm(a.until_m % 1440)}` : ''}.`;
  line.classList.remove('hidden');
  // their next thing starts: ask the tower where they went
  if (a.until && Date.now() > Date.parse(a.until) + 2000 && Date.now() - followLoad > 10000){ followLoad = Date.now(); loadTower().catch(() => {}); }
}
$('tw-follow').onclick = () => { if (follow.id) openApprentice(follow.id); };
// the card's "Today": the whole day's timetable, with now picked out
function dayList(app){
  const ol = $('ap-day'), T = app.today; ol.innerHTML = '';
  $('ap-day-wrap').classList.toggle('hidden', !T || !T.blocks || !!app.away);
  if (!T || !T.blocks) return;
  $('ap-day-note').textContent = [T.off ? 'Today is their day off.' : '', ['An early bird.', '', 'Up late most nights.'][T.owl] || '',
    T.dorm ? '' : 'Sleeps by the Hearth: the tower has no Dormitory.'].filter(Boolean).join(' ');
  const t = Date.now();
  // only what has happened so far: the rest of their day is theirs to find out
  for (const b of T.blocks.filter(b => Date.parse(b.start) <= t)){
    const li = document.createElement('li'), tm = document.createElement('b');
    const end = Date.parse(b.end), start = Date.parse(b.start);
    li.className = end <= t ? 'done' : start <= t ? 'now' : '';
    if (li.className === 'now') li.setAttribute('aria-current', 'time');
    tm.textContent = hm(b.from);
    li.append(tm, ' ', b.doing[0].toUpperCase() + b.doing.slice(1));
    ol.appendChild(li);
  }
}
window.wbFollowing = () => follow.name;   // for tests
// a spell at a band after somebody else
export const throwSpell = (band, key) => spend(async () => {
  $('e-tower').textContent = '';
  try { await flush(); await rpc('wb_strike', {spell:store.spell, key, band}); sfx('spell_cast'); await loadTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
});
export const help = (attack, args) => spend(async () => {
  $('e-tower').textContent = '';
  try { await flush(); await rpc('wb_help', {spell:store.spell, attack, ...args}); sfx(args.mana ? 'mend' : 'spell_cast'); await loadTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
});
// pour the dangerously bitter tea out for a band coming for you (once per band)
export async function pour(attack){
  $('e-tower').textContent = '';
  try { await flush(); await rpc('wb_pour', {spell:store.spell, attack}); sfx('spell_cast'); await loadTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
}
// ---------------------------------------------------------------- Tea
// one line on why everyone is on edge: how close the trouble is, from the tower's own attack and Big Bad lists
function dreadLine(C){
  if (!(C.dread > 0)) return '';
  const now = Date.now() + S.clockSkew, mins = at => Math.max(0, Math.round((Date.parse(at) - now)/6e4));
  const a = (S.tw.attacks || []).find(x => (x.targets || []).some(z => z.id === S.tw.id) && x.arrives_at && Date.parse(x.arrives_at) > now);
  const bb = S.tw.bigbad && S.tw.bigbad.arrives_at && Date.parse(S.tw.bigbad.arrives_at) > now ? S.tw.bigbad : null;
  const away = m => m <= 1 ? 'a minute' : `${m} minutes`;
  const soon = a ? `A band is ${away(mins(a.arrives_at))} away. The apprentices keep peeking out of the windows.`
    : C.threat === 'band' ? 'A band is at the door. Nobody is getting much done.'
    : bb ? (mins(bb.arrives_at) > 90 ? `The Big Bad is ${Math.round(mins(bb.arrives_at)/60)} hours off, and everyone is dreading it.` : 'The Big Bad is nearly here. Some apprentices are hiding under the stairs.')
    : 'Everyone is dreading what is coming.';
  return soon + (S.tw.you ? ' A pledge to the fight and a cup of Tea would steady everyone.' : '');
}
function teaLane(L){
  const C = S.tw.teacup; if (!C) return;
  const mine = S.tw.you, x = Math.round(L.tea*100), target = Math.round(C.target*100), mood = teaMood(L.mood);
  $('ln-tea').textContent = `${MOODS[mood]} · ${Math.round(L.mood*100)}%`;
  const say = {calm:'The apprentices are calm and working well.', fine:'The apprentices are fine.',
    jittery:'The apprentices are jittery: slower work, more squabbles.', frazzled:'The apprentices are frazzled. Small accidents happen, and if it lasts, someone may go off to a neighbour\'s for a cup.'}[mood];
  const worry = [C.mess_pts > 0 && 'The mess is getting on everyone\'s nerves.',
    C.comfort < 1 && 'The tower feels a bit cramped and cheerless for its size.',
    C.relief > 0 && 'Everyone is still giddy with relief after the last fight.',
    dreadLine(C)].filter(Boolean).join(' ');
  $('tea-hint').textContent = mine ? 'Brew plenty of Tea to keep your apprentices in a good mood.' : 'Tea keeps apprentices in a good mood.';
  $('tea-note').textContent = `${say}${worry ? ' ' + worry : ''} Tea is at ${x}%: brewing ${Math.round(C.brew)} cups an hour, drinking ${Math.round(C.drink)}, so it is heading for ${target}%.`
    + (mine ? (C.target < S.tw.rules.moods.calm ? ' A bigger tower is a thirstier one: a Kitchen, a Garden or a Tea Room would brew more.' : '') + (C.duty ? ` ${C.duty} is on kettle duty today.` : '') : '');
  const who = [...(C.away || []).map(a => `${a.name} is away for tea at ${a.at}.`), ...(C.guests || []).map(g => `${g.name} from ${g.from}'s tower is staying here for the Tea.`)];
  $('tea-away').textContent = who.join(' '); $('tea-away').classList.toggle('hidden', !who.length);
  // Tea is only part of the Mood, and the number at the top of the lane is the Mood: a button says what it does to both
  const gives = t => `+${Math.round(t*100)}% Tea, +${Math.round(t*C.weights.tea*100)}% Mood`;
  const left = C.kettle_at ? Date.parse(C.kettle_at) - (Date.now() + S.clockSkew) : 0, boiling = left > 0;
  $('kettle').classList.toggle('hidden', !mine);
  $('kettle').disabled = boiling || L.tea >= .999;
  // a full pot can't take more, so say so instead of showing a dimmed button with no reason
  $('kettle').classList.toggle('cooling', boiling);
  $('kettle').textContent = boiling ? `The kettle is boiling… ready in ${wait(left)}` : L.tea >= .999 ? 'The pot is full: no kettle needed' : `Put the kettle on (${gives(Math.min(C.kettle, 1 - L.tea))})`;
  $('party').classList.toggle('hidden', !mine || !C.tearoom);
  $('party').disabled = !C.party_ready;
  $('party').classList.toggle('cooling', !C.party_ready);
  $('party').textContent = C.party_ready ? `Throw a tea party (${gives(C.party)} for every tower in reach)` : `Tea party thrown today · next in ${wait(toPacificMidnight())}`;
  const canPot = !mine && S.me && S.me.tower;
  $('pot').classList.toggle('hidden', !canPot);
  if (canPot){
    const far = Math.hypot((S.tw.x ?? S.me.tower.x) - S.me.tower.x, (S.tw.y ?? S.me.tower.y) - S.me.tower.y) > (S.tw.reach || 200);
    $('pot').disabled = far; $('pot').textContent = far ? 'Too far to send a pot (Mending reaches farther)' : `Send a pot of Tea (${gives(C.pot)}, costs ${C.pot_mana} Mana)`;
  }
}
const teaAct = args => spend(async () => {
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_tea', {spell:store.spell, ...args})); renderTower(); }
  catch (err){ $('e-tower').textContent = err.message; }
});
$('kettle').onclick = () => teaAct({act:'kettle'});
$('party').onclick = () => teaAct({act:'party'});
$('pot').onclick = () => teaAct({act:'pot', tower:S.tw.id});
// Messes sit with the Mood, since that is what they spoil: a full pot of Tea can't make up for goose
// feathers in the cauldron. Each mess in the list takes you to its room, and in a messy room a button
// floats in the middle saying what the whole room costs; press it and the minions mop on fast-forward.
const TIDY_MS = 2400;
function messes(L, f){
  const C = S.tw.teacup || {}, W = C.weights || {}, messy = S.tw.floors.filter(q => q.mess_level > 0);
  const can = !!(messy.length && S.me && S.me.tower), mine = S.tw.you, box = $('tidy'), pill = $('tw-tidy');
  box.classList.toggle('hidden', !can); pill.classList.toggle('hidden', !can && !S.tidying);
  if (!can && !S.tidying){ box.dataset.sig = ''; return; }
  const far = !mine && Math.hypot((S.tw.x ?? S.me.tower.x) - S.me.tower.x, (S.tw.y ?? S.me.tower.y) - S.me.tower.y) > (S.tw.reach || 200);
  const cost = S.tw.rules.tidy_mana, purse = mine ? L.mana : Infinity;   // a visitor's purse isn't on this page; the server checks it
  // how much Mood the mess is costing right now, from the server's own weights
  const lost = Math.round((W.mess || 0) * (1 - (C.tidy ?? 1)) * 100);
  const n = messy.length, rooms = `${n} messy room${n > 1 ? 's' : ''}`;
  const here = f && (f.mess_level > 0 || (S.tidying && S.tidying.idx === f.idx)) ? f : null;
  if (S.tw.teacup && n) $('ln-tea').textContent += ` · ${rooms}`;   // seen on the lane's heading even while it is folded
  // in a messy room the button floats in the middle of it; elsewhere it points the way to the worst mess
  pill.classList.toggle('room', !!here); pill.classList.toggle('busy', !!S.tidying);
  const broom = '<img class="ico" src="../art/ui/broom.png" alt="" width="20" height="20">'; pill.removeAttribute('aria-label');
  if (S.tidying){ repaint(pill, broom + 'The minions are on it…'); pill.disabled = true; pill.dataset.idx = ''; }
  else if (here){
    const all = cost * here.mess_level;
    const short = !far && purse < all ? ` (you have ${Math.floor(purse)})` : '';
    repaint(pill, broom + (far ? 'Too far to tidy (Mending reaches farther)' : `Tidy this room · ${all} Mana${short}`));
    pill.disabled = far || purse < all;
    pill.dataset.idx = here.idx; pill.dataset.levels = here.mess_level;
  } else {
    repaint(pill, `${broom}${rooms} ›`); pill.setAttribute('aria-label', `${rooms}: go tidy`); pill.disabled = false; pill.dataset.idx = '';
  }
  const sig = JSON.stringify([messy.map(q => q.idx + ':' + q.mess_level), far, lost, cost, mine]);
  if (box.dataset.sig === sig) return; box.dataset.sig = sig;
  box.innerHTML = n ? `<h4>${esc(rooms)}${lost > 0 ? ` <span class="muted small">costing ${lost}% Mood</span>` : ''}</h4>`
    + `<p class="small">${far ? 'This tower is out of your reach. Mending reaches farther.'
      : `${mine ? 'Tea can\'t fix a mess. ' : ''}Messy rooms work slower, and a Disaster stops one. Tap a room to go and tidy it: ${cost} Mana a level.`}</p>` : '';
  const row = document.createElement('div'); row.className = 'pledges';
  for (const q of messy){
    const b = document.createElement('button'); b.type = 'button'; b.dataset.tidy = q.idx;
    b.textContent = `${kname(q.kind)}: ${MESS[q.mess_level]} ›`;
    b.onclick = () => goTidy(q.idx); row.appendChild(b);
  }
  box.appendChild(row);
}
// go to a messy room: the worst one when none is named
export function goTidy(idx){
  if (!S.tw) return;
  if (idx == null){ const w = [...S.tw.floors].filter(q => q.mess_level > 0).sort((a, b) => b.mess_level - a.mess_level || a.idx - b.idx)[0]; if (!w) return; idx = w.idx; }
  unfollow(); S.floorIdx = idx;
  if (!wideUI.matches) setDrawer(false);   // on a phone the room needs the screen
  renderTower();
}
$('tw-tidy').onclick = () => {
  const p = $('tw-tidy'), i = p.dataset.idx;
  if (i !== '') return tidyRoom(Number(i), Number(p.dataset.levels) || 1);
  goTidy();
};
// the minions fast-forward through the mopping while the server takes the Mana and the mess
export const tidyRoom = (idx, levels) => spend(async () => {
  $('e-tower').textContent = '';
  const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 400 : TIDY_MS;
  S.tidying = {idx, at:performance.now(), ms}; renderTower(); sfx('mend');
  try {
    await flush();
    const [r] = await Promise.all([rpc('wb_tidy', {spell:store.spell, tower:S.tw.id, idx, levels}), new Promise(ok => setTimeout(ok, ms))]);
    S.tidying = null; took(r);
  } catch (err){ S.tidying = null; $('e-tower').textContent = err.message; }
  renderTower();
});
$('pledge').onclick = () => act({act:'pledge', n:Number($('pledge').dataset.pledge)});
$('tw-alert').onclick = () => { if (liveBattle()) return join(); setDrawer(true); reveal('lane-def'); };
// the control panel slides away and back; it remembers how you left it
const wideUI = matchMedia('(min-width: 900px)');
// keep: false for the panel stepping aside by itself (a card, a replay), so the player's own choice is kept
export function setDrawer(open, keep = true){
  // on phones the open panel would cover the apprentice's card, so the card closes first
  if (open && !wideUI.matches && !$('app-card').classList.contains('hidden')){ cardDrawer = false; $('app-card').classList.add('hidden'); }
  if (open && !wideUI.matches && !$('book-card').classList.contains('hidden')) closeBook();
  if ($('s-tower').classList.contains('closed') === open && keep) sfx(open ? 'ui_open' : 'ui_close');
  $('s-tower').classList.toggle('closed', !open);
  $('tw-handle').setAttribute('aria-expanded', open); $('tw-handle').setAttribute('aria-label', open ? 'Hide the controls' : 'Show the controls');
  if (keep) localStorage.setItem('wb.drawer', open ? 'open' : 'closed');
}
setDrawer(localStorage.getItem('wb.drawer') !== 'closed', false);
$('tw-handle').onclick = () => setDrawer($('s-tower').classList.contains('closed'));
$('res').onclick = $('visit-peek').onclick = e => {
  // the Arsenal tile opens the panel at the gear list
  if (e && e.target.closest && e.target.closest('.stat.arsenal')){ setDrawer(true); reveal('lane-def'); reveal('arsenal'); return; }
  setDrawer($('s-tower').classList.contains('closed'));
};
// keep the tower and the room clear of whatever part of the scene the panel covers
function measureInset(){
  const d = $('s-tower'); inset.b = 0; inset.r = 0; inset.t = 0;
  const fr = frame.getBoundingClientRect();
  // the siege hides the panel; its button bar takes the bottom, so the battle stands above it
  if (S.siege){
    const top = document.querySelector('#siege-hud .sg-top'), bar = document.querySelector('#siege-hud .sg-bottom');
    if (top && top.offsetParent) inset.t = Math.max(0, Math.min(fr.height*.3, top.getBoundingClientRect().bottom - fr.top));
    if (bar && bar.offsetParent) inset.b = Math.max(0, Math.min(fr.height*.5, fr.bottom - bar.getBoundingClientRect().top + 4));
    return;
  }
  if (d.classList.contains('hidden')) return;
  const r = d.getBoundingClientRect();
  if (wideUI.matches) inset.r = Math.max(0, Math.min(fr.width*.6, fr.right - r.left));
  else inset.b = Math.max(0, Math.min(fr.height*.7, fr.bottom - r.top));
  // the on-scene buttons stay in the visible part too
  const ctl = $('tw-ctl'); ctl.classList.toggle('short', fr.height - inset.b < 380); ctl.style.setProperty('--ib', inset.b + 'px'); ctl.style.setProperty('--ir', inset.r + 'px');
}
const replayDone = t => { if (replay.r && (t - replay.start >= REPLAY_SECONDS || S.floorIdx !== null || !S.tw.you)) endReplay(); };
export function drawTowerScreen(t, dt){
  measureInset();
  if (S.tw) replayDone(t);
  c.fillStyle = '#0b0920'; c.fillRect(0, 0, VW, VH*3);   // only until the tower and the pixel art have loaded
}
// the pixel art tower, floor and battle views
const pixelTowerDraw = (P, t, dt) => { measureInset(); drawPixelTower(P, t, dt, {...S.tw, building:S.tw.building ? {...S.tw.building, done:live().done} : null}); };
const pixelFloorDraw = (P, t, dt) => { measureInset(); drawPixelFloor(P, t, dt, S.tw, S.floorIdx); };
pixelFloorDraw.zoom = floorZoom;
// a wide window has room to stand closer to the tower, so its fronts and decorations read
pixelTowerDraw.zoom = () => frame.clientWidth >= 1000 ? 1.6 : 1;
const pixelBattleDraw = (P, t, dt) => { measureInset(); replayDone(t); replayBars(t); if (replay.r) drawPixelBattle(P, t, dt, S.tw); };
// the siege, live: the battle over your tower until the last wave (js/play/siege.js)
const pixelSiegeDraw = (P, t, dt) => { measureInset(); if (S.siege && S.siege.r) drawPixelBattle(P, t, dt, S.tw, S.siege); else drawPixelTower(P, t, dt, S.tw); };
// on a computer the fight is drawn twice as big: there is room, and the band is lost on the lawn otherwise
pixelBattleDraw.zoom = pixelSiegeDraw.zoom = () => { const b = frame.getBoundingClientRect(); return b.width >= 900 && b.height >= 560 ? 2 : 1; };
export const pixelTower = () => !S.tw ? null : replay.r ? pixelBattleDraw : S.siege ? pixelSiegeDraw : S.floorIdx === null ? pixelTowerDraw : pixelFloorDraw;
// taps, drags and swipes on the tower
let drag = null;
// a tap or scroll that starts on a card or a button over the scene belongs to it, not to the tower behind
const onTop = e => e.target instanceof Element && !!e.target.closest('.replay-card, .siege-hud, button, .onscene a');
// fingers on the whole tower: one drags, two pinch to zoom (js/play/pixeltower.js keeps the zoom)
const fingers = new Map();
const spread = () => { const [a, b] = [...fingers.values()]; return {d:Math.hypot(a.x - b.x, a.y - b.y), x:(a.x + b.x)/2, y:(a.y + b.y)/2}; };
const inFrame = (x, y) => { const r = frame.getBoundingClientRect(); return [x - r.left, y - r.top]; };
frame.addEventListener('pointerdown', e => {
  if (S.view !== 'tower' || onTop(e)) return;
  fingers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (fingers.size === 2 && S.floorIdx === null){ drag = {pinch:spread(), moved:99, x:e.clientX, y:e.clientY}; return; }
  drag = {x:e.clientX, y:e.clientY, moved:0, t:performance.now()};
});
frame.addEventListener('pointermove', e => {
  // a mouse over an apprentice in a room shows they can be clicked
  if (e.pointerType === 'mouse' && !e.buttons){ const r = frame.getBoundingClientRect();
    frame.style.cursor = S.view === 'tower' && S.floorIdx !== null && !onTop(e) && (personAt(e.clientX - r.left, e.clientY - r.top) || signAt(e.clientX - r.left, e.clientY - r.top)) ? 'pointer' : ''; }
  if (S.view !== 'tower' || !drag || !(e.buttons & 1) && e.pointerType === 'mouse') return;
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (drag.pinch){
    if (fingers.size < 2) return;
    const now = spread(), [fx, fy] = inFrame(now.x, now.y);
    zoomAt(now.d/Math.max(1, drag.pinch.d), fx, fy); panTower(now.x - drag.pinch.x, now.y - drag.pinch.y); zoomButtons();
    drag.pinch = now; return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dy) + Math.abs(dx);
  if (S.floorIdx === null) panTower(dx, dy);
  drag.y = e.clientY; if (S.floorIdx === null) drag.x = e.clientX;
});
const lift = e => { fingers.delete(e.pointerId); };
frame.addEventListener('pointercancel', e => { lift(e); drag = null; });
frame.addEventListener('pointerup', e => {
  lift(e);
  if (S.view !== 'tower' || !drag) return;
  // one finger still down after a pinch: let go of the pinch, and don't count it as a tap
  if (drag.pinch){ if (!fingers.size) drag = null; else { const [f] = fingers.values(); drag = {x:f.x, y:f.y, moved:99}; } return; }
  const dx = e.clientX - drag.x;
  if (S.floorIdx !== null && Math.abs(dx) > 50 && drag.moved > 40){ stepFloor(dx < 0 ? 1 : -1); drag = null; return; }
  // a tap on an apprentice in a room opens their card and diary
  if (drag.moved < 10 && S.floorIdx !== null){
    const r = frame.getBoundingClientRect(), who = personAt(e.clientX - r.left, e.clientY - r.top);
    if (who) openApprentice(who.id);
    else if (signAt(e.clientX - r.left, e.clientY - r.top) && S.tw.you){ setDrawer(true); reveal('lane-min'); }   // "Nobody works here yet"
  }
  if (drag.moved < 10 && S.floorIdx === null){
    const r = frame.getBoundingClientRect(), p = {x:(e.clientX - r.left)/r.width*VW, y:(e.clientY - r.top)/r.width*VW}, u = r.width/VW;
    // a tap on a visiting goose: it dances to a funky beat
    const g = gooseState.box;
    if (g && p.x >= g.x && p.x <= g.x + g.w && p.y >= g.y && p.y <= g.y + g.h){ danceGoose(); burst('goose_dance', DANCE_SECONDS); drag = null; return; }
    // a decoration does its trick; a room opens, tapped on its wall or its name
    const on = tapOn(e.clientX - r.left, e.clientY - r.top, hits.map(b => ({idx:b.idx, x:b.x*u, y:b.y*u, w:b.w*u, h:b.h*u})));
    if (on && on.decor){ if (!S.siege && !replay.r) poke(on.decor.key, {...on.decor, x:on.x, y:on.y}); }
    else if (on){ S.floorIdx = on.room; renderTower(); }
  }
  drag = null;
});
// scrolling climbs the tower (or pans it, zoomed in); ctrl+scroll and a trackpad pinch zoom
frame.addEventListener('wheel', e => {
  if (S.view !== 'tower' || S.floorIdx !== null || onTop(e)) return;
  e.preventDefault();
  if (e.ctrlKey){ const [fx, fy] = inFrame(e.clientX, e.clientY); zoomAt(Math.exp(-e.deltaY*.01), fx, fy); zoomButtons(); return; }
  const r = frame.getBoundingClientRect(), u = r.width*towerView().z/VW;   // CSS px per scene unit
  panTower(-e.deltaX*.8*u, -e.deltaY*.8*u);
}, {passive:false});
// the + and - buttons zoom on the middle of the part of the scene you can see
const zoomBy = f => { const r = frame.getBoundingClientRect(); zoomAt(f, (r.width - inset.r)/2, (r.height - inset.b)/2); zoomButtons(); };
$('tw-zin').onclick = () => zoomBy(1.5);
$('tw-zout').onclick = () => zoomBy(1/1.5);
function zoomButtons(){ const z = zoomShown(); $('tw-zin').disabled = z >= MAX_ZOOM - .01; $('tw-zout').disabled = z <= 1; }
export function visit(id){ closeCard(); closeWiz(); unfollow(); S.watching = id; S.floorIdx = null; S.tw = null; S.view = 'none'; show('tower'); }
window.wbDebugFloor = i => { S.floorIdx = i; renderTower(); };   // for screenshot tours
window.wbWatch = visit;   // look in on another tower, for tests
window.wbTowerHits = () => hits;   // where each floor is drawn, for tests
window.wbTowerZoom = () => zoomShown();   // how close the whole tower is drawn, for tests
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.view === 'tower' && S.floorIdx !== null){ S.floorIdx = null; renderTower(); } });
