// Sound and music for every page: effects, looping music with its Music Room layer, and floor
// ambience built from shared layers. Imports nothing, so any page or play module can use it.
//
// Browsers keep audio locked until the first tap, so nothing plays before then. On iPhone the
// ring/silent switch mutes Web Audio unless the page asks for "playback"; Settings lets a player
// choose. Everything stops while the page is hidden. Files live in /audio and load only when needed.
//
// sfx(name)      a short effect (at most 3 copies at once, 80 ms apart)
// setScene({music, room, amb, cycle})
//                music: a theme name or null; room: play the Music Room layer; amb: a floor kind
//                (or a mix of layer: level) or null; cycle: on the tower, music plays a few loops,
//                fades to ambience alone for a few minutes, then comes back
// prefs, setPref(key, value), muteButton(el)

const ROOT = new URL('../audio/', import.meta.url).href;
const KEY = 'wb.sound';

// loop lengths in seconds; each file carries half a second of the loop's start after its end
export const THEMES = {
  tea_lofi: 72, ember_rumba: 35.5556, hedge_hollow: 45.7143, third_eye_tea: 50.5263, goose_dance: 62.9508,
  fair_weather: 40, threshold: 64, marauders: 38.4, bigbad: 43.6364
};
// each school's tower theme
export const SCHOOL_THEME = {fire: 'ember_rumba', hedge: 'hedge_hollow', seeing: 'third_eye_tea', trickery: 'goose_dance', weather: 'fair_weather'};
const AMB_LOOP = 24;
// every floor kind's ambient bed, mixed from the shared layers in /audio/amb
export const AMB = {
  hearth: {room_tone: .6, fire: .8, kettle: .4, murmur: .3},
  kitchen: {room_tone: .5, fire: .35, bubbles: .4, pots: .6, kettle: .5, murmur: .4},
  library: {room_tone: .6, pages: .7, clock: .4, quills: .3},
  garden: {wind: .3, birds: .8, insects: .4},
  observatory: {wind: .4, shimmer: .7, clock: .35},
  forge: {room_tone: .4, fire: 1, anvil: .9},
  mirrors: {room_tone: .4, shimmer: 1, magic: .5},
  rooftop: {wind: 1, birds: .4},
  hall: {room_tone: .4, magic: .9, murmur: .6},
  workshop: {room_tone: .5, gears: .9, clock: .5, anvil: .3},
  bathhouse: {room_tone: .5, drips: .9, steam: .6},
  armory: {room_tone: .5, metal: .9, anvil: .3},
  scriptorium: {room_tone: .6, quills: .9, pages: .4, murmur: .2},
  belfry: {wind: .7, bells: .8},
  alchemy: {bubbles: 1, steam: .5, magic: .5},
  dormitory: {room_tone: .6, snores: .8, clock: .4},
  menagerie: {room_tone: .4, creatures: 1, insects: .5},
  music: {room_tone: .5, practice: 1, murmur: .3},
  tearoom: {room_tone: .4, cups: .9, murmur: .7, kettle: .4},
  // the later floors, from the same layers
  nooks: {room_tone: .6, snores: .5, murmur: .4},
  gameroom: {room_tone: .5, murmur: .8, cups: .3, clock: .3},
  sauna: {room_tone: .4, steam: 1, drips: .5},
  gym: {room_tone: .5, metal: .7, murmur: .5},
  laundry: {room_tone: .5, bubbles: .6, drips: .5, steam: .4},
  pantry: {room_tone: .6, pots: .5, clock: .4},
  jokeshop: {room_tone: .4, magic: .6, murmur: .7, creatures: .3},
  lostfound: {room_tone: .7, clock: .5, pages: .4},
  gallery: {room_tone: .7, clock: .4, murmur: .3},
  ballroom: {room_tone: .4, practice: .6, murmur: .6, cups: .3},
  hatroom: {room_tone: .6, pages: .3, shimmer: .4},
  trophy: {room_tone: .6, metal: .3, clock: .4},
  rookery: {wind: .5, creatures: .8},
  maze: {wind: .5, birds: .7, insects: .6},
  // the whole tower from outside
  outside: {wind: .6, birds: .5, insects: .2},
  // out of doors by the season (js/play/sounds.js asks for these)
  outside_spring: {wind: .35, birds: .9}, outside_summer: {wind: .3, birds: .4, insects: .7}, outside_autumn: {wind: 1, creatures: .2}, outside_winter: {wind: .35, bells: .25},
  garden_spring: {wind: .2, birds: 1, insects: .2}, garden_summer: {wind: .2, birds: .5, insects: .8}, garden_autumn: {wind: .7, birds: .3}, garden_winter: {wind: .4, bells: .15},
  maze_spring: {wind: .4, birds: .9, insects: .3}, maze_summer: {wind: .3, birds: .5, insects: .9}, maze_autumn: {wind: .9, birds: .3}, maze_winter: {wind: .5, bells: .15},
  rooftop_spring: {wind: .8, birds: .6}, rooftop_autumn: {wind: 1, creatures: .15}, rooftop_winter: {wind: .8, bells: .2}
};
export const inSeason = (kind, season) => AMB[`${kind}_${season}`] ? `${kind}_${season}` : kind;
const DEFAULTS = {on: true, music: .4, fx: .6, amb: .5, silent: true};
const UNDER = .4, ALONE = 1;     // ambience under the music, and alone between rounds

