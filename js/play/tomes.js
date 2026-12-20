// The Tomes of History: any visitor can download a tower's story as an ebook, one volume per game year.
// Each month that has ended is written once by the Archivist (Claude, supabase/functions/tome-write)
// and kept; the month under way, or any month the Archivist can't reach, is set down from the plain record.
import { store, rpc, db } from '../api.js';
import { S, $, dateName, dayOf, names } from './state.js';
import { towerPicture } from './pixeltower.js';
import { epub, html, esc } from '../epub.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let shown = null, busy = false;
const note = t => { $('tome-note').textContent = t; };

// called on every tower render: a different tower starts the shelf afresh
export function syncTomes(){
  const wrap = $('tome-wrap'); if (!wrap || !S.tw) return;
  if (shown !== S.tw.id){ shown = S.tw.id; $('tome-list').innerHTML = ''; note(''); wrap.dataset.loaded = ''; if (wrap.open) shelf(); }
  if (!wrap.dataset.bound){ wrap.dataset.bound = '1'; wrap.addEventListener('toggle', () => { if (wrap.open && !wrap.dataset.loaded) shelf(); }); }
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
    const chapters = t.months.map(m => {
      const name = `${MONTHS[m.month - 1]}, Year ${year}${m.so_far ? ' (so far)' : ''}`;
      if (m.chapter){
        const md = m.chapter.prose.replace(/^#\s.*\n?/, '');
        return {title:m.chapter.title || name, html:`<h1>${esc(m.chapter.title || name)}</h1><p class="small">${esc(name)}</p>\n${html(md)}`};
      }
      return {title:name, html:record(m.notes, name, t.wizard, m.so_far)};
    });
    if (!chapters.length){ note('There is nothing in that year yet.'); return; }
    const title = `The Tomes of History: The Tower of ${t.wizard}, Year ${year}`;
    const bytes = epub({title, author:'Set down by the Archivist', id:`urn:uuid:${tower}`, chapters, cover:await cover(t.wizard, year)});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], {type:'application/epub+zip'}));
    a.download = `Tomes of History - ${t.wizard.replace(/[\\/:*?"<>|]/g, '')} - Year ${year}.epub`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const plain = t.months.filter(m => !m.chapter && !m.so_far).length;
    note(`Year ${year} is downloaded. Open it with any e-reader app, or send it to your e-reader.${plain ? ` The Archivist could not reach ${plain === 1 ? 'one month' : `${plain} months`}, so ${plain === 1 ? 'it is' : 'they are'} the plain record; download again later for the full chapters.` : ''}`);
  } catch (e) { note(e.message || 'The Archivist dropped the book. Try again shortly.'); }
  finally { busy = false; buttons.forEach(b => { b.disabled = false; }); }
}

// a month set down from the plain record: what happened in the tower, and the best diary pages
export function record(notes, name, wizard, soFar){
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
  out.push(...said.map(s => `<p>${esc(s)}</p>`));
  const pages = (notes.pages || []).slice(0, 12);
  if (pages.length){
    out.push('<h2>From the diaries</h2>');
    for (const p of pages) out.push(`<blockquote><p>${esc(fix(p.text))}</p></blockquote><p class="small">${esc(p.who)}, ${esc(day(p.day))}</p>`);
  }
  return out.join('\n');
}

// the tower as it stands today, on a dark cover
async function cover(wizard, year){
  try {
    const {canvas:t} = towerPicture(S.tw), W = 600, H = 900, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.fillStyle = '#1d1a2e'; x.fillRect(0, 0, W, H);
    const k = Math.max(1, Math.floor(Math.min(520 / t.width, 600 / t.height)));
    x.imageSmoothingEnabled = false; x.drawImage(t, (W - t.width * k) / 2, 760 - t.height * k, t.width * k, t.height * k);
    x.fillStyle = '#f3e6c4'; x.textAlign = 'center'; x.font = '40px serif'; x.fillText('The Tomes of History', W / 2, 80);
    x.font = '28px serif'; x.fillText(`The Tower of ${wizard}`, W / 2, 125); x.fillText(`Year ${year}`, W / 2, 840);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch { return null; }
}
