// The third group of room sets: the Broom Loft (its key is still rooftop), Hearth, Library, Forge, Bathhouse,
// Bell Tower, Dormitory and Hedge Maze. See js/roomset.js for what a set is, js/roomkit.js for the paints,
// tools/art/rooms3.py for the sprites.
import { q } from '../hodge.js';
import { INK, CLEAR, ramp, hv, vn, wide, wallLight, wall, band, panelling, skirting, beams, paving, boards, grass, flags, rug, runner, archWin, outside, dayLight, fireLight, lampLight, pool, drapes, column, shelf, contact } from '../roomkit.js';

const at = (g, k) => Math.round(g.w*k);
const FIRE = [255, 130, 40];

// a drafty hangar halfway up the tower: rafters overhead, brooms parked and hanging, and one wall open
// to the sky over a launch balcony
const loft = {
  door(g){ const W = wide(g); return {x0:W ? at(g, .34) : at(g, .3), x1:W ? at(g, .72) : g.w - 14, top:CLEAR + 8}; },
  build(p, g){
    const {floorY, w} = g, W = wide(g), {x0, x1, top} = this.door(g), oak = ramp('#7a4a28'), c = (x0 + x1)/2, cut = (y) => Math.max(0, 16 - (y - top))*1.1;
    wall(p, g, 'planks', '#9a6e48', 14); skirting(p, g, '#5c8088');
    // the way out: the sky, the balcony boards and its rail
    outside(p, g, x0, top, x1, floorY + 1, (x, y) => x > x0 + cut(y) && x < x1 - cut(y), {seed:6});
    p.fill(x0, floorY - 7, x1, floorY + 1, (x, y) => q(ramp('#b88a58'), .8 - (y - floorY + 7)*.03 - (x % 9 === 0 ? .25 : 0), x, y, .3));
    for (let x = x0 + 4; x < x1 - 2; x += 9) if (Math.abs(x - c) > (x1 - x0)*.2) p.fill(x, floorY - 24, x + 2, floorY - 6, (X, y) => q(oak, X === x ? .8 : .45, X, y));
    p.fill(x0, floorY - 27, x1, floorY - 24, (x, y) => Math.abs(x - c) > (x1 - x0)*.2 - 2 ? q(oak, .9 - (y - floorY + 27)*.25, x, y) : null);
    // its frame, and two big doors slid back
    p.fill(x0 - 5, top - 5, x1 + 5, floorY + 1, (x, y) => { const l = x0 + cut(y), r = x1 - cut(y); return y < top || x < l && x > l - 5 || x < l && y < top + 16 || x > r && x < r + 5 || x > r && y < top + 16 ? q(ramp('#5c8088'), .74 - (x - x0)/(x1 - x0)*.2 - ((x === Math.round(l) - 1 || x === Math.round(r) + 1) ? .4 : 0), x, y, .3) : null; });
    // rafters: a roof over your head, so nobody has to ask why there are floors above
    p.fill(6, 5, w - 6, CLEAR, (x, y) => { const d = Math.abs(((x + y*.9) % 58) - 6), e = Math.abs(((x - y*.9 + 580) % 58) - 6); return y < 12 ? q(oak, .62 - (y > 10 ? .35 : 0), x, y, .3) : y > CLEAR - 7 ? q(oak, .75 - (y - CLEAR + 7)*.08, x, y, .3) : d < 3 || e < 3 ? q(oak, .5 - Math.min(d, e)*.06, x, y, .3) : null; });
    boards(p, g, '#a07850', .74);
    // the runway: a painted strip with chevrons, straight at the door
    p.fill(0, floorY + 2, w, g.h, (x, y) => { const t = (y - floorY)/(g.h - floorY), hw = w*(.12 + t*.14), u = (x - c - (w/2 - c)*t)/hw, v = 40 - 560/(y - floorY + 58); if (Math.abs(u) > 1) return null; if (Math.abs(u) > .88) return q(ramp('#e8d8b0'), .8 - t*.2, x, y, .4); return ((v*1.1 + Math.abs(u)*.8 + 20) % 1) < .3 && Math.abs(u) < .55 ? q(ramp('#e8b040'), .74 - t*.18, x, y, .5) : null; });
    contact(p, 0, x0, floorY + 1, .55, 6); contact(p, x1, w, floorY + 1, .55, 6);
    return [dayLight(g, c, floorY - 50, (x1 - x0)*.8), lampLight(at(g, W ? .12 : .12), CLEAR + 26, 34, .3)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), {x0, x1} = this.door(g), out = [{s:'loft_kite', x:Math.round(x0 + (x1 - x0)*(W ? .3 : .34)), y:CLEAR + 18}, ...(W ? [{s:'loft_vane', x:x1 - 34, y:floorY - 6}] : [])];
    if (W) out.push({s:'loft_rack', x:52, y:floorY + 4}, {s:'loft_big', x:w - 60, y:floorY + 8}, {s:'loft_rack', x:w - 46, y:floorY - 58}, {s:'loft_broom', x:at(g, .29), y:18, hang:12}, {s:'loft_sock', x:x0 + 22, y:floorY - 22}); else out.push({s:'loft_rack', x:42, y:floorY + 4});
    if (!W) out.push({s:'loft_big', x:w - 60, y:floorY + 10});
    out.push({s:'loft_cargo', x:34, y:h - 4, front:true}); return out; },
};

