// The Big Bad's forecast in the tower panel: who is coming, when (on this reader's own clock), how the
// fight unfolds wave by wave, what works against it, and the odds. Every number comes from the server.
import { S, $, esc, names, until, dateName, dayAt, sNow, repaint } from './state.js';
import { waveName } from './siege.js';
import { spellIcon } from './spellart.js';
import { portrait } from './pixelbattle.js';

const clock = iso => new Date(iso).toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'});
// "Pacific", "Central European": the zone this browser keeps, in words
const zoneName = iso => { try { return new Intl.DateTimeFormat(undefined, {timeZoneName:'longGeneric'}).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName').value.replace(/ (Standard )?Time$/, ''); } catch { return ''; } };
// "Today", "Tomorrow", or nothing, counted in the reader's own days
const nearDay = iso => { const d = x => { const t = new Date(x); return Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())/864e5); }, n = d(iso) - d(sNow()); return n === 0 ? 'Today · ' : n === 1 ? 'Tomorrow · ' : ''; };
const MOOD = {charge:['Charging', 'Might'], sneak:['Sneaky', 'Mischief'], scheme:['Scheming', 'Wisdom'], muddle:['Muddled', 'Luck, Any']};
// who brings what: five spells each, and the kind of spell nobody has packed, which is something to talk about
const SHOWN = 8;
function brings(list){
  if (!list.length || !S.tw.spells) return '';
  const book = Object.fromEntries(S.tw.spells.map(x => [x.key, x])), has = new Set(list.flatMap(w => w.spells.map(k => (book[k] || {}).stat))), none = Object.keys(STATN).filter(k => !has.has(k)).map(k => STATN[k]);
  return `<div class="bb-bring"><p>What everyone is bringing</p>${list.slice(0, SHOWN).map(w => `<div><b>${esc(w.name)}</b><span>${w.spells.map(k => { const n = esc((book[k] || {name:k}).name); return `<img src="${spellIcon(k)}" alt="${n}" title="${n}" width="24" height="24">`; }).join('')}</span></div>`).join('')}
    ${list.length > SHOWN ? `<p class="small">And ${list.length - SHOWN} more.</p>` : ''}${none.length ? `<p class="small">Nobody has packed any ${none.length > 1 ? `${none.slice(0, -1).join(', ')} or ${none[none.length - 1]}` : none[0]} yet.</p>` : ''}</div>`;
}
const STATN = {might:'Might', wisdom:'Wisdom', mending:'Mending', mischief:'Mischief'};

