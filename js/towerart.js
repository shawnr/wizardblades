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

// a minion: a little conjured soot beastie. A smoky round body, pointy ears, a
// curly wisp of a tail and two bright eyes. Faces right; flip it to face left.
// Tints: soot, moss, ember, frost, dusk.
export const MINION_TINTS = [['#2b2540', '#5a4f86'], ['#223a30', '#4f8a6a'], ['#3a2420', '#9a5a3a'], ['#22303f', '#6a8aa8'], ['#33223a', '#86558a']];
const minions = new Map();
export function minionSprite(tint, eye = '#fff3b0'){
  const key = tint + eye;
  if (minions.has(key)) return minions.get(key);
  const [dark, light] = MINION_TINTS[tint % MINION_TINTS.length];
  const s = document.createElement('canvas'); s.width = 64; s.height = 56;
  const x = s.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(30, 52, 14, 3, 0, 0, 7); x.fill();
  // tail: a soft curl of smoke behind
  x.strokeStyle = light; x.globalAlpha = .55; x.lineWidth = 9; x.lineCap = 'round';
  x.beginPath(); x.moveTo(20, 40); x.quadraticCurveTo(2, 36, 6, 20); x.quadraticCurveTo(10, 8, 18, 14); x.stroke();
  x.globalAlpha = 1;
  // body: a fuzzy ball, lighter at the top
  const g = x.createRadialGradient(28, 26, 2, 30, 34, 20); g.addColorStop(0, light); g.addColorStop(1, dark);
  x.fillStyle = g; x.beginPath(); x.ellipse(31, 36, 17, 15, 0, 0, 7); x.fill();
  // fuzz around the edge
  x.fillStyle = dark; for (let i = 0; i < 14; i++){ const a = i/14*Math.PI*2; x.beginPath(); x.arc(31 + Math.cos(a)*16, 36 + Math.sin(a)*14, 3, 0, 7); x.fill(); }
  // ears
  x.fillStyle = dark; x.beginPath(); x.moveTo(24, 24); x.lineTo(27, 12); x.lineTo(32, 23); x.fill();
  x.beginPath(); x.moveTo(34, 23); x.lineTo(40, 11); x.lineTo(42, 25); x.fill();
  // feet
  x.fillStyle = dark; x.beginPath(); x.ellipse(25, 50, 4, 2.5, 0, 0, 7); x.ellipse(37, 50, 4, 2.5, 0, 0, 7); x.fill();
  // eyes, looking the way it runs
  x.fillStyle = eye; x.shadowColor = eye; x.shadowBlur = 6;
  x.beginPath(); x.arc(34, 33, 2.8, 0, 7); x.arc(42, 33, 2.8, 0, 7); x.fill();
  minions.set(key, s); return s;
}

// ---------------------------------------------------------------- camera
// the scene is drawn zoomed so it reads on a phone: about 800 units across on a narrow screen
export function view(){
  const cssW = cv.getBoundingClientRect().width || 1;
  const z = cssW < 500 ? 2.3 : cssW < 700 ? 2 : cssW < 1000 ? 1.4 : 1;
  const W = VW / z, H = cv.height * VW / cv.width / z;
  return {z, W, H};
}

