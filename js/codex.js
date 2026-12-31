// The Codex (/codex/): the players' guide. One page per chapter, picked by the address's #hash; a
// hash can also name any section, glossary word or table row, and the Codex opens its chapter there.
// The numbers and the long lists (studies, defenses, spells, Big Bads, attackers, the shop) come from
// the server (wb_codex, the same tables and econ the game runs on); until they arrive, or if the crows
// can't get through, each number reads as a plain phrase instead.
// The pictures are the game's own pixel art, plus screenshots of the real game (art/codex/, made by
// tools/codex/shots.mjs) with numbered callouts drawn over them from art/codex/shots.json.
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
const STATS = {might: 'Might', wisdom: 'Wisdom', mending: 'Mending', mischief: 'Mischief'};
const OTHER = {luck: 'Luck', any: 'Any'};   // spells and defenses that lean on no stat
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------------------------------------------------------------- chapters
// the page a hash belongs to, and the element inside it (null when the hash names the page itself)
function target(){
  let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch {}
  const el = id && document.getElementById(id);
  const page = el && (el.classList.contains('cx-page') ? el : el.closest('.cx-page'));
  if (!page) return {page: pages[0], el: null};
  return {page, el: el === page ? null : el};
}
let current = null;
function show(){
  const {page, el} = target();
  for (const p of pages) p.hidden = p !== page;
  for (const a of document.querySelectorAll('#cx-chapters > li > a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + page.id);
  if (current !== page) sections(page);
  current = page;
  document.title = `${page.dataset.title} · The Wizard Blades Codex`;
  menu(false);
  redraw(page);
  if (page.id === 'floors') rooms();
  if (el){
    el.scrollIntoView({block: 'start'});
    el.classList.remove('cx-hit'); void el.offsetWidth; el.classList.add('cx-hit');
    setTimeout(() => el.classList.remove('cx-hit'), 1600);
  } else window.scrollTo(0, 0);
  return page;
}
// the current chapter's sections, listed under it in the chapters list
function sections(page){
  for (const u of document.querySelectorAll('.cx-sections')) u.remove();
  const li = document.querySelector(`#cx-chapters > li > a[href="#${page.id}"]`)?.parentElement;
  const hs = [...page.querySelectorAll('h2[id]')];
  if (!li || !hs.length) return;
  const ul = document.createElement('ul'); ul.className = 'cx-sections';
  for (const h of hs){
    const i = document.createElement('li'), a = document.createElement('a');
    a.href = '#' + h.id; a.textContent = h.textContent; i.append(a); ul.append(i);
  }
  li.append(ul);
}
function menu(open){
  $('cx-menu').setAttribute('aria-expanded', String(open));
  $('cx-toc').classList.toggle('open', open);
}
$('cx-menu').addEventListener('click', () => menu($('cx-menu').getAttribute('aria-expanded') !== 'true'));
addEventListener('hashchange', show);
// a link to the place you're already at still takes you there (and closes the menu on phones)
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute('href') === location.hash){ e.preventDefault(); show(); }
});

// ---------------------------------------------------------------- search
// every section heading, glossary word and table row is a place the search can send you
function places(){
  const out = [];
  for (const el of document.querySelectorAll('.cx-page h2[id], .cx-page h3[id], .cx-page dt[id], .cx-page tr[id], .cx-page li[id], .cx-page section[id]')){
    const page = el.closest('.cx-page');
    let title = el.matches('tr') ? el.cells[0]?.textContent : el.matches('section') ? el.querySelector('h3')?.textContent : el.matches('li') ? (el.querySelector('b')?.textContent || el.textContent) : el.textContent;
    title = (title || '').trim().replace(/\.$/, '');
    let body = el.textContent;
    if (el.matches('dt')) body += ' ' + (el.nextElementSibling?.textContent || '');
    if (el.matches('h2, h3')){
      for (let n = el.nextElementSibling; n && !n.matches('h2, h3'); n = n.nextElementSibling) body += ' ' + n.textContent;
    }
    out.push({id: el.id, title, chapter: page.dataset.title, body: body.replace(/\s+/g, ' ').trim(), section: el.matches('h2')});
  }
  for (const p of pages) out.push({id: p.id, title: p.dataset.title, chapter: 'Chapter', body: p.querySelector('h1')?.textContent || ''});
  return out;
}
function search(q){
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = [];
  for (const p of places()){
    const t = p.title.toLowerCase().replace(/^the /, ''), b = p.body.toLowerCase();
    if (!words.every(w => t.includes(w) || b.includes(w))) continue;
    let score = p.section ? 3 : 0;   // a chapter's own section beats its one-line glossary entry
    for (const w of words){
      if (t === w) score += 12; else if (t.startsWith(w)) score += 8; else if (t.includes(w)) score += 5;
      if (b.includes(w)) score += 1;
    }
    const i = b.indexOf(words[0]);
    const snip = i < 0 ? p.body.slice(0, 90) : (i > 30 ? '…' : '') + p.body.slice(Math.max(0, i - 30), i + 70) + '…';
    hits.push({...p, score, snip});
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 12);
}
function results(){
  const q = $('cx-q').value.trim(), box = $('cx-results');
  box.innerHTML = '';
  if (!q){ box.hidden = true; $('cx-said').textContent = ''; return; }
  const hits = search(q);
  box.hidden = false;
  if (!hits.length){
    box.innerHTML = '<li class="none">Nothing in the Codex by that name. Try another word.</li>';
    $('cx-said').textContent = 'No results.';
    return;
  }
  for (const h of hits){
    const li = document.createElement('li');
    li.innerHTML = `<a href="#${esc(h.id)}"><b>${esc(h.title)}</b><span class="where">${esc(h.chapter)}</span><span class="snip">${esc(h.snip)}</span></a>`;
    box.append(li);
  }
  $('cx-said').textContent = `${hits.length} result${hits.length === 1 ? '' : 's'}.`;
}
$('cx-q').addEventListener('input', results);
$('cx-q').addEventListener('keydown', e => {
  if (e.key === 'Enter'){ const a = $('cx-results').querySelector('a'); if (a){ e.preventDefault(); a.click(); } }
  if (e.key === 'Escape'){ $('cx-q').value = ''; results(); }
});
$('cx-results').addEventListener('click', e => { if (e.target.closest('a')) setTimeout(() => { $('cx-q').value = ''; results(); }, 0); });

