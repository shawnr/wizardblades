// The four festivals, one a season (when they fall comes from the server: clock.festivals). For eight
// game days every tower hangs garlands, something stands on the grass by the door, and from noon until
// late the apprentices dance round it. Sprites: tools/art/festivals.py. Coordinates are art pixels.
import { drawApprentice, apprenticeLook, dress, drawMinion } from './figures.js';

// icon: art/ui. centre: what stands on the grass. bits: what hangs from the garlands, in turn. string: the
// garland's own colour. lights: what glows after dark. ring: how wide the dance is.
export const FESTIVALS = {
  blossom_day: {icon:'maypole', centre:'fest_maypole', string:['#2f8a4c', '#7cc85a'], bits:['bloom_pink', 'bloom_white', 'bloom_lilac', 'bloom_white'], ring:30, ribbons:['#ff7aa8', '#ffffff', '#c8a0ff', '#ffd84a', '#7ad0ff', '#8ee07a']},
  midsummer: {icon:'bonfire', centre:'fest_bonfire', frames:3, string:['#4a7a2c', '#b8c84a'], bits:['sun', 'daisy', 'daisy'], ring:34, fire:true},
  harvest_supper: {icon:'harvest', centre:'fest_supper', string:['#8a5a24', '#d8a048'], bits:['corn', 'leaf_red', 'leaf_gold'], ring:40, candles:[[-20, 32], [18, 32]]},
  midwinter: {icon:'fir', centre:'fest_tree', string:['#1e5a3c', '#3c9a5c'], bits:['bauble_red', 'holly', 'bauble_gold', 'bauble_blue'], ring:30, twinkle:true}
};
const LIGHTS = [[255, 90, 90], [255, 214, 100], [110, 170, 255], [120, 240, 150]];
const TREE = [[-9, 14], [6, 16], [12, 22], [-3, 26], [-13, 23], [4, 34], [-7, 37], [2, 44], [-2, 53]];   // the tree's own lights, from its foot

// where the centre stands, and how much room there is each side of it: left of the door, between the edge of
// the screen and the tower (or the wizard, who stays put when something bought stands on the right)
export function spotFor(g){
  const right = g.floors[0].x0 - (g.aside ? 2 : 36), half = Math.min(56, right/2);
  return {x:Math.round(right - half), room:Math.max(16, half - 9)};
}
// is the dance on? from noon until eleven, by the game clock (m: minutes past game midnight)
export const dancing = m => m >= 720 && m < 1380;

// the garlands: one swag under every other floor's ledge from the top down, and always over the door
function garlands(floors){ const n = floors.length; return floors.filter((f, i) => i === 0 || (n - 1 - i) % 2 === 0); }
function swag(f){
  const x0 = f.x0 - 2, x1 = f.x1 + 1, loops = Math.max(2, Math.round((x1 - x0)/24)), out = [];
  for (let x = x0; x <= x1; x++){ const p = (x - x0)/(x1 - x0)*loops % 1; out.push({x, y:f.y0 + 3 + Math.round(6*4*p*(1 - p)), p}); }
  return {pts:out, loops, x0, x1};
}
const hung = (s, F) => { const n = s.loops*3, out = []; for (let k = 0; k <= n; k++){ const p = s.pts[Math.round(k/n*(s.pts.length - 1))]; out.push({x:p.x, y:p.y, k, bit:F.bits[k % F.bits.length]}); } return out; };

