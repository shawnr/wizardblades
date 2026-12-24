// Attacks and the Big Bad: forecasts, the siege, siege chat, defenses and replays.
import { store, rpc } from '../api.js';
import { KINDS, replay, battleLines, REPLAY_SECONDS } from '../towerart.js';
import { S, $, esc, fmt, until, dateName, dayAt, names, gearMix, gearLost, armsPhrase, readyWord } from './state.js';
import { twoTap, say } from './confirm.js';
import { sfx } from '../sound.js';
import { drawResult } from './pixelbattle.js';
import { siegeTick, liveBigBad, join, waveName, waveOf } from './siege.js';
import { cardPic } from './cardart.js';
import { reveal, later } from './folds.js';
import { showHealth, replayHealth, replayAct } from './health.js';
import { took, flush, renderTower, renderShop, help, pour, setDrawer, closeCard, closeWiz } from './tower.js';

// ---------------------------------------------------------------- attacks and the Big Bad

const OUTCOME = {rout:'a Rout', standoff:'a Standoff', shenanigans:'Shenanigans'};
const short = n => n.replace(/^(The|A) /, '');
const lower = n => n.replace(/^(The|A|An) /, w => w.toLowerCase());

const oddsWord = r => r >= S.tw.rules.rout_at ? 'The towers look strong.' : r >= S.tw.rules.standoff_at ? 'Evenly matched.' : 'Outmatched.';
// the bands after this tower, and the Big Bad if it is less than a day off
function towerAlarm(t){
  const here = (t.attacks || []).filter(a => a.targets.some(x => x.id === t.id)).sort((a, b) => new Date(a.arrives_at) - new Date(b.arrives_at));
  if (here.length) return ['blade', `${short(here[0].name)} · ${until(here[0].arrives_at)}`];
  if (t.bigbad && t.bigbad.wave >= 1) return ['comet', `${waveOf(t.bigbad)} · ${short(t.bigbad.name)}`];
  if (t.bigbad && new Date(t.bigbad.arrives_at) - Date.now() < 864e5) return ['comet', `${short(t.bigbad.name)} · ${until(t.bigbad.arrives_at)}`];
  return null;
}
// a lookout's report on what the band makes of your gear: the biggest pile, never the numbers
function scout(a){
  const top = gearMix()[0]; if (!top || top.n < 1) return '';
  return a.solo ? ` It has noticed your ${top.many} and is pretending it hasn't.` : ` The band has noticed your ${top.many} and is pretending it hasn't.`;
}
// the Arsenal: what is on the racks, pile by pile
function arsenal(L){
  const mix = gearMix(L.blades), mine = S.tw.you, on = L.blades >= 1 || S.tw.rates.blades > 0;
  $('arsenal').classList.toggle('hidden', !on); if (!on) return;
  $('ar-sum').textContent = `${fmt(L.blades)} pieces of gear`;
  const sig = JSON.stringify(mix.map(k => [k.key, Math.floor(k.n)])) + mine;
  const box = $('ar-list'); if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.innerHTML = '';
  for (const k of mix){
    const li = document.createElement('li'); li.dataset.gear = k.key;
    li.innerHTML = `<img class="gico" src="../art/ui/g_${esc(k.key)}.png" alt="" width="28" height="28"><div><b>${Math.floor(k.n)}</b> ${esc(Math.floor(k.n) === 1 ? k.one : k.many)} <span class="muted small">${esc(k.says)}${k.perk ? ` <i class="perk">${esc(k.perk)}</i>` : ''}</span></div>`;
    box.appendChild(li);
  }
  $('ar-note').textContent = mine ? 'The whole Arsenal fights in every attack and against the Big Bad. Each floor makes its own gear: Forges, Workshops, Broom Lofts, Laundries, kitchens and Hat Rooms all chip in.'
    : `${S.tw.name}'s Arsenal fights for them in every attack.`;
}
export function defenses(L){
  const list = S.tw.attacks || [], bb = S.tw.bigbad, mine = S.tw.you;
  const purse = mine ? L : {mana: Infinity, blades: Infinity};   // a visitor's own purse isn't on this page; the server checks it
  const alarm = towerAlarm(S.tw);
  $('tw-alert').classList.toggle('hidden', !alarm || !!replay.r);
  $('tw-alert').innerHTML = alarm ? `<img class="ico" src="../art/ui/${alarm[0]}.png" alt="" width="20" height="20">${esc(alarm[1])}` : '';
  $('ln-def').textContent = list.length ? list.length === 1 && list[0].solo ? 'A beast in sight' : `${list.length} band${list.length > 1 ? 's' : ''} in sight` : '';
  $('def-note').textContent = list.length ? '' : `No bands in sight. Small bands of marauders go after one to three towers every hour or so; the lookouts shout ${S.tw.rules.attack_warn_minutes} minutes ahead.`
    + (mine ? ' Observatories and Bell Towers see them sooner. Anyone can send Mana or gear from their Arsenal to help, from anywhere on the map.' : '');
  // one card per band, with its odds and the help buttons
  const tea = (gearMix(L.blades).find(k => k.key === 'tea') || {n: 0}).n, P = (S.tw.rules.gear || {}).pour;
  const box = $('attacks'), sig = JSON.stringify(list.map(a => [a.id, a.ratio, a.ward, a.helped, a.poured, Math.floor(tea), Math.round((new Date(a.arrives_at) - Date.now())/6e4)])) + Math.floor(purse.mana) + Math.floor(purse.blades) + !!S.me;
  if (box.dataset.sig !== sig){
    box.dataset.sig = sig; box.innerHTML = '';
    for (const a of list){
      const d = document.createElement('div'); d.className = 'attack' + (a.you ? ' you' : ''); d.dataset.attack = a.id;
      const who = a.targets.map(x => x.name), r = Math.max(0, Math.min(2, Number(a.ratio)));
      d.innerHTML = `<p class="small"><b>${esc(a.name)}</b> ${a.plural ? 'are' : 'is'} after ${a.you ? (who.length > 1 ? `you and ${esc(names(who.filter(n => n !== S.me.name)))}` : 'you') : esc(names(who))}. ${until(a.arrives_at) === 'any moment' ? 'Any moment now.' : `${until(a.arrives_at)} away.`}${a.hint ? ` <span class="muted" data-hint>${esc(a.hint)}</span>` : ''}</p>
        <div class="odds"><div class="mbar" aria-hidden="true"><i style="width:${Math.round(r/2*100)}%"></i></div>
        <p class="muted small">Defenders ${a.power} against ${a.size}${a.scared ? (a.solo ? ', and it already looks a little nervous' : `, and ${a.scared} of them already look nervous`) : ''}. ${a.you && mine && readyWord(r) ? `Your Arsenal: ${readyWord(r)}.${scout(a)}` : oddsWord(r)}${a.helped ? ` You sent ${[a.helped.mana && `${Math.round(a.helped.mana)} Mana`, a.helped.blades && `${Math.round(a.helped.blades)} gear`].filter(Boolean).join(' and ')}.` : ''}</p></div>`;
      d.prepend(cardPic('foe', a.foe));
      if (S.me && S.me.tower){
        const row = document.createElement('div'); row.className = 'pledges help';
        for (const args of S.tw.rules.help){   // the help sizes come from the server (econ.help_sizes)
          const [k, v] = Object.entries(args)[0];
          const b = document.createElement('button'); b.type = 'button'; b.textContent = `Send ${v} ${k === 'mana' ? 'Mana' : 'gear'}`; b.disabled = purse[k] < v;
          b.onclick = () => help(a.id, args); row.appendChild(b);
        }
        d.appendChild(row);
        // your own doorstep: pour the bitter tea out for them, once
        if (a.you && mine && P){
          if (a.poured){ const p = document.createElement('p'); p.className = 'small poured'; p.textContent = `You poured the bitter tea. ${a.solo ? 'It sniffed it and looks less sure of itself.' : 'Several of them are reconsidering.'}`; d.appendChild(p); }
          else if (tea >= 1){
            const b = document.createElement('button'); b.type = 'button'; b.className = 'pour';
            b.textContent = `Pour the bitter tea (${P.pots} pots)`; b.disabled = tea < P.pots;
            b.title = tea < P.pots ? `You have ${Math.floor(tea)} pots. A Kitchen, Tea Room or Pantry stews more.` : 'One sip and some of them reconsider.';
            twoTap(b, 'pour:' + a.id, 'Pour it?', () => pour(a.id)); d.appendChild(b);
          }
        }
      }
      box.appendChild(d);
    }
  }
  arsenal(L);
  renderShop();
  // the Big Bad on the calendar
  $('bigbad').classList.toggle('hidden', !bb);
  if (bb){
    const at = new Date(bb.arrives_at);
    $('bb-name').textContent = `The Big Bad: ${bb.name}`;
    $('bb-sum').textContent = bb.wave >= 1 ? 'here now' : `in ${until(bb.arrives_at)}`;
    $('bb-when').textContent = bb.wave >= 1 && bb.wave <= bb.herald_waves ? `Its heralds are here, against every tower. It lands itself at ${new Date(bb.boss_at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})}. Your plan fires each wave even if you look away.`
      : bb.wave >= 1 ? `It is here, against every tower, until ${new Date(bb.ends_at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})}. Your plan fires each wave even if you look away.`
      : `${at.toLocaleString(undefined, {weekday: 'long', hour: 'numeric', minute: '2-digit'})} (${dateName(dayAt(bb.arrives_at))} by the wizards' calendar), in ${until(bb.arrives_at)}. Its heralds come first, against every tower. It lands itself ${S.tw.rules.boss_minutes} minutes later with ${S.tw.rules.boss_bars} bars to empty, and it is all over in ${S.tw.rules.siege_minutes} minutes.`;
    $('bb-hint').textContent = bb.hint;
    // the wise read more of the forecast
    const STATN = {might:'Might', wisdom:'Wisdom', mending:'Mending', mischief:'Mischief'};
    const wise = [bb.fears && `Your seers say it fears ${STATN[bb.fears]} above all.`,
      bb.omen && (bb.omen === 'as foretold' ? 'They say it will come exactly as foretold.' : `They say it will come ${bb.omen} than it looks.`),
      !bb.wave && (bb.moods || []).filter(Boolean).length > 1 && `The waves will come in these moods: ${bb.moods.map((m, i) => `${waveName(i + 1, bb.herald_waves).toLowerCase()}, ${m ? MOODW[m.key] : 'unknown'}`).join('; ')}.`,
      !bb.wave && bb.moods && bb.moods[0] && (bb.moods.filter(Boolean).length === 1) && `The first heralds: ${bb.moods[0].says}`].filter(Boolean).join(' ');
    $('bb-wise').textContent = wise; $('bb-wise').classList.toggle('hidden', !wise);
    const r = Math.max(0, Math.min(2, Number(bb.ratio)));
    $('bb-bar').style.width = `${Math.round(r/2*100)}%`;
    $('bb-vs').textContent = (bb.wave >= 1 ? `When it came, every tower together stood ${bb.power} against ${bb.size}. Spells decide the rest.` : `Every tower together: ${bb.power} against ${bb.size}. ${oddsWord(r)}`)
      + (mine ? ` Your tower adds ${bb.yours}.` : '') + (bb.pledged ? ` You pledged ${Math.round(bb.pledged)} Mana; the Ward holds ${Math.round(bb.ward)}.` : '');
  }
  siegeTick();
  $('bb-join').classList.toggle('hidden', !(mine && liveBigBad()));
  $('bb-plan').classList.toggle('hidden', !mine || !!liveBigBad());
  $('pledges').classList.toggle('hidden', !bb || !mine || bb.wave >= 1);
  if (bb && mine && !bb.wave){
    const half = Math.floor(L.mana/2);
    $('pledge-half').textContent = `Pledge half (${fmt(half)})`; $('pledge-half').dataset.pledge = half;
    for (const b of $('pledges').querySelectorAll('button')) b.disabled = L.mana < Math.max(1, Number(b.dataset.pledge));
  }
  towerDefenses(L);
  spellbook();
  const last = S.tw.last_raid, lb = S.tw.last_bigbad;
  $('again-raid').classList.toggle('hidden', !(mine && last && last.active && last.id));
  $('again-bb').classList.toggle('hidden', !(mine && lb && lb.active && lb.id));
  $('def-last').textContent = (last ? `Last attack: ${OUTCOME[last.outcome]} against ${lower(last.name)}. `
    + [last.odd > 0 && `+${Math.round(last.odd)} Odd Things`, last.lore > 0 && `+${Math.round(last.lore)} Lore`,
       last.mana < 0 && `${Math.round(-last.mana)} Mana went missing`, last.blades < 0 && (gearLost(-last.blades) || `${Math.round(-last.blades)} gear dented`),
       last.mess_floor != null && `floor ${last.mess_floor + 1} left in a mess`].filter(Boolean).join(', ') + '. ' : '')
    + (lb ? `Last Big Bad: ${OUTCOME[lb.outcome]} against ${lower(lb.name)}. `
       + (!lb.active ? 'This wizard was away.' : [`+${Math.round(lb.mana)} Mana`, lb.odd > 0 && `+${Math.round(lb.odd)} Odd Things`,
          lb.mess_floors && `${lb.mess_floors.length} floors left in a mess`].filter(Boolean).join(', ') + '.') : '');
}
// the moods a siege's waves come in (the live siege itself is js/play/siege.js)
const MOODW = {charge:'charging (Might)', sneak:'sneaky (Mischief)', scheme:'scheming (Wisdom)', muddle:'muddled (Luck and Any)'};
const MOOD_STAT = {charge:['might'], sneak:['mischief'], scheme:['wisdom'], muddle:['luck', 'any']};
// ---------------------------------------------------------------- siege chat: open an hour either side of the Big Bad, then gone
const chat = {since: 0, open: false, at: 0, bigbad: null};
async function loadChat(say){
  if (!store.spell || !S.me || !S.me.tower) return;
  const r = await rpc('wb_chat', {spell:store.spell, say: say || null, since: chat.since});
  chat.open = !!r.open; $('chat').classList.toggle('hidden', !r.open);
  if (!r.open) return;
  if (chat.bigbad !== r.bigbad){ chat.bigbad = r.bigbad; chat.since = 0; $('ch-list').innerHTML = ''; }
  $('ch-note').textContent = `Every wizard can read this until ${new Date(r.closes_at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})}, ${S.tw.rules.chat_after_minutes} minutes after the siege. Then it's gone for good.`;
  const box = $('ch-list'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  for (const m of r.messages){
    if (m.id <= chat.since) continue;
    const p = document.createElement('p'); p.className = 'small' + (m.name === S.me.name ? ' mine' : '');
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
  if (S.view !== 'tower' || document.hidden || Date.now() - chat.at < (chat.open ? 5000 : 60000)) return;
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
  const list = S.tw.defenses || [], mine = S.tw.you, built = list.filter(d => d.built);
  $('towerdef').classList.toggle('hidden', !mine && !built.length);
  const room = built.length < (S.tw.defense_slots || 0);
  $('td-note').textContent = !mine ? `${S.tw.name} has set up ${names(built.map(d => d.name))}.`
    : !S.tw.defense_slots ? `Every ${S.tw.rules.floors_per_defense} floors make room for one defense. They act on their own in every attack.`
    : `${built.length} of ${S.tw.defense_slots} built. ${!room ? `Every ${S.tw.rules.floors_per_defense} more floors make room for another.`
      : list.some(d => d.level && !d.built) ? `The next takes ${S.tw.defense_lore} Lore.`
      : 'There is room for another, but you have not found one yet: each is found by building the floors it names.'}`;
  $('td-sum').textContent = mine ? (S.tw.defense_slots ? `${built.length} of ${S.tw.defense_slots} built` : '') : `${built.length} set up`;
  const sig = JSON.stringify([list.map(d => [d.key, d.level, d.built]), room, mine, Math.floor(L.lore) >= (S.tw.defense_lore || 0)]);
  const box = $('td-list'); if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.innerHTML = '';
  // the ones not found yet wait, folded, at the end
  const unfound = mine ? list.filter(d => !d.level && !d.built) : [];
  const rest = unfound.length > 1 ? later('td', `Not found yet (${unfound.length})`) : null;
  for (const d of (mine ? list : built)){
    const row = document.createElement('div'); row.className = 'td' + (d.built ? ' built' : d.level ? '' : ' hidden-yet'); row.dataset.def = d.key;
    row.innerHTML = `<b>${esc(d.name)}${d.level > 1 ? ` · level ${d.level}` : ''}</b><span>${ROUND[d.round]}: ${esc(d.does)}${d.level ? '' : ` ${esc(foundWith(d))}`}</span>`;
    row.prepend(cardPic('defense', d.key));
    if (mine && (d.built || d.level)){
      const b = document.createElement('button'); b.type = 'button';
      if (d.built){ b.textContent = 'Take down'; twoTap(b, 'def-off:' + d.key, 'Take down?', async () => {
        const err = await defend(d.key, true); say($('td-list'), err || `${d.name} taken down.`, !err); }); }
      else { b.textContent = 'Build'; b.disabled = !room || L.lore < S.tw.defense_lore; twoTap(b, 'def:' + d.key, 'Build?', async () => {
        const err = await defend(d.key); say($('td-list'), err || `${d.name} built. It acts on its own in every attack.`, !err); }); }
      row.appendChild(b);
    }
    (rest && !d.level && !d.built ? rest.box : box).appendChild(row);
  }
  if (rest){ rest.box.className = 'td-list'; box.appendChild(rest.el); }
}
// the spellbook: a plan of one spell per wave for the Big Bad; it fires even if you can't be there
const STATW = {might:'Might', wisdom:'Wisdom', mischief:'Mischief', mending:'Mending', luck:'Luck', any:'Any'};
function spellbook(){
  const mine = S.tw.you, all = S.tw.spells || [];
  $('spellbook').classList.toggle('hidden', !mine);
  if (!mine){ closeBook(); return; }
  const found = all.filter(x => x.level > 0), plan = S.tw.plan || [], slots = S.tw.plan_slots || 5;
  $('sb-sum').textContent = `${found.length} of ${all.length} known`;
  $('sb-note').textContent = `You know ${found.length} of ${all.length} spells. Line up one for each wave of the Big Bad (${S.tw.rules.herald_waves} of heralds, then its own ${S.tw.rules.boss_bars} bars); your plan goes off even if you can't be there. Empty waves cast Spark.`
    + ' A spell that fits its wave\'s mood counts double: those are starred.';
  // the battle plan: a card per wave, with the mood the forecast shows for it
  const moods = (S.tw.bigbad && S.tw.bigbad.moods) || [];
  const sig = JSON.stringify([found.map(x => [x.key, x.level]), plan, moods.map(m => m && m.key)]);
  if ($('sb-plan').dataset.sig === sig) return; $('sb-plan').dataset.sig = sig;
  $('sb-plan').innerHTML = '';
  for (let i = 0; i < slots; i++){
    const m = moods[i], likes = m ? MOOD_STAT[m.key] || [] : [], fits = x => likes.includes(x.stat);
    const card = document.createElement('div'), sel = document.createElement('select'), fit = document.createElement('small');
    card.className = 'wave-card'; card.dataset.wave = i + 1;
    sel.dataset.wave = i + 1; sel.setAttribute('aria-label', waveName(i + 1));
    for (const x of found){ const o = document.createElement('option'); o.value = x.key; o.textContent = `${fits(x) ? '★ ' : ''}${x.name}${x.level > 1 ? ` (level ${x.level})` : ''}`; sel.appendChild(o); }
    sel.value = plan[i] || 'spark';
    const mark = () => { const x = found.find(y => y.key === sel.value), ok = !!(x && fits(x)); card.classList.toggle('fits', ok);
      fit.textContent = !m ? 'Nobody can tell this wave\'s mood yet.' : ok ? 'Fits this wave: it counts double.' : `This wave likes ${likes.map(k => STATW[k]).join(' or ')} spells.`; };
    sel.onchange = () => { mark(); savePlan(); };
    const head = document.createElement('div'); head.className = 'wc-head';
    head.append(Object.assign(document.createElement('b'), {textContent: waveName(i + 1)}), Object.assign(document.createElement('span'), {className: 'wc-mood', textContent: m ? MOODW[m.key] : 'mood unknown'}));
    fit.className = 'wc-fit';
    card.append(head, sel, fit); mark();
    $('sb-plan').appendChild(card);
  }
  renderBook();
}
// the Spellbook itself: every spell, what it does, and whether this wizard has found it yet
let bookShow = 'all', bookFrom = null, bookDrawer = false;
const wide = matchMedia('(min-width: 900px)');
function renderBook(){
  const all = (S.tw && S.tw.spells) || [], found = all.filter(x => x.level > 0);
  $('bk-note').textContent = `You know ${found.length} of ${all.length} spells. New ones turn up as your tower grows: the right floors, enough kinds of floor, or floors at a higher level.`;
  for (const b of document.querySelectorAll('#book-card [data-show]')) b.setAttribute('aria-pressed', String(b.dataset.show === bookShow));
  const box = $('sb-list'); box.innerHTML = '';
  const list = [...found, ...all.filter(x => !x.level)].filter(x => bookShow === 'all' || (bookShow === 'known') === !!x.level);
  for (const x of list){
    const row = document.createElement('div'); row.className = 'td bk-spell' + (x.level ? ' known' : ' hidden-yet'); row.dataset.spell = x.key;
    const tag = x.level ? `Known${x.level > 1 ? ` · level ${x.level}` : ''}` : 'Not found yet';
    row.innerHTML = `<b>${esc(x.name)}</b><em class="tag">${tag}</em><span>${STATW[x.stat]}: ${esc(x.does)}${x.level ? '' : ` ${esc(foundWith(x))}`}</span>`;
    row.prepend(cardPic('spell', x.key));
    box.appendChild(row);
  }
  if (!list.length) box.innerHTML = `<p class="small muted">${bookShow === 'known' ? 'No spells found yet.' : 'You have found every spell there is.'}</p>`;
}
export function openBook(){
  if (!S.tw || !S.tw.you) return;
  closeCard(); closeWiz(false);   // the cards sit in the same spot
  if ($('book-card').classList.contains('hidden')){
    bookFrom = document.activeElement;
    // on phones the open panel would cover the book, so it steps aside until the book closes
    if (!wide.matches){ bookDrawer = !$('s-tower').classList.contains('closed'); setDrawer(false, false); }
  }
  renderBook();
  $('book-card').classList.remove('hidden'); $('book-card').scrollTop = 0;
  $('bk-close').focus({preventScroll:true});
}
export function closeBook(){
  if ($('book-card').classList.contains('hidden')) return;
  $('book-card').classList.add('hidden');
  if (bookDrawer){ bookDrawer = false; setDrawer(true, false); }
  const from = bookFrom; bookFrom = null;
  if (from && from.isConnected && from.offsetParent) from.focus({preventScroll:true});
}
$('sb-open').onclick = openBook;
$('bk-close').onclick = closeBook;
$('book-card').addEventListener('keydown', e => { if (e.key === 'Escape'){ e.preventDefault(); closeBook(); } });
for (const b of document.querySelectorAll('#book-card [data-show]')) b.onclick = () => { bookShow = b.dataset.show; renderBook(); };
async function savePlan(){
  const spells = [...$('sb-plan').querySelectorAll('select')].map(s => s.value);
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_plan', {spell:store.spell, spells})); renderTower(); sfx('ui_confirm'); }
  catch (err){ $('e-tower').textContent = err.message; }
}
async function defend(key, remove = false){
  $('e-tower').textContent = '';
  try { await flush(); took(await rpc('wb_defend', {spell:store.spell, key, remove})); renderTower(); sfx(remove ? 'ui_close' : 'ward_up'); return null; }
  catch (err){ $('e-tower').textContent = err.message; return err.message; }
}
// ---------------------------------------------------------------- replays: the last attack acted out, then what it did
const seen = () => { try { return JSON.parse(localStorage.getItem('wb.seen')) || {}; } catch { return {}; } };
function playReplay(kind, r){
  if (!replay.r && $('replay-card').classList.contains('hidden')) replay.drawer = !$('s-tower').classList.contains('closed');
  setDrawer(false, false);   // the panel steps aside so the show can be seen; it comes back after
  if (kind === 'attack' && !r.arms) r.arms = armsPhrase();   // the fight line names your biggest piles of gear
  replay.r = r; replay.kind = kind; replay.start = S.nowT; S.floorIdx = null;
  const s = seen(); s[kind] = r.id; localStorage.setItem('wb.seen', JSON.stringify(s));
  $('replay-card').classList.add('hidden'); $('tw-skip').classList.remove('hidden'); $('tw-alert').classList.add('hidden');
  // the horn as they arrive, and a clatter in the thick of it
  sfx('attack_warning'); clearTimeout(hitT); hitT = setTimeout(() => { if (replay.r === r) sfx('attack_hit'); }, REPLAY_SECONDS*450);
}
let hitT = null;
// a fresh result this wizard hasn't watched yet plays once, on their own tower
export function maybeReplay(){
  if (!S.tw || !S.tw.you || S.siege || replay.r || !$('replay-card').classList.contains('hidden') || !$('app-card').classList.contains('hidden') || !$('book-card').classList.contains('hidden') || !$('wiz-card').classList.contains('hidden')) return;
  const s = seen(), fresh = x => x && x.active && x.id && x.outcome && Date.now() - new Date(x.at) < 3*864e5;
  if (fresh(S.tw.last_raid) && s.attack !== S.tw.last_raid.id) playReplay('attack', S.tw.last_raid);
  else if (fresh(S.tw.last_bigbad) && s.bigbad !== S.tw.last_bigbad.id) playReplay('bigbad', S.tw.last_bigbad);
}
// the Odd Things shop: decorations at home; pranks and gifts when visiting

// the bars over a replay, moved along with it on every frame
export function replayBars(t){
  const r = replay.r; if (!r) return;
  showHealth($('rp-hp'), replayHealth(r.health, Math.max(0, replayAct(r, replay.kind, (t - replay.start)/REPLAY_SECONDS).p)), replay.kind === 'bigbad' ? {foe:'The Big Bad', us:'All the towers'}
    : {foe:r.solo ? 'The beast' : 'The band', us:r.with && r.with.length ? 'Your towers' : 'Your tower'});
}
export function endReplay(){
  const r = replay.r, kind = replay.kind; if (!r) return;
  replay.r = null; $('rp-hp').classList.add('hidden'); $('tw-skip').classList.add('hidden'); clearTimeout(hitT);
  sfx({rout:'rout_fanfare', standoff:'standoff', shenanigans:'shenanigans'}[r.outcome]);
  $('rc-title').textContent = kind === 'bigbad' ? `The Big Bad: ${OUTCOME[r.outcome]}` : `${OUTCOME[r.outcome][0].toUpperCase()}${OUTCOME[r.outcome].slice(1)} against ${lower(r.name)}`;
  $('rc-story').textContent = r.story || '';
  const messes = r.mess_floors || (r.mess_floor != null ? [r.mess_floor] : []);
  const roomName = i => (KINDS[(S.tw.floors[i] || {}).kind] || {name:'floor'}).name;
  const lines = kind === 'bigbad'
    ? [`+${Math.round(r.mana)} Mana`, r.lore > 0 && `+${Math.round(r.lore)} Lore`, r.odd > 0 && `+${Math.round(r.odd)} Odd Things`,
       r.feast && `A victory feast: every floor works ${r.feast_pct ?? S.tw.rules.feast_pct}% better for ${S.tw.rules.feast_hours} hours`,
       messes.length && `${r.mess_levels || messes.length} level${(r.mess_levels || messes.length) > 1 ? 's' : ''} of mess on ${names(messes.map(roomName))}`]
    : [r.odd > 0 && `+${Math.round(r.odd)} Odd Things`, r.lore > 0 && `+${Math.round(r.lore)} Lore`,
       r.mana < 0 && `${Math.round(-r.mana)} Mana went missing`, r.blades < 0 && (gearLost(-r.blades) || `${Math.round(-r.blades)} gear dented`),
       messes.length && `${names(messes.map(roomName))} left in a mess`];
  // one line per round of the fight: what happened, never the stat behind it
  const R = r.rounds || {}, L = battleLines(kind, r), say = x => x && x[0];
  const rounds = kind === 'bigbad' ? [say(L.ward), say(L.fear), say(L.luck)] : [say(L.seen), ...(L.gear || []), say(L.luck), say(L.scared), say(L.fight)];
  if (kind === 'bigbad' && R.waves && R.waves.length){
    const won = list => list.filter(w => w.power >= w.size).length, early = R.waves.filter(w => w.wave <= R.heralds), own = R.waves.filter(w => w.wave > R.heralds);
    // (a siege from before the heralds has only its waves to tell of)
    if (R.heralds) rounds.push(won(early) === early.length ? 'You saw off all of its heralds before it landed.' : `${won(early) ? 'Some' : 'All'} of its heralds were still standing when it landed, and joined in.`);
    rounds.push(`${R.heralds ? `The Big Bad: the towers emptied ${won(own)} of its ${own.length} bars` : `The siege: your side held ${won(R.waves)} of ${R.waves.length} waves`} with ${R.spells} spells${R.live ? `, and ${R.live} wizard${R.live > 1 ? 's were' : ' was'} there live` : ''}.`);
    const best = R.waves.map(w => w.best).filter(Boolean); if (best.length) rounds.push(`Best spell: ${best[best.length - 1]}.`);
    if (r.bonus) rounds.push(`${r.bonus} bonus crowd${r.bonus > 1 ? 's' : ''} rushed in while you were there, and rushed out again. They dropped some of the Mana${S.tw.rules.bonus_odd && r.bonus >= S.tw.rules.bonus_odd ? ' and Odd Things' : ''} below.`);
    if (R.rewrite) rounds.push('Someone rewrote the ending: a Standoff became a Rout.');
    if (R.tidied) rounds.push('The Moonlit Garden kept the siege from leaving any mess.');
  }
  const stood = (R.defenses || []).map(d => d.name);
  const uniq = [...new Set(stood)];
  if (uniq.length) rounds.push(`${names(uniq)} did ${uniq.length > 1 ? 'their' : 'its'} bit.`);
  // the fight at the gate: who struck at it in the last minutes, and what that did
  if (kind === 'attack' && R.strikes && R.strikes.n){
    const who = (R.strikes.who || []).map(n => S.me && n === S.me.name ? 'you' : n), sc = Math.round(R.strikes.scared || 0);
    rounds.push(`At the gate, ${names(who)} struck ${R.strikes.n} time${R.strikes.n > 1 ? 's' : ''}${sc > 0 ? `, and ${sc} ran off before the fight` : ''}.`);
  }
  if (r.mess_hours) rounds.push(`Each level of mess fades in ${Math.round(r.mess_hours)} hours, or sooner with a mop.`);
  $('rc-rounds').innerHTML = ''; for (const l of rounds.filter(Boolean)){ const li = document.createElement('li'); li.textContent = l; $('rc-rounds').appendChild(li); }
  $('rc-rounds').classList.toggle('hidden', !rounds.some(Boolean));
  $('rc-tower').innerHTML = ''; for (const l of lines.filter(Boolean)){ const li = document.createElement('li'); li.innerHTML = haulIcon(l) + esc(l); $('rc-tower').appendChild(li); }
  $('rc-world').textContent = kind === 'bigbad'
    ? `${R.bars ? (R.lost ? `${R.lost} of its ${R.bars} bars ${R.lost > 1 ? 'were' : 'was'} still standing at the end.` : 'Not one of its bars was left standing.') : `Every tower stood ${r.power} against ${r.size}.`}${r.hero ? ` ${r.hero} did the most.` : ''} ${r.outcome === 'shenanigans' ? 'Everyone who was around got a little Mana.' : 'Everyone who was around got Mana and Odd Things.'}`
    : [r.with && r.with.length && `${names(r.with)} stood with you.`, r.helpers && r.helpers.length ? `${names(r.helpers)} sent help from afar, and the chronicle remembers it.` : 'Nobody else sent help this time.',
       r.outcome === 'rout' ? 'Word gets around: the next bands will be a little bigger.' : r.outcome === 'shenanigans' ? 'The next bands will be a little smaller.' : ''].filter(Boolean).join(' ');
  // a slice of the battlefield along the top; a beast's own sheet may still be on its way
  let tries = 0; clearTimeout(picT); (function paint(){ if (!drawResult($('rc-pic'), kind, r) && tries++ < 20) picT = setTimeout(paint, 250); })();
  $('replay-card').classList.remove('hidden');
}
let picT = null;
// what you got comes with its picture
const HAUL = [[/ Mana\b/, 'mana'], [/ Lore$/, 'lore'], [/ Odd Things$/, 'odd'], [/dented$/, 'gear'], [/feast/, 'tea'], [/mess/, null]];
function haulIcon(l){ const h = HAUL.find(([re]) => re.test(l)); return h && h[1] ? `<img src="${new URL(`../../art/ui/${h[1]}.png`, import.meta.url).href}" alt="">` : ''; }
$('tw-skip').onclick = endReplay;
$('bb-join').onclick = () => join();
$('bb-plan').onclick = () => { setDrawer(true); reveal('lane-def'); reveal('spellbook'); };
$('rc-ok').onclick = () => { $('replay-card').classList.add('hidden'); if (replay.drawer) setDrawer(true, false); renderTower(); };
$('again-raid').onclick = () => { if (S.tw && S.tw.last_raid) playReplay('attack', S.tw.last_raid); };
$('again-bb').onclick = () => { if (S.tw && S.tw.last_bigbad) playReplay('bigbad', S.tw.last_bigbad); };
window.wbReplayEnd = endReplay;   // tests skip ahead
