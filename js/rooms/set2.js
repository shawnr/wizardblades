// The second group of room sets: Menagerie, Ballroom, Lost and Found, Laundry, Sauna, Armory, Pantry and
// Garden. See js/roomset.js for what a set is, js/roomkit.js for the paints, tools/art/rooms2.py for the sprites.
import { q } from '../hodge.js';
import { INK, CLEAR, ramp, hv, vn, wide, wallLight, wall, band, panelling, skirting, beams, paving, boards, grass, flags, rug, runner, archWin, outside, dayLight, fireLight, lampLight, pool, drapes, column, shelf, contact } from '../roomkit.js';

const at = (g, k) => Math.round(g.w*k);
const FIRE = [255, 130, 40];

const menagerie = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), bark = ramp('#6a7448');
    // the inside of a great hedge: leaves behind leaves, darker toward the ground
    p.fill(6, 6, w - 6, floorY + 1, (x, y) => { const n = vn(x, y, 7, 3)*.6 + vn(x, y, 17, 5)*.4, k = wallLight(g, x, y, .5) + (n - .5)*.75 - y/floorY*.1, leaf = (hv(x >> 2, y >> 2, 9) - .5)*.3; return q(ramp('#4a8450'), k + leaf + ((x + y) % 4 ? 0 : .08), x, y, .5); });
    // the tree goes on up through the ceiling
    const tx = at(g, .2), tb = ramp('#7c5434'); p.fill(tx - 23, 6, tx + 24, floorY - 110, (x, y) => { const u = (x - tx)/22; return Math.abs(u) > 1.03 ? INK : q(tb, .5 - .34*u - (Math.sin(u*9 + y*.05) > .86 ? .3 : 0), x, y, .35); });
    p.fill(6, floorY - 26, w - 6, floorY + 1, (x, y) => { const X = x % 12, top = floorY - 24 + (Math.floor(x/12) % 2)*2 + Math.abs(X - 5)*.5; if (y < top || X > 9) return null; return q(ramp('#a87848'), wallLight(g, x, y, .62) - X*.03 + (y < top + 2 ? .2 : 0), x, y, .3); });
    p.fill(6, floorY - 16, w - 6, floorY - 12, (x, y) => q(bark, wallLight(g, x, y, .5) - (y - floorY + 16)*.1, x, y, .3));
    const win = W ? at(g, .74) : at(g, .78), l = archWin(p, g, win, CLEAR + 6, W ? 52 : 40, 58, '#8a5c34', {rows:3});
    grass(p, g, '#5a9a48', '#c8a468'); contact(p, 0, w, floorY + 1, .55, 6);
    return [l, lampLight(at(g, W ? .2 : .24), floorY - 62, 22, .3)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), tx = at(g, W ? .2 : .2), out = [{s:'men_tree', x:tx, y:floorY + 5}];
    out.push({s:'men_beast', x:W ? at(g, .56) : w - 53, y:floorY + 8});
    out.push({s:'men_leaves', x:tx, y:4, hang:4}, {s:'men_leaves_b', x:tx - 12, y:floorY - 142}, {s:'men_leaves_b', x:tx + 18, y:floorY - 136}, {s:'men_leaves_b', x:at(g, .55), y:4, hang:4}, {s:'men_leaves', x:at(g, .88), y:4, hang:4});
    out.push({s:'men_cage_a', x:at(g, W ? .42 : .52), y:CLEAR + 4, hang:6});
    if (W) out.push({s:'men_cage_b', x:at(g, .9), y:CLEAR + 20, hang:6}, {s:'men_cage_b', x:at(g, .5), y:26, hang:6}, {s:'men_leaves', x:at(g, .36), y:4, hang:4}, {s:'men_leaves_b', x:at(g, .72), y:4, hang:4});
    out.push({s:'men_feed', x:30, y:h - 4, front:true}); return out; },
};

