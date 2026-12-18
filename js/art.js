// Wizard Blades shared art. Everything is drawn in code on a canvas:
// soft shapes, light, particles, bloom and grain. No image files.
// Ported from the approved art test (art/abstract-test).
import { Layer, Bloom, pixelScale, present, lights, vignette } from './pixel.js';
export const VW = 1600, VH = 900;
export let c = null, cv = null;
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function bind(canvas){ cv = canvas; c = canvas.getContext('2d'); gpat = null; }
export const SCH = {
  fire:     {name:'Fire',     deep:'#7a1f2b', mid:'#c8402e', light:'#ffb15a'},
  hedge:    {name:'Nature',   deep:'#1f4a35', mid:'#3f8a4e', light:'#a6f28a'},
  seeing:   {name:'Seeing',   deep:'#1d2a6e', mid:'#3d5fd0', light:'#9cc6ff'},
  trickery: {name:'Trickery', deep:'#5a1d62', mid:'#b0419f', light:'#ff9ee8'},
  weather:  {name:'Weather',  deep:'#154a5a', mid:'#2f9aa8', light:'#8ff6ee'}
};
export const OPT = { hat:['cone','bent','wide','hood','crown'], beard:['long','forked','short','none'], robe:['bell','slim','cloak'], staff:['orb','crook','crystal'] };
export function rng(seed){ let s = seed>>>0 || 1; return ()=>((s = (s*1664525 + 1013904223)>>>0)/4294967296); }

// ---------- primitives ----------
export function glow(x,y,r,col,a){ const g = c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,hexA(col,a)); g.addColorStop(1,hexA(col,0)); c.fillStyle = g; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); }
export function hexA(h,a){ const n = parseInt(h.slice(1),16); return `rgba(${n>>16},${n>>8&255},${n&255},${a})`; }
export function lin(x0,y0,x1,y1,stops){ const g = c.createLinearGradient(x0,y0,x1,y1); stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s)); return g; }

// ---------- school motifs, sewn into robes ----------
export function motif(school, x, y, r){
  c.beginPath();
  if (school === 'fire'){ c.moveTo(x, y - r); c.quadraticCurveTo(x + r*.9, y + r*.2, x, y + r*.7); c.quadraticCurveTo(x - r*.9, y + r*.2, x, y - r); c.fill(); }
  else if (school === 'hedge'){ c.ellipse(x, y, r*.4, r*.85, .6, 0, 7); c.fill(); }
  else if (school === 'seeing'){ c.moveTo(x - r, y); c.quadraticCurveTo(x, y - r*.8, x + r, y); c.quadraticCurveTo(x, y + r*.8, x - r, y); c.fill(); c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x, y, r*.25, 0, 7); c.fill(); c.restore(); }
  else if (school === 'trickery'){ for (let i = 0; i < 8; i++){ const a = i*Math.PI/4, rr = i % 2 ? r*.35 : r; c.lineTo(x + Math.cos(a)*rr, y + Math.sin(a)*rr); } c.closePath(); c.fill(); }
  else { c.arc(x - r*.35, y, r*.4, 0, 7); c.arc(x + r*.1, y - r*.2, r*.5, 0, 7); c.arc(x + r*.5, y + r*.05, r*.35, 0, 7); c.fill(); }
}

