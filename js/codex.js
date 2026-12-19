// The Codex (/codex/): the players' guide. One page per chapter, picked by the address's #hash.
// The numbers it prints come from the server (wb_codex, the same econ the game runs on); until they
// arrive, or if the crows can't get through, each number reads as a plain phrase instead.
// The pictures are the game's own pixel art: the atlas sprites, the hodge-podge tower and rooms.
import { rpc } from './api.js';
import { loadAtlas, Layer, present, lights } from './pixel.js';
import { drawWizard, drawApprentice, drawMinion, drawFoe, apprenticeLook, SCHOOLS, LIGHT } from './figures.js';
import { drawTower } from './hodge.js';
import { drawRoom } from './roomart.js';
import { stations } from './play/pixelfloor.js';
import { KINDS } from './towerart.js';
import { SCH } from './art.js';

const $ = id => document.getElementById(id);
const pages = [...document.querySelectorAll('.cx-page')];
const SCALE = 3;   // canvas pixels per art pixel; CSS then fits the canvas to the column
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SCHOOL_KEY = 'wb.codex.school';

// ---------------------------------------------------------------- chapters
function show(){
  const id = location.hash.slice(1), page = pages.find(p => p.id === id) || pages[0];
  for (const p of pages) p.hidden = p !== page;
  for (const a of document.querySelectorAll('#cx-toc a[href^="#"]')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + page.id);
  document.title = `${page.dataset.title} · The Codex · Wizard Blades`;
  menu(false);
  window.scrollTo(0, 0);
  redraw(page);
  if (page.id === 'floors') rooms();
  return page;
}
function menu(open){
  $('cx-menu').setAttribute('aria-expanded', String(open));
  $('cx-toc').classList.toggle('open', open);
}
$('cx-menu').addEventListener('click', () => menu($('cx-menu').getAttribute('aria-expanded') !== 'true'));
addEventListener('hashchange', show);

// ---------------------------------------------------------------- numbers from the server
export let rules = null;
const get = (o, path) => path.split('.').reduce((v, k) => v == null ? v : v[k], o);
function fill(){
  if (!rules) return;
  for (const el of document.querySelectorAll('[data-n]')){
    const v = get(rules, el.dataset.n);
    if (v != null && Number.isFinite(Number(v))) el.textContent = el.dataset.f.replace('{}', v);
  }
  floors();
}
async function fetchRules(){
  try {
    const r = await rpc('wb_codex');
    const clock = r.rules && r.rules.clock;
    rules = {...r, game_hours: clock && clock.day_s ? Math.round(clock.day_s/360)/10 : null};
  } catch { rules = null; }
  fill();
}

// ---------------------------------------------------------------- the floors
// in the order they unlock; the ones there from the start keep the game's own order
function floorKinds(){
  const U = (rules && rules.unlock) || {}, keys = Object.keys(KINDS);
  return keys.map((k, i) => ({k, at: U[k] || 0, i})).sort((a, b) => a.at - b.at || a.i - b.i);
}
function school(){ const s = localStorage.getItem(SCHOOL_KEY); return SCHOOLS.includes(s) ? s : null; }
function floors(){
  const box = $('cx-floors'); if (!box) return;
  const mine = school(), fav = mine && rules && rules.schools ? rules.schools[mine] : null;
  box.innerHTML = '';
  for (const {k, at} of floorKinds()){
    const K = KINDS[k], card = document.createElement('section');
    card.className = 'cx-floor' + (k === fav ? ' fav' : ''); card.dataset.kind = k;
    const when = k === 'hearth' ? 'Every tower starts with one' : !rules ? '' : at ? `Unlocks at ${at} floors` : 'Ready from the start';
    card.innerHTML = `<canvas class="px" data-room="${k}" width="1" height="1" role="img" aria-label="Inside a ${K.name}"></canvas>
      <h3>${K.name}</h3>${when ? `<p class="when small">${when}</p>` : ''}${k === fav ? `<p class="fav-note small">Your school's favourite</p>` : ''}<p class="small">${K.does}</p>`;
    box.append(card);
  }
  rooms();
}
function schoolPicker(){
  const box = $('cx-school-pick'); if (!box) return;
  box.innerHTML = '<span class="small muted">My school:</span>';
  for (const s of SCHOOLS){
    const b = document.createElement('button'); b.type = 'button'; b.dataset.school = s; b.textContent = SCH[s].name;
    b.setAttribute('aria-pressed', String(school() === s));
    b.addEventListener('click', () => {
      localStorage.setItem(SCHOOL_KEY, s);
      for (const o of box.querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b));
      floors();
    });
    box.append(b);
  }
}