const hearth = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), door = W ? at(g, .8) : w - 27, L = [];
    wall(p, g, 'plaster', '#c8905c', 7); panelling(p, g, '#7a4a28', 36, 22); beams(p, g, '#6a3e22');
    if (W) L.push(archWin(p, g, at(g, .14), CLEAR + 12, 44, 58, '#8a5430'));
    // the front door, round at the top, with a little window
    const oak = ramp('#9a5a30'), t = floorY - 74, r = 20; p.fill(door - r - 5, t - 26, door + r + 6, floorY + 1, (x, y) => { const d = y < t ? Math.hypot(x - door, y - t) : Math.abs(x - door); if (d > r + 4.5) return null; if (d > r + 3.4 || (d > r - .6 && d < r + .4)) return INK; if (d > r) return q(ramp('#b8a890'), .74 - (x - door)*.008, x, y, .3);
      if (Math.hypot(x - door, y - t - 6) < 8) return Math.abs(x - door) < 1 || Math.abs(y - t - 6) < 1 ? INK : g.sky(.6); if (Math.hypot(x - door, y - t - 6) < 9.4) return INK; if ((y === floorY - 58 || y === floorY - 18) && x < door + 4) return ramp('#4c5474')[3]; if (Math.hypot(x - door - 13, y - floorY + 34) < 2.4) return ramp('#e8b040')[4];
      return q(oak, .66 - (x - door)*.007 - ((x - door + 60) % 8 === 0 ? .3 : 0), x, y, .3); });
    flags(p, g, '#a08c84', .72); rug(p, g, ['#7a2434', '#e0a848', '#a83a48', '#e0a848', '#3a6a7c'], {at:.52, rx:Math.min(74, w*.38), y:.56}); pool(p, g, W ? at(g, .44) : 58, FIRE, {a:.26, r:34, d:54}); contact(p, 0, w, floorY + 1, .5, 6);
    const fx = W ? at(g, .44) : 58; L.push(fireLight(fx, floorY - 16, 74, .42), fireLight(fx, floorY + 18, 60, .16), lampLight(door, t - 20, 20, .25)); return L;
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), fx = W ? at(g, .44) : 58, out = [{s:'hea_place', x:fx, y:floorY + 4}, {s:'hea_fire', x:fx, y:floorY - 4, fire:true}];
    if (W) out.push({s:'hea_chair', x:at(g, .22), y:floorY + 9}, {s:'hea_chair_b', x:at(g, .66), y:floorY + 9}, {s:'st_hatstand', x:at(g, .92), y:floorY + 4}, {s:'arm_fan', x:fx, y:92}, {s:'hea_cat', x:at(g, .36), y:floorY + 16});
    else out.push({s:'hea_chair', x:w - 40, y:floorY + 12}, {s:'hea_cat', x:28, y:floorY + 18});
    out.push({s:'hea_logs', x:w - 30, y:h - 4, front:true}); return out; },
};

