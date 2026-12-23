// The living tower's shared parts: floor kinds, the jobs minions do on each, who is where in a room
// (floorScene), window figures (mill), the tower camera and tap boxes, and the replay clock and beats.
// The pixel art draws all of it (js/play/pixeltower.js, pixelfloor.js, pixelbattle.js); this file
// keeps the state and the numbers, so it costs nothing to draw.
import { cv, VW, reduce, rng } from './art.js';

export const KINDS = {
  hearth:      {name:'Hearth',          wall:'#3a2140', warm:'#ffb060', does:'Where the tower started. The wizard\'s own kettle is here, and makes a little Mana and a little Tea.'},
  kitchen:     {name:'Kitchen',         wall:'#3e2a22', warm:'#ffbf70', does:'Brews Tea. A full Kitchen brews enough for about a hundred workers. It also stews a few pots on purpose, as dangerously bitter tea for the Arsenal.'},
  library:     {name:'Library',         wall:'#24234a', warm:'#ffd88a', does:'Makes Lore.'},
  garden:      {name:'Garden',          wall:'#1c3a2c', warm:'#c8ff9a', does:'Grows the tea leaves. Only a Tea Room brews more.'},
  observatory: {name:'Observatory',     wall:'#141c46', warm:'#9cc6ff', does:'Makes Lore, and spots invaders early.'},
  forge:       {name:'Forge',           wall:'#3a1a1a', warm:'#ff8a40', does:'Hammers out sword-staffs for the Arsenal, which fights in every battle.'},
  mirrors:     {name:'Hall of Mirrors', wall:'#34183e', warm:'#ff9ee8', does:'Turns up Odd Things.'},
  rooftop:     {name:'Broom Loft',      wall:'#173c48', warm:'#8ff6ee', does:'Brooms zip supplies between floors, so every floor works a little better for having one. Battle brooms take off from the balcony.'},
  hall:        {name:'Conjuring Hall', wall:'#2e2a18', warm:'#ffe08a', does:'Conjures minions on its own.'},
  workshop:    {name:'Tinker\'s Workshop', wall:'#2e2a22', warm:'#ffc070', does:'Gadgets for the builders, so floors go up faster. Wand-swords for the Arsenal, in between.'},
  bathhouse:   {name:'Bathhouse',       wall:'#1c3040', warm:'#a8e0ff', does:'A long soak keeps everyone in a good Mood, and colds clear up quicker. Tall towers need a cosy floor or two.'},
  armory:      {name:'Armory',          wall:'#2a2a34', warm:'#c8d0f0', does:'Keeps a little of every kind of gear, and keeps the rest in order, so the whole Arsenal counts for more against invaders.'},
  scriptorium: {name:'Scriptorium',     wall:'#2a2440', warm:'#ffe0a8', does:'Copies out old books by hand. A steady trickle of Lore.'},
  belfry:      {name:'Bell Tower',      wall:'#2a2236', warm:'#ffd36e', does:'Spots invaders early and rings the alarm. There is also a tea bell, which accounts for a little Tea.'},
  alchemy:     {name:'Alchemy Lab',     wall:'#1e2e24', warm:'#9effa8', does:'Something is always bubbling. Makes Odd Things and a little extra Mana.'},
  dormitory:   {name:'Dormitory',       wall:'#2a2238', warm:'#e0c8ff', does:'Apprentices who have slept conjure minions faster.'},
  menagerie:   {name:'Menagerie',       wall:'#2a3420', warm:'#ffe08a', does:'Strange creatures turn up Odd Things. Mischief helps.'},
  music:       {name:'Music Room',      wall:'#38203a', warm:'#ffa8d8', does:'The apprentices practise here. Every floor works a little happier anyway.'},
  tearoom:     {name:'Tea Room',        wall:'#3a2430', warm:'#ffc8a0', does:'Brews more Tea than any other floor, and throws a tea party once a day for every tower in reach. Keeps a pot of dangerously bitter tea for emergencies.'},
  // later floors: something new to build once the first ones are levelling up
  nooks:       {name:'Minion Nooks',     wall:'#2a2236', warm:'#c8b0ff', does:'Rows of round nooks. Room for 40 more minions.'},
  gameroom:    {name:'Game Room',        wall:'#22302a', warm:'#b8ff9a', does:'Knucklebones and wizard chess. Apprentices unwind here, win or lose, which keeps the tower\'s Mood up.'},
  sauna:       {name:'Sauna',            wall:'#3a2a1e', warm:'#ffb080', does:'Everyone sits very still in the heat and comes out calmer. Good for Mood.'},
  gym:         {name:'Workout Room',     wall:'#2e2a30', warm:'#ffd0a0', does:'Very small dumbbells. Everyone gets a little calmer and a little stronger.'},
  laundry:     {name:'Laundry',          wall:'#1e2e3a', warm:'#bfe6ff', does:'Clean sheets for everyone, and messes clear up a bit quicker. A rug beaten on the line long enough becomes a flying war carpet.'},
  pantry:      {name:'Pantry',           wall:'#33281c', warm:'#ffd890', does:'Tea and biscuits. Brews a little Tea, and now and then a pot of dangerously bitter tea for the Arsenal.'},
  jokeshop:    {name:'Joke Shop',        wall:'#3a1e34', warm:'#ff9ee8', does:'Whoopee cushions and custard pies. Opens new pranks in the Odd Things shop.'},
  lostfound:   {name:'Lost and Found',   wall:'#2a2a22', warm:'#e8d8a0', does:'Odd socks, and an umbrella that belongs to a goose. Turns up Odd Things.'},
  gallery:     {name:'Portrait Gallery', wall:'#2e1e2a', warm:'#ffd8a8', does:'The portraits gossip and forget nothing. Worth a little Lore.'},
  ballroom:    {name:'Ballroom',         wall:'#2a1e3a', warm:'#ffe0f0', does:'The calmest floor there is. The dancing keeps everyone\'s Mood up.'},
  hatroom:     {name:'Hat Room',         wall:'#26203a', warm:'#d8b8ff', does:'Every hat a wizard ever wore, each with a little magic left in it. Makes extra Mana, and battle hats for the Arsenal.'},
  trophy:      {name:'Trophy Room',      wall:'#2e2a1a', warm:'#ffe070', does:'A cup for every win. Old cups do as shields, so it makes a little of every kind of gear. The tower feels mighty.'},
  rookery:     {name:'Rookery',          wall:'#22232a', warm:'#c8d0e0', does:'Crows carry the letters, and your help reaches further afield.'},
  maze:        {name:'Hedge Maze',       wall:'#16301c', warm:'#9cff9a', does:'An indoor maze. Good for mischief, and for not being found.'},
};

