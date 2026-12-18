// The card pieces for the gate, drawn in code in a 100x100 box.
// Real ones and decoys look equally plausible on purpose.
import { c, glow, lin, wizard, goose, reduce } from './art.js';

export const DRAWERS = [
  {kind:'char', label:'Character', items:[['wizard','Wizard with staff'],['cat','Cat'],['frog','Frog'],['knight','Knight'],['goose','Goose'],['ghost','Polite ghost']]},
  {kind:'weapon', label:'Weapon', items:[['blades','Three blades'],['sword','One sword'],['wand','Wand'],['ladle','Ladle'],['axe','Axe'],['bow','Bow']]},
  {kind:'item', label:'Item', items:[['hourglass','Hourglass'],['potion','Potion'],['candle','Candle'],['key','Key'],['teacup','Teacup'],['book','Book']]},
  {kind:'fx', label:'Effects', items:[['glow','Glow spot'],['sparkle','Sparkles'],['smoke','Smoke puff'],['moon','Small moon']]}
];

const steel = () => lin(0, 0, 100, 0, ['#9aa3c8', '#eef1ff', '#8a90b8']);
const wood = '#7a5232';
function blade(x, y, ang, len){
  c.save(); c.translate(x, y); c.rotate(ang);
  c.fillStyle = steel(); c.beginPath(); c.moveTo(-4, 0); c.lineTo(-3, -len); c.lineTo(0, -len - 8); c.lineTo(3, -len); c.lineTo(4, 0); c.fill();
  c.fillStyle = '#ffd36e'; c.fillRect(-10, -2, 20, 5);
  c.fillStyle = wood; c.fillRect(-2.5, 3, 5, 14);
  c.fillStyle = '#ffd36e'; c.beginPath(); c.arc(0, 19, 3.5, 0, 7); c.fill();
  c.restore();
}
function lit(x, y, r, col, a){ c.save(); c.globalCompositeOperation = 'lighter'; glow(x, y, r, col, a); c.restore(); }

