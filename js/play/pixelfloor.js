// One floor in pixel art (?art=pixel): a cutaway room in the floor's own material, furniture for
// each job (cauldron, anvil, bookshelf, bellows...), minions working those jobs and carrying things,
// apprentices strolling with their names over them, messes on the floor, Tea setting the pace.
// Who goes where comes from floorScene() in towerart.js, the same as the old art.
import { drawRoom } from '../roomart.js';
import { drawMinion, drawApprentice, apprenticeLook, dress, hash } from '../figures.js';
import { floorScene, JOBS, KINDS, inset, view, follow } from '../towerart.js';
import { S, frame, sky } from './state.js';
import { tint, sprite } from '../pixel.js';
import { step } from '../daylight.js';
import { drift } from '../seasons.js';

// the furniture each kind of work happens at; some floors use their own piece for a job
const AT = {stir:'cauldron', chop:'table', hammer:'anvil', pump:'bellows', dust:'bookshelf', read:'lectern', water:'planter', weed:'planter',
  crank:'telescope', polish:'mirror', fan:'fireplace', kite:'vane', vane:'vane', scrub:'bathtub', write:'desk', ring:'bell', pour:'teapot_table',
  fluff:'bed', feed:'cage', drum:'drum', horn:'stand', channel:'crystal', quench:'barrel',
  tuck:'cubbies', deal:'gametable', stoke:'stove', lift:'weights', wash:'washtub', fold:'table', wind:'jokebox', sort:'crate',
  brush:'hatstand', shine:'trophy', trim:'hedge'};
const KIND_AT = {armory:{polish:'rack'}, belfry:{polish:'bell'}, observatory:{polish:'orrery'}, hall:{crank:'orrery'}, workshop:{crank:'orrery'}, alchemy:{pour:'shelf'},
  pantry:{pour:'barrel'}, jokeshop:{polish:'mirror'}, gallery:{dust:'portrait'}, ballroom:{polish:'mirror'}, rookery:{feed:'perch', sort:'desk'}, sauna:{scrub:'barrel'}, maze:{water:'planter'}};
// where carried things come from and go to
const STORE = {log:'logs', plate:'table', book:'bookshelf', pot:'planter', chart:'desk', ingot:'crate', blade:'rack', bucket:'barrel', jar:'shelf',
  chalk:'crate', gear:'crate', towel:'rack', flask:'shelf', pillow:'bed'};
// some floors keep things in their own place
const KIND_STORE = {nooks:{pillow:'cubbies'}, pantry:{jar:'shelf', plate:'table'}, jokeshop:{plate:'jokebox'}, rookery:{chart:'perch'}};
// what each floor's apprentices tend to hold
const LEANS = new Set(['library', 'scriptorium', 'alchemy', 'workshop', 'kitchen', 'pantry', 'hatroom', 'laundry']), LIFTS = new Set(['gym', 'ballroom', 'belfry', 'music']);
export function poseFor(what, kind, t){
  if (what === 'meal' || what === 'break') return 'sit';
  if (LIFTS.has(kind)) return Math.sin(t*3) > 0 ? 'up' : null;
  return what === 'work' && LEANS.has(kind) ? 'lean' : null;
}
const PROP = {kitchen:'ladle', library:'book', garden:'watering', observatory:'telescope', forge:'hammer', scriptorium:'quill', workshop:'hammer',
  tearoom:'cup', alchemy:'pot', menagerie:'basket', bathhouse:'broom', dormitory:'broom', hearth:'broom',
  nooks:'broom', sauna:'broom', laundry:'broom', pantry:'ladle', gallery:'quill', rookery:'basket', maze:'watering', lostfound:'basket'};
