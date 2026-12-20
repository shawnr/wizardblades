// Talking to the database. Connection details come out of the sealed blob
// that only a correctly rebuilt card can open (see gate.js).
import { PUBLIC_DB } from './public-db.js';
const K = {cfg:'wb.cfg', env:'wb.env', spell:'wb.spell', card:'wb.card', early:'wb.early'};
export const store = {
  get cfg(){ try { return JSON.parse(localStorage.getItem(K.cfg)); } catch { return null; } },
  set cfg(v){ localStorage.setItem(K.cfg, JSON.stringify(v)); },
  get env(){ return new URLSearchParams(location.search).get('db') || localStorage.getItem(K.env) || (/(^|\.)wizardblades\.com$/.test(location.hostname) ? 'prod' : 'staging'); },
  set env(v){ localStorage.setItem(K.env, v); },
  // each database keeps its own spell, so ?db=staging on the live site can't mix them up
  get spellKey(){ return this.env === 'prod' ? K.spell : K.spell + '.' + this.env; },
  get spell(){
    const k = this.spellKey, v = localStorage.getItem(k);
    if (v || k === K.spell || location.hostname.endsWith('wizardblades.com')) return v;
    // local testing before spells were split: move the old one over
    const old = localStorage.getItem(K.spell); if (old) { localStorage.setItem(k, old); localStorage.removeItem(K.spell); }
    return old;
  },
  set spell(v){ v ? localStorage.setItem(this.spellKey, v) : localStorage.removeItem(this.spellKey); },
  get card(){ return localStorage.getItem(K.card); },
  set card(v){ localStorage.setItem(K.card, v); },
  // the founder's key lets this device make wizards before the doors open (see wb_gate)
  get early(){ return localStorage.getItem(K.early); },
  set early(v){ v ? localStorage.setItem(K.early, v) : localStorage.removeItem(K.early); }
};
// when the doors open to new wizards, and whether this device holds a good founder's key
export const SOLSTICE = '2026-12-21T20:50:00Z';
// the opening moment in the reader's own time, e.g. "Monday, December 21 at 12:50 PM PST"
export const whenOpen = ms => new Date(ms).toLocaleString('en-US', {weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'});
export async function gate(){
  try { const g = await rpc('wb_gate', {early:store.early || null}); return {opensAt:Date.parse(g.opens_at || SOLSTICE), skew:Date.parse(g.now) - Date.now(), open:!!g.open, early:!!g.early}; }
  catch { return null; }
}
// ?db=local talks to the test stack on the same origin (tests/stack/up.mjs); only on localhost
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// a config saved before the real keys existed says PENDING; ignore it
export function db(){ if (store.env === 'local' && LOCAL) return {url:location.origin, key:'local'};
  const saved = store.cfg; const c = saved && !JSON.stringify(saved).includes('PENDING') ? saved : PUBLIC_DB; return c[store.env] || c.prod; }
const DENIED = /opens no door|Too many wrong spells|door is resting/;
export async function rpc(name, args = {}){
  const d = db(); if (!d) throw new Error('The door does not know you yet.');
  const h = {'Content-Type':'application/json', apikey:d.key};
  if (d.key.startsWith('ey')) h.Authorization = 'Bearer ' + d.key;
  let r;
  try { r = await fetch(`${d.url}/rest/v1/rpc/${name}`, {method:'POST', headers:h, body:JSON.stringify(args)}); }
  catch { const e = new Error('The crows could not get through. Check your connection and try again.'); e.offline = true; throw e; }
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error((body && body.message) || 'Something went sideways.');
  // a refused spell comes back as {error} so the database can remember the wrong guess
  if (body && typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 1 && body.error){
    const e = new Error(body.error);
    // the door turned the spell away: tell the page, so it stops asking with a spell that no longer works
    if (DENIED.test(body.error)){ e.denied = true; dispatchEvent(new CustomEvent('wb:denied', {detail:body.error})); }
    throw e;
  }
  return body;
}
// SHA-256 as bytes
export async function sha(text){ return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))); }
export async function unseal(blob, card){
  const raw = Uint8Array.from(atob(blob), ch => ch.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', await sha(card), 'AES-GCM', false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:raw.slice(0, 12)}, key, raw.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}