// ---------- the wizard ----------
export function wizard(x, y, s, w, t, opts = {}){
  const P = SCH[w.school];
  const ph = x*.013;
  // sway grows toward the hem; the hat tip lags behind
  const sw = reduce ? 0 : Math.sin(t*1.6 + ph)*s*.05;
  const swL = reduce ? 0 : Math.sin(t*1.6 + ph - .9)*s*.09;
  const br = reduce ? 0 : Math.sin(t*2.1 + ph)*.02;
  c.save();
  // shadow + ground light pool from the staff
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, s*.72, s*.12, 0, 0, 7); c.fill();
  // breathing: squash and stretch from the feet
  c.translate(x, y); c.scale(1 - br*.6, 1 + br); c.translate(-x, -y);
  const sh = y - s*1.35, sx = x + sw*.15;
  const hx = x + s*.62 + sw*.2, hy = y - s*1.05;
  const tx = hx + sw*.35, top = y - s*2.3;
  const L = opts.light;
  // lights that land on this wizard: the staff, plus any light in the scene
  function lit(k = 1){
    c.save(); c.clip(); c.globalCompositeOperation = 'lighter';
    glow(tx, top, s*1.7, P.light, .3*k);
    if (L) glow(L.x, L.y, L.r, L.col, L.a*k);
    c.restore();
  }
  // staff (behind), tilting a little with the sway
  c.strokeStyle = '#5a3d2a'; c.lineWidth = s*.075; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx, y - s*.02); c.quadraticCurveTo(hx + sw*.1, y - s*1.2, tx, top + s*.05); c.stroke();
  c.strokeStyle = '#8a6040'; c.lineWidth = s*.02; c.beginPath(); c.moveTo(hx + s*.02, y - s*.1); c.quadraticCurveTo(hx + sw*.1 + s*.02, y - s*1.2, tx + s*.02, top + s*.1); c.stroke();
  c.lineWidth = s*.075; c.strokeStyle = '#5a3d2a';
  if (w.staff === 'crook'){ c.beginPath(); c.arc(tx - s*.15, top, s*.15, 0, Math.PI*1.15, true); c.stroke(); }
  if (w.staff === 'crystal'){ c.fillStyle = P.light; c.beginPath(); c.moveTo(tx, top - s*.32); c.quadraticCurveTo(tx + s*.13, top - s*.05, tx, top + s*.12); c.quadraticCurveTo(tx - s*.13, top - s*.05, tx, top - s*.32); c.fill(); }
  if (w.staff === 'orb'){ c.fillStyle = P.light; c.beginPath(); c.arc(tx, top - s*.05, s*.12, 0, 7); c.fill(); c.strokeStyle = '#8a6040'; c.lineWidth = s*.03; c.beginPath(); c.arc(tx, top - s*.05, s*.15, Math.PI*.15, Math.PI*.85); c.stroke(); }
  // robe: soft sides and a rolling hem
  function hem(x0, x1, yy){
    const n = 5;
    for (let i = 0; i < n; i++){
      const xm = x0 + (x1 - x0)*(i + .5)/n, xe = x0 + (x1 - x0)*(i + 1)/n;
      const wob = reduce ? 0 : Math.sin(t*2.6 + i*1.9 + ph);
      c.quadraticCurveTo(xm, yy + s*(.06 + .03*wob), xe, yy - s*.005*(i % 2));
    }
  }
  const hw = w.robe === 'slim' ? .44 : w.robe === 'bell' ? .72 : .8;
  const shw = w.robe === 'cloak' ? .34 : .27;
  c.beginPath();
  c.moveTo(sx - s*shw, sh);
  if (w.robe === 'cloak'){
    c.bezierCurveTo(sx - s*.75, sh + s*.25, x - s*.95 + sw*.7, y - s*.4, x - s*.86 + sw*1.2, y + s*.02);
  } else {
    c.bezierCurveTo(sx - s*.36, sh + s*.35, x - s*hw*.85 + sw*.6, y - s*.4, x - s*hw + sw, y);
  }
  hem(x - s*hw + sw*(w.robe === 'cloak' ? 1.2 : 1), x + s*hw + sw, y);
  c.bezierCurveTo(x + s*hw*.85 + sw*.6, y - s*.4, sx + s*.36, sh + s*.35, sx + s*shw, sh);
  c.quadraticCurveTo(sx, sh - s*.1, sx - s*shw, sh);
  c.closePath();
  c.fillStyle = lin(x - s*.8, 0, x + s*.8, 0, [P.deep, P.mid, P.deep]); c.fill();
  // fold shadows
  c.save(); c.clip();
  c.strokeStyle = hexA(P.deep, .7); c.lineWidth = s*.05;
  for (const k of [-.35, .05, .4]){ c.beginPath(); c.moveTo(sx + s*k*.4, sh + s*.3); c.quadraticCurveTo(x + s*k*.8 + sw*.5, y - s*.4, x + s*k*1.1 + sw, y + s*.05); c.stroke(); }
  if (s >= 40){
    c.fillStyle = hexA(P.light, .16);
    for (let row = 0; row < 5; row++) for (let col = -3; col <= 3; col++){
      const mx = x + col*s*.22 + (row % 2)*s*.11 + sw*(row/5), my = sh + s*.32 + row*s*.22;
      motif(w.school, mx, my, s*.055);
    }
  }
  c.globalCompositeOperation = 'lighter'; c.fillStyle = lin(x + s*.2, 0, x + s*.8, 0, [hexA(P.light,0), hexA(P.light,.4)]); c.fillRect(x - s, sh - s, s*2, s*3);
  c.restore();
  lit();
  // belt
  c.strokeStyle = 'rgba(255,211,110,.9)'; c.lineWidth = s*.05; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(x - s*.37 + sw*.4, y - s*.8); c.quadraticCurveTo(x + sw*.4, y - s*.74, x + s*.37 + sw*.4, y - s*.8); c.stroke();
  c.lineCap = 'round';
  // sleeve + hand to staff
  c.strokeStyle = P.mid; c.lineWidth = s*.17; c.beginPath(); c.moveTo(sx + s*.16, sh + s*.12); c.quadraticCurveTo(x + s*.44 + sw*.2, y - s*.92, hx - s*.04, hy); c.stroke();
  c.strokeStyle = hexA(P.light, .35); c.lineWidth = s*.05; c.beginPath(); c.moveTo(sx + s*.22, sh + s*.06); c.quadraticCurveTo(x + s*.5 + sw*.2, y - s*1.0, hx - s*.02, hy - s*.06); c.stroke();
  c.fillStyle = '#2a2140'; c.beginPath(); c.arc(hx - s*.02, hy, s*.075, 0, 7); c.fill();
  // head (a shadowed orb)
  const hdx = x + sw*.25, hdY = y - s*1.58;
  c.fillStyle = '#231a3c'; c.beginPath(); c.arc(hdx, hdY, s*.24, 0, 7); c.fill();
  const blink = (Math.sin(t*1.3 + x) > .985) ? .15 : 1;
  let mood = opts.mood || 'calm';
  if (mood === 'calm' && !reduce){ const m = Math.sin(t*.45 + ph*3); if (m > .82) mood = 'happy'; else if (opts.dozy && m < -.75) mood = 'sleepy'; }
  const eg = mood === 'surprised' ? 1.6 : mood === 'sleepy' ? .5 : 1;
  for (const d of [-1, 1]){
    const ex = hdx + d*s*.08, ey = hdY - s*.02;
    if (mood === 'happy'){ c.strokeStyle = P.light; c.lineWidth = s*.025; c.lineCap = 'round'; c.beginPath(); c.arc(ex, ey + s*.02, s*.038, Math.PI*1.1, Math.PI*1.9); c.stroke(); }
    else if (mood === 'sleepy'){ c.fillStyle = P.light; c.beginPath(); c.ellipse(ex, ey + s*.012, s*.035, s*.013, 0, 0, Math.PI); c.fill(); }
    else if (mood === 'surprised'){ c.fillStyle = P.light; c.beginPath(); c.arc(ex, ey - s*.01, s*.052, 0, 7); c.fill(); c.fillStyle = '#231a3c'; c.beginPath(); c.arc(ex, ey - s*.01, s*.018, 0, 7); c.fill(); }
    else { c.fillStyle = P.light; c.beginPath(); c.ellipse(ex, ey, s*.035, s*.035*blink, 0, 0, 7); c.fill(); }
  }
  if (opts.hit) opts.hit.box = {x:x - s*.7, y:y - s*2.4, w:s*1.5, h:s*2.4};
  // beard, tip swings
  const bt = hdx + sw*.6;
  c.fillStyle = lin(0, hdY, 0, y - s*.6, ['#ece6fa', '#a69cc8']);
  c.beginPath();
  if (w.beard === 'long'){ c.moveTo(hdx - s*.21, hdY + s*.05); c.bezierCurveTo(hdx - s*.24, y - s*1.1, bt - s*.12, y - s*.75, bt, y - s*.6); c.bezierCurveTo(bt + s*.12, y - s*.75, hdx + s*.24, y - s*1.1, hdx + s*.21, hdY + s*.05); c.quadraticCurveTo(hdx, hdY + s*.15, hdx - s*.21, hdY + s*.05); }
  else if (w.beard === 'forked'){ c.moveTo(hdx - s*.21, hdY + s*.05); c.quadraticCurveTo(hdx - s*.24, y - s*1.0, bt - s*.13, y - s*.76); c.quadraticCurveTo(bt - s*.06, y - s*.95, bt, y - s*1.04); c.quadraticCurveTo(bt + s*.06, y - s*.95, bt + s*.13, y - s*.76); c.quadraticCurveTo(hdx + s*.24, y - s*1.0, hdx + s*.21, hdY + s*.05); c.quadraticCurveTo(hdx, hdY + s*.15, hdx - s*.21, hdY + s*.05); }
  else if (w.beard === 'short'){ c.moveTo(hdx - s*.21, hdY + s*.05); c.bezierCurveTo(hdx - s*.2, hdY + s*.32, bt - s*.05, hdY + s*.42, bt, hdY + s*.42); c.bezierCurveTo(bt + s*.05, hdY + s*.42, hdx + s*.2, hdY + s*.32, hdx + s*.21, hdY + s*.05); c.quadraticCurveTo(hdx, hdY + s*.15, hdx - s*.21, hdY + s*.05); }
  if (w.beard !== 'none'){ c.fill(); lit(.25); c.save(); c.clip(); c.strokeStyle = 'rgba(120,105,170,.45)'; c.lineWidth = s*.02; for (const k of [-.1, 0, .1]){ c.beginPath(); c.moveTo(hdx + s*k, hdY + s*.14); c.quadraticCurveTo(hdx + s*k*1.3, y - s*1.1, bt + s*k*.6, y - s*.6); c.stroke(); } c.restore(); }
  // hat, tip lags behind the sway
  const hb = hdY - s*.12, hbx = hdx;
  c.fillStyle = lin(hbx - s*.5, 0, hbx + s*.5, 0, [P.deep, P.mid]);
  c.beginPath();
  if (w.hat === 'cone'){ c.ellipse(hbx, hb, s*.43, s*.085, 0, 0, 7); c.fill(); lit(); c.beginPath(); c.moveTo(hbx - s*.26, hb); c.quadraticCurveTo(hbx - s*.12, hb - s*.55, hbx + swL*.6 + s*.02, hb - s*1.02); c.quadraticCurveTo(hbx + s*.12, hb - s*.5, hbx + s*.26, hb); }
  else if (w.hat === 'bent'){ c.ellipse(hbx, hb, s*.45, s*.085, 0, 0, 7); c.fill(); lit(); c.beginPath(); c.moveTo(hbx - s*.26, hb); c.quadraticCurveTo(hbx - s*.12, hb - s*.8, hbx + s*.05 + swL*.3, hb - s*.9); c.quadraticCurveTo(hbx + s*.32 + swL, hb - s*.98, hbx + s*.44 + swL*1.3, hb - s*.7 + swL*.4); c.quadraticCurveTo(hbx + s*.2 + swL*.5, hb - s*.7, hbx + s*.12, hb - s*.5); c.quadraticCurveTo(hbx + s*.16, hb - s*.2, hbx + s*.26, hb); }
  else if (w.hat === 'wide'){ c.ellipse(hbx, hb, s*.64, s*.115, 0, 0, 7); c.fill(); lit(); c.beginPath(); c.moveTo(hbx - s*.22, hb); c.quadraticCurveTo(hbx - s*.12, hb - s*.4, hbx - s*.04 + swL*.4, hb - s*.64); c.quadraticCurveTo(hbx + s*.02 + swL*.4, hb - s*.66, hbx + s*.07 + swL*.3, hb - s*.6); c.quadraticCurveTo(hbx + s*.14, hb - s*.3, hbx + s*.22, hb); }
  else if (w.hat === 'hood'){ c.moveTo(hdx - s*.35, hdY + s*.22); c.bezierCurveTo(hdx - s*.42, hdY - s*.3, hdx - s*.2, hdY - s*.46, hdx + swL*.4, hdY - s*.5); c.bezierCurveTo(hdx + s*.2, hdY - s*.46, hdx + s*.42, hdY - s*.3, hdx + s*.35, hdY + s*.22); c.quadraticCurveTo(hdx + s*.3, hdY - s*.22, hdx, hdY - s*.28); c.quadraticCurveTo(hdx - s*.3, hdY - s*.22, hdx - s*.35, hdY + s*.22); }
  else { c.moveTo(hbx - s*.28, hb); c.lineTo(hbx - s*.3, hb - s*.32); c.quadraticCurveTo(hbx - s*.2, hb - s*.2, hbx - s*.14, hb - s*.2); c.lineTo(hbx, hb - s*.44); c.lineTo(hbx + s*.14, hb - s*.2); c.quadraticCurveTo(hbx + s*.2, hb - s*.2, hbx + s*.3, hb - s*.32); c.lineTo(hbx + s*.28, hb); }
  c.closePath(); c.fill(); lit();
  if (w.hat !== 'hood'){ c.strokeStyle = 'rgba(255,211,110,.9)'; c.lineWidth = s*.05; c.beginPath(); c.moveTo(hbx - s*.25, hb - s*.06); c.quadraticCurveTo(hbx, hb - s*.01, hbx + s*.25, hb - s*.06); c.stroke(); }
  // staff glow + glowing eyes
  c.globalCompositeOperation = 'lighter';
  const pulse = .75 + .25*Math.sin(t*3 + x);
  glow(tx, top - s*.05, s*.7, P.light, .55*pulse);
  glow(tx, top - s*.05, s*.2, '#ffffff', .55*pulse);
  glow(hdx - s*.08, hdY - s*.02, s*.12*eg, P.light, .5); glow(hdx + s*.08, hdY - s*.02, s*.12*eg, P.light, .5);
  c.restore();
  // light pool on the ground, drawn after the restore so it isn't squashed
  c.save(); c.globalCompositeOperation = 'lighter'; c.translate(tx, y); c.scale(1, .22); glow(0, 0, s*1.2, P.light, .3*pulse); c.restore();
  if (!reduce && opts.sparks !== false && Math.random() < .25) spawn({x:tx + (Math.random()-.5)*s*.2, y:top, vx:(Math.random()-.5)*s*.4, vy:-s*(.4 + Math.random()*.6), life:1.4, r:s*.03, col:P.light});
  return {hx:tx, top};
}

