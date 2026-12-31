// The Council: the Board with a second page, Works, where wizards send carts to whatever the island is
// building together and vote on what comes next. Only there while the public works are open (S.world.works);
// shut, the Board is just the Board. Every number on the page comes from the server (wb.works_view).
import { store, rpc } from '../api.js';
import { S, $, esc, fmt, repaint } from './state.js';
import { twoTap } from './confirm.js';
import { show } from '../play.js';

let page = 'notices', w = null, sig = '', busy = false, said = null;
const GOODS = {mana: 'Mana', lore: 'Lore', odd: 'Odd Things'};
const some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
const at = iso => new Date(iso).toLocaleString(undefined, {weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});

// names the tab, shows the page asked for, and fetches the works when they are the page on screen
export function renderCouncil(){
  const on = !!(S.world && S.world.works), sec = $('s-board');
  $('board-lbl').textContent = on ? 'Council' : 'Board';
  if (!on) page = 'notices';
  $('council').classList.toggle('hidden', !on);
  for (const b of $('council').children) b.setAttribute('aria-pressed', String(b.dataset.page === page));
  sec.classList.toggle('at-works', page === 'works'); $('works').classList.toggle('hidden', page !== 'works');
  if (page === 'works' && !sec.classList.contains('hidden')) ask('look');
}
for (const b of $('council').children) b.onclick = () => { page = b.dataset.page; said = null; sig = ''; renderCouncil(); scrollTo(0, 0); };

async function ask(act, what = null, done = null){
  if (busy) return;
  busy = true;
  try {
    w = await rpc('wb_works', {spell:store.spell, act, what});
    if (done) said = {ok: true, act, text: done(w)};
  } catch (err){ said = {ok: false, act, text: err.message}; }
  busy = false; draw();
}

const cartsLine = () => {
  const c = w.cart, r = w.rules;
  if (c.parked) return `You have ${some(c.parked, 'cart')} ready. ${r.daily} more arrive every day, and up to ${r.yard} will wait for you.`;
  if (c.factor) return `Today's carts are sent. You can hire ${some(c.extras_left, 'more', 'more')}, and each one costs twice the last. ${r.daily} new ones arrive tomorrow.`;
  return `Every cart is out. ${r.daily} new ones arrive tomorrow.`;
};
function stageCard(){
  const s = w.stage;
  if (!s) return `<div class="card wk-now"><h2>Everything is built</h2><p>There is nothing left on the Council's list. Enjoy the chairs.</p></div>`;
  const filled = !!s.opens_at;
  return `<div class="card wk-now"><p class="wk-kind">Being built now</p><h2>${esc(s.name)}</h2><p>${esc(s.says)}</p>
    <progress max="${s.need}" value="${s.got}" aria-label="Carts delivered"></progress>
    <p class="wk-count"><b>${s.got} of ${some(s.need, 'cart')}</b>${s.mine ? ` <span>${s.mine} from you</span>` : ''}</p>
    ${filled ? `<p id="wk-carts">The crew has everything it needs. The doors open ${esc(at(s.opens_at))}.</p>`
      : `<p id="wk-carts">${cartsLine()}</p>
    <div class="wk-goods">${Object.entries(GOODS).map(([k, name]) => `<button type="button" data-give="${k}"${w.cart.price && w.purse && w.purse[k] >= w.cart.price[k] ? '' : ' disabled'}>
      <img class="ico" src="../art/ui/${k}.png" alt="" width="28" height="28"><b>${name}</b><span>${w.cart.price ? w.cart.price[k].toLocaleString() : 'tomorrow'}</span><small>you have ${w.purse ? fmt(w.purse[k]) : 0}</small></button>`).join('')}</div>`}
    <p class="wk-said ${said && said.act === 'give' ? said.ok ? 'ok' : 'err' : ''}" role="status">${said && said.act !== 'vote' ? esc(said.text) : ''}</p>
    ${s.givers.length ? `<p class="small wk-givers">Carts so far from ${esc(list(s.givers))}.</p>` : ''}</div>`;
}
function voteCard(){
  if (!w.choices.length) return '';
  const s = w.stage, when = s && s.opens_at ? `Voting closes ${at(s.opens_at)}, and the winner starts right then.`
    : `Voting closes ${w.rules.build_hours} hours after the last cart arrives. The exact time shows here once it does.`;
  return `<div class="card wk-vote"><h2>What comes next?</h2><p>${esc(when)}</p>
    <div class="wk-choices">${w.choices.map(c => `<button type="button" data-vote="${esc(c.key)}" aria-pressed="${w.vote === c.key}"><b>${esc(c.name)}</b><span>${esc(c.says)}</span><em>${some(c.votes, 'vote')}</em></button>`).join('')}</div>
    <p class="wk-said ${said && said.act === 'vote' ? said.ok ? 'ok' : 'err' : ''}" role="status">${said && said.act === 'vote' ? esc(said.text) : ''}</p>
    <p class="muted small">One vote each. It stays until you move it, and counts if you have dropped by in the last ${w.rules.vote_days} days.</p></div>`;
}
const doneCard = () => !w.done.length ? '' : `<div class="card wk-done"><h2>Open to everyone</h2><ul>${w.done.map(d =>
  `<li><b>${esc(d.name)}</b>${d.givers.length ? `<span>Built by ${esc(list(d.givers))}</span>` : ''}</li>`).join('')}</ul><button type="button" id="wk-visit">Visit the library</button></div>`;

// redrawn only when something on it changed, so a pick waiting for its second tap stays put
function draw(){
  const box = $('works');
  if (!w || !w.on){ if (said) box.textContent = said.text; return; }
  const html = stageCard() + voteCard() + doneCard();
  if (html === sig) return;
  sig = html; repaint(box, html);
  for (const b of box.querySelectorAll('[data-give]')){
    const k = b.dataset.give;
    twoTap(b, 'give:' + k, 'Send it?', () => ask('give', k, v => v.stage && v.stage.opens_at ? 'That was the last cart. The crew has started hammering.' : `A cart of ${GOODS[k]} is on its way.`));
  }
  if ($('wk-visit')) $('wk-visit').onclick = () => show('library');
  for (const b of box.querySelectorAll('[data-vote]')) b.onclick = () => ask('vote', b.dataset.vote, v => `Your vote is with ${(v.choices.find(c => c.key === v.vote) || {name: 'the winner'}).name}.`);
}
