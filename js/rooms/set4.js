// The last group of room sets: Hall of Mirrors, Conjuring Hall, Tinker's Workshop, Scriptorium, Alchemy Lab,
// Music Room, Tea Room, Minion Nooks, Game Room, Workout Room, Joke Shop, Portrait Gallery, Hat Room, Trophy
// Room and Rookery. See js/roomset.js for what a set is, js/roomkit.js for the paints, tools/art/rooms4.py for
// the sprites.
import { q } from '../hodge.js';
import { INK, CLEAR, ramp, hv, wide, wallLight, wall, band, panelling, skirting, beams, paving, boards, flags, rug, runner, archWin, outside, dayLight, fireLight, lampLight, pool, drapes, column, shelf, contact } from '../roomkit.js';

const at = (g, k) => Math.round(g.w*k);
const glow = (x, y, r, col, a = .3) => ({x, y, r, col, a});
// a hanging lamp on a chain, for rooms with no fire
const lantern = (p, x, top, y, hex = '#e0a83a') => { p.line(x, top, x, y - 8, INK); p.fill(x - 5, y - 8, x + 6, y + 5, (X, Y) => Y < y - 5 ? (Math.abs(X - x) <= Y - y + 9 ? ramp(hex)[3] : null) : Math.abs(X - x) === 5 || Y === y + 4 ? ramp(hex)[2] : Math.abs(X - x) < 2 && Y > y - 3 ? [255, 250, 214] : [255, 206, 118]); };

const mirrors = {
  build(p, g){
    const {floorY, w} = g, W = wide(g);
    wall(p, g, 'damask', '#7c3a78', '#c878b4', 24); panelling(p, g, '#d8c8dc', 22, 26);
    // a chequered floor polished until it is a mirror as well
    paving(p, g, '#f0e4ee', '#6a4a84', {cols:W ? 18 : 8, light:.84, gap:.16});
    p.fill(0, floorY + 2, w, g.h, (x, y) => { const c = p.get(x, y), k = Math.max(0, .34 - (y - floorY)/110), s = (x + y*.4) % 46 < 5 ? .12 : 0; return k + s <= 0 ? null : [c[0] + (225 - c[0])*(k*.6 + s), c[1] + (205 - c[1])*(k*.5 + s), c[2] + (250 - c[2])*(k*.7 + s)]; });
    contact(p, 0, w, floorY + 1, .6, 5);
    const xs = W ? [.27, .73] : [.5]; for (const k of xs) lantern(p, at(g, k), 5, W ? 34 : CLEAR + 10, '#e8b84a');
    return [...xs.map(k => lampLight(at(g, k), W ? 34 : CLEAR + 10, 52, .34)), glow(at(g, .5), floorY + 30, 60, [255, 190, 240], .12)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = W
    ? [['mir_round', .055 + .04, -46], ['mir_tall', .25, 4], ['mir_fun', .43, 4], ['mir_tall', .6, 4], ['mir_fun', .77, 4], ['mir_round', .91, -46]].map(([s, k, y]) => ({s, x:at(g, k), y:floorY + y}))
    : [{s:'mir_tall', x:36, y:floorY + 4}, {s:'mir_fun', x:at(g, .52), y:floorY + 4}, {s:'mir_round', x:w - 30, y:floorY - 26}];
    out.push({s:'mir_polish', x:w - 34, y:h - 4, front:true}); return out; },
};

const hall = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), c = at(g, .5), VI = ramp('#9448e0'), L = [];
    wall(p, g, 'stone', '#75689c', 12);
    if (W) for (const k of [.2, .8]) L.push(archWin(p, g, at(g, k), CLEAR - 8, 34, floorY - CLEAR - 36, '#a898c4', {bars:1, rows:4, moon:k > .5}));
    // a tall niche of stars behind the crystal ball
    const r = W ? 48 : 44, t = CLEAR + r - (W ? 14 : 0); p.fill(c - r - 5, t - r - 5, c + r + 6, floorY + 1, (x, y) => { const d = y < t ? Math.hypot(x - c, y - t) : Math.abs(x - c); if (d > r + 5) return null; if (d > r + 4 || d > r - .6 && d < r + .4) return INK; if (d > r) return q(ramp('#e0ac44'), .78 - (x - c)*.004, x, y, .3); const s = hv(x, y, 8); return s > .988 ? [250, 236, 255] : q(ramp('#4a3a9c'), .62 - (y - t + r)/(floorY - t + r)*.12 - Math.hypot(x - c, y - floorY + 60)*.003, x, y, .5); });
    for (const x of W ? [at(g, .33), at(g, .67)] : []) column(p, g, x, 13, '#c4b4d8');
    flags(p, g, '#7d719c', .66);
    // the circle, drawn in something that has not stopped glowing
    const cy = floorY + Math.round((g.h - floorY)*.46), rx = Math.min(98, w*.44), ry = rx*.34;
    p.fill(c - rx - 1 | 0, cy - ry - 1 | 0, c + rx + 2 | 0, Math.min(g.h, cy + ry + 2 | 0), (x, y) => { const X = (x - c)/rx, Y = (y - cy)/ry, d = Math.hypot(X, Y), a = Math.atan2(Y, X); if (d > 1) return null; if (d > .95 || d > .73 && d < .77) return VI[4]; if (d > .77) return ((a/Math.PI*14 + 28) % 1) > .58 && d > .81 && d < .91 ? VI[4] : q(VI, .32, x, y, .5);
      for (let i = 0; i < 7; i++){ const A = -Math.PI/2 + i*Math.PI*2/7, B = A + Math.PI*6/7, ax = Math.cos(A)*.73, ay = Math.sin(A)*.73, bx = Math.cos(B)*.73, by = Math.sin(B)*.73, L2 = Math.hypot(bx - ax, by - ay), dd = Math.abs((X - ax)*(by - ay) - (Y - ay)*(bx - ax))/L2; if (dd < .018) return VI[3]; }
      const o = p.get(x, y); return [o[0]*.72 + 34, o[1]*.62 + 8, o[2]*.75 + 58]; });
    contact(p, 0, w, floorY + 1, .55, 6);
    return [...L, glow(c, floorY - 42, 78, [190, 110, 255], .4), glow(c, cy, rx*.8, [180, 90, 255], .2), fireLight(W ? at(g, .12) : 26, floorY - 24, 34, .3), ...(W ? [fireLight(at(g, .9), floorY - 24, 34, .3)] : [])];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'hal_orb', x:at(g, .5), y:floorY + 6}, {s:'hal_candles', x:W ? at(g, .1) : 24, y:floorY + 5}];
    if (W) out.push({s:'hal_tome', x:at(g, .77), y:floorY + 7}, {s:'hal_candles', x:at(g, .92), y:floorY + 5}, {s:'hal_tome', x:at(g, .25), y:floorY + 7}); else out.push({s:'hal_tome', x:w - 32, y:floorY + 8});
    out.push({s:'obs_books', x:w - 24, y:h - 5, front:true}); return out; },
};

