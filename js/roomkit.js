// Walls, floors, windows and light for the room sets (js/roomset.js and js/rooms/*.js): the parts every
// room is built from, painted into a Pix. g is the room: {w, h, floorY, tod, sky(k)}. Light falls from
// the middle of the room, and colours come from hsramp, so all the rooms belong to one tower.
import { q, hsramp } from './hodge.js';

export const INK = [22, 12, 30];
const R = {};
export const ramp = hex => R[hex] || (R[hex] = hsramp(hex));
export const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
export function vn(x, y, sc, s){   // smooth value noise
  const gx = x/sc, gy = y/sc, x0 = Math.floor(gx), y0 = Math.floor(gy), u = (t => t*t*(3 - 2*t))(gx - x0), v = (t => t*t*(3 - 2*t))(gy - y0);
  const a = hv(x0, y0, s), b = hv(x0 + 1, y0, s), c = hv(x0, y0 + 1, s), d = hv(x0 + 1, y0 + 1, s);
  return a + (b - a)*u + (c - a)*v + (a - b - c + d)*u*v;
}
// the top of the wall is under the name, the Whole tower button and the room's title on a phone:
// nothing that matters goes above this line
export const CLEAR = 46;
export const wide = g => g.w >= 200;
// how light a spot of wall is: brightest a little left of the middle, darker to the ends and the beam
export const wallLight = (g, x, y, k = .58) => k - ((x - g.w*.48)/g.w)**2*1.1 - .2*(1 - y/g.floorY);
export const contact = (p, x0, x1, y, k = .55, d = 5) => { for (let i = 0; i < d; i++) p.darken(Math.round(x0 - i*.4), y + i, Math.round(x1 + i*1.2), y + i + 1, k + (1 - k)*i/d); };