function loadPrefs(){ try { return {...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY))}; } catch { return {...DEFAULTS}; } }
export const prefs = loadPrefs();
const listeners = new Set();
export function setPref(k, v){
  prefs[k] = v; try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
  if (ctx){
    if (k in bus) bus[k].gain.setTargetAtTime(+v, ctx.currentTime, .05);
    if (k === 'on'){ master.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, .05); wake(); }
    if (k === 'silent') session();
  }
  if (k === 'on'){ round = null; apply(); }
  for (const f of listeners) f(prefs);
}

// ---------------------------------------------------------------- the audio graph
let ctx = null, master, keep = null;
const bus = {}, cyc = {};
const log = [];               // what the page asked for, newest last (tests read it)
const note = (kind, name) => { log.push({kind, name, at: Date.now()}); if (log.length > 200) log.shift(); };

// a tenth of a second of silence as a WAV, for the <audio> element that holds the iPhone's playback session
function silentWav(){
  const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer), s = (o, t) => [...t].forEach((ch, i) => b[o + i] = ch.charCodeAt(0));
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true);
  b.fill(128, 44); return URL.createObjectURL(new Blob([b], {type: 'audio/wav'}));
}
// iPhone: "playback" plays through the silent switch (and pauses other audio); "ambient" obeys the switch
function session(){
  try { if (navigator.audioSession) navigator.audioSession.type = prefs.silent ? 'playback' : 'ambient'; } catch {}
  if (prefs.silent && prefs.on && !document.hidden){
    // older iPhones: a silent looping <audio> element moves the page into the playback category
    if (!keep){ try { keep = new Audio(silentWav()); keep.loop = true; keep.setAttribute('playsinline', ''); } catch { keep = null; } }
    keep && keep.play().catch(() => {});
  } else if (keep) keep.pause();
}
function unlock(){
  if (ctx){ wake(); return; }   // an iPhone call or lock can interrupt it; any tap brings it back
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  session();
  // the sounds were made at 32 kHz: decoding at that rate halves the memory the music takes
  try { ctx = new AC({sampleRate: 32000}); } catch { ctx = new AC(); }
  master = ctx.createGain(); master.gain.value = prefs.on ? 1 : 0; master.connect(ctx.destination);
  for (const k of ['music', 'amb', 'fx']){ bus[k] = ctx.createGain(); bus[k].gain.value = prefs[k]; }
  cyc.m = ctx.createGain(); cyc.a = ctx.createGain(); cyc.a.gain.value = UNDER;
  bus.music.connect(cyc.m); bus.amb.connect(cyc.a); cyc.m.connect(master); cyc.a.connect(master); bus.fx.connect(master);
  // play one silent sample inside the tap itself, which is what unlocks iPhones
  const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0);
  wake(); apply();
}
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, {capture: true, passive: true});
// sleep while hidden or muted; wake when back
function wake(){
  if (!ctx) return;
  const up = prefs.on && !document.hidden;
  if (up && ctx.state !== 'running') ctx.resume().catch(() => {});
  if (!up && ctx.state === 'running') ctx.suspend().catch(() => {});
  session();
}
document.addEventListener('visibilitychange', wake);
addEventListener('pagehide', () => { if (ctx) ctx.suspend().catch(() => {}); });