// ---------------------------------------------------------------- camera
// The scene is drawn zoomed so it reads on a phone: about 700 units across on a narrow screen.
// inset: how much of the canvas (in CSS pixels) a control panel covers at the bottom (b) or right (r),
// so the tower and the room stay in the part you can see. B and R are the same in scene units.
export const inset = {b:0, r:0, t:0};
export function view(floor = false){
  const box = cv.getBoundingClientRect(), cssW = box.width || 1, cssH = box.height || 1, u = VW / cssW;
  let z = cssW < 500 ? 2.3 : cssW < 700 ? 2 : cssW < 1000 ? 1.4 : 1;
  // a room fills the visible height, so tall phone screens get bigger figures
  if (floor) z = Math.max(z, Math.min(3.6, (cssH - inset.b) * u / 700));
  const W = VW / z, H = cv.height * VW / cv.width / z;
  return {z, W, H, B:inset.b*u/z, R:inset.r*u/z};
}

// every mark a mess can leave on a floor (wb.floors.mess); tests/e2e/attacks.spec.js draws each one
export const MESS = ['puddle', 'stamp', 'cones', 'scrolls', 'weeds', 'notes', 'graffiti', 'goose', 'teacups', 'glitter', 'feathers', 'coffee', 'crumbs', 'sand', 'soot'];

