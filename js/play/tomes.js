// The Tomes of History: any visitor can download a tower's story as an ebook, one volume per game year.
// Each month that has ended is written once by the Archivist (Claude, supabase/functions/tome-write)
// and kept; the month under way, or any month the Archivist can't reach, is set down from the plain record.
import { store, rpc, db } from '../api.js';
import { S, $, dateName, dayOf, names } from './state.js';
import { ready as artReady, bytes, cover as drawCover, portrait, scene, cast, roomName, COVERS } from './bookart.js';
import { setDrawer } from './tower.js';
import { reveal } from './folds.js';
import { epub, html, esc } from '../epub.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let shown = null, busy = false;
const note = t => { $('tome-note').textContent = t; };

// called on every tower render: a different tower starts the shelf afresh
export function syncTomes(){
  const wrap = $('tome-wrap'); if (!wrap || !S.tw) return;
  if (shown !== S.tw.id){ shown = S.tw.id; $('tome-list').innerHTML = ''; note(''); wrap.dataset.loaded = ''; if (wrap.open) shelf(); }
  if (!wrap.dataset.bound){ wrap.dataset.bound = '1'; wrap.addEventListener('toggle', () => { if (wrap.open && !wrap.dataset.loaded) shelf(); }); }
  // sent here from the library's stacks: open the drawer at this tower's shelf
  if (S.tomesOf === S.tw.id){ S.tomesOf = null; setDrawer(true, false); reveal('tome-wrap'); }
}

async function shelf(){
  const wrap = $('tome-wrap'), list = $('tome-list'), tower = S.tw.id;
  wrap.dataset.loaded = '1'; note('The Archivist is fetching the shelf…');
  try {
    const t = await rpc('wb_tome', {spell:store.spell, tower});
    if (S.tw.id !== tower) return;
    list.innerHTML = '';
    if (!t.volumes.length){ note('Nothing has happened here yet that the Archivist would write down. Come back in a day or two.'); return; }
    note(`One volume for each year of ${t.wizard}'s tower. The Archivist writes each month once it has ended; the month under way is the plain record so far.`);
    for (const v of t.volumes){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tome'; b.dataset.year = v.year;
      b.textContent = `Download Year ${v.year}${v.complete ? '' : ` (${v.months ? `${v.months} of 12 months` : 'just begun'})`}`;
      b.onclick = () => download(tower, v.year, b);
      list.appendChild(b);
    }
  } catch (e) { wrap.dataset.loaded = ''; note(e.message || 'The Archivist could not find the shelf. Try again shortly.'); }
}

// ask the Archivist for one month's chapter; null when it can't be written right now
async function write(tower, year, month){
  const {url, key} = db();
  for (let tries = 0; tries < 3; tries++){
    let r;
    try {
      r = await fetch(`${url}/functions/v1/tome-write`, {method:'POST', headers:{'Content-Type':'application/json', apikey:key, Authorization:`Bearer ${key}`},
        body:JSON.stringify({spell:store.spell, tower, year, month})});
    } catch { return null; }
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.prose) return j;
    if (!(r.ok && j.busy)) return null;
    await new Promise(ok => setTimeout(ok, 15000));   // someone else is writing it: wait for theirs
  }
  return null;
}

async function download(tower, year, btn){
  if (busy) return; busy = true;
  const buttons = [...$('tome-list').querySelectorAll('button')]; buttons.forEach(b => { b.disabled = true; });
  try {
    note(`Taking down Year ${year}…`);
    const t = await rpc('wb_tome', {spell:store.spell, tower, year});
    const todo = t.months.filter(m => !m.so_far && !m.chapter);
    let n = 0;
    for (const m of todo){
      note(`The Archivist is writing ${MONTHS[m.month - 1]} (${++n} of ${todo.length}). A chapter takes a minute or two, and is kept for every reader after.`);
      m.chapter = await write(tower, year, m.month);
    }
    note(`Binding Year ${year}…`);
    const book = await bind(t, year, S.tw.id === tower ? S.tw : null, $('tome-cover').value);
    if (!book){ note('There is nothing in that year yet.'); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([book], {type:'application/epub+zip'}));
    a.download = `Tomes of History - ${t.wizard.replace(/[\\/:*?"<>|]/g, '')} - Year ${year}.epub`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const plain = t.months.filter(m => !m.chapter && !m.so_far).length;
    note(`Year ${year} is downloaded. Open it with any e-reader app, or send it to your e-reader.${plain ? ` The Archivist could not reach ${plain === 1 ? 'one month' : `${plain} months`}, so ${plain === 1 ? 'it is' : 'they are'} the plain record; download again later for the full chapters.` : ''}`);
  } catch (e) { note(e.message || 'The Archivist dropped the book. Try again shortly.'); }
  finally { busy = false; buttons.forEach(b => { b.disabled = false; }); }
}

