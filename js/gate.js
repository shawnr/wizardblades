// The card gate: rebuild both sides of your membership card.
import { stage, reduce } from './art.js';
import { loadAtlas, ART_BASE } from './pixel.js';
import { gateScene } from './gatescene.js';
import { DRAWERS, drawPiece, SIZE } from './pieces.js';
import { store, unseal, gate, whenOpen } from './api.js';
import { SEALED } from './sealed.js';
import { sfx, setScene, muteButton, taps } from './sound.js';

const $ = id => document.getElementById(id);
if (store.cfg) $('back').classList.remove('hidden');
stage($('bgc'), $('bg'), () => {}, {pixel:() => gateScene, fps:() => 20});

// ---------- piece canvases: one slow loop draws every little piece ----------
loadAtlas(ART_BASE, ['card']).catch(e => console.error(e));   // only the pieces; the names are on the buttons either way
function pieceCanvas(id){
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; cv.dataset.piece = id;
  drawPiece(cv.getContext('2d'), id, now()); return cv;   // drawn at once, so rebuilding the tray never blinks
}
const now = () => reduce ? 0 : performance.now()/1000;
setInterval(() => {
  if (document.hidden) return;
  const t = now();
  for (const cv of document.querySelectorAll('canvas[data-piece]')) drawPiece(cv.getContext('2d'), cv.dataset.piece, t);
}, 80);

// ---------- the tray ----------
const LABEL = {}; DRAWERS.forEach(d => d.items.forEach(([id, name]) => LABEL[id] = {kind:d.kind, name}));
LABEL.text = {kind:'text', name:'Inscription'};
let drawer = 0, armed = null, target = null;   // the open drawer, the piece picked up by a tap, the slot picked by a tap
const HINT = $('hint').textContent, TEXT_HINT = 'Put the inscription in a slot, then write it on one line or several; Enter starts a new line.';
const fits = id => LABEL[id].kind === 'fx' ? 'fx' : 'main';   // which slots a piece goes in
function buildTray(){
  const dr = $('drawers'), ps = $('pieces'), keep = +ps.dataset.drawer === drawer ? ps.scrollLeft : 0, along = dr.scrollLeft; dr.innerHTML = '';
  [...DRAWERS, {label:'Inscription', kind:'text'}].forEach((d, i) => {
    const b = document.createElement('button'); b.textContent = d.label; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === drawer); b.setAttribute('aria-pressed', i === drawer);
    b.onclick = () => openDrawer(i); dr.appendChild(b);
  });
  // on a phone the drawers are a strip: keep the open one in sight
  const on = dr.children[drawer], left = on.offsetLeft - dr.offsetLeft;
  dr.scrollLeft = Math.min(left - 18, Math.max(along, left + on.offsetWidth + 18 - dr.clientWidth));
  $('hint').textContent = drawer < DRAWERS.length ? HINT : TEXT_HINT;
  ps.innerHTML = ''; ps.dataset.drawer = drawer;
  const items = drawer < DRAWERS.length ? DRAWERS[drawer].items : [['text', 'Inscription']];
  for (const [id, name] of items){
    const b = document.createElement('button'); b.className = 'piece' + (armed === id ? ' on' : ''); b.dataset.id = id;
    b.setAttribute('aria-label', `${name}. ${target && target.type === fits(id) ? 'Goes in the slot you picked.' : 'Then choose a slot on the card.'}`);
    b.appendChild(pieceCanvas(id)); const s = document.createElement('span'); s.textContent = name; b.appendChild(s);
    b.addEventListener('pointerdown', e => startDrag(e, id, null));
    b.addEventListener('click', () => {
      if (dragMoved) return;
      if (target && target.type === fits(id)) return put(target, id);
      target = null; armed = armed === id ? null : id; buildTray(); mark();
    });
    ps.appendChild(b);
  }
  ps.scrollLeft = keep;
}
function openDrawer(i){ drawer = i; buildTray(); }
const slabs = () => [$('slabA'), $('slabB')];
// phones show one side of the card at a time
function flip(side){
  if (target && target.side !== side){ target = null; mark(); }
  $('cards').dataset.show = side;
  for (const s of ['A', 'B']){ const b = $('flip-' + s); b.setAttribute('aria-selected', s === side); b.setAttribute('aria-pressed', s === side); }
}
$('flip-A').onclick = () => flip('A'); $('flip-B').onclick = () => flip('B');

