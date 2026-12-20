// Attacks and the Big Bad: forecasts, the siege, siege chat, defenses and replays.
import { store, rpc } from '../api.js';
import { KINDS, replay, battleLines, REPLAY_SECONDS } from '../towerart.js';
import { S, $, esc, fmt, until, names, MESS, gearMix, gearLost, armsPhrase, readyWord } from './state.js';
import { twoTap, say } from './confirm.js';
import { sfx } from '../sound.js';
import { took, flush, renderTower, renderShop, help, pour, tidyUp, setDrawer, closeCard, closeWiz } from './tower.js';

// ---------------------------------------------------------------- attacks and the Big Bad

const OUTCOME = {rout:'a Rout', standoff:'a Standoff', shenanigans:'Shenanigans'};
const PLURAL = ['auditors', 'knights', 'weeds'];
const short = n => n.replace(/^(The|A) /, '');
const lower = n => n.replace(/^(The|A|An) /, w => w.toLowerCase());

const oddsWord = r => r >= 1.25 ? 'The towers look strong.' : r >= .8 ? 'Evenly matched.' : 'Outmatched.';
// the bands after this tower, and the Big Bad if it is less than a day off
function towerAlarm(t){
  const here = (t.attacks || []).filter(a => a.targets.some(x => x.id === t.id)).sort((a, b) => new Date(a.arrives_at) - new Date(b.arrives_at));
  if (here.length) return `⚔ ${short(here[0].name)} · ${until(here[0].arrives_at)}`;
  if (t.bigbad && t.bigbad.wave >= 1) return `☄ Wave ${Math.min(t.bigbad.wave, t.bigbad.waves_total)} of ${t.bigbad.waves_total} · ${short(t.bigbad.name)}`;
  if (t.bigbad && new Date(t.bigbad.arrives_at) - Date.now() < 864e5) return `☄ ${short(t.bigbad.name)} · ${until(t.bigbad.arrives_at)}`;
  return '';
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
  $('ar-note').textContent = mine ? 'The whole Arsenal fights in every attack and against the Big Bad. Each floor makes its own gear: Forges, Workshops, Rooftops, Laundries, kitchens and Hat Rooms all chip in.'
    : `${S.tw.name}'s Arsenal fights for them in every attack.`;
}
export function defenses(L){
  const list = S.tw.attacks || [], bb = S.tw.bigbad, mine = S.tw.you;
  const purse = mine ? L : {mana: Infinity, blades: Infinity};   // a visitor's own purse isn't on this page; the server checks it
  const alarm = towerAlarm(S.tw);
  $('tw-alert').classList.toggle('hidden', !alarm || !!replay.r);
  $('tw-alert').textContent = alarm;
  $('ln-def').textContent = list.length ? list.length === 1 && list[0].solo ? 'A beast in sight' : `${list.length} band${list.length > 1 ? 's' : ''} in sight` : '';
  $('def-note').textContent = list.length ? '' : 'No bands in sight. Small bands of marauders go after a tower or two every hour or so; the lookouts shout half an hour ahead.'
    + (mine ? ' Observatories and Bell Towers see them sooner. Anyone can send Mana or gear from their Arsenal to help, from anywhere on the map.' : '');
  // one card per band, with its odds and the help buttons
  const tea = (gearMix(L.blades).find(k => k.key === 'tea') || {n: 0}).n, P = (S.tw.rules.gear || {}).pour;
  const box = $('attacks'), sig = JSON.stringify(list.map(a => [a.id, a.ratio, a.ward, a.helped, a.poured, Math.floor(tea), Math.round((new Date(a.arrives_at) - Date.now())/6e4)])) + Math.floor(purse.mana) + Math.floor(purse.blades) + !!S.me;
  if (box.dataset.sig !== sig){
    box.dataset.sig = sig; box.innerHTML = '';
    for (const a of list){
      const d = document.createElement('div'); d.className = 'attack' + (a.you ? ' you' : ''); d.dataset.attack = a.id;
      const who = a.targets.map(x => x.name), r = Math.max(0, Math.min(2, Number(a.ratio)));
      d.innerHTML = `<p class="small"><b>${esc(a.name)}</b> ${PLURAL.includes(a.foe) ? 'are' : 'is'} after ${a.you ? (who.length > 1 ? `you and ${esc(names(who.filter(n => n !== S.me.name)))}` : 'you') : esc(names(who))}. ${until(a.arrives_at) === 'any moment' ? 'Any moment now.' : `${until(a.arrives_at)} away.`}</p>
        <div class="odds"><div class="mbar" aria-hidden="true"><i style="width:${Math.round(r/2*100)}%"></i></div>
        <p class="muted small">Defenders ${a.power} against ${a.size}${a.scared ? (a.solo ? ', and it already looks a little nervous' : `, and ${a.scared} of them already look nervous`) : ''}. ${a.you && mine && readyWord(r) ? `Your Arsenal: ${readyWord(r)}.${scout(a)}` : oddsWord(r)}${a.helped ? ` You sent ${[a.helped.mana && `${Math.round(a.helped.mana)} Mana`, a.helped.blades && `${Math.round(a.helped.blades)} gear`].filter(Boolean).join(' and ')}.` : ''}</p></div>`;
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
  // messes here that you can reach to tidy
  const messy = S.tw.floors.filter(f => f.mess_level > 0);
  const tidy = $('tidy'); tidy.classList.toggle('hidden', !messy.length || !S.me || !S.me.tower);
  if (messy.length && S.me && S.me.tower){
    const far = Math.hypot((S.tw.x ?? S.me.tower.x) - S.me.tower.x, (S.tw.y ?? S.me.tower.y) - S.me.tower.y) > (S.tw.reach || 200);
    const cost = S.tw.rules.tidy_mana, sig2 = messy.map(f => f.idx + ':' + f.mess_level).join() + far + (purse.mana >= cost);
    if (tidy.dataset.sig !== sig2){
      tidy.dataset.sig = sig2; tidy.innerHTML = `<p class="small">${far ? 'This tower is out of your reach. Mending reaches farther.' : 'Each mop takes a mess down one level: Disaster, Messy, Untidy, tidy.'}</p>`;
      const row = document.createElement('div'); row.className = 'pledges';
      for (const f of messy){
        const b = document.createElement('button'); b.type = 'button'; b.dataset.tidy = f.idx;
        b.textContent = `Tidy ${(KINDS[f.kind] || KINDS.hearth).name}: ${MESS[f.mess_level]} (${cost} Mana)`; b.disabled = far || purse.mana < cost;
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
      : `${at.toLocaleString(undefined, {weekday: 'long', hour: 'numeric', minute: '2-digit'})}, in ${until(bb.arrives_at)}. It comes against every tower in ${S.tw.rules.waves} waves, ${S.tw.rules.wave_minutes} minutes each.`;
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
// ---------------------------------------------------------------- the siege: five waves, a plan that fires itself, an extra spell for being there
const MOODW = {charge:'charging (Might)', sneak:'sneaky (Mischief)', scheme:'scheming (Wisdom)', muddle:'muddled (Luck and Any)'};
const MOOD_STAT = {charge:['might'], sneak:['mischief'], scheme:['wisdom'], muddle:['luck', 'any']};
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
  const others = (bb.online || []).filter(x => !S.me || x !== S.me.name);
  $('sg-online').textContent = others.length ? `Here with you: ${names(others)}. Rally: your spells count ${S.tw.rules.rally_pct + S.tw.rules.rally_each_pct*others.length}% more.`
    : `Nobody else is here this wave. Being here still gives your spells a ${S.tw.rules.rally_pct}% Rally.`;
  $('sg-cast').classList.toggle('hidden', !mine || !!bb.cast);
  $('sg-done').classList.toggle('hidden', !mine || !bb.cast);
  const name = k => ((S.tw.spells || []).find(x => x.key === k) || {name: k}).name;
  if (mine) $('sg-done').textContent = bb.cast ? `You cast ${name(bb.cast)} this wave. Your plan adds ${name(bb.plan_now || 'spark')}.` : '';
  // the command menu: every spell you know is a button, with the stat it leans on; this wave's mood
  // marks the ones it favours
  if (mine && !bb.cast){
    const found = (S.tw.spells || []).filter(x => x.level > 0), fav = cur && cur.key ? MOOD_STAT[cur.key] : null, sig = found.map(x => x.key).join() + '|' + fav;
    if ($('sg-cmds').dataset.sig !== sig){
      $('sg-cmds').dataset.sig = sig; $('sg-cmds').innerHTML = '';
      for (const x of found){
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cmd' + (fav && fav.includes(x.stat) ? ' fav' : ''); b.dataset.key = x.key;
        b.innerHTML = `<b>${esc(x.name)}</b><small>${STATW[x.stat] || ''}${x.level > 1 ? ` · level ${x.level}` : ''}</small>`;
        b.onclick = () => castSpell(x.key);
        $('sg-cmds').appendChild(b);
      }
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
async function castSpell(key){
  $('e-tower').textContent = '';
  for (const b of $('sg-cmds').querySelectorAll('button')) b.disabled = true;
  try { await flush(); took(await rpc('wb_cast', {spell:store.spell, key})); renderTower(); sfx('spell_cast'); }
  catch (err){ $('e-tower').textContent = err.message; }
  for (const b of $('sg-cmds').querySelectorAll('button')) b.disabled = false;
}
// ---------------------------------------------------------------- siege chat: open an hour either side of the Big Bad, then gone
const chat = {since: 0, open: false, at: 0, bigbad: null};
async function loadChat(say){
  if (!store.spell || !S.me || !S.me.tower) return;
  const r = await rpc('wb_chat', {spell:store.spell, say: say || null, since: chat.since});
  chat.open = !!r.open; $('chat').classList.toggle('hidden', !r.open);
  if (!r.open) return;
  if (chat.bigbad !== r.bigbad){ chat.bigbad = r.bigbad; chat.since = 0; $('ch-list').innerHTML = ''; }
  $('ch-note').textContent = `Every wizard can read this until ${new Date(r.closes_at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})}, an hour after the siege. Then it's gone for good.`;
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
    : !S.tw.defense_slots ? 'Every 5 floors make room for one defense. They act on their own in every attack.'
    : `${built.length} of ${S.tw.defense_slots} built. ${!room ? 'Every 5 more floors make room for another.'
      : list.some(d => d.level && !d.built) ? `The next takes ${S.tw.defense_lore} Lore.`
      : 'There is room for another, but you have not found one yet: each is found by building the two floors it names.'}`;
  const sig = JSON.stringify([list.map(d => [d.key, d.level, d.built]), room, mine, Math.floor(L.lore) >= (S.tw.defense_lore || 0)]);
  const box = $('td-list'); if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.innerHTML = '';
  for (const d of (mine ? list : built)){
    const row = document.createElement('div'); row.className = 'td' + (d.built ? ' built' : d.level ? '' : ' hidden-yet'); row.dataset.def = d.key;
    row.innerHTML = `<b>${esc(d.name)}${d.level > 1 ? ` · level ${d.level}` : ''}</b><span>${ROUND[d.round]}: ${esc(d.does)}${d.level ? '' : ` ${esc(foundWith(d))}`}</span>`;
    if (mine && (d.built || d.level)){
      const b = document.createElement('button'); b.type = 'button';
      if (d.built){ b.textContent = 'Take down'; twoTap(b, 'def-off:' + d.key, 'Take down?', async () => {
        const err = await defend(d.key, true); say($('td-list'), err || `${d.name} taken down.`, !err); }); }
      else { b.textContent = 'Build'; b.disabled = !room || L.lore < S.tw.defense_lore; twoTap(b, 'def:' + d.key, 'Build?', async () => {
        const err = await defend(d.key); say($('td-list'), err || `${d.name} built. It acts on its own in every attack.`, !err); }); }
      row.appendChild(b);
    }
    box.appendChild(row);
  }
}
// the spellbook: a plan of one spell per wave for the Big Bad; it fires even if you can't be there
const STATW = {might:'Might', wisdom:'Wisdom', mischief:'Mischief', mending:'Mending', luck:'Luck', any:'Any'};
function spellbook(){
  const mine = S.tw.you, all = S.tw.spells || [];
  $('spellbook').classList.toggle('hidden', !mine);
  if (!mine){ closeBook(); return; }
  const found = all.filter(x => x.level > 0), plan = S.tw.plan || [], slots = S.tw.plan_slots || 5;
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
  if (!S.tw || !S.tw.you || replay.r || !$('replay-card').classList.contains('hidden') || !$('app-card').classList.contains('hidden') || !$('book-card').classList.contains('hidden') || !$('wiz-card').classList.contains('hidden')) return;
  const s = seen(), fresh = x => x && x.active && x.id && x.outcome && Date.now() - new Date(x.at) < 3*864e5;
  if (fresh(S.tw.last_raid) && s.attack !== S.tw.last_raid.id) playReplay('attack', S.tw.last_raid);
  else if (fresh(S.tw.last_bigbad) && s.bigbad !== S.tw.last_bigbad.id) playReplay('bigbad', S.tw.last_bigbad);
}
// the Odd Things shop: decorations at home; pranks and gifts when visiting

export function endReplay(){
  const r = replay.r, kind = replay.kind; if (!r) return;
  replay.r = null; $('tw-skip').classList.add('hidden'); clearTimeout(hitT);
  sfx({rout:'rout_fanfare', standoff:'standoff', shenanigans:'shenanigans'}[r.outcome]);
  $('rc-title').textContent = kind === 'bigbad' ? `The Big Bad: ${OUTCOME[r.outcome]}` : `${OUTCOME[r.outcome][0].toUpperCase()}${OUTCOME[r.outcome].slice(1)} against ${lower(r.name)}`;
  $('rc-story').textContent = r.story || '';
  const messes = r.mess_floors || (r.mess_floor != null ? [r.mess_floor] : []);
  const roomName = i => (KINDS[(S.tw.floors[i] || {}).kind] || {name:'floor'}).name;
  const lines = kind === 'bigbad'
    ? [`+${Math.round(r.mana)} Mana`, r.lore > 0 && `+${Math.round(r.lore)} Lore`, r.odd > 0 && `+${Math.round(r.odd)} Odd Things`,
       r.feast && `A victory feast: every floor works ${r.feast_pct ?? S.tw.rules.feast_pct}% better for a day`,
       messes.length && `${r.mess_levels || messes.length} level${(r.mess_levels || messes.length) > 1 ? 's' : ''} of mess on ${names(messes.map(roomName))}`]
    : [r.odd > 0 && `+${Math.round(r.odd)} Odd Things`, r.lore > 0 && `+${Math.round(r.lore)} Lore`,
       r.mana < 0 && `${Math.round(-r.mana)} Mana went missing`, r.blades < 0 && (gearLost(-r.blades) || `${Math.round(-r.blades)} gear dented`),
       messes.length && `${names(messes.map(roomName))} left in a mess`];
  // one line per round of the fight: what happened, never the stat behind it
  const R = r.rounds || {}, L = battleLines(kind, r), say = x => x && x[0];
  const rounds = kind === 'bigbad' ? [say(L.ward), say(L.fear), say(L.luck)] : [say(L.seen), ...(L.gear || []), say(L.luck), say(L.scared), say(L.fight)];
  if (kind === 'bigbad' && R.waves && R.waves.length){
    const won = R.waves.filter(w => w.power >= w.size).length;
    rounds.push(`The siege: your side held ${won} of ${R.waves.length} waves with ${R.spells} spells${R.live ? `, and ${R.live} wizard${R.live > 1 ? 's were' : ' was'} there live` : ''}.`);
    const best = R.waves.map(w => w.best).filter(Boolean); if (best.length) rounds.push(`Best spell: ${best[best.length - 1]}.`);
    if (R.rewrite) rounds.push('Someone rewrote the ending: a Standoff became a Rout.');
    if (R.tidied) rounds.push('The Moonlit Garden tidied every mess in the world.');
  }
  const stood = (R.defenses || []).map(d => d.name);
  const uniq = [...new Set(stood)];
  if (uniq.length) rounds.push(`${names(uniq)} did ${uniq.length > 1 ? 'their' : 'its'} bit.`);
  if (r.mess_hours) rounds.push(`Each level of mess fades in ${Math.round(r.mess_hours)} hours, or sooner with a mop.`);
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
$('again-raid').onclick = () => { if (S.tw && S.tw.last_raid) playReplay('attack', S.tw.last_raid); };
$('again-bb').onclick = () => { if (S.tw && S.tw.last_bigbad) playReplay('bigbad', S.tw.last_bigbad); };
window.wbReplayEnd = endReplay;   // tests skip ahead
