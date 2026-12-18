// The Notice Board: notes by courier, the unread badge.
import { store, rpc } from '../api.js';
import { S, $, day } from './state.js';
import { refresh } from '../play.js';

// ---------------------------------------------------------------- the Notice Board
const COURIER = {raven:'by raven', snail:'by snail post', goose:'by carrier goose', dragon:'by paper dragon'};
function postEl(p, letter){
  const li = document.createElement('li'); li.className = 'post' + (p.pinned ? ' pinned' : '') + (letter ? ' letter' : '');
  li.style.setProperty('--r', (((p.id*37) % 7) - 3)*.25 + 'deg');
  if (p.heading){ const h = document.createElement('h3'); h.textContent = p.heading; li.appendChild(h); }
  if (p.body){ const b = document.createElement('p'); b.textContent = p.body; li.appendChild(b); }
  const m = document.createElement('div'); m.className = 'meta';
  const s = document.createElement('span'); s.className = 'sig'; s.textContent = '— ' + p.signature; m.appendChild(s);
  const w = document.createElement('span'); w.textContent = `${letter ? 'sealed letter' : COURIER[p.courier]}, ${day(p.at)}`; m.appendChild(w);
  if (!letter){
    const f = document.createElement('button'); f.textContent = p.flagged ? 'Flagged' : 'Flag'; f.disabled = p.flagged;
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
  const cl = $('chron'); cl.innerHTML = '';
  for (const e of S.world.chronicle){ const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = day(e.at); li.append(b, document.createTextNode(e.text)); cl.appendChild(li); }
  if (S.world.letters.length) localStorage.setItem(seenKey(), S.world.letters[0].at); badge();
}
// the newest letter this wizard has read, so the badge counts only newer ones (the server sends at most 30)
const seenKey = () => 'wb.seenLetterAt.' + ((S.me && S.me.id) || 'anon');
export function badge(){
  const seen = localStorage.getItem(seenKey()) || '';
  const n = S.world ? S.world.letters.filter(p => p.at > seen).length : 0;
  const b = $('nletters'); b.textContent = n; b.classList.toggle('hidden', n <= 0);
}
$('f-post').addEventListener('change', () => { const v = $('f-post').courier.value; $('to-wrap').classList.toggle('hidden', v !== 'dragon'); });
$('f-post').onsubmit = async e => {
  e.preventDefault(); const f = e.target, btn = e.submitter; btn.disabled = true; $('e-post').textContent = '';
  const courier = f.courier.value;
  try {
    if (courier === 'dragon' && !$('to-in').value) throw new Error('Choose a tower for the paper dragon.');
    await rpc('wb_post', {spell:store.spell, courier, heading:$('h-in').value, body:$('b-in').value, signature:$('sig-in').value, to_id:courier === 'dragon' ? $('to-in').value : null});
    $('h-in').value = ''; $('b-in').value = '';
    $('e-post').className = 'ok'; $('e-post').textContent = {raven:'The raven is off.', snail:'The snail has set out. See you tomorrow.', goose:'HONK. Pinned for an hour.', dragon:'The paper dragon has flown.'}[courier];
    await refresh(); renderBoard();
  } catch (err){ $('e-post').className = 'err'; $('e-post').textContent = err.message; }
  btn.disabled = false;
};
