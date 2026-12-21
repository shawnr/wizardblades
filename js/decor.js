// Decorations bought in the Odd Things shop, and pranks other wizards played, drawn on the
// whole-tower view. Each is a few shapes: cheap to draw, easy to tell apart.
import { c, glow } from './art.js';

export const DECOR = ['bunting', 'teapot_flag', 'banner', 'lanterns', 'window_boxes', 'ivy', 'chimes', 'fairy_lights', 'topiary',
  'vane_rooster', 'vane_dragon', 'vane_fish', 'stained_glass', 'gargoyle', 'clock', 'balloon', 'fountain', 'moat', 'statue', 'fern',
  'pride_flag'];
// the rainbow flag's six stripes, top to bottom
export const RAINBOW = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'];
export const PRANK_ART = ['goose', 'duck', 'pink', 'cloud', 'confetti', 'bubbles', 'hat', 'notes', 'snow', 'frogs', 'glitter', 'moustache', 'crows',
  'googly', 'chickens', 'cushion', 'ghost'];

const circle = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const tri = (a, b, d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.fill(); };
// the floors' outlines, bottom up: {x0, w, top, bot}; the roof's tip; where the ground is
export function drawDecor(keys, t, g){
  const {geo, cx, ground, tip, school} = g;
  if (!geo.length) return;
  const base = geo[0], topF = geo[geo.length - 1], half = base.w/2, has = new Set(keys);
  // behind or around the base first
  if (has.has('moat')){
    c.fillStyle = 'rgba(90,150,220,.55)'; c.beginPath(); c.ellipse(cx, ground + 16, half + 70, 22, 0, 0, 7); c.fill();
    c.fillStyle = '#1d1838'; c.beginPath(); c.ellipse(cx, ground + 12, half + 8, 12, 0, 0, 7); c.fill();
    const dx = cx + Math.cos(t*.3)*(half + 40), dy = ground + 16 + Math.sin(t*.3)*12;
    circle(dx, dy - 6, 9, '#ffe066'); circle(dx + 7, dy - 14, 5, '#ffe066'); tri([dx + 11, dy - 15], [dx + 17, dy - 13], [dx + 11, dy - 12], '#ff9a2a');
  }
  if (has.has('fountain')){
    const x = cx + half + 60; c.fillStyle = '#6a6488'; c.fillRect(x - 24, ground - 10, 48, 14);
    for (let k = 0; k < 6; k++){ const p = (t*.9 + k/6) % 1; circle(x + (k - 2.5)*4*p, ground - 12 - 40*p*(1 - p)*4, 3*(1 - p) + 1, 'rgba(150,200,255,.8)'); }
  }
  if (has.has('statue')){
    const x = cx - half - 60; c.fillStyle = '#8a86a8'; c.fillRect(x - 16, ground - 14, 32, 14);
    tri([x - 12, ground - 14], [x + 12, ground - 14], [x, ground - 56], '#a6a2c4'); tri([x - 10, ground - 52], [x + 10, ground - 52], [x + 2, ground - 84], '#a6a2c4');
    circle(x - 3, ground - 44, 2, '#fff'); circle(x + 3, ground - 44, 2, '#fff');
  }
  if (has.has('topiary')){
    const x = cx + half + 26; circle(x, ground - 22, 16, '#2f7a3a'); circle(x + 14, ground - 36, 10, '#2f7a3a'); circle(x + 22, ground - 44, 6, '#2f7a3a');
    tri([x - 4, ground - 36], [x + 4, ground - 36], [x, ground - 52], '#2f7a3a');
  }
  if (has.has('bunting')){
    const y = base.top + 14; c.strokeStyle = '#e8d8b0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(base.x0, y); c.quadraticCurveTo(cx, y + 18, base.x0 + base.w, y); c.stroke();
    const cols = ['#ff6a6a', '#ffd36e', '#7ad7ff', '#9cff9a'];
    for (let k = 1; k < 10; k++){ const p = k/10, x = base.x0 + base.w*p, yy = y + 18*4*p*(1 - p)*.5; tri([x - 6, yy], [x + 6, yy], [x, yy + 12], cols[k % 4]); }
  }
  if (has.has('stained_glass')){
    const wx = base.x0 + 22, ww = base.w - 44, wy = base.top + 22, wh = base.bot - base.top - 40, cols = ['#ff5a7a', '#5ab0ff', '#ffd35a', '#7aff8a', '#c07aff'];
    c.save(); c.globalAlpha = .35 + .1*Math.sin(t); for (let k = 0; k < 6; k++){ c.fillStyle = cols[k % 5]; c.fillRect(wx + ww*k/6, wy, ww/6, wh); } c.restore();
  }
  // up the walls
  geo.forEach((f, i) => {
    const h = f.bot - f.top;
    if (has.has('window_boxes')){ c.fillStyle = '#6b4a2e'; c.fillRect(f.x0 + 22, f.bot - 20, f.w - 44, 8); for (let k = 0; k < 6; k++) circle(f.x0 + 30 + k*(f.w - 60)/5, f.bot - 22, 4, ['#ff7ab0', '#ffd36e', '#ff9a5a'][k % 3]); }
    if (has.has('ivy') && i % 2 === 0){ c.strokeStyle = '#3f9a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x0 + 4, f.bot); for (let k = 1; k <= 4; k++) c.lineTo(f.x0 + 4 + (k % 2 ? 8 : 0), f.bot - h*k/4); c.stroke(); for (let k = 0; k < 4; k++) circle(f.x0 + 6 + (k % 2)*6, f.bot - h*(k + .5)/4, 4, '#4ab05a'); }
    if (has.has('lanterns') && i % 2 === 1){ for (const s of [-1, 1]){ const x = s < 0 ? f.x0 - 10 : f.x0 + f.w + 10, y = f.top + h*.4 + Math.sin(t*1.5 + i + s)*2; c.save(); c.globalCompositeOperation = 'lighter'; glow(x, y, 22, '#ffb060', .35); c.restore(); circle(x, y, 7, '#ff8a3a'); } }
    if (has.has('fairy_lights')){ for (let k = 0; k < 5; k++){ const on = (Math.sin(t*3 + k*1.7 + i) + 1)/2; circle(f.x0 + f.w + 4 - (k % 2)*3, f.bot - h*(k + .5)/5, 2.5, `rgba(255,${200 + 40*on},${120 + 100*on},${.4 + .6*on})`); } }
    if (has.has('banner') && i === Math.min(1, geo.length - 1)){ c.fillStyle = school || '#8a5aff'; c.beginPath(); c.moveTo(f.x0 + f.w - 30, f.top + 6); c.lineTo(f.x0 + f.w - 8, f.top + 6); c.lineTo(f.x0 + f.w - 8, f.top + h*1.6); c.lineTo(f.x0 + f.w - 19, f.top + h*1.4); c.lineTo(f.x0 + f.w - 30, f.top + h*1.6); c.fill(); }
    if (has.has('chimes') && i === Math.min(2, geo.length - 1)){ c.strokeStyle = '#c8d0f0'; c.lineWidth = 2; for (let k = 0; k < 4; k++){ const sw = Math.sin(t*2 + k)*4, x = f.x0 - 18 - k*5; c.beginPath(); c.moveTo(x, f.top + 10); c.lineTo(x + sw, f.top + 34 + k*4); c.stroke(); } }
    if (has.has('fern') && i === 0){ for (let k = -2; k <= 2; k++){ c.strokeStyle = '#5ac06a'; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x0 + 40, f.bot - 22); c.quadraticCurveTo(f.x0 + 40 + k*6, f.bot - 40, f.x0 + 40 + k*12, f.bot - 34 + Math.abs(k)*2); c.stroke(); } c.fillStyle = '#b0623a'; c.fillRect(f.x0 + 32, f.bot - 24, 16, 10); }
  });
  if (has.has('clock')){ const x = cx, y = topF.top + (topF.bot - topF.top)/2; circle(x, y, 22, '#efe6d0'); c.strokeStyle = '#2a2250'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t*.2)*14, y + Math.sin(t*.2)*14); c.moveTo(x, y); c.lineTo(x + Math.cos(t*.02 + 1)*9, y + Math.sin(t*.02 + 1)*9); c.stroke(); }
  if (has.has('gargoyle')){ const x = topF.x0 - 4, y = topF.top - 4; c.fillStyle = '#6a6680'; c.beginPath(); c.ellipse(x, y - 10, 12, 10, 0, 0, 7); c.fill(); tri([x - 10, y - 16], [x - 4, y - 18], [x - 9, y - 28], '#6a6680'); tri([x + 10, y - 16], [x + 4, y - 18], [x + 9, y - 28], '#6a6680'); circle(x - 4, y - 12, 2, '#ff5a5a'); circle(x + 4, y - 12, 2, '#ff5a5a'); }
  // the roof
  const vane = ['vane_rooster', 'vane_dragon', 'vane_fish'].find(k => has.has(k));
  if (vane){ const x = tip.x, y = tip.y - 10, sw = Math.sin(t*.7)*.3; c.strokeStyle = '#c8b070'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + 10); c.lineTo(x, y - 30); c.stroke();
    c.save(); c.translate(x, y - 30); c.rotate(sw); c.fillStyle = '#d8c080';
    if (vane === 'vane_rooster'){ c.beginPath(); c.ellipse(0, 0, 14, 8, 0, 0, 7); c.fill(); tri([10, -4], [18, -12], [14, 2], '#ff5a3a'); tri([-12, -2], [-22, -14], [-16, 4], '#d8c080'); }
    else if (vane === 'vane_dragon'){ c.beginPath(); c.moveTo(-20, 0); c.quadraticCurveTo(0, -16, 20, 0); c.quadraticCurveTo(0, 6, -20, 0); c.fill(); tri([-4, -6], [4, -6], [0, -20], '#d8c080'); tri([18, -2], [26, -6], [20, 4], '#d8c080'); }
    else { c.beginPath(); c.ellipse(0, 0, 14, 7, 0, 0, 7); c.fill(); tri([-12, 0], [-22, -8], [-22, 8], '#d8c080'); }
    c.restore(); }
  if (has.has('teapot_flag')){ const x = tip.x - 50, y = tip.y + 60; c.strokeStyle = '#c8c0e0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 50); c.stroke(); const wv = Math.sin(t*3)*3; c.fillStyle = '#efe6d0'; c.beginPath(); c.moveTo(x, y - 50); c.lineTo(x + 30, y - 46 + wv); c.lineTo(x, y - 34); c.fill(); circle(x + 12, y - 43, 4, '#6a4a8a'); }
  // a big rainbow flag on a tall pole on the roof's right side, rippling in the wind. Drawn in 4-unit
  // columns (one art pixel in the pixel tower) so each stripe stays a crisp band of pixels.
  if (has.has('pride_flag')){
    const x = tip.x + 32, y = tip.y + 92, top = y - 172, sw = 12, cols = 26;
    c.fillStyle = '#d8d0e8'; c.fillRect(x - 2, top - 4, 4, y - top + 4); circle(x, top - 6, 4, '#ffd36e');
    for (let k = 0; k < cols; k++){
      const p = k/cols, dy = Math.round(Math.sin(t*3 - k*.45)*6*p/4)*4;
      RAINBOW.forEach((col, j) => { c.fillStyle = col; c.fillRect(x + 2 + k*4, top + dy + j*sw, 4, sw); });
    }
  }
  if (has.has('balloon')){ const x = cx + half + 120 + Math.sin(t*.5)*10, y = topF.top - 80 + Math.cos(t*.4)*8; c.strokeStyle = 'rgba(220,210,240,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(topF.x0 + topF.w, topF.top + 10); c.lineTo(x, y + 40); c.stroke();
    for (let k = 0; k < 4; k++){ c.fillStyle = k % 2 ? '#ff6a6a' : '#ffe0a0'; c.beginPath(); c.ellipse(x, y, 28 - k*7, 32, 0, 0, 7); c.fill(); } c.fillStyle = '#8a5a3a'; c.fillRect(x - 8, y + 36, 16, 10); }
}