// ---------- the slots ----------
// Each side has a big slot on each half and a small one in each corner. A piece snaps into the
// nearest slot of its size, and every filled slot has its own × to empty it.
const SPOTS = [['L', 'main', 'left'], ['R', 'main', 'right'], ['tl', 'fx', 'top left corner'], ['tr', 'fx', 'top right corner'], ['bl', 'fx', 'bottom left corner'], ['br', 'fx', 'bottom right corner']];
const slots = [];   // {side, spot, type, name, el, button, clear, item: {id, kind, el, input?} | null}
let words = '';     // what the inscription says, kept while it is off the card
for (const slab of slabs()) for (const [spot, type, name] of SPOTS){
  const side = slab.dataset.side, el = document.createElement('div'), button = document.createElement('button'), clear = document.createElement('button');
  const slot = {side, spot, type, name:`Side ${side}, ${name}`, el, button, clear, item:null};
  el.className = `slot ${type} ${spot}`; el.dataset.spot = spot;
  button.type = clear.type = 'button'; button.dataset.sfx = clear.dataset.sfx = 'none'; button.className = 'spot'; clear.className = 'clear'; clear.textContent = '×';
  clear.addEventListener('click', e => { e.stopPropagation(); if (!dragMoved) empty(slot); });
  button.addEventListener('keydown', e => { if (slot.item && (e.key === 'Delete' || e.key === 'Backspace')) empty(slot); });
  el.append(button, clear); slab.appendChild(el); slots.push(slot);
}
const slotOf = el => slots.find(s => s.el === el);
const within = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
const slabAt = (x, y) => slabs().find(s => within(s.getBoundingClientRect(), x, y));
// where a piece let go at this point lands: the slot under it, else the nearest empty one, else the nearest
function slotFor(id, x, y){
  const slab = slabAt(x, y); if (!slab) return null;
  const near = slots.filter(s => s.side === slab.dataset.side && s.type === fits(id)).map(s => { const r = s.el.getBoundingClientRect(); return {s, hit:within(r, x, y), d:Math.hypot(x - (r.left + r.right)/2, y - (r.top + r.bottom)/2)}; }).sort((a, b) => a.d - b.d);
  return (near.find(n => n.hit) || near.find(n => !n.s.item) || near[0]).s;
}
// light the slots a held piece can go in, and the one that is picked
function mark(held = armed){
  for (const s of slabs()){ s.classList.toggle('armed', !!held); s.dataset.want = held ? fits(held) : ''; }
  for (const s of slots) s.el.classList.toggle('on', s === target);
}

