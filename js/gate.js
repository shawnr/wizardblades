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
let drawer = 0, armed = null;
const HINT = $('hint').textContent, TEXT_HINT = 'Tap the inscription, then tap the card where it goes. Write it on one line or several; Enter starts a new line.';
function buildTray(){
  const dr = $('drawers'); dr.innerHTML = '';
  [...DRAWERS, {label:'Inscription', kind:'text'}].forEach((d, i) => {
    const b = document.createElement('button'); b.textContent = d.label; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === drawer); b.setAttribute('aria-pressed', i === drawer);
    b.onclick = () => { drawer = i; buildTray(); }; dr.appendChild(b);
  });
  $('hint').textContent = drawer < DRAWERS.length ? HINT : TEXT_HINT;
  const ps = $('pieces'); ps.innerHTML = '';
  const items = drawer < DRAWERS.length ? DRAWERS[drawer].items : [['text', 'Inscription']];
  for (const [id, name] of items){
    const b = document.createElement('button'); b.className = 'piece' + (armed === id ? ' on' : ''); b.dataset.id = id;
    b.setAttribute('aria-label', `${name}. Then choose a side of the card.`);
    b.appendChild(pieceCanvas(id)); const s = document.createElement('span'); s.textContent = name; b.appendChild(s);
    b.addEventListener('pointerdown', e => startDrag(e, {id, from:null}));
    b.addEventListener('click', () => { if (dragMoved) return; armed = armed === id ? null : id; buildTray(); markArmed(); });
    ps.appendChild(b);
  }
}
function markArmed(){ for (const s of slabs()) s.classList.toggle('armed', !!armed); }
const slabs = () => [$('slabA'), $('slabB')];
// phones show one side of the card at a time
function flip(side){
  $('cards').dataset.show = side;
  for (const s of ['A', 'B']){ const b = $('flip-' + s); b.setAttribute('aria-selected', s === side); b.setAttribute('aria-pressed', s === side); }
}
$('flip-A').onclick = () => flip('A'); $('flip-B').onclick = () => flip('B');

