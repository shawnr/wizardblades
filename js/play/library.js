// The Island Library, inside: a room for every wing the island has built, and in each one a shelf of real
// books to download. Everything here is free to every wizard, whoever paid for the walls.
import { S, $, esc } from './state.js';
import { visit } from './tower.js';
import { BOOKS, FORMATS, fileOf, pageOf, readOnline } from './shelf.js';
import { drawRoom } from '../roomart.js';
import { light } from '../daylight.js';
import { hash, drawApprentice, apprenticeLook } from '../figures.js';
import { Layer, loadAtlas } from '../pixel.js';
import { stations } from './pixelfloor.js';

const ROOM = {library_reading:'library', library_folk:'hearth', library_children:'nooks', library_voyages:'observatory', library_cellar:'alchemy', library_locked:'lostfound', library_gallery:'gallery', library_stacks:'scriptorium'};
const READERS = ['Bartleby', 'Wisp', 'Marigold', 'Tansy', 'Osric', 'Pim'];
let sig = '';
const here = () => ((S.world && S.world.public) || []).find(w => w.work === 'library');

export async function renderLibrary(){
  const w = here(), box = $('lib-wings');
  if (!w){ $('lib-say').textContent = 'There is only grass here so far.'; box.replaceChildren(); sig = ''; return; }
  const open = w.built, towers = open.includes('library_stacks') ? [...S.world.towers].sort((a, b) => a.name.localeCompare(b.name)) : [];
  const key = open.join() + w.places + towers.map(t => t.id + t.name).join() + (w.next ? w.next.key + (w.next.opens_at || '') : '');
  if (key === sig) return;
  sig = key;
  $('lib-say').textContent = open.length ? 'Take any book you like. It is yours to keep, and the shelf never runs out.'
    : 'The walls are still going up, but somebody left a crate of books by the path. Help yourself.';
  $('lib-gift').textContent = w.places ? `Thanks to the library, every Archivist on the island has ${w.places === 1 ? 'one more place' : `${w.places} more places`} on their reading list. Every ${w.per_place} rooms adds another.`
    : `Once ${w.per_place} rooms are open, every Archivist on the island gets one more place on their reading list.`;
  const wings = w.stages.filter(s => open.includes(s.key)).map(s => s.key === 'library_stacks' ? wing(s, [], towers) : wing(s, BOOKS.filter(b => b.wing === s.key)));
  if (!open.includes('library_reading')) wings.unshift(wing({key:'crate', name:'The crate by the path', says:'Slightly damp. Free.'}, BOOKS.filter(b => b.crate)));
  if (w.next) wings.push(`<div class="lib-next"><h3>${esc(w.next.name)}</h3><p>${w.next.opens_at ? 'The crew is hammering. It opens soon.' : 'Being built now. The Council is collecting carts for it.'}</p><button type="button" id="lib-council">See the works</button></div>`);
  box.innerHTML = wings.join('');
  if ($('lib-council')) $('lib-council').onclick = () => { document.querySelector('#nav [data-go=board]').click(); document.querySelector('#council [data-page=works]').click(); };
  for (const b of box.querySelectorAll('[data-tomes]')) b.onclick = () => { const t = towers.find(x => x.id === b.dataset.tomes); S.tomesOf = t.id; visit(t.you ? null : t.id); };
  for (const b of box.querySelectorAll('[data-book]')) b.onclick = () => openBook(BOOKS.find(x => x.id === b.dataset.book));
  if (await loadAtlas().then(() => true, () => false)) for (const cv of box.querySelectorAll('canvas')) paint(cv, cv.dataset.room);
}
const cover = b => `<span class="lib-cover" style="--c:${b.col}"><b>${esc(b.title)}</b><i>${esc(b.author)}</i></span>`;
// the stacks hold every tower's own Tomes of History; a book there leads to that tower's shelf
const TOME = ['#6a3a2a', '#2c4a6a', '#4a2c5c', '#2c5a44'];
const tome = (t, i) => `<button type="button" data-tomes="${esc(t.id)}">${cover({col:TOME[i % 4], title:'Tomes of History', author:t.name})}</button>`;
const wing = (s, books, towers = []) => `<section class="lib-wing" aria-label="${esc(s.name)}">
  ${ROOM[s.key] ? `<canvas data-room="${s.key}" width="320" height="100" aria-hidden="true"></canvas>` : ''}
  <h3>${esc(s.name)}</h3><p>${esc(s.says)}</p>
  ${towers.length ? `<div class="lib-shelf">${towers.map(tome).join('')}</div>` : books.length ? `<div class="lib-shelf">${books.map(b => `<button type="button" data-book="${b.id}">${cover(b)}</button>`).join('')}</div>` : '<p class="muted">The shelves are up. The books are coming by snail.</p>'}</section>`;

// the wing's room, in the light of the hour, with a few apprentices who are meant to be somewhere else
function paint(cv, key){
  const W = 320, H = 100, floorY = 66, kind = ROOM[key], seed = hash(key);
  const room = drawRoom(kind, W, H, floorY, seed, light(new Date().getHours()*60)), L = new Layer(W, H);
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(room.pix.d, W, H), 0, 0);
  L.x.drawImage(c, 0, 0);
  for (const s of stations(kind)) L.spr(`st_${s.s}`, Math.round(6 + s.x*(W - 12)), floorY + 4);
  for (let i = 0; i < 4; i++){ const x = 40 + i*78 + (seed >> i & 15); drawApprentice(L, apprenticeLook(READERS[(seed + i) % READERS.length]), x, floorY + 20 + (i & 1)*4, {prop:'book', flip:!!(i & 1)}); }
  cv.getContext('2d').drawImage(L.cv, 0, 0);
}
function openBook(b){
  const d = $('lib-book'), out = 'target="_blank" rel="noopener"';
  d.innerHTML = `<div class="lb-top">${cover(b)}<div><h2 id="lb-title">${esc(b.title)}</h2><p>${esc(b.author)}, ${esc(b.year)}</p></div></div>
    <p>${esc(b.blurb)}</p>${b.note ? `<p class="lb-note"><b>A note from the librarian:</b> ${esc(b.note)}</p>` : ''}
    <div class="lb-get">${FORMATS.map(f => `<a href="${fileOf(b, f)}" ${out} data-format="${f.key}"><b>${f.name}</b><span>${f.says}</span></a>`).join('')}</div>
    <p class="muted small">Not sure? Take the EPUB, or the Kindle file if you have a Kindle. You can also <a href="${readOnline(b)}" ${out}>read it in your browser</a>. This edition was made and given away by <a href="${pageOf(b)}" ${out}>Standard Ebooks</a>, and the downloads come from their site.</p>
    <button type="button" id="lb-x">Put it back</button>`;
  $('lb-x').onclick = () => d.close();
  d.onclick = e => { if (e.target === d) d.close(); };
  d.showModal();
}