// ---------------------------------------------------------------- files
const cache = new Map();
function load(path){
  if (!cache.has(path)) cache.set(path, fetch(ROOT + path).then(r => { if (!r.ok) throw new Error(r.status + ' ' + path); return r.arrayBuffer(); })
    .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
    .catch(err => { cache.delete(path); throw err; }));
  return cache.get(path);
}
// where the loop really starts: 0 when the browser trimmed the MP3's padding, else find the
// offset where the half second appended after the end matches the start
const starts = new WeakMap();
export function loopStart(buf, len){
  if (starts.has(buf)) return starts.get(buf);
  const sr = buf.sampleRate, extra = buf.duration - len;
  let best = 0;
  if (Math.abs(extra - .5) >= .003){
    const d = buf.getChannelData(0), L = Math.round(len*sr), W = Math.round(sr/2), max = Math.min(Math.round(sr/8), d.length - L - W);
    let bv = 1e9;
    for (let p = 0; p < max; p += 2){ let s = 0, e = 1e-6; for (let i = 0; i < W; i += 8){ s += Math.abs(d[p + i] - d[p + L + i]); e += Math.abs(d[p + i]); } if (s/e < bv - 1e-4){ bv = s/e; best = p; } }
  }
  starts.set(buf, best/sr); return best/sr;
}
function loopSrc(buf, len, dest, when){
  const s = ctx.createBufferSource(), st = loopStart(buf, len);
  s.buffer = buf; s.loop = true; s.loopStart = st; s.loopEnd = st + len; s.connect(dest); s.start(when, st); return s;
}
// a faded-out part leaves the mixer once it has stopped, so days of music rounds don't pile up in it
const unplug = (src, gain) => { if (src) src.onended = () => gain.disconnect(); else gain.disconnect(); };
const stopAll = (srcs, at) => { for (const s of srcs) try { s.stop(at); } catch {} };

// ---------------------------------------------------------------- effects
const fxLast = {}, fxLive = {};
export function sfx(name){
  if (!name) return;
  note('sfx', name);
  if (!ctx || !prefs.on || document.hidden) return;
  const now = performance.now();
  if (now - (fxLast[name] || 0) < 80 || (fxLive[name] || 0) >= 3) return;
  fxLast[name] = now;
  load(`sfx/${name}.mp3`).then(buf => {
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(bus.fx);
    fxLive[name] = (fxLive[name] || 0) + 1; s.onended = () => fxLive[name]--; s.start();
  }).catch(() => {});
}

// a short burst of a song (the goose's dance): the music and ambience duck under it, it plays
// base and Music Room layers together from the top for `secs`, fades, and the scene comes back.
// It goes through the effects volume, since a tap asked for it.
let burstOn = null;
export function burst(theme, secs){
  note('burst', theme);
  if (!ctx || !prefs.on || document.hidden || !THEMES[theme]) return;
  if (burstOn) stopAll(burstOn.srcs, ctx.currentTime + .05);
  const b = burstOn = {srcs: []};
  Promise.all([load(`music/${theme}_base.mp3`), load(`music/${theme}_room.mp3`).catch(() => null)]).then(bufs => {
    if (burstOn !== b) return;
    const t = ctx.currentTime + .03, g = ctx.createGain(), fade = Math.min(.6, secs/4);
    g.connect(bus.fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .03);
    g.gain.setValueAtTime(1, t + secs - fade); g.gain.linearRampToValueAtTime(0, t + secs);
    for (const buf of bufs) if (buf){ const s = ctx.createBufferSource(); s.buffer = buf; s.connect(g); s.start(t, loopStart(buf, THEMES[theme])); s.stop(t + secs + .05); b.srcs.push(s); }
    for (const c of [cyc.m, cyc.a]){ c.gain.cancelScheduledValues(t); c.gain.setTargetAtTime(.08, t, .05); }
    setTimeout(() => {
      if (burstOn !== b) return; burstOn = null;
      // back to where the tower's round had the music and ambience
      const now = ctx.currentTime, rest = round && round.phase !== 'music';
      cyc.m.gain.setTargetAtTime(rest ? 0 : 1, now, .4); cyc.a.gain.setTargetAtTime(rest || !want.music ? ALONE : UNDER, now, .6);
    }, (secs - fade/2)*1000);
  }).catch(() => { burstOn = null; });
}