const workshop = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), x0 = W ? at(g, .37) : 12, x1 = W ? at(g, .63) : w - 12, L = [];
    wall(p, g, 'planks', '#a8764a', 15); skirting(p, g, '#2c7c84'); beams(p, g, '#6a4226', 40);
    // the plan, in white line on blue: the machine does not match it
    const t = CLEAR + (W ? 2 : 0), b = t + (W ? 66 : 30); if (W) p.fill(x0, t, x1, b, (x, y) => { const e = Math.min(x - x0, x1 - 1 - x, y - t, b - 1 - y), X = x - (x0 + x1)/2, Y = y - (t + b)/2; if (e < 1) return INK; if (e < 3) return q(ramp('#e8d8b0'), .8, x, y); if (Math.abs(Math.hypot(X + 14, Y - 4) - 14) < .8 || Math.abs(Math.hypot(X - 10, Y + 6) - 9) < .8 || Math.hypot(X + 14, Y - 4) < 1.6 || Math.hypot(X - 10, Y + 6) < 1.6 || (Math.abs(Y - 20) < .6 && Math.abs(X) < 30) || (Math.abs(X - 26) < .6 && Y > -14 && Y < 20)) return [226, 240, 255]; return q(ramp('#3a68b0'), ((x - x0) % 8 === 0 || (y - t) % 8 === 0) ? .62 : .48, x, y, .3); });
    if (W) L.push(archWin(p, g, at(g, .12), CLEAR, 48, 56, '#7a4a28')); else L.push(archWin(p, g, w - 34, CLEAR + 2, 40, 36, '#7a4a28', {rows:2}));
    boards(p, g, '#8e6844', .7); rug(p, g, ['#8a4a30', '#3a8a90', '#c89050', '#3a8a90'], {at:W ? .5 : .5, rx:Math.min(76, w*.36), y:.58}); contact(p, 0, w, floorY + 1, .55, 6);
    const lx = W ? at(g, .27) : 40; lantern(p, lx, 5, W ? 60 : CLEAR + 14); return [...L, lampLight(lx, W ? 60 : CLEAR + 14, 56, .36), lampLight(W ? at(g, .76) : at(g, .66), floorY - 36, 40, .2)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'wor_machine', x:W ? at(g, .76) : w - 58, y:floorY + 5}];
    if (W) out.push({s:'wor_bench', x:at(g, .42), y:floorY + 7}, {s:'for_tools', x:at(g, .27) - 4, y:floorY - 34}, {s:'pan_tun', x:34, y:floorY + 4}, {s:'arm_shield_a', x:w - 18, y:86}); else out.push({s:'wor_bench', x:38, y:floorY + 12});
    out.push({s:'wor_cogs', x:32, y:h - 4, front:true}); return out; },
};

