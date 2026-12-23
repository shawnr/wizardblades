// The Notice Board: notes by courier, @-tags, the unread badge.
import { store, rpc } from '../api.js';
import { S, $, dateName, dayAt, byDay, stamp } from './state.js';
import { refresh } from '../play.js';

// ---------------------------------------------------------------- @-tags
// every wizard name on the map, longest first, so @Alice wins over @Al
const names = () => S.world ? [...new Set(S.world.towers.map(t => t.name))].sort((a, b) => b.length - a.length) : [];
const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// put text into el, with each @Name (a wizard on the map) as a highlighted span; text stays text
function withTags(el, text){
  const ns = names();
  if (!ns.length || !text.includes('@')){ el.textContent = text; return; }
  const re = new RegExp('@(' + ns.map(esc).join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
  let at = 0;
  for (const m of text.matchAll(re)){
    el.append(document.createTextNode(text.slice(at, m.index)));
    const b = document.createElement('span'); b.className = 'tag'; b.textContent = m[0]; el.append(b);
    at = m.index + m[0].length;
  }
  el.append(document.createTextNode(text.slice(at)));
}
// while typing @Na..., offer the wizards whose names start that way; a tap finishes the tag
function suggest(input){
  const box = $('tag-suggest'); box.innerHTML = '';
  const before = input.value.slice(0, input.selectionStart ?? input.value.length);
  const m = before.match(/@([^@\n]{0,40})$/u);
  const q = m ? m[1].toLowerCase() : null;
  const hits = q === null ? [] : names().filter(n => n.toLowerCase().startsWith(q) && n.toLowerCase() !== q && !(S.me && n === S.me.name)).sort().slice(0, 5);
  box.classList.toggle('hidden', !hits.length);
  for (const n of hits){
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '@' + n;
    b.onclick = () => {
      const start = before.length - m[0].length, after = input.value.slice(before.length);
      input.value = input.value.slice(0, start) + '@' + n + ' ' + after.replace(/^\S*/u, '').replace(/^ /, '');
      const caret = start + n.length + 2; input.focus(); input.setSelectionRange(caret, caret);
      box.innerHTML = ''; box.classList.add('hidden');
    };
    box.appendChild(b);
  }
}
for (const id of ['h-in', 'b-in']) $(id).addEventListener('input', e => suggest(e.target));

// ---------------------------------------------------------------- the Notice Board
const COURIER = {raven:'by raven', snail:'by snail post', goose:'by carrier goose', dragon:'by paper dragon'};
function postEl(p, letter){
  const li = document.createElement('li'); li.className = 'post' + (p.pinned ? ' pinned' : '') + (letter ? ' letter' : '');
  li.style.setProperty('--r', (((p.id*37) % 7) - 3)*.25 + 'deg');
  if (p.tagged) li.classList.add('tagged');
  if (p.heading){ const h = document.createElement('h3'); withTags(h, p.heading); li.appendChild(h); }
  if (p.body){ const b = document.createElement('p'); withTags(b, p.body); li.appendChild(b); }
  const m = document.createElement('div'); m.className = 'meta';
  const s = document.createElement('span'); s.className = 'sig'; s.textContent = '— ' + p.signature; m.appendChild(s);
  if (p.tagged){ const t = document.createElement('span'); t.className = 'tagmark'; t.textContent = 'tagged you'; m.appendChild(t); }
  // the game date it was posted; a tap on it shows the real time too, in the reader's own time zone
  const by = document.createElement('span'); by.className = 'by ' + (letter ? 'dragon' : p.courier); m.prepend(by);   // who brought it
  const w = document.createElement('span'); w.className = 'when'; w.textContent = `${letter ? 'sealed letter' : COURIER[p.courier]}, `;
  const d = document.createElement('button'); d.type = 'button'; d.className = 'date'; d.textContent = dateName(dayAt(p.at));
  d.setAttribute('aria-expanded', 'false'); d.title = 'Tap to see when it was posted in real time';
  const real = document.createElement('time'); real.className = 'real hidden'; real.dateTime = p.at;
  real.textContent = ` (posted ${new Date(p.at).toLocaleString(undefined, {weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'})}, your time)`;
  d.onclick = () => { const open = real.classList.toggle('hidden') === false; d.setAttribute('aria-expanded', String(open)); };
  w.append(d, real); m.appendChild(w);
  if (!letter){
    const f = document.createElement('button'); f.className = 'flag'; f.textContent = p.flagged ? 'Flagged' : 'Flag'; f.disabled = p.flagged;
    f.setAttribute('aria-label', 'Flag this notice for review');
    f.onclick = async () => { try { await rpc('wb_flag', {spell:store.spell, post_id:p.id}); p.flagged = true; f.textContent = 'Flagged'; f.disabled = true; } catch (err){ f.textContent = err.message; } };
    m.appendChild(f);
  }
  li.appendChild(m); return li;
}
export function renderBoard(){
  if (!S.world) return;
  const ul = $('posts'); ul.innerHTML = '';
  if (!S.world.posts.length){ const li = document.createElement('li'); li.className = 'muted'; li.textContent = 'The board is empty. A raven is waiting.'; ul.appendChild(li); }
  for (const p of S.world.posts) ul.appendChild(postEl(p, false));
  $('letters-wrap').classList.toggle('hidden', !S.world.letters.length);
  const lu = $('letters'); lu.innerHTML = ''; for (const p of S.world.letters) lu.appendChild(postEl(p, true));
  const sel = $('to-in'), cur = sel.value; sel.innerHTML = '';
  for (const t of S.world.towers.filter(t => !t.you).sort((a, b) => a.name.localeCompare(b.name))){ const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.appendChild(o); }
  sel.value = cur;
  if (S.world.pending && !$('e-post').textContent) $('e-post').textContent = `${S.world.pending} of your notices ${S.world.pending > 1 ? 'are' : 'is'} still on the way by snail.`;
  byDay($('chron'), S.world.chronicle, e => dayAt(e.at), (li, e) => { stamp(li, e.at); li.append(document.createTextNode(e.text)); });
  if (S.world.letters.length) localStorage.setItem(seenKey(), S.world.letters[0].at);
  const tags = S.world.posts.filter(p => p.tagged).map(p => p.at).sort();
  if (tags.length) localStorage.setItem(seenKey('Tag'), tags[tags.length - 1]);
  badge();
}
// the newest letter (and tag) this wizard has read, so the badge counts only newer ones (the server sends at most 30)
const seenKey = (what = 'Letter') => `wb.seen${what}At.` + ((S.me && S.me.id) || 'anon');
export function badge(){
  const seen = localStorage.getItem(seenKey()) || '', seenTag = localStorage.getItem(seenKey('Tag')) || '';
  const n = S.world ? S.world.letters.filter(p => p.at > seen).length + S.world.posts.filter(p => p.tagged && p.at > seenTag).length : 0;
  const b = $('nletters'); b.textContent = n; b.classList.toggle('hidden', n <= 0);
}
// the chosen courier's terms, under the four of them
const chosen = () => { const i = $('f-post').querySelector('[name=courier]:checked'); $('to-wrap').classList.toggle('hidden', i.value !== 'dragon'); $('courier-says').textContent = i.closest('label').querySelector('span').textContent; };
$('f-post').addEventListener('change', chosen); chosen();
// on a phone the board opens on the notices, and the form comes out when it is asked for
$('write-btn').onclick = () => { const open = $('s-board').classList.toggle('writing'); $('write-btn').setAttribute('aria-expanded', String(open)); $('write-btn').textContent = open ? 'Put the pen away' : 'Write a notice'; if (open) $('write').scrollIntoView({block:'start'}); };
$('f-post').onsubmit = async e => {
  e.preventDefault(); const f = e.target, btn = e.submitter; btn.disabled = true; $('e-post').textContent = '';
  const courier = f.courier.value;
  try {
    if (courier === 'dragon' && !$('to-in').value) throw new Error('Choose a tower for the paper dragon.');
    await rpc('wb_post', {spell:store.spell, courier, heading:$('h-in').value, body:$('b-in').value, signature:$('sig-in').value, to_id:courier === 'dragon' ? $('to-in').value : null});
    $('h-in').value = ''; $('b-in').value = ''; $('tag-suggest').classList.add('hidden');
    $('e-post').className = 'ok'; $('e-post').textContent = {raven:'The raven is off.', snail:'The snail has set out. See you tomorrow.', goose:'HONK. Pinned for an hour.', dragon:'The paper dragon has flown.'}[courier];
    await refresh(); renderBoard();
  } catch (err){ $('e-post').className = 'err'; $('e-post').textContent = err.message; }
  btn.disabled = false;
};
