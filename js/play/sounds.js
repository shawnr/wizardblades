// What the play screens sound like: which music and ambience goes with the screen on show, and
// the effects for things the tower's answers reveal (a floor finished, a study done, trouble coming).
import { sfx, setScene, inSeason, SCHOOL_THEME, taps, errors, unlocked } from '../sound.js';
import { replay } from '../towerart.js';
import { S, seasonNow } from './state.js';

const CALM = ['door', 'welcome', 'offline'];   // still outside: the grim threshold
const MAKING = ['maker', 'spell'];
// the scene for the screen on show; Board and Settings keep whatever was playing
export function scene(){
  const screen = document.body.dataset.screen;
  if (CALM.includes(screen)) return setScene({music: 'threshold', room: false, amb: null, cycle: false});
  if (MAKING.includes(screen) || screen === 'map') return setScene({music: 'tea_lofi', room: false, amb: null, cycle: false});
  if (screen !== 'tower' || !S.tw) return;
  const bb = S.tw.bigbad, siege = bb && bb.wave >= 1 && bb.wave <= bb.waves_total;
  const battle = replay.r ? (replay.kind === 'bigbad' ? 'bigbad' : 'marauders') : siege ? 'bigbad' : null;
  const f = S.floorIdx === null ? null : S.tw.floors.find(q => q.idx === S.floorIdx);
  setScene({music: battle || SCHOOL_THEME[S.tw.look.school] || 'tea_lofi', room: S.tw.floors.some(q => q.kind === 'music'),
    amb: inSeason(f ? f.kind : 'outside', seasonNow()), cycle: !battle});
}
setInterval(scene, 500);

// a newer answer about the tower on screen: sound out what changed since the last one
let oddAt = 0;
const seen = () => { try { return JSON.parse(localStorage.getItem('wb.heard')) || {}; } catch { return {}; } };
export function heard(a, b){
  if (!b || !b.you) return;
  // the Big Bad's forecast sounds once per Big Bad, the first time this device can hear it
  if (b.bigbad && b.bigbad.id && unlocked()){ const s = seen(); if (s.bigbad !== b.bigbad.id){ s.bigbad = b.bigbad.id; localStorage.setItem('wb.heard', JSON.stringify(s)); sfx('bigbad_forecast'); } }
  if (!a || a.id !== b.id) return;
  if (b.floors.length > a.floors.length) sfx('floor_built');
  if (a.research && (!b.research || b.research.key !== a.research.key)) sfx('gain_lore');
  if (Math.floor(b.odd) > Math.floor(a.odd) && Date.now() - oddAt > 20000){ oddAt = Date.now(); sfx('gain_odd'); }
  if (b.mana - a.mana > Math.max(25, ((b.rates && b.rates.mana) || 0)*3)) sfx('gain_mana');
  const mine = t => (t.attacks || []).filter(x => x.targets.some(y => y.id === t.id)).map(x => x.id);
  const was = new Set(mine(a));
  if (mine(b).some(id => !was.has(id))) sfx('attack_warning');
  if (b.bigbad && b.bigbad.wave >= 1 && !(a.bigbad && a.bigbad.wave >= 1)) sfx('attack_warning');
}

taps();
errors(document.querySelectorAll('[id^="e-"]'));