const scriptorium = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), L = [];
    wall(p, g, 'plaster', '#d0b48c', 9); panelling(p, g, '#7a5236', 26, 24);
    // stone ribs meeting overhead, and coloured glass
    const ks = W ? [.3, .5, .7] : [.66]; for (const k of ks) L.push(archWin(p, g, at(g, k), CLEAR - (W ? 6 : -4), W ? 40 : 46, W ? 74 : 60, '#b8a494', {bars:2, rows:4, moon:k > .6}));
    for (const k of ks){ const cx = at(g, k), t = CLEAR - (W ? 6 : -4), COL = ['#d84848', '#e8b840', '#4888d8', '#58b058', '#a058c8']; p.fill(cx - 19, t + 5, cx + 20, t + (W ? 70 : 56), (x, y) => { const c = p.get(x, y), a = Math.abs(x - cx), lum = c[0] + c[1] + c[2]; if (lum < 130 || a > (W ? 15 : 18)) return null; const n = hv(Math.floor((x - cx)/8), Math.floor((y - t)/10), 5)*5 | 0, r = ramp(COL[n])[g.tod.sun != null ? 3 : 1]; return c.map((v, i) => v*.35 + r[i]*.65); }); }
    boards(p, g, '#7c5638', .7); runner(p, g, '#8a3040');
    // colours from the glass, lying on the floor
    if (g.tod.sun != null) for (const [i, col] of [[0, [220, 70, 70]], [1, [240, 190, 70]], [2, [80, 140, 230]]]) p.fill(0, floorY + 6, w, g.h, (x, y) => { const u = x - at(g, W ? .5 : .6) - (y - floorY)*.5 - (i - 1)*16; if (Math.abs(u) > 7 || y > floorY + 42) return null; const c = p.get(x, y); return c.map((v, j) => v + (col[j] - v)*.24); });
    contact(p, 0, w, floorY + 1, .55, 6); return [...L, lampLight(W ? at(g, .3) - 24 : 16, floorY - 54, 34, .4), lampLight(W ? at(g, .6) - 24 : at(g, .7), floorY - 50, 34, W ? .4 : .18)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'scr_desk', x:W ? at(g, .3) : 38, y:floorY + 7}, {s:'scr_book', x:W ? at(g, .82) : w - 40, y:floorY + 6}, {s:'scr_pages', x:W ? at(g, .13) : 46, y:W ? 58 : CLEAR + 16}];
    if (W) out.push({s:'scr_desk', x:at(g, .6), y:floorY + 7}, {s:'obs_case', x:36, y:floorY + 4}, {s:'scr_pages', x:at(g, .88), y:42});
    out.push({s:'scr_inks', x:w - 32, y:h - 4, front:true}); return out; },
};

const alchemy = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), cx = W ? at(g, .27) : 46, G = [70, 240, 170];
    wall(p, g, 'stone', '#5f8478', 11); beams(p, g, '#54402c', 36);
    // shelves of things that must never be put next to each other
    const s0 = W ? at(g, .44) : at(g, .5), s1 = W ? w - 12 : w - 8; for (const y of W ? [72, 104] : [CLEAR + 24]) shelf(p, g, s0, s1, y, '#8a5c34');
    if (W) shelf(p, g, 12, 74, 104, '#8a5c34');
    // splashes up the wall, each one a lesson
    for (let i = 0; i < 7; i++){ const x = cx - 34 + hv(i, 1, 3)*72, y = floorY - 60 - hv(i, 2, 3)*44, r = 2 + hv(i, 3, 3)*4; p.fill(x - r | 0, y - r | 0, x + r + 1 | 0, y + r*3 | 0, (X, Y) => Math.hypot(X - x, Y - y) < r || Math.abs(X - x) < 1 && Y > y ? q(ramp(['#3cd8a8', '#d868b8', '#d8b840'][i % 3]), .44, X, Y, .4) : null); }
    flags(p, g, '#64807a', .66); pool(p, g, cx, G, {a:.36, r:36, d:56});
    p.fill(0, floorY + 2, w, g.h, (x, y) => { const d = Math.hypot((x - at(g, .66))/15, (y - floorY - 42)/4) + hv(x >> 2, y >> 1, 2)*.24; return d < 1 ? q(ramp('#3cd8a8'), .62 - d*.2, x, y, .3) : d < 1.12 ? INK : null; });
    if (!W) for (const x of [28, 58]) p.line(x, 6, x, CLEAR - 2, INK);
    contact(p, 0, w, floorY + 1, .5, 6); return [glow(cx, floorY - 34, 80, G, .46), glow(cx, floorY + 18, 60, G, .18), fireLight(W ? at(g, .69) - 30 : w - 84, floorY - 30, 34, .34)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), cx = W ? at(g, .27) : 46, out = [{s:'alc_cauldron', x:cx, y:floorY + 7}];
    if (W) out.push({s:'alc_still', x:at(g, .69), y:floorY + 6}, {s:'alc_croc', x:at(g, .32), y:14}, {s:'alc_potions_a', x:at(g, .52), y:73}, {s:'alc_potions_b', x:at(g, .7), y:73}, {s:'alc_potions_b', x:at(g, .55), y:105}, {s:'alc_potions_a', x:at(g, .86), y:105}, {s:'alc_potions_a', x:44, y:105}, {s:'st_hatstand', x:w - 22, y:floorY + 4});
    else out.push({s:'alc_still', x:w - 54, y:floorY + 5}, {s:'alc_potions_a', x:w - 34, y:CLEAR + 25});
    if (!W) out.push({s:'alc_croc', x:44, y:CLEAR - 4});
    out.push({s:'alc_crate', x:w - 34, y:h - 4, front:true}); return out; },
};