// the furniture of a floor kind: [{x (0-1 across the room), sprite}], one per station, no two on top of each other
export function stations(kind){
  const out = [], put = (x, s) => { if (s && !out.some(o => Math.abs(o.x - x) < .1)) out.push({x, s}); };
  for (const j of JOBS[kind] || JOBS.hearth){
    if (j.work && j.work !== 'sweep') put(j.at, (KIND_AT[kind] || {})[j.work] || AT[j.work]);
    if (j.carry){ const st = (KIND_STORE[kind] || {})[j.carry] || STORE[j.carry]; put(j.from, st); put(j.to, st); }
  }
  return out.sort((a, b) => a.x - b.x);
}

// a set's furniture (js/roomset.js): the still pieces go into the cached room, with a soft shadow on
// the floor; the front ones are drawn over the people
function setPieces(L, Rm, front){
  L.x.save(); if (!front){ L.x.beginPath(); L.x.rect(5, 4, L.w - 10, L.h); L.x.clip(); }   // nothing hangs over the posts
  for (const s of Rm.props || []){
    if (s.fire || !!s.front !== front) continue;
    const q = sprite(s.s); if (!q) continue;
    if (s.hang != null) L.rect(s.x, s.hang, 1, s.y - s.hang + 1, '#8a7650');
    if (q.ay > 0 && s.y > L.h*.62){ L.x.fillStyle = 'rgba(16,8,26,.34)'; L.x.beginPath(); L.x.ellipse(s.x + 3, s.y, q.w*.52, front ? 4 : 5, 0, 0, 7); L.x.fill(); }
    L.spr(s.s, s.x, s.y);
  }
  L.x.restore();
}

let room = null, roomKey = '', roomCanvas = null;
function roomPicture(tw, f, w, h, floorY, D){
  const key = `${tw.id}|${f.idx}|${f.kind}|${w}x${h}|${floorY}|${step(D.m)}|${D.turn.id}`;
  if (key !== roomKey){
    room = drawRoom(f.kind, w, h, floorY, hash(`${tw.id}:${f.idx}`), D);
    if (roomCanvas) roomCanvas.width = 0;   // a new one every ten game minutes: hand the old one's memory back now
    roomCanvas = document.createElement('canvas'); roomCanvas.width = w; roomCanvas.height = h;
    roomCanvas.getContext('2d').putImageData(new ImageData(room.pix.d, w, h), 0, 0);
    roomKey = key;
  }
  return {room, canvas:roomCanvas};
}

// a floor is a close-up: art pixels twice the usual size (about 3 CSS px), unless the room is very short
export function floorZoom(){
  const r = frame.getBoundingClientRect();
  return (r.height || 600) - inset.b < 260 ? 1 : 2;
}

// where each named apprentice is drawn, in CSS px from the frame's top left, so a tap can open their card
export let floorPeople = [];
// the "nobody works here yet" sign, when it is up: a tap on it opens the Minions part of the panel
let floorEmpty = null;
export const signAt = (x, y) => !!floorEmpty && Math.abs(x - floorEmpty.x) < floorEmpty.w/2 && Math.abs(y - floorEmpty.y + 4) < floorEmpty.h/2;
// the apprentice under a tap (x, y in CSS px from the frame's top left): the nearest one whose figure
// or name is within reach of a finger
export function personAt(x, y){
  let best = null, bd = Infinity;
  for (const p of floorPeople){
    if (x < p.x - p.w/2 || x > p.x + p.w/2 || y < p.top || y > p.bottom) continue;
    const d = Math.abs(x - p.x) + Math.abs(y - (p.top + p.bottom)/2)*.5;
    if (d < bd){ bd = d; best = p; }
  }
  return best;
}