// pranks: tw.pranks[].art; some recolour the walls (pink), the rest are drawn over the tower
export function drawPranks(arts, t, g){
  const {geo, cx, ground, tip, W} = g;
  if (!geo.length) return;
  const base = geo[0], topF = geo[geo.length - 1], half = base.w/2, high = topF.top;
  if (arts.has('cloud')){ const x = tip.x - 30 + Math.sin(t*.4)*20, y = tip.y - 80; for (const [dx, r] of [[-30, 22], [0, 30], [30, 22]]) circle(x + dx, y, r, 'rgba(200,205,225,.9)');
    c.strokeStyle = 'rgba(140,190,255,.7)'; c.lineWidth = 2; for (let k = 0; k < 8; k++){ const p = (t*1.4 + k/8) % 1, rx = x - 40 + k*11; c.beginPath(); c.moveTo(rx, y + 20 + p*120); c.lineTo(rx - 3, y + 30 + p*120); c.stroke(); } }
  if (arts.has('duck')){ const x = tip.x, y = tip.y - 30, bob = Math.sin(t*2)*3; c.fillStyle = '#ffe066'; c.beginPath(); c.ellipse(x, y + bob, 46, 30, 0, 0, 7); c.fill(); circle(x + 34, y - 30 + bob, 22, '#ffe066'); tri([x + 52, y - 34 + bob], [x + 74, y - 28 + bob], [x + 52, y - 22 + bob], '#ff9a2a'); circle(x + 40, y - 36 + bob, 4, '#1a1436'); }
  if (arts.has('hat')){ const x = tip.x, y = tip.y + 10; tri([x - 70, y], [x + 70, y], [x + 20, y - 190], '#4a2a8a'); c.fillStyle = '#4a2a8a'; c.beginPath(); c.ellipse(x, y, 110, 16, 0, 0, 7); c.fill(); c.fillStyle = '#ffd36e'; c.fillRect(x - 60, y - 22, 120, 10); }
  if (arts.has('goose')){ const x = cx + Math.sin(t*.35)*(half + 90), y = ground + 30, face = Math.cos(t*.35) > 0 ? 1 : -1; c.save(); c.translate(x, y); c.scale(face, 1);
    c.fillStyle = '#f4f4f8'; c.beginPath(); c.ellipse(0, -14, 18, 11, 0, 0, 7); c.fill(); c.fillRect(10, -40, 6, 26); circle(14, -42, 7, '#f4f4f8'); tri([19, -44], [30, -41], [19, -38], '#ff9a2a'); c.restore(); }
  if (arts.has('frogs')){ for (let k = 0; k < 5; k++){ const x = cx - 80 + k*40, hop = Math.max(0, Math.sin(t*3 + k*1.3))*8, y = ground + 26 - hop; c.fillStyle = '#5ac05a'; c.beginPath(); c.ellipse(x, y, 10, 7, 0, 0, 7); c.fill(); circle(x - 5, y - 6, 3, '#fff'); circle(x + 5, y - 6, 3, '#fff'); } }
  if (arts.has('crows')){ for (let k = 0; k < 3; k++){ const x = topF.x0 + 20 + k*(topF.w - 40)/2, y = high - 12, face = k % 2 ? -1 : 1, hop = Math.max(0, Math.sin(t*2.1 + k*2.4))*4;
    c.save(); c.translate(x, y - hop); c.scale(face, 1); c.fillStyle = '#16141c'; c.beginPath(); c.ellipse(0, 0, 11, 7, -.2, 0, 7); c.fill();
    circle(9, -7, 5, '#16141c'); tri([13, -9], [21, -6], [13, -5], '#3a3640'); tri([-9, -2], [-18, 2], [-9, 4], '#16141c');
    circle(10, -8, 1.4, Math.sin(t*1.3 + k*2) > .95 ? '#16141c' : '#c8d0e0'); c.restore(); } }
  if (arts.has('moustache')){ const f = geo[0], x = cx, y = f.top + (f.bot - f.top)*.55; c.fillStyle = '#2a1a12'; for (const s of [-1, 1]){ c.beginPath(); c.ellipse(x + s*18, y, 18, 7, s*.3, 0, 7); c.fill(); circle(x + s*36, y - 6, 5, '#2a1a12'); } }
  // the Joke Shop's pranks
  if (arts.has('googly')) geo.forEach((f, i) => { for (const s of [-1, 1]){ const x = f.x0 + f.w/2 + s*12, y = f.top + (f.bot - f.top)*.45, a = t*2 + i + s;
    circle(x, y, 9, '#ffffff'); circle(x + Math.cos(a)*4, y + Math.sin(a)*4, 4, '#111'); } });
  if (arts.has('chickens')) geo.forEach((f, i) => { const x = (i % 2 ? f.x0 + f.w + 8 : f.x0 - 8), sw = Math.sin(t*2 + i)*.4, y = f.top + 6;
    c.save(); c.translate(x, y); c.rotate(sw); c.strokeStyle = '#c8c0a0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 14); c.stroke();
    c.fillStyle = '#ffe680'; c.beginPath(); c.ellipse(0, 26, 5, 12, 0, 0, 7); c.fill(); circle(0, 40, 4, '#ffe680'); tri([-3, 14], [3, 14], [0, 10], '#ff5a3a'); c.restore(); });
  if (arts.has('cushion')){ const x = tip.x, y = tip.y - 18, puff = 1 + .06*Math.sin(t*1.5); c.fillStyle = '#ff6a9a'; c.beginPath(); c.ellipse(x, y, 60*puff, 26/puff, 0, 0, 7); c.fill();
    c.fillStyle = '#ff9ac0'; c.beginPath(); c.ellipse(x - 14, y - 8, 22, 8, 0, 0, 7); c.fill(); c.fillStyle = '#e04a7a'; c.fillRect(x + 54*puff, y - 6, 18, 12); }
  if (arts.has('ghost')){ const x = cx + Math.sin(t*.5)*(half + 50), y = high + 40 + Math.sin(t*1.3)*10; c.fillStyle = 'rgba(245,245,255,.85)';
    c.beginPath(); c.arc(x, y, 18, Math.PI, 0); c.lineTo(x + 18, y + 26); for (let k = 0; k < 4; k++) c.lineTo(x + 18 - (k + .5)*9, y + 26 - (k % 2 ? 0 : 6)); c.lineTo(x - 18, y + 26); c.fill();
    circle(x - 6, y - 2, 3, '#222'); circle(x + 6, y - 2, 3, '#222'); }
  const fall = (n, col, r, speed, drift) => { for (let k = 0; k < n; k++){ const p = (t*speed + k*.618) % 1, x = cx + ((k*97) % 400 - 200) + Math.sin(t + k)*drift; circle(x, high - 120 + p*(ground - high + 140), r, typeof col === 'function' ? col(k) : col); } };
  if (arts.has('snow')) fall(40, 'rgba(255,255,255,.85)', 2.5, .12, 12);
  if (arts.has('confetti')) fall(36, k => ['#ff6a6a', '#ffd36e', '#7ad7ff', '#9cff9a', '#ff9ae8'][k % 5], 3, .18, 20);
  if (arts.has('glitter')){ for (let k = 0; k < 30; k++){ const on = Math.sin(t*4 + k*2.1); if (on < .6) continue; const f = geo[k % geo.length]; circle(f.x0 + ((k*53) % 100)/100*f.w, f.top + ((k*31) % 100)/100*(f.bot - f.top), 2 + on*2, '#fff6c0'); } }
  if (arts.has('bubbles')){ for (let k = 0; k < 10; k++){ const p = (t*.2 + k/10) % 1; c.strokeStyle = `rgba(200,230,255,${.8*(1 - p)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(tip.x + Math.sin(t + k)*30*p, tip.y - 20 - p*200, 5 + 6*p, 0, 7); c.stroke(); } }
  if (arts.has('notes')){ c.font = '700 22px serif'; c.textAlign = 'center'; geo.forEach((f, i) => { c.fillStyle = `rgba(255,168,216,${.5 + .4*Math.sin(t*2 + i)})`; c.fillText(i % 2 ? '♪' : '♫', f.x0 - 18, f.top + (f.bot - f.top)/2 + Math.sin(t*2 + i)*6); }); }
  void W;
}