const library = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), wood = ramp('#7a4426'), COL = ['#c8443c', '#3e78c4', '#e0a83a', '#4a9a58', '#8a54b4', '#d8c49a', '#c86a34', '#2e8a90', '#b84a78'], L = [];
    // books from the floor to the ceiling, and nobody has ever read the top row
    const bw = 44, sh = 21; p.fill(6, 6, w - 6, floorY + 1, (x, y) => { const X = (x - 6) % bw, c = Math.floor((x - 6)/bw), k = wallLight(g, x, y, .62), Y = floorY - y, row = Math.floor(Y/sh), yy = Y % sh; if (X < 4) return q(wood, k + .2 - X*.1, x, y, .3); if (yy < 3) return q(wood, k + .06*yy + .06, x, y, .3); if (yy === sh - 1) return INK;
      let bx = 4, i = 0, bwid = 0; for (;; i++){ bwid = 3 + (hv(c*31 + i, row, 5)*4 | 0); if (X < bx + bwid) break; bx += bwid; } const tall = 11 + hv(c*31 + i, row, 9)*6, gap = hv(c*31 + i, row, 12) < .07; if (gap || yy - 3 > tall) return q(wood, k - .5 + (yy - 3 > tall ? .04 : 0), x, y, .3);
      const col = ramp(COL[hv(c*31 + i, row, 7)*COL.length | 0]); if (bwid > 4 && (yy === 7 || yy === Math.round(tall) - 1) && X > bx) return q(ramp('#e8c060'), k + .1, x, y, .3); return q(col, k - .02 + (X === bx ? .16 : X === bx + bwid - 1 ? -.24 : 0) + (yy - 3 > tall - 1 ? .15 : 0), x, y, .3); });
    // a gallery rail for the ladder
    p.fill(6, CLEAR + 16, w - 6, CLEAR + 19, (x, y) => q(ramp('#e0a83a'), .8 - (y - CLEAR - 16)*.22, x, y));
    L.push(archWin(p, g, W ? at(g, .5) : at(g, .7), CLEAR + 28, W ? 52 : 40, 54, '#7a4426'));
    boards(p, g, '#7a4830'); rug(p, g, ['#2c3a78', '#e0b050', '#35508c', '#e0b050', '#a83848'], {rx:Math.min(80, w*.4), y:.58}); contact(p, 0, w, floorY + 1, .5, 6);
    L.push(lampLight(W ? at(g, .3) + 18 : 53, floorY - 44, 34, .36)); if (W) L.push(lampLight(at(g, .84), floorY - 50, 40, .2)); return L;
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'lib_ladder', x:W ? at(g, .7) : 20, y:floorY + 3}, {s:'lib_desk', x:W ? at(g, .3) : 40, y:floorY + 6}, {s:'lib_worm', x:W ? at(g, .52) : w - 42, y:floorY + 9}];
    if (W) out.push({s:'obs_globe', x:at(g, .86), y:floorY + 5}, {s:'hea_chair_b', x:at(g, .12), y:floorY + 8});
    out.push({s:'obs_books', x:w - 24, y:h - 5, front:true}); return out; },
};

const forge = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), fx = W ? at(g, .5) : at(g, .34);
    wall(p, g, 'stone', '#84606a', 12); beams(p, g, '#5a3420', 30);
    // soot up the wall behind the furnace
    p.fill(6, 6, w - 6, floorY + 1, (x, y) => { const d = Math.abs(x - fx)/(60 + y*.2), s = Math.max(0, 1 - d)*(.5 + .3*vn(x, y, 14, 3)); const c = p.get(x, y); return s > .12 ? [c[0]*(1 - s*.5), c[1]*(1 - s*.55), c[2]*(1 - s*.5)] : null; });
    const l = archWin(p, g, W ? at(g, .82) : w - 32, CLEAR + 8, W ? 42 : 34, 42, '#5a3420', {bars:3, rows:3});
    flags(p, g, '#7c6470', .66); pool(p, g, fx, FIRE, {a:.42, r:32, d:62}); contact(p, 0, w, floorY + 1, .45, 6);
    return [l, fireLight(fx, floorY - 26, 84, .5), fireLight(fx, floorY + 20, 60, .2), fireLight(W ? at(g, .68) : w - 38, floorY - 40, 24, .3)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), fx = W ? at(g, .5) : at(g, .34), out = [{s:'for_furnace', x:fx, y:floorY + 4}, {s:'for_fire', x:fx, y:floorY - 8, fire:true}, {s:'for_anvil', x:W ? at(g, .69) : w - 40, y:floorY + 8}];
    if (W) out.push({s:'for_bellows', x:at(g, .31), y:floorY + 6}, {s:'arm_rack', x:at(g, .12), y:floorY + 4}, {s:'for_tools', x:at(g, .29), y:112}, {s:'pan_tun', x:w - 36, y:floorY + 4}, {s:'arm_shield_a', x:at(g, .12), y:86}); else out.push({s:'for_tools', x:w - 38, y:CLEAR + 90});
    out.push({s:'for_quench', x:W ? 28 : 24, y:h - 4, front:true}); return out; },
};

