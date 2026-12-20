// The tower panel is long, so each part of it folds up under its heading, and a row of
// chips at the top jumps straight to any part. Inside a part, the longer pieces (the Big
// Bad, the Spellbook, Tower defenses, the shop's shelves) fold up on their own too, and
// what isn't open to you yet (locked floors, defenses not found) waits in a closed
// "later" fold at the end of its list. All of it is remembered on this device.
import { $ } from './state.js';

const KEY = 'wb.folds', LATER = 'wb.later';
const load = k => { try { return new Set(JSON.parse(localStorage.getItem(k)) || []); } catch { return new Set(); } };
const folded = load(KEY), opened = load(LATER);   // folds start open; "later" folds start shut
const save = () => localStorage.setItem(KEY, JSON.stringify([...folded]));
const lanes = () => [...document.querySelectorAll('#lanes > .lane')];
// the chip says it short; the heading says it in full
const nameOf = lane => lane.dataset.chip || lane.querySelector('h3 .fold-name').textContent;

function setFold(el, shut){
  el.classList.toggle('folded', shut);
  el.querySelector(':scope > h3 .fold, :scope > h4 .fold').setAttribute('aria-expanded', String(!shut));
  if (shut) folded.add(el.id); else folded.delete(el.id);
  save(); syncJump();
}
// a heading becomes a button that folds its part up to just the heading
function foldable(el, h, lane){
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'fold'; b.setAttribute('aria-controls', el.id);
  if (lane){   // a lane's name goes in its own span, so the chip can borrow it
    const name = document.createElement('span');
    name.className = 'fold-name'; name.textContent = h.firstChild.textContent.trim(); h.firstChild.remove();
    b.append(name);
  }
  b.append(...h.childNodes); h.appendChild(b);
  b.onclick = () => setFold(el, !el.classList.contains('folded'));
  const shut = folded.has(el.id);
  el.classList.toggle('folded', shut); b.setAttribute('aria-expanded', String(!shut));
}
for (const lane of lanes()) foldable(lane, lane.querySelector('h3'), true);
// a piece inside a part (class "sub", with an id and an h4 on top) folds on its own
export function subFold(el){
  const h = el.querySelector(':scope > h4');
  if (h && !h.querySelector('.fold')) foldable(el, h, false);
}
for (const el of document.querySelectorAll('#lanes .sub')) subFold(el);

// a closed fold at the end of a list for what isn't ready yet; it stays as you left it
export function later(key, label){
  const d = document.createElement('details'); d.className = 'later'; d.dataset.later = key;
  const s = document.createElement('summary'), box = document.createElement('div');
  s.textContent = label; d.append(s, box);
  d.open = opened.has(key);
  d.ontoggle = () => { if (d.open) opened.add(key); else opened.delete(key); localStorage.setItem(LATER, JSON.stringify([...opened])); };
  return {el: d, box};
}

// open a part of the panel (unfolding it and whatever holds it) and bring it into view
export function reveal(id){
  const el = $(id); if (!el) return;
  for (let p = el; p && p.id !== 'tw-body'; p = p.parentElement){
    if (p.tagName === 'DETAILS') p.open = true;
    else if (p.classList.contains('folded')) setFold(p, false);
  }
  el.scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}
// the chips: one to fold or open them all, then one per part that can be seen right now
let jsig = '';
export function syncJump(){
  const shown = $('lanes').classList.contains('hidden') ? [] : lanes().filter(l => getComputedStyle(l).display !== 'none');
  const extra = ['named-wrap', 'log-wrap', 'tome-wrap'].map(id => $(id)).filter(el => !el.classList.contains('hidden'));
  const anyOpen = shown.some(l => !l.classList.contains('folded'));
  const sig = JSON.stringify([shown.map(l => l.id), extra.map(e => e.id), anyOpen]);
  if (sig === jsig) return; jsig = sig;
  const nav = $('tw-jump'); nav.innerHTML = '';
  nav.classList.toggle('hidden', shown.length + extra.length < 3);
  const chip = (label, on, id) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (id) b.dataset.jump = id; b.onclick = on; nav.appendChild(b); return b; };
  // first, so it is always in reach even when the row of chips runs off a phone's edge
  chip(anyOpen ? 'Fold all' : 'Open all', () => { for (const l of shown) setFold(l, anyOpen); }).className = 'all';
  for (const l of shown) chip(nameOf(l), () => reveal(l.id), l.id);
  for (const e of extra) chip(e.id === 'named-wrap' ? 'Apprentices' : e.id === 'tome-wrap' ? 'Tomes' : 'Log', () => reveal(e.id), e.id);
  spy();
}
// the chip for the part you are reading lights up, and the row scrolls to keep it in sight
let here = '';
function spy(){
  const body = $('tw-body'), nav = $('tw-jump');
  if (!body || nav.classList.contains('hidden')) return;
  const top = body.getBoundingClientRect().top + nav.offsetHeight + 40;
  let cur = '';
  for (const b of nav.querySelectorAll('[data-jump]')){
    const el = $(b.dataset.jump);
    if (el && el.getBoundingClientRect().top <= top) cur = b.dataset.jump;
  }
  if (!cur) cur = (nav.querySelector('[data-jump]') || {dataset: {}}).dataset.jump || '';
  if (cur === here && nav.querySelector('.here')) return; here = cur;
  for (const b of nav.querySelectorAll('[data-jump]')){
    const on = b.dataset.jump === cur;
    b.classList.toggle('here', on);
    if (on){ b.setAttribute('aria-current', 'true'); const x = b.offsetLeft - nav.clientWidth/2 + b.offsetWidth/2; nav.scrollTo({left: Math.max(0, x)}); }
    else b.removeAttribute('aria-current');
  }
}
let raf = 0;
$('tw-body').addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; spy(); }); }, {passive: true});