const ballroom = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), L = [];
    wall(p, g, 'damask', '#a83a54', '#e0a850', 22); panelling(p, g, '#e8dcc4', 30, 26);
    const wins = W ? [.22, .5, .78] : [.5];
    for (const k of wins){ const x = at(g, k); L.push(archWin(p, g, x, CLEAR + 2, W ? 50 : 60, floorY - CLEAR - 40, '#e8d8b0', {bars:3, rows:5, moon:k === .5})); drapes(p, g, x - (W ? 42 : 48), x + (W ? 42 : 48), CLEAR - 8, floorY - 6, '#7a2ca0'); }
    for (const k of W ? [.04, .36, .64, .96] : [.05, .95]) column(p, g, at(g, k), W ? 14 : 11, '#e4dccc');
    paving(p, g, '#e8e0d0', '#5a4a86', {cols:W ? 16 : 8, light:.82, gap:.16});
    // the light of the chandelier, polished into the floor
    pool(p, g, w/2, [255, 210, 130], {lean:0, r:w*.2, d:70, a:.3}); contact(p, 0, w, floorY + 1, .55, 6);
    L.push(lampLight(w/2, CLEAR + 36, W ? 90 : 70, .34), lampLight(w/2, floorY + 30, 50, .12)); return L;
  },
  props(g){ const {w, h, floorY} = g, W = wide(g);
    return [{s:'bal_chandelier', x:w >> 1, y:W ? 8 : 24, hang:5}, {s:'bal_piano', x:W ? at(g, .2) : 42, y:floorY + 6}, {s:'bal_harp', x:W ? at(g, .36) : w - 26, y:floorY + 5}, ...(W ? [{s:'bal_harp', x:at(g, .84), y:floorY + 5}] : []),
      {s:'bal_punch', x:w - 30, y:h - 3, front:true}]; },
};

const lostfound = {
  build(p, g){
    const {floorY, w} = g, W = wide(g);
    wall(p, g, 'stripes', '#c8a868', '#b48c50', 10); panelling(p, g, '#5c8478', 40, 24); beams(p, g, '#7a4a28');
    const l = archWin(p, g, W ? at(g, .3) : 30, CLEAR + 4, W ? 46 : 32, 50, '#7a4a28');
    // shelves of things nobody has asked about in years
    if (W){ shelf(p, g, at(g, .4), at(g, .62), CLEAR + 24); shelf(p, g, at(g, .7), w - 14, CLEAR + 30); shelf(p, g, at(g, .7), w - 14, CLEAR + 62); } else shelf(p, g, at(g, .38), w - 10, CLEAR + 34);
    boards(p, g, '#8a5c38'); rug(p, g, ['#7a2c3c', '#e0b050', '#3a7a78', '#e0b050', '#a8404c'], {y:.6}); contact(p, 0, w, floorY + 1, .5, 6);
    return [l, lampLight(at(g, W ? .86 : .8), CLEAR + 20, 40, .22), lampLight(at(g, .5), floorY - 40, 60, .12)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), P = 'lost_parcel', out = [];
    if (W){ for (const [k, s] of [[.43, P], [.5, 'pan_jars_a'], [.58, P]]) out.push({s, x:at(g, k), y:CLEAR + 24}); for (const [k, s] of [[.75, 'pan_jars_b'], [.84, P], [.92, P]]) out.push({s, x:at(g, k), y:CLEAR + 30}); for (const [k, s] of [[.74, P], [.83, 'pan_jars_c'], [.93, P]]) out.push({s, x:at(g, k), y:CLEAR + 62});
      out.push({s:'lost_cubbies', x:36, y:floorY + 3}, {s:'lost_desk', x:at(g, .28), y:floorY + 6}, {s:'lost_cubbies', x:w - 34, y:floorY + 3}, {s:'lost_pile', x:at(g, .55), y:floorY + 8}); }
    else out.push({s:P, x:at(g, .48), y:CLEAR + 34}, {s:'pan_jars_a', x:at(g, .66), y:CLEAR + 34}, {s:P, x:at(g, .86), y:CLEAR + 34}, {s:'lost_desk', x:27, y:floorY + 5}, {s:'lost_pile', x:w - 66, y:floorY + 8});
    out.push({s:'lost_stand', x:20, y:h - 3, front:true}); return out; },
};

