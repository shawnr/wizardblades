// What a prank does when somebody taps it. js/pranks.js draws the pranks and asks here what each is up to; the
// clock, the tap boxes and the speech come from js/antics.js. Every caper is worked out from its age alone.
import { sprite, sheet } from './pixel.js';
import { drawMinion } from './figures.js';
import { LIFE, act, at, say, stamp, splash, ramp, fade, ease, boing, ring, noise, glow, finishes } from './antics.js';

const INK = '#120a1a';
Object.assign(LIFE, {p_duck:5, p_pink:7.4, p_cloud:7, p_confetti:3.6, p_bubbles:7.4, p_hat:5, p_notes:3.6, p_snow:4.6, p_frogs:4.2, p_glitter:5.2, p_moustache:6, p_crows:5.6, p_googly:4, p_chickens:3.6, p_cushion:4.8, p_ghost:5});
finishes('p_pink', 'p_cloud', 'p_confetti', 'p_bubbles', 'p_hat', 'p_notes', 'p_snow', 'p_frogs', 'p_moustache', 'p_crows', 'p_chickens', 'p_cushion', 'p_ghost', 'p_duck', 'p_glitter');
export const SOUNDS = [...Object.keys(LIFE).filter(k => k.startsWith('p_') && k !== 'p_notes').map(k => `prk_${k.slice(2)}`), 'prk_notes_0', 'prk_notes_1'];
const TAU = Math.PI*2, hump = p => Math.sin(Math.min(1, Math.max(0, p))*Math.PI);
// a sprite stretched and turned about its own anchor
export function bend(L, name, x, y, o = {}){
  const s = sprite(name), im = s && sheet(s.s); if (!im) return; const X = L.x; X.save(); if (o.alpha != null) X.globalAlpha = Math.max(0, o.alpha);
  X.translate(Math.round(x), Math.round(y)); if (o.a) X.rotate(o.a); X.scale((o.flip ? -1 : 1)*(o.sx ?? 1), o.sy ?? 1); X.drawImage(im, s.x, s.y, s.w, s.h, -s.ax, -(o.ay ?? s.ay), s.w, s.h); X.restore();
}

// ---------------------------------------------------------------- the pink tower: what colour it is now
// one of five coats; the last is polka dots. {coat, k}: k is how far down the tower it has run, up: it is running back
export function paint(){ const a = act('p_pink'); if (!a) return null; const p = a.p; return p < .7 ? null : {coat:(a.n - 1) % 5, k:p < 6 ? ease(ramp(p, .7, 2)) : 1, back:ease(ramp(p, 6, 7.3))}; }
export const COATS = [['#5ce0b0', '#8af0cc', '#0c4434', '#b8ffe4', '#38c090'], ['#ffd84a', '#ffe88a', '#4a3408', '#fff2b0', '#e8b020'], ['#a884ff', '#c8b0ff', '#28185c', '#dcccff', '#8058e8'], ['#58b8ff', '#98d4ff', '#0c3054', '#c4e8ff', '#3090e0'], ['#ff86c4', '#ffb4da', '#4a1430', '#ffc2e2', '#ff5cae']];
export function bucket(L, x, y){
  const a = act('p_pink'), p = a ? a.p : 9, tip = a ? ease(ramp(p, 0, .3))*(1 - boing(p - 1.1, 12, 3)*(p > 1.1 ? 1 : 0)) : 0;
  bend(L, 'pr_bucket', x, y, {a:-tip*.9});
}