// ---------------------------------------------------------------- the whole tower
const FH = 120;  // floor height in scene units
export const cam = {y:0, vy:0};
export let hits = [];   // floor hit boxes in screen (1600-wide) units, for taps
export function drawTower(t, dt, tw, opts = {}){
  const {z, W, H} = view();
  const P = SCH[tw.look.school];
  c.save(); c.scale(z, z);
  // sky and ground
  c.fillStyle = lin(0, 0, 0, H, ['#0c0a26', '#1d1446', '#3a2350']); c.fillRect(0, 0, W, H);
  const R = rng(7); for (let i = 0; i < 70; i++){ const x = R()*W, y = R()*H*.7, b = .4 + .6*Math.abs(Math.sin(t*.7 + i)); c.fillStyle = `rgba(255,255,255,${.5*b})`; c.fillRect(x, y, 2, 2); }
  const floors = tw.floors || [], n = floors.length;
  const ground = H - 80;
  const total = n*FH + (tw.building ? FH : 0) + 260;
  // scroll: drag or wheel moves cam.y; keep the tower on screen
  const maxUp = Math.max(0, total - (ground - 40));
  cam.y = Math.min(maxUp, Math.max(0, cam.y + cam.vy*dt)); cam.vy *= .9;
  c.translate(0, cam.y);
  c.fillStyle = lin(0, ground, 0, ground + 400, ['#1d1838', '#0c0a1e']); c.fillRect(-20, ground, W + 40, 400 + maxUp);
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
    // a few figures pass the window
    const shown = Math.min(7, Math.ceil(f.staff || 0));
    for (let k = 0; k < shown; k++){
      const sp = 18 + (k*7 + i*3) % 14, ph = k*1.7 + i;
      const fx = wx + ((t*sp + ph*90) % (ww + 40)) - 20;
      if (k % 3 === 0){ const img = sprite(ROBES[(k + i) % ROBES.length], hexA(K.warm, .9), false); c.drawImage(img, fx - 10, wy + wh - 46, 30, 45); }
      else { const hop = Math.abs(Math.sin(t*10 + k))*4; c.drawImage(minionSprite(k + i), fx - 8, wy + wh - 24 - hop, 26, 23); }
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
let agents = [], agentKey = '';
function setupAgents(tw, f, W, floorY){
  const named = (tw.apprentices || []).filter((_, i) => i % tw.floors.length === tw.floors.indexOf(f));
  const mins = Math.max(0, Math.round(f.staff || 0) - named.length);
  const n = Math.min(30, named.length + mins);
  const R = rng((tw.id || 'x').split('').reduce((h, ch) => h*31 + ch.charCodeAt(0) | 0, 7) + f.idx*97);
  agents = [];
  for (let i = 0; i < n; i++){
    const nm = named[i];
    if (nm) agents.push({x:80 + R()*(W - 160), tx:0, wait:R()*3, sp:40 + R()*50, named:nm.name, quirk:nm.quirk, dir:1,
      img:sprite(ROBES[Math.floor(R()*ROBES.length)], '#ffd36e', true), s:1.15, bob:R()*6, back:R() < .4});
    else agents.push({minion:true, x:60 + R()*(W - 120), tx:0, wait:R()*1.5, sp:110 + R()*90, named:null, dir:R() < .5 ? -1 : 1,
      img:minionSprite(Math.floor(R()*MINION_TINTS.length)), s:.8 + R()*.35, bob:R()*6, back:R() < .5});
  }
  return Math.max(0, Math.round(f.staff || 0)) - n;
}
export function drawFloor(t, dt, tw, idx){
  const {z, W, H} = view();
  const f = (tw.floors || []).find(q => q.idx === idx) || tw.floors[0];
  const K = KINDS[f.kind] || KINDS.hearth;
  const floorY = H*.78;
  const key = `${tw.id}:${f.idx}:${Math.round(f.staff)}:${(tw.apprentices || []).length}:${W}`;
  let extra = 0;
  if (key !== agentKey){ extra = setupAgents(tw, f, W, floorY); agentKey = key; agents.extra = extra; }
  extra = agents.extra || 0;
  c.save(); c.scale(z, z);
  // the room
  c.fillStyle = lin(0, 0, 0, floorY, ['#0d0a22', K.wall]); c.fillRect(0, 0, W, floorY);
  c.fillStyle = lin(0, floorY, 0, H, ['#2a1e14', '#140e0a']); c.fillRect(0, floorY, W, H - floorY);
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; for (let x = 0; x < W; x += 90){ c.beginPath(); c.moveTo(x, floorY); c.lineTo(x - 40, H); c.stroke(); }
  // a window to the dusk
  const wx = W*.5, wy = floorY*.32;
  c.fillStyle = lin(0, wy - 90, 0, wy + 90, ['#1d1446', '#6a3a6a']); c.beginPath(); c.moveTo(wx - 60, wy + 90); c.lineTo(wx - 60, wy - 30); c.arc(wx, wy - 30, 60, Math.PI, 0); c.lineTo(wx + 60, wy + 90); c.fill();
  c.strokeStyle = '#120e2c'; c.lineWidth = 8; c.stroke();
  furniture(f.kind, W, floorY, t, K);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(W/2, floorY - 60, W*.55, K.warm, .16 + .02*Math.sin(t*2)); c.restore();
  // apprentices go about their business; minions scurry
  for (const a of agents){
    if (a.wait > 0){ a.wait -= dt; }
    else {
      if (!a.tx) a.tx = 60 + Math.random()*(W - 120);
      const d = a.tx - a.x, step = a.sp*dt;
      if (Math.abs(d) <= step){ a.x = a.tx; a.tx = 0; a.wait = a.minion ? .2 + Math.random()*1.2 : 1 + Math.random()*4; } else { a.x += Math.sign(d)*step; a.dir = Math.sign(d); }
    }
  }
  const sorted = [...agents].sort((p, q) => (p.back ? 0 : 1) - (q.back ? 0 : 1));
  for (const a of sorted){
    const sc = a.s*(a.back ? .8 : 1), y = floorY + (a.back ? -10 : 24);
    const moving = a.wait <= 0 && !reduce;
    if (a.minion){
      // scurry: quick hops with a squash on landing
      const ph = Math.abs(Math.sin(t*(moving ? 16 : 4) + a.bob)), hop = ph*(moving ? 12 : 2), sq = moving ? 1 + (1 - ph)*.18 : 1;
      c.save(); c.translate(a.x, y - hop); c.scale(a.dir*sc*sq, sc/sq);
      c.drawImage(a.img, -32, -54, 64, 56); c.restore();
      continue;
    }
    const hop = moving ? Math.abs(Math.sin(t*9 + a.bob))*5 : Math.abs(Math.sin(t*3 + a.bob))*2;
    c.drawImage(a.img, a.x - 32*sc, y - 96*sc - hop, 64*sc, 96*sc);
    if (a.named){ c.font = '700 17px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffe9a8'; c.fillText(a.named, a.x, y - 100*sc - hop); }
  }
  if (extra > 0){
    c.font = '700 26px Cinzel, serif'; c.textAlign = 'right'; c.fillStyle = '#ffd36e';
    c.fillText(`×${extra} more`, W - 24, floorY - 20);
  }
  if (!agents.length){ c.font = 'italic 600 22px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(220,210,255,.7)'; c.fillText('Nobody works here yet. Conjure more minions.', W/2, floorY + 60, W - 40); }
  stepParts(dt);
  c.restore();
  return {named:agents.filter(a => a.named)};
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
  if (kind === 'library' || kind === 'hall'){
    for (const x of [W*.12, W*.82]){ c.fillStyle = '#2a1a12'; c.fillRect(x - 70, y - 260, 140, 260);
      for (let r = 0; r < 5; r++) for (let b = 0; b < 7; b++){ c.fillStyle = ['#7a2a2a', '#2a4a7a', '#4a6a2a', '#7a6a2a'][(r + b) % 4]; c.fillRect(x - 62 + b*18, y - 250 + r*50, 14, 40); } }
    if (kind === 'hall'){ c.fillStyle = '#e9dcc0'; for (let i = 0; i < 4; i++){ c.save(); c.translate(W*.38 + i*70, y - 200 + (i % 2)*30); c.rotate((i - 1.5)*.08); c.fillRect(-26, -32, 52, 64); c.restore(); } }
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
  }
  if (kind === 'forge'){
    const x = W*.25; c.fillStyle = '#222'; c.beginPath(); c.moveTo(x - 70, y - 70); c.lineTo(x + 70, y - 70); c.lineTo(x + 40, y - 50); c.lineTo(x + 30, y); c.lineTo(x - 30, y); c.lineTo(x - 40, y - 50); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(W*.7, y - 60, 160, '#ff6a20', .45 + .15*Math.sin(t*11)); c.restore();
    if (!reduce && Math.random() < .3) spawn({x, y:y - 74, vx:(Math.random() - .5)*160, vy:-80 - Math.random()*80, life:.8, r:2, col:'#ffb060'});
  }
  if (kind === 'mirrors'){
    for (let i = 0; i < 5; i++){ const x = 120 + i*(W - 240)/4; c.fillStyle = '#c0a050'; c.beginPath(); c.ellipse(x, y - 150, 46, 80, 0, 0, 7); c.fill();
      c.fillStyle = lin(x - 40, 0, x + 40, 0, ['#5a4a8a', '#d8c8ff', '#5a4a8a']); c.beginPath(); c.ellipse(x, y - 150, 38, 70, 0, 0, 7); c.fill(); }
  }
  if (kind === 'rooftop'){
    c.fillStyle = lin(0, 0, 0, y, ['#0c1a3a', '#2f6a8a']); c.fillRect(0, 0, W, y);
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) glow((i*271 + t*20) % W, 80 + i*30, 80, '#8ff6ee', .08); c.restore();
    c.fillStyle = '#3a3a5a'; for (let x = 0; x < W; x += 60) c.fillRect(x, y - 50, 40, 50);
  }
  c.restore();
}
