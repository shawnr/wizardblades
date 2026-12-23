// How strong a wizard is, and how it shows. Stats have no ceiling: each stat gets a rank word
// (rules.power.ranks, one more each time it doubles, a star per doubling past the last), and the
// four added together pick a look step (rules.power.tiers). The steps and words come from the
// server (wb.rules()); nothing here knows a threshold.
//   tier 1 a glow on the ground, 2 motes rise, 3 the feet leave the ground, 4 twinkles and a higher
//   hover, 5 a huge faint echo looms behind.
// Each stat that reaches the third rank leaves its own mark, bigger at the fourth and fifth:
//   Might blades circle the waist, Wisdom glyphs circle the hat (then a floating book),
//   Mending leaves drift down (then flowers, then rings of light), Mischief the shadow faces the
//   wrong way (then fidgets and throws confetti, then a decoy wizard flickers beside).
import { blinks, drawWizard, LIGHT, wizardLook } from './figures.js';
import { Layer } from './pixel.js';

export const STAT_KEYS = ['might', 'wisdom', 'mending', 'mischief'];
const step = (list, v) => { let i = 0; while (i + 1 < list.length && v >= list[i + 1].at) i++; return i; };
const total = st => STAT_KEYS.reduce((s, k) => s + (Number(st && st[k]) || 0), 0);

// a stat's rank: {i, word, stars}. Past the last rank, one star for every doubling.
export function rankOf(v, rules){
  const ranks = rules && rules.power && rules.power.ranks;
  if (!ranks || !ranks.length) return {i:0, word:'', stars:0};
  const i = step(ranks, v), top = ranks[ranks.length - 1].at;
  return {i, word:ranks[i].word, stars:i === ranks.length - 1 && top > 0 ? Math.floor(Math.log2(Math.max(1, v/top))) + 1 : 0};
}
export function tierOf(st, rules){
  const tiers = rules && rules.power && rules.power.tiers;
  if (!tiers || !tiers.length) return {i:0, word:''};
  const i = step(tiers, total(st));
  return {i, word:tiers[i].word};
}
// what to draw: the look step, and each stat's mark from 0 (none) to 3
export function powerOf(st, rules){
  const marks = {};
  for (const k of STAT_KEYS) marks[k] = Math.max(0, Math.min(3, rankOf(Number(st && st[k]) || 0, rules).i - 1));
  return {tier:tierOf(st, rules).i, marks};
}

let seed = 1;
const R = () => (seed = (seed*1664525 + 1013904223) >>> 0)/4294967296;
const hex = (c, k = 1) => `rgb(${Math.min(255, c[0]*k)|0},${Math.min(255, c[1]*k)|0},${Math.min(255, c[2]*k)|0})`;
const blade = (L, x, y) => { L.rect(x, y - 7, 1, 5, '#e8eef8'); L.rect(x, y - 8, 1, 1, '#ffffff'); L.rect(x - 1, y - 2, 3, 1, '#ffd36e'); L.rect(x, y - 1, 1, 2, '#8a5430'); };
const GLYPHS = [[1,0,1,0,1,0,1,0,1], [0,1,0,1,1,1,0,1,0], [1,1,1,1,0,1,1,1,1], [1,0,0,1,1,0,1,1,1], [0,1,1,1,0,0,0,1,1]];
const glyph = (L, g, x, y, col) => { for (let i = 0; i < 9; i++) if (GLYPHS[g][i]) L.rect(x + i%3 - 1, y + (i/3|0) - 1, 1, 1, col); };

