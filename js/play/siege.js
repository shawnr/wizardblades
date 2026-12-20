// The siege, live: while the Big Bad is here, opening your tower turns the whole screen into the
// battle. The foe is drawn over your tower (js/play/pixelbattle.js), the wave, its mood and the
// clock sit on top, and your spells are a bar along the bottom: tap any spell you know whenever it has
// come back (Wisdom and the tower's Mood bring them back sooner). Leave and a "Join the siege"
// button waits in the header (and the alarm on the tower) until the last wave is over.
import { store, rpc } from '../api.js';
import { replay } from '../towerart.js';
import { S, $, esc, names } from './state.js';
import { sfx } from '../sound.js';
import { show } from '../play.js';
import { took, flush, renderTower, loadTower, setDrawer, closeCard, closeWiz } from './tower.js';
import { closeBook } from './battle.js';

const MOODW = {charge:'charging (Might)', sneak:'sneaky (Mischief)', scheme:'scheming (Wisdom)', muddle:'muddled (Luck and Any)'};
const MOOD_STAT = {charge:['might'], sneak:['mischief'], scheme:['wisdom'], muddle:['luck', 'any']};
// a gear kind's own word for a pile of n (wb.rules().gear)
const gearWord = x => { const k = ((S.tw.rules.gear || {}).kinds || []).find(g => g.key === x.gear); return k ? (x.n === 1 ? k.one : k.many) : x.gear; };
const STATW = {might:'Might', wisdom:'Wisdom', mischief:'Mischief', mending:'Mending', luck:'Luck', any:'Any'};

// the Big Bad, if a wave of it is going on right now (by the clock, so it holds on the Map too)
export function liveBigBad(t = S.tw){
  const bb = t && t.bigbad;
  return bb && bb.wave >= 1 && bb.wave <= bb.waves_total && Date.now() < new Date(bb.ends_at) ? bb : null;
}
// a wizard who walked away from this siege isn't pulled back in until they ask (or open the game afresh)
const LEFT = 'wb.siegeLeft';
const left = id => { try { return sessionStorage.getItem(LEFT) === String(id); } catch { return false; } };
const setLeft = id => { try { id == null ? sessionStorage.removeItem(LEFT) : sessionStorage.setItem(LEFT, String(id)); } catch {} };

// what pixelbattle.js draws: the foe, who else is here, and a burst per spell you cast
export const siegeLive = () => S.siege;