const music = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), c = W ? at(g, .5) : at(g, .4);
    wall(p, g, 'stripes', '#a8486c', '#c06080', 13); panelling(p, g, '#f0dcc8', 26, 24);
    // an alcove for the organ, with notes painted round the arch
    const r = W ? 62 : 58, t = floorY - 74, G = ramp('#e8b84a'); p.fill(c - r - 6, t - r, c + r + 7, floorY + 1, (x, y) => { const d = y < t ? Math.hypot(x - c, (y - t)*1.0) : Math.abs(x - c); if (d > r + 6 || y < 14) return null; if (d > r + 5 || Math.abs(d - r) < .6) return INK; if (d > r) return q(G, .8 - (x - c)*.003, x, y, .3); return q(ramp('#5c2c5c'), .56 - d*.003, x, y, .5); });
    boards(p, g, '#a8683c', .74); rug(p, g, ['#5c2c6c', '#e8c060', '#a83a68', '#e8c060', '#3a4a8c'], {at:W ? .5 : .55, rx:Math.min(80, w*.38), y:.56}); contact(p, 0, w, floorY + 1, .55, 6);
    const L = []; if (W) for (const k of [.17, .83]) L.push(archWin(p, g, at(g, k), CLEAR - 4, 42, 66, '#f0dcc8', {moon:k > .5})); const lx = W ? [at(g, .31), at(g, .69)] : [w - 24]; for (const x of lx){ lantern(p, x, 5, W ? 44 : CLEAR + 16); L.push(lampLight(x, W ? 44 : CLEAR + 16, 48, .34)); } L.push(lampLight(c, floorY - 40, 50, .2)); return L;
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'mus_organ', x:W ? at(g, .5) : at(g, .4), y:floorY + 4}];
    if (W) out.push({s:'mus_drums', x:at(g, .25), y:floorY + 8}, {s:'mus_drums', x:at(g, .76), y:floorY + 8}, {s:'mus_tuba', x:26, y:floorY + 6}, {s:'mus_tuba', x:w - 26, y:floorY + 6}); else out.push({s:'mus_tuba', x:w - 26, y:floorY + 8});
    out.push({s:W ? 'mus_case' : 'mus_drums', x:W ? 34 : 34, y:h - 4, front:true}); return out; },
};

const tearoom = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), px = W ? at(g, .3) : 58, wx = W ? at(g, .64) : w - 34;
    wall(p, g, 'stripes', '#f0c8b0', '#f8e0c8', 9);
    // roses on the wallpaper
    p.fill(6, 6, w - 6, floorY - 28, (x, y) => { const X = (x + (Math.floor(y/20) % 2)*18) % 36 - 9, Y = y % 20 - 10, d = Math.hypot(X, Y); return d < 1.4 ? ramp('#c83c60')[3] : d < 3.2 ? q(ramp('#ec7898'), .62, x, y, .3) : Math.abs(X - 4) + Math.abs(Y - 2) < 2 ? ramp('#5cb050')[2] : null; });
    panelling(p, g, '#8cc0b0', 26, 20);
    const l = archWin(p, g, wx, CLEAR + 4, W ? 66 : 42, W ? 62 : 48, '#fff4e4', {bars:3}); drapes(p, g, wx - (W ? 46 : 28), wx + (W ? 46 : 28), CLEAR - 4, CLEAR + (W ? 78 : 64), '#e06888', {w:W ? 13 : 8, gold:'#fff0d8'});
    paving(p, g, '#fbeedc', '#8cc8b8', {cols:W ? 18 : 8, light:.84, gap:.2}); rug(p, g, ['#e06888', '#fff0d8', '#f0a0a8', '#fff0d8', '#8cc0b0'], {rx:Math.min(80, w*.38), y:.58}); contact(p, 0, w, floorY + 1, .65, 5);
    return [l, lampLight(px, floorY - 40, 60, .2), lampLight(wx, floorY - 26, 40, .16)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'tea_pot', x:W ? at(g, .3) : 60, y:floorY + 5}];
    if (W) out.push({s:'tea_table', x:at(g, .64), y:floorY + 9}, {s:'hea_chair_b', x:w - 32, y:floorY + 8}, {s:'pan_tun', x:26, y:floorY + 4}); else out.push({s:'tea_table', x:w - 38, y:floorY + 13});
    out.push({s:'tea_cakes', x:W ? w - 36 : 32, y:h - 4, front:true}); return out; },
};