let drawn = '', shown = null;
export function forecast(bb, mine, oddsWord){
  const R = S.tw.rules, live = bb.wave >= 1, heralds = live && bb.wave <= bb.herald_waves;
  const at = live ? (heralds ? bb.boss_at : bb.ends_at) : bb.arrives_at;
  $('bb-name').textContent = `The Big Bad: ${bb.name}`;
  $('bb-sum').textContent = live ? 'here now' : `in ${until(bb.arrives_at)}`;
  // when: the biggest thing on the card, and plainly this reader's own clock
  repaint($('bb-when'), `<span class="bb-lead">${live ? (heralds ? 'Heralds are here. It lands at' : 'It is here until') : `${nearDay(at)}${esc(new Date(at).toLocaleDateString(undefined, {weekday:'long', month:'short', day:'numeric'}))}`}</span>
    <time datetime="${esc(at)}">${esc(clock(at))}</time>
    <span class="bb-yours"><b>Your time</b>${zoneName(at) ? ` ${esc(zoneName(at))}` : ''}</span>
    <span class="bb-in">${live ? `${until(at)} to go` : `in ${until(at)}`}</span>`);
  $('bb-cal').textContent = `${dateName(dayAt(bb.arrives_at))} by the wizards' calendar`;
  // the fight, left to right: each wave, its mood, and the spells that count double in it
  const moods = bb.moods || [], n = bb.waves_total, h = bb.herald_waves;
  repaint($('bb-waves'), Array.from({length:n}, (_, i) => { const m = moods[i] && MOOD[moods[i].key];
    return `<li class="${i < h ? 'herald' : 'boss'}${live && bb.wave === i + 1 ? ' now' : ''}${live && bb.wave > i + 1 ? ' past' : ''}${m ? '' : ' dim'}"><b>${waveName(i + 1, h)}</b><span>${m ? m[0] : 'Unknown'}</span><em>${m ? m[1] : '?'}</em></li>`; }).join(''));
  repaint($('bb-clock'), `<span><b>${esc(clock(bb.arrives_at))}</b> heralds</span><span><b>${esc(clock(bb.boss_at))}</b> it lands, ${R.boss_bars} bars</span><span class="end"><b>${esc(clock(bb.ends_at))}</b> over</span>`);
  $('bb-clock').style.gridTemplateColumns = `${h}fr ${(n - h)/2}fr ${(n - h)/2}fr`;
  $('bb-key').textContent = moods.filter(Boolean).length < n ? 'Spells of the kind shown count double in that wave. Wiser wizards can read further ahead.' : 'Spells of the kind shown count double in that wave.';
  // each of its bars needs a number of wizards with a hand in it, as well as damage
  const H = bb.hands || {in:[], need:[]}, now = H.in.length, asks = H.need.some(k => k > 0);
  $('bb-hands').classList.toggle('hidden', !asks);
  repaint($('bb-hands'), asks ? `<p><b>${now ? `${now} wizard${now > 1 ? 's' : ''} in so far` : 'Nobody is in yet'}</b>${now ? `: ${esc(names(H.in))}.` : '.'} ${H.you ? 'You count.' : live ? 'Join the siege and you count too.' : 'Pledge, line up a plan or turn up, and you count.'}</p>
    <ul>${H.need.map((k, i) => `<li class="${now >= k ? 'met' : ''}">${waveName(h + i + 1, h)}: ${k ? `${k} wizard${k > 1 ? 's' : ''}` : 'anyone'}</li>`).join('')}</ul>${brings(H.bring || [])}` : '');
  // what works
  $('bb-fear').classList.toggle('hidden', !bb.fears);
  repaint($('bb-fear'), bb.fears ? `It fears <b>${STATN[bb.fears]}</b> above all` : '');
  $('bb-hint').textContent = bb.hint;
  // the odds
  const r = Math.max(0, Math.min(2, Number(bb.ratio)));
  $('bb-bar').style.width = `${Math.round(r/2*100)}%`;
  $('bb-odds').textContent = live ? 'Spells decide the rest' : oddsWord(r).replace(/\.$/, '');
  repaint($('bb-vs'), `<b>${bb.power}</b> against <b>${bb.size}</b>`);
  repaint($('bb-more'), [mine && `Your tower adds ${bb.yours}.`, mine && bb.match != null && (bb.match > 0 ? `Your floors that suit this one make that ${bb.match}% more.` : `Each fully staffed floor that suits this one would make that ${bb.match_each}% more.`), bb.pledged && `You pledged ${Math.round(bb.pledged)} Mana.`, bb.ward > 0 && `The Ward holds ${Math.round(bb.ward)}.`,
    bb.omen && (bb.omen === 'as foretold' ? 'Your seers say it is exactly the size it looks.' : `Your seers say it will come <b>${esc(bb.omen)}</b> than it looks.`),
    live && 'Your plan fires each wave even if you look away.'].filter(Boolean).join(' '));
  shown = bb; picture();
}
// its portrait is drawn again only when it, or the card's width, changes (a folded card has no width yet)
function picture(){
  const cv = $('bb-pic'), w = Math.round(cv.parentElement.clientWidth); if (!shown || !w) return;
  const sig = `${shown.id}:${shown.variant}:${w}`; if (sig === drawn) return;
  drawn = sig; portrait(cv, shown, w).then(ok => { if (!ok && drawn === sig) drawn = ''; }).catch(() => { if (drawn === sig) drawn = ''; });
}
new ResizeObserver(picture).observe($('bb-pic').parentElement);