// ---------------------------------------------------------------- the scene: music and ambience
let want = {music: null, room: false, amb: null, cycle: false};
let mus = null;               // {name, srcs, gain, room, roomGain, t0}
let amb = {key: null, layers: {}};
let round = null, roundT = null;
const rnd = (a, b) => a + Math.random()*(b - a), irnd = (a, b) => Math.floor(rnd(a, b + 1));

export function setScene(s){
  const next = {...want, ...s};
  if (next.music === want.music && next.room === want.room && next.amb === want.amb && next.cycle === want.cycle) return;
  if (next.music !== want.music || next.amb !== want.amb) note('scene', `${next.music || '-'}/${next.amb || '-'}`);
  const restart = next.music !== want.music || next.cycle !== want.cycle;
  want = next; if (restart) round = null;
  apply();
}
function apply(){
  if (!ctx) return;
  if (!prefs.on){ setMusic(null); setAmb(null); return; }
  // in the quiet part of a tower round the music rests
  setMusic(round && round.phase === 'amb' ? null : want.music);
  if (mus && mus.roomGain) mus.roomGain.gain.setTargetAtTime(want.room ? 1 : 0, ctx.currentTime, .4);
  if (mus && want.room && !mus.room) addRoom(mus);
  setAmb(want.amb);
  const t = ctx.currentTime;
  if (!want.cycle || !round){ cyc.m.gain.setTargetAtTime(1, t, .3); cyc.a.gain.setTargetAtTime(want.music ? UNDER : ALONE, t, .8); }
  clearInterval(roundT); roundT = want.cycle && want.music ? setInterval(tick, 1000) : null;
}
function setMusic(name){
  if (mus && mus.name === name) return;
  const t = ctx.currentTime;
  if (mus){ const old = mus; old.gain.gain.setTargetAtTime(0, t, .6); stopAll(old.srcs, t + 3); unplug(old.srcs[0], old.gain); mus = null; }
  if (!name || !THEMES[name]) return;
  const m = mus = {name, srcs: [], gain: ctx.createGain(), room: false, roomGain: null, t0: 0};
  m.gain.connect(bus.music); m.gain.gain.value = 0;
  load(`music/${name}_base.mp3`).then(buf => {
    if (mus !== m) return;
    const when = ctx.currentTime + .05; m.t0 = when; m.len = THEMES[name];
    m.srcs.push(loopSrc(buf, m.len, m.gain, when));
    m.gain.gain.setTargetAtTime(1, when, .4);
    if (want.room) addRoom(m);
    // keep only what plays now and the theme it replaced, so phones don't hold every song
    for (const k of cache.keys()) if (k.startsWith('music/') && !k.startsWith(`music/${name}_`) && !k.startsWith(`music/${want.music}_`)) cache.delete(k);
  }).catch(() => {});
}
// the Music Room's layer joins in time with the base loop
function addRoom(m){
  if (m.room || !m.t0) return; m.room = true;
  load(`music/${m.name}_room.mp3`).then(buf => {
    if (mus !== m) return;
    const g = m.roomGain = ctx.createGain(); g.gain.value = 0; g.connect(m.gain);
    const now = ctx.currentTime + .05, s = ctx.createBufferSource(), st = loopStart(buf, m.len);
    s.buffer = buf; s.loop = true; s.loopStart = st; s.loopEnd = st + m.len; s.connect(g);
    s.start(now, st + ((now - m.t0) % m.len)); m.srcs.push(s);
    g.gain.setTargetAtTime(want.room ? 1 : 0, now, .6);
  }).catch(() => { m.room = false; });
}
// ambience: layers shared by the old and new mix keep playing and slide to their new level
function setAmb(key){
  const mix = typeof key === 'string' ? AMB[key] || null : key;
  const id = mix ? JSON.stringify(mix) : null;
  if (amb.key === id) return;
  amb.key = id; const t = ctx.currentTime;
  for (const [name, L] of Object.entries(amb.layers)) if (!mix || !(name in mix)){ L.gain.gain.setTargetAtTime(0, t, .8); stopAll([L.src], t + 4); unplug(L.src, L.gain); delete amb.layers[name]; }
  // hold on to a few recent layers, not every one the player has heard
  const kept = [...cache.keys()].filter(k => k.startsWith('amb/') && !(mix && k.slice(4, -4) in mix));
  for (const k of kept.slice(0, Math.max(0, kept.length - 4))) cache.delete(k);
  if (!mix) return;
  for (const [name, level] of Object.entries(mix)){
    const L = amb.layers[name];
    if (L){ L.gain.gain.setTargetAtTime(level, t, .8); continue; }
    const g = ctx.createGain(); g.gain.value = 0; g.connect(bus.amb);
    const layer = amb.layers[name] = {gain: g, src: null};
    load(`amb/${name}.mp3`).then(buf => {
      if (amb.layers[name] !== layer) return;
      layer.src = loopSrc(buf, AMB_LOOP, g, ctx.currentTime + .05); g.gain.setTargetAtTime(level, ctx.currentTime, 1);
    }).catch(() => {});
  }
}
// the tower round: 3 to 5 loops of music over quiet ambience, then 2 to 4 minutes of ambience alone
function tick(){
  if (!ctx || !mus && !(round && round.phase === 'amb')) return;
  const now = ctx.currentTime;
  if (!round){ if (mus && mus.t0) round = {phase: 'music', loops: irnd(3, 5), from: mus.t0}; return; }
  if (round.phase === 'music'){
    if (!mus || !mus.t0 || (now - round.from)/mus.len < round.loops) return;
    cyc.m.gain.setTargetAtTime(0, now, 2); cyc.a.gain.setTargetAtTime(ALONE, now, 3);
    round = {phase: 'fade', until: now + 9};
  } else if (round.phase === 'fade'){
    if (now < round.until) return;
    round = {phase: 'amb', until: now + rnd(120, 240)}; setMusic(null);
  } else if (now >= round.until){
    round = null; cyc.m.gain.setValueAtTime(0, now); cyc.m.gain.setTargetAtTime(1, now, 1.2); cyc.a.gain.setTargetAtTime(UNDER, now, 2);
    setMusic(want.music);
  }
}

