// State and small helpers shared by the play screens. Imports nothing from them, so it is safe to load first.

// what every screen reads and writes: who you are, the world, which screen, the tower on screen
export const S = {me: null, world: null, view: 'none', clockSkew: 0, nowT: 0, tw: null, watching: null, floorIdx: null, flushT: null};
export const $ = id => document.getElementById(id);
export const frame = $('frame');
export const esc = s => s.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
export function day(iso){ const d = new Date(iso); return d.toLocaleDateString('en-US', {month:'long', day:'numeric'}); }
export const fmt = n => n >= 1e6 ? (n/1e6).toFixed(1) + 'M' : n >= 1e4 ? (n/1e3).toFixed(1) + 'k' : n >= 100 ? Math.floor(n).toString() : (Math.floor(n*10)/10).toString();
export const until = iso => { const m = Math.round((new Date(iso) - Date.now())/6e4); return m <= 0 ? 'any moment' : m < 60 ? `${m}m` : m < 2880 ? `${Math.floor(m/60)}h ${m % 60}m` : `${Math.round(m/1440)} days`; };
export const names = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
export const MESS = ['', 'Untidy', 'Messy', 'Disaster'];