// ---------- placing ----------
// the inscription box grows with its lines (the stylesheet sets the smallest and tallest it gets)
function fitLines(el){ el.style.height = 'auto'; el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px'; }
function makeItem(id){
  const el = document.createElement('div'), item = {id, kind:LABEL[id].kind, el}; let handle = el;
  if (item.kind === 'text'){
    el.className = 'inscr';
    const g = handle = document.createElement('span'); g.className = 'grip'; g.textContent = '⠿'; g.setAttribute('aria-hidden', 'true');
    const inp = item.input = document.createElement('textarea'); inp.rows = 2; inp.placeholder = 'Inscribe,\nline by line'; inp.setAttribute('aria-label', 'Inscription text, one line or several'); inp.maxLength = 40; inp.value = words;
    inp.addEventListener('input', () => { words = inp.value; fitLines(inp); update(); });
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') empty(slots.find(s => s.item === item)); });
    el.append(g, inp);
  } else { el.className = 'placed' + (item.kind === 'fx' ? ' fx' : ''); el.appendChild(pieceCanvas(id)); }
  handle.addEventListener('pointerdown', e => startDrag(e, id, slots.find(s => s.item === item)));
  return item;
}
function fill(slot, item){
  if (slot.item && slot.item !== item) slot.item.el.remove();
  slot.item = item; if (item) slot.el.insertBefore(item.el, slot.clear);
  slot.el.classList.toggle('full', !!item);
}
// put a piece in a slot; one dragged from another slot trades places with whatever was there
function put(slot, id, from = null){
  sfx('gate_snap');
  // the card has one inscription, so taking it from the tray again moves it
  const old = id === 'text' && !from ? slots.find(s => s.item && s.item.kind === 'text') : from;
  const item = old ? old.item : makeItem(id), out = from ? slot.item : null;
  if (old && old !== slot){ item.el.remove(); fill(old, null); if (out){ fill(slot, null); out.el.remove(); fill(old, out); } }
  fill(slot, item);
  armed = target = null; buildTray(); mark(); update();
  if (item.input){ fitLines(item.input); if (!from){ item.input.focus(); item.input.select(); } }   // straight away: phones only raise the keyboard during the tap itself
}
// empty a slot and leave it picked, with its drawer open: the next piece tapped goes in there
function empty(slot){
  const was = slot.item; if (!was) return;
  sfx('ui_close'); was.el.remove(); fill(slot, null);
  armed = null; target = slot; openDrawer(DRAWERS.findIndex(d => d.kind === was.kind) + (was.kind === 'text' ? DRAWERS.length + 1 : 0));
  mark(); update(); slot.button.focus({preventScroll:true});
}

// by tapping: a piece then a slot, or a slot then a piece
for (const slab of slabs()) slab.addEventListener('click', e => {
  if (dragMoved) return;
  const tapped = slotOf(e.target.closest('.slot'));
  if (armed) return put(tapped && tapped.type === fits(armed) ? tapped : slotFor(armed, e.clientX, e.clientY), armed);
  if (!tapped || e.target.closest('.inscr')) return;
  sfx('ui_tap'); target = target === tapped ? null : tapped;
  if (target && (target.type === 'fx') !== (drawer === 3)) drawer = target.type === 'fx' ? 3 : 0;
  buildTray(); mark();
});

// by dragging, with pointer events (mouse, pen, finger)
let drag = null, dragMoved = false;
function startDrag(e, id, from){
  if (e.button > 0) return;
  stopDrag(); dragMoved = false;
  drag = {id, from, pointer:e.pointerId, sx:e.clientX, sy:e.clientY, ghost:null};
}
// Every way a drag can end comes through here, so no floating piece is ever left behind. The
// browser takes a finger over for scrolling with "pointercancel", and then no "pointerup" comes.
function stopDrag(){
  if (!drag) return null;
  const d = drag; drag = null;
  if (d.ghost) d.ghost.remove();
  if (d.from) d.from.el.classList.remove('lifted');
  for (const s of slots) s.el.classList.remove('over');
  mark();
  return d;
}
window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  if (!dragMoved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
  if (!dragMoved){
    dragMoved = true; armed = target = null;
    const g = drag.ghost = document.createElement('div'); g.className = 'ghost'; g.appendChild(pieceCanvas(drag.id)); document.body.appendChild(g);
    if (drag.from) drag.from.el.classList.add('lifted');
    for (const b of $('pieces').children) b.classList.remove('on');
    mark(drag.id);
  }
  e.preventDefault();
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  const over = slotFor(drag.id, e.clientX, e.clientY);
  for (const s of slots) s.el.classList.toggle('over', s === over);
});
window.addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  const d = stopDrag(); if (!dragMoved) return;
  const slot = slotFor(d.id, e.clientX, e.clientY);
  if (slot && slot !== d.from) put(slot, d.id, d.from);
  else if (!slot && d.from) empty(d.from);
  setTimeout(() => dragMoved = false, 0);
});
window.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pointer){ stopDrag(); dragMoved = false; } });

// ---------- the checklist ----------
const FX = 4;   // effects on a finished card
const NEED = [['char', 'Character'], ['weapon', 'Weapon'], ['item', 'Item'], ['text', 'Inscription'], ['fx', 'Effects']];
const count = k => slots.filter(({item:p}) => p && p.kind === k && (k !== 'text' || p.input.value.trim())).length;
const isDone = k => k === 'fx' ? count(k) === FX : count(k) >= 1;
function update(){
  const ul = $('check'); ul.innerHTML = '';
  for (const [k, name] of NEED){
    const li = document.createElement('li'); li.textContent = k === 'fx' ? `${name} (${count(k)} of ${FX})` : name; if (isDone(k)) li.className = 'done'; ul.appendChild(li);
  }
  for (const s of slots){
    const what = s.item ? LABEL[s.item.id].name : 'empty';
    s.button.setAttribute('aria-label', `${s.name}: ${what}`); s.clear.setAttribute('aria-label', `Clear ${what}, ${s.name}`);
  }
  $('err').textContent = '';
}

