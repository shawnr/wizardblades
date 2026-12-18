// The tower panel is long, so each part of it folds up under its heading, and a row of
// chips at the top jumps straight to any part. Folds are remembered on this device.
import { $ } from './state.js';

const KEY = 'wb.folds';
const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { return new Set(); } };
const folded = load();
const save = () => localStorage.setItem(KEY, JSON.stringify([...folded]));
const lanes = () => [...document.querySelectorAll('#lanes > .lane')];
// the chip says it short; the heading says it in full
const nameOf = lane => lane.dataset.chip || lane.querySelector('h3 .fold-name').textContent;

function setFold(lane, shut){
  lane.classList.toggle('folded', shut);
  lane.querySelector('h3 .fold').setAttribute('aria-expanded', String(!shut));
  if (shut) folded.add(lane.id); else folded.delete(lane.id);
  save(); syncJump();
}
// every lane heading becomes a button that folds the lane up to just its heading
for (const lane of lanes()){
  const h = lane.querySelector('h3'), b = document.createElement('button'), name = document.createElement('span');
  b.type = 'button'; b.className = 'fold'; b.setAttribute('aria-controls', lane.id);
  name.className = 'fold-name'; name.textContent = h.firstChild.textContent.trim(); h.firstChild.remove();
  b.append(name, ...h.childNodes); h.appendChild(b);
  b.onclick = () => setFold(lane, !lane.classList.contains('folded'));
  if (folded.has(lane.id)){ lane.classList.add('folded'); b.setAttribute('aria-expanded', 'false'); }
  else b.setAttribute('aria-expanded', 'true');
}
// open a part of the panel (unfolding it) and bring it into view
export function reveal(id){
  const el = $(id); if (!el) return;
  if (el.tagName === 'DETAILS') el.open = true;
  else if (el.classList.contains('folded')) setFold(el, false);
  el.scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}
// the chips: one per part that can be seen right now, plus one to fold or open them all
let jsig = '';
export function syncJump(){
  const shown = $('lanes').classList.contains('hidden') ? [] : lanes().filter(l => getComputedStyle(l).display !== 'none');
  const extra = ['named-wrap', 'log-wrap'].map(id => $(id)).filter(el => !el.classList.contains('hidden'));
  const anyOpen = shown.some(l => !l.classList.contains('folded'));
  const sig = JSON.stringify([shown.map(l => l.id), extra.map(e => e.id), anyOpen]);
  if (sig === jsig) return; jsig = sig;
  const nav = $('tw-jump'); nav.innerHTML = '';
  nav.classList.toggle('hidden', shown.length + extra.length < 3);
  const chip = (label, on, id) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (id) b.dataset.jump = id; b.onclick = on; nav.appendChild(b); };
  for (const l of shown) chip(nameOf(l), () => reveal(l.id), l.id);
  for (const e of extra) chip(e.id === 'named-wrap' ? 'Apprentices' : 'Log', () => reveal(e.id), e.id);
  chip(anyOpen ? 'Fold all' : 'Open all', () => { for (const l of shown) setFold(l, anyOpen); });
  nav.lastChild.className = 'all';
}