// ---------------------------------------------------------------- the ones that change how the prank itself is drawn
export function duck(L, x, y){
  const a = act('p_duck'); if (!a) return L.spr('pr_duck', x, y); const p = a.p;
  const down = ramp(p, 0, .14)*(p < .34 ? 1 : 1 - boing(p - .34, 15, 3.2)); bend(L, 'pr_duck', x, y, {sy:1 - .58*down, sx:1 + .34*down});
}
export function cloud(L, x, y, t, rain){
  const a = act('p_cloud'); if (!a){ rain(1); return L.spr(`pr_cloud_${(t % 5) > 4.6 ? 1 : 0}`, x, y); }
  const p = a.p, wring = ramp(p, .1, .7)*(1 - ramp(p, 1.7, 2)), sun = ease(ramp(p, 2, 2.7))*(1 - ease(ramp(p, 5.4, 6.2))), dry = p > 1.8;
  if (sun > .02){
    for (let r = 0; r < 6; r++) for (let i = 0; i <= 150; i++){ const an = Math.PI*(1 + i/150), R = 64 - r*3; if (i/150 < sun*1.1) L.rect(x + Math.cos(an)*R, y + 36 + Math.sin(an)*R*.98, 2, 3, `rgba(${['255,84,94', '255,160,64', '255,226,84', '96,214,110', '84,170,255', '186,120,255'][r]},${.62*sun})`); }
    const sx = x + 19, sy = y - 24 - sun*13; for (let i = 0; i < 12; i++){ const an = i/12*TAU + t*.7; for (let r = 15; r < 21 + (i % 2)*3; r++) L.rect(sx + Math.cos(an)*r, sy + Math.sin(an)*r, 2, 2, '#ffd23c'); }
    for (let j = -12; j <= 12; j++){ const w = Math.round(Math.sqrt(150 - j*j)); if (w > 0){ L.rect(sx - w - 1, sy + j, w*2 + 2, 1, INK); L.rect(sx - w, sy + j, w*2, 1, j < -3 ? '#fff0a0' : '#ffd84a'); } }
  }
  const back = p > 6 ? ramp(p, 6, 7) : 0; rain(p < .1 ? 1 : dry ? back : 1 + wring*2.4);
  const s = dry ? 1 - .22*sun : 1, k = Math.sin(p*19)*wring*.05; bend(L, 'pr_cloud_0', x, y - sun*4, {sx:s*(1 - wring*.42), sy:s*(1 + wring*.3), a:k});
  if (sun > .5){ const X = L.x; X.save(); X.translate(Math.round(x), Math.round(y - sun*4)); X.scale(s, s); const R = (a, b, w, h, c) => { X.fillStyle = c; X.fillRect(a, b, w, h); };
    R(-12, -20, 8, 3, '#d4dcf4'); R(3, -20, 8, 3, '#d4dcf4'); R(-5, -11, 10, 6, '#b4bfe0'); R(-5, -10, 1, 2, INK); R(-4, -8, 1, 1, INK); R(-3, -7, 6, 1, INK); R(3, -8, 1, 1, INK); R(4, -10, 1, 2, INK); R(-15, -11, 4, 2, '#ff9cc0'); R(8, -11, 4, 2, '#ff9cc0'); X.restore(); }
}
// confetti: how far time has slipped, for everything still falling. It rushes back up, then comes down in a heap
export const slip = () => { const a = act('p_confetti'); return a ? -5*Math.sin(Math.min(1, a.p/3.4)*Math.PI)**2 : 0; };
export const pileHop = k => { const a = act('p_confetti'); if (!a) return 0; const p = a.p, up = 60 + noise(k, 41)*110; return Math.max(0, up*p*1.9 - 95*p*p*1.6); };