// ---------- filing ----------
// A card written out. `laid` is its pieces and where each one is: [{side, spot, item}]
function cardString(laid){
  const side = s => laid.filter(o => o.side === s).map(({spot:zone, item:p}) => {
    if (p.kind === 'fx') return `fx:${p.id}`;
    // line breaks count as spaces, so stacked words and one line are the same card
    if (p.kind === 'text') return `text:${p.input.value.trim().toLowerCase().replace(/\s+/g, ' ')}@${zone}`;
    return `${p.kind}:${p.id}@${zone}`;
  }).sort().join(',');
  return `A[${side('A')}]B[${side('B')}]`;
}
// nobody can tell which side of the wooden card is the front, so either way round is the same card
const cardStrings = laid => [laid, laid.map(o => ({...o, side:o.side === 'A' ? 'B' : 'A'}))].map(cardString);
// opens the envelope with the first card that fits, and says which: the server only knows that one
async function tryCard(cards){
  for (const card of cards) try { return {card, cfg:await unseal(SEALED, card)}; } catch { /* try the next */ }
  return null;
}
// Are these the right pieces in the wrong places? Tries the player's own pieces every other way:
// the big ones in each other's slots, the effects shared out between the sides. A few hundred cards at most.
async function onlyMisplaced(laid){
  const big = laid.filter(o => o.item.kind !== 'fx'), fx = laid.filter(o => o.item.kind === 'fx'), cards = new Set();
  const orders = a => a.length < 2 ? [a] : a.flatMap((x, i) => orders([...a.slice(0, i), ...a.slice(i + 1)]).map(r => [x, ...r]));
  for (const items of orders(big.map(o => o.item))) for (let n = 0; n < 2**fx.length; n++)
    cards.add(cardString([...big.map((o, i) => ({...o, item:items[i]})), ...fx.map((o, i) => ({...o, side:n >> i & 1 ? 'B' : 'A'}))]));
  return !!await tryCard(cards);
}
const MISPLACED = 'The committee recognises every one of these pieces, but not where you put them. It suggests another look at your card.';
const pick = a => a[Math.floor(Math.random()*a.length)];
function letter(){
  const all = slots.map(s => s.item).filter(Boolean);
  const ch = all.find(p => p.kind === 'char'), it = all.find(p => p.kind === 'item'), wp = all.find(p => p.kind === 'weapon');
  const who = ch ? LABEL[ch.id].name : 'Nobody in Particular', what = it ? LABEL[it.id].name : 'Empty Pocket';
  return pick([
    `Your application as ${who} of the ${what} has been forwarded to a different society. They seem nice.`,
    `The committee has reviewed your card with great interest and some squinting. It is not quite the card. Please try again, in your own time.`,
    `Thank you for applying as ${who}${wp ? ' with ' + LABEL[wp.id].name.toLowerCase() : ''}. A card like this has never been issued, though the committee admires the ambition.`,
    `The Hourglass looked at your card, then looked away. That is how it says no.`,
    `Card not recognized. The committee notes that members tend to remember their own cards, and wishes you a pleasant evening regardless.`
  ]);
}
$('file').onclick = async () => {
  if (!NEED.every(([k]) => isDone(k))){
    sfx('ui_error');
    $('err').textContent = count('fx') > FX ? `That is ${count('fx')} effects. The committee's cards have ${FX}. It admires the sparkle.` : 'The form is incomplete. The committee has noticed, and is disappointed in a supportive way.';
    return;
  }
  const L = $('letter'), laid = slots.filter(s => s.item).map(({side, spot, item}) => ({side, spot, item})); L.classList.remove('hidden', 'ok');
  let why = null;
  try {
    const right = await tryCard(cardStrings(laid));
    if (!right){ if (await onlyMisplaced(laid)) why = MISPLACED; throw new Error('not the card'); }
    const {card, cfg} = right;
    const env = new URLSearchParams(location.search).get('db'); if (env) store.env = env;
    // a right card before the solstice: recognised, but not yet let in
    const g = await gate();
    if (g && !g.open && !g.early){
      L.classList.add('ok');
      L.innerHTML = '<h3>The committee recognises your card.</h3><p></p><p><em>Keep it somewhere dark until then. Regards, the Committee (acting)</em></p>';
      L.querySelector('p').textContent = `It is not yet receiving new wizards. The gate opens at the solstice: ${whenOpen(g.opensAt)}.`;
      L.scrollIntoView({behavior:'smooth', block:'center'});
      return;
    }
    store.cfg = cfg; store.card = card;
    L.classList.add('ok');
    sfx('gate_unlock');
    L.innerHTML = '<h3>The committee is satisfied.</h3><p>Welcome back, member. Your tower is this way.</p>';
    setTimeout(() => location.href = '../play/' + location.search, 1600);
  } catch {
    sfx('ui_error');
    L.innerHTML = '<h3>From the desk of the Committee</h3><p></p><p><em>Regards, the Committee (acting)</em></p>';
    L.querySelector('p').textContent = why || letter();
  }
  L.scrollIntoView({behavior:'smooth', block:'center'});
};

buildTray(); update(); mark();
$('stuck').remove();   // the form works, so the "not working" note is not needed
console.log('%cThe Hourglass is watching the console. It is not angry. It is an hourglass.', 'color:#ffd36e;font:16px Georgia');

// the grim threshold music, from the first tap; the speaker in the corner mutes it
setScene({music:'threshold'}); taps(); muteButton($('snd'));
