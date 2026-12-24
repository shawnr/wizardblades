// Health bars for a battle: the attacker on the left, your side on the right, as they stand on the
// field. The numbers are the server's (wb.battle_health): the same sums that decide the fight, so an
// empty attacker's bar is a Rout, an empty tower's bar is Shenanigans, and a Standoff leaves both.
// Under each bar: what was dealt, and how much of what was thrown at you was held off. The same
// numbers float up over the fighters as they land (drawn by js/play/pixelbattle.js).
import { REPLAY_SECONDS } from '../towerart.js';

const num = n => n >= 10 || Number.isInteger(n) ? String(Math.round(n)) : n.toFixed(1);
// a tenth got through: say so, instead of "24 of 24"
const heldOf = h => num(h.held) === num(h.thrown) && h.thrown - h.held >= .05 ? `${h.held.toFixed(1)} of ${h.thrown.toFixed(1)}` : `${num(h.held)} of ${num(h.thrown)}`;
const pct = x => x <= 0 ? 0 : x >= 1 ? 100 : Math.min(99, Math.max(1, Math.round(x*100)));

function build(el){
  el.classList.add('hp');
  for (const who of ['foe', 'us']){
    const d = document.createElement('div'); d.className = 'hp-side'; d.dataset.who = who;
    d.innerHTML = '<p class="hp-name"><b></b><span></span></p><div class="hp-bar" role="meter" aria-valuemin="0" aria-valuemax="100"><i class="hp-ghost"></i><i class="hp-now"></i></div><p class="hp-says"></p>';
    el.appendChild(d);
  }
}
const set = (n, text) => { if (n.textContent !== text) n.textContent = text; };
// names: {foe, us}. With no health (an answer from before this existed) the bars stay away.
export function showHealth(el, h, names){
  el.classList.toggle('hidden', !h);
  if (!h) return;
  if (!el.firstChild) build(el);
  const says = {foe:h.foe <= 0 ? `Beaten! ${num(h.dealt)} damage dealt` : `${num(h.dealt)} damage dealt`,
    us:h.thrown >= .05 ? `Held off ${heldOf(h)}` : 'Nothing thrown yet'};
  for (const d of el.children){
    const who = d.dataset.who, v = pct(who === 'foe' ? h.foe : h.tower), bar = d.querySelector('.hp-bar');
    set(d.querySelector('b'), names[who]); set(d.querySelector('span'), `${v}%`); set(d.querySelector('.hp-says'), says[who]);
    if (bar.getAttribute('aria-valuenow') !== String(v)){
      bar.setAttribute('aria-valuenow', v); bar.style.setProperty('--hp', `${v}%`);
      d.classList.toggle('low', v <= 25);
    }
    bar.setAttribute('aria-label', `${names[who]}: health`);
  }
}
// what landed between two looks at the fight, as words to float over the fighters
export function hitsBetween(was, h){
  const out = [], dealt = h.dealt - was.dealt, held = h.held - was.held, through = (h.thrown - h.held) - (was.thrown - was.held);
  if (dealt >= .1) out.push({who:'foe', text:`−${num(dealt)}`});
  if (held >= .1) out.push({who:'held', text:`Held ${num(held)}`});
  if (through >= .1) out.push({who:'us', text:`−${num(through)}`});
  return out;
}

// a Big Bad's replay opens with its heralds, for the first quarter: they come, they are seen off (or
// not), and then it lands. Says which act is on, and how far through that act it is.
const HERALDS = .25;
export const replayAct = (r, kind, p) => kind !== 'bigbad' || !(r.heralds && r.rounds && r.rounds.heralds) ? {act:'fight', p}
  : p < HERALDS ? {act:'heralds', p:0, at:p/HERALDS} : {act:'fight', p:(p - HERALDS)/(1 - HERALDS)};
// a replay: the nervous ones leave first, then three clashes land everything the fight came to
const FLED = [.22, .42], CLASH = [.52, .585, .65];
const share = (p, a, b) => Math.max(0, Math.min(1, (p - a)/(b - a)));
export function replayHealth(h, p){
  if (!h) return null;
  const n = CLASH.filter(at => p >= at).length/CLASH.length, start = 1 - h.fled*share(p, ...FLED);
  return {foe:n === 1 ? h.foe : Math.max(h.foe, start - (1 - h.fled - h.foe)*n), tower:1 - (1 - h.tower)*n, dealt:h.dealt*n, thrown:h.thrown*n, held:h.held*n};
}
export function replayHits(h, p){
  if (!h) return [];
  const each = hitsBetween({dealt:0, held:0, thrown:0}, {dealt:h.dealt/CLASH.length, held:h.held/CLASH.length, thrown:h.thrown/CLASH.length});
  return CLASH.flatMap((at, i) => each.map(x => ({...x, n:i, age:(p - at)*REPLAY_SECONDS}))).filter(x => x.age >= 0 && x.age < HIT_S);
}

export const HIT_S = 1.5;   // how long a number floats
const INK = {foe:'#ffd84a', held:'#9fe8ff', us:'#ff8a7a'};
// c is in CSS px; foe and us are where to float them; reduce: no drifting
export function drawHits(c, hits, at, reduce){
  c.save(); c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#140a24';
  for (const h of hits){
    const [x, y] = h.who === 'foe' ? at.foe : at.us, up = reduce ? 10 : 30*Math.min(1, h.age/HIT_S);
    c.globalAlpha = 1 - Math.max(0, h.age - HIT_S*.65)/(HIT_S*.35);
    c.font = `800 ${h.who === 'held' ? 17 : 24}px "Alegreya Sans", sans-serif`; c.lineWidth = 5;
    const yy = y - up + (h.who === 'us' ? 24 : 0);
    c.strokeText(h.text, x, yy); c.fillStyle = INK[h.who]; c.fillText(h.text, x, yy);
  }
  c.restore();
}