export function openSiege(){
  const bb = liveBigBad(); if (!bb || !S.tw || !S.tw.you) return;
  setLeft(null);
  if (!S.siege){
    closeCard(); closeWiz(false); closeBook();
    S.siege = {id:bb.id, start:S.nowT, drawer:!$('s-tower').classList.contains('closed'), fx:[], r:null, at:0, ready:{}, recharge:{}, busy:null};
    setDrawer(false, false);
    S.floorIdx = null;
    document.body.classList.add('sieging');
    $('siege-hud').classList.remove('hidden');
    sfx('attack_warning');
  }
  renderSiege();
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

// every tower render: open the siege when it starts, close it when it ends, keep the HUD current
export function siegeTick(){
  const bb = liveBigBad(), mine = S.tw && S.tw.you;
  if (S.siege && (!bb || bb.id !== S.siege.id)) leaveSiege(false);   // it's over: the result plays next
  else if (S.siege && (!mine || S.view !== 'tower')) leaveSiege();     // off to visit someone: that counts as leaving
  else if (!S.siege && bb && mine && S.view === 'tower' && !left(bb.id) && !replay.r && $('replay-card').classList.contains('hidden')) openSiege();
  else if (S.siege) renderSiege();
  joinButton();
}
// the way back in: in the header on every screen, while there is a siege and you aren't in it
function joinButton(){
  const on = !!(S.me && S.me.tower && liveBigBad() && !S.siege);
  $('join-siege').classList.toggle('hidden', !on);
}
$('join-siege').onclick = () => join();
export function join(){
  setLeft(null);
  // home to your own tower first: it loads, and the siege opens on it
  if (S.view !== 'tower'){ S.watching = null; show('tower'); return; }
  if (S.watching){ show('tower'); return; }
  openSiege();
}
// on the Map and the other screens the tower isn't re-rendered, so the button keeps its own clock
setInterval(() => { if (!document.hidden) joinButton(); }, 1000);

function renderSiege(){
  const bb = liveBigBad(); if (!bb || !S.siege) return;
  const n = bb.wave, secs = Math.max(0, Math.round((new Date(bb.wave_ends) - Date.now())/1000));
  // what the battle draws: the Big Bad's kind and giant, and the friends who are here
  const others = (bb.online || []).filter(x => !S.me || x !== S.me.name);
  S.siege.r = {id:bb.id, name:bb.name, kind:bb.kind, giant:bb.giant || null, traits:bb.traits || {}, band:bb.band || null, with:others, outcome:null};
  $('sg-name').textContent = bb.name;
  $('sg-wave').textContent = `Wave ${n} of ${bb.waves_total}`;
  $('sg-left').textContent = `${Math.floor(secs/60)}:${String(secs % 60).padStart(2, '0')} left`;
  const cur = (bb.moods || [])[n - 1], next = (bb.moods || [])[n];
  $('sg-mood').textContent = cur ? cur.says : '';
  $('sg-next').textContent = next ? `Next wave: ${MOODW[next.key]}.` : n < bb.waves_total ? 'Nobody can tell what the next wave will be like.' : 'This is the last wave.';
  $('sg-online').textContent = others.length ? `Here with you: ${names(others)}. Rally: your spells count ${S.tw.rules.rally_pct + S.tw.rules.rally_each_pct*others.length}% more.`
    : `Nobody else is here this wave. Being here still gives your spells a ${S.tw.rules.rally_pct}% Rally.`;
  $('sg-chat').classList.toggle('hidden', $('chat').classList.contains('hidden'));
  const spell = k => ([...(S.tw.spells || []), ...(bb.moves || [])].find(x => x.key === k) || {name:k}).name;
  $('sg-done').classList.toggle('hidden', !bb.cast);
  $('sg-done').textContent = bb.cast ? `Last cast: ${spell(bb.cast)}. Your plan casts ${spell(bb.plan_now || 'spark')} this wave as well.` : '';
  // how fast spells come back: Wisdom and the tower's Mood
  const sp = Number(bb.speed) || 1, pct = Math.round(Math.abs(sp - 1)*100);
  $('sg-speed').textContent = sp >= 1.05 ? `Wisdom and a happy tower bring your spells back ${pct}% faster.`
    : sp <= .95 ? `Your apprentices' Mood is low, so spells come back ${pct}% slower. A pot of tea would help.` : 'Your spells come back at an ordinary pace.';
  // the spell bar: every spell you know, with the stat it leans on; this wave's mood marks the ones it favours
  const found = (S.tw.spells || []).filter(x => x.level > 0), fav = cur && cur.key ? MOOD_STAT[cur.key] : null, sig = found.map(x => x.key).join() + '|' + fav;
  if ($('sg-cmds').dataset.sig !== sig){
    $('sg-cmds').dataset.sig = sig; $('sg-cmds').innerHTML = '';
    for (const x of found){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cmd' + (fav && fav.includes(x.stat) ? ' fav' : ''); b.dataset.key = x.key;
      b.innerHTML = `<b>${esc(x.name)}</b><small>${STATW[x.stat] || ''}${x.level > 1 ? ` · level ${x.level}` : ''}</small><i class="cd" aria-hidden="true"></i><em class="wait"></em>`;
      b.onclick = () => castSpell(x.key, x.name);
      $('sg-cmds').appendChild(b);
    }
  }
  // the Arsenal: one move per kind of gear the tower holds; they recharge like spells and never use gear up
  const moves = bb.moves || [], msig = moves.map(x => x.key + ':' + x.n).join();
  $('sg-arsenal').classList.toggle('hidden', !moves.length);
  if ($('sg-moves').dataset.sig !== msig){
    $('sg-moves').dataset.sig = msig; $('sg-moves').innerHTML = '';
    for (const x of moves){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cmd move' + (fav && fav.includes(x.stat) ? ' fav' : ''); b.dataset.key = x.key; b.dataset.gear = x.gear;
      b.title = x.does;
      b.innerHTML = `<b>${esc(x.name)}</b><small>${STATW[x.stat] || ''} · ${x.n} ${esc(gearWord(x))}</small><i class="cd" aria-hidden="true"></i><em class="wait"></em>`;
      b.onclick = () => castSpell(x.key, x.name);
      $('sg-moves').appendChild(b);
    }
  }
  // the server knows when each spell you cast comes back; a cast here counts at once
  for (const [k, at] of Object.entries(bb.ready || {})) S.siege.ready[k] = Math.max(S.siege.ready[k] || 0, new Date(at).getTime());
  S.siege.recharge = bb.recharge || {};
  cooldowns();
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
  // a new wave (or the end) comes on the clock: look again a moment after, and every 5 s while here
  const now = Date.now();
  if ((secs === 0 || now - S.siege.at > 5000) && now - S.siege.at > 1500){ S.siege.at = now; loadTower().catch(() => {}); }
}
// each spell button fills back up as its spell comes back; a ready one can be tapped
function cooldowns(){
  if (!S.siege) return;
  const now = Date.now();
  for (const b of document.querySelectorAll('#sg-cmds button, #sg-moves button')){
    const k = b.dataset.key, at = S.siege.ready[k] || 0, left = Math.max(0, at - now), whole = (S.siege.recharge[k] || 30)*1000;
    const busy = S.siege.busy === k, wait = left > 0;
    b.disabled = wait || busy; b.classList.toggle('ready', !wait);
    b.style.setProperty('--cd', wait ? Math.min(1, left/whole).toFixed(3) : '0');
    b.querySelector('.wait').textContent = wait ? `${Math.ceil(left/1000)}s` : '';
  }
}
setInterval(() => { if (S.siege && !document.hidden) cooldowns(); }, 200);
async function castSpell(key, name){
  if (!S.siege || S.siege.busy) return;
  $('sg-err').textContent = '';
  S.siege.busy = key; cooldowns();
  try {
    await flush(); const r = await rpc('wb_cast', {spell:store.spell, key});
    if (S.siege){
      S.siege.fx.push({t0:S.nowT, text:`${name}!`, n:S.siege.fx.length});
      S.siege.ready[key] = Date.now() + (S.siege.recharge[key] || 30)*1000;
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