const laundry = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), mid = floorY - 62;
    wall(p, band(g, 6, mid), 'plaster', '#9cc8cc'); wall(p, band(g, mid, floorY + 1), 'tiles', '#e4e8e4', '#a8d4d8', 9); p.fill(6, mid - 3, w - 6, mid, (x, y) => q(ramp('#3a7a94'), wallLight(g, x, y) + .1, x, y, .3)); skirting(p, g, '#3a7a94');
    const l = archWin(p, g, W ? at(g, .56) : at(g, .6), CLEAR + 30, W ? 54 : 46, 46, '#f0ece0', {bars:2, rows:2});
    paving(p, g, '#c8ccc8', '#6898a8', {cols:W ? 20 : 9}); pool(p, g, at(g, .27), FIRE, {a:.14}); contact(p, 0, w, floorY + 1, .55, 6);
    // somebody has slopped
    p.fill(at(g, .4), floorY + 16, at(g, .4) + 46, floorY + 28, (x, y) => { const d = Math.hypot((x - at(g, .4) - 22)/21, (y - floorY - 22)/5); return d > 1 ? null : d > .85 ? [214, 240, 250] : q(ramp('#4c9ac0'), .7 - d*.3 + (y % 3 ? 0 : .1), x, y, .4); });
    return [l, fireLight(at(g, W ? .24 : .24), floorY - 6, 30, .3)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [];
    out.push({s:'lau_boiler', x:W ? at(g, .22) : 40, y:floorY + 5}, {s:'lau_mangle', x:W ? at(g, .8) : w - 28, y:floorY + 5});
    if (W) out.push({s:'lau_line_a', x:66, y:14}, {s:'lau_line_b', x:184, y:14}, {s:'lau_line_a', x:302, y:14}, {s:'lau_line_b', x:w + 46, y:14}, {s:'lau_hamper', x:at(g, .5), y:floorY + 5}); else out.push({s:'lau_line_a', x:66, y:CLEAR + 2}, {s:'lau_line_b', x:184, y:CLEAR + 2});
    out.push({s:'lau_hamper', x:w - 32, y:h - 4, front:true}); return out; },
};

const sauna = {
  build(p, g){
    const {floorY, w} = g, W = wide(g);
    wall(p, g, 'logs', '#c88c50', 13); skirting(p, g, '#8a5830');
    const l = archWin(p, g, W ? at(g, .5) : at(g, .66), CLEAR + 8, W ? 60 : 34, W ? 46 : 34, '#8a5830', {bars:W ? 3 : 2, rows:2});
    // steam, hanging about under the ceiling
    p.fill(6, 6, w - 6, floorY - 30, (x, y) => { const n = vn(x, y*2, 30, 4)*.7 + vn(x, y*2, 11, 6)*.3, a = Math.max(0, n - .42 - y/floorY*.3)*1.1; if (a <= 0) return null; const c = p.get(x, y), k = Math.floor(a*6 + (((x*3 + y*5) % 8)/8 - .5))/6; return c.map((v, i) => v + ([255, 244, 232][i] - v)*Math.max(0, Math.min(.5, k))); });
    boards(p, g, '#a87444', .74); pool(p, g, W ? at(g, .26) : 34, FIRE, {a:.24}); rug(p, g, ['#e8dcc4', '#c8404c', '#e8dcc4', '#c8404c'], {at:.55, rx:Math.min(44, w*.26), y:.55}); contact(p, 0, w, floorY + 1, .5, 6);
    return [l, fireLight(W ? at(g, .26) : 34, floorY - 24, 56, .4), lampLight(at(g, .85), CLEAR + 30, 30, .3)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'sau_stove', x:W ? at(g, .26) : 34, y:floorY + 6}];
    if (W) out.push({s:'sau_benches', x:at(g, .68), y:floorY + 5}, {s:'pan_tun', x:w - 36, y:floorY + 4}, {s:'pan_tun', x:34, y:floorY + 4}); else out.push({s:'sau_benches', x:w - 44, y:floorY + 5});
    out.push({s:'sau_pail', x:W ? w - 30 : 30, y:h - 4, front:true}); return out; },
};