// g: {floors, ground, aside (the wizard has stepped to the right), folk (names), m, turn, calm (no trouble on its way)}. Behind the wizard: the garlands.
export function drawGarlands(L, key, t, g){
  const F = FESTIVALS[key]; if (!F) return 0;
  let n = 0;
  for (const [i, f] of garlands(g.floors).entries()){
    if (f.y1 < -10 || f.y0 > L.h) continue;
    const s = swag(f); n++;
    for (const p of s.pts){ L.rect(p.x, p.y - 1, 1, 4, '#120a1a'); L.rect(p.x, p.y, 1, 2, F.string[(p.x*5 + p.y*3) % 7 < 3 ? 1 : 0]); }
    for (const b of hung(s, F)) L.spr(`fest_${b.bit}`, b.x, b.y - (b.bit.startsWith('bauble') ? 0 : 2) + Math.round(Math.sin(t*1.3 + b.k + i)*.6));
  }
  return n;
}
// the thing on the grass and everyone dancing round it, back of the ring first
export function drawDance(L, key, t, g){
  const F = FESTIVALS[key]; if (!F) return null;
  const {x, room} = spotFor(g), R = Math.min(F.ring, room), y = g.ground + 5, on = g.calm && dancing(g.m), who = [];
  // up to five of the tower's apprentices, and minions to make up the ring
  const people = g.folk.slice(0, 5), all = 6, spin = t*.55;
  if (on) for (let i = 0; i < all; i++){
    const a = spin + i/all*Math.PI*2, name = people[i];
    who.push({i, name, x:Math.round(x + Math.cos(a)*R), y:Math.round(y + Math.sin(a)*8), back:Math.sin(a) < 0, flip:Math.sin(a) > 0, hop:Math.round(Math.abs(Math.sin(t*5 + i*1.3))*3)});
  }
  who.sort((a, b) => a.y - b.y);
  const ribbon = d => { if (!F.ribbons) return; const c = F.ribbons[d.i % F.ribbons.length], x1 = d.x + (d.flip ? -7 : 7), y1 = d.y - 18 - d.hop, y0 = y - 66;
    for (let k = 0; k <= 40; k++){ const p = k/40; L.rect(Math.round(x + (x1 - x)*p), Math.round(y0 + (y1 - y0)*p + 7*4*p*(1 - p)*.6), 1, 2, c); } };
  const one = d => {
    L.rect(d.x - 6, d.y, 12, 1, 'rgba(8,4,20,.35)');
    if (d.name) drawApprentice(L, dress(apprenticeLook(d.name), d.name, g.turn), d.x, d.y - d.hop, {pose:Math.sin(t*2.5 + d.i) > -.2 ? 'up' : null, frame:Math.floor(t*6 + d.i) % 4, flip:d.flip});
    else drawMinion(L, d.i, d.x, d.y - d.hop*2, {frame:Math.floor(t*6 + d.i) % 3, flip:d.flip});
  };
  for (const d of who) if (d.back){ ribbon(d); one(d); }
  L.spr(F.frames ? `${F.centre}_${Math.floor(t*7) % F.frames}` : F.centre, x, y);
  if (F.ribbons && !on) for (let i = 0; i < 6; i++) for (let k = 0; k < 44; k++) L.rect(x + Math.round((i - 2.5)*1.6 + Math.sin(t*1.2 + i + k*.12)*k*.05), y - 66 + k, 1, 1, F.ribbons[i]);
  for (const d of who) if (!d.back){ ribbon(d); one(d); }
  return {x, y, dancers:who.length, apprentices:who.filter(d => d.name).length};
}
// what glows, once the time of day has tinted everything. k: how dark it is, 0 to 1
export function festivalLights(P, key, t, g, k){
  const F = FESTIVALS[key]; if (!F) return;
  const {x} = spotFor(g), y = g.ground + 5, L = P.layer;
  if (F.fire) P.lights.push({x, y:y - 16, r:44, col:[255, 160, 70], a:.2 + (.35 + .06*Math.sin(t*9))*k});
  if (F.candles && k > .05) for (const [dx, dy] of F.candles){ L.rect(x + dx, y - dy + 12, 2, 4, '#fff6dc'); L.rect(x + dx, y - dy + 10, 2, 2, '#ffc84a'); P.lights.push({x:x + dx, y:y - dy + 11, r:18, col:[255, 196, 110], a:.5*k}); }
  if (F.twinkle) TREE.forEach(([dx, dy], i) => { const c = LIGHTS[i % 4], on = .5 + .5*Math.sin(t*2 + i*1.9); L.rect(x + dx, y - dy, 2, 2, `rgb(${c})`); P.lights.push({x:x + dx + 1, y:y - dy + 1, r:7, col:c, a:(.15 + .45*k)*on}); });
  if (k <= .05) return;
  // the garlands: lamps between the ornaments, so a festival shows from the bottom of the hill
  for (const f of garlands(g.floors)){ if (f.y1 < -10 || f.y0 > L.h) continue; for (const b of hung(swag(f), F)) if (b.k % 2){ const c = F.twinkle ? LIGHTS[(b.k >> 1) % 4] : [255, 206, 120], on = .6 + .4*Math.sin(t*2.2 + b.k*2.1); L.rect(b.x - 1, b.y + 1, 2, 2, `rgba(${c},${k*on})`); P.lights.push({x:b.x, y:b.y + 2, r:9, col:c, a:.4*k*on}); } }
}