export function drawPiece(id, t){
  const p = .85 + .15*Math.sin(t*3);
  switch (id){
    case 'wizard': wizard(50, 92, 36, {school:'seeing', hat:'cone', beard:'long', robe:'bell', staff:'orb'}, t, {sparks:false}); break;
    case 'goose': goose(52, 84, 62, t); break;
    case 'cat': {
      c.fillStyle = '#4a3f80'; c.beginPath(); c.ellipse(50, 70, 24, 20, 0, 0, 7); c.fill();
      c.beginPath(); c.arc(50, 42, 16, 0, 7); c.fill();
      c.beginPath(); c.moveTo(36, 36); c.lineTo(38, 18); c.lineTo(48, 30); c.fill(); c.beginPath(); c.moveTo(64, 36); c.lineTo(62, 18); c.lineTo(52, 30); c.fill();
      c.strokeStyle = '#4a3f80'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(72, 80); c.quadraticCurveTo(92, 74, 86, 54); c.stroke();
      lit(44, 42, 8, '#c6ff7a', .9); lit(56, 42, 8, '#c6ff7a', .9); break; }
    case 'frog': {
      c.fillStyle = '#3f8a4e'; c.beginPath(); c.ellipse(50, 66, 28, 20, 0, 0, 7); c.fill();
      c.beginPath(); c.arc(38, 46, 9, 0, 7); c.arc(62, 46, 9, 0, 7); c.fill();
      c.fillStyle = '#0b0920'; c.beginPath(); c.arc(38, 46, 4, 0, 7); c.arc(62, 46, 4, 0, 7); c.fill();
      c.strokeStyle = '#1f4a35'; c.lineWidth = 2; c.beginPath(); c.arc(50, 62, 12, .2, Math.PI - .2); c.stroke();
      c.fillStyle = '#ffd36e'; c.beginPath(); c.moveTo(40, 40); c.lineTo(44, 30); c.lineTo(50, 37); c.lineTo(56, 30); c.lineTo(60, 40); c.fill(); break; }
    case 'knight': {
      c.fillStyle = lin(30, 0, 70, 0, ['#5a6290', '#c9cfee', '#5a6290']);
      c.beginPath(); c.moveTo(32, 88); c.lineTo(34, 40); c.quadraticCurveTo(50, 14, 66, 40); c.lineTo(68, 88); c.closePath(); c.fill();
      c.fillStyle = '#0b0920'; c.fillRect(38, 44, 24, 5);
      c.fillStyle = '#c8402e'; c.beginPath(); c.moveTo(50, 22); c.quadraticCurveTo(70, 6, 80, 20); c.quadraticCurveTo(66, 16, 52, 28); c.fill();
      lit(50, 46, 14, '#9cc6ff', .4); break; }
    case 'ghost': {
      const b = reduce ? 0 : Math.sin(t*2)*3;
      c.fillStyle = 'rgba(230,225,255,.85)'; c.beginPath(); c.moveTo(28, 86 + b); c.lineTo(28, 46 + b); c.arc(50, 46 + b, 22, Math.PI, 0); c.lineTo(72, 86 + b);
      for (let i = 0; i < 4; i++) c.quadraticCurveTo(72 - i*11 - 5.5, 78 + b, 72 - (i + 1)*11, 86 + b); c.fill();
      c.fillStyle = '#2a2140'; c.beginPath(); c.arc(42, 48 + b, 3.5, 0, 7); c.arc(58, 48 + b, 3.5, 0, 7); c.fill();
      c.strokeStyle = '#2a2140'; c.lineWidth = 2; c.beginPath(); c.moveTo(60, 60 + b); c.lineTo(64, 72 + b); c.stroke(); // a monocle cord
      c.beginPath(); c.arc(58, 48 + b, 6, 0, 7); c.stroke(); break; }
    case 'blades': blade(50, 70, -.55, 46); blade(50, 72, 0, 50); blade(50, 70, .55, 46); lit(50, 34, 26, '#cfe0ff', .25*p); break;
    case 'sword': blade(50, 72, .25, 54); break;
    case 'wand': c.strokeStyle = '#3a2616'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(30, 82); c.lineTo(68, 30); c.stroke(); c.fillStyle = '#ffd36e'; c.beginPath(); c.arc(68, 30, 4, 0, 7); c.fill(); lit(70, 28, 22, '#ffd36e', .5*p); break;
    case 'ladle': c.strokeStyle = '#b9aee0'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(66, 18); c.lineTo(48, 62); c.stroke(); c.fillStyle = '#b9aee0'; c.beginPath(); c.ellipse(42, 72, 16, 11, -.4, 0, 7); c.fill(); c.fillStyle = '#7d72a8'; c.beginPath(); c.ellipse(42, 70, 11, 6, -.4, 0, 7); c.fill(); break;
    case 'axe': c.strokeStyle = wood; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(36, 88); c.lineTo(58, 18); c.stroke(); c.fillStyle = steel(); c.beginPath(); c.moveTo(56, 24); c.quadraticCurveTo(86, 20, 82, 48); c.quadraticCurveTo(70, 40, 52, 40); c.fill(); break;
    case 'bow': c.strokeStyle = wood; c.lineWidth = 5; c.beginPath(); c.arc(30, 50, 38, -1.1, 1.1); c.stroke(); c.strokeStyle = '#efe8ff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(30 + 38*Math.cos(-1.1), 50 + 38*Math.sin(-1.1)); c.lineTo(30 + 38*Math.cos(1.1), 50 + 38*Math.sin(1.1)); c.stroke(); break;
    case 'hourglass': {
      c.fillStyle = wood; c.fillRect(26, 14, 48, 8); c.fillRect(26, 80, 48, 8); c.fillRect(30, 20, 5, 62); c.fillRect(65, 20, 5, 62);
      c.fillStyle = 'rgba(200,220,255,.25)'; c.beginPath(); c.moveTo(36, 22); c.quadraticCurveTo(36, 46, 50, 51); c.quadraticCurveTo(64, 46, 64, 22); c.fill(); c.beginPath(); c.moveTo(36, 80); c.quadraticCurveTo(36, 56, 50, 51); c.quadraticCurveTo(64, 56, 64, 80); c.fill();
      const k = (t*.08) % 1;
      c.fillStyle = '#ffcf7a'; c.beginPath(); c.moveTo(40 + 10*k, 30 + 16*k); c.lineTo(60 - 10*k, 30 + 16*k); c.lineTo(50, 49); c.fill();
      c.beginPath(); c.moveTo(38, 80); c.lineTo(62, 80); c.lineTo(50, 80 - 16*k); c.fill();
      if (!reduce){ c.fillRect(49.3, 50, 1.4, 30 - 16*k); }
      lit(50, 60, 26, '#ffb060', .3*p); break; }
    case 'potion': c.fillStyle = 'rgba(200,220,255,.3)'; c.beginPath(); c.arc(50, 64, 22, 0, 7); c.fill(); c.fillRect(44, 26, 12, 22); c.fillStyle = '#b0419f'; c.beginPath(); c.arc(50, 66, 18, 0, Math.PI); c.fill(); c.fillStyle = wood; c.fillRect(43, 20, 14, 8); lit(50, 66, 30, '#ff9ee8', .4*p); break;
    case 'candle': c.fillStyle = '#efe6d0'; c.fillRect(40, 44, 20, 42); c.fillStyle = '#ffcf7a'; c.beginPath(); c.ellipse(50, 34 + (reduce ? 0 : Math.sin(t*9)), 5, 9, 0, 0, 7); c.fill(); lit(50, 34, 30, '#ffb060', .55*p); break;
    case 'key': c.strokeStyle = '#ffd36e'; c.lineWidth = 6; c.beginPath(); c.arc(36, 40, 12, 0, 7); c.stroke(); c.beginPath(); c.moveTo(45, 49); c.lineTo(74, 78); c.moveTo(66, 70); c.lineTo(60, 76); c.moveTo(72, 76); c.lineTo(66, 82); c.stroke(); break;
    case 'teacup': c.fillStyle = '#e8e0ff'; c.beginPath(); c.moveTo(28, 48); c.lineTo(72, 48); c.quadraticCurveTo(70, 78, 50, 78); c.quadraticCurveTo(30, 78, 28, 48); c.fill(); c.strokeStyle = '#e8e0ff'; c.lineWidth = 5; c.beginPath(); c.arc(74, 58, 8, -1.4, 1.4); c.stroke(); c.fillStyle = '#b9aee0'; c.beginPath(); c.ellipse(50, 82, 30, 6, 0, 0, 7); c.fill(); if (!reduce){ c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(46, 42); c.quadraticCurveTo(40 + Math.sin(t*2)*4, 32, 48, 22); c.stroke(); } break;
    case 'book': c.fillStyle = '#5a1d62'; c.fillRect(24, 30, 52, 44); c.fillStyle = '#efe6d0'; c.fillRect(28, 34, 44, 36); c.fillStyle = '#5a1d62'; c.fillRect(48, 30, 4, 44); c.strokeStyle = '#b9aee0'; c.lineWidth = 1.5; for (let i = 0; i < 4; i++){ c.beginPath(); c.moveTo(32, 42 + i*7); c.lineTo(45, 42 + i*7); c.moveTo(55, 42 + i*7); c.lineTo(68, 42 + i*7); c.stroke(); } break;
    case 'glow': lit(50, 50, 40, '#b8ff9a', .5*p); lit(50, 50, 14, '#f2ffe0', .95); c.fillStyle = '#e8ffd0'; c.beginPath(); c.arc(50, 50, 6, 0, 7); c.fill(); break;
    case 'sparkle': for (const [x, y, s] of [[40, 40, 14], [64, 56, 10], [44, 68, 8]]){ const k = .7 + .3*Math.sin(t*4 + x); c.fillStyle = '#ffe9a8'; c.beginPath(); c.moveTo(x, y - s*k); c.lineTo(x + s*.25, y); c.lineTo(x, y + s*k); c.lineTo(x - s*.25, y); c.fill(); c.beginPath(); c.moveTo(x - s*k, y); c.lineTo(x, y + s*.25); c.lineTo(x + s*k, y); c.lineTo(x, y - s*.25); c.fill(); lit(x, y, s*2, '#ffd36e', .3*k); } break;
    case 'smoke': c.fillStyle = 'rgba(200,180,230,.55)'; for (const [x, y, r] of [[40, 60, 16], [56, 52, 18], [48, 40, 14], [62, 66, 12]]){ c.beginPath(); c.arc(x + (reduce ? 0 : Math.sin(t + y)*2), y, r, 0, 7); c.fill(); } break;
    case 'moon': c.fillStyle = '#f4ecc8'; c.beginPath(); c.arc(50, 50, 22, 0, 7); c.fill(); c.fillStyle = '#17123a'; c.beginPath(); c.arc(60, 44, 20, 0, 7); c.fill(); lit(44, 54, 34, '#f4ecc8', .25); break;
    case 'text': c.fillStyle = '#ffd36e'; c.font = '700 44px Almendra, serif'; c.textAlign = 'center'; c.fillText('Aa', 50, 64); break;
  }
}