const armory = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), c = w >> 1;
    wall(p, g, 'stone', '#74809c', 13); beams(p, g, '#6a4428');
    // banners
    const ban = (x, hex, top, len) => p.fill(x - 11, top, x + 12, top + len, (X, y) => { const t = top + len - 8 + Math.abs(X - x)*.7, e = Math.abs(X - x); if (y > t) return null; if (y < top + 2) return q(ramp('#d8a040'), .8, X, y); return q(ramp(e > 8 ? '#e0b050' : hex), wallLight(g, X, y, .64) + Math.sin(X*.8)*.1, X, y, .3); });
    for (const [k, hex] of W ? [[.1, '#a83040'], [.3, '#3a56a8'], [.7, '#3a56a8'], [.9, '#a83040']] : [[.13, '#a83040'], [.87, '#a83040']]) ban(at(g, k), hex, CLEAR - 8, W ? 66 : 60);
    flags(p, g, '#8a8ca4', .72); runner(p, g, '#a02c3c'); contact(p, 0, w, floorY + 1, .5, 6);
    return [lampLight(at(g, W ? .2 : .06), CLEAR + 40, 30, .4), lampLight(at(g, W ? .8 : .94), CLEAR + 40, 30, .4), {x:c, y:CLEAR + 40, r:60, col:[200, 214, 255], a:.12}];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), c = w >> 1, out = [{s:'arm_fan', x:c, y:W ? 116 : CLEAR + 76}];
    if (W) out.push({s:'arm_rack', x:at(g, .2), y:floorY + 4}, {s:'arm_suit', x:at(g, .37), y:floorY + 5}, {s:'arm_goose', x:c, y:floorY + 5}, {s:'arm_suit', x:at(g, .63), y:floorY + 5}, {s:'arm_rack', x:at(g, .8), y:floorY + 4}, {s:'arm_shield_a', x:at(g, .2), y:84}, {s:'arm_shield_b', x:at(g, .8), y:84}, {s:'arm_suit', x:24, y:floorY + 5}, {s:'arm_suit', x:w - 24, y:floorY + 5});
    else out.push({s:'arm_rack', x:38, y:floorY + 3}, {s:'arm_suit', x:w - 26, y:floorY + 6}, {s:'arm_goose', x:at(g, .55), y:floorY + 5});
    out.push({s:'arm_helmets', x:32, y:h - 4, front:true}); return out; },
};