// ---------------------------------------------------------------- a speaker button that mutes everything
export function muteButton(btn){
  const draw = () => { btn.setAttribute('aria-pressed', String(!prefs.on)); btn.setAttribute('aria-label', prefs.on ? 'Mute sound' : 'Turn sound on'); btn.title = prefs.on ? 'Sound on' : 'Sound off'; btn.innerHTML = `<img class="ico" src="${new URL(`../art/ui/horn${prefs.on ? '' : '_off'}.png`, import.meta.url)}" alt="" width="28" height="28">`; };
  btn.addEventListener('click', () => { setPref('on', !prefs.on); if (prefs.on){ unlock(); sfx('ui_toggle_on'); } });
  listeners.add(draw); draw();
}
export const onPrefs = f => listeners.add(f);

// every button taps softly. A button can name its own effect with data-sfx (data-sfx="none" when
// the code plays one itself); tab bar buttons switch tabs; checkboxes click on and off
export function taps(root = document){
  root.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('button, [role=button], a[href], summary');
    if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    const own = b.dataset.sfx;
    sfx(own === 'none' ? null : own || (b.closest('.tabbar') ? 'ui_tab' : 'ui_tap'));
  }, {passive: true});
  root.addEventListener('change', e => { const x = e.target; if (x.type === 'checkbox' && !x.dataset.sfx) sfx(x.checked ? 'ui_toggle_on' : 'ui_toggle_off'); });
}
// a gentle bonk whenever one of these error lines gets new words
export function errors(els){
  for (const el of els){
    let was = el.textContent;
    new MutationObserver(() => { const now = el.textContent.trim(); if (now && now !== was && !el.classList.contains('ok')) sfx('ui_error'); was = now; })
      .observe(el, {childList: true, characterData: true, subtree: true});
  }
}
export const unlocked = () => !!ctx && prefs.on;

// for tests: what was asked for and what is playing
window.wbSound = {
  log,
  bursting: () => !!burstOn,
  state: () => ({unlocked: !!ctx, ctx: ctx && ctx.state, on: prefs.on, music: mus && mus.name, playing: !!(mus && mus.t0), room: !!(mus && mus.roomGain),
    amb: Object.keys(amb.layers).sort(), ambLoaded: Object.values(amb.layers).filter(l => l.src).length, want: {...want}, round: round && round.phase}),
  // jump the tower round along (tests)
  round: phase => { if (!ctx) return; if (phase === 'end') { if (round && round.phase === 'music') round.loops = 0; else if (round) round.until = 0; tick(); } }
};