const nooks = {
  // round holes in a wall like a honeycomb, each with a quilt in it and somebody asleep
  holes(g){ const W = wide(g), r = 17, n = Math.max(3, Math.floor((g.w - 20)/44)), step = (g.w - 20)/n, out = []; for (let j = 0; j < 3; j++) for (let i = 0; i < n - (j % 2); i++){ const x = Math.round(10 + step*(i + .5 + (j % 2)*.5)), y = g.floorY - 27 - j*41; if (y - r > (W ? 12 : CLEAR - 4)) out.push({x, y, r, i:i + j*7}); } return out; },
  build(p, g){
    const {floorY, w} = g, W = wide(g), QU = ['#e05868', '#4a98d8', '#e8b040', '#5cb468', '#a868d0', '#f08848'], L = [];
    wall(p, g, 'plaster', '#9c84c0', 5); skirting(p, g, '#5c4688');
    for (const {x:cx, y:cy, r, i} of this.holes(g)){ const lit = hv(i, 3, 9) > .5, col = ramp(QU[i % QU.length]), full = hv(i, 5, 2) > .3;
      p.fill(cx - r - 4, cy - r - 4, cx + r + 5, cy + r + 5, (x, y) => { const X = x - cx, Y = y - cy, d = Math.hypot(X, Y); if (d > r + 4) return null; if (d > r + 3 || Math.abs(d - r) < .6) return INK; if (d > r) return q(ramp('#d8a868'), .78 - (X + Y)*.012, x, y, .3);
        // a sleepy mote: dark, round, two shut eyes
        const m = Math.hypot(X + 4, Y - 2 + (i % 3)); if (Y > 5 + Math.sin(X*.5)*1.2) return q(col, .66 - (X + r)*.008 + ((((X + 60)/6 | 0) + (Y/6 | 0)) % 2 ? .16 : 0) + (Y < 7.4 ? .2 : 0), x, y, .3);
        if (full && m < 7.5){ const ey = Y + 1 + (i % 3) - 2; return (X === -7 || X === -6 || X === -2 || X === -1) && ey === 0 ? [236, 226, 255] : m > 6.6 && X + Y < -4 ? [104, 88, 150] : [44, 34, 74]; }
        if (Y > 0 && X < 5 && X > -13) return q(ramp('#f4e8dc'), .84 - (Y > 3 ? .15 : 0), x, y, .2); return lit ? q(ramp('#f0b050'), .7 - d*.012, x, y, .5) : q(ramp('#9884cc'), .5 - d*.012, x, y, .5); });
      if (lit) L.push(lampLight(cx, cy, 22, .24)); }
    boards(p, g, '#9a7458', .72); rug(p, g, ['#e05868', '#f8e0b0', '#4a98d8', '#f8e0b0', '#5cb468', '#f8e0b0', '#e8b040'], {rx:Math.min(76, w*.4), y:.54}); contact(p, 0, w, floorY + 1, .55, 6);
    L.push(lampLight(at(g, .5), floorY + 10, 70, .14), lampLight(at(g, .2), floorY - 40, 40, .14)); return L.slice(-9);
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'lib_ladder', x:W ? at(g, .34) : 24, y:floorY + 4}];
    if (W) out.push({s:'lib_ladder', x:at(g, .74), y:floorY + 4}, {s:'dor_mobile', x:at(g, .5), y:6, hang:4}, {s:'dor_trunk', x:w - 40, y:floorY + 8}); else out.push({s:'dor_trunk', x:w - 40, y:floorY + 10});
    out.push({s:'dor_slippers', x:w - 34, y:h - 5, front:true}); return out; },
};

const gameroom = {
  build(p, g){
    const {floorY, w} = g, W = wide(g);
    wall(p, g, 'damask', '#2f7a58', '#58b07c', 22); panelling(p, g, '#8a4a30', 34, 24);
    // the floor is the board
    paving(p, g, '#f4e6c8', '#8a3c34', {cols:W ? 12 : 6, light:.82, gap:.12}); contact(p, 0, w, floorY + 1, .55, 6);
    // the scoreboard, in chalk: tallies, and nobody agrees whose
    const x0 = W ? at(g, .62) : w - 66, y0 = CLEAR + (W ? -2 : 4), bw = W ? 70 : 56, bh = W ? 44 : 34; p.fill(x0 - 3, y0 - 3, x0 + bw + 3, y0 + bh + 3, (x, y) => { const X = x - x0, Y = y - y0, e = Math.min(X, Y, bw - 1 - X, bh - 1 - Y); if (e < -2) return INK; if (e < 0) return q(ramp('#c88848'), .76, x, y, .3); const row = Math.floor((Y - 4)/9), yy = (Y - 4) % 9, n = 4 + hv(row, 1, 4)*8 | 0, k = Math.floor((X - 6)/4), f = (X - 6) % 4; if (row >= 0 && yy < 7 && Y < bh - 5 && k >= 0 && k < n && (f === 0 || Math.abs(yy - 3) < 1 && k % 5 < 4 && k % 5 >= 0 && Math.floor(k/5) < Math.floor(n/5))) return [232, 240, 232]; return q(ramp('#2c4a44'), .42, x, y, .4); });
    const xs = W ? [at(g, .3), at(g, .84)] : [at(g, .36)], ly = W ? 52 : CLEAR + 16; for (const x of xs) lantern(p, x, 5, ly, '#5cb468'); return [...xs.map(x => lampLight(x, ly, 60, .38)), lampLight(at(g, .5), floorY + 14, 70, .16)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'gam_cards', x:W ? at(g, .3) : 44, y:floorY + 10}];
    if (W) out.push({s:'gam_knight', x:at(g, .52), y:floorY + 8}, {s:'gam_queen', x:at(g, .72), y:floorY + 8}, {s:'gam_rook', x:at(g, .92), y:floorY + 8}, {s:'gam_knight', x:at(g, .1), y:floorY + 8}, {s:'gam_darts', x:at(g, .47), y:86}); else out.push({s:'gam_knight', x:at(g, .57), y:floorY + 9}, {s:'gam_queen', x:w - 25, y:floorY + 9}, {s:'gam_darts', x:30, y:floorY - 46});
    out.push({s:'gam_dice', x:W ? 34 : 32, y:h - 4, front:true}); return out; },
};