const HATS = [[1, 0], [.72, .3], [.48, .6]];
export function hat(L, x, y){
  const a = act('p_hat'); if (!a) return L.spr('pr_hat', x, y); const p = a.p, lifts = [22, 20, 17]; let up = [];
  // each hat goes up a moment after the one over it, and they come down smallest first
  HATS.forEach(([, d], i) => { up[i] = lifts[i]*ease(ramp(p, d, d + .35))*(1 - ramp(p, 3.6 + (2 - i)*.22, 3.72 + (2 - i)*.22)**2); });
  const y2 = y - up[2], y1 = y2 - up[1], y0 = y1 - up[0];
  if (p > .8 && p < 3.8){ const by = y - 1; if (a.n % 3 === 0) stamp(L, x - 5, by - 11, PIGEON_SITS); else stamp(L, x - 5, by - 16 + (Math.sin(p*9) > .6 ? 1 : 0), RABBIT); }
  bend(L, 'pr_hat', x, y2, {sx:.48, sy:.48}); bend(L, 'pr_hat', x, y1, {sx:.72, sy:.72, a:Math.sin(p*5)*.02*(p < 3.6 ? 1 : 0)});
  const land = p > 4.16 ? 1 - .12*Math.exp(-(p - 4.16)*7)*Math.cos((p - 4.16)*20) : 1; bend(L, 'pr_hat', x, y0, {a:Math.sin(p*4 + 1)*.05*(p < 3.8 ? ramp(p, 0, .4) : 0), sy:land, sx:2 - land});
  if (p > 1.1 && p < 3.4) say(x + 40, y - 14, a.n % 3 === 0 ? 'Coo.' : a.n % 3 === 1 ? 'Do you mind?' : 'Occupied!');
}
const RABBIT = '..KK.KK.../.KWKKWK.../.KPKKPK.../.KPKKPK.../.KWKKWK.../.KWWWWK.../KWKWWKWK../KWWPPWWK../.KWWWWKK../.KWWWWWWK./KWWWWWWWK./KWWWWWWWWK/KWwWWWwWWK/KWKWWKWWK./KKKKKKKKK.', PIGEON_SITS = '..KKKKK../.KwwKVKKO/..KwSGK../KSSSSSK../KSSSSwK../.KKKKK...';
export function snowWizard(L, x, y){
  const a = act('p_snow'); if (!a) return L.spr('pr_snow_wizard', x, y); const p = a.p, wind = ramp(p, 0, .4)*(1 - ramp(p, .5, .6)), laugh = p > 1.3 && p < 3.6 ? Math.abs(Math.sin(p*13))*.05 : 0;
  bend(L, 'pr_snow_wizard', x, y, {a:wind*.24 - (p > .5 ? .16*Math.exp(-(p - .5)*4) : 0), sy:1 - laugh, sx:1 + laugh}); if (p > 1.4 && p < 3.4) say(x - 2, y - 74, a.n % 3 === 0 ? 'Got you!' : 'Tee hee!');
}
// how a frog holds itself: {sing, hop}. One frog jumps the gun, and then they all come in
export function frog(k){ const a = act('p_frogs'); if (!a) return null; const p = a.p, me = k === (a.k ?? 2), solo = p > .75 && p < 1.05, all = p > 1.7 && p < 3.7;
  return {sing:(me && solo) || (all && (p < 2.9 || k === 2 || Math.sin(p*20) > 0)) ? 1 : 0, hop:Math.round(p > 1.7 && p < 2.2 ? hump((p - 1.7)/.5)*22 : me && solo ? 3 : all ? Math.abs(Math.sin((p - 2.2)*7 + k*.8))*5 : 0)}; }
