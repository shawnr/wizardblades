// The living tower: a whole-tower view and a single-floor view, with apprentices
// walking about and their conjured minions scurrying around them. What you see is acted out from the real numbers the server
// sends (floors, staff per floor, named apprentices); it costs the server nothing.
// Cheap on phones: each figure is drawn once into a small image and then stamped,
// only what is on screen moves, and there are never more than ~30 figures a floor.
import { c, cv, VW, SCH, glow, lin, hexA, reduce, rng, spawn, stepParts } from './art.js';

export const KINDS = {
  hearth:      {name:'Hearth',          wall:'#3a2140', warm:'#ffb060', does:'The heart of the tower. Makes a little Mana and Tea.'},
  kitchen:     {name:'Kitchen',         wall:'#3e2a22', warm:'#ffbf70', does:'Keeps the Tea coming, so apprentices stay cheerful.'},
  library:     {name:'Library',         wall:'#24234a', warm:'#ffd88a', does:'Makes Lore.'},
  garden:      {name:'Garden',          wall:'#1c3a2c', warm:'#c8ff9a', does:'Keeps Tea full for the whole tower.'},
  observatory: {name:'Observatory',     wall:'#141c46', warm:'#9cc6ff', does:'Makes Lore, and will spot invaders early.'},
  forge:       {name:'Forge',           wall:'#3a1a1a', warm:'#ff8a40', does:'Makes Blades, which add to Might.'},
  mirrors:     {name:'Hall of Mirrors', wall:'#34183e', warm:'#ff9ee8', does:'Turns up Odd Things.'},
  rooftop:     {name:'Rooftop',         wall:'#173c48', warm:'#8ff6ee', does:'Lifts the work of every floor a little.'},
  hall:        {name:'Conjuring Hall', wall:'#2e2a18', warm:'#ffe08a', does:'Conjures minions on its own.'},
};

// ---------------------------------------------------------------- sprites
// an apprentice: a little robe, a hat, two glowing eyes. Drawn once per colour.
const ROBES = ['#6b5a8e', '#5a6e8a', '#8a6a5a', '#5e7a5a', '#7a5a7a', '#8a7a52'];
const sprites = new Map();
function sprite(robe, hat, named){
  const key = robe + hat + named;
  if (sprites.has(key)) return sprites.get(key);
  const s = document.createElement('canvas'); s.width = 64; s.height = 96;
  const x = s.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(32, 90, 18, 4, 0, 0, 7); x.fill();
  const g = x.createLinearGradient(14, 0, 50, 0); g.addColorStop(0, robe); g.addColorStop(1, '#1a1436');
  x.fillStyle = g; x.beginPath(); x.moveTo(32, 34); x.quadraticCurveTo(50, 60, 52, 90); x.lineTo(12, 90); x.quadraticCurveTo(14, 60, 32, 34); x.fill();
  x.fillStyle = '#120e2c'; x.beginPath(); x.ellipse(32, 44, 12, 11, 0, 0, 7); x.fill();
  x.fillStyle = hat; x.beginPath(); x.moveTo(16, 38); x.quadraticCurveTo(30, 30, 48, 38); x.lineTo(36, 6); x.quadraticCurveTo(34, 2, 30, 8); x.closePath(); x.fill();
  x.fillStyle = named ? '#ffe9a8' : '#d8e8ff';
  x.shadowColor = x.fillStyle; x.shadowBlur = 6;
  x.beginPath(); x.arc(27, 46, 2.4, 0, 7); x.arc(37, 46, 2.4, 0, 7); x.fill();
  sprites.set(key, s); return s;
}

// a minion: a conjured soot sprite. A ball of dark fuzz with no fixed outline, two big
// round eyes, and thin little legs. Faces right; flip it to face left.
// Tints colour the glow and the tips of the fuzz: soot, moss, ember, frost, dusk.
export const MINION_TINTS = [['#17131f', '#7a6fb0'], ['#141c18', '#6fb08a'], ['#1e1512', '#c07a4a'], ['#131820', '#7fa8d0'], ['#1a1320', '#b07ab0']];
const minions = new Map();
export function minionSprite(tint, eye = '#fff8e6'){
  const key = tint + eye;
  if (minions.has(key)) return minions.get(key);
  const [dark, light] = MINION_TINTS[tint % MINION_TINTS.length];
  const s = document.createElement('canvas'); s.width = 64; s.height = 56;
  const x = s.getContext('2d'), R = rng(11 + tint*7);
  const cx = 31, cy = 34;
  x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(30, 52, 12, 2.5, 0, 0, 7); x.fill();
  // thin legs
  x.strokeStyle = dark; x.lineWidth = 1.6; x.lineCap = 'round';
  x.beginPath(); x.moveTo(26, 44); x.lineTo(24, 51); x.lineTo(21, 51); x.moveTo(36, 44); x.lineTo(38, 51); x.lineTo(41, 51); x.stroke();
  // a faint glow of whatever conjured it
  const h = x.createRadialGradient(cx, cy, 6, cx, cy, 24); h.addColorStop(0, hexA(light, .35)); h.addColorStop(1, hexA(light, 0));
  x.fillStyle = h; x.beginPath(); x.arc(cx, cy, 24, 0, 7); x.fill();
  // fuzz: lots of short strokes out from the middle, tips catching the tint
  for (let i = 0; i < 140; i++){
    const a = R()*Math.PI*2, r0 = 6 + R()*4, r1 = 13 + R()*7, bend = (R() - .5)*.35;
    const g = x.createLinearGradient(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0, cx + Math.cos(a + bend)*r1, cy + Math.sin(a + bend)*r1);
    g.addColorStop(0, dark); g.addColorStop(.75, dark); g.addColorStop(1, hexA(light, .7));
    x.strokeStyle = g; x.lineWidth = .9 + R()*1.3;
    x.beginPath(); x.moveTo(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0); x.lineTo(cx + Math.cos(a + bend)*r1, cy + Math.sin(a + bend)*r1); x.stroke();
  }
  x.fillStyle = dark; x.beginPath(); x.arc(cx, cy, 12, 0, 7); x.fill();
  // big round eyes, pupils looking the way it goes
  x.fillStyle = eye; x.shadowColor = hexA(light, .9); x.shadowBlur = 4;
  x.beginPath(); x.arc(33, 33, 4.2, 0, 7); x.arc(42, 33, 4.2, 0, 7); x.fill();
  x.shadowBlur = 0; x.fillStyle = '#0b0910';
  x.beginPath(); x.arc(34.6, 33.4, 1.9, 0, 7); x.arc(43.6, 33.4, 1.9, 0, 7); x.fill();
  minions.set(key, s); return s;
}

