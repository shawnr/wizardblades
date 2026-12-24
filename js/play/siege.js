// Battles, live. While the Big Bad is here, or a band is at your gate (the last minutes before it
// lands), opening your tower turns the whole screen into the battle. The foe is drawn over your
// tower (js/play/pixelbattle.js), the clock and what's going on sit on top, and your spells and
// gear moves are a bar along the bottom: tap any you know whenever it has come back (Wisdom and
// the tower's Mood bring them back sooner). Leave and a "Join" button waits in the header (and on
// the alarm on the tower) until it's over.
import { store, rpc } from '../api.js';
import { replay } from '../towerart.js';
import { S, $, esc, names, sNow } from './state.js';
import { sfx } from '../sound.js';
import { spellIcon } from './spellart.js';
import { show } from '../play.js';
import { took, flush, renderTower, loadTower, setDrawer, closeCard, closeWiz } from './tower.js';
import { closeBook } from './battle.js';
import { showHealth, hitsBetween } from './health.js';

const MOODW = {charge:'charging (Might)', sneak:'sneaky (Mischief)', scheme:'scheming (Wisdom)', muddle:'muddled (Luck and Any)'};
const MOOD_STAT = {charge:['might'], sneak:['mischief'], scheme:['wisdom'], muddle:['luck', 'any']};
// a gear kind's own word for a pile of n (wb.rules().gear)
const gearWord = x => { const k = ((S.tw.rules.gear || {}).kinds || []).find(g => g.key === x.gear); return k ? (x.n === 1 ? k.one : k.many) : x.gear; };
const STATW = {might:'Might', wisdom:'Wisdom', mischief:'Mischief', mending:'Mending', luck:'Luck', any:'Any'};
const clock = ms => { const s = Math.max(0, Math.round(ms/1000)); return `${Math.floor(s/60)}:${String(s % 60).padStart(2, '0')}`; };

// the Big Bad, if a wave of it is going on right now (by the clock, so it holds on the Map too)
export function liveBigBad(t = S.tw){
  const bb = t && t.bigbad;
  return bb && bb.wave >= 1 && bb.wave <= bb.waves_total && sNow() < new Date(bb.ends_at) ? bb : null;
}
// a band at your gate: after your tower, and in the last minutes before it lands
export function liveAttack(t = S.tw){
  const now = sNow();
  return ((t && t.attacks) || []).find(a => a.you && a.hud && a.fight_at && now >= new Date(a.fight_at) && now < new Date(a.arrives_at)) || null;
}
// whichever is on: a fight at the gate is short, so it goes first; the siege is still there after
export function liveBattle(t = S.tw){
  const a = liveAttack(t); if (a) return {mode:'attack', id:'a:' + a.id, a};
  const bb = liveBigBad(t); if (bb) return {mode:'siege', id:'b:' + bb.id, bb};
  return null;
}
// a wizard who walked away from a battle isn't pulled back in until they ask (or open the game afresh)
const LEFT = 'wb.siegeLeft';
const left = id => { try { return sessionStorage.getItem(LEFT) === String(id); } catch { return false; } };
const setLeft = id => { try { id == null ? sessionStorage.removeItem(LEFT) : sessionStorage.setItem(LEFT, String(id)); } catch {} };

export function openSiege(){
  const L = liveBattle(); if (!L || !S.tw || !S.tw.you) return;
  setLeft(null);
  if (S.siege && S.siege.id !== L.id) leaveSiege(false);
  if (!S.siege){
    closeCard(); closeWiz(false); closeBook();
    S.siege = {id:L.id, mode:L.mode, kind:L.mode === 'attack' ? 'attack' : 'bigbad', start:S.nowT, drawer:!$('s-tower').classList.contains('closed'),
      fx:[], hits:[], hp:null, r:null, at:0, ready:{}, recharge:{}, busy:null};
    setDrawer(false, false);
    S.floorIdx = null;
    document.body.classList.add('sieging');
    $('siege-hud').classList.remove('hidden');
    $('siege-hud').dataset.mode = L.mode;
    sfx('attack_warning');
  }
  renderSiege(L);
}
export function leaveSiege(remember = true){
  if (!S.siege) return;
  const was = S.siege; S.siege = null;
  if (remember) setLeft(was.id);
  document.body.classList.remove('sieging');
  $('siege-hud').classList.add('hidden');
  chatHome();
  if (was.drawer) setDrawer(true, false);
  joinButton();
  renderTower();
}