// ---------- placing ----------
// the inscription box grows with its lines (the stylesheet sets the smallest and tallest it gets)
function fitLines(el){ el.style.height = 'auto'; el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px'; }
const placed = {A:[], B:[]};   // {id, kind, x, y, el, text?}
function place(side, id, x, y, existing){
  const slab = $('slab' + side), kind = LABEL[id].kind;
  let item = existing;
  if (!item){
    item = {id, kind};
    if (kind === 'text'){
      const w = document.createElement('div'); w.className = 'inscr';
      const g = document.createElement('span'); g.className = 'grip'; g.textContent = '⠿'; g.setAttribute('aria-hidden', 'true');
      const inp = document.createElement('textarea'); inp.rows = 2; inp.placeholder = 'Inscribe here,\nline by line'; inp.setAttribute('aria-label', 'Inscription text, one line or several'); inp.maxLength = 40;
      inp.addEventListener('input', () => { fitLines(inp); update(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Escape'){ remove(item); } });
      w.append(g, inp); item.el = w; item.input = inp;
      g.addEventListener('pointerdown', e => startDrag(e, {id, from:item}));
      requestAnimationFrame(() => inp.focus());
    } else {
      const w = document.createElement('div'); w.className = 'placed' + (kind === 'fx' ? ' fx' : ''); w.tabIndex = 0;
      w.setAttribute('role', 'img'); w.setAttribute('aria-label', LABEL[id].name + ' on side ' + side + '. Press Delete to remove.');
      w.appendChild(pieceCanvas(id)); item.el = w;
      w.addEventListener('pointerdown', e => startDrag(e, {id, from:item}));
      w.addEventListener('keydown', e => { if (e.key === 'Delete' || e.key === 'Backspace'){ remove(item); } });
    }
  } else {
    placed[item.side] = placed[item.side].filter(p => p !== item);
  }
  item.side = side; item.x = Math.min(.95, Math.max(.05, x)); item.y = Math.min(.95, Math.max(.05, y));
  item.el.style.left = (item.x*100) + '%'; item.el.style.top = (item.y*100) + '%';
  slab.appendChild(item.el); placed[side].push(item);
  update();
  return item;
}
function remove(item){ placed[item.side] = placed[item.side].filter(p => p !== item); item.el.remove(); update(); }

// tap-to-place
for (const s of slabs()) s.addEventListener('click', e => {
  if (!armed || e.target !== s && !e.target.classList.contains('halfline')) return;
  const r = s.getBoundingClientRect(); sfx('gate_snap'); place(s.dataset.side, armed, (e.clientX - r.left)/r.width, (e.clientY - r.top)/r.height);
  armed = null; buildTray(); markArmed();
});

// drag and drop with pointer events (mouse, pen, finger)
let drag = null, dragMoved = false;
function startDrag(e, d){
  if (e.button > 0) return;
  dragMoved = false;
  drag = {...d, sx:e.clientX, sy:e.clientY, ghost:null};
  window.addEventListener('pointermove', moveDrag); window.addEventListener('pointerup', endDrag, {once:true});
}
function slabAt(x, y){ return slabs().find(s => { const r = s.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }); }
function moveDrag(e){
  if (!drag) return;
  if (!dragMoved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
  if (!dragMoved){
    dragMoved = true;
    if (drag.from && drag.from.kind === 'text'){ drag.ghost = null; }
    else { const g = document.createElement('div'); g.className = 'ghost'; g.appendChild(pieceCanvas(drag.id)); document.body.appendChild(g); drag.ghost = g; if (drag.from) drag.from.el.style.opacity = '.25'; }
  }
  e.preventDefault();
  if (drag.ghost){ drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
  if (drag.from && drag.from.kind === 'text'){ const s = slabAt(e.clientX, e.clientY); if (s){ const r = s.getBoundingClientRect(); place(s.dataset.side, drag.id, (e.clientX - r.left)/r.width + .2, (e.clientY - r.top)/r.height, drag.from); } }
  for (const s of slabs()) s.classList.toggle('over', s === slabAt(e.clientX, e.clientY));
}
function endDrag(e){
  window.removeEventListener('pointermove', moveDrag);
  const d = drag; drag = null;
  for (const s of slabs()) s.classList.remove('over');
  if (!d || !dragMoved) return;
  if (d.ghost) d.ghost.remove();
  if (d.from && d.from.kind === 'text') return;
  const s = slabAt(e.clientX, e.clientY);
  if (s){ sfx('gate_snap'); const r = s.getBoundingClientRect(); const it = place(s.dataset.side, d.id, (e.clientX - r.left)/r.width, (e.clientY - r.top)/r.height, d.from); it.el.style.opacity = ''; }
  else if (d.from) remove(d.from);
  setTimeout(() => dragMoved = false, 0);
}

// ---------- the checklist ----------
const NEED = [['char', 'Character'], ['weapon', 'Weapon'], ['item', 'Item'], ['text', 'Inscription'], ['fx', 'Effects (four)']];
function update(){
  const all = [...placed.A, ...placed.B];
  const ul = $('check'); ul.innerHTML = '';
  for (const [k, name] of NEED){
    const n = all.filter(p => p.kind === k && (k !== 'text' || p.input.value.trim())).length;
    const li = document.createElement('li'); li.textContent = name; if (k === 'fx' ? n >= 4 : n >= 1) li.className = 'done'; ul.appendChild(li);
  }
  $('err').textContent = '';
}

// ---------- filing ----------
function cardString(){
  const side = s => placed[s].map(p => {
    const zone = p.x < .5 ? 'L' : 'R';
    if (p.kind === 'fx') return `fx:${p.id}`;
    // line breaks count as spaces, so stacked words and one line are the same card
    if (p.kind === 'text') return `text:${p.input.value.trim().toLowerCase().replace(/\s+/g, ' ')}@${zone}`;
    return `${p.kind}:${p.id}@${zone}`;
  }).sort().join(',');
  return `A[${side('A')}]B[${side('B')}]`;
}
const pick = a => a[Math.floor(Math.random()*a.length)];
function letter(){
  const all = [...placed.A, ...placed.B];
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
  const all = [...placed.A, ...placed.B];
  const done = NEED.every(([k]) => { const n = all.filter(p => p.kind === k && (k !== 'text' || p.input.value.trim())).length; return k === 'fx' ? n >= 4 : n >= 1; });
  if (!done){ sfx('ui_error'); $('err').textContent = 'The form is incomplete. The committee has noticed, and is disappointed in a supportive way.'; return; }
  const card = cardString();
  const L = $('letter'); L.classList.remove('hidden', 'ok');
  try {
    const cfg = await unseal(SEALED, card);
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
    L.querySelector('p').textContent = letter();
  }
  L.scrollIntoView({behavior:'smooth', block:'center'});
};

buildTray(); update();
console.log('%cThe Hourglass is watching the console. It is not angry. It is an hourglass.', 'color:#ffd36e;font:16px Georgia');

// the grim threshold music, from the first tap; the speaker in the corner mutes it
setScene({music:'threshold'}); taps(); muteButton($('snd'));