// ---------- particles ----------
export const parts = [];
export function spawn(p){ parts.push(Object.assign({t:0}, p)); }
export function stepParts(dt){
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = parts.length - 1; i >= 0; i--){
    const p = parts[i]; p.t += dt; if (p.t > p.life){ parts.splice(i, 1); continue; }
    p.x += p.vx*dt; p.y += p.vy*dt; if (p.g) p.vy += p.g*dt;
    const k = 1 - p.t/p.life;
    if (p.smoke){ c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgba(200,180,230,${.12*k})`; c.beginPath(); c.arc(p.x, p.y, p.r*(1 + p.t), 0, 7); c.fill(); c.globalCompositeOperation = 'lighter'; }
    else { glow(p.x, p.y, p.r*4, p.col, .5*k); c.fillStyle = hexA(p.col, k); c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
  }
  c.restore();
}

// ---------- background ----------
export function sky(t){
  c.fillStyle = lin(0, 0, 0, VH*.72, ['#0b0920', '#1e1650', '#4a2a6e', '#a0466e', '#f29a64']); c.fillRect(0, 0, VW, VH);
  const R = rng(4);
  for (let i = 0; i < 120; i++){ const x = R()*VW, y = R()*VH*.45, tw = .4 + .6*Math.abs(Math.sin(t*(.5 + R()) + i)); c.fillStyle = `rgba(255,255,255,${.7*tw*(1 - y/(VH*.45))})`; c.fillRect(x, y, 2, 2); }
  c.save(); c.globalCompositeOperation = 'lighter'; glow(1180, 560, 420, '#ffb070', .35); glow(1180, 560, 80, '#fff0c8', .9); c.restore();
}
export function ridge(base, amp, f, seed, col, t, drift){
  const R = rng(seed), ph = [R()*6, R()*6, R()*6];
  c.fillStyle = col; c.beginPath(); c.moveTo(0, VH);
  for (let x = 0; x <= VW; x += 16){ const X = x + drift; const y = base - amp*(.55*Math.sin(X*f + ph[0]) + .3*Math.sin(X*f*2.3 + ph[1]) + .15*Math.sin(X*f*5.1 + ph[2])); c.lineTo(x, y); }
  c.lineTo(VW, VH); c.closePath(); c.fill();
}

// ---------- depth: light shafts, haze, foreground ----------
export function shafts(t){
  c.save(); c.globalCompositeOperation = 'lighter';
  const sx = 1180, sy = 560;
  for (let i = 0; i < 7; i++){
    const a = -Math.PI/2 + (i - 3)*.32 + Math.sin(t*.07 + i)*.05, w = .07 + .03*Math.sin(i*2.3), L = 900;
    const al = .025 + .015*Math.sin(t*.25 + i*1.7);
    const g = c.createLinearGradient(sx, sy, sx + Math.cos(a)*L, sy + Math.sin(a)*L); g.addColorStop(0, `rgba(255,190,140,${al})`); g.addColorStop(1, 'rgba(255,190,140,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a - w)*L, sy + Math.sin(a - w)*L); c.lineTo(sx + Math.cos(a + w)*L, sy + Math.sin(a + w)*L); c.closePath(); c.fill();
  }
  c.restore();
}
export function haze(y, h, rgb, a, t){
  const g = c.createLinearGradient(0, y - h, 0, y + h*.6); g.addColorStop(0, rgb + '0)'); g.addColorStop(.6, rgb + a + ')'); g.addColorStop(1, rgb + '0)');
  c.fillStyle = g; c.fillRect(0, y - h, VW, h*1.6);
  // a few slow drifting wisps
  c.fillStyle = rgb + (a*.5) + ')';
  for (let i = 0; i < 4; i++){ const x = ((i*430 + t*(6 + i*2)) % (VW + 600)) - 300; c.beginPath(); c.ellipse(x, y + 10 - i*6, 260, 14, 0, 0, 7); c.fill(); }
}
export function foreground(t){
  const sway = reduce ? 0 : Math.sin(t*.7)*6;
  c.fillStyle = '#07051a';
  // branch reaching in from the top left
  c.beginPath(); c.moveTo(-20, -20); c.quadraticCurveTo(160, 40 + sway*.3, 330 + sway, 30 + sway*.5); c.quadraticCurveTo(170, 70 + sway*.3, -20, 120); c.fill();
  const leaves = [[60,70],[120,60],[180,52],[240,44],[300,36],[95,95],[160,82],[220,70],[40,110]];
  leaves.forEach(([lx, ly], i) => { const k = lx/330; c.beginPath(); c.ellipse(lx + sway*k, ly + 14 + sway*k*.5, 26, 11, .5 + (i % 3)*.4 + Math.sin(t*1.1 + i)*.05, 0, 7); c.fill(); });
  // grass and stones along the bottom edge
  c.beginPath(); c.moveTo(0, VH);
  for (let x = 0; x <= VW; x += 18){ const r = Math.sin(x*12.9898)*43758.5453; const h = 20 + (r - Math.floor(r))*46; const lean = reduce ? 0 : Math.sin(t*1.2 + x*.01)*5; c.lineTo(x - 6, VH - 6); c.lineTo(x + lean, VH - h); c.lineTo(x + 6, VH - 6); }
  c.lineTo(VW, VH); c.fill();
  c.beginPath(); c.ellipse(1520, VH, 140, 42, 0, 0, 7); c.ellipse(60, VH + 10, 120, 40, 0, 0, 7); c.fill();
  // a thin rim of sunset on the leaves
  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,150,120,.12)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-20, 118); c.quadraticCurveTo(170, 68 + sway*.3, 330 + sway, 30 + sway*.5); c.stroke(); c.restore();
}

// ---------- tower ----------
export const DEFAULT_FLOORS = [{h:120,w:190,k:'Hearth'},{h:110,w:170,k:'Kitchen'},{h:110,w:176,k:'Library'},{h:100,w:150,k:'Observatory'}];
export function tower(x, base, school, t, floors = DEFAULT_FLOORS){
  const P = SCH[school];
  let y = base, lean = 0;
  c.save();
  floors.forEach((f, i) => {
    lean += i ? (i % 2 ? 8 : -5) : 0;
    const cx = x + lean, top = y - f.h;
    c.beginPath(); c.moveTo(cx - f.w/2, y); c.lineTo(cx - f.w/2 + 8, top); c.lineTo(cx + f.w/2 - 8, top); c.lineTo(cx + f.w/2, y); c.closePath();
    c.fillStyle = lin(cx - f.w/2, 0, cx + f.w/2, 0, ['#3b3168', '#2a2250', '#1a1436']); c.fill();
    c.save(); c.clip(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lin(cx + f.w*.2, 0, cx + f.w/2, 0, ['rgba(255,170,110,0)', 'rgba(255,170,110,.28)']); c.fillRect(cx - f.w, top, f.w*2, f.h); c.restore();
    c.fillStyle = '#120e2c'; c.fillRect(cx - f.w/2 - 6, top - 6, f.w + 12, 10);
    if (i === 0){
      c.fillStyle = '#120e2c'; c.beginPath(); c.moveTo(cx - 30, y); c.lineTo(cx - 30, y - 60); c.arc(cx, y - 60, 30, Math.PI, 0); c.lineTo(cx + 30, y); c.fill();
      c.save(); c.globalCompositeOperation = 'lighter'; glow(cx, y - 40, 90, '#ffb060', .35 + .05*Math.sin(t*7)); glow(cx, y - 100, 26, P.light, .8); c.restore();
      c.fillStyle = P.light; c.beginPath(); c.moveTo(cx, y - 114); c.lineTo(cx + 9, y - 100); c.lineTo(cx, y - 86); c.lineTo(cx - 9, y - 100); c.fill();
    } else {
      const n = i === 3 ? 1 : 2;
      for (let k = 0; k < n; k++){
        const wx = n === 1 ? cx : cx - 34 + k*68, wy = top + f.h*.45;
        const fl = .85 + .15*Math.sin(t*(5 + k) + i*3)*Math.sin(t*2.1 + k);
        c.fillStyle = '#ffcf7a'; c.beginPath(); c.moveTo(wx - 14, wy + 22); c.lineTo(wx - 14, wy - 6); c.arc(wx, wy - 6, 14, Math.PI, 0); c.lineTo(wx + 14, wy + 22); c.fill();
        c.save(); c.globalCompositeOperation = 'lighter'; glow(wx, wy + 4, 70, '#ff9a40', .32*fl); c.restore();
      }
    }
    y = top - 4;
  });
  const tx = x + lean;
  // roof
  c.beginPath(); c.moveTo(tx - 110, y + 4); c.quadraticCurveTo(tx - 30, y - 120, tx + 10, y - 250); c.quadraticCurveTo(tx + 60, y - 290, tx + 96, y - 250); c.quadraticCurveTo(tx + 50, y - 250, tx + 40, y - 190); c.quadraticCurveTo(tx + 60, y - 80, tx + 110, y + 4); c.closePath();
  c.fillStyle = lin(tx - 110, 0, tx + 110, 0, [P.deep, P.mid, P.deep]); c.fill();
  c.save(); c.clip(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lin(tx, 0, tx + 110, 0, [hexA(P.light,0), hexA(P.light,.4)]); c.fillRect(tx - 120, y - 300, 240, 310); c.restore();
  // orbiting crystal
  const a = t*.8, ox = tx + 96 + Math.cos(a)*30, oy = y - 262 + Math.sin(a)*12;
  c.save(); c.globalCompositeOperation = 'lighter'; glow(ox, oy, 60, P.light, .5); c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(ox, oy - 14); c.lineTo(ox + 8, oy); c.lineTo(ox, oy + 14); c.lineTo(ox - 8, oy); c.fill();
  // chimney smoke and embers
  const chx = x - 104, chy = base - 238;
  c.fillStyle = '#1a1436'; c.fillRect(chx - 14, chy, 28, 50);
  if (!reduce && Math.random() < .3) spawn({x:chx, y:chy, vx:-10 - Math.random()*14, vy:-30 - Math.random()*20, life:5, r:10, smoke:true});
  if (!reduce && Math.random() < .12) spawn({x:chx, y:chy, vx:(Math.random()-.5)*30, vy:-60 - Math.random()*40, life:1.6, r:2, col:'#ffb060'});
  c.restore();
}

// ---------- goose ----------
export function goose(x, y, s, t){
  const step = reduce ? 0 : Math.sin(t*4)*s*.05;
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y, s*.5, s*.08, 0, 0, 7); c.fill();
  c.fillStyle = '#f3eefc'; c.beginPath(); c.ellipse(x + s*.1, y - s*.32, s*.45, s*.26, -.15, 0, 7); c.fill();
  c.strokeStyle = '#f3eefc'; c.lineWidth = s*.14; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - s*.2, y - s*.4); c.quadraticCurveTo(x - s*.4 + step, y - s*.7, x - s*.32 + step, y - s*.95); c.stroke();
  c.fillStyle = '#ff9a3a'; c.beginPath(); c.moveTo(x - s*.38 + step, y - s*.98); c.lineTo(x - s*.6 + step, y - s*.94); c.lineTo(x - s*.38 + step, y - s*.9); c.fill();
  c.fillStyle = '#0b0920'; c.beginPath(); c.arc(x - s*.33 + step, y - s*.98, s*.025, 0, 7); c.fill();
  c.fillStyle = '#c9c0e0'; c.beginPath(); c.ellipse(x + s*.15, y - s*.32, s*.25, s*.1, -.2, 0, 7); c.fill();
}


export function miniTower(x, y, school, t, you, floors = 1){
  const P = SCH[school], h = 46 + Math.min(10, Math.max(0, floors - 1))*7;
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, 26, 7, 0, 0, 7); c.fill();
  c.fillStyle = lin(x - 14, 0, x + 14, 0, ['#4a3f80', '#231b4a']); c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x - 11, y - h); c.lineTo(x + 11, y - h); c.lineTo(x + 14, y); c.fill();
  c.fillStyle = lin(x - 20, 0, x + 20, 0, [P.mid, P.deep]); c.beginPath(); c.moveTo(x - 20, y - h + 2); c.quadraticCurveTo(x, y - h - 24, x + 4, y - h - 40); c.quadraticCurveTo(x + 6, y - h - 24, x + 20, y - h + 2); c.fill();
  c.fillStyle = '#ffcf7a'; c.fillRect(x - 3, y - 32, 6, 9);
  for (let i = 1; i < Math.min(11, floors); i++) c.fillRect(x - 2 + (i % 2 ? 3 : -3), y - 32 - i*7, 4, 4);
  c.save(); c.globalCompositeOperation = 'lighter';
  glow(x, y - 28, 22, '#ff9a40', .22); glow(x + 4, y - h - 42, 14, P.light, .3 + .06*Math.sin(t*.8 + x));
  c.restore();
  if (you){ const r = 34 + 3*Math.sin(t*1.5); c.strokeStyle = `rgba(255,211,110,${.6 + .2*Math.sin(t*1.5)})`; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, r, r*.3, 0, 0, 7); c.stroke(); if (!reduce && Math.random() < .08) spawn({x:x + (Math.random()-.5)*30, y:y - 10, vx:0, vy:-25, life:1.5, r:2, col:'#ffd36e'}); }
}

// film grain: one noise tile, laid over the frame softly
const gn = document.createElement('canvas'); gn.width = gn.height = 192;
{ const gx = gn.getContext('2d'), id = gx.createImageData(192, 192); for (let i = 0; i < id.data.length; i += 4){ const v = Math.random()*255; id.data[i] = id.data[i+1] = id.data[i+2] = v; id.data[i+3] = 255; } gx.putImageData(id, 0, 0); }
let gpat = null;
export function grain(){
  if (!gpat) gpat = c.createPattern(gn, 'repeat');
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .07;
  const o = reduce ? 0 : Math.floor(Math.random()*192); c.translate(-o, -o); c.fillStyle = gpat; c.fillRect(0, 0, cv.width + 192, cv.height + 192); c.restore();
}
// bloom: shrink the frame, keep only the bright parts, blur by scaling, add it back
const b1 = document.createElement('canvas'), b2 = document.createElement('canvas'), x1 = b1.getContext('2d'), x2 = b2.getContext('2d');
export function bloom(k = 1){
  const w = Math.max(1, Math.round(cv.width/8)), h = Math.max(1, Math.round(cv.height/8));
  if (b1.width !== w || b1.height !== h){ b1.width = w; b1.height = h; b2.width = Math.max(1, Math.round(w/4)); b2.height = Math.max(1, Math.round(h/4)); }
  x1.globalCompositeOperation = 'copy'; x1.imageSmoothingQuality = 'high'; x1.drawImage(cv, 0, 0, w, h);
  x1.globalCompositeOperation = 'multiply'; x1.drawImage(b1, 0, 0);
  x2.globalCompositeOperation = 'copy'; x2.imageSmoothingQuality = 'high'; x2.drawImage(b1, 0, 0, b2.width, b2.height);
  c.save(); c.imageSmoothingQuality = 'high'; c.globalCompositeOperation = 'lighter';
  c.globalAlpha = .3*k; c.drawImage(b1, 0, 0, cv.width, cv.height);
  c.globalAlpha = .8*k; c.drawImage(b2, 0, 0, cv.width, cv.height);
  c.restore();
}


// ---------- pre-launch: a tower under scaffolding ----------
export function scaffold(x, base, school, t){
  const P = SCH[school];
  // the ground floor is real: the hearthstone glows already
  const w = 190, h = 120, top = base - h;
  c.beginPath(); c.moveTo(x - w/2, base); c.lineTo(x - w/2 + 8, top); c.lineTo(x + w/2 - 8, top); c.lineTo(x + w/2, base); c.closePath();
  c.fillStyle = lin(x - w/2, 0, x + w/2, 0, ['#3b3168', '#2a2250', '#1a1436']); c.fill();
  c.fillStyle = '#120e2c'; c.beginPath(); c.moveTo(x - 30, base); c.lineTo(x - 30, base - 60); c.arc(x, base - 60, 30, Math.PI, 0); c.lineTo(x + 30, base); c.fill();
  c.save(); c.globalCompositeOperation = 'lighter'; glow(x, base - 40, 90, '#ffb060', .3 + .05*Math.sin(t*7)); glow(x, base - 100, 26, P.light, .8); c.restore();
  c.fillStyle = P.light; c.beginPath(); c.moveTo(x, base - 114); c.lineTo(x + 9, base - 100); c.lineTo(x, base - 86); c.lineTo(x - 9, base - 100); c.fill();
  // scaffold poles and planks going up into the dusk
  c.strokeStyle = '#6b5236'; c.lineWidth = 7; c.lineCap = 'round';
  const H = 420;
  for (const px of [x - 110, x - 40, x + 40, x + 110]){ c.beginPath(); c.moveTo(px, base); c.lineTo(px + (px - x)*.05, base - H); c.stroke(); }
  c.lineWidth = 5;
  for (let k = 1; k <= 4; k++){ const yy = base - k*100; c.beginPath(); c.moveTo(x - 118, yy); c.lineTo(x + 118, yy); c.stroke(); c.beginPath(); c.moveTo(x - 110, yy + 100); c.lineTo(x - 40, yy); c.moveTo(x + 40, yy + 100); c.lineTo(x + 110, yy); c.stroke(); }
  // a lantern hung on the top plank, swaying
  const sw = reduce ? 0 : Math.sin(t*1.3)*6, lx = x + 70 + sw, ly = base - 380;
  c.strokeStyle = '#2a1c14'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 70, base - 400); c.lineTo(lx, ly); c.stroke();
  c.fillStyle = '#ffcf7a'; c.fillRect(lx - 7, ly, 14, 18);
  c.save(); c.globalCompositeOperation = 'lighter'; glow(lx, ly + 9, 70, '#ff9a40', .35); c.restore();
  // a pile of stones and a rolled-up roof waiting
  c.fillStyle = '#2a2250'; for (let i = 0; i < 6; i++){ c.beginPath(); c.ellipse(x - 190 + i*16, base - 8 - (i % 2)*10, 14, 10, 0, 0, 7); c.fill(); }
  c.fillStyle = lin(x + 150, 0, x + 240, 0, [P.deep, P.mid]); c.beginPath(); c.ellipse(x + 195, base - 18, 50, 18, -.1, 0, 7); c.fill();
  // the sign
  c.fillStyle = '#5a3d2a'; c.fillRect(x - 196, base - 70, 6, 70);
  c.fillStyle = '#e9dcc0'; c.save(); c.translate(x - 193, base - 92); c.rotate(-.04); c.fillRect(-70, -24, 140, 44);
  c.fillStyle = '#3a2616'; c.font = '700 13px Almendra, serif'; c.textAlign = 'center'; c.fillText('OPENING JAN 1', 0, -4); c.font = 'italic 600 12px "Alegreya Sans", sans-serif'; c.fillText('probably', 0, 13); c.restore();
}
export function miniScaffold(x, y, school, t, you){
  const P = SCH[school];
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, 26, 7, 0, 0, 7); c.fill();
  c.fillStyle = lin(x - 14, 0, x + 14, 0, ['#4a3f80', '#231b4a']); c.fillRect(x - 14, y - 18, 28, 18);
  c.strokeStyle = '#8a6a48'; c.lineWidth = 2;
  for (const px of [x - 14, x, x + 14]){ c.beginPath(); c.moveTo(px, y); c.lineTo(px, y - 54); c.stroke(); }
  for (const yy of [y - 22, y - 38, y - 54]){ c.beginPath(); c.moveTo(x - 17, yy); c.lineTo(x + 17, yy); c.stroke(); }
  c.save(); c.globalCompositeOperation = 'lighter'; glow(x, y - 10, 18, '#ff9a40', .25); glow(x + 10, y - 50, 10, P.light, .35 + .1*Math.sin(t + x)); c.restore();
  if (you){ const r = 34 + 3*Math.sin(t*1.5); c.strokeStyle = `rgba(255,211,110,${.6 + .2*Math.sin(t*1.5)})`; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, r, r*.3, 0, 0, 7); c.stroke(); }
}

// ---------- stage: sizing, the loop, finishing passes ----------
// draw(t, dt) works in a 1600x900 space. The browser pauses it while the tab is hidden; opts.idle() pauses it too.
export function stage(canvas, frame, draw, opts = {}){
  bind(canvas);
  let last = 0, on = true, k = 1, frames = 0, asleep = false;
  const times = new Float32Array(120);   // how long the last 120 frames took to draw, in ms
  // the camera maps the 1600x900 world onto the canvas: scale s, offset ox/oy in canvas pixels.
  // By default the world fills the canvas width; screens can pass opts.camera(w, h) to frame it differently.
  let cam = {s:1, ox:0, oy:0};
  const fit = () => { const cw = canvas.width, ch = canvas.height; cam = opts.camera ? opts.camera(cw, ch) || {s:cw/VW, ox:0, oy:0} : {s:cw/VW, ox:0, oy:0}; };
  // opts.res lowers the canvas resolution (a soft background needs far fewer pixels than the game)
  const resize = () => { const r = frame.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1)*(opts.res || 1); canvas.width = Math.max(1, Math.round(r.width*dpr)); canvas.height = Math.max(1, Math.round(r.height*dpr)); k = canvas.width/Math.max(1, r.width); };
  new ResizeObserver(resize).observe(frame); resize();
  // opts.idle(): nothing on screen needs the canvas (the Board, Settings), so the loop sleeps until wake()
  const loop = ts => {
    if (!on) return;
    if (opts.idle && opts.idle()){ asleep = true; last = 0; return; }
    // opts.fps() can ask for 30 frames a second when only gentle ambient motion is on screen
    const fps = opts.fps ? opts.fps() : 60;
    if (fps < 60 && last && ts/1000 - last < 1/fps - .004){ requestAnimationFrame(loop); return; }
    frames++;
    bind(canvas);
    const t = ts/1000, dt = Math.min(.05, t - last || 0); last = t;
    const t0 = performance.now();
    fit();
    // opts.pixel() returns a pixel-art draw function for this screen, or null for the old art
    const pdraw = opts.pixel ? opts.pixel() : null;
    if (pdraw){ drawPixel(pdraw, t, dt); times[frames % times.length] = performance.now() - t0; requestAnimationFrame(loop); return; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (opts.backdrop){ c.fillStyle = opts.backdrop(); c.fillRect(0, 0, canvas.width, canvas.height); }
    c.setTransform(cam.s, 0, 0, cam.s, cam.ox, cam.oy);
    draw(t, dt);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const b = typeof opts.bloom === 'function' ? opts.bloom() : (opts.bloom ?? 1);
    if (b) bloom(b);
    grain();
    const g = c.createRadialGradient(cv.width/2, cv.height/2, cv.height*.4, cv.width/2, cv.height/2, cv.height); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(5,3,20,.75)'); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    times[frames % times.length] = performance.now() - t0;
    requestAnimationFrame(loop);
  };
  // the pixel path: the screen draws on a small layer (P.layer, P.w x P.h art pixels) and lists its
  // lights in P.lights and full-resolution extras (text) in P.post; P.static is a second layer for the parts that rarely change (use .cached)
  const P = {layer:new Layer(), static:new Layer(), bloom:new Bloom(), lights:[], post:[], under:[], cam:null, scale:1, k:1, w:1, h:1, bloomK:.45, vignette:.55};
  const drawPixel = (pdraw, t, dt) => {
    // a screen can ask for bigger art pixels (pdraw.zoom(), a whole number), like the close-up floor view
    const ps = pixelScale(k)*Math.max(1, Math.round(pdraw.zoom ? pdraw.zoom() : 1)), w = Math.ceil(canvas.width/ps), h = Math.ceil(canvas.height/ps);
    P.layer.size(w, h); P.static.size(w, h); P.scale = ps; P.k = k; P.w = w; P.h = h; P.cam = cam; P.bloomK = .45; P.vignette = .55; P.lights.length = 0; P.post.length = 0; P.under.length = 0;
    P.layer.clear();
    pdraw(P, t, dt);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    // P.under: full-resolution drawing beneath the layer (the map paints its island here under its camera)
    for (const f of P.under) f(c, ps);
    present(c, P.layer, ps);
    P.bloom.update(P.static).draw(c, ps, P.bloomK);
    lights(c, P.lights, ps);
    if (P.vignette) vignette(c, P.vignette);
    // P.post: smooth full-resolution drawing on top (labels), given the canvas and the art pixel size
    for (const f of P.post) f(c, ps);
  };
  requestAnimationFrame(loop);
  // pointer position in world (1600x900) units, and back
  const toWorld = e => { fit(); const r = frame.getBoundingClientRect(); return {x:((e.clientX - r.left)*k - cam.ox)/cam.s, y:((e.clientY - r.top)*k - cam.oy)/cam.s}; };
  const toScreen = (x, y) => { fit(); const r = frame.getBoundingClientRect(); return {x:r.left + (x*cam.s + cam.ox)/k, y:r.top + (y*cam.s + cam.oy)/k}; };
  return {toWorld, toScreen, get k(){ return k; }, get frames(){ return frames; },
    // median draw time of recent frames, in ms (tests check phones stay quick)
    medianMs(){ const a = [...times.slice(0, Math.min(frames, times.length))].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, stop(){ on = false; }, wake(){ if (asleep){ asleep = false; requestAnimationFrame(loop); } }};
}
// a camera that keeps a region of the world on screen: zoom 1 = the whole width (or height) just covers
// the canvas; pan.x/pan.y in world units move the centre. Clamped so you never see past the world's edge
// when zoomed in, and centred when zoomed out past it.
export function coverCamera(cw, ch, cx, cy, zoom = 1, minS = 0){
  const s = Math.max(minS, Math.max(cw/VW, ch/VH)*zoom);
  const clamp = (o, view, world) => world <= view ? (view - world)/2 : Math.min(0, Math.max(view - world, o));
  return {s, ox:clamp(cw/2 - cx*s, cw, VW*s), oy:clamp(ch/2 - cy*s, ch, VH*s)};
}

// ---------- the world map: the Muddled Reaches ----------
// Fixed layout (seeded), shared by every player. The server checks the same
// island ellipse and mountain box when a plot is claimed.
const MR = rng(21);
export const island = [];
for (let i = 0; i < 64; i++){ const a = i/64*Math.PI*2; const r = 1 + .1*Math.sin(a*3 + 1) + .07*Math.sin(a*5 + 2) + .04*Math.sin(a*9); island.push([800 + 640*r*Math.cos(a), 470 + 350*r*Math.sin(a)]); }
const mtns = Array.from({length:14}, (_, i) => ({x:540 + i*44 + MR()*20, y:170 + Math.abs(i - 7)*10 + MR()*20, h:70 + MR()*60}));
const trees = []; for (let i = 0; i < 220; i++){ const x = 220 + MR()*1160, y = 160 + MR()*640; const dx = (x - 800)/620, dy = (y - 470)/340; if (dx*dx + dy*dy > .8) continue; if (y < 260 && x > 500 && x < 1160) continue; trees.push({x, y, r:8 + MR()*8}); }
export function plotOk(x, y){ const dx = (x - 800)/620, dy = (y - 470)/340; return dx*dx + dy*dy <= .82 && !(y < 260 && x > 500 && x < 1160); }
export function mapBase(t, towers = []){
  c.fillStyle = lin(0, 0, 0, VH, ['#0c1a3a', '#0a1430']); c.fillRect(0, 0, VW, VH);
  c.strokeStyle = 'rgba(140,190,255,.12)'; c.lineWidth = 2;
  for (let i = 0; i < 40; i++){ const R = rng(i + 3); const x = (R()*VW + t*8) % (VW + 100) - 50, y = R()*VH; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 15, y - 6, x + 30, y); c.stroke(); }
  const shape = (sc, col) => { c.fillStyle = col; c.beginPath(); island.forEach(([x, y], i) => { const X = 800 + (x - 800)*sc, Y = 470 + (y - 470)*sc; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); c.fill(); };
  shape(1.06, 'rgba(120,200,230,.18)'); shape(1.02, '#d9b98a'); shape(1.0, '#2f5a4a'); shape(.86, '#3b6e52'); shape(.6, '#4a8058');
  c.strokeStyle = '#2a6aa8'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(820, 230); c.bezierCurveTo(760, 380, 900, 460, 820, 560); c.bezierCurveTo(760, 640, 700, 700, 640, 840); c.stroke();
  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(150,210,255,.25)'; c.lineWidth = 4; c.setLineDash([20, 30]); c.lineDashOffset = reduce ? 0 : -t*30; c.stroke(); c.restore(); c.setLineDash([]);
  for (const m of mtns){ c.fillStyle = '#5a4a8a'; c.beginPath(); c.moveTo(m.x - 40, m.y); c.lineTo(m.x, m.y - m.h); c.lineTo(m.x + 40, m.y); c.fill(); c.fillStyle = '#3a2f66'; c.beginPath(); c.moveTo(m.x, m.y - m.h); c.lineTo(m.x + 40, m.y); c.lineTo(m.x + 6, m.y); c.fill(); c.fillStyle = '#efe6ff'; c.beginPath(); c.moveTo(m.x - 12, m.y - m.h*.7); c.lineTo(m.x, m.y - m.h); c.lineTo(m.x + 12, m.y - m.h*.7); c.fill(); }
  for (const tr of trees){ if (towers.some(p => Math.hypot(p.x - tr.x, p.y - tr.y) < 50)) continue; c.fillStyle = '#1f4434'; c.beginPath(); c.arc(tr.x + 3, tr.y + 3, tr.r, 0, 7); c.fill(); c.fillStyle = '#2f6a46'; c.beginPath(); c.arc(tr.x, tr.y, tr.r, 0, 7); c.fill(); c.fillStyle = 'rgba(170,240,150,.25)'; c.beginPath(); c.arc(tr.x - tr.r*.3, tr.y - tr.r*.3, tr.r*.4, 0, 7); c.fill(); }
}
// a dusk backdrop for the plot view and the gate
export function dusk(t){
  sky(t); shafts(t);
  ridge(560, 90, .004, 1, '#3a2560', t, 0); haze(560, 120, 'rgba(190,90,140,', .35, t);
  ridge(620, 60, .006, 2, '#2a1c4c', t, 0); haze(630, 90, 'rgba(120,70,150,', .3, t);
  ridge(700, 40, .009, 3, '#1c1438', t, 0);
  c.fillStyle = lin(0, 700, 0, VH, ['#1a1334', '#0e0a22']); c.fillRect(0, 700, VW, VH);
}
const flies = Array.from({length:36}, (_, i) => ({x:Math.random()*VW, y:620 + Math.random()*260, p:Math.random()*6, s:.3 + Math.random()*.5}));
export function fireflies(t){
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const f of flies){ const x = f.x + Math.sin(t*f.s + f.p)*30, y = f.y + Math.cos(t*f.s*1.3 + f.p)*16, b = Math.max(0, Math.sin(t*2*f.s + f.p*3)); glow(x, y, 14, '#d8ff8a', .7*b); }
  c.restore();
}