// one rubber chicken: pulled down like elastic, let go, twice over its perch, and a lot of dangling
export function chicken(L, x, y, i, side, t, flip){
  const a = act('p_chickens'), id = `${i}${side}`; if (!a) return false; const p = a.p, me = a.id === id;
  if (me){ const pull = ramp(p, 0, .45)*(p < .6 ? 1 : 1 - boing(p - .6, 16, 3)), spin = ease(ramp(p, .62, 1.7))*TAU*2; bend(L, 'pr_chicken_1', x, y, {ay:1, sy:1 + 1.15*pull, sx:1 - .3*Math.max(0, pull), a:(spin + (p > 1.7 ? ring(p - 1.7, 8, 1.6)*.5 : 0))*-side, flip}); return true; }
  const q = p - 1.1 - Math.abs(i - (a.i || 0))*.22 - (side === a.side ? 0 : .11); if (q < 0) return false;
  bend(L, 'pr_chicken_1', x, y, {ay:1, a:ring(q, 13, 2)*.45*side, sy:1 + ring(q, 22, 4)*.28, flip}); return true;
}
export function cushion(L, x, y, idle){
  const a = act('p_cushion'); if (!a) return idle(); const p = a.p;
  if (p < .32) return bend(L, 'pr_cushion_0', x, y, {sy:1 - .62*ease(p/.32), sx:1 + .2*ease(p/.32)});
  const path = q => { const h = hump(q); return [x + Math.sin(q*TAU*1.5)*62*h**.7, y - 74*h**.8 - Math.sin(q*TAU*2.5)*16*h]; };
  if (p < 3.5){ const q = ramp(p, .32, 3.5), [px, py] = path(q), [nx, ny] = path(Math.min(1, q + .012)), s = 1 - .52*ramp(q, 0, .8), an = Math.atan2(ny - py, nx - px);
    for (let k = 1; k < 13; k++){ const z = q - k*.016; if (z < 0) break; const [sx, sy] = path(z); L.spr(`pr_puff_${k > 5 ? 1 : 0}`, sx + (noise(k, 3) - .5)*10, sy - 12 + k*.7, {alpha:.95 - k*.07}); }
    bend(L, 'pr_cushion_1', px, py - 16, {ay:23, sx:s, sy:s*(1 + Math.sin(p*46)*.09), a:an + Math.PI}); return; }
  const q = p - 3.5, s = .48 + .52*boing(q, 13, 4); bend(L, 'pr_cushion_0', x, y, {sx:s, sy:s}); if (q > .2) say(x + 6, y - 60, 'Pardon!');
}
export function ghost(L, q, t){
  const a = act('p_ghost'); if (!a) return false; const p = a.p, big = ease(ramp(p, .1, .45))*(1 - ease(ramp(p, 1.5, 1.8))), small = ramp(p, 1.7, 2)*(1 - ease(ramp(p, 4.2, 4.9))), s = 1 + big*.9 - small*.42, sh = big*Math.sin(p*50)*1.5;
  bend(L, `pr_ghost_${Math.floor(t*(big ? 9 : 2)) % 2}`, q.x + sh, q.y + small*2, {sx:s*(1 - big*.05), sy:s, alpha:.96, flip:!q.right});
  if (p > .35 && p < 1.5) say(q.x, q.y - 92, 'BOO!'); else if (p > 1.9 && p < 3.1) say(q.x + 22, q.y - 36, 'Was that too much?'); else if (p >= 3.1 && p < 4.7) say(q.x + 22, q.y - 36, 'I am so sorry.');
  return true;
}
// the eyes in one window: which way the pupil points (0 right, then clockwise), and how far they are out on their springs
export function eye(w, s, i, j){
  const a = act('p_googly'); if (!a) return null; const p = a.p, x = w.x - 6 + s*12, look = ((Math.round(Math.atan2(a.y - w.y, a.x - x)/(Math.PI/4)) % 8) + 8) % 8, me = Math.abs(a.wx - w.x) < 1 && Math.abs(a.wy - w.y) < 1;
  const out = me && p > 1.1 ? (p < 3.1 ? boing(p - 1.1, 13, 2.2) : 1 - ease(ramp(p, 3.1, 3.4))) : 0;
  return {look:me ? (p < 1.1 ? 2 : (Math.floor(p*(p < 2.4 ? 16 : 7)) + s*4) % 8) : p < 1.3 ? look : p < 2.7 ? (Math.floor(p*14) + i + s) % 8 : look, out};
}
export function springEye(L, x, y, s, out, look, t){
  const dir = s ? 1 : -1, ex = x + dir*out*15, ey = y + out*12 + Math.sin(t*9 + s)*out*2, n = Math.round(out*16);
  for (let k = 0; k <= n*2; k++){ const q = k/(n*2 || 1); L.rect(x + (ex - x)*q + Math.sin(k*1.5)*3, y + (ey - y)*q, 2, 1, k % 2 ? '#c8ccdc' : '#686c84'); }
  bend(L, `pr_googly_${look}`, ex, ey, {sx:1 + out*.55, sy:1 + out*.55});
}
// where the moustache is: on the portrait, or out for a fly round
export function moustache(L, x, y, t, face){
  const a = act('p_moustache'); if (!a) return L.spr('pr_moustache', x, y - (Math.sin(t*2) > .92 ? 1 : 0)); const p = a.p;
  if (p < .5) return bend(L, 'pr_moustache', x + Math.sin(p*70)*1.5, y, {sy:1 + Math.sin(p*50)*.3});
  if (p > 4.9) return bend(L, 'pr_moustache', x, y, {sx:1 + ring(p - 4.9, 20, 5)*.4, sy:1 - ring(p - 4.9, 20, 5)*.4});
  const visit = a.n % 3 === 0, on = visit && p > 1.6 && p < 3.6; let mx, my;
  if (visit){ const go = ease(ramp(p, .5, 1.6)), back = ease(ramp(p, 3.6, 4.9)), k = go - back; mx = x + (face.x - x)*k; my = y + (face.y - y)*k - hump(p < 2 ? go : back)*34; }
  else { const q = ramp(p, .5, 4.9), h = hump(q); mx = x + Math.sin(q*TAU*2)*74*h**.6; my = y - 64*h - Math.sin(q*TAU*3)*18*h; }
  bend(L, 'pr_moustache', mx, my, on ? {sy:1} : {ay:5, sy:.55 + Math.abs(Math.sin(p*17))*.9, sx:.85 + Math.cos(p*17)**2*.25, a:Math.sin(p*5)*.25});
  if (p > .8 && p < 2.6 && !on) say(x + 34, y + 12, 'Come back!'); if (on && p > 1.9) say(face.x, face.y - 40, 'Rather dashing.');
}
// a crow in the air: its own body, feet dangling, with a wing beating
export function flap(L, x, y, t, k, flip){
  L.spr('pr_crow_1', x, y, {flip}); const up = Math.sin(t*22 + k) > 0, d = flip ? 1 : -1;
  for (let i = 0; i < 19; i++){ const h = Math.round(i < 13 ? 4 + i*.95 : (19 - i)*2.6), wx = x + d*(i - 8), wy = y - 14 - (up ? h : 0); L.rect(wx, wy - 1, 1, h + 2, INK); L.rect(wx, wy, 1, h, i % 4 === 3 ? '#1c2238' : up ? '#46527c' : '#343c60'); }
}
export function crowPath(k, x, y, g){ const a = act('p_crows'); if (!a) return null; const p = a.p, t0 = k*.05, back = 3.5 + k*.24; if (p < t0 || p > back) return {down:true, p};
  const q = (p - t0)/(back - t0), h = hump(q)**.6, an = q*TAU*(k % 2 ? 1.5 : -1.5) + k*1.7; return {x:x + (g.cx + Math.cos(an)*(66 + k*7) - x)*h, y:y + (g.tip.y + 22 + Math.sin(an)*30 - k*5 - y)*h, flip:Math.sin(an)*(k % 2 ? 1 : -1) > 0, p}; }