// ---------------------------------------------------------------- walls
const WALL = {
  plaster:(hex, s = 4) => (g, x, y) => q(ramp(hex), wallLight(g, x, y) + (vn(x, y, 30, s) - .5)*.14 + (hv(x >> 1, y >> 1, s) - .5)*.05, x, y, .5),
  stone:(hex, bh = 11) => (g, x, y) => { const row = Math.floor(y/bh), bw = 18 + hv(row, 1, 7)*8 | 0, X = x + (row % 2)*(bw >> 1), c = Math.floor(X/bw), fx = X - c*bw, fy = y - row*bh, k = wallLight(g, x, y) + (hv(c, row, 3) - .5)*.2;
    return fx < 1 || fy < 1 ? q(ramp(hex), k - .26, x, y, .2) : q(ramp(hex), k + (fy === 1 || fx === 1 ? .13 : fy === bh - 1 ? -.08 : 0) + (vn(x, y, 5, 8) - .5)*.1, x, y, .3); },
  planks:(hex, pw = 13) => (g, x, y) => { const c = Math.floor(x/pw), fx = x - c*pw, k = wallLight(g, x, y) + (hv(c, 0, 3) - .5)*.18, kn = hv(c, Math.floor(y/37), 5) > .7 && Math.hypot(fx - pw/2, (y % 37) - 18) < 2.2;
    return fx < 1 ? q(ramp(hex), k - .3, x, y, .2) : q(ramp(hex), k + (fx === 1 ? .12 : 0) - (kn ? .2 : 0) + Math.sin(x*1.9 + vn(x, y, 14, 6)*9)*.05, x, y, .3); },
  logs:(hex, lh = 14) => (g, x, y) => { const r = Math.floor(y/lh), v = (y - r*lh)/lh, k = wallLight(g, x, y) + (hv(r, 0, 4) - .5)*.1; return v < .07 ? INK : q(ramp(hex), k + .26*Math.sin(Math.PI*Math.min(1, v*1.25 + .1)) - .2*v + Math.sin(x*.2 + r*9 + vn(x, y, 20, 2)*5)*.04, x, y, .35); },
  stripes:(hex, hex2, sw = 12) => (g, x, y) => { const c = Math.floor(x/sw), edge = x % sw === 0; return q(ramp(c % 2 ? hex : hex2), wallLight(g, x, y) - (edge ? .1 : 0), x, y, .3); },
  damask:(hex, gold, s = 20) => (g, x, y) => { const X = (x + (Math.floor(y/s) % 2)*(s >> 1)) % s - (s >> 1), Y = y % s - (s >> 1), a = Math.abs(X), k = wallLight(g, x, y), on = (a + Math.abs(Y) < s*.16) || (Math.abs(a - s*.2 - Math.abs(Y)*.25) < 1 && Math.abs(Y) < s*.34) || (a < 1 && Math.abs(Y) < s*.42);
    return on ? q(ramp(gold), k - .06, x, y, .3) : q(ramp(hex), k, x, y, .45); },
  tiles:(hex, hex2, t = 8) => (g, x, y) => { const tx = x % t, ty = y % t, odd = hv(Math.floor(x/t), Math.floor(y/t), 6) > .5; if (!tx || !ty) return q(ramp(hex), wallLight(g, x, y) - .24, x, y, .2);
    return q(ramp(odd ? hex : hex2), wallLight(g, x, y) + (tx === 1 || ty === 1 ? .14 : 0) + (hv(Math.floor(x/t), Math.floor(y/t), 9) - .5)*.1, x, y, .2); },
};
export function wall(p, g, kind, ...a){ const f = WALL[kind](...a), {from = 6, to = g.floorY + 1} = g.band || {}; p.fill(6, from, g.w - 6, to, (x, y) => f(g, x, y)); }
export const band = (g, from, to) => ({...g, band:{from, to}});
export function panelling(p, g, hex, h = 34, pw = 22){
  const wood = ramp(hex), top = g.floorY - h;
  p.fill(6, top, g.w - 6, g.floorY - 2, (x, y) => { const X = (x - 6) % pw, Y = y - top, k = wallLight(g, x, y, .66);
    if (Y < 3) return q(wood, k + .26 - Y*.14, x, y, .3); if (Y === 3) return INK; if (X < 3) return q(wood, k + .1 - X*.08, x, y, .3);
    if (X > 5 && X < pw - 3 && Y > 7 && Y < h - 7) return q(wood, k - .15 + (X === pw - 4 || Y === h - 8 ? .24 : 0) - (X === 6 || Y === 8 ? .2 : 0), x, y, .3);
    return q(wood, k, x, y, .3); });
}
export function skirting(p, g, hex){ p.fill(6, g.floorY - 5, g.w - 6, g.floorY, (x, y) => y === g.floorY - 5 ? q(ramp(hex), .85, x, y) : q(ramp(hex), wallLight(g, x, y) - .05, x, y, .3)); }
export function beams(p, g, hex, step = 34){ const oak = ramp(hex); for (let x = Math.round(g.w*.1); x < g.w - 8; x += step){ p.fill(x, 5, x + 7, 13, (X, Y) => q(oak, .62 - (X - x)*.05 - (Y > 11 ? .3 : 0), X, Y, .3)); p.line(x, 13, x + 6, 13, INK); } }