// ---------------------------------------------------------------- numbers and lists from the server
export let rules = null;
const get = (o, path) => path.split('.').reduce((v, k) => v == null ? v : v[k], o);
function fill(){
  if (rules) for (const el of document.querySelectorAll('[data-n]')){
    const v = get(rules, el.dataset.n);
    if (v != null && Number.isFinite(Number(v))) el.textContent = el.dataset.f.replace('{}', v);
  }
  floors();
  lists();
}
// the public works are written up in a <template>, and only join the book while they are open
function openWorks(){
  const t = $('cx-works'); if (!rules || !rules.works || !t) return;
  t.replaceWith(t.content);
  for (const el of document.querySelectorAll('[data-council]')) el.textContent = el.dataset.council;
  sections(current);
}
async function fetchRules(){
  try {
    const r = await rpc('wb_codex');
    const clock = r.rules && r.rules.clock;
    rules = {...r, game_hours: clock && clock.day_s ? Math.round(clock.day_s/360)/10 : null, cal_year: clock && clock.year != null ? clock.year : null};
  } catch { rules = false; }
  openWorks();
  fill();
  if (target().el) show();   // a deep link into a list row can only land once the row exists
}
const kindName = k => KINDS[k]?.name || k;
const plural = n => /y$/.test(n) && !/[aeiou]y$/.test(n) ? n.slice(0, -1) + 'ies' : /(s|sh|ch|x)$/.test(n) ? n + 'es' : n + 's';
// the floors that find a defense or a spell, in words
export function recipe(x){
  const count = {};
  for (const k of x.kinds || []) count[k] = (count[k] || 0) + 1;
  const parts = Object.entries(count).map(([k, n]) => n > 1 ? `${n} ${plural(kindName(k))}` : kindName(k));
  if (x.distinct_kinds) parts.push(`${parts.length ? '+ ' : ''}${x.distinct_kinds} kinds of floor`);
  let s = parts.join(' + ').replace(' + + ', ' + ');
  if (!s) return 'Every wizard knows it';
  if (x.min_level > 1) s += `, at level ${x.min_level}`;
  return s;
}
const stat = s => STATS[s] ? `<a href="#${s}">${STATS[s]}</a>` : esc(OTHER[s] || s || '');
function rows(id, list, prefix, cells){
  const t = $(id); if (!t) return;
  const body = t.tBodies[0] || t.createTBody(), cols = t.tHead ? t.tHead.rows[0].cells.length : 2;
  const heads = t.tHead ? [...t.tHead.rows[0].cells].map(c => c.textContent) : [];
  if (rules === false && !list){ body.innerHTML = `<tr><td colspan="${cols}" class="muted">The crows could not fetch this list. Try again when you are online.</td></tr>`; return; }
  if (!list) return;
  body.innerHTML = '';
  for (const x of list){
    const tr = document.createElement('tr');
    tr.id = `${prefix}-${slug(x.name)}`;
    // the column names ride along on each cell, for the stacked layout on phones
    tr.innerHTML = cells(x).map((c, i) => i ? `<td${heads[i] ? ` data-h="${esc(heads[i])}"` : ''}>${c}</td>` : `<th scope="row">${c}</th>`).join('');
    body.append(tr);
  }
}
function lists(){
  const R = rules || {};
  rows('cx-gear', R.rules && R.rules.gear && R.rules.gear.kinds, 'gear', x => [`<img class="px gico" src="../art/ui/g_${esc(x.key)}.png" alt="" width="28" height="28"> ${esc(x.name)}`, esc(x.from.map(kindName).join(', ')), esc(x.says), esc(x.perk || '')]);
  rows('cx-studies', R.studies, 'study', x => [esc(x.name), `${esc(x.does)}${x.needs && x.needs.length ? ` <i>Needs a ${esc(x.needs.map(kindName).join(' or '))}.</i>` : ''}`, String(x.max)]);
  const pw = R.rules && R.rules.power;
  for (const [id, list] of [['cx-ranks', pw && pw.ranks], ['cx-tiers', pw && pw.tiers]])
    rows(id, list && list.map((x, i) => ({name:x.word, at:x.at, to:list[i + 1] && list[i + 1].at - 1})), id.slice(3, -1), x => [esc(x.name), x.to != null ? `${x.at} to ${x.to}` : `${x.at} and up`]);
  rows('cx-defenses', R.defenses, 'defense', x => [esc(x.name), stat(x.stat), esc(recipe(x)), esc(x.does)]);
  rows('cx-spells', R.spells, 'spell', x => [esc(x.name), stat(x.stat), esc(recipe(x)), esc(x.does)]);
  rows('cx-bigbads', R.bigbads, 'bigbad', x => [esc(x.name.replace(/^an? /, '').replace(/^./, c => c.toUpperCase())),
    esc((x.floors || []).map(kindName).join(', ')), stat(x.stat), esc(x.hint)]);
  for (const kind of ['decoration', 'prank', 'gift'])
    rows(`cx-shop-${kind}`, R.shop && R.shop.filter(i => i.kind === kind), kind, x => [esc(x.name),
      `${esc(x.does)}${x.needs ? ` <i>Needs a ${esc(kindName(x.needs))}.</i>` : ''}`, `<span class="n">${x.price}</span> Odd Things`]);
  const foes = $('cx-foes');
  if (foes && R.foes){
    foes.innerHTML = '';
    for (const f of R.foes){
      const li = document.createElement('li'); li.id = `foe-${f.key}`;
      li.innerHTML = `<b>${esc(f.name)}</b>${f.hint ? ` <span class="muted">${esc(f.hint)}</span>` : f.solo ? ' <span class="muted">(comes alone)</span>' : ''}`;
      foes.append(li);
    }
  } else if (foes && rules === false) foes.innerHTML = '<li class="muted">The crows could not fetch this list. Try again when you are online.</li>';
  if (R.schools) for (const li of document.querySelectorAll('#cx-schools li[data-school]')){
    const k = R.schools[li.dataset.school], fav = li.querySelector('.fav');
    if (fav && k) fav.textContent = `Favourite floor: ${kindName(k)}.`;
  }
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
    card.className = 'cx-floor' + (k === fav ? ' fav' : ''); card.dataset.kind = k; card.id = `floor-${k}`;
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

// ---------------------------------------------------------------- annotated screenshots
// each legend item that has a box in shots.json gets a number, and the same number sits on the picture
const SVG = 'http://www.w3.org/2000/svg';
export let shots = null;
async function figures(){
  try { shots = await (await fetch('../art/codex/shots.json')).json(); } catch { shots = null; return; }
  for (const fig of document.querySelectorAll('figure.cx-fig[data-shot]')){
    const S = shots[fig.dataset.shot]; if (!S) continue;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'cx-callouts'); svg.setAttribute('viewBox', `0 0 ${S.w} ${S.h}`); svg.setAttribute('aria-hidden', 'true');
    let n = 0;
    for (const li of fig.querySelectorAll('.cx-legend li[data-co]')){
      const b = S.boxes[li.dataset.co]; if (!b) continue;
      li.dataset.n = String(++n);
      const [x, y, w, h] = b, g = document.createElementNS(SVG, 'g');
      g.setAttribute('class', 'co'); g.dataset.co = li.dataset.co;
      const cx = Math.min(Math.max(x + 4, 34), S.w - 34), cy = Math.min(Math.max(y + 4, 34), S.h - 34);
      g.innerHTML = `<rect class="co-halo" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><rect class="co-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/>`
        + `<circle class="co-dot" cx="${cx}" cy="${cy}" r="30"/><text class="co-num" x="${cx}" y="${cy}" dy=".36em" text-anchor="middle">${n}</text>`;
      svg.append(g);
      const on = v => () => g.classList.toggle('on', v);
      li.addEventListener('pointerenter', on(true)); li.addEventListener('pointerleave', on(false));
      li.tabIndex = 0; li.addEventListener('focus', on(true)); li.addEventListener('blur', on(false));
    }
    fig.querySelector('.cx-shot').append(svg);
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
    ['geese', 'knights', 'witches', 'mimics', 'werewolves'].forEach((f, i) => drawFoe(L, f, 32 + i*64, 106, {frame: (tick + i) & 1, who: i}));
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
figures();
loadAtlas().then(() => {
  art = true;
  const page = pages.find(p => !p.hidden) || first;
  redraw(page); if (page.id === 'floors') rooms();
  // a gentle idle bob: wizards and minions shift their weight a few times a second
  if (!reduce) setInterval(() => { tick++; const p = pages.find(q => !q.hidden); if (p && !document.hidden && p.id !== 'floors') redraw(p); }, 450);
}).catch(() => {});

// for tests
window.wbCodex = {get rules(){ return rules; }, get art(){ return art; }, get shots(){ return shots; }, show, search, recipe, LIGHT};
