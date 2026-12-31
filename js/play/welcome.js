// A welcome back: after three days or more away, one card with what happened, who looked after the place, and
// the one thing worth doing first (wb.welcome). It shows before any replay, once, and is put away for good
// when it is closed.
import { S, $, esc, names } from './state.js';
import { KINDS } from '../towerart.js';
import { store, rpc } from '../api.js';
import { liveBattle } from './siege.js';
import { setDrawer, goTidy } from './tower.js';
import { reveal } from './folds.js';
import { show } from '../play.js';

const HOW = {gate:'helped at the gate', tea:'sent Tea', gift:'sent a gift'};
const CHAIR = ['kept your chair warm, and may need asking to give it back', 'has been answering the door as you, hat and all', 'wrote down everything that happened. It is mostly about soup', 'told every caller you were in the bath'];
const a = k => { const n = (KINDS[k] || {name:'floor'}).name; return `${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n}`; };
const upper = s => s[0].toUpperCase() + s.slice(1);
const many = (n, one, more) => n === 1 ? one : more.replace('{}', n);

// what happened, a line each; nothing is made up, so a quiet week is a short list
export function story(w, who){
  const b = w.bands || {}, n = (b.rout || 0) + (b.standoff || 0) + (b.shenanigans || 0);
  return [
    who && `${who} ${CHAIR[w.days % CHAIR.length]}.`,
    w.floors.length && `The builders finished ${names(w.floors.slice(0, 3).map(a))}${w.floors.length > 3 ? `, and ${w.floors.length - 3} more` : ''}.`,
    n ? [b.rout && many(b.rout, 'Your tower saw off a band on its own.', 'Your tower saw off {} bands on its own.'), b.standoff && many(b.standoff, 'One band gave up out of boredom.', '{} bands gave up out of boredom.'),
      b.shenanigans && many(b.shenanigans, 'One got in and made a mess.', '{} got in and made a mess.')].filter(Boolean).join(' ')
      : 'No bands bothered your tower. They like somebody to be home.',
    ...w.bigbads.map(x => `${upper(x.name)} came. ${{rout:'The island won the day', standoff:'It ended level', shenanigans:'There was a great deal of mopping afterwards'}[x.outcome]}${x.hero ? `, with ${x.hero} doing the most` : ''}.`),
    w.newcomers > 0 && many(w.newcomers, 'One new wizard moved in.', '{} new wizards moved in.'),
  ].filter(Boolean);
}
// the one thing worth doing first: mess, then the Big Bad, then idle builders, then idle scribes
export function firstThing(t){
  const messy = t.floors.filter(f => f.mess_level > 0).length, bb = t.bigbad;
  if (messy) return {text:messy > 1 ? `Tidy the worst of ${messy} messy rooms` : 'Tidy the one messy room', go:() => goTidy()};
  if (bb && !bb.wave && bb.hands && !bb.hands.you && new Date(bb.arrives_at) - Date.now() < 3*864e5) return {text:'See what is coming, and pledge your share', go:() => { setDrawer(true); reveal('bigbad'); }};
  if (!t.building && !(t.queue || []).length) return {text:'Choose your next floor', go:() => { setDrawer(true); reveal('lane-floors'); }};
  if (t.can_research && !t.research && !(t.study_queue || []).length) return {text:'Pick something to study', go:() => { setDrawer(true); reveal('lane-rs'); }};
  return {text:'See what the neighbours have built', go:() => show('map')};
}
let put = null;   // this one has been put away here, whatever the next answer still says
const key = t => `${t.id}:${t.welcome.days}:${t.welcome.newcomers}`;
// shows the card if one is waiting; true while it is up
export function welcomeBack(){
  const t = S.tw, el = $('welcome-card'), up = !el.classList.contains('hidden');
  if (!t || !t.you || !t.welcome || put === key(t) || S.siege || liveBattle()){ if (up) el.classList.add('hidden'); return false; }
  if (up) return true;
  // the card tells how the latest fights went, so they don't play one after another on the way in
  try { const s = JSON.parse(localStorage.getItem('wb.seen')) || {}; if (t.last_raid) s.attack = t.last_raid.id; if (t.last_bigbad) s.bigbad = t.last_bigbad.id; localStorage.setItem('wb.seen', JSON.stringify(s)); } catch {}
  const w = t.welcome, who = t.apprentices.find(x => !x.away), first = firstThing(t);
  $('wb-days').textContent = `${w.days} days away`;
  $('wb-title').textContent = `Welcome back, ${t.name}`;
  $('wb-story').innerHTML = story(w, who && who.name.split(' ')[0]).map(x => `<li>${esc(x)}</li>`).join('');
  $('wb-helped-wrap').classList.toggle('hidden', !w.helped.length);
  $('wb-helped').innerHTML = w.helped.map(h => `<li><b>${esc(h.name)}</b> ${names(h.how.map(k => HOW[k]))}.</li>`).join('');
  $('wb-first').textContent = first.text;
  const close = go => { put = key(t); el.classList.add('hidden'); rpc('wb_act', {spell:store.spell, act:'welcomed'}).catch(() => {}); go(); };
  $('wb-first').onclick = () => close(first.go); $('wb-close').onclick = () => close(() => setDrawer(true));
  el.onkeydown = e => { if (e.key === 'Escape'){ e.preventDefault(); close(() => setDrawer(true)); } };
  setDrawer(false, false);
  el.classList.remove('hidden'); el.scrollTop = 0; $('wb-first').focus({preventScroll:true});
  return true;
}