// the year as an EPUB: t is wb_tome's answer for one year, tw the tower (for its pictures; null for none)
export async function bind(t, year, tw, style = 'tower'){
  const pics = await pictures(tw), folk = household(t.months), rooms = roomsOf(t.months), chapters = [], wiz = wizardsOf(t);
  for (const m of t.months){
    const name = `${MONTHS[m.month - 1]}, Year ${year}${m.so_far ? ' (so far)' : ''}`;
    const here = folkOf(m.notes, folk);
    if (m.chapter){
      const title = m.chapter.title || name, md = m.chapter.prose.replace(/^#\s.*\n?/, '');
      chapters.push({title, html:`<h1>${esc(title)}</h1><p class="small">${esc(name)}</p>\n${await illustrated(md, here, rooms, pics, m.month, wiz)}`});
    } else {
      const quoted = [...new Set((m.notes.pages || []).map(p => p.who))], c = cast(quoted.join(' '), here, rooms, wiz);
      chapters.push({title:name, html:await record(m.notes, name, t.wizard, m.so_far, {open:await pics.scene(c.kind, quoted, m.month), pics, folk:here})});
    }
  }
  if (!chapters.length) return null;
  const front = folk.length ? [{title:'The Household', html:await householdPage(folk, pics, t.wizard)}] : [];
  return epub({title:`The Tomes of History: The Tower of ${t.wizard}, Year ${year}`, author:'Set down by the Archivist', id:`urn:uuid:${t.tower}`,
    chapters, front, images:pics.images, cover:pics.on ? await bytes(drawCover(style in COVERS ? style : 'tower', tw, t.wizard, year), 'image/jpeg', .9) : null});
}

// a month set down from the plain record: what happened in the tower, and the best diary pages
export async function record(notes, name, wizard, soFar, art = {}){
  const day = d => dateName(dayOf(d));
  const BOND = {friend:'friends', best:'best friends', mentor:'mentor and pupil', courting:'courting', sweetheart:'sweethearts', steady:'a steady pair', rival:'rivals'};
  const fix = s => String(s || '').replace(/\{wizard\}/g, wizard);
  const inMonth = d => d && d >= notes.from && d <= notes.to;
  const out = [`<h1>${esc(name)}</h1>`, `<p class="small">${soFar ? 'This month is still under way. Here is the record so far; the Archivist writes it up once it ends.' : 'The Archivist could not reach this month, so here is the record as the tower kept it.'}</p>`];
  const said = [];
  for (const d of (notes.days || []).filter(d => d.happening).slice(0, 6)) said.push(`On ${day(d.day)}: ${fix(d.happening)}.${d.fallout ? ` ${fix(d.fallout)}` : ''}`);
  for (const f of (notes.floors || []).filter(f => inMonth(f.day))) said.push(`On ${day(f.day)} the tower gained a ${f.name || f.kind}.`);
  for (const b of (notes.battles || []).slice(0, 4)) said.push(`On ${day(b.day)} ${b.foe} came calling${b.hero ? `, and ${b.hero} saw them off` : ''}.`);
  for (const b of (notes.bonds || []).filter(b => inMonth(b.since) && b.kind !== 'crush').slice(0, 6)) said.push(`On ${day(b.since)} ${b.a} and ${b.b}${b.b_tower ? ` (of ${b.b_tower}'s tower)` : ''} became ${BOND[b.kind] || b.kind}.`);
  const visitors = [...new Set((notes.visitors || []).map(v => v.who))];
  if (visitors.length) said.push(`Visitors this month: ${names(visitors.slice(0, 8))}.`);
  if (!said.length) said.push('It was a quiet month. The kettle was kept busy.');
  if (art.open) out.push(picture(art.open.src, art.open.cap));
  out.push(...said.map(s => `<p>${esc(s)}</p>`));
  const pages = (notes.pages || []).slice(0, 12);
  if (pages.length){
    out.push('<h2>From the diaries</h2>');
    for (const p of pages){
      const f = art.pics && await art.pics.face(p.who, ((art.folk || []).find(x => x.name === p.who) || {}).floor);
      out.push(`<div class="who">${f ? `<img class="face" src="${f}" alt="${esc(p.who)}"/>` : ''}<blockquote><p>${esc(fix(p.text))}</p></blockquote><p class="small">${esc(p.who)}, ${esc(day(p.day))}</p></div>`);
    }
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- pictures
const picture = (src, cap) => `<div class="pic"><img src="${src}" alt="${esc(cap)}"/><p class="cap">${esc(cap)}</p></div>`;
const caption = (kind, names) => `The ${roomName(kind)}${names.length ? `, with ${names.slice(0, 5).join(names.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1')}` : ''}`;

// every picture in the book, as files; a face is drawn once and used wherever that apprentice appears
async function pictures(tw){
  const on = !!tw && await artReady(), images = [], faces = {};
  let n = 0;
  const add = async (c, base) => { const data = await bytes(c); if (!data) return null; const name = `img/${base}${++n}.png`; images.push({name, data}); return name; };
  return {on, images,
    face:(name, kind) => on ? (faces[name] ??= add(portrait(name, kind || 'hearth'), 'face')) : null,
    scene:async (kind, names, seed) => { if (!on) return null; const src = await add(scene(tw, kind, names, seed), 'room'); return src && {src, cap:caption(kind, names.slice(0, 5))}; }};
}
// everyone in the year's records, latest details first; and the rooms the tower had
function household(months){
  const by = new Map();
  for (const m of months) for (const f of (m.notes && m.notes.folk) || []) by.set(f.name, f);
  const said = {};
  for (const m of months) for (const p of (m.notes && m.notes.pages) || []) said[p.who] = (said[p.who] || 0) + 1;
  return [...by.values()].sort((a, b) => (said[b.name] || 0) - (said[a.name] || 0) || a.name.localeCompare(b.name));
}
// every wizard the records name: this tower's, and the towers its visitors, letters and bonds come from
function wizardsOf(t){
  const w = new Set([t.wizard]);
  for (const m of t.months){ const n = m.notes || {};
    for (const x of n.marks || []) if (x.other_tower) w.add(x.other_tower);
    for (const x of n.visitors || []) if (x.from) w.add(x.from);
    for (const x of n.bonds || []) if (x.b_tower) w.add(x.b_tower); }
  return [...w].filter(Boolean);
}
const folkOf = (notes, all) => { const here = new Set(((notes && notes.folk) || []).map(f => f.name)); return all.filter(f => here.has(f.name)); };
function roomsOf(months){
  const k = new Set();
  for (const m of months){ for (const f of (m.notes && m.notes.floors) || []) k.add(f.kind); for (const f of (m.notes && m.notes.folk) || []) if (f.floor) k.add(f.floor); }
  return [...k];
}
// a chapter with a room scene at its head, and one under up to two of its sections that name people
async function illustrated(md, folk, rooms, pics, seed, wiz = []){
  const parts = md.split(/\n(?=## )/), out = [];
  const whole = cast(md, folk, rooms, wiz), open = await pics.scene(whole.kind, whole.names, seed);
  let more = 2;
  const shown = new Set([whole.kind]);   // never the same room twice in a chapter
  for (const [i, part] of parts.entries()){
    const [head, ...rest] = part.split('\n'), isHead = head.startsWith('## ');
    if (i === 0 && open) out.push(picture(open.src, open.cap));
    out.push(html(isHead ? head : part));
    if (isHead){
      const c = cast(rest.join('\n'), folk, rooms, wiz);
      if (i > 0 && more > 0 && c.names.length && !shown.has(c.kind)){ const p = await pics.scene(c.kind, c.names, seed*31 + i); if (p){ out.push(picture(p.src, p.cap)); shown.add(c.kind); more--; } }
      out.push(html(rest.join('\n')));
    }
  }
  return out.join('\n');
}
// the cast, before the first chapter: a portrait and a line or two for each apprentice, most quoted first
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : '';
async function householdPage(folk, pics, wizard){
  const quirks = {}; for (const f of folk) quirks[f.quirk] = (quirks[f.quirk] || 0) + 1;   // "Hums." twelve times tells nobody anything
  const out = ['<h1>The Household</h1>', `<p class="small">The apprentices of ${esc(wizard)}'s tower, as the Archivist found them.</p>`];
  for (const [i, f] of folk.entries()){
    const src = i < 40 ? await pics.face(f.name, f.floor) : null, likes = (f.likes || []).filter(Boolean);
    const line = [f.home && `Grew up ${f.home}.`, f.quirk && quirks[f.quirk] < 3 && `${cap1(f.quirk)}.`, likes.length && `Likes ${likes.join(' and ')}.`,
      f.fear && `Afraid of ${f.fear}.`, f.dream && `Dreams of ${f.dream}.`].filter(Boolean).join(' ');
    out.push(`<div class="who">${src ? `<img class="face" src="${src}" alt="${esc(f.name)}"/>` : ''}<p><b>${esc(f.name)}</b>${f.floor ? `, ${esc(roomName(f.floor))}` : ''}</p><p>${esc(line)}</p></div>`);
  }
  return out.join('\n');
}
