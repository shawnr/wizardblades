// Room sets: rooms built round one big unmistakable thing instead of a row of small props on a wall.
// A set gives
//   build(p, g)   paints the architecture straight into the room (chimney, dome, floor inlay) and
//                 returns its lights. g: {w, h, floorY, tod, sky(k), low}
//   props(g)      the sprites that stand or hang in it: {s, x, y, front, fire}. front ones are drawn
//                 after the people, close to the viewer.
// The pieces stand where the floor's jobs already happen (JOBS in towerart.js), so nobody has to walk
// anywhere new. Walls, floors and windows come from js/roomkit.js,
// more rooms from js/rooms/, sprites from tools/art/rooms*.py.
import { q, RAMPS } from './hodge.js';
import { INK, ramp, hv, vn, CLEAR, paving, contact } from './roomkit.js';
import { SET2 } from './rooms/set2.js';
import { SET3 } from './rooms/set3.js';
import { SET4 } from './rooms/set4.js';

const kitchen = {
  floor:'tile',
  at(g){
    const hx = Math.max(38, Math.round(g.w*.22)), x0 = hx + 38, n = Math.max(2, Math.floor((g.w - 4 - x0)/38));
    return {hx, x0:g.w - 3 - n*38, n, win:g.w < 200 ? g.w - 30 : Math.round(g.w*.53)};
  },
  build(p, g){
    const {w, floorY, sky, tod} = g, {hx, win} = this.at(g), wall = ramp('#c4a07c'), brick = ramp('#a85a3c'), mant = floorY - 61;
    // limewashed walls, warm at the bottom, with bricks showing where the plaster has given up
    p.fill(6, 6, w - 6, floorY - 3, (x, y) => {
      const k = .56 - ((x - w*.45)/w)**2*1.1 - .2*(1 - y/floorY), n = hv(x >> 3, y >> 2, 4)*.5 + hv(x >> 4, y >> 3, 7)*.5;
      const patch = vn(x, y, 34, 12)*.82 + vn(x, y, 7, 13)*.18;
      if (patch > .72){ const row = Math.floor(y/5), bx = (x + (row % 2)*5) % 10; return y % 5 === 0 || bx === 0 ? q(brick, .22, x, y, .2) : q(brick, k + .02 + (y % 5 === 1 ? .12 : 0) + (hv(Math.floor((x + (row % 2)*5)/10), row, 2) - .5)*.2, x, y, .3); }
      if (patch > .69) return q(wall, k - .22, x, y, .2);
      return q(wall, k + (n - .5)*.12, x, y, .5);
    });
    // a tiled splashback behind the worktop
    const teal = ramp('#4c9a94'), cream = ramp('#e4d8bc'), sy = floorY - 41;
    p.fill(hx + 34, sy, w - 6, floorY - 3, (x, y) => { const tx = x % 7, ty = (y - sy) % 7, odd = (Math.floor(x/7) + Math.floor((y - sy)/7)) % 2;
      if (y === sy) return cream[4]; if (tx === 0 || ty === 0) return cream[1];
      return q(odd ? teal : cream, .64 - ((x - w*.5)/w)**2 + (tx === 1 || ty === 1 ? .16 : 0) - (tx === 6 || ty === 6 ? .1 : 0), x, y, .2); });
    p.line(hx + 34, sy - 1, w - 7, sy - 1, INK);
    // ceiling beams going back into the room
    const oak = ramp('#7a4a28');
    for (let x = Math.round(w*.1); x < w; x += 34){ p.fill(x, 5, x + 7, 13, (X, Y) => q(oak, .62 - (X - x)*.05 - (Y > 11 ? .3 : 0), X, Y, .3)); p.line(x, 13, x + 6, 13, INK); }
    // the chimney: broad over the mantel, drawing in as it climbs to the beam
    const half = y => y > mant - 30 ? 19 + (y - mant + 30)/30*10 : 19;
    p.fill(hx - 32, 5, hx + 33, mant + 2, (x, y) => { const hw = half(y), dx = x - hx; if (Math.abs(dx) > hw + 1) return Math.abs(dx - 3) < hw + 1 ? q(wall, .3, x, y, .3) : null;
      if (Math.abs(dx) > hw) return INK;
      if (y > 46 && y < 49) return q(ramp('#86543a'), y === 47 ? .8 : .45, x, y);
      const row = Math.floor(y/6), bx = (x + 600 + (row % 2)*6) % 12, br = (vn(x - hx, y - mant, 22, 15)*.8 + vn(x, y, 6, 16)*.2 - .22)*1.0, v = .82 - (dx + hw)/(hw*2)*.5 - (y < 60 ? (60 - y)*.004 : 0);
      if (br > .34 && br < .4) return q(ramp('#dcc6a0'), v - .24, x, y, .2);
      if (br >= .4) return y % 6 === 0 || bx === 0 ? q(brick, .3, x, y, .2) : q(brick, v - .1 + (y % 6 === 1 ? .12 : 0), x, y, .3);
      return q(ramp('#dcc6a0'), v, x, y, .4); });
    // the sky behind the window's panes
    const wt = CLEAR + 4 + (g.w < 200 ? 0 : 14);
    p.fill(win - 15, wt + 5, win + 16, wt + 44, (x, y) => { const c = sky((y - wt)/50 + .12), n = (hv(x, y, 21) - .5)*8;
      const hill = wt + 36 - 4*Math.sin((x - win)*.16 + 1); if (y > hill) return c.map((v, i) => v*.42 + (tod.hills || [10, 26, 20])[i]);
      if (hv(x, y, 13) < .035*tod.stars) return [226, 226, 255];
      return c.map(v => v + n); });
    if (g.open) g.open(win - 15, wt + 5, win + 16, wt + 44, () => true);
    if (tod.sun != null) p.ellipse(win + 4, wt + 9, win + 9, wt + 14, [255, 246, 206]); else { p.ellipse(win + 4, wt + 8, win + 10, wt + 14, [255, 244, 210]); p.ellipse(win + 7, wt + 7, win + 12, wt + 12, sky(.3)); }
    paving(p, g, '#b4683f', '#d9b98a', {cols:g.w < 200 ? 8 : 18});
    contact(p, 0, w, floorY + 1, .6, 6);
    // firelight lying on the floor in front of the hearth, by day as well as by night
    p.fill(hx - 40, floorY + 1, hx + 50, g.h, (x, y) => { const t = ((x - hx - (y - floorY)*.14)/(24 + (y - floorY)*.4))**2 + ((y - floorY)/46)**2; if (t > 1) return null; const c = p.get(x, y), k = Math.floor((1 - t)*3 + (((x*3 + y*5) % 8)/8 - .5)*.7)/3*.2; return [c[0] + 255*k, c[1] + 130*k, c[2] + 40*k]; });
    return [{x:hx, y:floorY - 10, r:46, col:[255, 128, 44], a:.3, fire:true}, {x:hx, y:floorY + 14, r:44, col:[255, 130, 50], a:.12, fire:true},
      {x:win, y:wt + 20, r:34, col:tod.sun != null ? [255, 240, 200] : [120, 140, 230], a:.2}];
  },
  props(g){
    const {w, h, floorY} = g, {hx, x0, n, win} = this.at(g), wide = w >= 200, wt = CLEAR + 4 + (wide ? 14 : 0), out = [];
    out.push({s:'kit_hearth', x:hx, y:floorY + 3}, {s:'kit_fire', x:hx, y:floorY - 1, fire:true}, {s:'kit_window', x:win, y:wt});
    const bays = ['kit_counter_a', 'kit_counter_b', 'kit_counter_c'], first = wide ? 0 : n > 2 ? 2 : 0;
    for (let i = 0; i < n; i++) out.push({s:wide && i === n - 2 ? 'kit_dresser' : bays[(first + i) % 3], x:x0 + 19 + i*38, y:floorY + 5});
    if (wide){ out.push({s:'kit_pans', x:hx + 66, y:floorY - 80}, {s:'kit_herbs', x:Math.round(w*.39), y:16, hang:6}, {s:'kit_lavender', x:Math.round(w*.44), y:24, hang:6}, {s:'kit_lavender', x:Math.round(w*.655), y:18, hang:6}, {s:'kit_herbs', x:Math.round(w*.7), y:22, hang:6}); }
    else out.push({s:'kit_herbs', x:hx + 34, y:CLEAR + 4, hang:CLEAR - 34});
    out.push({s:'kit_larder', x:33, y:h - 3, front:true}, {s:'kit_stool', x:w - 20, y:h - 6, front:true});
    return out;
  },
};