export const crews = new Map();   // floor index -> its window figures
export function mill(floor, n){
  let crew = crews.get(floor);
  if (!crew){ crew = []; crews.set(floor, crew); }
  while (crew.length < n){
    const R = rng(floor*31 + crew.length*7 + 3), k = crew.length;
    crew.push({x:.08 + R()*.84, tx:R(), wait:R()*2, sp:.06 + R()*.12, face:R() < .5 ? -1 : 1,
      app:k % 3 === 0, look:floor + k, ph:R()*6, gait:8 + R()*6, fidget:2 + R()*3});
  }
  crew.length = n;
  return crew;
}
export function stepMill(m, dt){
  if (m.wait > 0){ m.wait -= dt; if (m.wait <= 0){ m.tx = .06 + Math.random()*.88; if (Math.random() < .3) m.tx = Math.min(.94, Math.max(.06, m.x + (Math.random() - .5)*.2)); } return; }
  const d = m.tx - m.x;
  if (Math.abs(d) < .01){ m.wait = .4 + Math.random()*(m.app ? 3.5 : 2); if (Math.random() < .35) m.face = -m.face; return; }
  m.face = d > 0 ? 1 : -1;
  m.x += Math.sign(d)*Math.min(Math.abs(d), m.sp*dt);
}
export const cam = {y:0, vy:0};
export let hits = [];   // floor hit boxes in screen (1600-wide) units, for taps
export const setHits = h => { hits = h; };
// ---------------------------------------------------------------- replays
// The last attack (or Big Bad) acted out at the foot of the tower; see js/play/pixelbattle.js.
export const follow = {name:null, id:null};   // a named apprentice the player is following on screen
export const REPLAY_SECONDS = 15;
export const replay = {r:null, kind:'attack', start:0};
// What happened in the fight, in plain words. The words say what happened (spotted early, some
// overslept, some ran home) and never name the stat behind it: players learn the links by playing.
// One big beast (r.solo) is "it"; a band is "they".
const FEAR = {might:'a good fight', wisdom:'clever magic', mending:'a good mopping-up', mischief:'being tricked'};
const odds = x => Number(x) >= 1 ? `${Number(x).toFixed(1).replace(/\.0$/, '')} to 1` : `1 to ${(1/Math.max(.01, Number(x))).toFixed(1).replace(/\.0$/, '')}`;
// the band before luck had its say: how many overslept, or how many cousins came along
function luckCount(R){
  const size = (R.mischief && R.mischief.size) || 0, luck = Number(R.luck) || 1;
  return Math.max(1, Math.round(Math.abs(size - size/luck)));
}
export function battleLines(kind, r){
  const R = r.rounds || {}, solo = !!r.solo, it = solo ? 'it' : 'they', them = solo ? 'it' : 'them', side = r.arms || 'your side';
  if (kind === 'bigbad'){
    const pct = Math.round(Math.abs((R.luck || 1) - 1)*100);
    return {
      ward: R.ward > 0 ? [`The Ward held ${R.ward}.`, `The Ward held ${R.ward}`] : null,
      fear: R.stat ? [`It feared ${FEAR[R.stat] || R.stat} most of all, and everything else helped a little.`, `It feared ${FEAR[R.stat] || R.stat}`] : null,
      luck: R.luck > 1.03 || R.luck < .97 ? [`It came ${pct}% ${R.luck > 1 ? 'bigger' : 'smaller'} than foretold.`, `It came ${pct}% ${R.luck > 1 ? 'bigger' : 'smaller'} than foretold`] : null,
    };
  }
  const w = R.wisdom, m = R.mischief, n = R.luck > 1.03 || R.luck < .97 ? luckCount(R) : 0;
  const ward = w && w.ward > 0 ? Math.round(w.ward) : 0;
  return {
    seen: w ? [`You spotted ${them} ${w.warned} minutes before ${it} arrived${ward ? `, and your Ward held ${ward}` : ''}.`,
               `Spotted ${w.warned} min ahead${ward ? ` · Ward ${ward}` : ''}`] : null,
    luck: !n ? null : solo
      ? (R.luck < 1 ? ['It had a very big lunch first, and arrived sleepy.', 'It arrived sleepy'] : ['It got out of the wrong side of the nest this morning.', 'It is in a foul mood'])
      : (R.luck < 1 ? [`${n} of them overslept and missed it.`, `${n} overslept`] : [`They brought ${n} cousins along.`, `${n} cousins tagged along`]),
    scared: !m ? null : solo
      ? (m.scared > 0 ? [`It got rattled, and fought at ${Math.max(1, 100 - Math.round(m.scared/Math.max(1, m.size)*100))}% of its fury.`, 'It is rattled'] : ['It was not the least bit spooked.', 'It is not spooked'])
      : (m.scared > 0 ? [`${m.scared} of the ${m.size} lost their nerve and ran home.`, `${m.scared} of ${m.size} ran home`] : ['Nobody ran home this time.', 'Nobody ran home']),
    // what the gear did (Arsenal part 2): Ward from wand-swords and bitter tea, carpets carrying some off, hats taking knocks
    gear: !R.gear ? [] : [
      R.gear.ward > 0 && `The wand-swords and bitter tea added ${R.gear.ward} to the Ward.`,
      R.gear.carried > 0 && (solo ? 'A flying war carpet took it for a short, confusing ride.' : `${R.gear.carried} of them were carried off on flying war carpets.`),
      R.gear.guard > 0 && 'The battle hats took some of the knocks.',
      R.gear.poured && (solo ? 'It sniffed the bitter tea and lost a little of its nerve.' : 'The bitter tea did its work: a few of them took one sip and went home.')].filter(Boolean),
    fight: R.might ? [Number(R.might.odds) >= 1 ? `When it came to it, ${side} outmatched ${them} ${odds(R.might.odds)}.` : `When it came to it, ${it} outmatched ${side} ${odds(1/Number(R.might.odds))}.`,
                      `Odds ${odds(R.might.odds)}`] : null,
  };
}
// one beat per round of the fight, in words above the ground, timed to what the replay shows
export function replayBeats(kind, r){
  const L = battleLines(kind, r), out = [];
  if (kind === 'bigbad'){
    if (L.ward) out.push([0.04, .3, L.ward[1]]);
    if (L.fear) out.push([.3, .55, L.fear[1]]);
    if (L.luck) out.push([.55, .75, L.luck[1]]);
  } else {
    if (L.seen) out.push([0.03, .2, L.seen[1]]);
    if (L.scared) out.push([.2, .38, L.scared[1]]);
    if (L.luck) out.push([.38, .5, L.luck[1]]);
    if (L.fight) out.push([.5, .72, L.fight[1]]);
  }
  if (r.mess_hours) out.push([.86, 1.01, `Mess fades a level every ${Math.round(r.mess_hours)} h`]);
  return out;
}
// ---------------------------------------------------------------- one floor, up close
// Minions are helpers, not vermin: on every floor each one has a job. Jobs are either
//   carry: fetch an item from one spot and bring it to another, then go back for more
//   work:  stand at a station and do something (stir, hammer, pump, sweep, polish, channel...)
// Spots are fractions of the room's width, so the room works at any screen size.
export const JOBS = {
  hearth:      [{carry:'log', from:.9, to:.3}, {work:'stir', at:.16}, {work:'sweep', at:.6, span:.35}, {work:'fan', at:.34}, {carry:'log', from:.88, to:.3}, {work:'sweep', at:.45, span:.3}],
  kitchen:     [{work:'stir', at:.2}, {work:'chop', at:.55}, {carry:'plate', from:.55, to:.88}, {work:'stir', at:.26}, {carry:'plate', from:.55, to:.88}, {work:'sweep', at:.7, span:.25}, {work:'chop', at:.6}],
  library:     [{carry:'book', from:.12, to:.47}, {carry:'book', from:.47, to:.82}, {work:'dust', at:.12}, {work:'dust', at:.82}, {carry:'book', from:.82, to:.47}, {work:'read', at:.47}],
  garden:      [{work:'water', at:.2}, {work:'water', at:.5}, {work:'water', at:.8}, {carry:'pot', from:.05, to:.35}, {work:'weed', at:.65}, {carry:'pot', from:.95, to:.6}],
  observatory: [{work:'crank', at:.66}, {carry:'chart', from:.3, to:.75}, {work:'read', at:.3}, {work:'polish', at:.82}, {carry:'chart', from:.75, to:.3}],
  forge:       [{work:'pump', at:.1}, {work:'hammer', at:.45}, {carry:'ingot', from:.25, to:.45}, {work:'hammer', at:.5}, {carry:'blade', from:.45, to:.85}, {work:'pump', at:.15}, {work:'quench', at:.68}],
  mirrors:     [{work:'polish', at:.1}, {work:'polish', at:.3}, {work:'polish', at:.5}, {work:'polish', at:.7}, {work:'polish', at:.9}, {carry:'bucket', from:.05, to:.6}],
  rooftop:     [{work:'polish', at:.2}, {carry:'jar', from:.12, to:.8}, {work:'sweep', at:.45, span:.4}, {work:'polish', at:.3}, {carry:'plate', from:.85, to:.5}, {work:'polish', at:.78}],
  hall:        [{work:'channel', at:.38}, {work:'channel', at:.62}, {work:'crank', at:.8}, {carry:'candle', from:.12, to:.44}, {work:'channel', at:.5}, {carry:'chalk', from:.12, to:.56}],
  workshop:    [{work:'hammer', at:.42}, {work:'crank', at:.72}, {carry:'gear', from:.9, to:.45}, {work:'chop', at:.55}, {carry:'log', from:.08, to:.4}, {work:'sweep', at:.6, span:.3}],
  bathhouse:   [{work:'scrub', at:.38}, {carry:'towel', from:.1, to:.86}, {carry:'bucket', from:.92, to:.5}, {work:'scrub', at:.54}, {work:'fan', at:.24}],
  armory:      [{work:'polish', at:.3}, {carry:'blade', from:.14, to:.84}, {work:'polish', at:.62}, {work:'sweep', at:.5, span:.3}, {carry:'blade', from:.86, to:.16}],
  scriptorium: [{work:'write', at:.3}, {work:'write', at:.6}, {carry:'book', from:.9, to:.3}, {carry:'candle', from:.08, to:.6}, {work:'read', at:.78}],
  belfry:      [{work:'ring', at:.5}, {work:'polish', at:.34}, {carry:'bucket', from:.08, to:.7}, {work:'sweep', at:.5, span:.4}],
  alchemy:     [{work:'stir', at:.28}, {carry:'flask', from:.86, to:.6}, {work:'pour', at:.6}, {carry:'jar', from:.86, to:.3}, {work:'fan', at:.2}],
  dormitory:   [{work:'fluff', at:.2}, {work:'fluff', at:.54}, {carry:'pillow', from:.92, to:.38}, {work:'sweep', at:.7, span:.25}, {carry:'candle', from:.08, to:.82}],
  menagerie:   [{carry:'bucket', from:.05, to:.38}, {work:'feed', at:.4}, {work:'feed', at:.76}, {work:'sweep', at:.58, span:.3}, {carry:'pot', from:.95, to:.72}],
  music:       [{work:'drum', at:.28}, {work:'horn', at:.56}, {work:'drum', at:.76}, {work:'dust', at:.12}, {work:'horn', at:.44}],
  tearoom:     [{work:'pour', at:.3}, {carry:'plate', from:.12, to:.62}, {work:'pour', at:.56}, {carry:'plate', from:.9, to:.36}, {work:'sweep', at:.5, span:.4}, {work:'dust', at:.86}],
  nooks:       [{work:'tuck', at:.18}, {work:'tuck', at:.5}, {work:'tuck', at:.82}, {carry:'pillow', from:.34, to:.66}, {work:'sweep', at:.5, span:.5}],
  gameroom:    [{work:'deal', at:.3}, {work:'deal', at:.66}, {carry:'plate', from:.92, to:.3}, {work:'sweep', at:.5, span:.4}, {carry:'book', from:.08, to:.66}],
  sauna:       [{work:'stoke', at:.3}, {carry:'bucket', from:.86, to:.34}, {work:'fan', at:.6}, {carry:'towel', from:.08, to:.7}, {work:'scrub', at:.7}],
  gym:         [{work:'lift', at:.25}, {work:'lift', at:.6}, {carry:'towel', from:.9, to:.25}, {work:'sweep', at:.45, span:.4}],
  laundry:     [{work:'wash', at:.3}, {carry:'towel', from:.3, to:.8}, {work:'wash', at:.36}, {carry:'towel', from:.8, to:.3}, {work:'fold', at:.8}],
  pantry:      [{carry:'jar', from:.15, to:.6}, {carry:'plate', from:.6, to:.9}, {work:'pour', at:.6}, {carry:'jar', from:.15, to:.4}, {work:'sweep', at:.5, span:.4}],
  jokeshop:    [{work:'wind', at:.3}, {carry:'plate', from:.3, to:.75}, {work:'polish', at:.75}, {work:'sweep', at:.55, span:.3}],
  lostfound:   [{carry:'gear', from:.12, to:.5}, {carry:'jar', from:.88, to:.5}, {work:'sort', at:.5}, {carry:'book', from:.5, to:.12}, {work:'sweep', at:.7, span:.3}],
  gallery:     [{work:'dust', at:.2}, {work:'dust', at:.5}, {work:'dust', at:.8}, {carry:'bucket', from:.05, to:.65}],
  ballroom:    [{work:'drum', at:.15}, {work:'horn', at:.3}, {work:'sweep', at:.55, span:.6}, {work:'sweep', at:.7, span:.5}, {work:'polish', at:.88}],
  hatroom:     [{work:'brush', at:.2}, {work:'brush', at:.52}, {carry:'towel', from:.86, to:.2}, {work:'brush', at:.84}],
  trophy:      [{work:'shine', at:.22}, {work:'shine', at:.5}, {work:'shine', at:.78}, {carry:'bucket', from:.04, to:.5}],
  rookery:     [{work:'feed', at:.28}, {carry:'chart', from:.28, to:.78}, {work:'feed', at:.56}, {work:'sort', at:.78}, {work:'sweep', at:.5, span:.4}],
  maze:        [{work:'trim', at:.2}, {work:'trim', at:.5}, {work:'trim', at:.8}, {work:'water', at:.35}, {carry:'pot', from:.05, to:.65}],
};
const SHOWN = 12;
const PACE = {calm:.85, fine:1, jittery:1.35, frazzled:1.8};   // how fast figures move, by the Tea   // minions drawn per floor; the rest are counted on a badge
let agents = [], agentKey = '';
// Who is on this floor right now: the server's daily routine says where each apprentice is
// (at work, at a meal, asleep, off doing something fun). Older answers without it fall back to
// everyone standing on their own floor.
export function hereNow(tw, f){
  // visitors from other towers are here too, on the floor they are spending the evening on
  const all = [...(tw.apprentices || []).filter(a => !a.away), ...(tw.visitors || [])];
  if (all.some(a => a.at != null)) return all.filter(a => a.at === f.idx);
  return all.filter((_, i) => i % tw.floors.length === tw.floors.indexOf(f));
}
function setupAgents(tw, f, W){
  const named = hereNow(tw, f);
  const mins = Math.max(0, Math.round(f.staff || 0) - named.length);
  const jobs = JOBS[f.kind] || JOBS.hearth;
  const R = rng((tw.id || 'x').split('').reduce((h, ch) => h*31 + ch.charCodeAt(0) | 0, 7) + f.idx*97);
  agents = [];
  for (const [i, nm] of named.entries()){
    // sleepers lie still in a row at the back; everyone else strolls about
    // on a stretch of floor of their own, so nobody stands on anybody and the names stay readable
    const asleep = nm.what === 'sleep' || nm.what === 'rest';
    agents.push({x:80 + (i + .5 + (R() - .5)*.3)/named.length*(W - 160), tx:0, lane:[80 + i/named.length*(W - 160), 80 + (i + 1)/named.length*(W - 160)], wait:asleep ? Infinity : R()*3, sp:40 + R()*50, named:nm.name, id:nm.id, quirk:nm.quirk, dir:1,
      bob:R()*6, back:true, what:nm.what || 'work', asleep, z:R()*6});
  }
  const n = Math.min(cv.getBoundingClientRect().width < 500 ? 8 : SHOWN, mins);   // a phone's room holds fewer before they hide the work
  for (let i = 0; i < n; i++){
    const job = jobs[i % jobs.length], lap = Math.floor(i / jobs.length);
    // a second minion on the same job stands a little to one side, never on top
    const off = (lap % 2 ? 1 : -1) * Math.ceil(lap / 2) * 46;
    agents.push({minion:true, kind:f.kind, job, off, phase:'go', x:(job.carry ? job.from : job.at)*W + off, wait:R()*1.5, sp:90 + R()*50,
      dir:R() < .5 ? -1 : 1, tint:Math.floor(R()*5), bob:R()*6, back:lap % 2 === 1, t0:R()*10});
  }
  return mins - n;
}
// step a minion through its job
function stepMinion(a, dt, W){
  const j = a.job;
  if (a.wait > 0){ a.wait -= dt; return false; }
  let target;
  if (j.carry) target = (a.phase === 'go' ? j.to : j.from)*W + a.off*.4;
  else if (j.span){ if (!a.tx) a.tx = (j.at + (Math.random() - .5)*j.span)*W; target = a.tx; }
  else target = j.at*W + a.off;
  const d = target - a.x, step = a.sp*dt*(j.work === 'sweep' ? .35 : 1);
  if (Math.abs(d) <= step){
    a.x = target;
    if (j.carry){ a.phase = a.phase === 'go' ? 'back' : 'go'; a.wait = .5 + Math.random()*.6; }
    else if (j.span){ a.tx = 0; a.wait = .2; }
    return !j.carry && !j.span;   // standing at a work station
  }
  a.x += Math.sign(d)*step; a.dir = Math.sign(d);
  return j.work === 'sweep';
}
// Who is in a room and what they are doing, stepped on by dt: apprentices stroll, minions work their
// jobs (a.atWork, a.moving). Shared by the old drawing and the pixel art floor (js/play/pixelfloor.js).
export function floorScene(tw, idx, W, dt){
  const f = (tw.floors || []).find(q => q.idx === idx) || tw.floors[0];
  const key = `${tw.id}:${f.idx}:${Math.round(f.staff)}:${hereNow(tw, f).map(a => `${a.id}${a.what || ''}`).join(',')}:${Math.round(W)}`;
  if (key !== agentKey){ agents.extra = 0; agents.extra = setupAgents(tw, f, W); agentKey = key; }
  // the Tea sets the pace: calm towers stroll, jittery ones scurry, frazzled ones dart about
  const mood = (tw.teacup && tw.teacup.mood) || 'fine', pace = PACE[mood] || 1;
  dt *= pace;
  for (const a of agents){
    if (a.minion){ a.atWork = reduce ? false : stepMinion(a, dt, W); a.moving = a.wait <= 0 && !a.atWork && !reduce; continue; }
    a.moving = a.wait <= 0 && !reduce;
    if (a.wait > 0){ a.wait -= dt; continue; }
    if (!a.tx) a.tx = a.lane[0] + 20 + Math.random()*Math.max(1, a.lane[1] - a.lane[0] - 40);
    const d = a.tx - a.x, step = a.sp*dt;
    if (Math.abs(d) <= step){ a.x = a.tx; a.tx = 0; a.wait = 1.5 + Math.random()*4; } else { a.x += Math.sign(d)*step; a.dir = Math.sign(d); }
  }
  return {f, agents, extra:agents.extra || 0, mood, dt};
}