// ---------------------------------------------------------------- camera
// The scene is drawn zoomed so it reads on a phone: about 700 units across on a narrow screen.
// inset: how much of the canvas (in CSS pixels) a control panel covers at the bottom (b) or right (r),
// so the tower and the room stay in the part you can see. B and R are the same in scene units.
export const inset = {b:0, r:0};
export function view(floor = false){
  const box = cv.getBoundingClientRect(), cssW = box.width || 1, cssH = box.height || 1, u = VW / cssW;
  let z = cssW < 500 ? 2.3 : cssW < 700 ? 2 : cssW < 1000 ? 1.4 : 1;
  // a room fills the visible height, so tall phone screens get bigger figures
  if (floor) z = Math.max(z, Math.min(3.6, (cssH - inset.b) * u / 700));
  const W = VW / z, H = cv.height * VW / cv.width / z;
  return {z, W, H, B:inset.b*u/z, R:inset.r*u/z};
}

// ---------------------------------------------------------------- the whole tower
// Window figures wander: walk to a spot, stop for a bit, turn about, go somewhere else.
// Each keeps its own pace, so a floor looks busy instead of marching in step.
export const crews = new Map();   // floor index -> its window figures
function mill(floor, n){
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
function stepMill(m, dt){
  if (m.wait > 0){ m.wait -= dt; if (m.wait <= 0){ m.tx = .06 + Math.random()*.88; if (Math.random() < .3) m.tx = Math.min(.94, Math.max(.06, m.x + (Math.random() - .5)*.2)); } return; }
  const d = m.tx - m.x;
  if (Math.abs(d) < .01){ m.wait = .4 + Math.random()*(m.app ? 3.5 : 2); if (Math.random() < .35) m.face = -m.face; return; }
  m.face = d > 0 ? 1 : -1;
  m.x += Math.sign(d)*Math.min(Math.abs(d), m.sp*dt);
}
const FH = 120;  // floor height in scene units
export const cam = {y:0, vy:0};
export let hits = [];   // floor hit boxes in screen (1600-wide) units, for taps
export function drawTower(t, dt, tw, opts = {}){
  const {z, W:Wf, H:Hf, B, R:Ri} = view();
  const W = Wf - Ri, H = Hf - B;   // the part of the canvas no panel covers
  const P = SCH[tw.look.school];
  c.save(); c.scale(z, z);
  // sky and ground
  c.fillStyle = lin(0, 0, 0, Hf, ['#0c0a26', '#1d1446', '#3a2350']); c.fillRect(0, 0, Wf, Hf);
  const R = rng(7); for (let i = 0; i < 70; i++){ const x = R()*Wf, y = R()*Hf*.7, b = .4 + .6*Math.abs(Math.sin(t*.7 + i)); c.fillStyle = `rgba(255,255,255,${.5*b})`; c.fillRect(x, y, 2, 2); }
  const floors = tw.floors || [], n = floors.length;
  const ground = H - 80;
  const total = n*FH + (tw.building ? FH : 0) + 260;
  // scroll: drag or wheel moves cam.y; keep the tower on screen
  const maxUp = Math.max(0, total - (ground - 40));
  cam.y = Math.min(maxUp, Math.max(0, cam.y + cam.vy*dt)); cam.vy *= .9;
  c.translate(0, cam.y);
  c.fillStyle = lin(0, ground, 0, ground + 400, ['#1d1838', '#0c0a1e']); c.fillRect(-20, ground, Wf + 40, 400 + maxUp + B);
  c.save(); c.globalCompositeOperation = 'lighter'; c.translate(W/2, ground); c.scale(1, .18); glow(0, 0, 420, P.light, .25); c.restore();
  hits = [];
  const cx = W/2;
  let y = ground;
  floors.forEach((f, i) => {
    const K = KINDS[f.kind] || KINDS.hearth;
    const w = Math.min(300, W*.42) - Math.min(60, i*3) + (i % 2 ? -8 : 6), top = y - FH, lean = (i % 3 - 1)*6;
    const x0 = cx - w/2 + lean;
    // walls
    c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + 8, top); c.lineTo(x0 + w - 8, top); c.lineTo(x0 + w, y); c.closePath();
    c.fillStyle = lin(x0, 0, x0 + w, 0, ['#3b3168', '#2a2250', '#1a1436']); c.fill();
    // the window strip: you can see in
    const wx = x0 + 22, ww = w - 44, wy = top + 22, wh = FH - 40;
    const busy = Math.min(1, (f.staff || 0) / 8);
    c.fillStyle = K.wall; c.fillRect(wx, wy, ww, wh);
    c.save(); c.beginPath(); c.rect(wx, wy, ww, wh); c.clip();
    c.globalCompositeOperation = 'lighter'; glow(wx + ww/2, wy + wh*.6, ww*.6, K.warm, .18 + .3*busy + .04*Math.sin(t*3 + i));
    c.globalCompositeOperation = 'source-over';
    // a few figures mill about behind the window, each on its own errand
    const shown = Math.min(7, Math.ceil(f.staff || 0));
    const crew = mill(i, shown);
    for (const m of crew){
      stepMill(m, dt);
      const fx = wx + m.x*ww, bob = m.wait > 0 ? Math.abs(Math.sin(t*m.fidget + m.ph))*1.5 : Math.abs(Math.sin(t*m.gait + m.ph))*(m.app ? 1.5 : 5);
      c.save(); c.translate(fx, wy + wh - 2 - bob); c.scale(m.face, 1);
      if (m.app) c.drawImage(sprite(ROBES[m.look % ROBES.length], hexA(K.warm, .9), false), -15, -45, 30, 45);
      else c.drawImage(minionSprite(m.look), -13, -23, 26, 23);
      c.restore();
    }
    c.restore();
    c.strokeStyle = '#120e2c'; c.lineWidth = 4; c.strokeRect(wx, wy, ww, wh);
    for (let m = 1; m < 3; m++){ c.beginPath(); c.moveTo(wx + ww*m/3, wy); c.lineTo(wx + ww*m/3, wy + wh); c.stroke(); }
    c.fillStyle = '#120e2c'; c.fillRect(x0 - 6, top - 6, w + 12, 10);
    // label
    c.font = '700 20px Cinzel, serif'; c.textAlign = 'left'; c.fillStyle = 'rgba(240,232,255,.9)';
    const lx = x0 + w + 14; c.fillText(K.name, lx, top + FH/2, W - lx - 6);
    c.font = '600 16px Nunito, sans-serif'; c.fillStyle = f.kind === tw.affinity ? P.light : 'rgba(200,190,240,.75)';
    c.fillText(`${Math.round(f.staff || 0)} at work${f.kind === tw.affinity ? ' · ✦' : ''}`, lx, top + FH/2 + 22, W - lx - 6);
    hits.push({idx:f.idx, x:x0*z, y:(top + cam.y)*z, w:w*z, h:FH*z});
    y = top - 6;
  });
  // a floor going up: scaffolding and a progress glow
  if (tw.building){
    const b = tw.building, top = y - FH, k = Math.min(1, b.done / b.need);
    c.strokeStyle = '#6b5236'; c.lineWidth = 6; c.lineCap = 'round';
    const bw = Math.min(140, W*.2);
    for (const px of [cx - bw, cx - bw/3, cx + bw/3, cx + bw]){ c.beginPath(); c.moveTo(px, y); c.lineTo(px, top); c.stroke(); }
    c.beginPath(); c.moveTo(cx - bw - 10, top + 10); c.lineTo(cx + bw + 10, top + 10); c.stroke();
    c.fillStyle = lin(cx - bw, 0, cx + bw, 0, ['#3b3168', '#2a2250']); c.fillRect(cx - bw, y - FH*k, bw*2, FH*k);
    c.save(); c.globalCompositeOperation = 'lighter'; glow(cx, y - FH*k, 120, '#ffb060', .3); c.restore();
    // idle minions haul stones up the scaffold
    const haul = Math.min(8, Math.ceil((tw.rates || {}).idle || 0));
    for (let m = 0; m < haul; m++){
      const ph = (t*.35 + m/haul) % 1, side = m % 2 ? 1 : -1, px = cx + side*bw*(1 - ph*.3), py = y - FH*k*ph;
      c.save(); c.translate(px, py - 20); if (side > 0) c.scale(-1, 1); c.drawImage(minionSprite(m), -13, -12, 26, 23); c.restore();
    }
    if (!reduce && Math.random() < .15) spawn({x:cx + (Math.random() - .5)*bw*1.8, y:y - FH*k, vx:(Math.random() - .5)*40, vy:-40, life:1.2, r:2, col:'#ffcf7a'});
    c.font = '700 20px Cinzel, serif'; c.textAlign = 'left'; c.fillStyle = '#ffd36e';
    c.fillText(`${(KINDS[b.kind] || {}).name || b.kind} ↑`, cx + Math.min(160, W*.22), top + FH/2, W - cx - Math.min(166, W*.23));
    c.font = '600 16px Nunito, sans-serif'; c.fillStyle = 'rgba(255,211,110,.8)'; c.fillText(`${Math.floor(k*100)}% built`, cx + Math.min(160, W*.22), top + FH/2 + 22);
    y = top - 6;
  }
  // roof in the school's colours, sized to the tower
  const rs = Math.min(1, W*.42/300); c.save(); c.translate(cx, y); c.scale(rs, rs); c.translate(-cx, -y);
  c.beginPath(); c.moveTo(cx - 150, y + 4); c.quadraticCurveTo(cx - 40, y - 120, cx + 10, y - 230); c.quadraticCurveTo(cx + 60, y - 270, cx + 96, y - 232); c.quadraticCurveTo(cx + 50, y - 232, cx + 40, y - 175); c.quadraticCurveTo(cx + 70, y - 70, cx + 150, y + 4); c.closePath();
  c.fillStyle = lin(cx - 150, 0, cx + 150, 0, [P.deep, P.mid, P.deep]); c.fill();
  const a = t*.8, ox = cx + 96 + Math.cos(a)*30, oy = y - 246 + Math.sin(a)*12;
  c.save(); c.globalCompositeOperation = 'lighter'; glow(ox, oy, 60, P.light, .5); c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(ox, oy - 14); c.lineTo(ox + 8, oy); c.lineTo(ox, oy + 14); c.lineTo(ox - 8, oy); c.fill();
  c.restore();
  stepParts(dt);
  c.restore();
  return {scrollable: maxUp > 0};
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
  rooftop:     [{work:'kite', at:.25}, {work:'kite', at:.7}, {work:'vane', at:.5}, {carry:'jar', from:.15, to:.85}],
  hall:        [{work:'channel', at:.38}, {work:'channel', at:.62}, {work:'crank', at:.8}, {carry:'candle', from:.12, to:.44}, {work:'channel', at:.5}, {carry:'chalk', from:.12, to:.56}],
};
const SHOWN = 12;   // minions drawn per floor; the rest are counted on a badge
let agents = [], agentKey = '';
function setupAgents(tw, f, W){
  const named = (tw.apprentices || []).filter((_, i) => i % tw.floors.length === tw.floors.indexOf(f));
  const mins = Math.max(0, Math.round(f.staff || 0) - named.length);
  const jobs = JOBS[f.kind] || JOBS.hearth;
  const R = rng((tw.id || 'x').split('').reduce((h, ch) => h*31 + ch.charCodeAt(0) | 0, 7) + f.idx*97);
  agents = [];
  for (const nm of named) agents.push({x:80 + R()*(W - 160), tx:0, wait:R()*3, sp:40 + R()*50, named:nm.name, quirk:nm.quirk, dir:1,
    img:sprite(ROBES[Math.floor(R()*ROBES.length)], '#ffd36e', true), s:1.15, bob:R()*6, back:true});
  const n = Math.min(SHOWN, mins);
  for (let i = 0; i < n; i++){
    const job = jobs[i % jobs.length], lap = Math.floor(i / jobs.length);
    // a second minion on the same job stands a little to one side, never on top
    const off = (lap % 2 ? 1 : -1) * Math.ceil(lap / 2) * 46;
    agents.push({minion:true, kind:f.kind, job, off, phase:'go', x:(job.carry ? job.from : job.at)*W + off, wait:R()*1.5, sp:90 + R()*50,
      dir:R() < .5 ? -1 : 1, img:minionSprite(Math.floor(R()*MINION_TINTS.length)), s:.85 + R()*.2, bob:R()*6, back:lap % 2 === 1, t0:R()*10});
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
export function drawFloor(t, dt, tw, idx){
  const {z, W:Wf, H:Hf, B, R:Ri} = view(true);
  const W = Wf - Ri, H = Hf - B;
  const f = (tw.floors || []).find(q => q.idx === idx) || tw.floors[0];
  const K = KINDS[f.kind] || KINDS.hearth;
  const floorY = H*.8;
  const key = `${tw.id}:${f.idx}:${Math.round(f.staff)}:${(tw.apprentices || []).length}:${Math.round(W)}`;
  if (key !== agentKey){ agents.extra = 0; agents.extra = setupAgents(tw, f, W); agentKey = key; }
  const extra = agents.extra || 0;
  c.save(); c.scale(z, z);
  // the room
  c.fillStyle = lin(0, 0, 0, floorY, ['#0d0a22', K.wall]); c.fillRect(0, 0, Wf, floorY);
  c.fillStyle = lin(0, floorY, 0, Hf, ['#2a1e14', '#140e0a']); c.fillRect(0, floorY, Wf, Hf - floorY);
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; for (let x = 0; x < Wf; x += 90){ c.beginPath(); c.moveTo(x, floorY); c.lineTo(x - 40, Hf); c.stroke(); }
  // a window to the dusk
  const wx = W*.5, wy = floorY*.32;
  if (f.kind !== 'rooftop'){
    c.fillStyle = lin(0, wy - 90, 0, wy + 90, ['#1d1446', '#6a3a6a']); c.beginPath(); c.moveTo(wx - 60, wy + 90); c.lineTo(wx - 60, wy - 30); c.arc(wx, wy - 30, 60, Math.PI, 0); c.lineTo(wx + 60, wy + 90); c.fill();
    c.strokeStyle = '#120e2c'; c.lineWidth = 8; c.stroke();
  }
  furniture(f.kind, W, floorY, t, K);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(W/2, floorY - 60, W*.55, K.warm, .16 + .02*Math.sin(t*2)); c.restore();
  // apprentices stroll and supervise
  for (const a of agents) if (!a.minion){
    if (a.wait > 0){ a.wait -= dt; continue; }
    if (!a.tx) a.tx = 60 + Math.random()*(W - 120);
    const d = a.tx - a.x, step = a.sp*dt;
    if (Math.abs(d) <= step){ a.x = a.tx; a.tx = 0; a.wait = 1.5 + Math.random()*4; } else { a.x += Math.sign(d)*step; a.dir = Math.sign(d); }
  }
  const sorted = [...agents].sort((p, q) => (p.back ? 0 : 1) - (q.back ? 0 : 1));
  for (const a of sorted){
    const sc = a.s*(a.back ? .82 : 1), y = floorY + (a.back ? -8 : 22);
    if (a.minion){
      const atWork = reduce ? false : stepMinion(a, dt, W);
      const moving = a.wait <= 0 && !atWork && !reduce;
      drawMinion(a, t, y, sc, moving, atWork, W, floorY);
      continue;
    }
    const moving = a.wait <= 0 && !reduce;
    const hop = moving ? Math.abs(Math.sin(t*9 + a.bob))*5 : Math.abs(Math.sin(t*3 + a.bob))*2;
    c.drawImage(a.img, a.x - 32*sc, y - 96*sc - hop, 64*sc, 96*sc);
    c.font = '700 17px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffe9a8'; c.fillText(a.named, a.x, y - 100*sc - hop);
  }
  if (extra > 0){
    c.font = '700 24px Cinzel, serif'; c.textAlign = 'right'; c.fillStyle = '#ffd36e';
    c.fillText(`+${extra} more at work`, W - 20, floorY + 60);
  }
  if (!agents.length){ c.font = 'italic 600 22px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(220,210,255,.7)'; c.fillText('Nobody works here yet. Conjure more minions.', W/2, floorY + 60, W - 40); }
  stepParts(dt);
  c.restore();
  return {named:agents.filter(a => !a.minion)};
}

// a little work outfit for each floor, so minions read as staff rather than pests.
// Drawn in the minion's own box: body centred near (0,-18), top of the head at about y -33.
function outfit(kind){
  switch (kind){
    case 'kitchen': c.fillStyle = '#fff'; c.fillRect(-9, -40, 16, 8); c.beginPath(); c.arc(-5, -42, 5, 0, 7); c.arc(3, -42, 5, 0, 7); c.fill(); c.fillRect(-11, -8, 20, 10); break;  // chef's hat, apron
    case 'forge': c.fillStyle = '#7a4a2a'; c.fillRect(-12, -12, 22, 14); c.fillStyle = '#2a2a3a'; c.fillRect(0, -27, 14, 4); break;   // leather apron, goggles
    case 'library': c.strokeStyle = '#ffd36e'; c.lineWidth = 1.5; c.beginPath(); c.arc(2, -21, 4, 0, 7); c.arc(10, -21, 4, 0, 7); c.stroke(); break;   // spectacles
    case 'hall': c.fillStyle = '#6a4ab0'; c.beginPath(); c.moveTo(-10, -30); c.lineTo(10, -30); c.lineTo(2, -50); c.closePath(); c.fill(); c.fillStyle = '#ffd36e'; c.beginPath(); c.arc(2, -50, 2, 0, 7); c.fill(); break;   // a tiny pointed hat
    case 'garden': c.fillStyle = '#d8b060'; c.beginPath(); c.ellipse(0, -32, 16, 4, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0, -33, 7, Math.PI, 0); c.fill(); break;   // straw hat
    case 'observatory': c.fillStyle = '#2a4a8a'; c.beginPath(); c.arc(0, -31, 9, Math.PI, 0); c.fill(); c.fillStyle = '#ffd36e'; c.fillRect(-1, -38, 3, 3); break;   // star cap
    case 'mirrors': c.fillStyle = '#ff9ee8'; c.fillRect(-12, -32, 24, 4); break;   // headband
    case 'rooftop': c.fillStyle = '#8ff6ee'; c.fillRect(-12, -10, 24, 5); c.fillRect(-14, -8, 5, 10); break;   // scarf
    default: c.fillStyle = '#c8402e'; c.beginPath(); c.moveTo(-12, -30); c.lineTo(12, -30); c.lineTo(0, -38); c.fill();   // a kerchief
  }
}
// a minion and whatever it is doing
const ITEM = {
  log:   () => { c.fillStyle = '#7a5232'; c.beginPath(); c.ellipse(0, 0, 18, 6, .1, 0, 7); c.fill(); c.fillStyle = '#c89a6a'; c.beginPath(); c.ellipse(16, 1, 3, 5, 0, 0, 7); c.fill(); },
  plate: () => { c.fillStyle = '#efe6ff'; c.beginPath(); c.ellipse(0, 0, 16, 5, 0, 0, 7); c.fill(); c.fillStyle = '#ffb060'; c.beginPath(); c.arc(0, -4, 6, Math.PI, 0); c.fill(); },
  book:  a => { c.fillStyle = ['#7a2a2a', '#2a4a7a', '#4a6a2a', '#7a6a2a'][Math.floor(a.t0) % 4]; c.fillRect(-12, -6, 24, 12); c.fillStyle = '#e9dcc0'; c.fillRect(-11, -3, 22, 2); },
  pot:   () => { c.fillStyle = '#8a4a2a'; c.fillRect(-9, -6, 18, 12); c.fillStyle = '#3f8a4e'; c.beginPath(); c.arc(0, -10, 7, 0, 7); c.fill(); },
  chart: () => { c.fillStyle = '#e9dcc0'; c.fillRect(-14, -5, 28, 10); c.fillStyle = '#c8b070'; c.beginPath(); c.arc(-14, 0, 5, 0, 7); c.arc(14, 0, 5, 0, 7); c.fill(); c.fillStyle = '#2a4a7a'; c.fillRect(-6, -2, 2, 2); c.fillRect(3, 1, 2, 2); },
  ingot: () => { c.fillStyle = '#ffb060'; c.fillRect(-12, -4, 24, 8); glow(0, 0, 16, '#ff8a40', .5); },
  blade: () => { c.fillStyle = '#d8def8'; c.beginPath(); c.moveTo(-18, 2); c.lineTo(14, -1); c.lineTo(18, 1); c.lineTo(14, 3); c.fill(); c.fillStyle = '#ffd36e'; c.fillRect(-20, -1, 4, 6); },
  bucket:() => { c.fillStyle = '#6a6a8a'; c.fillRect(-9, -8, 18, 14); c.fillStyle = '#9cc6ff'; c.fillRect(-8, -8, 16, 3); },
  jar:   () => { c.fillStyle = 'rgba(200,240,255,.35)'; c.fillRect(-8, -10, 16, 18); c.fillStyle = '#efe6ff'; c.beginPath(); c.arc(0, -1, 5, 0, 7); c.fill(); },
  candle:() => { c.fillStyle = '#efe6ff'; c.fillRect(-3, -10, 6, 14); glow(0, -14, 12, '#ffd36e', .8); c.fillStyle = '#ffd36e'; c.beginPath(); c.arc(0, -13, 2.5, 0, 7); c.fill(); },
  chalk: () => { c.fillStyle = '#ffffff'; c.fillRect(-8, -3, 16, 6); },
};
function drawMinion(a, t, y, sc, moving, atWork, W, floorY){
  const j = a.job, tt = t + a.t0;
  // body: quick hops while moving, a working bounce at a station
  const ph = Math.abs(Math.sin(tt*(moving ? 14 : 6)));
  const hop = moving ? ph*9 : atWork ? ph*2 : 0, sq = moving ? 1 + (1 - ph)*.12 : 1;
  let face = a.dir;
  if (atWork && j.work !== 'sweep') face = (j.at*W - a.x) >= 0 ? 1 : -1;
  c.save(); c.translate(a.x, y - hop); c.scale(face*sc*sq, sc/sq); c.drawImage(a.img, -32, -54, 64, 56); outfit(a.kind); c.restore();
  const hx = a.x, hy = y - hop - 54*sc;   // just above its head
  c.save(); c.globalCompositeOperation = 'source-over';
  if (j.carry && a.phase === 'go' && a.wait <= 0){ c.translate(hx, hy - 6); c.rotate(Math.sin(tt*14)*.06); ITEM[j.carry](a); }
  else if (atWork || j.work === 'sweep'){
    const s = Math.sin(tt*6), fx = hx + face*22*sc;
    c.lineCap = 'round';
    switch (j.work){
      case 'stir': case 'quench': { c.strokeStyle = '#c89a6a'; c.lineWidth = 4; c.beginPath(); c.moveTo(fx, hy + 10); c.lineTo(fx + face*14 + Math.cos(tt*5)*8, hy + 36 + Math.sin(tt*5)*4); c.stroke();
        if (j.work === 'quench' && Math.random() < .15) spawn({x:fx + face*14, y:hy + 30, vx:(Math.random() - .5)*20, vy:-30, life:1.5, r:8, smoke:true}); break; }
      case 'chop': { const up = Math.max(0, s); c.strokeStyle = '#d8def8'; c.lineWidth = 4; c.beginPath(); c.moveTo(fx, hy + 6 - up*14); c.lineTo(fx + face*16, hy + 14 - up*14); c.stroke(); break; }
      case 'hammer': { const k = (tt*2.2) % 1, up = k < .7 ? k/.7 : 1 - (k - .7)/.3; c.save(); c.translate(fx, hy + 20); c.rotate(-face*(.2 + up*1.2)); c.strokeStyle = '#7a5232'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -24); c.stroke(); c.fillStyle = '#9aa3c8'; c.fillRect(-8, -32, 16, 9); c.restore();
        if (k > .97 && !reduce) for (let i = 0; i < 5; i++) spawn({x:fx + face*16, y:hy + 40, vx:(Math.random() - .5)*120, vy:-60 - Math.random()*60, life:.5, r:2, col:'#ffb060'}); break; }
      case 'pump': { const p = (s + 1)/2; c.fillStyle = '#5a3a24'; c.beginPath(); c.moveTo(fx - 4, hy + 40); c.lineTo(fx + face*30, hy + 30 - p*12); c.lineTo(fx + face*30, hy + 48); c.closePath(); c.fill();
        if (p < .05 && !reduce) spawn({x:fx + face*36, y:hy + 40, vx:face*40, vy:-10, life:.6, r:5, smoke:true}); break; }
      case 'sweep': { c.strokeStyle = '#c89a6a'; c.lineWidth = 3; const bx = hx - a.dir*20*sc + Math.sin(tt*8)*6; c.beginPath(); c.moveTo(hx, hy + 20); c.lineTo(bx, hy + 54*sc + 4); c.stroke(); c.fillStyle = '#d8b060'; c.fillRect(bx - 8, hy + 54*sc, 16, 6); break; }
      case 'dust': { const dx = Math.sin(tt*9)*10; c.strokeStyle = '#c89a6a'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + dx, hy - 34); c.stroke(); c.fillStyle = '#ff9ee8'; c.beginPath(); c.ellipse(hx + dx, hy - 40, 5, 9, dx*.05, 0, 7); c.fill(); break; }
      case 'read': { c.translate(hx, hy - 4); ITEM.book(a); c.fillStyle = '#efe6ff'; c.fillRect(-11, -8 + Math.sin(tt*2)*1, 10, 3); break; }
      case 'water': { c.fillStyle = '#6a8aa8'; c.save(); c.translate(fx, hy + 14); c.rotate(face*.5); c.fillRect(-8, -6, 16, 12); c.fillRect(face > 0 ? 8 : -18, -4, 10, 3); c.restore();
        if (Math.random() < .3 && !reduce) spawn({x:fx + face*18, y:hy + 20, vx:face*10, vy:40, life:.6, r:2, col:'#9cc6ff'}); break; }
      case 'weed': { c.fillStyle = '#3f8a4e'; c.beginPath(); c.ellipse(fx, hy + 30 - Math.max(0, s)*16, 4, 9, 0, 0, 7); c.fill(); break; }
      case 'crank': { const a2 = tt*3; c.strokeStyle = '#c8b070'; c.lineWidth = 3; c.beginPath(); c.arc(fx + face*6, hy + 24, 10, 0, 7); c.stroke(); c.beginPath(); c.moveTo(fx + face*6, hy + 24); c.lineTo(fx + face*6 + Math.cos(a2)*10, hy + 24 + Math.sin(a2)*10); c.stroke(); break; }
      case 'polish': { c.fillStyle = '#efe6ff'; c.beginPath(); c.arc(fx + Math.cos(tt*7)*8, hy - 6 + Math.sin(tt*7)*8, 6, 0, 7); c.fill();
        if (Math.random() < .05 && !reduce) spawn({x:fx, y:hy - 10, vx:0, vy:-20, life:.8, r:3, col:'#ffffff'}); break; }
      case 'fan': { c.fillStyle = '#c8402e'; c.save(); c.translate(fx, hy + 20); c.rotate(face*(.3 + s*.4)); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 16, -.6, .6); c.fill(); c.restore(); break; }
      case 'kite': { const kx = hx + face*60 + Math.sin(tt*1.3)*20, ky = hy - 120 + Math.cos(tt*1.7)*16; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(hx + face*40, hy - 30, kx, ky); c.stroke();
        c.fillStyle = '#ff9ee8'; c.beginPath(); c.moveTo(kx, ky - 16); c.lineTo(kx + 10, ky); c.lineTo(kx, ky + 16); c.lineTo(kx - 10, ky); c.fill(); break; }
      case 'vane': { c.strokeStyle = '#c8b070'; c.lineWidth = 3; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, hy - 40); c.stroke(); c.save(); c.translate(hx, hy - 40); c.scale(Math.cos(tt*.8), 1); c.fillStyle = '#c8b070'; c.beginPath(); c.moveTo(-18, 0); c.lineTo(14, -6); c.lineTo(18, 0); c.lineTo(14, 6); c.fill(); c.restore(); break; }
      case 'channel': { // a thin ribbon of light from the minion into the conjuring circle
        const cx = W*.5, cy = floorY - 6; c.save(); c.globalCompositeOperation = 'lighter';
        c.strokeStyle = `rgba(255,224,138,${.25 + .2*Math.sin(tt*4)})`; c.lineWidth = 3; c.beginPath(); c.moveTo(hx, hy + 6); c.quadraticCurveTo((hx + cx)/2, hy - 50, cx, cy - 30); c.stroke();
        glow(hx, hy + 4, 14, '#ffe08a', .5); c.restore(); break; }
    }
  }
  c.restore();
}