const bathhouse = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), mid = floorY - 70;
    wall(p, band(g, 6, mid), 'plaster', '#e8b8a8', 3); wall(p, band(g, mid, floorY + 1), 'tiles', '#7cc4cc', '#e8f0ec', 10);
    p.fill(6, mid - 5, w - 6, mid, (x, y) => q(ramp((x >> 2) % 2 ? '#2c7c94' : '#e0b050'), wallLight(g, x, y) + .1, x, y, .2)); skirting(p, g, '#2c7c94');
    const L = (W ? [.24, .5, .76] : [.36]).map(k => archWin(p, g, at(g, k), CLEAR + 4, 38, 40, '#f4ece0', {bars:2, rows:2, moon:k !== .24 && k !== .76}));
    p.fill(6, 6, w - 6, floorY - 20, (x, y) => { const n = vn(x, y*2, 34, 8)*.7 + vn(x, y*2, 12, 6)*.3, a = Math.max(0, n - .5)*.9; if (a <= .04) return null; const c = p.get(x, y), k = Math.floor(a*6 + (((x*3 + y*5) % 8)/8 - .5))/6; return c.map((v, i) => v + ([255, 250, 246][i] - v)*Math.max(0, Math.min(.45, k))); });
    paving(p, g, '#f0ece4', '#5cacb8', {cols:W ? 22 : 10, light:.84, gap:.2}); contact(p, 0, w, floorY + 1, .6, 6); return [...L, lampLight(at(g, .5), floorY - 60, 70, .12)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'bat_pipes', x:W ? at(g, .7) : w - 26, y:floorY - 8}, {s:'bat_tub', x:W ? at(g, .5) : at(g, .46), y:floorY + 8}];
    if (W) out.push({s:'bat_towels', x:at(g, .14), y:floorY - 62, hang:null}, {s:'sau_benches', x:at(g, .15), y:floorY + 5}, {s:'st_mirror', x:at(g, .84), y:floorY + 4}, {s:'pan_tun', x:w - 32, y:floorY + 4});
    out.push({s:'bat_soap', x:W ? w - 34 : 32, y:h - 4, front:true}); return out.map(s => s.hang === null ? {s:s.s, x:s.x, y:s.y} : s); },
};

const belfry = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), L = [];
    wall(p, g, 'stone', '#9a8ca8', 12);
    // open arches all round: this is where the sound gets out
    for (const k of W ? [.13, .37, .63, .87] : [.25, .75]) L.push(archWin(p, g, at(g, k), CLEAR, W ? 58 : 62, floorY - CLEAR - 26, '#b8a8b4', {bars:1, rows:1, moon:k > .7}));
    const oak = ramp('#6a4428'); p.fill(6, 6, w - 6, 20, (x, y) => q(oak, .7 - Math.abs(y - 12)*.03 - (y > 18 ? .3 : 0), x, y, .3)); for (const s of [0, 1]) p.fill(6, 18, w - 6, 74, (x, y) => { const X = s ? w - x : x, d = Math.abs(X - 10 - (74 - y)*.7); return d < 4 ? q(oak, .62 - d*.05, x, y, .3) : d < 5 ? INK : null; });
    boards(p, g, '#86684c', .7);
    // rings of sound worn into the boards, more or less
    p.fill(0, floorY + 2, w, g.h, (x, y) => { const d = Math.hypot((x - w/2)/2.6, y - floorY - 34); return Math.abs((d % 13) - 6) < .7 && d < 34 ? p.get(x, y).map(v => v*.74) : null; });
    contact(p, 0, w, floorY + 1, .55, 6); L.push(lampLight(w/2, 90, 60, .16)); return L;
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'bel_bell', x:w >> 1, y:W ? 14 : 38, hang:12}, {s:'bel_ropes', x:W ? at(g, .27) : 26, y:floorY + 5}];
    if (W) out.push({s:'bel_ropes', x:at(g, .73), y:floorY + 5}, {s:'bel_bats', x:at(g, .16), y:19}, {s:'bel_bats', x:at(g, .86), y:19}); else out.push({s:'bel_bats', x:w - 32, y:CLEAR - 4, hang:18});
    out.push({s:'bel_coil', x:w - 34, y:h - 4, front:true}); return out; },
};