// ---------------------------------------------------------------- pictures
let art = false;
const NIGHT = '#0b0920';
// draw on a small art-pixel layer, then scale it up crisp onto the canvas and add the glows
function paint(cv, w, h, fn){
  const L = new Layer(w, h);
  L.rect(0, 0, w, h, NIGHT);
  const glow = fn(L) || [];
  cv.width = L.w*SCALE; cv.height = L.h*SCALE;
  const c = cv.getContext('2d');
  present(c, L, SCALE); lights(c, glow, SCALE);
}
const ground = (L, y) => { L.rect(0, y, L.w, L.h - y, '#1a1440'); L.rect(0, y, L.w, 1, '#2f2668'); };
const LOOKS = [
  {school:'fire', hat:'cone', beard:'long', robe:'bell', staff:'orb', skin:1, hair:4},
  {school:'hedge', hat:'wide', beard:'none', robe:'cloak', staff:'crook', skin:3, hair:1},
  {school:'seeing', hat:'hood', beard:'short', robe:'slim', staff:'crystal', skin:0, hair:2, face:'shadow'},
  {school:'trickery', hat:'bent', beard:'forked', robe:'bell', staff:'orb', skin:4, hair:0},
  {school:'weather', hat:'crown', beard:'long', robe:'slim', staff:'crystal', skin:2, hair:3},
];
let tick = 0, towerPic = null;
const PICTURES = {
  hero(L){
    ground(L, 84);
    const out = [];
    LOOKS.forEach((look, i) => out.push(...drawWizard(L, look, 32 + i*64, 86, {frame: (tick + i) & 1, flip: i > 2})));
    ['Pim', 'Odile', 'Bram', 'Wren'].forEach((n, i) => drawApprentice(L, apprenticeLook(n), 64 + i*64, 88, {frame: 0, flip: i % 2 === 1}));
    for (let i = 0; i < 6; i++) drawMinion(L, i, 14 + i*58, 90 - ((tick + i) % 2), {frame: (tick + i) % 3, flip: i % 2 === 0});
    return out;
  },
  schools(L){
    ground(L, 70);
    return LOOKS.flatMap((look, i) => drawWizard(L, look, 32 + i*64, 74, {frame: (tick + i) & 1}));
  },
  folk(L){
    ground(L, 52);
    ['Pim', 'Odile', 'Bram', 'Wren', 'Sefa'].forEach((n, i) => drawApprentice(L, apprenticeLook(n), 20 + i*48, 58, {frame: (tick + i) & 3, flip: i % 2 === 1}));
    for (let i = 0; i < 8; i++) drawMinion(L, i, 40 + i*25, 60 - ((tick + i) % 2)*2, {frame: (tick + i) % 3, flip: i % 3 === 0});
    return [];
  },
  foes(L){
    ground(L, 102);
    ['geese', 'knights', 'auditors', 'dragon', 'damp', 'choir'].forEach((f, i) => drawFoe(L, f, [20, 62, 108, 178, 244, 292][i], 106, {frame: (tick + i) & 1}));
    return [];
  },
  kitchen(L){ return room(L, 'kitchen', 11); },
  tower(L){
    const kinds = ['hearth', 'kitchen', 'library', 'forge', 'garden', 'observatory', 'mirrors', 'belfry', 'rooftop'];
    const T = towerPic || (towerPic = drawTower('codex', kinds.map((kind, idx) => ({kind, idx})), 'trickery'));
    L.size(T.w, T.h); L.rect(0, 0, T.w, T.h, NIGHT);
    const tmp = new Layer(T.w, T.h); tmp.x.putImageData(new ImageData(T.pix.d, T.w, T.h), 0, 0);
    L.blit(tmp);
    return T.floors.flatMap(f => f.windows.map(w => ({x: w.x + 1, y: w.y + 2, r: 8, col: [255, 190, 110], a: .35})));
  },
};
// a cutaway room with its furniture and a few minions at work
function room(L, kind, seed){
  const floorY = Math.round(L.h*.7), R = drawRoom(kind, L.w, L.h, floorY, seed);
  const tmp = new Layer(L.w, L.h); tmp.x.putImageData(new ImageData(R.pix.d, L.w, L.h), 0, 0); L.blit(tmp);
  for (const s of stations(kind)) L.spr(`st_${s.s}`, Math.round(6 + s.x*(L.w - 12)), floorY + 4);
  for (let i = 0; i < 3; i++) drawMinion(L, seed + i, Math.round(L.w*(.22 + i*.28)), floorY + 14, {frame: (tick + i) % 3, flip: i === 1});
  return R.lights;
}
function rooms(){
  if (!art) return;
  for (const cv of document.querySelectorAll('canvas[data-room]')){
    if (cv.dataset.drawn) continue;
    const k = cv.dataset.room; cv.dataset.drawn = '1';
    paint(cv, 120, 64, L => room(L, k, k.length*7 + 3));
  }
}
// the size each picture is drawn at, in art pixels (the canvas's width and height attributes at load)
for (const cv of document.querySelectorAll('canvas[data-art]')){ cv.dataset.w = cv.width; cv.dataset.h = cv.height; }
function redraw(page){
  if (!art) return;
  for (const cv of page.querySelectorAll('canvas[data-art]')){
    const fn = PICTURES[cv.dataset.art]; if (fn) paint(cv, Number(cv.dataset.w), Number(cv.dataset.h), fn);
  }
}

// ---------------------------------------------------------------- start
schoolPicker();
floors();
const first = show();
fetchRules();
loadAtlas().then(() => {
  art = true;
  const page = pages.find(p => !p.hidden) || first;
  redraw(page); if (page.id === 'floors') rooms();
  // a gentle idle bob: wizards and minions shift their weight a few times a second
  if (!reduce) setInterval(() => { tick++; const p = pages.find(q => !q.hidden); if (p && !document.hidden && p.id !== 'floors') redraw(p); }, 450);
}).catch(() => {});

// for tests
window.wbCodex = {get rules(){ return rules; }, get art(){ return art; }, show, LIGHT};