// ---------------------------------------------------------------- floors, all in perspective
const EYE = 58;
export function paving(p, g, a, b, {cols = wide(g) ? 18 : 8, light = .74, gap = .3} = {}){
  const ra = ramp(a), rb = ramp(b), fh = g.h - g.floorY, cx = g.w/2;
  p.fill(0, g.floorY + 1, g.w, g.h, (x, y) => {
    const d = y - g.floorY + EYE, v = 40 - 560/d, u = (x - cx)/d*EYE/(g.w/cols) + 40.5, row = Math.floor(v), col = Math.floor(u), px = EYE/d/(g.w/cols), pv = 560/(d*d);
    const k = light - (y - g.floorY)/fh*.3 + (hv(col, row, 9) - .5)*.12 - ((x - cx)/cx)**2*.14, r = (row + col) % 2 ? ra : rb;
    return u - col < px || v - row < pv*.9 ? q(r, k - gap, x, y, .3) : q(r, k + (v - row > 1 - pv*1.2 ? .12 : 0), x, y, .3);
  });
}
export function boards(p, g, hex, light = .68){
  const bo = ramp(hex), fh = g.h - g.floorY;
  p.fill(0, g.floorY + 1, g.w, g.h, (x, y) => { const d = y - g.floorY + EYE, u = (x - g.w/2)/d*EYE/9 + 400.5, col = Math.floor(u), v = 90 - 2400/d + hv(col, 1, 3)*9, seam = u - col < EYE/d/9 || Math.abs(v % 9) < 2400/(d*d);
    return q(bo, light - (y - g.floorY)/fh*.3 - ((x - g.w/2)/g.w)**2*.7 + (hv(col, Math.floor(v/9), 5) - .5)*.16 - (seam ? .3 : 0), x, y, .3); });
}
export function grass(p, g, hex = '#4f9a48', path = '#c8a468'){
  const gr = ramp(hex), pa = path && ramp(path), fh = g.h - g.floorY;
  p.fill(0, g.floorY + 1, g.w, g.h, (x, y) => { const t = (y - g.floorY)/fh, k = .7 - t*.26 - ((x - g.w/2)/g.w)**2*.6, w = (g.w*.1 + t*g.w*.17)*(1 + Math.sin(y*.3)*.05), d = Math.abs(x - g.w*.5 - Math.sin(t*2.4)*g.w*.06);
    if (pa && d < w) return q(pa, k + .06 + (vn(x, y, 5, 7) - .5)*.3 - (d > w - 2 ? .22 : 0), x, y, .35);
    const blade = hv(x, y >> 1, 11) > .88, mown = Math.floor((x - g.w/2)/(y - g.floorY + EYE)*EYE/16 + 100) % 2;
    return q(gr, k + mown*.09 + (blade ? .2 : 0) + (vn(x, y, 9, 4) - .5)*.12, x, y, .4); });
  for (let i = 0; i < g.w/7; i++){ const x = hv(i, 1, 51)*g.w | 0, y = g.floorY + 5 + hv(i, 2, 51)*(fh - 8) | 0; p.set(x, y, [[255, 230, 120], [255, 170, 210], [240, 240, 255]][i % 3]); p.set(x, y + 1, gr[1]); }
}
export function flags(p, g, hex, light = .7){ paving(p, g, hex, hex, {cols:wide(g) ? 14 : 7, light, gap:.34}); }
// an oval rug with a border, woven in rings; rings: colours from the edge in
export function rug(p, g, rings, {at = .5, rx = Math.min(66, g.w*.36), y = .55} = {}){
  const cx = g.w*at, oy = g.floorY + (g.h - g.floorY)*y, ry = rx*.34, cs = rings.map(ramp);
  p.fill(cx - rx | 0, oy - ry | 0, cx + rx + 1 | 0, oy + ry + 3 | 0, (x, y) => { const d = Math.hypot((x - cx)/rx, (y - oy)/ry), d2 = Math.hypot((x - cx)/rx, (y - oy - 2)/ry); if (d > 1) return d2 < 1 ? INK : null;
    const i = Math.min(cs.length - 1, Math.floor((1 - d)*cs.length*1.05)), a = Math.atan2((y - oy)/ry, (x - cx)/rx);
    return q(cs[i], .62 - (x - cx)/rx*.14 + (Math.floor(a*(26 - i*3)) % 2 ? .06 : -.04), x, y, .3); });
}
// a patterned runner that comes toward the viewer
export function runner(p, g, hex, gold = '#e0ac44', w0 = .14, w1 = .3){
  const c = ramp(hex), go = ramp(gold), fh = g.h - g.floorY;
  p.fill(0, g.floorY + 2, g.w, g.h, (x, y) => { const t = (y - g.floorY)/fh, hw = g.w*(w0 + (w1 - w0)*t), u = (x - g.w/2)/hw, a = Math.abs(u); if (a > 1) return null; const v = 40 - 560/(y - g.floorY + EYE), k = .64 - t*.2 - u*.1;
    if (a > .94) return q(c, k - .3, x, y); if (a > .84) return q(go, k, x, y, .3); const X = ((u*2.4 + 9) % 1) - .5, Y = ((v*1.3) % 1) - .5; return Math.abs(X) + Math.abs(Y) < .2 ? q(go, k - .05, x, y, .3) : q(c, k, x, y, .35); });
}