const dormitory = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), win = W ? at(g, .5) : w - 38;
    wall(p, g, 'damask', '#5c64a4', '#a8b0e4', 26); panelling(p, g, '#8a5c40', 28, 20); beams(p, g, '#6a4428');
    const l = archWin(p, g, win, CLEAR + 10, W ? 60 : 44, 64, '#a87848'); drapes(p, g, win - (W ? 46 : 32), win + (W ? 46 : 32), CLEAR, CLEAR + 86, '#c85a6c', {w:W ? 14 : 9});
    boards(p, g, '#92623e', .7); rug(p, g, ['#8a54b4', '#f0d890', '#5a8ac8', '#f0d890', '#c85a6c', '#f0d890'], {at:W ? .5 : .55, rx:Math.min(70, w*.36), y:.55}); contact(p, 0, w, floorY + 1, .5, 6);
    return [l, lampLight(W ? at(g, .5) + 11 : w - 34, floorY - 42, 38, .42)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'dor_bunks', x:W ? 46 : 46, y:floorY + 5}, {s:'dor_trunk', x:W ? w >> 1 : w - 44, y:floorY + 6}, {s:'dor_mobile', x:W ? at(g, .34) : at(g, .6), y:W ? 20 : CLEAR - 22, hang:12}];
    if (W) out.push({s:'dor_bunks_b', x:w - 46, y:floorY + 5}, {s:'hea_chair', x:at(g, .32), y:floorY + 8}, {s:'dor_mobile', x:at(g, .67), y:16, hang:12});
    out.push({s:'dor_slippers', x:w - 34, y:h - 5, front:true}); return out; },
};

const maze = {
  build(p, g){
    const {floorY, w, tod} = g, W = wide(g), day = tod.sun != null, dim = day ? 0 : -.2;
    outside(p, g, 6, 6, w - 6, floorY, () => true, {hills:false, seed:3});
    // hedge behind hedge behind hedge, each lower one darker and nearer, with a gap that goes somewhere
    const rows = [[floorY - 104, '#7cb48c', .62, .3], [floorY - 78, '#55a064', .6, .66], [floorY - 46, '#3f8a48', .58, W ? .5 : .56]];
    rows.forEach(([top, hex, k, gap], i) => { const gw = 9 + i*6, gx = w*gap, r = ramp(hex); p.fill(6, top - 6, w - 6, floorY + 1, (x, y) => { const c = Math.floor(x/(26 + i*8)), t = top + (c % 2 ? 0 : -5) + (hv(x >> 1, i, 4) > .6 ? 1 : 0); if (y < t) return null; const e = Math.abs(x - gx), arch = i > 0 && y > top + 14 - Math.sqrt(Math.max(0, gw*gw - (x - gx)**2)); if (e < gw && arch) return i < 2 ? q(r, .16 + dim*.3, x, y, .4) : null;
      return q(r, k + dim + (y < t + 3 ? .2 : 0) + (hv(x >> 1, y >> 1, i + 2) - .5)*.36 - (y - t)*.0022 - (e < gw + 3 && arch !== false && i > 0 && y > top + 6 ? .12 : 0) - ((x/(26 + i*8) % 1) < .05 ? .16 : 0), x, y, .5); }); });
    grass(p, g, '#5cb050', '#d8c49a'); contact(p, 0, w, floorY + 1, .6, 5); return [dayLight(g, w/2, CLEAR + 30, w*.5), lampLight(W ? at(g, .5) : at(g, .56), floorY - 26, 24, .2)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'maz_goose', x:W ? at(g, .22) : 42, y:floorY + 6}, {s:'maz_sign', x:W ? at(g, .67) : w - 30, y:floorY + 5}];
    if (W) out.push({s:'maz_ball', x:at(g, .41), y:floorY + 4}, {s:'maz_ball', x:at(g, .57), y:floorY + 4}, {s:'maz_fountain', x:at(g, .84), y:floorY + 8}, {s:'maz_ball', x:w - 24, y:floorY + 5}, {s:'maz_ball', x:24, y:floorY + 5});
    out.push({s:'maz_barrow', x:w - 40, y:h - 4, front:true}); return out; },
};

export const SET3 = {rooftop:loft, hearth, library, forge, bathhouse, belfry, dormitory, maze};
