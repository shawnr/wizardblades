// Settings: mail and alerts, preferences, the wardrobe, logging out and starting over.
import { SCH, OPT } from '../art.js';
import { store, rpc } from '../api.js';
import { TRAITS } from '../traits.js';
import { wizardLook } from '../figures.js';
import { SKIN_NAMES, HAIR_NAMES } from './pixelmaker.js';
import { follow } from '../towerart.js';
import { S, $ } from './state.js';
import { SK, show, loadMe, refresh, benchCheck } from '../play.js';
import { pend, closeCard, closeWiz } from './tower.js';
import { prefs, setPref, onPrefs, sfx } from '../sound.js';

// ---------------------------------------------------------------- settings
export function renderSettings(){
  if (!S.me) return;
  const e = S.me.email;
  if (e){ $('mail-in').value = e.address; for (const r of document.querySelectorAll('input[name=level]')) r.checked = r.value === e.level; }
  if (e && e.alerts) for (const x of document.querySelectorAll('input[name=alert]')) x.checked = e.alerts.includes(x.value);
  showAlerts();
  $('e-mail').textContent = e ? (e.confirmed ? 'Confirmed.' : 'Waiting for you to confirm. Check your inbox.') : '';
  $('mail-nudge').classList.toggle('hidden', !!(e && e.confirmed));
  $('gnome').checked = !!S.me.no_pranks;
  $('gentle').checked = !!S.me.gentle;
  $('my-spell').classList.add('hidden'); $('show-spell').textContent = 'Show it';
  renderWardrobe();
}
// the alert choices only matter when alerts are on
function showAlerts(){ const lv = (document.querySelector('input[name=level]:checked') || {}).value; $('alerts').classList.toggle('hidden', lv === 'none'); }
for (const r of document.querySelectorAll('input[name=level]')) r.onchange = showAlerts;
$('f-mail').onsubmit = async ev => {
  ev.preventDefault(); const level = ev.target.level.value;
  const alerts = [...document.querySelectorAll('input[name=alert]:checked')].map(x => x.value);
  try { const r = await rpc('wb_email_set', {spell:store.spell, email:$('mail-in').value, level, alerts}); S.me.email = r; $('mail-nudge').classList.toggle('hidden', !!r.confirmed); $('e-mail').textContent = r.confirmed ? 'Saved.' : 'Saved. A crow is bringing a confirmation link to your inbox.'; }
  catch (err){ $('e-mail').textContent = err.message; }
};
$('gnome').onchange = async () => { try { const r = await rpc('wb_prefs', {spell:store.spell, no_pranks:$('gnome').checked}); S.me.no_pranks = r.no_pranks; } catch { $('gnome').checked = !$('gnome').checked; } };
$('gentle').onchange = async () => { try { const r = await rpc('wb_prefs', {spell:store.spell, gentle:$('gentle').checked}); S.me.gentle = r.gentle; } catch { $('gentle').checked = !$('gentle').checked; } };
$('show-spell').onclick = () => { const s = $('my-spell'); s.textContent = store.spell; s.classList.toggle('hidden'); $('show-spell').textContent = s.classList.contains('hidden') ? 'Show it' : 'Hide it'; };
function logout(){
  clearTimeout(S.flushT); pend.conjure = pend.stone = pend.page = 0;
  store.spell = null; S.me = null; S.world = null; S.tw = null; S.watching = null; S.floorIdx = null; follow.name = null; follow.id = null; closeCard(); closeWiz(false);
  benchCheck();
  show(store.cfg ? 'welcome' : 'door');
}
$('logout').onclick = logout;
$('f-forget').onsubmit = async ev => {
  ev.preventDefault(); $('e-forget').textContent = '';
  try { await rpc('wb_forget', {spell:store.spell, name:$('forget-in').value}); $('forget-in').value = ''; logout(); $('e-return').className = 'ok'; $('e-return').textContent = 'Your wizard has wandered off. Make a new one whenever you like.'; }
  catch (err){ $('e-forget').textContent = err.message; }
};

// ---------------------------------------------------------------- sound: on/off, three volumes, the iPhone silent switch
function showSound(){
  $('snd-on').checked = prefs.on; $('snd-silent').checked = prefs.silent;
  for (const k of ['music', 'fx', 'amb']) $('snd-' + k).value = prefs[k];
}
$('snd-on').onchange = () => { setPref('on', $('snd-on').checked); if (prefs.on) sfx('ui_toggle_on'); };
$('snd-silent').onchange = () => setPref('silent', $('snd-silent').checked);
for (const k of ['music', 'fx', 'amb']) $('snd-' + k).oninput = e => setPref(k, +e.target.value);
$('snd-fx').onchange = () => sfx('gain_mana');   // a sample at the new level
onPrefs(showSound); showSound();

// ---------------------------------------------------------------- the Wardrobe
const PARTS_UI = ['school', 'hat', 'beard', 'robe', 'staff'], TONES = {skin:SKIN_NAMES, hair:HAIR_NAMES};
function renderWardrobe(){
  for (const p of PARTS_UI){
    const sel = $('wd-' + p); sel.innerHTML = '';
    for (const v of p === 'school' ? SK : OPT[p]){ const o = document.createElement('option'); o.value = v; o.textContent = p === 'school' ? SCH[v].name : TRAITS[p][v].name; sel.appendChild(o); }
    sel.value = S.me.look[p];
  }
  // skin and hair: a wizard made before they could be picked shows the ones the art chose
  const full = wizardLook(S.me.look);
  for (const [p, names] of Object.entries(TONES)){
    const sel = $('wd-' + p); sel.innerHTML = '';
    names.forEach((n, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = n; sel.appendChild(o); });
    sel.value = String(full[p]);
  }
  $('wd-face').value = full.face;
  const free = Date.parse(S.me.free_until) > Date.now() + S.clockSkew;
  $('wd-rule').textContent = free
    ? `Until ${new Date(S.me.free_until).toLocaleString('en-US', {weekday:'long', hour:'numeric', minute:'2-digit'})}, change anything as often as you like, school included.`
    : `Hat, beard, robe and staff can change once a day. Changing school takes a Change of Heart: it unlocks once your tower runs a lane on its own (a Foreman or a Conjuring Hall), costs ${(S.tw && S.tw.heart_lore) || 'some'} Lore, and works once a month.`;
}
$('f-wardrobe').onsubmit = async ev => {
  ev.preventDefault(); $('e-wardrobe').className = 'err'; $('e-wardrobe').textContent = '';
  const look = Object.fromEntries(PARTS_UI.map(p => [p, $('wd-' + p).value])), full = wizardLook(S.me.look);
  // skin and hair go along once chosen, so an older wizard changing only their hat isn't charged for them
  for (const p of Object.keys(TONES)){ const v = +$('wd-' + p).value; if (S.me.look[p] != null || v !== full[p]) look[p] = v; }
  if (S.me.look.face != null || $('wd-face').value !== full.face) look.face = $('wd-face').value;
  try { await rpc('wb_restyle', {spell:store.spell, look}); await loadMe(); await refresh(); renderWardrobe(); $('e-wardrobe').className = 'ok'; $('e-wardrobe').textContent = 'The tailor bows. Done.'; S.tw = null; }
  catch (err){ $('e-wardrobe').textContent = err.message; }
};