const gym = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), L = [];
    wall(p, band(g, 6, floorY - 48), 'plaster', '#e8c49c', 6); wall(p, band(g, floorY - 48, floorY + 1), 'planks', '#c8864c', 12); p.fill(6, floorY - 51, w - 6, floorY - 46, (x, y) => q(ramp('#c8443c'), wallLight(g, x, y) + .14 - (y - floorY + 51)*.05, x, y, .2)); skirting(p, g, '#8a4a30');
    for (const k of W ? [.3, .64] : [.3]) L.push(archWin(p, g, at(g, k), CLEAR - (W ? 6 : -2), W ? 62 : 48, W ? 56 : 40, '#c8443c', {bars:3, rows:2, moon:k > .5}));
    // wall bars, polished by people hanging off them and thinking
    const bx = W ? at(g, .86) : w - 62, bw = W ? 44 : 38; for (let y = CLEAR + 16; y < floorY - 8; y += 9) p.fill(bx, y, bx + bw, y + 3, (X, Y) => Y === y + 2 ? INK : q(ramp('#e8b070'), .86 - (Y - y)*.25, X, Y)); for (const x of [bx - 2, bx + bw - 2]) p.fill(x, CLEAR + 12, x + 5, floorY, (X, y) => X === x + 4 ? INK : q(ramp('#b07038'), .78 - (X - x)*.1, X, y, .3));
    { const x = (W ? at(g, .48) : w - 24) - 1, b = W ? 64 : floorY - 86; for (let y = 6; y < b; y++) p.fill(x, y, x + 2, y + 1, () => y % 4 < 2 ? [150, 156, 184] : INK); }
    boards(p, g, '#d89a5c', .76);
    // lines painted for a game whose rules are lost, and a mat
    const cx = at(g, .5), cy = floorY + (g.h - floorY)*.5; p.fill(0, floorY + 3, w, g.h, (x, y) => Math.abs(Math.hypot((x - cx)/2.9, y - cy) - Math.min(24, w*.13)) < .8 ? [250, 244, 230] : Math.abs(x - cx - (y - cy)*.1) < 1.2 ? ramp('#3a78c8')[3] : null);
    contact(p, 0, w, floorY + 1, .6, 6); return [...L, dayLight(g, at(g, .3), floorY + 20, 70), lampLight(at(g, .75), CLEAR + 24, 44, .18)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'gym_barbell', x:W ? at(g, .28) : 60, y:floorY + 8}, {s:'gym_bag', x:W ? at(g, .48) : w - 24, y:W ? 62 : floorY - 88}];
    if (W) out.push({s:'gym_horse', x:at(g, .66), y:floorY + 9}, {s:'arm_shield_a', x:at(g, .08), y:92}); else out.push({s:'gym_horse', x:w - 46, y:floorY + 20});
    out.push({s:'gym_small', x:W ? 36 : 34, y:h - 4, front:true}); return out; },
};

const jokeshop = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), jx = W ? at(g, .34) : 48;
    wall(p, g, 'stripes', '#f0b83c', '#e05878', 17);
    // spots, because the stripes were not enough
    p.fill(6, 6, w - 6, floorY - 6, (x, y) => { const X = x % 17 - 8, Y = y % 17 - 8; return Math.hypot(X, Y) < 2.6 ? q(ramp('#fff0d0'), wallLight(g, x, y) + .24, x, y, .2) : null; }); skirting(p, g, '#6a3a94');
    // a big top over it all
    const top = W ? 12 : CLEAR - 6; p.fill(6, 5, w - 6, top + 18, (x, y) => { const c = Math.floor(x/16), X = x % 16 - 8, e = top + 7 + Math.sqrt(Math.max(0, 64 - X*X)); return y > e + 1 ? null : y > e ? INK : q(ramp(c % 2 ? '#f8ecd8' : '#6a3a94'), .74 - (y < top ? .1 : 0) - Math.abs(X)*.012, x, y, .3); });
    const sx = W ? at(g, .56) : at(g, .56), sy = W ? [82, 112] : [CLEAR + 40]; for (const y of sy) shelf(p, g, sx, w - 12, y, '#6a3a94');
    paving(p, g, '#fff0d8', '#6ab4c8', {cols:W ? 16 : 7, light:.86, gap:.14}); contact(p, 0, w, floorY + 1, .6, 6); return [lampLight(jx, floorY - 70, 64, .26), lampLight(at(g, .78), floorY - 40, 56, .26), glow(at(g, .5), floorY + 24, 70, [255, 190, 230], .12)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'jok_jack', x:W ? at(g, .3) : 46, y:floorY + 6}];
    if (W) out.push({s:'jok_pies', x:at(g, .76), y:floorY + 8}, {s:'mir_fun', x:at(g, .1), y:floorY + 4}, {s:'hat_row_b', x:at(g, .72), y:83}, {s:'hat_row_a', x:at(g, .7), y:113}, {s:'gal_minion', x:w - 30, y:78}, {s:'st_hatstand', x:at(g, .52), y:floorY + 4}); else out.push({s:'jok_pies', x:w - 42, y:floorY + 10}, {s:'hat_row_b', x:w - 44, y:CLEAR + 41});
    out.push({s:'jok_peel', x:w - 34, y:h - 4, front:true}); return out; },
};