function furniture(kind, W, y, t, K){
  c.save();
  if (kind === 'hearth' || kind === 'kitchen'){
    // a big hearth with a pot
    const x = W*.2; c.fillStyle = '#1a1230'; c.fillRect(x - 90, y - 170, 180, 170);
    c.fillStyle = '#0a0716'; c.beginPath(); c.moveTo(x - 60, y); c.lineTo(x - 60, y - 90); c.arc(x, y - 90, 60, Math.PI, 0); c.lineTo(x + 60, y); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(x, y - 30, 110, '#ff8a40', .5 + .1*Math.sin(t*8)); c.restore();
    c.fillStyle = '#2a2a3a'; c.beginPath(); c.ellipse(x, y - 40, 36, 26, 0, 0, 7); c.fill();
    if (!reduce && Math.random() < .2) spawn({x:x + (Math.random() - .5)*20, y:y - 66, vx:(Math.random() - .5)*10, vy:-30, life:3, r:10, smoke:true});
  }
  if (kind === 'hearth'){ // a woodpile
    const x = W*.9; for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++){ c.fillStyle = '#6a4228'; c.beginPath(); c.ellipse(x - 36 + i*24 + r*12, y - 10 - r*18, 12, 9, 0, 0, 7); c.fill(); c.fillStyle = '#c89a6a'; c.beginPath(); c.ellipse(x - 36 + i*24 + r*12, y - 10 - r*18, 6, 5, 0, 0, 7); c.fill(); }
  }
  if (kind === 'kitchen'){ // a table with a chopping board, and a shelf of plates
    const x = W*.57; c.fillStyle = '#5a3a24'; c.fillRect(x - 80, y - 60, 160, 12); c.fillRect(x - 70, y - 48, 10, 48); c.fillRect(x + 60, y - 48, 10, 48);
    c.fillStyle = '#c89a6a'; c.fillRect(x - 30, y - 66, 60, 6); c.fillStyle = '#e8a040'; c.beginPath(); c.arc(x - 50, y - 72, 9, 0, 7); c.fill(); c.fillStyle = '#5e7a5a'; c.beginPath(); c.arc(x + 50, y - 70, 8, 0, 7); c.fill();
    const sx = W*.9; c.fillStyle = '#3a2418'; c.fillRect(sx - 50, y - 160, 100, 8); c.fillRect(sx - 50, y - 100, 100, 8);
    c.fillStyle = '#efe6ff'; for (let i = 0; i < 4; i++){ c.beginPath(); c.ellipse(sx - 36 + i*24, y - 168, 10, 4, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(sx - 36 + i*24, y - 108, 10, 4, 0, 0, 7); c.fill(); }
  }
  if (kind === 'library' || kind === 'hall'){
    for (const x of kind === 'hall' ? [W*.12] : [W*.12, W*.82]){ c.fillStyle = '#2a1a12'; c.fillRect(x - 70, y - 260, 140, 260);
      for (let r = 0; r < 5; r++) for (let b = 0; b < 7; b++){ c.fillStyle = ['#7a2a2a', '#2a4a7a', '#4a6a2a', '#7a6a2a'][(r + b) % 4]; c.fillRect(x - 62 + b*18, y - 250 + r*50, 14, 40); } }
  }
  if (kind === 'library'){ // a reading desk with a growing stack
    const x = W*.47; c.fillStyle = '#4a2e1c'; c.fillRect(x - 60, y - 56, 120, 10); c.fillRect(x - 54, y - 46, 8, 46); c.fillRect(x + 46, y - 46, 8, 46);
    for (let i = 0; i < 4; i++){ c.fillStyle = ['#7a2a2a', '#2a4a7a', '#4a6a2a', '#7a6a2a'][i]; c.fillRect(x - 20 + (i % 2)*4, y - 68 - i*10, 40, 10); }
    c.save(); c.globalCompositeOperation = 'lighter'; glow(x + 40, y - 80, 40, '#ffd88a', .5); c.restore(); c.fillStyle = '#efe6ff'; c.fillRect(x + 37, y - 76, 6, 18);
  }
  if (kind === 'hall'){ // the conjuring circle: a ring of light with a brass apparatus that hums
    const x = W*.5, cy = y - 6;
    c.save(); c.globalCompositeOperation = 'lighter';
    c.strokeStyle = `rgba(255,224,138,${.55 + .15*Math.sin(t*3)})`; c.lineWidth = 4; c.beginPath(); c.ellipse(x, cy, 120, 24, 0, 0, 7); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.ellipse(x, cy, 96, 18, 0, 0, 7); c.stroke();
    for (let i = 0; i < 6; i++){ const a = t*.6 + i/6*Math.PI*2; glow(x + Math.cos(a)*108, cy + Math.sin(a)*21, 10, '#ffe08a', .8); }
    glow(x, cy - 50, 90, '#ffe08a', .25 + .1*Math.sin(t*4)); c.restore();
    // a fresh minion takes shape in the middle now and then
    const k = (t*.25) % 1; if (k < .6){ c.save(); c.globalAlpha = Math.sin(k/.6*Math.PI)*.8; c.drawImage(minionSprite(Math.floor(t*.25) % MINION_TINTS.length), x - 26, cy - 50 - k*20, 52, 46); c.restore(); }
    const ax = W*.84; c.fillStyle = '#8a6a32'; c.fillRect(ax - 20, y - 120, 40, 120); c.fillStyle = '#c8a050'; c.beginPath(); c.arc(ax, y - 130, 26, 0, 7); c.fill();
    c.save(); c.translate(ax, y - 130); c.rotate(t*2); c.strokeStyle = '#3a2a12'; c.lineWidth = 3; for (let i = 0; i < 4; i++){ c.rotate(Math.PI/2); c.beginPath(); c.moveTo(0, 0); c.lineTo(20, 0); c.stroke(); } c.restore();
  }
  if (kind === 'garden'){
    for (let i = 0; i < 9; i++){ const x = 60 + i*(W - 120)/8, h = 60 + (i*37 % 50);
      c.fillStyle = '#5a3a24'; c.fillRect(x - 20, y - 30, 40, 30);
      c.fillStyle = '#3f8a4e'; c.beginPath(); c.ellipse(x, y - 30 - h/2, 22, h/2, Math.sin(t + i)*.1, 0, 7); c.fill();
      c.save(); c.globalCompositeOperation = 'lighter'; glow(x, y - 30 - h, 20, '#c8ff9a', .25); c.restore(); }
  }
  if (kind === 'observatory'){
    const x = W*.75; c.strokeStyle = '#8a7a9a'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 30, y - 120); c.moveTo(x, y); c.lineTo(x + 30, y - 120); c.stroke();
    c.save(); c.translate(x, y - 130); c.rotate(-.7 + .05*Math.sin(t*.3)); c.fillStyle = '#c8b070'; c.fillRect(-20, -14, 170, 28); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12; i++) glow((i*137) % W, 40 + (i*71) % 200, 8, '#9cc6ff', .6*Math.abs(Math.sin(t + i))); c.restore();
    const dx = W*.3; c.fillStyle = '#4a2e1c'; c.fillRect(dx - 50, y - 56, 100, 10); c.fillRect(dx - 44, y - 46, 8, 46); c.fillRect(dx + 36, y - 46, 8, 46); c.fillStyle = '#e9dcc0'; c.fillRect(dx - 30, y - 62, 60, 6);
  }
  if (kind === 'forge'){
    const x = W*.25; c.fillStyle = '#222'; c.beginPath(); c.moveTo(x - 70, y - 70); c.lineTo(x + 70, y - 70); c.lineTo(x + 40, y - 50); c.lineTo(x + 30, y); c.lineTo(x - 30, y); c.lineTo(x - 40, y - 50); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(x, y - 70, 120, '#ff6a20', .45 + .15*Math.sin(t*11)); c.restore();
    if (!reduce && Math.random() < .3) spawn({x, y:y - 74, vx:(Math.random() - .5)*160, vy:-80 - Math.random()*80, life:.8, r:2, col:'#ffb060'});
    const ax = W*.47; c.fillStyle = '#3a3a4a'; c.beginPath(); c.moveTo(ax - 40, y - 50); c.lineTo(ax + 50, y - 50); c.lineTo(ax + 30, y - 36); c.lineTo(ax - 30, y - 36); c.fill(); c.fillRect(ax - 14, y - 36, 28, 36);
    const qx = W*.7; c.fillStyle = '#4a3a2a'; c.fillRect(qx - 26, y - 44, 52, 44); c.fillStyle = '#2a4a6a'; c.fillRect(qx - 22, y - 44, 44, 6);
    const rx = W*.88; c.fillStyle = '#3a2418'; c.fillRect(rx - 40, y - 110, 80, 8); for (let i = 0; i < 4; i++){ c.fillStyle = '#c8d0f0'; c.fillRect(rx - 34 + i*20, y - 102, 4, 60); }
  }
  if (kind === 'mirrors'){
    for (let i = 0; i < 5; i++){ const x = W*(.1 + i*.2); c.fillStyle = '#c0a050'; c.beginPath(); c.ellipse(x, y - 150, 46, 80, 0, 0, 7); c.fill();
      c.fillStyle = lin(x - 40, 0, x + 40, 0, ['#5a4a8a', '#d8c8ff', '#5a4a8a']); c.beginPath(); c.ellipse(x, y - 150, 38, 70, 0, 0, 7); c.fill(); }
  }
  if (kind === 'rooftop'){
    c.fillStyle = lin(0, 0, 0, y, ['#0c1a3a', '#2f6a8a']); c.fillRect(0, 0, W, y);
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) glow((i*271 + t*20) % W, 80 + i*30, 80, '#8ff6ee', .08); c.restore();
    c.fillStyle = '#3a3a5a'; for (let x = 0; x < W; x += 60) c.fillRect(x, y - 50, 40, 50);
  }
  c.restore();
}
