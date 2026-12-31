// State and small helpers shared by the play screens. Imports nothing from them, so it is safe to load first.
import { light } from '../daylight.js';
import { turnOf, between, spellOf, festivalOf } from '../seasons.js';

// what every screen reads and writes: who you are, the world, which screen, the tower on screen
export const S = {me: null, world: null, view: 'none', clockSkew: 0, nowT: 0, tw: null, watching: null, floorIdx: null, flushT: null, siege: null, tidying: null, tomesOf: null};
export const $ = id => document.getElementById(id);
export const frame = $('frame');
export const esc = s => s.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
// Put this markup in an element by changing only what differs. The tower screen redraws every second, and
// with innerHTML each icon was a new <img> every time: Safari shows those empty for a frame or two, so the
// icons blinked once a second. Use this for anything with a picture in it that redraws on a timer.
export function repaint(el, html){
  const t = document.createElement('template'); t.innerHTML = html; match(el, t.content);
}
function match(el, want){
  const old = [...el.childNodes], now = [...want.childNodes];
  now.forEach((n, i) => {
    const o = old[i];
    if (!o) el.appendChild(n);
    else if (o.nodeName !== n.nodeName) o.replaceWith(n);
    else if (n.nodeType !== 1){ if (o.data !== n.data) o.data = n.data; }
    else {
      for (const {name} of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const {name, value} of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
      match(o, n);
    }
  });
  for (const o of old.slice(now.length)) o.remove();
}
// the game clock (wb.rules().clock): one game day every day_s real seconds, Day 1 starting at epoch.
// Apprentice life runs on it; dates from clock.base on are game days, older ones real dates.
// The map has no tower answer, so the world answer carries the clock too.
const theClock = () => (S.tw && S.tw.rules && S.tw.rules.clock) || (S.world && S.world.clock) || null;
// ?hour=13.5 on the address sets the clock face (and so the light) to that hour, to look at a time
// of day without waiting for it; the day number stays the real one. The browser tests pin the hour
// the same way (localStorage wb.hour), so colours they sample don't depend on when they run.
const askedHour = (() => { let v = new URLSearchParams(location.search).get('hour'); try { v ??= localStorage.getItem('wb.hour'); } catch {}
  const h = parseFloat(v); return h >= 0 && h < 24 ? h : null; })();
// the game day and minute a real moment fell on (a log entry's time), whatever hour is asked for
export function gameAt(ms){
  const c = theClock(); if (!c) return null;
  const s = (ms - Date.parse(c.epoch))/1000, k = Math.floor(s/c.day_s);
  return {n: k + 1, m: Math.min(1439, Math.floor((s - k*c.day_s)/c.day_s*1440))};
}
export function gameNow(ms = Date.now() + S.clockSkew){
  const g = gameAt(ms); if (g && askedHour !== null) g.m = Math.floor(askedHour*60);
  return g;
}
// ---------------------------------------------------------------- the wizards' calendar
// Game day n is the nth day counting from January 1 of clock.year (Year 1), on a calendar like ours,
// so a game year passes in about 45 real days. Days from before the clock are just "Long ago".
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function calDate(n){
  const c = theClock(); if (!c || !(n >= 1)) return null;
  const d = new Date(0); d.setUTCFullYear(c.year ?? 1, 0, n);   // day n of January rolls on into the months and years
  return {y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay()};
}
// "January 3, Year 1"; long adds the weekday, short abbreviates the month ("Jan 3, Year 1")
export function dateName(n, how = ''){
  const c = calDate(n); if (!c) return 'Long ago';
  const s = `${how === 'short' ? MONTHS[c.mo].slice(0, 3) : MONTHS[c.mo]} ${c.d}, Year ${c.y}`;
  return how === 'long' ? `${WEEKDAYS[c.wd]}, ${s}` : s;
}
// the game day of a log entry's real time, and of a stored game date (diaries, life stories)
export const dayAt = iso => { const g = gameAt(Date.parse(iso)); return g ? g.n : 0; };
export function dayOf(d){ const c = theClock(); return c ? Math.round((Date.parse(d) - Date.parse(c.base))/864e5) + 1 : 0; }
// a diary or story date on the wizards' calendar
export const dayName = (d, how) => dateName(dayOf(d), how);
// a list under one heading per game day, the way the tower log, the Chronicle and life stories read:
// <li class="day"><b class="dh">Monday, January 3, Year 1</b><ul><li>...</li></ul></li>. fill(li, entry) draws an entry.
export function byDay(el, list, nOf, fill){
  el.innerHTML = '';
  let ul = null, last = null;
  for (const e of list){
    const n = Math.max(0, nOf(e));
    if (n !== last){
      const day = document.createElement('li'), h = document.createElement('b'); day.className = 'day';
      h.className = 'dh'; h.textContent = dateName(n, 'long'); ul = document.createElement('ul');
      day.append(h, ul); el.appendChild(day); last = n;
    }
    const li = document.createElement('li'); fill(li, e); ul.appendChild(li);
  }
}
// an entry's game time of day, as a small "9:30 am" before its text
export function stamp(li, iso){
  const g = gameAt(Date.parse(iso)); if (!g) return;
  const t = document.createElement('time'); t.className = 'tm'; t.dateTime = iso; t.textContent = hm(g.m); li.append(t, ' ');
}
// how the scenes are lit right now (js/daylight.js). No clock yet: night, as it always was.
// the season by the wizards' calendar (js/seasons.js)
export function turnNow(){
  // the Summer That Would Not End, or the Snow That Came in July: the calendar has to wait
  for (const at of [S.tw, S.world]){ const b = at && at.bigbad, t = b && spellOf(b.giant); if (t && Date.parse(b.arrives_at) <= sNow() && sNow() < Date.parse(b.ends_at)) return t; }
  const g = gameNow(), c = g && calDate(g.n); return c ? turnOf(c.mo, c.d, g.m) : turnOf(null);
}
export function festivalNow(){ const c = theClock(), g = gameNow(); return c && g ? festivalOf(c.festivals, calDate(g.n)) : null; }
export const seasonNow = () => turnNow().key;
// (turn: the season it is, or the two it is between; hills: how the land outside a window looks)
export function sky(){
  const g = gameNow(), T = turnNow(), D = light(g ? g.m : 0, Math.round(between(T, s => s.dawn)), Math.round(between(T, s => s.dusk)));
  return {...D, turn:T, hills:[0, 1, 2].map(i => between(T, s => s.hills[i])*(1 - .65*D.stars))};
}
// minutes past game midnight as a clock face: 570 -> "9:30 am"
export const hm = m => { const h = Math.floor(m/60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
export const fmt = n => n >= 1e6 ? (n/1e6).toFixed(1) + 'M' : n >= 1e4 ? (n/1e3).toFixed(1) + 'k' : n >= 100 ? Math.floor(n).toString() : (Math.floor(n*10)/10).toString();
// a Chronicle line as page pieces. A Big Bad's announcement is written in Pacific time; when the server
// sends the real moment (when_at), it is said in this reader's own time instead
export function chronWords(e){
  const m = e.when_at && /^(.*? on )\w+ the \d+\w+ of \w+ at [^,]+, Pacific reckoning(.*)$/s.exec(e.text);
  if (!m) return [document.createTextNode(e.text)];
  const d = new Date(e.when_at), h = d.getHours(), n = d.getDate(), en = o => d.toLocaleString('en-US', o);
  const th = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  const t = document.createElement('time'); t.dateTime = e.when_at; t.className = 'yours';
  t.textContent = `${h % 12 || 12}${d.getMinutes() ? ':' + String(d.getMinutes()).padStart(2, '0') : " o'clock"} in the ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}, your time`;
  return [document.createTextNode(`${m[1]}${en({weekday:'long'})} the ${n}${th} of ${en({month:'long'})} at `), t, document.createTextNode(m[2])];
}
// now by the server's clock, for anything timed against the server (a wave's end, a band at the gate)
export const sNow = () => Date.now() + (S.clockSkew || 0);
export const until = iso => { const m = Math.round((new Date(iso) - sNow())/6e4); return m <= 0 ? 'any moment' : m < 60 ? `${m}m` : m < 2880 ? `${Math.floor(m/60)}h ${m % 60}m` : `${Math.round(m/1440)} days`; };
export const names = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
export const MESS = ['', 'Untidy', 'Messy', 'Disaster'];

// buttons that spend: a second tap while the first order is on its way does nothing
let spending = false;
export async function spend(fn){
  if (spending) return 'One thing at a time: the last order is still on its way.';
  spending = true;
  try { return await fn(); } finally { spending = false; }
}

// cooldown timers: how long until a time, as "4:32" under an hour or "5h 12m" beyond
export function wait(ms){
  const t = Math.max(0, Math.ceil(ms/1000));
  if (t < 3600) return `${Math.floor(t/60)}:${String(t % 60).padStart(2, '0')}`;
  return `${Math.floor(t/3600)}h ${Math.floor(t % 3600/60)}m`;
}
// once-a-day things reset at midnight in the game's home time zone (Pacific)
export function toPacificMidnight(now = Date.now() + S.clockSkew){
  const p = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'}).formatToParts(new Date(now));
  const g = t => Number(p.find(x => x.type === t).value);
  return ((24 - g('hour'))*3600 - g('minute')*60 - g('second'))*1000;
}
// ---------------------------------------------------------------- the Arsenal: battlemage gear
// The tower's gear mix, scaled to an Arsenal of `total`, biggest pile first. Names come from the server (wb.rules().gear).
export function gearMix(total = S.tw ? S.tw.blades : 0, t = S.tw){
  const g = (t && t.gear) || {}, sum = Object.values(g).reduce((a, b) => a + b, 0), kinds = (t && t.rules && t.rules.gear && t.rules.gear.kinds) || [];
  return kinds.map(k => ({...k, n: sum > 0 ? (g[k.key] || 0) * total / sum : 0})).filter(k => k.n > 0).sort((a, b) => b.n - a.n);
}
const gearN = (n, k) => `${n} ${n === 1 ? k.one : k.many}`;
// "3 battle brooms came back bald and 2 sword-staffs got bent": what a loss of `amt` gear looked like
export function gearLost(amt, t = S.tw){
  const mix = gearMix(amt, t), out = mix.map(k => [Math.round(k.n), k]).filter(([n]) => n >= 1).slice(0, 3);
  if (!out.length && amt >= 0.5 && mix.length) out.push([Math.max(1, Math.round(amt)), mix[0]]);
  return out.length ? names(out.map(([n, k]) => `${gearN(n, k)} ${k.lost}`)) : '';
}
// "your sword-staffs and battle brooms": the two biggest piles, for the fight line
export function armsPhrase(t = S.tw){
  const mix = gearMix(undefined, t).filter(k => k.n >= 1).slice(0, 2);
  return mix.length ? `your ${names(mix.map(k => k.many))}` : '';
}
// how ready the Arsenal looks against a band (defenders over attackers), in a word
export function readyWord(r, t = S.tw){
  const w = ((t && t.rules && t.rules.gear && t.rules.gear.ready) || []).find(([at]) => r >= at);
  return w ? w[1] : '';
}