// ---------------------------------------------------------------- everything loose, over the light
const SHAPES = [
  u => { const k = Math.floor(u*10), f = u*10 - k, pt = j => { const r = j % 2 ? .42 : 1, an = j/10*TAU - Math.PI/2; return [Math.cos(an)*r, Math.sin(an)*r]; }, [a, b] = pt(k), [c, d] = pt(k + 1); return [a + (c - a)*f, b + (d - b)*f]; },
  u => { const s = u*TAU; return [Math.sin(s)**3, -(13*Math.cos(s) - 5*Math.cos(2*s) - 2*Math.cos(3*s) - Math.cos(4*s))/16]; },
  u => poly([[-1, .72], [-.48, .5], [-.2, -.5], [.3, -1], [.16, -.4], [.5, .5], [1, .72], [.4, .88], [-.4, .88]], u),
  u => { const s = u*TAU; return u < .62 ? [Math.cos(u/.62*Math.PI*1.4 + .95), Math.sin(u/.62*Math.PI*1.4 + .95)] : (v => [.58*Math.cos(v) + .38, .78*Math.sin(v) - .02])(-1.2 - (u - .62)/.38*(TAU - 2.5) + (s ? 0 : 0)); },
];
function poly(p, u){ const k = Math.floor(u*p.length) % p.length, f = u*p.length - Math.floor(u*p.length), a = p[k], b = p[(k + 1) % p.length]; return [a[0] + (b[0] - a[0])*f, a[1] + (b[1] - a[1])*f]; }
export function drawCapers(P, t, g, arts){
  const L = P.layer, X = L.x; let a, s; const top = g.tip.y, base = g.floors[0]; if (!base) return;
  if (arts.has('duck') && (a = act('p_duck'))) for (let k = 0; k < 5; k++){ // ducklings, out of nowhere, down the roof and away
    const p = a.p - .36 - k*.17, dir = k % 2 ? 1 : -1; if (p < 0) continue; const y0 = top - 14, gy = g.ground + 5, up = 58 + noise(k)*22, y = y0 - up*p + 75*p*p, land = (up + Math.sqrt(up*up + 300*(gy - y0)))/150, x = g.tip.x + dir*(6 + Math.min(p, land)*(22 + k*4) + Math.max(0, p - land)*27);
    L.spr('dec_duck', x, p < land ? y : gy - Math.abs(Math.sin((p - land)*11))*3, {flip:dir < 0, alpha:fade(a.p, 5, .6)}); }
  if (a = act('p_duck')){ if (a.p > .3 && a.p < 1.6) say(g.tip.x, top - 62, a.n % 3 === 0 ? 'QUACK.' : 'Squeak!'); }
  if (arts.has('pink') && (a = act('p_pink')) && a.p > .2 && a.p < 1.5){ const col = COATS[(a.n - 1) % 5], x0 = base.x1 + 4, y0 = g.ground - 12; // a great arc of paint, from the bucket to the roof
    for (let k = 0; k < 260; k++){ const q = (a.p - .2)*1.5 - noise(k, 2)*.45; if (q < 0 || q > 1) continue; const x = x0 + (g.tip.x - x0)*q + (noise(k, 4) - .5)*(8 + 40*q), y = y0 + (top + 4 - y0)*q - hump(q)*46 + (noise(k, 5) - .5)*16; const r = k % 3 ? 2 : 4; L.rect(x, y, r, r, col[k % 2 ? 0 : 3]); } }
  if (arts.has('confetti') && (a = act('p_confetti'))){ const p = a.p; s = at.p_confetti;
    if (a.n % 3 === 0 && p > .3 && p < 3.4 && s){ const up = hump(ramp(p, .3, 3.4))**.5*13; X.save(); X.beginPath(); X.rect(s.x - 20, s.y - 60, 40, 62); X.clip(); drawMinion(L, 3, s.x, s.y + 14 - up, {frame:Math.floor(t*8) % 3}); for (let j = 0; j < 9; j++) L.rect(s.x - j*.5, s.y - 10 - up + j, Math.max(1, j), 1, j % 3 ? '#ff4a5e' : '#ffd23c'); X.restore(); if (p > .9 && p < 2.6) say(s.x + 6, s.y - 42, 'Surprise!'); }
    for (let k = 0; k < 190; k++){ const q = p - noise(k, 7)*.25, up = 90 + noise(k, 2)*190, vy = up*q*1.5 - 62*q*q; if (q < 0 || vy < 0) continue; // a geyser of it
      L.rect(g.cx + (noise(k, 1)*2 - 1)*(18 + q*62) + Math.sin(q*6 + k)*5, g.ground + 4 - vy, k % 3 ? 2 : 3, Math.floor(t*9 + k) % 3 ? 3 : 1, ['#ff4a5e', '#ffd23c', '#3ad0ff', '#5ae07a', '#ff7ae0', '#ffffff'][k % 6]); }
    if (p < .5) for (let k = 0; k < 26; k++){ const an = Math.PI*(1.12 + noise(k)*.76), r = 8 + p*170*(.4 + noise(k, 2)*.6); L.rect((s ? s.x : g.cx) + Math.cos(an)*r, g.ground + Math.sin(an)*r, 2, 3, `rgba(255,255,255,${1 - p*2})`); } }
  if (arts.has('bubbles') && (a = act('p_bubbles')) && (s = at.p_bubbles)){ // blows one big bubble, with somebody in it
    const p = a.p, x = s.x + Math.sin(p*1.7)*Math.min(12, p*4), r = 19*ease(ramp(p, .1, 1.3)), rise = 72*ease(ramp(p, 1.2, 4)), y = s.y - r - rise, pop = 4.2;
    if (p < pop){ const wob = Math.sin(p*9)*(p < 2 ? 1.6 : .8); if (r > 11) drawMinion(L, 3, x, y + 8 - Math.abs(Math.sin(t*5))*2, {frame:Math.floor(t*6) % 3}); X.save(); X.globalAlpha = .22; X.fillStyle = '#bfe8ff'; X.beginPath(); X.ellipse(Math.round(x), Math.round(y), Math.max(0, r + wob), Math.max(0, r - wob), 0, 0, TAU); X.fill(); X.restore();
      for (let i = 0; i < 110; i++){ const an = i/110*TAU; L.rect(x + Math.cos(an)*(r + wob), y + Math.sin(an)*(r - wob), 1, 1, ['#ffffff', '#ffc4ec', '#bfe8ff', '#c8ffe0', '#fff0b0'][Math.floor(i/22 + t*1.5) % 5]); } if (r > 8){ L.rect(x - r*.55, y - r*.6, 4, 2, '#ffffff'); L.rect(x - r*.7, y - r*.35, 2, 4, '#ffffff'); } if (p > 2 && p < 3.6) say(x + 4, y - 32, 'Wheee!'); }
    else { const q = p - pop, fall = ease(ramp(q, .1, 3))*(rise + 14), mx = x + Math.sin(q*3)*9*(1 - ramp(q, 2.2, 3)), my = y + r + fall - 6; if (q < .35) for (let i = 0; i < 16; i++){ const an = i/16*TAU; L.rect(x + Math.cos(an)*(19 + q*60), y + Math.sin(an)*(19 + q*60), 2, 2, `rgba(220,244,255,${1 - q*2.8})`); }
      if (my < s.y + 8){ drawMinion(L, 3, mx, my, {frame:0}); for (let i = -11; i <= 11; i++){ const h = Math.round(Math.sqrt(130 - i*i)*.62); L.rect(mx + i, my - 25 - h, 1, h, Math.floor((i + 11)/5) % 2 ? '#fff4dc' : '#e8423c'); } for (const i of [-10, 10]) for (let j = 0; j < 9; j++) L.rect(mx + i*(1 - j/10), my - 25 + j, 1, 1, '#fff4dc'); if (q > .7 && q < 2.2) say(mx + 6, my - 46, 'Again!'); } } }
  if (arts.has('notes') && (a = act('p_notes'))){ const n = g.floors.length, seq = [...Array(n).keys(), ...[...Array(n).keys()].reverse()]; // the floors light like piano keys, up and down
    seq.forEach((i, k) => { const f = g.floors[i], p = a.p - k*(3/(n*2 + 1)); if (p < 0 || p > 1.1) return; const col = [[255, 211, 60], [255, 142, 192], [96, 216, 255], [150, 240, 110]][i % 4]; X.save(); X.globalCompositeOperation = 'lighter'; L.rect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, `rgba(${col},${.5*fade(p, .8, .8)})`); X.restore();
      for (const d of [-1, 1]) for (let j = 0; j < 2; j++) L.spr(`pr_note_${(i + j) % 2}_${['gold', 'pink', 'cyan', 'lime'][i % 4]}`, (d < 0 ? f.x0 : f.x1) + d*(6 + p*(20 + j*14)), (f.y0 + f.y1)/2 + 8 - p*(16 + j*12), {alpha:fade(p, 1.1, .5)}); }); }
  if (arts.has('snow') && (a = act('p_snow'))){ const p = a.p, me = a.n % 3 === 0, x0 = base.x1 + 14, y0 = g.ground - 34, tx = me ? base.x0 - 20 : g.cx - 4, ty = me ? g.ground - 22 : g.ground - 96, q = ramp(p, .5, me ? .95 : 1.05); // at the glass you are looking through, or at your wizard
    if (p > .5 && q < 1){ const r = me ? 4 : 3 + q*q*17, x = x0 + (tx - x0)*q, y = y0 + (ty - y0)*q - hump(q)*22; for (let j = -r; j <= r; j++){ const w = Math.sqrt(r*r - j*j); L.rect(x - w, y + j, w*2, 1, j < 0 ? '#ffffff' : '#d4e6fa'); } }
    const z = p - (me ? .95 : 1.05); if (z > 0){ const al = fade(p, 4.6, .7), R = me ? 9 : 27, sl = me ? z*3 : z*z*2.6; for (let k = 0; k < (me ? 26 : 90); k++){ const an = noise(k, 1)*TAU, d = Math.sqrt(noise(k, 2))*R*Math.min(1, z*12 + .3)*(k % 9 ? 1 : 1.45), r = (me ? 2 : 3) + noise(k, 3)*(me ? 3 : 7), dr = noise(k, 4) > .75 ? z*(me ? 2 : 11) : 0; const bx = tx + Math.cos(an)*d, by = ty + Math.sin(an)*d*.9 + sl, col = k % 6 ? `rgba(255,255,255,${al})` : `rgba(206,226,248,${al})`, h = r/2; if (dr) L.rect(bx - 1, by, 2, dr + h, col); for (let j = Math.ceil(-h); j <= h; j++){ const w = Math.sqrt(h*h - j*j); L.rect(bx - w, by + dr + j, w*2 + 1, 1, col); } }
      if (z < .5) for (let k = 0; k < 18; k++){ const an = k/18*TAU, d = R*.8 + z*(me ? 40 : 90); L.rect(tx + Math.cos(an)*d, ty + Math.sin(an)*d + z*z*60, 2, 2, `rgba(255,255,255,${1 - z*2})`); } } }
  if (arts.has('frogs') && (a = act('p_frogs')) && (s = at.p_frogs)){ const p = a.p, f = s[a.k ?? 2]; if (p > .75 && p < 1.5 && f) say(f.x, g.ground - 32, '...rib?'); if (p > 1.72 && p < 2.6) say(g.cx, g.ground - 52, 'BIT!');
    if (p > 1.72) for (let k = 0; k < 10; k++){ const q = (p - 1.72)*.62 - (k % 5)*.03; if (q > 0 && q < 1) L.spr(`pr_note_${k % 2}_${['gold', 'cyan', 'pink', 'lime'][k % 4]}`, g.cx + (k - 4.5)*(15 + q*12), g.ground - 14 - q*(46 + noise(k)*40), {alpha:fade(q, 1, .4)}); } }
  if (arts.has('glitter') && (a = act('p_glitter'))){ // every speck comes to one place and makes a picture
    const p = a.p, sh = SHAPES[(a.n - 1) % 4], inn = ease(ramp(p, 0, 1.3)), out = ramp(p, 4, 5.2), R = 31, x = a.x, y = a.y; for (let k = 0; k < 110; k++){ const u = k/110, [sx, sy] = sh(u), an = noise(k, 1)*TAU + (1 - inn)*3, d = (1 - inn)*(50 + noise(k, 2)*70), tw = Math.sin(t*9 + k*2.4), px = x + sx*R + Math.cos(an)*d + Math.cos(noise(k, 6)*TAU)*out*46, py = y + sy*R + Math.sin(an)*d + Math.sin(noise(k, 6)*TAU)*out*46 + out*out*30, al = ramp(p, 0, .4)*(1 - out);
      if (k % 6 === 0) L.spr(`pr_spark_${tw > .2 ? 6 : 4}_${['gold', 'pink', 'blue'][(k/6 + a.n) % 3]}`, px, py, {alpha:al}); else L.rect(px, py, 2, 2, `rgba(${['255,226,120', '255,170,220', '170,226,255', '255,255,255'][k % 4]},${al*(.75 + tw*.25)})`); } glow(P, x, y, 44, [255, 220, 170], .28*inn*(1 - out)); }
  if (arts.has('crows') && (a = act('p_crows'))){ const p = a.p; for (let k = 0; k < 14; k++){ const q = p*.5 - noise(k)*.4; if (q > 0 && q < 1) stamp(L, g.cx + (noise(k, 2) - .5)*150 + Math.sin(q*9 + k)*7, top + 6 + noise(k, 3)*30 + q*92, 'KB./.KB', {alpha:fade(q, 1, .3), pal:{B:'#5a6694'}}); }
    if (p < 1) say(g.cx, top - 34, 'CAW!'); }
  if (arts.has('chickens') && (a = act('p_chickens')) && a.p > .6 && a.p < 1.5) say(a.x, a.y - 34, 'SQUEEEAK');
  if (arts.has('cushion') && (a = act('p_cushion')) && a.p > .25 && a.p < 1.5) say(g.tip.x + 4, top + 26, 'Pffffbbbt!');
  if (arts.has('cloud') && (a = act('p_cloud'))){ if (a.p > 3 && a.p < 4.8) say(g.tip.x - 6, top - 66, 'Oh, that is better.'); }
}