const gallery = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), L = [];
    wall(p, g, 'damask', '#a03c44', '#d0686c', 28); panelling(p, g, '#5c3038', 24, 28); p.fill(6, CLEAR - 6, w - 6, CLEAR - 3, (x, y) => q(ramp('#e8b84a'), .8 - (y - CLEAR + 6)*.2, x, y));
    boards(p, g, '#8e5a38', .74); runner(p, g, '#8c2438'); contact(p, 0, w, floorY + 1, .55, 6);
    // a picture light over each one: they insisted
    for (const [k, y, r] of W ? [[.13, 66, 34], [.38, 52, 44], [.6, 60, 38], [.8, 66, 36]] : [[.3, CLEAR + 12, 44], [.8, CLEAR + 20, 34]]){ const x = at(g, k); p.fill(x - 9, y - 6, x + 10, y - 2, (X, Y) => Y === y - 3 ? [255, 240, 190] : q(ramp('#e8b84a'), .8 - (X - x)*.02, X, Y)); L.push(lampLight(x, y + 18, r, .3)); }
    return L;
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = W
    ? [{s:'gal_goose', x:at(g, .13), y:126}, {s:'gal_wizard', x:at(g, .38), y:126}, {s:'gal_beast', x:at(g, .6), y:112}, {s:'gal_goose', x:at(g, .8), y:126}, {s:'gal_minion', x:at(g, .25), y:92}, {s:'gal_minion', x:at(g, .92), y:92}, {s:'gal_rope', x:at(g, .4), y:floorY + 12}, {s:'gal_bust', x:at(g, .92), y:floorY + 7}, {s:'gal_bust', x:24, y:floorY + 7}, {s:'gal_rope', x:at(g, .68), y:floorY + 12}]
    : [{s:'gal_wizard', x:at(g, .3), y:CLEAR + 84}, {s:'gal_minion', x:at(g, .58), y:CLEAR + 58}, {s:'gal_goose', x:w - 32, y:CLEAR + 76}, {s:'gal_rope', x:54, y:floorY + 12}, {s:'gal_bust', x:w - 28, y:floorY + 9}];
    out.push({s:'mir_polish', x:w - 34, y:h - 4, front:true}); return out; },
};

const hatroom = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), hx = W ? at(g, .5) : at(g, .4), L = [];
    wall(p, g, 'stripes', '#7470b8', '#8c88cc', 11); panelling(p, g, '#f0e0d0', 26, 22);
    for (const [a, b] of W ? [[12, at(g, .32)], [at(g, .68), w - 12]] : [[at(g, .52), w - 8]]) for (const y of W ? [70, 104] : [CLEAR + 28]) shelf(p, g, a, b, y, '#c08850');
    // the round stage the big one stands on, curtains pulled back
    if (W) drapes(p, g, hx - 68, hx + 68, 12, floorY - 6, '#a03c74', {w:15});
    boards(p, g, '#a87850', .76); const cy = floorY + 12, rx = W ? 70 : 60; p.fill(hx - rx, floorY - 2, hx + rx + 1, floorY + 32, (x, y) => { const X = (x - hx)/rx, t = Math.hypot(X, (y - cy)/13), b = Math.hypot(X, (y - cy - 6)/13); return t < 1 ? t > .9 ? q(ramp('#e8b84a'), .8 - X*.1, x, y, .3) : q(ramp('#a03c74'), .66 - X*.12, x, y, .4) : b < 1 && y > cy ? q(ramp('#5c2850'), .5 - X*.15, x, y, .3) : b < 1.06 && y > cy ? INK : null; });
    contact(p, 0, hx - rx, floorY + 1, .55, 6); contact(p, hx + rx, w, floorY + 1, .55, 6);
    const l = W ? [lampLight(hx, 70, 70, .32)] : [lampLight(hx, floorY - 70, 60, .3)]; for (const x of W ? [at(g, .16), at(g, .84)] : [w - 34]){ lantern(p, x, 5, W ? 30 : floorY - 66 > CLEAR + 60 ? CLEAR + 56 : CLEAR + 52); L.push(lampLight(x, W ? 34 : CLEAR + 56, 46, .28)); } return [...l, ...L];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), hx = W ? at(g, .5) : at(g, .4), out = [{s:'hat_big', x:hx, y:floorY + 14}];
    if (W) for (const [s, k, y] of [['hat_row_a', .17, 71], ['hat_row_b', .17, 105], ['hat_row_b', .83, 71], ['hat_row_a', .83, 105]]) out.push({s, x:at(g, k), y}); else out.push({s:'hat_row_a', x:w - 46, y:CLEAR + 29});
    if (W) out.push({s:'st_hatstand', x:at(g, .1), y:floorY + 5}, {s:'st_mirror', x:at(g, .24), y:floorY + 5}, {s:'st_hatstand', x:at(g, .78), y:floorY + 5}, {s:'st_mirror', x:at(g, .92), y:floorY + 5}); else out.push({s:'st_hatstand', x:w - 20, y:floorY + 5});
    out.push({s:'hat_boxes', x:w - 34, y:h - 4, front:true}); return out; },
};