// every tower render: open the battle when it starts, close it when it ends, keep the HUD current
export function siegeTick(){
  const L = liveBattle(), mine = S.tw && S.tw.you;
  if (S.siege && (!L || L.id !== S.siege.id)){ leaveSiege(false); if (L && mine && S.view === 'tower' && !left(L.id)) openSiege(); }   // over: the result plays next
  else if (S.siege && (!mine || S.view !== 'tower')) leaveSiege();     // off to visit someone: that counts as leaving
  else if (!S.siege && L && mine && S.view === 'tower' && !left(L.id) && !replay.r && $('replay-card').classList.contains('hidden')) openSiege();
  else if (S.siege) renderSiege(L);
  joinButton();
}
// the way back in: in the header on every screen, while there is a battle and you aren't in it
function joinButton(){
  const L = S.me && S.me.tower && !S.siege ? liveBattle() : null;
  $('join-siege').classList.toggle('hidden', !L);
  if (L) $('join-what').textContent = L.mode === 'attack' ? ' the fight' : ' the siege';
}
$('join-siege').onclick = () => join();
export function join(){
  setLeft(null);
  // home to your own tower first: it loads, and the battle opens on it
  if (S.view !== 'tower'){ S.watching = null; show('tower'); return; }
  if (S.watching){ show('tower'); return; }
  openSiege();
}
// on the Map and the other screens the tower isn't re-rendered, so the button keeps its own clock
setInterval(() => { if (!document.hidden) joinButton(); }, 1000);