// a scratch box around one wizard, so the shadow and the echo never touch a whole scene's layer
const BW = 48, BH = 64, box = new Layer(BW, BH);
function onBox(look, o){ box.clear(); drawWizard(box, look, BW/2, BH - 2, o); return box; }
function fill(col){ const X = box.x; X.save(); X.globalCompositeOperation = 'source-in'; X.fillStyle = col; X.fillRect(0, 0, BW, BH); X.restore(); }
function stamp(L, x, y, a, sx = 1){
  const X = L.x; X.save(); X.globalAlpha = a; X.imageSmoothingEnabled = false;
  X.drawImage(box.cv, 0, 0, BW, BH, Math.round(x - BW/2*sx), Math.round(y - (BH - 2)*sx), BW*sx, BH*sx); X.restore();
}

// draw the wizard with its power on a pixel Layer, feet at (x, y) on the ground; returns lights.
// power from powerOf(); t in seconds; o.frame and o.flip as for drawWizard.
export function drawPower(L, look, x, y, power, t, o = {}){
  const lk = wizardLook(look), col = LIGHT[lk.school], T = (power && power.tier) || 0, m = (power && power.marks) || {}, out = [];
  const s = o.flip ? -1 : 1, frame = o.frame || 0;
  x = Math.round(x); y = Math.round(y);
  const lift = T >= 3 ? Math.round(2 + Math.sin(t*1.6)*1.2 + (T >= 4 ? 2 : 0)) : 0, wy = y - lift;
  // Looming: a huge faint echo of the wizard behind everything
  if (T >= 5){ onBox(lk, {frame, flip:o.flip}); fill(hex(col, .55)); stamp(L, x, y + 6, .15 + Math.sin(t*.8)*.03, 2); }
  if (T >= 1) out.push({x, y:y - 4, r:12 + T*4, col, a:.10 + T*.05});
  if (T >= 3) for (let i = -6; i <= 6; i++) L.rect(x + i, y - 1, 1, 1, Math.abs(i) < 4 ? 'rgba(8,6,28,.7)' : 'rgba(8,6,28,.4)');
  // Mending: flowers between the stones, and rings of light over the ground
  if ((m.mending || 0) >= 2){
    seed = 11;
    for (let i = 0; i < 9 + m.mending*3; i++){
      const fx = x + (R() - .5)*40, fy = y - 1 + R()*4;
      L.rect(fx, fy, 1, 1, '#5fbf5a'); L.rect(fx, fy - 1, 1, 1, ['#ffd6f0', '#fff6a0', '#bfe8ff'][i % 3]);
    }
  }
  if ((m.mending || 0) >= 3){
    const p = (t*.6) % 1, rx = 4 + p*26, ry = rx*.25;
    for (let a = 0; a < 6.28; a += .18) L.rect(x + Math.cos(a)*rx, y + 1 + Math.sin(a)*ry, 1, 1, p < .7 ? '#c8ffb0' : '#5f9a58');
    out.push({x, y, r:rx, col:[166, 242, 138], a:.18*(1 - p)});
  }
  // Mischief: the shadow is not doing what the wizard is doing
  if ((m.mischief || 0) >= 1){
    onBox(lk, {flip:!o.flip, frame:m.mischief >= 2 ? Math.floor(t*1.3) & 3 : 0}); fill('#55388c');
    stamp(L, x + s*9, y + 1, .75);
  }
  // blades round the waist and glyphs round the hat, back halves behind the wizard
  const orbit = front => {
    for (let i = 0; i < (m.might || 0); i++){
      const a = t*1.4 + i*2.094, z = Math.sin(a); if ((z > 0) !== front) continue;
      const bx = x + Math.cos(a)*24, by = wy - 18 + z*3;
      blade(L, Math.round(bx), Math.round(by));
      if (front) out.push({x:bx, y:by - 6, r:4, col:[255, 240, 200], a:.35});
    }
    const ng = (m.wisdom || 0)*3;
    for (let i = 0; i < ng; i++){
      const a = -t*.9 + i*6.283/ng, z = Math.sin(a); if ((z > 0) !== front) continue;
      const gx = x + Math.cos(a)*20, gy = wy - 58 + z*3;
      glyph(L, i % GLYPHS.length, Math.round(gx), Math.round(gy), front ? '#fff2b8' : '#9a8cd8');
      if (front) out.push({x:gx, y:gy, r:4, col:[255, 230, 150], a:.25});
    }
  };
  orbit(false);
  // a decoy flickers in and out on one side, then the other
  if ((m.mischief || 0) >= 3){
    const ph = (t*.7) % 2, side = ph < 1 ? -1 : 1, a = Math.max(0, Math.sin((ph % 1)*Math.PI))*.35;
    if (a > .02){ onBox(lk, {frame, flip:side > 0}); stamp(L, x + side*27, wy, a); }
  }
  out.push(...drawWizard(L, lk, x, wy, {frame, flip:o.flip, mood:o.mood == null ? blinks(t) : o.mood}).map(g => ({...g, r:g.r + T*1.5, a:g.a + T*.06})));
  // Wisdom: eyes light up under the hat; at its height a book floats beside, turning its pages
  if ((m.wisdom || 0) >= 1) out.push({x:x + s, y:wy - 33, r:3 + m.wisdom, col:[255, 236, 150], a:.15 + m.wisdom*.12});
  if ((m.wisdom || 0) >= 3){
    const bx = x - s*24, by = wy - 34 + Math.round(Math.sin(t*1.8)*1.5), flap = Math.floor(t*3) & 1;
    L.rect(bx - 3, by, 3, 2, '#f4ecd4'); L.rect(bx + 1, by, 3, 2, '#f4ecd4'); L.rect(bx, by, 1, 3, '#8a5430');
    L.rect(flap ? bx - 3 : bx + 1, by - 1, 3, 1, '#ffffff');
    out.push({x:bx, y:by, r:6, col:[255, 230, 150], a:.35});
  }
  orbit(true);
  // motes rise in the school's colour
  if (T >= 2){
    seed = 3;
    for (let i = 0; i < 6 + T*4; i++){
      const sp = .3 + R()*.5, ph = (R() + t*sp*.25) % 1, mx = x + (R() - .5)*34 + Math.sin(t + i)*1.5;
      L.rect(mx, y - ph*60, 1, 1, ph < .8 ? hex(col, 1.15) : hex(col, .6));
    }
  }
  // Mending: leaves drift down
  if ((m.mending || 0) >= 1){
    seed = 21;
    for (let i = 0; i < m.mending*4; i++){
      const ph = (R() + t*.12) % 1, lx = x + (R() - .5)*40 + Math.sin(t*2 + i*1.7)*3;
      L.rect(lx, y - 70 + ph*68, 2, 1, i & 1 ? '#8fe07a' : '#5fbf5a');
    }
  }
  // Mischief: puffs of confetti off the hat
  if ((m.mischief || 0) >= 2){
    const ph = (t*.5) % 1;
    if (ph < .5){
      seed = 31 + Math.floor(t*.5);
      for (let i = 0; i < 10; i++){
        const a = R()*6.28, d = ph*2*(6 + R()*8);
        L.rect(x + s*4 + Math.cos(a)*d, wy - 54 + Math.sin(a)*d + ph*8, 1, 1, ['#ff9ee8', '#fff6a0', '#8ff6ee', '#ffb15a'][i % 4]);
      }
    }
  }
  // Spangled: twinkles round the whole figure
  if (T >= 4){
    seed = 41;
    for (let i = 0; i < 7; i++){
      const tx = x + (R() - .5)*44, ty = wy - 8 - R()*52, on = Math.sin(t*3 + i*2.3);
      if (on > .4){ L.rect(tx, ty, 1, 1, '#ffffff'); if (on > .8){ L.rect(tx - 1, ty, 3, 1, '#fff6c8'); L.rect(tx, ty - 1, 1, 3, '#fff6c8'); } out.push({x:tx, y:ty, r:3, col:[255, 246, 200], a:.4}); }
    }
  }
  return out;
}
