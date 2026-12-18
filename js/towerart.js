// The living tower: a whole-tower view and a single-floor view, with apprentices
// walking about and their conjured minions scurrying around them. What you see is acted out from the real numbers the server
// sends (floors, staff per floor, named apprentices); it costs the server nothing.
// Cheap on phones: each figure is drawn once into a small image and then stamped,
// only what is on screen moves, and there are never more than ~30 figures a floor.
import { c, cv, VW, SCH, glow, lin, hexA, reduce, rng, spawn, stepParts } from './art.js';
import { drawDecor, drawPranks, prankWalls } from './decor.js';

export const KINDS = {
  hearth:      {name:'Hearth',          wall:'#3a2140', warm:'#ffb060', does:'The heart of the tower. The wizard\'s own kettle: a little Mana, a little Tea.'},
  kitchen:     {name:'Kitchen',         wall:'#3e2a22', warm:'#ffbf70', does:'Brews Tea. One full Kitchen keeps about a hundred workers calm.'},
  library:     {name:'Library',         wall:'#24234a', warm:'#ffd88a', does:'Makes Lore.'},
  garden:      {name:'Garden',          wall:'#1c3a2c', warm:'#c8ff9a', does:'Grows the tea leaves: the best brewer, short of a Tea Room.'},
  observatory: {name:'Observatory',     wall:'#141c46', warm:'#9cc6ff', does:'Makes Lore, and will spot invaders early.'},
  forge:       {name:'Forge',           wall:'#3a1a1a', warm:'#ff8a40', does:'Makes Blades, which help in every battle.'},
  mirrors:     {name:'Hall of Mirrors', wall:'#34183e', warm:'#ff9ee8', does:'Turns up Odd Things.'},
  rooftop:     {name:'Rooftop',         wall:'#173c48', warm:'#8ff6ee', does:'Lifts the work of every floor a little.'},
  hall:        {name:'Conjuring Hall', wall:'#2e2a18', warm:'#ffe08a', does:'Conjures minions on its own.'},
  workshop:    {name:'Tinker\'s Workshop', wall:'#2e2a22', warm:'#ffc070', does:'Gadgets for the builders, so floors go up faster.'},
  bathhouse:   {name:'Bathhouse',       wall:'#1c3040', warm:'#a8e0ff', does:'A long soak calms everyone, so the tower drinks less Tea. Colds go quicker too.'},
  armory:      {name:'Armory',          wall:'#2a2a34', warm:'#c8d0f0', does:'Makes a few Blades, and makes every Blade count for more against invaders.'},
  scriptorium: {name:'Scriptorium',     wall:'#2a2440', warm:'#ffe0a8', does:'Copies out old books: a steady trickle of Lore.'},
  belfry:      {name:'Bell Tower',      wall:'#2a2236', warm:'#ffd36e', does:'Spots invaders early and rings the alarm. The tea bell brews a little Tea.'},
  alchemy:     {name:'Alchemy Lab',     wall:'#1e2e24', warm:'#9effa8', does:'Bubbling flasks: Odd Things and a little extra Mana.'},
  dormitory:   {name:'Dormitory',       wall:'#2a2238', warm:'#e0c8ff', does:'Well-rested apprentices conjure minions faster.'},
  menagerie:   {name:'Menagerie',       wall:'#2a3420', warm:'#ffe08a', does:'Strange creatures turn up Odd Things. Mischief helps.'},
  music:       {name:'Music Room',      wall:'#38203a', warm:'#ffa8d8', does:'The apprentices practise, and every floor works a little happier.'},
  tearoom:     {name:'Tea Room',        wall:'#3a2430', warm:'#ffc8a0', does:'Brews the most Tea of any floor, and throws a tea party once a day for every tower in reach.'},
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
// ---------------------------------------------------------------- invaders and the messes they leave
// what an invasion leaves on a floor after Shenanigans, drawn at a point on the floor
export const MESS = ['puddle', 'stamp', 'cones', 'scrolls', 'weeds', 'notes', 'graffiti', 'goose', 'teacups'];
export function drawMess(mark, x, y, s, t, i = 0){
  c.save(); c.translate(x, y); c.scale(s, s);
  switch (mark){
    case 'puddle': c.fillStyle = 'rgba(120,180,255,.5)'; c.beginPath(); c.ellipse(0, -2, 30, 6, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(200,230,255,.6)'; c.beginPath(); c.ellipse(-8, -3, 8, 1.5, 0, 0, 7); c.fill(); break;
    case 'stamp': c.strokeStyle = '#d83a3a'; c.lineWidth = 3; c.save(); c.translate(0, -50); c.rotate(-.2 + i*.3); c.strokeRect(-16, -10, 32, 20);
      c.font = '700 11px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#d83a3a'; c.fillText(i % 2 ? 'NO' : 'VOID', 0, 4); c.restore(); break;
    case 'cones': c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(-10, 0); c.lineTo(0, -28); c.lineTo(10, 0); c.fill(); c.fillStyle = '#fff'; c.fillRect(-5, -14, 10, 4); c.fillStyle = '#ff8a2a'; c.fillRect(-13, -3, 26, 3); break;
    case 'scrolls': c.fillStyle = '#efe6d0'; for (let k = 0; k < 4; k++){ c.save(); c.translate(-20 + k*13, -3 - (k % 2)*4); c.rotate((k*1.7 + i) % 1.4 - .7); c.fillRect(-7, -5, 14, 10); c.restore(); } break;
    case 'weeds': c.strokeStyle = '#4ab04a'; c.lineWidth = 4; c.lineCap = 'round'; for (let k = -1; k <= 1; k++){ const sw = Math.sin(t*1.5 + k + i)*6;
      c.beginPath(); c.moveTo(k*8, 0); c.quadraticCurveTo(k*10, -24, k*14 + sw, -44 - Math.abs(k)*-8); c.stroke(); } break;
    case 'notes': c.fillStyle = '#ffa8d8'; c.font = '700 26px serif'; c.textAlign = 'center'; c.fillText('♪', -10, -30 - Math.sin(t*2 + i)*4); c.fillText('♫', 14, -46 + Math.sin(t*2 + i)*4); break;
    case 'graffiti': c.strokeStyle = '#ff6ad0'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-18, -50);
      for (let k = 0; k < 6; k++) c.lineTo(-18 + k*7, -50 + (k % 2 ? -10 : 6)); c.stroke();
      c.beginPath(); c.moveTo(-14, -30); c.quadraticCurveTo(-7, -22, 0, -30); c.quadraticCurveTo(7, -22, 14, -30); c.stroke(); break;   // a rude moustache
    case 'teacups': for (let k = 0; k < 3; k++){ c.save(); c.translate(-18 + k*18, -2 - (k % 2)*3); c.rotate((k*1.3 + i) % 1.2 - .6);   // cups and saucers, left lying about
      c.fillStyle = '#efe6ff'; c.beginPath(); c.ellipse(0, 0, 9, 2.5, 0, 0, 7); c.fill(); c.fillRect(-5, -9, 10, 8); c.strokeStyle = '#efe6ff'; c.lineWidth = 2; c.beginPath(); c.arc(6, -5, 3, -1.4, 1.4); c.stroke();
      c.fillStyle = '#b07a4a'; c.fillRect(-4, -8, 8, 2); c.restore(); } break;
    case 'goose': { const bob = Math.sin(t*3 + i)*2; c.fillStyle = '#f4f4f8'; c.beginPath(); c.ellipse(0, -12, 16, 10, 0, 0, 7); c.fill();
      c.fillRect(8, -34 + bob, 5, 22); c.beginPath(); c.arc(11, -36 + bob, 6, 0, 7); c.fill(); c.fillStyle = '#ff9a2a'; c.beginPath(); c.moveTo(16, -38 + bob); c.lineTo(26, -35 + bob); c.lineTo(16, -32 + bob); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(13, -38 + bob, 1.5, 0, 7); c.fill(); c.fillStyle = '#ff9a2a'; c.fillRect(-4, -3, 3, 4); c.fillRect(3, -3, 3, 4); break; }
  }
  c.restore();
}
// one invader, standing at (x, y) and facing the tower (dir = +1 means facing right)
export function foeFigure(key, x, y, s, t, i, dir){
  c.save(); c.translate(x, y); c.scale(s*dir, s);
  const step = Math.abs(Math.sin(t*6 + i))*3;
  switch (key){
    case 'damp': { c.save(); c.globalAlpha = .45; const g = c.createRadialGradient(0, -24, 4, 0, -24, 36); g.addColorStop(0, '#a8b8d8'); g.addColorStop(1, 'rgba(120,140,180,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(Math.sin(t + i)*4, -24, 40, 28, 0, 0, 7); c.fill(); c.restore();
      c.fillStyle = 'rgba(220,235,255,.8)'; c.beginPath(); c.arc(6, -28, 2.5, 0, 7); c.arc(14, -28, 2.5, 0, 7); c.fill(); break; }
    case 'auditors': c.fillStyle = '#4a8a3a'; c.beginPath(); c.arc(0, -16 - step, 12, 0, 7); c.fill(); c.beginPath(); c.moveTo(-10, -22 - step); c.lineTo(-20, -30 - step); c.lineTo(-6, -26 - step); c.fill();
      c.beginPath(); c.moveTo(8, -24 - step); c.lineTo(18, -32 - step); c.lineTo(10, -20 - step); c.fill();
      c.fillStyle = '#c8a070'; c.fillRect(8, -16 - step, 12, 15); c.fillStyle = '#fff'; c.fillRect(10, -14 - step, 8, 2); c.fillRect(10, -10 - step, 8, 2);
      c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(4, -19 - step, 2, 0, 7); c.fill(); break;
    case 'knights': c.fillStyle = '#8a90a8'; c.fillRect(-10, -34 - step, 20, 30); c.beginPath(); c.arc(0, -36 - step, 10, Math.PI, 0); c.fill();
      c.fillStyle = '#1a1a2a'; c.fillRect(-1, -40 - step, 10, 3); c.fillStyle = '#d83a3a'; c.beginPath(); c.ellipse(-4, -50 - step, 4, 8, -.4, 0, 7); c.fill();
      c.fillStyle = '#5a5a6a'; c.fillRect(-8, -4, 6, 4); c.fillRect(3, -4, 6, 4); break;
    case 'dragon': if (i === 0){ const fl = Math.sin(t*3)*.4; c.fillStyle = '#b8482e'; c.beginPath(); c.ellipse(0, -40, 46, 26, 0, 0, 7); c.fill();
        c.beginPath(); c.moveTo(-10, -56); c.lineTo(-40, -110 - fl*30); c.lineTo(20, -60); c.fill();
        c.beginPath(); c.moveTo(30, -50); c.quadraticCurveTo(60, -80, 66, -70); c.lineTo(70, -60); c.quadraticCurveTo(54, -52, 38, -36); c.fill();
        c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(62, -70, 3, 0, 7); c.fill();
        c.fillStyle = '#efe6d0'; c.save(); c.translate(54, -44); c.rotate(.2); c.fillRect(0, 0, 16, 22); c.restore(); }
      else { c.fillStyle = '#efe6d0'; c.save(); c.translate(0, -6 - Math.abs(Math.sin(t*2 + i))*20); c.rotate(t + i); c.fillRect(-6, -4, 12, 8); c.restore(); }   // loose pages of the poem
      break;
    case 'weeds': c.strokeStyle = '#3a9a3a'; c.lineWidth = 6; c.lineCap = 'round'; const sw = Math.sin(t*2 + i)*6;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-6, -30, sw, -56); c.stroke(); c.fillStyle = '#4ab04a';
      c.beginPath(); c.ellipse(-8, -26, 10, 4, -.6, 0, 7); c.ellipse(8, -38, 10, 4, .6, 0, 7); c.fill();
      c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(sw - 3, -58, 2, 0, 7); c.arc(sw + 4, -58, 2, 0, 7); c.fill(); break;
    case 'choir': c.fillStyle = '#7a6ab0'; c.beginPath(); c.moveTo(0, -40 - step); c.lineTo(12, 0); c.lineTo(-12, 0); c.fill(); c.fillStyle = '#e9dcc0'; c.beginPath(); c.arc(0, -40 - step, 8, 0, 7); c.fill();
      c.fillStyle = '#2a1a2a'; c.beginPath(); c.ellipse(3, -38 - step, 2.5, 3.5 + Math.abs(Math.sin(t*5 + i))*2, 0, 0, 7); c.fill();
      if (!reduce && Math.random() < .01) spawn({x, y:y - 50*s, vx:(Math.random() - .5)*20, vy:-30, life:2, r:3, col:'#ffa8d8'}); break;
    case 'rivals': c.drawImage(sprite('#8a2a2a', '#ff6060', false), -15, -46 - step, 30, 45); break;
    case 'geese': drawMess('goose', 0, 0, 1, t, i); break;
  }
  c.restore();
}

// Window figures wander: walk to a spot, stop for a bit, turn about, go somewhere else.
// Each keeps its own pace, so a floor looks busy instead of marching in step.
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
const FH = 120;  // floor height in scene units
export const cam = {y:0, vy:0};
export let hits = [];   // floor hit boxes in screen (1600-wide) units, for taps
export const setHits = h => { hits = h; };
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
  // a band in sight gathers at the foot of the tower, closer as it nears; the nervous ones hang back
  const inv = !replay.r && (tw.attacks || []).find(a => a.targets && a.targets.some(x => x.id === tw.id));
  if (inv){
    const left = (new Date(inv.arrives_at).getTime() - Date.now()) / 6e4;
    const p = Math.max(0, Math.min(1, 1 - left/45));
    const n = Math.max(3, Math.min(12, Math.round((inv.size || 20)/6))), half = Math.min(300, W*.42)/2;
    const shy = Math.min(n - 1, Math.round(n * (inv.scared || 0) / Math.max(1, inv.size || 1)));
    for (let i = 0; i < n; i++){
      const side = i % 2 ? 1 : -1, rank = Math.floor(i/2), nervous = i >= n - shy;
      const far = side < 0 ? -40 : W + 40, near = cx + side*(half + 40);
      const x = far + (near - far)*p*(nervous ? .45 : .9) + side*rank*34 + Math.sin(t*(nervous ? 3 : .8) + i)*6;
      c.save(); if (nervous) c.globalAlpha = .55;
      foeFigure(inv.foe, x, ground + 34 + (rank % 2)*14, 1.5, t, i, nervous ? side : -side);
      c.restore();
    }
  }
  let y = ground;
  const geo = [], arts = new Set((tw.pranks || []).map(p => p.art).filter(Boolean)), walls = prankWalls(arts) || ['#3b3168', '#2a2250', '#1a1436'];
  floors.forEach((f, i) => {
    const K = KINDS[f.kind] || KINDS.hearth;
    const w = Math.min(300, W*.42) - Math.min(60, i*3) + (i % 2 ? -8 : 6), top = y - FH, lean = (i % 3 - 1)*6;
    const x0 = cx - w/2 + lean;
    // walls
    c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + 8, top); c.lineTo(x0 + w - 8, top); c.lineTo(x0 + w, y); c.closePath();
    c.fillStyle = lin(x0, 0, x0 + w, 0, walls); c.fill();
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
    if (f.mess){   // one pile per level of mess
      const lv = f.mess_level || 1;
      for (let k = 0; k < lv; k++) drawMess(f.mess, wx + ww*[.22, .72, .47][k], wy + wh - 2, .55, t, i + k);
      if (lv >= 3){ c.fillStyle = 'rgba(20,10,30,.35)'; c.fillRect(wx, wy, ww, wh); }   // a Disaster: the lights are out
    }
    c.restore();
    c.strokeStyle = '#120e2c'; c.lineWidth = 4; c.strokeRect(wx, wy, ww, wh);
    for (let m = 1; m < 3; m++){ c.beginPath(); c.moveTo(wx + ww*m/3, wy); c.lineTo(wx + ww*m/3, wy + wh); c.stroke(); }
    c.fillStyle = '#120e2c'; c.fillRect(x0 - 6, top - 6, w + 12, 10);
    // label
    c.font = '700 20px Almendra, serif'; c.textAlign = 'left'; c.fillStyle = 'rgba(240,232,255,.9)';
    const lx = x0 + w + 14; c.fillText(K.name, lx, top + FH/2, W - lx - 6);
    c.font = '600 16px "Alegreya Sans", sans-serif'; c.fillStyle = f.kind === tw.affinity ? P.light : 'rgba(200,190,240,.75)';
    c.fillText(`${f.level > 1 ? `Level ${f.level} · ` : ''}${Math.round(f.staff || 0)} at work${f.kind === tw.affinity ? ' · ✦' : ''}`, lx, top + FH/2 + 22, W - lx - 6);
    hits.push({idx:f.idx, x:x0*z, y:(top + cam.y)*z, w:w*z, h:FH*z});
    geo.push({x0, w, top, bot: y});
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
    c.font = '700 20px Almendra, serif'; c.textAlign = 'left'; c.fillStyle = '#ffd36e';
    c.fillText(`${(KINDS[b.kind] || {}).name || b.kind} ↑`, cx + Math.min(160, W*.22), top + FH/2, W - cx - Math.min(166, W*.23));
    c.font = '600 16px "Alegreya Sans", sans-serif'; c.fillStyle = 'rgba(255,211,110,.8)'; c.fillText(`${Math.floor(k*100)}% built`, cx + Math.min(160, W*.22), top + FH/2 + 22);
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
  // what the wizard has bought for the tower, and what other wizards have done to it
  const g = {geo, cx, ground, W, tip: {x: cx + 10*rs, y: y - 230*rs}, school: P.light};
  if ((tw.decor || []).length) drawDecor(tw.decor, t, g);
  if (arts.size) drawPranks(arts, t, g);
  if (replay.r) drawReplay(t, cx, ground, W, Math.min(300, W*.42)/2, floors);
  stepParts(dt);
  c.restore();
  return {scrollable: maxUp > 0};
}

// ---------------------------------------------------------------- replays
// The last attack (or Big Bad) acted out at the foot of the tower: the band marches
// in, blades flash, the nervous ones bolt, and the end shows how it went.
export const follow = {name:null};   // a named apprentice the player is following on screen
export const REPLAY_SECONDS = 15;
export const replay = {r:null, kind:'attack', start:0};
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x*x*(3 - 2*x);
function drawReplay(t, cx, ground, W, half, floors){
  const r = replay.r, p = Math.min(1, (t - replay.start) / REPLAY_SECONDS);
  drawBeats(p, cx, ground - 96, W);
  if (replay.kind === 'bigbad') return drawBigBad(t, p, cx, ground, W, floors);
  const n = Math.max(4, Math.min(12, Math.round((r.size || 20)/6)));
  const shy = Math.min(n - 1, Math.round(n * (r.scared || 0) / Math.max(1, r.size || 1)));
  const march = ease(p/.2), fight = p > .5 && p < .72, end = ease((p - .72)/.28);   // seen coming, some run home, the clash, the end
  for (let i = 0; i < n; i++){
    const side = i % 2 ? 1 : -1, rank = Math.floor(i/2), nervous = i >= n - shy;
    const far = side < 0 ? -60 : W + 60, near = cx + side*(half + 30 + rank*26);
    let x = far + (near - far)*march, y = ground + 34 + (rank % 2)*14, dir = -side, alpha = 1;
    if (nervous && p > .22){ const k = ease((p - .22)/.2); x += (far - near)*k; dir = side; }   // these ones lose their nerve
    if (p > .72 && !nervous){
      if (r.outcome === 'rout'){ x += (far - near)*end; dir = side; }
      else if (r.outcome === 'standoff'){ x += side*end*20; y += Math.sin(t*2 + i)*2; }
      else { x += (cx - x)*end; alpha = 1 - end*.9; }   // they barge in through the door
    }
    if (fight) x += Math.sin(t*14 + i*1.7)*5;
    c.save(); c.globalAlpha = alpha; foeFigure(r.foe, x, y, 1.5, t, i, dir); c.restore();
    if (nervous && p > .22 && p < .5){ c.font = '700 20px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd36e'; c.fillText('?', x, y - 70 - Math.abs(Math.sin(t*6 + i))*8); }
  }
  // blades flash where the two sides meet
  if (fight && !reduce) for (let k = 0; k < 3; k++){
    const side = k % 2 ? 1 : -1, bx = cx + side*(half + 10 + Math.random()*30), by = ground + 10 - Math.random()*40;
    c.save(); c.globalCompositeOperation = 'lighter'; glow(bx, by, 26, '#cfe8ff', .5*Math.random()); c.restore();
    if (Math.random() < .3) spawn({x:bx, y:by, vx:(Math.random() - .5)*160, vy:-60 - Math.random()*80, life:.6, r:2, col:'#e8f4ff'});
  }
  if (p > .75){
    const word = {rout:'Routed!', standoff:'A Standoff', shenanigans:'Shenanigans!'}[r.outcome] || '';
    c.save(); c.globalAlpha = ease((p - .75)/.1); c.font = '700 40px Almendra, serif'; c.textAlign = 'center';
    c.lineWidth = 6; c.strokeStyle = 'rgba(10,8,30,.8)'; c.strokeText(word, cx, ground - 40 - floors.length*0); c.fillStyle = r.outcome === 'shenanigans' ? '#ff9a7a' : '#ffd36e'; c.fillText(word, cx, ground - 40);
    c.restore();
    const mf = (r.mess_floors || [r.mess_floor]).filter(x => x != null);
    if (r.outcome === 'shenanigans' && mf.length && !reduce && Math.random() < .4){
      const fy = ground - (mf[Math.floor(Math.random()*mf.length)] + .5)*FH;
      spawn({x:cx + (Math.random() - .5)*200, y:fy, vx:(Math.random() - .5)*80, vy:-30, life:1, r:3, col:'#ffb0a0'});
    }
  }
}
// one beat per round of the fight, in words above the ground: Wisdom, Mischief, Might, then Mending
const STAT = {might:'Might', wisdom:'Wisdom', mending:'Mending', mischief:'Mischief'};
export function replayBeats(kind, r){
  const R = r.rounds || {}, out = [];
  if (kind === 'bigbad'){
    if (R.ward) out.push([0.04, .3, `Wisdom · the Ward held ${R.ward}`]);
    if (R.stat) out.push([.3, .55, `It feared ${STAT[R.stat] || R.stat}`]);
    const pct = Math.round(Math.abs((R.luck || 1) - 1)*100);
    if (R.luck > 1.03 || R.luck < .97) out.push([.55, .75, `Luck · it came ${pct}% ${R.luck > 1 ? 'bigger' : 'smaller'} than foretold`]);
  } else {
    if (R.wisdom) out.push([0.03, .2, `Wisdom · seen ${R.wisdom.warned} min ahead${R.wisdom.ward ? `, Ward ${Math.round(R.wisdom.ward)}` : ''}`]);
    if (R.mischief) out.push([.2, .38, R.mischief.scared ? `Mischief · ${R.mischief.scared} of ${R.mischief.size} ran home` : 'Mischief · nobody ran home']);
    if (R.luck > 1.03) out.push([.38, .5, 'Luck · they brought cousins']);
    else if (R.luck < .97) out.push([.38, .5, 'Luck · some of them overslept']);
    if (R.might) out.push([.5, .72, `Might · odds ${R.might.odds} to 1`]);
  }
  if (r.mess_hours) out.push([.86, 1.01, `Mending · a level of mess fades every ${Math.round(r.mess_hours)} h`]);
  return out;
}
function drawBeats(p, cx, y, W){
  for (const [a, b, words] of replayBeats(replay.kind, replay.r)){
    if (p < a || p >= b) continue;
    const k = Math.min(1, (p - a)/.04, (b - p)/.04);
    c.save(); c.globalAlpha = Math.max(0, k); c.font = `700 ${Math.round(Math.min(22, W/17))}px "Alegreya Sans", sans-serif`; c.textAlign = 'center';
    c.lineWidth = 5; c.strokeStyle = 'rgba(10,8,30,.8)'; c.strokeText(words, cx, y); c.fillStyle = '#e8f4ff'; c.fillText(words, cx, y); c.restore();
  }
}
// the Big Bad, by kind: a sky full of trouble over the tower
const BB_FX = {deluge:'#7ab8ff', tempest:'#cfe0ff', curse:'#c58aff', sky:'#ffe08a', horde:'#ff9a6a', wild:'#7affc8'};
function drawBigBad(t, p, cx, ground, W, floors){
  const r = replay.r, col = BB_FX[r.kind] || '#ffd36e', top = ground - floors.length*FH - 300;
  const storm = ease(p/.25) * (1 - ease((p - .8)/.2) * (r.outcome === 'shenanigans' ? .3 : 1));
  c.save(); c.globalAlpha = .35*storm; c.fillStyle = r.kind === 'sky' ? '#120c30' : '#0a0a1a'; c.fillRect(-20, top - 400, W + 40, ground - top + 400); c.restore();
  if (!reduce){
    const R = rng(3), k = Math.round(60*storm);
    for (let i = 0; i < k; i++){
      const sx = R()*W, sp = 200 + R()*300, ph = (t*sp/600 + R()) % 1, sy = top - 200 + ph*(ground - top + 200);
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = col; c.globalAlpha = .6; c.lineWidth = r.kind === 'deluge' ? 2 : 3; c.beginPath();
      if (r.kind === 'tempest') { c.moveTo(sx + Math.sin(t + i)*40, sy); c.lineTo(sx + 60 + Math.sin(t + i)*40, sy + 6); }
      else if (r.kind === 'curse' || r.kind === 'wild') { c.arc(sx + Math.sin(t*2 + i)*20, sy, 6 + (i % 4)*2, 0, 5); }
      else if (r.kind === 'sky') { c.moveTo(sx, sy); c.lineTo(sx - 30, sy - 30); }
      else { c.moveTo(sx, sy); c.lineTo(sx - 3, sy + 14); }
      c.stroke(); c.restore();
    }
    if (r.kind === 'horde') for (let i = 0; i < 10; i++){ const side = i % 2 ? 1 : -1; foeFigure('knights', cx + side*(220 + i*14) * (1 - .4*storm) , ground + 34 + (i % 3)*8, 1.2, t, i, -side); }
  }
  if (p > .75){
    const word = {rout:'Held off!', standoff:'Weathered it', shenanigans:'What a mess!'}[r.outcome] || '';
    c.save(); c.globalAlpha = ease((p - .75)/.1); c.font = '700 40px Almendra, serif'; c.textAlign = 'center';
    c.lineWidth = 6; c.strokeStyle = 'rgba(10,8,30,.8)'; c.strokeText(word, cx, ground - 40); c.fillStyle = '#ffd36e'; c.fillText(word, cx, ground - 40); c.restore();
  }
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
};
const SHOWN = 12;
const PACE = {calm:.85, fine:1, jittery:1.35, frazzled:1.8};   // how fast figures move, by the Tea   // minions drawn per floor; the rest are counted on a badge
let agents = [], agentKey = '';
function setupAgents(tw, f, W){
  const named = (tw.apprentices || []).filter(a => !a.away).filter((_, i) => i % tw.floors.length === tw.floors.indexOf(f));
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
// Who is in a room and what they are doing, stepped on by dt: apprentices stroll, minions work their
// jobs (a.atWork, a.moving). Shared by the old drawing and the pixel art floor (js/play/pixelfloor.js).
export function floorScene(tw, idx, W, dt){
  const f = (tw.floors || []).find(q => q.idx === idx) || tw.floors[0];
  const key = `${tw.id}:${f.idx}:${Math.round(f.staff)}:${(tw.apprentices || []).filter(a => !a.away).length}:${Math.round(W)}`;
  if (key !== agentKey){ agents.extra = 0; agents.extra = setupAgents(tw, f, W); agentKey = key; }
  // the Tea sets the pace: calm towers stroll, jittery ones scurry, frazzled ones dart about
  const mood = (tw.teacup && tw.teacup.mood) || 'fine', pace = PACE[mood] || 1;
  dt *= pace;
  for (const a of agents){
    if (a.minion){ a.atWork = reduce ? false : stepMinion(a, dt, W); a.moving = a.wait <= 0 && !a.atWork && !reduce; continue; }
    a.moving = a.wait <= 0 && !reduce;
    if (a.wait > 0){ a.wait -= dt; continue; }
    if (!a.tx) a.tx = 60 + Math.random()*(W - 120);
    const d = a.tx - a.x, step = a.sp*dt;
    if (Math.abs(d) <= step){ a.x = a.tx; a.tx = 0; a.wait = 1.5 + Math.random()*4; } else { a.x += Math.sign(d)*step; a.dir = Math.sign(d); }
  }
  return {f, agents, extra:agents.extra || 0, mood, dt};
}
export function drawFloor(t, dt0, tw, idx){
  const {z, W:Wf, H:Hf, B, R:Ri} = view(true);
  const W = Wf - Ri, H = Hf - B;
  const {f, extra, mood, dt} = floorScene(tw, idx, W, dt0);
  const K = KINDS[f.kind] || KINDS.hearth;
  const floorY = H*.8;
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
  if (f.mess){
    const lv = f.mess_level || 1, spots = [W*.14, W*.9, W*.38, W*.64, W*.26, W*.78].slice(0, lv * 2);
    for (const [k, x] of spots.entries()) drawMess(f.mess, x, floorY + 10 - (k >= 4 ? 30 : 0), 1.6, t, k);
    if (lv >= 3){ c.fillStyle = 'rgba(20,10,30,.3)'; c.fillRect(0, 0, Wf, Hf); }
  }
  const sorted = [...agents].sort((p, q) => (p.back ? 0 : 1) - (q.back ? 0 : 1));
  for (const a of sorted){
    const sc = a.s*(a.back ? .82 : 1), y = floorY + (a.back ? -8 : 22);
    if (a.minion){ drawMinion(a, t, y, sc, a.moving, a.atWork, W, floorY); continue; }
    const moving = a.moving;
    const hop = moving ? Math.abs(Math.sin(t*9 + a.bob))*5 : Math.abs(Math.sin(t*3 + a.bob))*2;
    const followed = follow.name && a.named === follow.name;
    if (followed){ c.save(); c.globalCompositeOperation = 'lighter'; glow(a.x, y - 50*sc, 70, '#ffd36e', .35 + .1*Math.sin(t*4)); c.restore();
      c.strokeStyle = 'rgba(255,211,110,.8)'; c.lineWidth = 3; c.beginPath(); c.ellipse(a.x, y + 2, 34*sc, 9*sc, 0, 0, 7); c.stroke(); }
    c.drawImage(a.img, a.x - 32*sc, y - 96*sc - hop, 64*sc, 96*sc);
    if (mood === 'frazzled' && !reduce && Math.random() < .05) spawn({x:a.x + (Math.random() - .5)*20, y:y - 110*sc - hop, vx:(Math.random() - .5)*30, vy:-30, life:1, r:5, smoke:true});   // a little scribble of steam
    if (mood === 'calm' && !reduce && Math.random() < .01) spawn({x:a.x + 14, y:y - 60*sc, vx:2, vy:-12, life:2, r:4, smoke:true});   // a cup of something hot
    c.font = followed ? '800 20px "Alegreya Sans", sans-serif' : '700 17px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.fillStyle = followed ? '#ffd36e' : '#ffe9a8'; c.fillText(followed ? `▼ ${a.named}` : a.named, a.x, y - 100*sc - hop);
  }
  if (extra > 0){
    c.font = '700 24px Almendra, serif'; c.textAlign = 'right'; c.fillStyle = '#ffd36e';
    c.fillText(`+${extra} more at work`, W - 20, floorY + 60);
  }
  if (!agents.length){ c.font = 'italic 600 22px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(220,210,255,.7)'; c.fillText('Nobody works here yet. Conjure more minions.', W/2, floorY + 60, W - 40); }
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
    case 'workshop': c.fillStyle = '#5a5a6a'; c.fillRect(-2, -27, 16, 5); c.fillStyle = '#ffc070'; c.fillRect(1, -26, 4, 3); c.fillRect(8, -26, 4, 3); break;   // tinker's goggles
    case 'bathhouse': c.fillStyle = '#f0f0ff'; c.beginPath(); c.ellipse(0, -32, 13, 6, 0, 0, 7); c.fill(); c.beginPath(); c.arc(4, -37, 5, 0, 7); c.fill(); break;   // a towel turban
    case 'armory': c.fillStyle = '#9aa3c8'; c.beginPath(); c.arc(0, -30, 11, Math.PI, 0); c.fill(); c.fillRect(-1, -44, 3, 6); break;   // a little helmet
    case 'scriptorium': c.strokeStyle = '#ffd36e'; c.lineWidth = 1.5; c.beginPath(); c.arc(2, -21, 4, 0, 7); c.stroke(); c.fillStyle = '#e9dcc0'; c.save(); c.translate(-10, -36); c.rotate(-.6); c.fillRect(0, 0, 3, 14); c.restore(); break;   // monocle, quill behind the ear
    case 'belfry': c.fillStyle = '#ffd36e'; c.beginPath(); c.arc(-12, -22, 4, 0, 7); c.arc(16, -22, 4, 0, 7); c.fill(); c.strokeStyle = '#ffd36e'; c.lineWidth = 2; c.beginPath(); c.arc(2, -24, 14, Math.PI*1.05, Math.PI*1.95); c.stroke(); break;   // earmuffs
    case 'alchemy': c.fillStyle = '#2a4a3a'; c.fillRect(-2, -27, 16, 5); c.fillStyle = '#9effa8'; c.fillRect(1, -26, 4, 3); c.fillRect(8, -26, 4, 3); break;   // green goggles
    case 'dormitory': c.fillStyle = '#7a6ab0'; c.beginPath(); c.moveTo(-12, -30); c.quadraticCurveTo(0, -36, 12, -30); c.lineTo(-16, -44); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-16, -44, 3, 0, 7); c.fill(); break;   // a floppy nightcap
    case 'menagerie': c.fillStyle = '#b89a60'; c.beginPath(); c.ellipse(0, -31, 15, 4, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0, -32, 8, Math.PI, 0); c.fill(); c.fillStyle = '#3f8a4e'; c.fillRect(-8, -34, 16, 2); break;   // a keeper's hat
    case 'music': c.fillStyle = '#c8402e'; c.beginPath(); c.ellipse(0, -31, 11, 5, -.2, 0, 7); c.fill(); c.strokeStyle = '#ffa8d8'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, -33); c.quadraticCurveTo(18, -48, 22, -40); c.stroke(); break;   // a beret with a feather
    case 'tearoom': c.fillStyle = '#ffc8a0'; c.beginPath(); c.moveTo(2, -8); c.lineTo(-6, -12); c.lineTo(-6, -4); c.closePath(); c.moveTo(2, -8); c.lineTo(10, -12); c.lineTo(10, -4); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.fillRect(-11, -4, 22, 8); break;   // a bow tie and a napkin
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
  gear:  a => { c.save(); c.rotate(a.t0 + performance.now()/400); c.fillStyle = '#c8a050'; for (let i = 0; i < 8; i++){ c.rotate(Math.PI/4); c.fillRect(-2, -12, 4, 5); } c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.fillStyle = '#2a2236'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); c.restore(); },
  towel: () => { c.fillStyle = '#f0f0ff'; c.fillRect(-14, -5, 28, 10); c.fillStyle = '#a8e0ff'; c.fillRect(-14, -1, 28, 2); },
  flask: () => { c.fillStyle = 'rgba(200,255,210,.3)'; c.beginPath(); c.arc(0, 2, 8, 0, 7); c.fill(); c.fillRect(-3, -10, 6, 8); c.fillStyle = '#9effa8'; c.beginPath(); c.arc(0, 4, 6, 0, Math.PI); c.fill(); glow(0, 3, 12, '#9effa8', .5); },
  pillow:() => { c.fillStyle = '#e0c8ff'; c.beginPath(); c.ellipse(0, 0, 16, 8, 0, 0, 7); c.fill(); c.fillStyle = '#b8a0e0'; c.fillRect(-1, -6, 2, 12); },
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
      case 'scrub': { const bx = fx + face*6 + Math.sin(tt*10)*10; c.fillStyle = '#c89a6a'; c.fillRect(bx - 9, hy + 34, 18, 6); c.fillStyle = '#efe6ff'; c.fillRect(bx - 8, hy + 40, 16, 3);
        if (Math.random() < .06 && !reduce) spawn({x:bx, y:hy + 30, vx:(Math.random() - .5)*20, vy:-25 - Math.random()*20, life:1.2, r:2 + Math.random()*3, col:'#d8f0ff'}); break; }
      case 'write': { const qx = fx + Math.sin(tt*9)*4; c.fillStyle = '#e9dcc0'; c.fillRect(fx - 10, hy + 26, 22, 4); c.save(); c.translate(qx, hy + 24); c.rotate(-.5 + Math.sin(tt*12)*.15); c.fillStyle = '#efe6ff'; c.beginPath(); c.ellipse(0, -10, 3, 10, 0, 0, 7); c.fill(); c.restore(); break; }
      case 'ring': { const k = (Math.sin(tt*2.4) + 1)/2; c.strokeStyle = '#c89a6a'; c.lineWidth = 3; c.beginPath(); c.moveTo(hx, hy - 100); c.lineTo(hx, hy - 4 + k*14); c.stroke(); c.fillStyle = '#c8402e'; c.fillRect(hx - 4, hy - 8 + k*14, 8, 10); break; }
      case 'pour': { c.save(); c.translate(fx, hy + 10); c.rotate(face*(.9 + .2*Math.sin(tt*2))); ITEM.flask(); c.restore();
        if (Math.random() < .3 && !reduce) spawn({x:fx + face*14, y:hy + 18, vx:face*6, vy:50, life:.5, r:2.5, col:'#9effa8'}); break; }
      case 'fluff': { const k = Math.abs(Math.sin(tt*5)); c.save(); c.translate(fx + face*6, hy + 10 - k*12); c.scale(1 + k*.15, 1 - k*.1); ITEM.pillow(); c.restore();
        if (k > .98 && Math.random() < .5 && !reduce) spawn({x:fx, y:hy, vx:(Math.random() - .5)*30, vy:-10, life:2, r:2, col:'#ffffff'}); break; }
      case 'feed': { if (Math.random() < .2 && !reduce) spawn({x:hx + face*12, y:hy + 10, vx:face*(40 + Math.random()*30), vy:-40, life:.7, r:2, col:'#e8c070'}); c.fillStyle = '#8a6a3a'; c.beginPath(); c.arc(hx + face*10, hy + 16, 6, 0, Math.PI); c.fill(); break; }
      case 'drum': { const up = Math.max(0, Math.sin(tt*8)); c.fillStyle = '#8a3a2a'; c.fillRect(fx - 12, hy + 30, 24, 22); c.fillStyle = '#e9dcc0'; c.beginPath(); c.ellipse(fx, hy + 30, 12, 4, 0, 0, 7); c.fill();
        c.strokeStyle = '#c89a6a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx, hy + 14); c.lineTo(fx - 4, hy + 26 - up*12); c.stroke();
        if (up > .97 && !reduce) spawn({x:fx, y:hy + 10, vx:(Math.random() - .5)*30, vy:-30, life:1.6, r:3, col:'#ffa8d8'}); break; }
      case 'horn': { c.save(); c.translate(hx + face*6, hy + 6); c.rotate(face*-.3); c.fillStyle = '#e8c070'; c.beginPath(); c.moveTo(0, -2); c.lineTo(face*30, -10); c.lineTo(face*30, 8); c.lineTo(0, 2); c.fill(); c.restore();
        if (Math.random() < .08 && !reduce) spawn({x:hx + face*36, y:hy - 4, vx:face*20, vy:-24, life:2, r:3, col:'#ffd36e'}); break; }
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
  if (kind === 'workshop'){
    const bx = W*.48; c.fillStyle = '#5a3a24'; c.fillRect(bx - 90, y - 64, 180, 12); c.fillRect(bx - 82, y - 52, 10, 52); c.fillRect(bx + 72, y - 52, 10, 52);
    c.fillStyle = '#9aa3c8'; c.fillRect(bx - 60, y - 76, 30, 12); c.fillStyle = '#c8a050'; c.beginPath(); c.arc(bx + 30, y - 72, 8, 0, 7); c.fill();
    // gears on the wall, turning together
    for (const [gx, gy, r, d] of [[W*.8, y - 200, 40, 1], [W*.8 + 62, y - 160, 26, -1.5], [W*.8 - 50, y - 140, 22, -1.8]]){
      c.save(); c.translate(gx, gy); c.rotate(t*d*.6); c.fillStyle = '#8a6a32'; for (let i = 0; i < 10; i++){ c.rotate(Math.PI/5); c.fillRect(-4, -r - 6, 8, 10); }
      c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = '#2e2a22'; c.beginPath(); c.arc(0, 0, r*.35, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = '#3a2a1a'; c.fillRect(W*.72 - 24, y - 90, 48, 90);
  }
  if (kind === 'bathhouse'){
    const bx = W*.46; c.fillStyle = '#6a7a9a'; c.beginPath(); c.ellipse(bx, y - 40, 150, 40, 0, 0, Math.PI); c.fill(); c.fillRect(bx - 150, y - 60, 300, 20);
    c.fillStyle = '#35607e'; c.beginPath(); c.ellipse(bx, y - 60, 140, 14, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(168,224,255,.5)'; c.lineWidth = 2; c.beginPath(); c.ellipse(bx + Math.sin(t)*10, y - 61, 90, 6, 0, 0, Math.PI); c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(bx, y - 80, 140, '#a8e0ff', .07); c.restore();
    if (!reduce && Math.random() < .12) spawn({x:bx + (Math.random() - .5)*240, y:y - 70, vx:(Math.random() - .5)*10, vy:-20, life:3, r:12, smoke:true});
    if (!reduce && Math.random() < .08) spawn({x:bx + (Math.random() - .5)*200, y:y - 62, vx:0, vy:-20, life:1.5, r:4, col:'#e8f8ff'});
    const rx = W*.88; c.fillStyle = '#8a6a4a'; c.fillRect(rx - 40, y - 130, 80, 6); c.fillRect(rx - 40, y - 130, 6, 130); c.fillRect(rx + 34, y - 130, 6, 130);
    for (let i = 0; i < 3; i++){ c.fillStyle = ['#f0f0ff', '#a8e0ff', '#ffd0e0'][i]; c.fillRect(rx - 30 + i*22, y - 124, 18, 40); }
  }
  if (kind === 'armory'){
    for (const x of [W*.14, W*.86]){ c.fillStyle = '#3a2418'; c.fillRect(x - 60, y - 160, 120, 8); c.fillRect(x - 60, y - 40, 120, 8);
      for (let i = 0; i < 5; i++){ c.fillStyle = '#c8d0f0'; c.fillRect(x - 48 + i*24, y - 150, 5, 106); c.fillStyle = '#ffd36e'; c.fillRect(x - 51 + i*24, y - 156, 11, 5); } }
    const sx = W*.5; c.fillStyle = '#6a2a2a'; c.beginPath(); c.moveTo(sx - 46, y - 230); c.lineTo(sx + 46, y - 230); c.lineTo(sx + 40, y - 170); c.lineTo(sx, y - 140); c.lineTo(sx - 40, y - 170); c.fill();
    c.fillStyle = '#ffd36e'; c.fillRect(sx - 4, y - 222, 8, 70); c.fillRect(sx - 30, y - 200, 60, 8);
    c.save(); c.globalCompositeOperation = 'lighter'; glow(sx, y - 190, 80, '#c8d0f0', .15); c.restore();
  }
  if (kind === 'scriptorium'){
    for (const x of [W*.3, W*.6]){ c.fillStyle = '#4a2e1c'; c.save(); c.translate(x, y - 64); c.rotate(-.15); c.fillRect(-50, -6, 100, 10); c.restore(); c.fillRect(x - 6, y - 60, 12, 60);
      c.fillStyle = '#e9dcc0'; c.save(); c.translate(x, y - 72); c.rotate(-.15); c.fillRect(-36, -4, 72, 6); c.restore();
      c.save(); c.globalCompositeOperation = 'lighter'; glow(x + 44, y - 96, 30, '#ffe0a8', .55 + .1*Math.sin(t*6 + x)); c.restore(); c.fillStyle = '#efe6ff'; c.fillRect(x + 41, y - 92, 6, 16); }
    const sx = W*.9; c.fillStyle = '#2a1a12'; c.fillRect(sx - 50, y - 220, 100, 220);
    for (let r = 0; r < 4; r++) for (let b = 0; b < 5; b++){ c.fillStyle = ['#7a2a2a', '#2a4a7a', '#4a6a2a', '#7a6a2a'][(r*2 + b) % 4]; c.fillRect(sx - 44 + b*18, y - 210 + r*52, 14, 42); }
  }
  if (kind === 'belfry'){
    const bx = W*.5, sw = Math.sin(t*2.4)*.25;
    c.fillStyle = '#3a2418'; c.fillRect(bx - 130, y - 300, 260, 14);
    c.save(); c.translate(bx, y - 286); c.rotate(sw);
    c.fillStyle = lin(-60, 0, 60, 0, ['#8a6a2a', '#ffd36e', '#8a6a2a']); c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(-34, 70, -64, 110); c.lineTo(64, 110); c.quadraticCurveTo(34, 70, 26, 0); c.closePath(); c.fill();
    c.fillStyle = '#5a4a1a'; c.beginPath(); c.arc(0, 104, 10, 0, 7); c.fill(); c.restore();
    if (Math.abs(sw) > .24 && !reduce) for (let i = 0; i < 2; i++) spawn({x:bx + (Math.random() - .5)*120, y:y - 180, vx:(Math.random() - .5)*60, vy:-20, life:1.2, r:3, col:'#ffd36e'});
    c.save(); c.globalCompositeOperation = 'lighter'; glow(bx, y - 220, 120, '#ffd36e', .12 + .08*Math.abs(sw)*4); c.restore();
  }
  if (kind === 'alchemy'){
    const cx = W*.28; c.fillStyle = '#1a1a22'; c.beginPath(); c.ellipse(cx, y - 40, 56, 44, 0, 0, 7); c.fill(); c.fillStyle = '#5aff7a'; c.beginPath(); c.ellipse(cx, y - 74, 46, 9, 0, 0, 7); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(cx, y - 90, 90, '#9effa8', .35 + .1*Math.sin(t*5)); c.restore();
    if (!reduce && Math.random() < .3) spawn({x:cx + (Math.random() - .5)*60, y:y - 80, vx:0, vy:-30 - Math.random()*20, life:1.2, r:4 + Math.random()*4, col:'#9effa8'});
    const tx = W*.62; c.fillStyle = '#4a2e1c'; c.fillRect(tx - 80, y - 60, 160, 10); c.fillRect(tx - 72, y - 50, 8, 50); c.fillRect(tx + 64, y - 50, 8, 50);
    ['#9effa8', '#ff9ee8', '#9cc6ff', '#ffd36e'].forEach((col, i) => { const fx = tx - 54 + i*36; c.fillStyle = hexA(col, .5); c.beginPath(); c.arc(fx, y - 74, 12, 0, 7); c.fill(); c.fillRect(fx - 4, y - 96, 8, 14);
      c.save(); c.globalCompositeOperation = 'lighter'; glow(fx, y - 74, 26, col, .4 + .2*Math.sin(t*3 + i)); c.restore(); });
    const sx = W*.88; c.fillStyle = '#3a2418'; c.fillRect(sx - 50, y - 160, 100, 8); c.fillRect(sx - 50, y - 100, 100, 8);
    for (let i = 0; i < 4; i++){ c.fillStyle = 'rgba(200,240,255,.35)'; c.fillRect(sx - 42 + i*24, y - 190, 16, 30); c.fillRect(sx - 42 + i*24, y - 130, 16, 30); }
  }
  if (kind === 'dormitory'){
    for (const [i, x] of [W*.2, W*.54, W*.86].entries()){ c.fillStyle = '#4a2e1c'; c.fillRect(x - 70, y - 50, 140, 12); c.fillRect(x - 70, y - 90, 10, 90); c.fillRect(x + 60, y - 70, 10, 70);
      c.fillStyle = ['#6a5aa0', '#5a7aa0', '#a05a7a'][i]; c.fillRect(x - 58, y - 62, 118, 14); c.fillStyle = '#efe6ff'; c.beginPath(); c.ellipse(x - 40, y - 66, 18, 8, 0, 0, 7); c.fill(); }
    // someone is napping
    const nx = W*.54; c.drawImage(minionSprite(3), nx - 10, y - 96, 40, 35);
    if (!reduce && Math.random() < .03) spawn({x:nx + 20, y:y - 100, vx:12, vy:-18, life:2.5, r:4, col:'#e0c8ff'});
  }
  if (kind === 'menagerie'){
    for (const [i, x] of [W*.4, W*.76].entries()){ c.fillStyle = '#5a4a2a'; c.fillRect(x - 70, y - 20, 140, 20);
      c.fillStyle = '#c8a050'; c.fillRect(x - 74, y - 150, 148, 8);
      // something odd lives here: a glow with eyes that blink
      const ex = x + Math.sin(t*.7 + i*2)*30; c.save(); c.globalCompositeOperation = 'lighter'; glow(ex, y - 60, 50, ['#ffe08a', '#9effa8'][i], .3); c.restore();
      c.fillStyle = ['#4a3a6a', '#2a5a4a'][i]; c.beginPath(); c.ellipse(ex, y - 50, 34, 28, 0, 0, 7); c.fill();
      if (Math.sin(t*1.3 + i*4) > -.95){ c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(ex - 10, y - 56, 4, 0, 7); c.arc(ex + 10, y - 56, 4, 0, 7); c.fill(); }
      c.strokeStyle = '#8a6a32'; c.lineWidth = 4; for (let b = 0; b < 8; b++){ c.beginPath(); c.moveTo(x - 66 + b*19, y - 142); c.lineTo(x - 66 + b*19, y - 20); c.stroke(); } }
    c.fillStyle = '#c8a050'; c.beginPath(); c.ellipse(W*.12, y - 12, 50, 16, 0, Math.PI, 0); c.fill();
  }
  if (kind === 'music'){
    const hx = W*.62; c.strokeStyle = '#c8a050'; c.lineWidth = 8; c.beginPath(); c.moveTo(hx, y); c.lineTo(hx, y - 180); c.quadraticCurveTo(hx + 90, y - 190, hx + 100, y - 60); c.lineTo(hx, y); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,240,200,.7)'; for (let i = 1; i < 8; i++){ c.beginPath(); c.moveTo(hx + i*12, y - 170 + i*6); c.lineTo(hx + i*12, y - 8 - i*4); c.stroke(); }
    const sx = W*.88; c.strokeStyle = '#3a2418'; c.lineWidth = 4; c.beginPath(); c.moveTo(sx, y); c.lineTo(sx, y - 110); c.stroke(); c.fillStyle = '#e9dcc0'; c.save(); c.translate(sx, y - 120); c.rotate(-.2); c.fillRect(-30, -20, 60, 40); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(W*.5, y - 120, 160, '#ffa8d8', .1 + .05*Math.sin(t*4)); c.restore();
  }
  if (kind === 'tearoom'){ // a long table set for tea, a big teapot, and a cake stand
    const tx = W*.46; c.fillStyle = '#efe0e8'; c.fillRect(tx - 170, y - 62, 340, 12); c.fillStyle = '#5a3a2a'; c.fillRect(tx - 160, y - 50, 10, 50); c.fillRect(tx + 150, y - 50, 10, 50);
    for (let i = 0; i < 6; i++){ const cx = tx - 140 + i*56; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cx, y - 63, 12, 3, 0, 0, 7); c.fill(); c.fillRect(cx - 6, y - 74, 12, 10);
      if (!reduce && Math.random() < .02) spawn({x:cx, y:y - 78, vx:(Math.random() - .5)*6, vy:-16, life:2, r:5, smoke:true}); }
    const px = tx + 6; c.fillStyle = '#d87a8a'; c.beginPath(); c.ellipse(px, y - 92, 26, 22, 0, 0, 7); c.fill(); c.fillRect(px - 4, y - 122, 8, 10);
    c.beginPath(); c.moveTo(px + 22, y - 96); c.quadraticCurveTo(px + 44, y - 104, px + 48, y - 120); c.lineTo(px + 42, y - 120); c.quadraticCurveTo(px + 38, y - 104, px + 20, y - 90); c.fill();
    c.strokeStyle = '#d87a8a'; c.lineWidth = 5; c.beginPath(); c.arc(px - 26, y - 92, 12, Math.PI*.5, Math.PI*1.5); c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(px, y - 100, 60, '#ffc8a0', .07 + .03*Math.sin(t*3)); c.restore();
    if (!reduce && Math.random() < .1) spawn({x:px + 46, y:y - 124, vx:4, vy:-22, life:2.5, r:7, smoke:true});
    const sx = W*.86; c.strokeStyle = '#c8a050'; c.lineWidth = 3; c.beginPath(); c.moveTo(sx, y); c.lineTo(sx, y - 150); c.stroke();
    for (const [k, h] of [[0, 40], [1, 80], [2, 120]]){ const r = 34 - k*8; c.fillStyle = '#efe6ff'; c.beginPath(); c.ellipse(sx, y - h, r, 5, 0, 0, 7); c.fill();
      for (let j = 0; j < 3; j++){ c.fillStyle = ['#ffa8d8', '#ffe08a', '#c8ff9a'][(j + k) % 3]; c.beginPath(); c.arc(sx - r*.6 + j*r*.6, y - h - 6, 5, 0, 7); c.fill(); } }
  }
  if (kind === 'rooftop'){
    c.fillStyle = lin(0, 0, 0, y, ['#0c1a3a', '#2f6a8a']); c.fillRect(0, 0, W, y);
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) glow((i*271 + t*20) % W, 80 + i*30, 80, '#8ff6ee', .08); c.restore();
    c.fillStyle = '#3a3a5a'; for (let x = 0; x < W; x += 60) c.fillRect(x, y - 50, 40, 50);
  }
  c.restore();
}