// ---------------------------------------------------------------- windows and light
// the outdoors, seen through a hole: inside(x, y) says where the hole is
export function outside(p, g, x0, y0, x1, y1, inside, {hills = true, seed = 13, moon = true} = {}){
  const {sky, tod} = g, H = y1 - y0, land = tod.hills || [14, 34, 22];
  p.fill(x0, y0, x1, y1, (x, y) => { if (!inside(x, y)) return null; const c = sky((y - y0)/H*.9 + .08), n = (hv(x, y, 21) - .5)*7;
    if (hills){ const a = y0 + H*.78 - 5*Math.sin(x*.045 + seed) - 3*Math.sin(x*.11 + seed), b = y0 + H*.9 - 4*Math.sin(x*.06 + 2); if (y > b) return c.map((v, i) => v*.3 + land[i]); if (y > a) return c.map((v, i) => v*.5 + land[i]*.6 + [10, 14, 27][i]); }
    if (hv(x, y, seed) < .02*tod.stars) return [226, 226, 255];
    return c.map(v => v + n); });
  if (g.open) g.open(x0, y0, x1, y1, inside);
  if (!moon) return;
  const mx = x0 + (x1 - x0)*.68 | 0, my = y0 + H*.24 | 0;
  if (tod.sun != null) p.fill(mx - 5, my - 5, mx + 6, my + 6, (x, y) => inside(x, y) && Math.hypot(x - mx, y - my) < 4.6 ? [255, 246, 206] : null);
  else p.fill(mx - 6, my - 6, mx + 7, my + 7, (x, y) => inside(x, y) && Math.hypot(x - mx, y - my) < 5.4 && Math.hypot(x - mx - 3, y - my + 2) > 4.6 ? [250, 240, 212] : null);
}
// a tall window with a round top, a frame and glazing bars; returns its light
export function archWin(p, g, cx, top, w, h, hex, {bars = 2, rows = 3, hills = true, moon = true} = {}){
  const r = w/2, fr = ramp(hex), inn = (x, y, m = 0) => { const dx = Math.abs(x - cx); if (dx > r - m || y > top + h - m) return false; return y >= top + r || Math.hypot(x - cx, y - top - r) <= r - m; };
  p.fill(cx - r - 5 | 0, top - 5, cx + r + 6 | 0, top + h + 6, (x, y) => inn(x, y, -4) ? inn(x, y, -3) ? q(fr, .72 - (x - cx)/w*.4 - (inn(x, y, -1) ? .22 : 0), x, y, .3) : INK : null);
  outside(p, g, cx - r | 0, top, cx + r + 1 | 0, top + h + 1, (x, y) => inn(x, y), {hills, moon, seed:cx & 31});
  p.fill(cx - r | 0, top, cx + r + 1 | 0, top + h, (x, y) => { if (!inn(x, y)) return null; const a = (x - cx + r)/w*bars, b = (y - top - r*.6)/(h - r*.6)*rows; return (Math.abs(a - Math.round(a)) < .75/w*bars && Math.round(a) > 0 && Math.round(a) < bars) || (b > .5 && Math.abs(b - Math.round(b)) < .7/h*rows && Math.round(b) < rows) ? q(fr, .5, x, y) : null; });
  p.fill(cx - r - 7 | 0, top + h, cx + r + 8 | 0, top + h + 5, (x, y) => y === top + h ? q(fr, .95, x, y) : y > top + h + 3 ? INK : q(fr, .6, x, y, .3));
  return dayLight(g, cx, top + h/2, w*.9);
}
export const dayLight = (g, x, y, r) => ({x, y, r, col:g.tod.sun != null ? [255, 240, 205] : [120, 140, 230], a:g.tod.sun != null ? .2 : .16});
export const fireLight = (x, y, r, a = .3) => ({x, y, r, col:[255, 134, 48], a, fire:true});
export const lampLight = (x, y, r = 24, a = .4) => ({x, y, r, col:[255, 196, 110], a, fire:true});
// light lying on the floor under a window or in front of a fire
export function pool(p, g, x0, col, {lean = .14, r = 26, d = 46, a = .2} = {}){
  p.fill(x0 - r*2 | 0, g.floorY + 1, x0 + r*2.4 | 0, g.h, (x, y) => { const t = ((x - x0 - (y - g.floorY)*lean)/(r + (y - g.floorY)*.4))**2 + ((y - g.floorY)/d)**2; if (t > 1) return null; const c = p.get(x, y), k = Math.floor((1 - t)*3 + (((x*3 + y*5) % 8)/8 - .5)*.7)/3*a; return [c[0] + col[0]*k, c[1] + col[1]*k, c[2] + col[2]*k]; });
}
// velvet curtains gathered to the sides of (x0, x1)
export function drapes(p, g, x0, x1, top, bottom, hex, {w = 12, gold = '#e8b84a'} = {}){
  const c = ramp(hex), go = ramp(gold);
  p.fill(x0 - 2, top, x1 + 3, bottom, (x, y) => { const t = (y - top)/(bottom - top), pinch = t < .62 ? 1 - Math.sin(t/.62*Math.PI/2)*.42 : .58 + (t - .62)*.8, l = x - x0, r = x1 - x, e = Math.min(l, r), hw = w*pinch;
    const sw = 7 + 5*Math.sin((x - x0)/(x1 - x0)*Math.PI*3)**2; if (y < top + sw) return y > top + sw - 2 ? q(go, .8, x, y) : q(c, .62 + Math.sin(x*.9)*.2, x, y, .3);
    if (e < -1 || e > hw + 1) return null; if (e > hw) return INK; if (Math.abs(t - .62) < 1.4/(bottom - top)*1.5) return q(go, .8, x, y); return q(c, .56 + Math.sin(e*1.5)*.26 - t*.12, x, y, .3); });
}
// a stone or marble column
export function column(p, g, x, w, hex, top = 5){ const c = ramp(hex), f = g.floorY;
  p.fill(x - w/2 - 3 | 0, top, x + w/2 + 4 | 0, f + 1, (X, y) => { const cap = y < top + 9 || y > f - 8, hw = w/2 + (cap ? 3 : 0), d = (X - x)/hw; if (Math.abs(d) > 1) return Math.abs(X - x) < hw + 1 ? INK : null; if (y === top + 9 || y === f - 8) return INK; return q(c, .72 - d*.34 - (d > .6 ? .15 : 0) + (!cap && Math.abs(((X - x + 60) % 4)) < 1 ? -.12 : 0), X, y, .3); }); }
// a plank shelf on brackets, for things to stand on
export function shelf(p, g, x0, x1, y, hex = '#7a4a28'){ const c = ramp(hex); p.fill(x0, y, x1 + 1, y + 4, (X, Y) => Y === y ? q(c, .9, X, Y) : Y === y + 3 ? INK : q(c, .55, X, Y, .3)); p.fill(x0, y + 4, x1 + 1, y + 7, (X, Y) => { const d = p.get(X, Y); return [d[0]*.62, d[1]*.6, d[2]*.7]; }); }
