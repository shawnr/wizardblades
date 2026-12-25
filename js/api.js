// Talking to the database. Connection details come out of the sealed blob
// that only a correctly rebuilt card can open (see gate.js).
import { PUBLIC_DB } from './public-db.js';
const K = {cfg:'wb.cfg', env:'wb.env', spell:'wb.spell', card:'wb.card', early:'wb.early'};
// The two public copies of the site. Each one always talks to its own database, whatever
// ?db= or a saved choice says, so players on the live site can't wander into staging.
// The staging copy sits behind a Cloudflare Access sign-in (see docs/staging.md).
export const SITES = {prod:'https://wizardblades.com', staging:'https://wizardblades-staging.pages.dev'};
export function hostEnv(host = location.hostname){
  if (/(^|\.)wizardblades\.com$/.test(host)) return 'prod';
  if (/(^|\.)wizardblades-staging\.pages\.dev$/.test(host)) return 'staging';
  return null;
}
export const store = {
  get cfg(){ try { return JSON.parse(localStorage.getItem(K.cfg)); } catch { return null; } },
  set cfg(v){ localStorage.setItem(K.cfg, JSON.stringify(v)); },
  // anywhere else (your own machine) ?db= picks, then the saved choice, then staging
  get env(){ return hostEnv() || new URLSearchParams(location.search).get('db') || localStorage.getItem(K.env) || 'staging'; },
  set env(v){ localStorage.setItem(K.env, v); },
  // each database keeps its own spell, so ?db=staging on the live site can't mix them up
  get spellKey(){ return this.env === 'prod' ? K.spell : K.spell + '.' + this.env; },
  get spell(){
    const k = this.spellKey, v = localStorage.getItem(k);
    if (v || k === K.spell || hostEnv()) return v;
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
const PATIENCE = 30000;
export async function rpc(name, args = {}){
  const d = db(); if (!d) throw new Error('The door does not know you yet.');
  const h = {'Content-Type':'application/json', apikey:d.key};
  if (d.key.startsWith('ey')) h.Authorization = 'Bearer ' + d.key;
  // a question asked just before the computer slept may never be answered, and whoever waits on it
  // (the polls ask one at a time) would wait forever: give up after a while
  let r, text; const quit = new AbortController(), timer = setTimeout(() => quit.abort(), PATIENCE);
  try { r = await fetch(`${d.url}/rest/v1/rpc/${name}`, {method:'POST', headers:h, body:JSON.stringify(args), signal:quit.signal}); text = await r.text(); }
  catch { const e = new Error('The crows could not get through. Check your connection and try again.'); e.offline = true; throw e; }
  finally { clearTimeout(timer); }
  let body = null; try { body = JSON.parse(text); } catch {}
  if (!r.ok){
    // the game's own refusals are raised as P0001 (wb.fail) and are written for players. Anything else is
    // the database or the gateway talking (a timeout, say): keep that in the console.
    if (body && body.code === 'P0001') throw new Error(body.message);
    console.warn(name, r.status, body && body.code, body && body.message);
    throw new Error('The crows got tangled up and that didn\'t go through. Try again in a moment.');
  }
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

// ---------------------------------------------------------------- the staging copy marks itself
// An amber stripe along the top, a tab halfway down the left edge (where no button lives) back to
// the same page on the live site, and a
// home-screen name that says Staging. Only on the staging copy's own address.
export function markStaging(host = location.hostname){
  if (hostEnv(host) !== 'staging' || document.getElementById('wb-staging')) return false;
  const css = document.createElement('style');
  css.textContent = `html::before{content:"";position:fixed;z-index:2147483646;top:0;left:0;right:0;height:3px;background:#ffaa28;pointer-events:none}
.wb-staging{position:fixed;z-index:2147483647;left:0;top:46%;writing-mode:vertical-rl;padding:8px 2px 8px 1px;border-radius:0 7px 7px 0;background:#ffaa28;color:#1c0e04;font:700 11px/1.3 system-ui,sans-serif;letter-spacing:.04em;text-decoration:none;opacity:.92}`;
  const a = document.createElement('a');
  a.id = 'wb-staging'; a.className = 'wb-staging';
  a.href = SITES.prod + location.pathname;
  a.textContent = 'STAGING · go live';
  a.title = 'This is the private staging copy. Tap to open the same page on the live site.';
  document.head.append(css); document.body.append(a);
  const t = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (t) t.content = 'WB Staging';
  return true;
}
if (typeof document !== 'undefined') markStaging();