function renderSiege(L){
  if (!L || !S.siege) return;
  const now = Date.now(), beaten = L.mode === 'attack' && L.a.health && L.a.health.foe <= 0;   // a beaten band is settled at the next look
  const ends = L.mode === 'attack' ? renderFight(L.a) : renderWaves(L.bb);
  // a new wave (or the end) comes on the clock: look again a moment after, and every 5 s while here
  if (beaten && !S.siege.won) S.siege.won = now;   // a moment to enjoy it first
  if (!(beaten && now - S.siege.won < 1500) && (beaten || ends - now < 1000 || now - S.siege.at > 5000) && now - S.siege.at > 1500){ S.siege.at = now; loadTower().catch(() => {}); }
}
// both sides' health, and what landed since the last look floating up over the fighters
function health(h, foe, us){
  showHealth($('sg-hp'), h, {foe, us});
  const G = S.siege, was = G.hp;
  if (!h || (was && JSON.stringify(was) === JSON.stringify(h))) return;
  if (was) G.hits = [...G.hits.filter(x => S.nowT - x.t0 < 3), ...hitsBetween(was, h).map(x => ({...x, t0:S.nowT}))];
  G.hp = h;
}
// the Big Bad: five waves, each with a mood; the plan fires on its own, you tap on top
function renderWaves(bb){
  const n = bb.wave, ends = new Date(bb.wave_ends).getTime();
  const others = (bb.online || []).filter(x => !S.me || x !== S.me.name);
  S.siege.r = {id:bb.id, name:bb.name, kind:bb.kind, giant:bb.giant || null, traits:bb.traits || {}, band:bb.band || null, with:others, outcome:null};
  $('sg-name').textContent = bb.name;
  $('sg-wave').textContent = `Wave ${n} of ${bb.waves_total}`;
  $('sg-left').textContent = `${clock(ends - sNow())} left`;
  health(bb.health, 'The Big Bad', 'All the towers');
  const cur = (bb.moods || [])[n - 1], next = (bb.moods || [])[n];
  $('sg-mood').textContent = cur ? cur.says : '';
  pips(bb);
  $('sg-next').textContent = next ? `Next wave: ${MOODW[next.key]}.` : n < bb.waves_total ? 'Nobody can tell what the next wave will be like.' : 'This is the last wave.';
  $('sg-online').textContent = others.length ? `Here with you: ${names(others)}. Rally: your spells count ${S.tw.rules.rally_pct + S.tw.rules.rally_each_pct*others.length}% more.`
    : `Nobody else is here this wave. Being here still gives your spells a ${S.tw.rules.rally_pct}% Rally.`;
  $('sg-chat').classList.toggle('hidden', $('chat').classList.contains('hidden'));
  const nameOf = k => ([...(S.tw.spells || []), ...(bb.moves || [])].find(x => x.key === k) || {name:k}).name;
  $('sg-done').classList.toggle('hidden', !bb.cast);
  $('sg-done').textContent = bb.cast ? `Last cast: ${nameOf(bb.cast)}. Your plan casts ${nameOf(bb.plan_now || 'spark')} this wave as well.` : '';
  const found = (S.tw.spells || []).filter(x => x.level > 0), fav = cur && cur.key ? MOOD_STAT[cur.key] : null;
  bars(found, bb.moves || [], fav, bb);
  const wsig = JSON.stringify(bb.waves || []);
  if ($('sg-waves').dataset.sig !== wsig){
    $('sg-waves').dataset.sig = wsig; $('sg-waves').innerHTML = '';
    for (const w of bb.waves || []){
      const li = document.createElement('li'), held = w.power >= w.size;
      li.className = held ? 'held' : 'lost';
      li.textContent = `Wave ${w.wave}: ${held ? 'held' : 'pushed back'}, ${Math.round(w.power)} against ${Math.round(w.size)}${w.scared ? ` (${w.scared} ran off)` : ''}.${w.best ? ` Best: ${w.best}.` : ''}`;
      $('sg-waves').appendChild(li);
    }
  }
  return ends;
}
// five small shields: gold for a wave held, cracked for one that pushed you back, and the lit one is now
function pips(bb){
  const el = $('sg-pips'), was = Object.fromEntries((bb.waves || []).map(w => [w.wave, w.power >= w.size ? 'held' : 'lost'])), look = Array.from({length:bb.waves_total}, (_, i) => i + 1 === bb.wave ? 'now' : was[i + 1] || (i + 1 < bb.wave ? 'past' : 'next')), sig = look.join();
  if (el.dataset.sig === sig && el.childElementCount) return;
  el.dataset.sig = sig; el.innerHTML = look.map(k => `<i class="${k}"></i>`).join('');
}
// a band at the gate: a couple of minutes to throw everything at it before the fight is settled
function renderFight(a){
  const hud = a.hud || {}, ends = new Date(a.arrives_at).getTime(), they = a.solo ? 'it' : 'them';
  S.siege.r = {id:a.id, name:a.name, foe:a.foe, solo:a.solo, size:a.size, scared:a.scared, outcome:null, with:[]};
  $('sg-name').textContent = a.name;
  $('sg-wave').textContent = 'At the gate'; $('sg-pips').innerHTML = '';
  $('sg-left').textContent = `${clock(ends - sNow())} left`;
  $('sg-mood').textContent = a.health && a.health.foe <= 0 ? `${a.solo ? 'It has' : 'They have'} had enough. Watch ${they} run.` : `${a.solo ? 'It is' : 'They are'} at your gate. Everything you throw at ${they} now counts when the fight is settled.`;
  health(a.health, a.solo ? 'The beast' : 'The band', a.targets.length > 1 ? 'Your towers' : 'Your tower');
  const st = a.struck || {n:0};
  $('sg-next').textContent = st.n ? `You've struck ${st.n} time${st.n > 1 ? 's' : ''} so far.` : 'Nobody has struck yet.';
  $('sg-online').textContent = (hud.others || []).length ? `Striking with you: ${names(hud.others)}.` : '';
  $('sg-chat').classList.add('hidden');
  $('sg-waves').innerHTML = ''; $('sg-waves').dataset.sig = '';
  const nameOf = k => ([...(S.tw.spells || []), ...(hud.moves || [])].find(x => x.key === k) || {name:k}).name;
  $('sg-done').classList.toggle('hidden', !hud.last);
  $('sg-done').textContent = hud.last ? `Last strike: ${nameOf(hud.last)}.` : '';
  const ok = new Set(hud.spells || []), found = (S.tw.spells || []).filter(x => x.level > 0 && ok.has(x.key));
  bars(found, hud.moves || [], null, hud);
  return ends;
}
// the spell bar and the Arsenal: every spell and gear move you know that works here, with the stat
// it leans on; a mood marks the ones it favours. Each button drains as its spell comes back.
function bars(found, moves, fav, from){
  const sp = Number(from.speed) || 1, pct = Math.round(Math.abs(sp - 1)*100);
  $('sg-speed').textContent = sp >= 1.05 ? `Wisdom and a happy tower bring your spells back ${pct}% faster.`
    : sp <= .95 ? `Your apprentices' Mood is low, so spells come back ${pct}% slower. A pot of tea would help.` : 'Your spells come back at an ordinary pace.';
  const button = (x, small, move) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cmd' + (move ? ' move' : '') + (fav && fav.includes(x.stat) ? ' fav' : ''); b.dataset.key = x.key; b.dataset.stat = x.stat || '';
    if (move){ b.dataset.gear = x.gear; b.title = x.does; }
    b.innerHTML = `<img src="${move ? new URL(`../../art/ui/g_${x.gear}.png`, import.meta.url).href : spellIcon(x.key)}" alt=""><b>${esc(x.name)}</b><small>${small}</small><i class="cd" aria-hidden="true"></i><em class="wait"></em>`;
    b.onclick = () => castSpell(x.key, x.name, {stat:x.stat, gear:move ? x.gear : null});
    return b;
  };
  const sig = S.siege.mode + '|' + found.map(x => x.key + x.level).join() + '|' + fav;
  if ($('sg-cmds').dataset.sig !== sig){
    $('sg-cmds').dataset.sig = sig; $('sg-cmds').innerHTML = '';
    for (const x of found) $('sg-cmds').appendChild(button(x, `${STATW[x.stat] || ''}${x.level > 1 ? ` · level ${x.level}` : ''}`));
  }
  // the Arsenal: one move per kind of gear the tower holds; they recharge like spells and never use gear up
  const msig = S.siege.mode + '|' + moves.map(x => x.key + ':' + x.n).join() + '|' + fav;
  $('sg-arsenal').classList.toggle('hidden', !moves.length);
  if ($('sg-moves').dataset.sig !== msig){
    $('sg-moves').dataset.sig = msig; $('sg-moves').innerHTML = '';
    for (const x of moves) $('sg-moves').appendChild(button(x, `${STATW[x.stat] || ''} · ${x.n} ${esc(gearWord(x))}`, true));
  }
  // the server knows when each spell you cast comes back; a cast here counts at once
  for (const [k, at] of Object.entries(from.ready || {})) S.siege.ready[k] = Math.max(S.siege.ready[k] || 0, new Date(at).getTime());
  S.siege.recharge = from.recharge || {};
  cooldowns();
}
// each button fills back up as its spell comes back; a ready one can be tapped
function cooldowns(){
  if (!S.siege) return;
  const now = sNow();
  for (const b of document.querySelectorAll('#sg-cmds button, #sg-moves button')){
    const k = b.dataset.key, at = S.siege.ready[k] || 0, wait = Math.max(0, at - now), whole = (S.siege.recharge[k] || 30)*1000;
    const busy = S.siege.busy === k, waiting = wait > 0;
    b.disabled = waiting || busy; b.classList.toggle('ready', !waiting);
    b.style.setProperty('--cd', waiting ? Math.min(1, wait/whole).toFixed(3) : '0');
    b.querySelector('.wait').textContent = waiting ? `${Math.ceil(wait/1000)}s` : '';
  }
}
setInterval(() => { if (S.siege && !document.hidden) cooldowns(); }, 200);
async function castSpell(key, name, how = {}){
  if (!S.siege || S.siege.busy) return;
  $('sg-err').textContent = '';
  S.siege.busy = key; cooldowns();
  const band = S.siege.mode === 'attack' ? Number(S.siege.id.slice(2)) : null;
  try {
    await flush();
    const r = band ? await rpc('wb_strike', {spell:store.spell, key, band}) : await rpc('wb_cast', {spell:store.spell, key});
    if (S.siege){
      S.siege.fx.push({t0:S.nowT, text:`${name}!`, n:S.siege.fx.length, key, ...how});
      S.siege.ready[key] = sNow() + (S.siege.recharge[key] || 30)*1000;
    }
    took(r); sfx('spell_cast'); renderTower();
  }
  catch (err){ $('sg-err').textContent = err.message; }
  if (S.siege) S.siege.busy = null;
  cooldowns();
}
// siege chat comes along into the battle, and goes back to the panel after
function chatHome(){
  $('sg-chat').setAttribute('aria-expanded', 'false');
  $('sg-chatbox').classList.add('hidden');
  const ch = $('chat'); if (ch.parentElement !== $('chat-home')) $('chat-home').appendChild(ch);
}
$('sg-chat').onclick = () => {
  const open = $('sg-chat').getAttribute('aria-expanded') !== 'true';
  if (!open){ chatHome(); return; }
  $('sg-chatbox').appendChild($('chat')); $('sg-chatbox').classList.remove('hidden');
  $('sg-chat').setAttribute('aria-expanded', 'true');
  const box = $('ch-list'); box.scrollTop = box.scrollHeight;
};
$('sg-leave').onclick = () => leaveSiege();
// the details (next wave, who's here, how fast spells come back) fold away so the battle stays in view
$('sg-more').onclick = () => {
  const open = !$('siege-hud').classList.contains('open');
  $('siege-hud').classList.toggle('open', open); $('sg-more').setAttribute('aria-expanded', String(open));
};
