// State and small helpers shared by the play screens. Imports nothing from them, so it is safe to load first.
import { light } from '../daylight.js';

// what every screen reads and writes: who you are, the world, which screen, the tower on screen
export const S = {me: null, world: null, view: 'none', clockSkew: 0, nowT: 0, tw: null, watching: null, floorIdx: null, flushT: null, siege: null};
export const $ = id => document.getElementById(id);
export const frame = $('frame');
export const esc = s => s.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
export function day(iso){ const d = new Date(iso); return d.toLocaleDateString('en-US', {month:'long', day:'numeric'}); }
// the game clock (wb.rules().clock): one game day every day_s real seconds, Day 1 starting at epoch.
// Apprentice life runs on it; dates from clock.base on are game days, older ones real dates.
// The map has no tower answer, so the world answer carries the clock too.
const theClock = () => (S.tw && S.tw.rules && S.tw.rules.clock) || (S.world && S.world.clock) || null;
// ?hour=13.5 on the address sets the clock face (and so the light) to that hour, to look at a time
// of day without waiting for it; the day number stays the real one. The browser tests pin the hour
// the same way (localStorage wb.hour), so colours they sample don't depend on when they run.
const askedHour = (() => { let v = new URLSearchParams(location.search).get('hour'); try { v ??= localStorage.getItem('wb.hour'); } catch {}
  const h = parseFloat(v); return h >= 0 && h < 24 ? h : null; })();
export function gameNow(ms = Date.now() + S.clockSkew){
  const c = theClock(); if (!c) return null;
  const s = (ms - Date.parse(c.epoch))/1000, k = Math.floor(s/c.day_s);
  return {n: k + 1, m: askedHour !== null ? Math.floor(askedHour*60) : Math.min(1439, Math.floor((s - k*c.day_s)/c.day_s*1440))};
}
// how the scenes are lit right now (js/daylight.js). No clock yet: night, as it always was.
export function sky(){ const g = gameNow(); return light(g ? g.m : 0); }
// minutes past game midnight as a clock face: 570 -> "9:30 am"
export const hm = m => { const h = Math.floor(m/60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
// a diary or story date: "Day 12" for game days, the real date for days from before the clock
export function dayName(d){
  const c = S.tw && S.tw.rules && S.tw.rules.clock, n = c ? Math.round((Date.parse(d) - Date.parse(c.base))/864e5) + 1 : 0;
  return n >= 1 ? `Day ${n}` : day(d + 'T12:00:00');
}
export const fmt = n => n >= 1e6 ? (n/1e6).toFixed(1) + 'M' : n >= 1e4 ? (n/1e3).toFixed(1) + 'k' : n >= 100 ? Math.floor(n).toString() : (Math.floor(n*10)/10).toString();
export const until = iso => { const m = Math.round((new Date(iso) - Date.now())/6e4); return m <= 0 ? 'any moment' : m < 60 ? `${m}m` : m < 2880 ? `${Math.floor(m/60)}h ${m % 60}m` : `${Math.round(m/1440)} days`; };
export const names = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
export const MESS = ['', 'Untidy', 'Messy', 'Disaster'];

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