const trophy = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), cx = W ? at(g, .5) : 54, G = ramp('#e8b84a'), L = [];
    wall(p, g, 'stone', '#b49c84', 13);
    // a sunburst behind the cup, in case anyone missed it
    p.fill(6, 6, w - 6, floorY + 1, (x, y) => { const X = x - cx, Y = y - floorY + 74, d = Math.hypot(X, Y), a = Math.atan2(Y, X); if (d > (W ? 84 : 72) || y < CLEAR - (W ? 34 : 0)) return null; const f = ((a/Math.PI*9 + 18) % 1); return f < .5 ? q(G, .74 - d*.0045, x, y, .5) : q(ramp('#a83a40'), .62 - d*.003, x, y, .4); });
    for (const [x, hex] of W ? [[.27, '#3a68b0'], [.73, '#3a8a5c']].map(([k, c]) => [at(g, k), c]) : [[w - 32, '#3a68b0']]){ const t = W ? 16 : CLEAR + 2, b = t + (W ? 74 : 46); p.fill(x - 15, t, x + 16, b + 9, (X, y) => { const d = Math.abs(X - x); if (y < t + 3) return q(G, .8, X, y); if (d > 13) return null; const e = b + (d < 13 ? 8 - Math.abs(d - 6.5)*1.2 : 0) - 0; if (y > e) return null; if (d > 11 || y > e - 2) return q(G, .72, X, y, .3); const Y = y - (t + b)/2; return Math.abs(X - x)/7 + Math.abs(Y)/11 < 1 ? q(G, .8 - (X - x)*.02, X, y, .3) : q(ramp(hex), .62 + Math.sin(X*.5)*.08, X, y, .3); }); }
    paving(p, g, '#e8dcc8', '#8c4038', {cols:W ? 16 : 7, light:.8, gap:.16}); runner(p, g, '#a8303c'); contact(p, 0, w, floorY + 1, .55, 6);
    for (const x of W ? [at(g, .37), at(g, .63)] : [w - 24]) L.push(fireLight(x, floorY - 56, 44, .22)); return [...L, lampLight(cx, floorY - 60, 86, .4)];
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), out = [{s:'tro_cup', x:W ? at(g, .5) : 54, y:floorY + 6}];
    if (W) out.push({s:'tro_case', x:at(g, .19), y:floorY + 5}, {s:'tro_case', x:at(g, .81), y:floorY + 5}, {s:'arm_shield_a', x:28, y:66}, {s:'arm_shield_a', x:w - 28, y:66}); else out.push({s:'tro_case', x:w - 38, y:floorY + 5});
    out.push({s:'tro_polish', x:W ? 36 : w - 34, y:h - 4, front:true}); return out; },
};

const rookery = {
  build(p, g){
    const {floorY, w} = g, W = wide(g), oak = ramp('#7a5a44'), L = [];
    wall(p, g, 'stone', '#7c8498', 11);
    // half the wall is a way out, with a rail to land on
    const x0 = W ? at(g, .1) : 12, x1 = W ? at(g, .58) : at(g, .66), t = CLEAR - (W ? 22 : 0), b = floorY - 30, r = 26;
    const ins = (x, y, m) => x > x0 + m && x < x1 - m && y < b - m && y > t + m && (y > t + r || Math.hypot(Math.max(0, x0 + r - x, x - x1 + r), y - t - r) < r - m);
    outside(p, g, x0, t, x1, b, (x, y) => ins(x, y, 5), {seed:9}); p.fill(x0, t, x1, b, (x, y) => ins(x, y, 0) && !ins(x, y, 5) ? !ins(x, y, 1) || ins(x, y, 4) ? INK : q(ramp('#a8a0a4'), .76 - (x - x0)/(x1 - x0)*.2, x, y, .3) : null);
    for (const k of [.36, .68]){ const x = Math.round(x0 + (x1 - x0)*k); p.fill(x, t + 5, x + 4, b - 4, (X, y) => X === x + 3 ? INK : q(oak, .74 - (X - x)*.1, X, y, .3)); }
    p.fill(x0 - 4, b - 2, x1 + 4, b + 5, (x, y) => q(oak, .86 - (y - b + 2)*.09, x, y, .3)); p.line(x0 - 4, b + 5, x1 + 3, b + 5, INK);
    // where crows have been standing, and thinking, and so on
    for (let i = 0; i < 9; i++){ const x = Math.round(x0 + 6 + hv(i, 1, 6)*(x1 - x0 - 12)), n = 4 + hv(i, 2, 6)*14 | 0; p.fill(x, b + 2, x + 2, b + 2 + n, () => [232, 232, 226]); }
    beams(p, g, '#5c4434', 38); boards(p, g, '#8c7660', .68);
    // straw everywhere
    p.fill(0, floorY + 3, w, g.h, (x, y) => { const v = hv(x + (y % 3)*2 >> 2, y, 3); return v > .9 ? q(ramp('#e0b850'), .6 + hv(x, y, 4)*.2 - (y - floorY)*.002, x, y, .3) : null; });
    contact(p, 0, w, floorY + 1, .55, 6); const lx = W ? at(g, .8) : w - 28, ly = W ? 48 : CLEAR + 14; lantern(p, lx, 5, ly, '#8c94a8'); L.push(dayLight(g, (x0 + x1)/2, floorY - 50, (x1 - x0)*.8), lampLight(lx, ly, 56, .36)); return L;
  },
  props(g){ const {w, h, floorY} = g, W = wide(g), b = floorY - 32, out = [{s:'roo_roost', x:W ? at(g, .28) : 58, y:floorY + 6}, {s:'roo_sort', x:W ? at(g, .79) : w - 40, y:floorY + 6}];
    if (W) out.push({s:'roo_crow', x:at(g, .47), y:b}, {s:'roo_crow', x:at(g, .54), y:b}, {s:'roo_crow', x:at(g, .76), y:floorY - 60}); else out.push({s:'roo_crow', x:w - 50, y:floorY - 60});
    out.push({s:'roo_bag', x:w - 34, y:h - 4, front:true}); return out; },
};

export const SET4 = {mirrors, hall, workshop, scriptorium, alchemy, music, tearoom, nooks, gameroom, gym, jokeshop, gallery, hatroom, trophy, rookery};