const pantry = {
  shelves(g){ const W = wide(g), out = []; for (let y = CLEAR + 24; y < g.floorY - (W ? 66 : 60); y += 26) out.push(y); return out; },
  build(p, g){
    const {floorY, w} = g, W = wide(g);
    wall(p, g, 'stone', '#b89a78', 10); beams(p, g, '#7a4a28', 26);
    for (const y of this.shelves(g)) shelf(p, g, 10, w - 11, y, '#8a5830');
    for (const x of W ? [10, at(g, .25), at(g, .5), at(g, .75), w - 14] : [10, w >> 1, w - 14]) p.fill(x, CLEAR + 4, x + 4, floorY - 2, (X, y) => q(ramp('#8a5830'), wallLight(g, X, y, .66) - (X - x)*.1, X, y, .3));
    flags(p, g, '#a88468', .72); contact(p, 0, w, floorY + 1, .5, 6);
    return [lampLight(at(g, .34), CLEAR + 30, 50, .24), lampLight(at(g, .74), floorY - 46, 50, .24)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [], J = ['pan_jars_a', 'pan_jars_b', 'pan_jars_c'];
    this.shelves(g).forEach((y, r) => { for (let x = 34, i = 0; x < w - 24; x += 40, i++) out.push({s:(i*2 + r) % 7 === 4 ? 'lost_parcel' : J[(i + r*2) % 3], x, y}); });
    if (W) out.push({s:'pan_tun', x:36, y:floorY + 4}, {s:'pan_tun', x:92, y:floorY + 4}, {s:'pan_cheese', x:at(g, .52), y:floorY + 6}, {s:'pan_tun', x:w - 90, y:floorY + 4}, {s:'pan_tun', x:w - 34, y:floorY + 4}, {s:'pan_hams', x:at(g, .37), y:14, hang:6}, {s:'pan_hams', x:at(g, .8), y:14, hang:6}); else out.push({s:'pan_cheese', x:42, y:floorY + 6}, {s:'pan_tun', x:w - 32, y:floorY + 4}, {s:'pan_hams', x:at(g, .57), y:CLEAR + 50, hang:6});
    out.push({s:'pan_sacks', x:W ? w - 34 : w - 32, y:h - 3, front:true}); return out; },
};

const garden = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), iron = ramp('#e8ece4'), c = w/2, low = floorY - 20;
    // a glasshouse: sky from wall to wall behind white iron, arching in the middle
    outside(p, g, 6, 6, w - 6, low, () => true, {seed:4});
    const day = g.tod.sun != null, n = W ? 12 : 6, pw = (w - 12)/n, spring = CLEAR + 30;
    for (const [i, x] of [...Array(Math.ceil(w/13))].map((_, i) => [i, i*13 + 4])){ const r = 7 + hv(i, 3, 5)*7, y0 = low - 2; p.fill(x - 14, y0 - 24, x + 15, low, (X, y) => Math.hypot((X - x)/r, (y - y0)/(r*1.2)) + (hv(X, y, 8) - .5)*.2 < 1 ? q(ramp(i % 3 ? '#3f7e4a' : '#5a9a4c'), (day ? .5 : .26) - (y - y0 + 14)*.016 + (hv(X >> 1, y >> 1, 9) - .5)*.3, X, y, .4) : null); }
    p.fill(6, 6, w - 6, low, (x, y) => { const f = (x - 6)/pw, e = Math.abs(f - Math.round(f))*pw, arch = Math.abs(Math.hypot((x - c)/(w*.5), Math.max(0, spring - y)/(spring - 8)) - 1)*w*.4;
      if (y < spring && arch < 2.2) return q(iron, .85 - arch*.12, x, y, .2); if (y < spring && Math.hypot((x - c)/(w*.5), (spring - y)/(spring - 8)) > 1) return q(ramp('#4a7a6a'), wallLight(g, x, y, .5), x, y, .3);
      if (e < 1.1) return q(iron, day ? .92 : .6, x, y, .2); const v = (y - 6) % 34; if (v < 1.6) return q(iron, day ? .8 : .5, x, y, .2); if (y >= spring - 1 && y < spring + 2) return q(iron, day ? .95 : .66, x, y);
      return (x + y*1.4 + Math.round(f)*9) % 90 < 5 ? p.get(x, y).map(v => v + (day ? 26 : 12)) : null; });
    p.fill(6, low, w - 6, floorY + 1, (x, y) => { const Y = y - low, X = (x + (Math.floor(Y/6) % 2)*7) % 14; return Y < 3 ? q(iron, .95 - Y*.2, x, y, .3) : q(ramp('#b4684a'), wallLight(g, x, y, .62) - (X === 0 || Y % 6 === 3 ? .3 : 0) + (hv(Math.floor((x + (Math.floor(Y/6) % 2)*7)/14), Math.floor(Y/6), 3) - .5)*.2, x, y, .3); });
    grass(p, g, '#58a84c', '#d0ae74'); contact(p, 0, w, floorY + 1, .6, 5);
    return [dayLight(g, c, CLEAR + 40, w*.5), lampLight(at(g, .2), CLEAR + 26, 24, .2), lampLight(at(g, .83), CLEAR + 30, 24, .2)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [];
    if (W) out.push({s:'gar_bed_a', x:38, y:floorY + 5}, {s:'gar_bed_c', x:92, y:floorY + 4}, {s:'gar_bed_b', x:146, y:floorY + 5}, {s:'gar_snapper', x:at(g, .56), y:floorY + 7}, {s:'gar_bed_c', x:w - 94, y:floorY + 4}, {s:'gar_bed_a', x:w - 38, y:floorY + 5}, {s:'gar_basket', x:at(g, .2), y:22, hang:6}, {s:'gar_basket', x:at(g, .4), y:14, hang:6}, {s:'gar_basket', x:at(g, .72), y:18, hang:6}, {s:'gar_basket', x:at(g, .9), y:26, hang:6});
    else out.push({s:'gar_bed_c', x:32, y:floorY + 4}, {s:'gar_snapper', x:at(g, .53), y:floorY + 7}, {s:'gar_bed_a', x:w - 31, y:floorY + 5}, {s:'gar_basket', x:at(g, .2), y:CLEAR + 2, hang:6}, {s:'gar_basket', x:at(g, .83), y:CLEAR + 8, hang:6});
    out.push({s:'gar_can', x:w - 34, y:h - 4, front:true}); return out; },
};

export const SET2 = {menagerie, ballroom, lostfound, laundry, sauna, armory, pantry, garden};