const observatory = {
  floor:'boards',
  at(g){ const wide = g.w >= 200, r = Math.min(Math.round(g.w*.46), Math.round((g.floorY - CLEAR)*.62)); return {wide, r, cx:Math.round(g.w/2), cy:wide ? Math.round(CLEAR + r*.86) : CLEAR + 60}; },
  build(p, g){
    const {w, floorY, sky, tod} = g, {r, cx, cy, wide} = this.at(g), blue = ramp('#34449a'), gold = RAMPS.gold, wood = ramp('#7a4a28'), day = tod.sun != null;
    const wains = floorY - 34;
    // midnight-blue plaster with stencilled gold stars, over oak panelling
    p.fill(6, 6, w - 6, wains, (x, y) => {
      const gx = (x + (Math.floor(y/16) % 2)*9) % 18 - 9, gy = y % 16 - 8, k = .6 - ((x - cx)/w)**2*1.2 - .16*(1 - y/floorY);
      if ((gx === 0 && Math.abs(gy) < 2) || (gy === 0 && Math.abs(gx) < 2)) return gx === 0 && gy === 0 ? gold[3] : gold[1];
      return q(blue, k, x, y, .45); });
    p.fill(6, wains, w - 6, floorY - 2, (x, y) => { const X = (x - 6) % 20, Y = y - wains, k = .66 - ((x - cx)/w)**2*1.3;
      if (Y < 3) return q(wood, k + .28 - Y*.14, x, y, .3); if (Y === 3) return INK;
      if (X < 3) return q(wood, k + .12 - X*.08, x, y, .3); const inX = X > 5 && X < 17, inY = Y > 7 && Y < 26;
      if (inX && inY) return q(wood, k - .16 + (X === 16 || Y === 25 ? .25 : 0) - (X === 6 || Y === 8 ? .22 : 0), x, y, .3);
      return q(wood, k, x, y, .3); });
    // the great round window: the whole sky, a brass rim, ribs like an orange
    const star = (x, y) => hv(x, y, 31), rim = 6;
    p.fill(cx - r - 9, cy - r - 9, cx + r + 10, Math.min(wains - 1, cy + r + 10), (x, y) => {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); if (d > r + rim + 1) return d < r + rim + 4 && dx + dy > 0 ? q(blue, .12, x, y, .3) : null; if (d > r + rim) return INK;
      if (d > r){ const a = Math.atan2(dy, dx), rivet = Math.abs((a*r/12 % 1 + 1) % 1 - .5) < .07 && d > r + 2 && d < r + 4;
        return rivet ? gold[4] : q(gold, .56 - (dx + dy)/r*.24 + (d > r + rim - 1.2 ? .16 : d < r + 1.3 ? -.3 : 0), x, y, .35); }
      const k = (y - cy + r)/(2*r), c = sky(k*.95), n = (hv(x, y, 21) - .5)*7;
      // the Milky Way, only once it is dark
      const band = Math.max(0, 1 - Math.abs(dx*.62 + dy*.78 - 6*Math.sin(dx*.09))/13), cl = band*(.55 + .45*Math.sin(dx*.21 + dy*.13))*tod.stars;
      const s = star(x, y); if (s < (.012 + band*.05)*tod.stars) return s < .006 ? [255, 246, 214] : [186, 190, 246];
      return [c[0] + n + cl*62, c[1] + n + cl*44, c[2] + n + cl*72]; });
    // a constellation: obviously a goose
    if (tod.stars > .3 && wide){ const G = [[-6, 24], [6, 30], [24, 26], [34, 16], [18, 14], [6, 16], [-1, 4], [-9, 1], [-15, 5], [-8, 7], [-6, 24]].map(([x, y]) => [cx + Math.round((x - 14)*r/63), cy + Math.round((y - 8)*r/63)]);
      const line = sky(.5).map(v => v + 46*tod.stars);
      for (let i = 0; i < G.length - 1; i++) p.line(...G[i], ...G[i + 1], line);
      for (const [x, y] of G){ p.set(x, y, [255, 255, 240]); p.set(x + 1, y, [255, 226, 150]); p.set(x, y + 1, [255, 226, 150]); p.set(x - 1, y, line); p.set(x, y - 1, line); } }
    // ribs of the dome: two curved bars each side of the middle and one across
    for (let y = cy - r; y <= Math.min(wains - 2, cy + r); y++){ const half = Math.sqrt(Math.max(0, r*r - (y - cy)**2)); for (const s of [-1, 1]){ const x = Math.round(cx + s*half*.66); p.set(x - 1, y, gold[2]); p.set(x, y, gold[1]); p.set(x + 1, y, INK); } }
    p.fill(6, floorY - 2, w - 6, floorY, (x, y) => q(wood, .5, x, y));
    // boards running toward the viewer, and a brass star inlaid in the middle
    const bo = ramp('#7a4c34'), fh = g.h - floorY, eye = 58;
    p.fill(0, floorY + 1, w, g.h, (x, y) => { const d = y - floorY + eye, u = (x - w/2)/d*eye/9 + 400.5, col = Math.floor(u), v = 90 - 2400/d + hv(col, 1, 3)*9, seam = u - col < eye/d/9 || Math.abs(v % 9) < 2400/(d*d);
      return q(bo, .68 - (y - floorY)/fh*.3 - ((x - w/2)/w)**2*.7 + (hv(col, Math.floor(v/9), 5) - .5)*.16 - (seam ? .3 : 0), x, y, .3); });
    const oy = floorY + Math.round(fh*.56), rx = Math.min(56, w*.36), ry = rx*.36, navy = ramp('#2c3a86');
    p.fill(w/2 - rx | 0, oy - ry | 0, w/2 + rx + 1 | 0, oy + ry + 2 | 0, (x, y) => { const X = (x - w/2)/rx, Y = (y - oy)/ry, d = Math.hypot(X, Y); if (d > 1) return null;
      if (d > .94 || (d > .74 && d < .79)) return q(gold, .6 - X*.25, x, y, .3);
      const a = Math.atan2(Y, X); if (d > .79) return Math.abs((a/Math.PI*12 % 1 + 1) % 1 - .5) < .12 ? gold[2] : q(navy, .5 - X*.15, x, y, .3);
      const f = ((a/Math.PI*4 % 1) + 1) % 1, tip = .72*(1 - Math.min(f, 1 - f)*1.5), f2 = (((a/Math.PI*4 + .5) % 1) + 1) % 1, tip2 = .5*(1 - Math.min(f2, 1 - f2)*1.5);
      if (d < tip) return q(gold, f < .5 ? .78 : .46, x, y, .3); if (d < tip2) return q(ramp('#a8b4e8'), f2 < .5 ? .7 : .4, x, y, .3);
      return q(navy, .46 - X*.15, x, y, .4); });
    contact(p, 0, w, floorY + 1, .55, 6);
    return [{x:cx, y:cy, r:r*1.05, col:day ? [255, 240, 205] : [96, 120, 240], a:day ? .16 : .2}, {x:Math.round(w*.3) + (wide ? 12 : 10), y:floorY - 30, r:26, col:[255, 186, 92], a:.5, fire:true}];
  },
  props(g){
    const {w, h, floorY, tod} = g, {r, cx, cy, wide} = this.at(g), out = [], tx = Math.round(w*.66) + (wide ? 0 : -9);
    if (tod.sun == null) out.push({s:'obs_moon', x:wide ? cx - Math.round(r*.6) : 41, y:wide ? cy - Math.round(r*.62) : cy - 28, glow:true});
    if (wide) out.push({s:'obs_case', x:32, y:floorY + 3});
    out.push({s:'obs_desk', x:Math.max(30, Math.round(w*.3) - (wide ? 0 : 12)), y:floorY + 4});
    if (wide) out.push({s:'obs_globe', x:Math.round(w*.88), y:floorY + 5});
    out.push({s:'obs_telescope', x:tx, y:floorY + 6});
    out.push({s:'obs_planet_ring', x:Math.round(w*.84), y:wide ? 6 : CLEAR + 2, hang:6}, {s:'obs_planet_sea', x:Math.round(w*(wide ? .74 : .68)), y:wide ? 22 : CLEAR + 1, hang:6}, {s:'obs_planet_plum', x:Math.round(w*(wide ? .93 : .93)), y:wide ? 40 : CLEAR + 26, hang:6});
    if (wide) out.push({s:'obs_planet_ring', x:Math.round(w*.13), y:14, hang:6}, {s:'obs_planet_plum', x:Math.round(w*.2), y:34, hang:6});
    out.push({s:'obs_scrolls', x:17, y:h - 4, front:true}, {s:'obs_books', x:w - 22, y:h - 5, front:true});
    return out;
  },
};
export const SETS = {kitchen, observatory, ...SET2, ...SET3, ...SET4};