const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// the season's weather, seen through the window: specks only where the room picture is open to the
// sky and no furniture stands in front (worked out once for each picture of the room)
let gap = null, gapOf = null;
function weather(P, Rm, canvas, t, D){
  if (!Rm.air || !Rm.air.length) return 0;
  if (gapOf !== canvas){
    gapOf = canvas; const w = canvas.width, h = canvas.height, bare = canvas.getContext('2d').getImageData(0, 0, w, h).data, dressed = P.static.x.getImageData(0, 0, w, h).data;
    const open = new Set(Rm.air.filter(i => bare[i*4] === dressed[i*4] && bare[i*4 + 1] === dressed[i*4 + 1] && bare[i*4 + 2] === dressed[i*4 + 2])); let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (const i of open){ const x = i % w, y = i/w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    gap = {open, w, x0, y0, x1, y1};
  }
  if (!gap.open.size) return 0;
  let n = 0;
  drift(D.turn, gap.x1 - gap.x0 + 1, gap.y1 - gap.y0 + 1, t*.7, D.stars, (x, y, w, h, c) => { const X = gap.x0 + Math.round(x), Y = gap.y0 + Math.round(y); if (gap.open.has(Y*gap.w + X)){ P.layer.rect(X, Y, 1, 1, c); n++; } }, undefined, 4);
  return n;
}
export function drawPixelFloor(P, t, dt, tw, idx){
  const toArt = P.scale/P.k, box = frame.getBoundingClientRect();
  const freeW = Math.max(60, Math.floor(((box.width || 1) - inset.r)/toArt)), freeH = Math.max(60, Math.floor(((box.height || 1) - inset.b)/toArt));
  // figures move in the old scene's units; map them across this room
  const {W:Wf, R:Ri} = view(true), W = Wf - Ri;
  // tidying: the minions go on fast-forward and the mess fades as they mop
  const T = S.tidying && S.tidying.idx === idx ? S.tidying : null, prog = T ? Math.min(1, (performance.now() - T.at)/T.ms) : 0;
  if (T){ dt *= 8; t *= 4; }
  const {f, agents, extra} = floorScene(tw, idx, W, dt);
  const floorY = Math.round(freeH*(freeH > 160 ? .7 : .66)), sx = freeW/W;
  const D = sky(), {room: Rm, canvas} = roomPicture(tw, f, freeW, freeH, floorY, D);
  // the room is the static layer, so bloom picks up its lit window and sconces
  P.static.cached(roomKey, L => { L.rect(0, 0, L.w, L.h, '#0b0920'); L.x.drawImage(canvas, 0, 0); setPieces(L, Rm, false); });
  P.layer.blit(P.static);
  const passing = weather(P, Rm, canvas, t, D);
  const K = KINDS[f.kind] || KINDS.hearth, warm = rgb(K.warm);
  P.lights.push(...Rm.lights.map(l => ({...l, a:l.a*(l.fire ? 1 + .14*Math.sin(t*9 + l.x) + .08*Math.sin(t*23) : 1) + (Rm.props ? 0 : .05*Math.sin(t*5 + l.x))})));
  if (!Rm.props) P.lights.push({x:freeW/2, y:floorY - 10, r:freeW*.45, col:warm, a:.14 + .02*Math.sin(t*2)});
  // furniture along the back wall
  for (const s of Rm.props || []) if (s.fire) P.layer.spr(`${s.s}_${Math.floor(t*7) % 3}`, s.x, s.y);
  for (const s of Rm.props ? [] : stations(f.kind)){
    const x = Math.round(6 + s.x*(freeW - 12));
    P.layer.spr(`st_${s.s}`, x, floorY + 4);
    if (s.s === 'fireplace' || s.s === 'cauldron' || s.s === 'bellows') P.lights.push({x, y:floorY - 4, r:20, col:[255, 140, 60], a:.35 + .1*Math.sin(t*9 + x)});
    if (s.s === 'crystal') P.lights.push({x, y:floorY - 8, r:18, col:[200, 150, 255], a:.4 + .1*Math.sin(t*3)});
  }
  // messes
  const spots = f.mess ? [.14, .9, .38, .64, .26, .78].slice(0, (f.mess_level || 1)*2) : [];
  if (f.mess){
    const lv = f.mess_level || 1;
    for (const [k, x] of spots.entries()) P.layer.spr(`mess_${f.mess}_${k % 2}`, Math.round(x*freeW), floorY + 16 + (k % 3)*9, {alpha:1 - prog, flip:k % 4 > 1});
    if (lv >= 3) P.layer.rect(0, 0, P.w, P.h, `rgba(20,10,30,${.3*(1 - prog)})`);
    // sparkles where the mops have been
    if (T) for (const [k, x] of spots.entries()) P.lights.push({x:Math.round(x*freeW), y:floorY + 12 + (k % 3)*9, r:12, col:[255, 240, 200], a:.5*prog*(.6 + .4*Math.sin(t*9 + k))});
  }
  // the people: back row first
  let nth = 0; for (const a of agents) if (a.minion) a.lane3 = [0, 1, 2, 1, 0, 2][nth++ % 6]*(freeH - floorY > 50 ? 1 : 0) + (freeH - floorY > 50 ? 0 : a.back ? 0 : 1);
  const sorted = [...agents].sort((a, b) => (a.minion ? a.lane3 : .1) - (b.minion ? b.lane3 : .1));
  const labels = [], zs = [], people = [], worn = [];
  for (const a of sorted){
    let x = Math.round(a.x*sx); const y = floorY + (a.minion ? [10, 24, 38][a.lane3 || 0] : 12);   // three depths, so nobody hides the work or the furniture
    if (a.minion && T && spots.length){
      // every minion rushes to a pile and scrubs at it, a blur of little hops and dust
      const h = hash(`${a.t0}`), sp = spots[h % spots.length]*freeW;
      x = Math.round(sp + Math.sin(t*6 + h)*8);
      drawMinion(P.layer, h % 5, x, y - Math.round(Math.abs(Math.sin(t*8 + h))*4), {frame:Math.floor(t*6 + h) % 3, flip:Math.cos(t*6 + h) < 0});
      if ((h + Math.floor(t*4)) % 3 === 0) P.layer.rect(x + (h % 2 ? 5 : -7), y - 2, 2, 2, 'rgba(255,255,255,.7)');
      continue;
    }
    if (a.minion){
      const hop = a.moving ? Math.round(Math.abs(Math.sin((t + a.t0)*14))*3) : a.atWork ? Math.round(Math.abs(Math.sin((t + a.t0)*6))) : 0;
      const face = a.atWork && a.job.at != null ? (a.job.at*W - a.x >= 0) : a.dir > 0;
      drawMinion(P.layer, hash(`${a.t0}`) % 5, x, y - hop, {frame:Math.floor((t + a.t0)*6) % 3, flip:!face});
      if (a.job.carry && a.phase === 'go' && a.wait <= 0) P.layer.spr(`carry_${a.job.carry}`, x, y - hop - 14);
      else if (a.atWork && Math.sin((t + a.t0)*6) > .9) P.lights.push({x:x + (face ? 6 : -6), y:y - 8, r:6, col:warm, a:.5});
      continue;
    }
    const followed = follow.name && a.named === follow.name;
    const fr = a.moving ? Math.floor(t*8 + a.bob) % 4 : 0;
    // what they hold: their tools at work, a cup at meals and tea breaks, nothing in their free time
    const prop = a.what === 'work' ? PROP[f.kind] || null : a.what === 'meal' || a.what === 'break' ? 'cup' : null;
    // and how they hold themselves once they stop: seated for a meal or a cup of tea, bent over the finer work,
    // arms up where there is dancing or lifting to do
    const pose = a.moving || a.asleep ? null : poseFor(a.what, f.kind, t + a.bob), busy = a.what === 'work' && !a.moving;
    const look = dress(apprenticeLook(a.named), a.named, D.turn); if (!a.asleep) worn.push(...look.wear || []);
    drawApprentice(P.layer, look, x, y, {frame:fr, prop:pose === 'up' ? null : prop, pose, swing:busy && Math.sin(t*5 + a.bob) > .2, flip:a.dir < 0, asleep:a.asleep, breath:Math.sin(t*1.6 + a.z) > .3});
    if (a.asleep){
      // a dim blue night-light and a few drifting z's
      P.lights.push({x, y:y - 14, r:16, col:[140, 160, 255], a:.25});
      zs.push({x, y:y - 32, ph:t*.6 + a.z});
    }
    if (followed) P.lights.push({x, y:y - 16, r:26, col:[255, 211, 110], a:.4 + .1*Math.sin(t*4)});
    labels.push({x:x*toArt, y:(y - (a.asleep ? 38 : 42))*toArt, name:a.named, followed, asleep:a.asleep});
    // the figure and the name over it, at least a fingertip wide and tall
    const top = (y - 44)*toArt, bottom = Math.max((y + 2)*toArt, top + 48);
    people.push({id:a.id, name:a.named, x:x*toArt, w:Math.max(20*toArt, 44), top, bottom});
  }
  setPieces(P.layer, Rm, true);
  floorPeople = people;
  if (extra > 0) labels.push({x:(freeW - 4)*toArt, y:(floorY + 30)*toArt, name:`+${extra} more at work`, more:true});
  for (const z of zs) for (let k = 0; k < 3; k++){
    const p = (z.ph + k/3) % 1;
    labels.push({x:(z.x + 4 + p*10)*toArt, y:(z.y - p*16)*toArt, name:'z', zz:true, a:1 - p});
  }
  if (!agents.length) labels.push({x:freeW/2*toArt, y:(floorY + 28)*toArt, name:'Nobody works here yet. Conjure more minions ›', empty:true});
  floorEmpty = agents.length ? null : {x:freeW/2*toArt, y:(floorY + 28)*toArt, w:330, h:44};
  P.post.push((c, ps) => {
    const kk = ps/toArt; c.save(); c.setTransform(kk, 0, 0, kk, 0, 0); c.lineWidth = 3; c.strokeStyle = 'rgba(8,6,24,.85)';
    for (const L of labels){
      if (L.zz){ c.globalAlpha = L.a; c.font = '800 13px "Alegreya Sans", sans-serif'; c.fillStyle = '#c8d4ff'; c.textAlign = 'center'; c.strokeText('z', L.x, L.y); c.fillText('z', L.x, L.y); c.globalAlpha = 1; continue; }
      c.textAlign = L.more ? 'right' : 'center';
      c.font = L.more ? '700 15px Almendra, serif' : L.empty ? '700 15px "Alegreya Sans", sans-serif' : L.followed ? '800 14px "Alegreya Sans", sans-serif' : '700 12px "Alegreya Sans", sans-serif';
      c.fillStyle = L.followed || L.more ? '#ffd36e' : L.empty ? '#ffd36e' : '#ffe9a8';
      if (L.empty){ const w = c.measureText(L.name).width + 28; c.save(); c.fillStyle = 'rgba(20,22,66,.95)'; c.strokeStyle = '#c9a24a'; c.lineWidth = 2; c.beginPath(); c.roundRect(L.x - w/2, L.y - 21, w, 34, 17); c.fill(); c.stroke(); c.fillStyle = '#ffd36e'; c.fillText(L.name, L.x, L.y); c.restore(); continue; }
      const s = L.followed ? `▼ ${L.name}` : L.name;
      c.strokeText(s, L.x, L.y); c.fillText(s, L.x, L.y);
    }
    c.restore();
  });
  // the time of day reaches inside more softly than out on the meadow
  const inside = D.tint.map(v => Math.round(255 - (255 - v)*.5));
  tint(P.layer, inside);
  P.vignette = Math.max(.4, D.vignette);
  // for tests: where the followed apprentice is, in CSS pixels from the frame's left
  window.wbFloorView = {kind:f.kind, worn, passing, open:gapOf === canvas ? gap.open.size : 0, sky:{phase:D.phase, m:D.m, tint:inside}, followed:labels.find(l => l.followed) || null, width:freeW*toArt, agents:agents.length, empty:floorEmpty, set:!!Rm.props, mess:f.mess || null, tidying:!!T,
    named:agents.filter(a => !a.minion).map(a => ({name:a.named, what:a.what, asleep:a.asleep})), people};
}
