// What each floor of a tower looks like from outside: walls laid stone by stone, and for every kind of
// room one big thing that says what goes on in there (an open forge mouth, a greenhouse, a wall of books).
// js/hodge.js calls wall() for every floor and front() for its face; front() returns the floor's windows, any add-ons it has no
// room for (skip), whether flower boxes would hide it (noBoxes), and what hangs out over its sides (after).
const B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map(r => r.map(v => v/16 - .47));
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const INK = [18, 10, 28];
// seven steps of one colour: shadows slide to violet, lights to cream
const memo = new Map();
export function R7(h){
  if (memo.has(h)) return memo.get(h);
  const c = hex(h), cool = [44, 24, 78], warm = [255, 244, 208], out = [];
  for (let i = 0; i < 7; i++){ const t = i/3 - 1; out.push(c.map((v, j) => Math.round(t < 0 ? v*(1 + t*.72) + (v*.3 + cool[j]*.6)*-t*.62 : v*(1 - t*.5) + warm[j]*t*.5))); }
  memo.set(h, out); return out;
}
const at = (r, v) => r[Math.max(0, Math.min(r.length - 1, Math.round(v)))];
const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };

// every kind's wall: how it is built, its colour, and for half-timber or trim a second colour
export const WALL = {
  hearth:['stone', '#7a7088'], kitchen:['stone', '#c08e58'], library:['timber', '#dcc89a', '#6a3a22'], garden:['stone', '#7f9a72'],
  observatory:['stone', '#46589a'], forge:['brick', '#a84a34'], mirrors:['stone', '#a896c4'], rooftop:['plank', '#b07a42'],
  hall:['stone', '#5e8272'], workshop:['plank', '#4e86a0'], bathhouse:['tile', '#8cc8d4', '#dcecec'], armory:['stone', '#5c6880'],
  scriptorium:['stone', '#c4a470'], belfry:['stone', '#8a84a4'], alchemy:['stone', '#6c8a5a'], dormitory:['timber', '#b4b8e0', '#4a3a6a'],
  menagerie:['log', '#a8743c'], music:['plank', '#b8505a'], tearoom:['timber', '#ecb8b0', '#8a4030'], nooks:['stone', '#8c7494'],
  gameroom:['plank', '#5c9660'], sauna:['log', '#c08650'], gym:['brick', '#c07444'], laundry:['plank', '#8cb0d8'], pantry:['stone', '#b09a7c'],
  jokeshop:['timber', '#f0d070', '#7a3a8a'], lostfound:['timber', '#c4bc98', '#54503c'], gallery:['stone', '#d0b8a4'], ballroom:['stone', '#c890a8'],
  hatroom:['stone', '#7c5ca4'], trophy:['brick', '#8c4a58'], rookery:['log', '#7c7484'], maze:['stone', '#58843e'],
};
export function wall(kind, mat, x0, x1, y0, y1, seed){
  const [type, col, col2] = WALL[kind] || WALL.hearth, r = R7(col), w = x1 - x0, h = y1 - y0, rel = x => (x - x0)/Math.max(1, w - 1);
  // how the whole front turns from the light: round walls fall off at both sides, eight-sided ones in three flat faces
  const turn = x => { const t = rel(x), n = t*2 - 1; return mat === 'round' ? .9 - (n + .35)**2*1.5 : mat === 'octagon' ? [1, 0, -1.3][t < .22 ? 0 : t < .78 ? 1 : 2] : .35 - t*.9 - (x >= x1 - 4 ? .8 : 0); };
  if (type === 'stone'){
    const bh = 6, bw = 10;
    return (x, y) => {
      const row = Math.floor((y1 - 1 - y)/bh), ly = bh - 1 - (y1 - 1 - y) % bh, xx = x - x0 + (row % 2 ? 5 : 0) + Math.floor(hv(row, 1, seed)*3), b = Math.floor(xx/bw), lx = xx % bw;
      const wide = lx === bw - 1, low = ly === bh - 1, j = Math.floor(hv(b, row, seed)*5) === 0 ? 1 : Math.floor(hv(b, row, seed + 9)*4) === 0 ? -1 : 0;
      let v = 3 + turn(x) + j*.8;
      if (wide || low) v -= 1.7; else if (ly === 0) v += .8; else if (lx === 0) v += .4; else if (ly === bh - 2) v -= .5;
      return at(r, v + B4[y & 3][x & 3]*.35);
    };
  }
  if (type === 'brick') return (x, y) => {
    const row = Math.floor((y1 - 1 - y)/4), ly = 3 - (y1 - 1 - y) % 4, xx = x - x0 + (row % 2 ? 4 : 0), b = Math.floor(xx/8), lx = xx % 8, k = hv(b, row, seed);
    let v = 3 + turn(x) + (k < .14 ? 1.1 : k > .84 ? -1 : 0);
    if (ly === 3 || lx === 7) v -= 2; else if (ly === 0) v += .6;
    return at(r, v);
  };
  if (type === 'tile') return (x, y) => {
    const tx = Math.floor((x - x0)/6), ty = Math.floor((y1 - 1 - y)/6), lx = (x - x0) % 6, ly = 5 - (y1 - 1 - y) % 6, rr = (tx + ty) % 2 ? r : R7(col2);
    let v = 3 + turn(x)*.9; if (lx === 5 || ly === 5) v -= 1.2; else if (lx === 0 && ly < 3 || ly === 0 && lx < 3) v += 1.2;
    return at(rr, v);
  };
  if (type === 'plank') return (x, y) => {   // upright boards, unevenly wide, nailed at top and bottom
    const lx = x - x0, b = Math.floor(lx/6), l = lx % 6, k = hv(b, 3, seed);
    let v = 3.2 + turn(x) + (k - .5)*1.3; if (l === 5) v -= 2; else if (l === 0) v += .6;
    if (hv(x, y >> 2, seed) < .07) v -= .7;
    if (l === 2 && (y - y0 === 6 || y1 - y === 4)) v -= 2;
    return at(r, v);
  };
  if (type === 'log') return (x, y) => {     // round logs laid flat, their cut ends showing at the corners
    const l = (y1 - 1 - y) % 7, row = Math.floor((y1 - 1 - y)/7), end = Math.min(x - x0, x1 - 1 - x);
    if (end < 5){ const d = Math.hypot(end - 2, l - 3); return at(r, d < 1 ? 2 : d < 2.2 ? 5 : d < 3.2 ? 3.6 : 0); }
    let v = [0, 1.8, 2.8, 3.5, 4, 4.4, 3.4][l] + turn(x)*.7; if (hv(x >> 2, row*7 + l, seed) < .12) v -= .8;
    return at(r, v);
  };
  const t = R7(col2);                         // half-timber: plaster between thick beams, braces leaning inwards
  return (x, y) => {
    const lx = x - x0, ly = y - y0, mid = Math.abs(x - (x0 + (w >> 1))), br = Math.min(lx, w - 1 - lx) - 3 - Math.floor((h - ly)*.42);
    const beam = lx < 3 || lx >= w - 3 || ly < 3 || ly >= h - 3 || mid < 2 || (br >= 0 && br < 2 && ly > h*.4);
    if (beam) return at(t, 3.2 + turn(x)*.8 + (lx === 0 || ly === h - 3 || (mid === 1 && x < x0 + w/2) || br === 0 ? 1 : 0) - (ly === h - 1 || lx === 2 ? 1 : 0));
    const under = ly === 3 || lx === 3 || ly === 4;
    return at(r, 4 + turn(x)*.8 - (under ? 1.3 : 0) - (hv(x >> 1, y >> 1, seed) < .05 ? .8 : 0));
  };
}

// a tiled skirt of roof round the top of a floor: it sticks out past the walls, so the outline steps in and out
function eave(p, x0, x1, y, col, over = 5, h = 6){
  const r = R7(col);
  for (let k = 0; k < h; k++){
    const o = Math.round((k + 1)/h*over), a = x0 - o, b = x1 - 1 + o;
    for (let x = a; x <= b; x++){ const t = (x - a)/(b - a), s = (x - x0 + 60 + (k > 2 ? 2 : 0)) % 5; p.set(x, y + k, at(r, 4.4 - t*2 + (k % 3 === 0 ? .8 : 0) - (s === 4 ? 1.4 : 0) - (k % 3 === 2 ? .7 : 0))); }
    p.set(a - 1, y + k, INK); p.set(b + 1, y + k, INK);
  }
  for (let x = x0 - over - 1; x <= x1 + over; x++) p.set(x, y + h, (x - x0 + 62) % 5 === 4 ? INK : at(r, 1));
  for (let x = x0 - over; x < x1 + over; x++) p.set(x, y + h + 1, INK);
  p.darken(x0, y + h + 2, x1, y + h + 4, .66);
}
export const PAL = {K:INK, W:[255, 255, 255], w:[196, 206, 226], S:[134, 146, 176], s:[74, 82, 112], G:[255, 238, 150], g:[232, 178, 58], d:[150, 96, 30], R:[226, 66, 60], r:[140, 28, 44], O:[255, 150, 60], Y:[255, 220, 90],
  B:[84, 140, 232], b:[40, 66, 150], N:[154, 98, 52], n:[92, 52, 34], L:[142, 214, 100], l:[70, 156, 72], D:[30, 86, 56], P:[164, 96, 220], p:[90, 44, 142], C:[250, 236, 200], c:[214, 178, 122], T:[90, 208, 200], t:[30, 116, 128], F:[255, 160, 200], f:[204, 84, 140]};
export function stamp(p, x, y, art, flip = false){ art.split('/').forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') p.set(x + (flip ? row.length - 1 - i : i), y + j, PAL[row[i]]); }); }
const ANVIL = 'KKKKKKKKKKK/KSwwwwwwwSK/.KKSSSSSKK./...KSSK..../..KKSsKK.../.KSSsssK.../.KKKKKKK...';
const SHIELD = '.KKKKKKKKK./KGGGGGGGGgK/KGRRRWrrrgK/KGRRRWrrrgK/KGRRRWrrrgK/KGWWWWWWWgK/KGRRRWrrrgK/KGRRRWrrrgK/.KGRRWrrgK./.KGRRWrrgK./..KGRWrgK../...KGWgK.../....KgK..../.....K.....';
const SWORD = 'KKK............/KWwK.........../KwWwK........../.KwWwK........./..KwWwK......../...KwWwK......./....KwWwK....../.....KwWwK...../......KwWwK.KK./.......KwWwKgK./........KwKgK../.........KgKK../........KgKKnK./........KK.KnnK/............KKK';
const PIE = '..W...W.../.W...W..../..KKKKKK../.KOccOcOK./KcOccccOcK/KNNNNNNNNK/.KSSSSSSK./..KKKKKK..';
const PAN = '.KK./.KsK/.KsK/.KsK/KOOK/OcOd/OOdd/KddK'.replace(/^/, '');
const QUILL = '.......KKK/.....KKWWK/....KWWCWK/...KWCWCK./..KWWCWWK./..KWCWCK../.KWWCWWK../.KWCWCK.../.KWCWWK.../KWCWCK..../KWCWK...../KCWCK...../.KCK....../.KcK....../.KcK....../.KcK......';
export const INKPOT = '..KKKK../..KSSK../.KKKKKK./KPPWpppK/KPWPpppK/KPPPpppK/KKKKKKKK';
const BELL = '......KKK....../.....KgggK...../.....KgKgK...../....KKgggKK..../...KGGgggddK.../..KGWGggggddK../..KGWGggggddK../..KGWGggggddK../..KGWGggggddK../.KGGWGgggggddK./.KGWGGgggggddK./KKdddddddddddKK/KGGGGggggggdddK/KKKKKKgggKKKKKK/.....KdddK...../......KKK......';
const TEAPOT = '......KK....../.....KGgK...../...KKKKKKKK.../..KFFWFFffK.KK/KKKFWWFFffKKfK/KFKFWFFFffK.KK/KFFFFFFFffK.KK/.KFFGFGFGfKKfK/..KFFFFFffKKK./...KfffffK..../....KKKKK.....';
const CRATE = 'KKKKKKKKKK/KNNcNNcNNK/KnKKKKKKnK/KNNcNNnNNK/KNNNcnNNNK/KNNncNNNNK/KNnNNcNNNK/KnKKKKKKnK/KNNcNNcNNK/KKKKKKKKKK';
const HORSESHOE = '.KKKKK./KSwwwSK/KwKKKwK/KSK.KSK/KSK.KSK/KsKKKsK';
const POT = '..L.L../.LlLlL./LlFlFlL/.lLlLl./KKKKKKK/KOOOOdK/.KOOdK./.KKKKK.';
const PALM = '....L.L..../.LL.LlL.LL./LlLlLlLlLlL/L.LlllllL.L/..LlDnDlL../..L..n..L../.....n...../.....n...../...KKKKK.../...KTTtK.../...KTttK.../....KKK....';
const CHAIR = 'K........./KRK......./KWRK....../.KRWK...../..KWRK..KK/..KKRWRWRK/.nK.KKKKKK/.n.nK...n./n...n..n.n';

const FEET = '.KK...KK./KCCK.KCCK/KCcKKKCcK/KcCcKcCcK/.KccKKccK/.KccKKccK';
const MOON = 'KKKKKKKKK../....KKKK.../..KKGGK..../.KGGYK...../KGGYK....../KGGYK....../KGGYK....../KGGKYK...KK/.KGGYKKKYK/..KGGYYgK./...KKKKK..';
const NOTE = '..KKK/..KTK/..KKK/..K../KKK../KTK../KKK..';
const NOTE2 = '.KKKKKK/.KFFFFK/.KKKKKK/.K...K./KKKKKK./KFKKFK./KKKKKK.';
const MOTE = '..k.k../.KKKKK./KPPPppK/KWKPWKK/KWWPWWK/KPPPppK/.KKKKK.'.replace(/k/g, 'K');
export const BUCKET = '.KKKKKK./K......K/KKKKKKKK/KNcNNcnK/KSSSSSsK/KNcNNcnK/.KNcNnK./.KKKKKK.';
const ROBE = '..KKKKK../.KPPPPpK./KPKPPpKpK/KPKPPpKpK/.KKPPpKK./..KPPpK../..KPPpK../..KGGgK../..KKKKK..';
const SOCK = 'KKKKK/KRWWK/KRRRK/KWWWK/KRRRK/KWWKKK/KRRRRRK/.KWWWWK/..KKKK.'.replace('KKKKK/', 'KKKKK../');
const SOCKS = 'KKKKKKKK/KTtKKTtK/KWWKKWWK/KTtKKTtK/KTTKKTTK/.KTtKKTtK/..KK..KK.';
const SHEET = 'KKKKKKKKKK/KWWWWWWWwK/KWWWWWWWwK/KWWWWWWWwK/KWWWWWWwwK/KWWWWWWwwK/KwWWWWwwwK/KKwwKKwwKK/..KK..KK..';
const PANTS = 'KKKKKKK/KYYRYYK/KYRYYRK/KYYKYYK/KRYKRYK/KKK.KKK';
const CHEESE = '....KKKK../..KKGGGGK./KKGGGGGGgK/KGGGGGGGgK/KKKKKKKKKK/KGgGGGgGgK/KGGGgGGGgK/KgGGGGGggK/KKKKKKKKKK';
const BOING = '...KKK../..KRRRK./..KRWRK./..KRRRK./...KKK../..KSSSK./.KKKKKK./.KwwwwK./..KKKKKK/..KwwwwK/.KKKKKK./.KwwwwK./KKKKKKK./.........'.replace('/.........', '');
export const BOOT = 'KKKKKK.../KNNNnK.../KNcNnK.../KNNNnK.../KNcNnK.../KNNNNKKK./KNNNNNNNK/KKKKKKKKK/KnnKnnnnK';
export const HATS = '..KKKKK./..KbBBK./..KbBBK./..KRRRK./..KbBBK./KKKKKKKKK/KbbBBBBBK/KKKKKKKKK';
const TEDDY = 'KK...KK/KcKKKcK/KccccccK/KcKccKcK/KccKKccK/.KccccK./KcCCCCcK/KcCCCCcK/KcCCCCcK/.KccccK./.KKKKKK.';
export const UMBRELLA = '......K....../....KKKKK..../..KKRRWRRKK../.KRRRWWWRRrK./KRRRWWWWWRrrK/KRRRWWWWWRrrK/KKKKKKKKKKKKK/......n....../......n....../......n....../......n....../......n....../......n....../......n.nK.../......KnnK.../.......KK....';
export const GOOSE = '...KKKK....../..KWWWWK...../..KWKWWK...../KKKWWWWK...../KOOOWWwK...../.KKKWWwK...../...KWWwK...../...KRRRK...../..KWWWWWKK.../..KWWWWWWWKK./..KWWWwwwWWwK/..KWWWwwwwwwK/...KWWWWWwwK./....KKKKKKK..';
const CHANDELIER = '....g..../....g..../Y...g...Y/g.g.g.g.g/ggggggggg/..ggggg..';
const DANCERS = '..KK..KK.../..KK..KK.../.KKKKKKKK../KKKKKKKKKK./..KKKKKK.../..KKKKKKK../..KKKKKKKK./.KKK.KKKKKK/.K.KKKKKKKK/.K..KKKKKKK';
const CROW = '....KKKK..../...KssKKK.../.KKKWKKKK.../KgKKKKKKKK../.KKKKKssKKK./...KKKKssKKK/...KKKKKKKKK/....KKKKKK.K/.....KKK..../.....g.g....';
export const LETTER = '....K..../KKKKKKKKK/KWwWWWwWK/KWWwRwWWK/KWWWRWWWK/KKKKKKKKK';

const glass = (warm, y0, h) => (x, y) => { const k = (y - y0)/h; return k < .22 ? [255, 248, 224] : k < .7 ? warm : warm.map((v, i) => Math.round(v*.72 + [120, 50, 60][i]*.18)); };
// a framed opening. inside(x, y) says what is glass; the frame is a lit stone or wood ring round it, then an ink line
function opening(p, x0, y0, x1, y1, shape, inner, col){
  const r = R7(col), w = x1 - x0, cx = (x0 + x1)/2, rad = w/2;
  const inn = (x, y, g) => { if (x < x0 - g || x > x1 + g || y > y1 + g || y < y0 - g) return false;
    if (shape === 'arch' && y < y0 + rad) return (x - cx)**2 + (y - y0 - rad)**2 <= (rad + g + .3)**2;
    if (shape === 'point' && y < y0 + w) return Math.abs(x - cx) <= (rad + g)*Math.sqrt(Math.max(0, (y - y0 + g + 1)/(w + g)));
    if (shape === 'oval') return ((x - cx)/(rad + g + .3))**2 + ((y - (y0 + y1)/2)/((y1 - y0)/2 + g + .3))**2 <= 1;
    return true; };
  for (let y = y0 - 3; y <= y1 + 3; y++) for (let x = x0 - 3; x <= x1 + 3; x++){
    if (inn(x, y, 0)){ const c = inner(x, y); if (c) p.set(x, y, c); }
    else if (inn(x, y, 2)) p.set(x, y, at(r, (x + y) < cx + (y0 + y1)/2 ? 5 : 2.4));
    else if (inn(x, y, 3)) p.set(x, y, INK);
  }
}
function tube(p, x0, y0, x1, y1, half, cols){   // a thick lit tube, for telescopes and beams
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0)/L, uy = (y1 - y0)/L, m = half + 2;
  for (let y = Math.floor(Math.min(y0, y1) - m); y <= Math.max(y0, y1) + m; y++) for (let x = Math.floor(Math.min(x0, x1) - m); x <= Math.max(x0, x1) + m; x++){
    const a = (x - x0)*ux + (y - y0)*uy, b = -(x - x0)*uy + (y - y0)*ux, hh = half - (a < L*.35 ? 1 : 0) + (a > L - 3 ? 1 : 0);
    if (a < -1 || a > L + 1 || Math.abs(b) > hh + 1) continue;
    if (Math.abs(b) > hh || a < 0 || a > L){ p.set(x, y, INK); continue; }
    const ring = a > L - 3 || (a > L*.35 && a < L*.35 + 2) || a < 2;
    p.set(x, y, at(cols, (b < -hh*.3 ? 5 : b < hh*.4 ? 3.6 : 1.8) + (ring ? 1 : 0)));
  }
}
const puff = (p, x, y, r, a = 235) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i*i + j*j <= r*r + 1) p.set(x + i, y + j, j < 0 && i < 1 ? [250, 252, 255] : j < r - 1 ? [220, 228, 244] : [184, 192, 222], a); };
const bubble = (p, x, y, r) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++){ const d = Math.hypot(i, j); if (d <= r + .3) p.set(x + i, y + j, d > r - .7 ? [120, 190, 226] : [214, 244, 252], d > r - .7 ? 255 : 210); } p.set(x - (r > 1 ? 1 : 0), y - (r > 1 ? 1 : 0), [255, 255, 255]); };

// draws the face of one floor; returns {windows, skip, noBoxes, both, after}
export function front(p, s, x0, x1, y0, y1, cx, warm){
  return (FRONT[s.kind] || FRONT.hearth)({p, s, x0, x1, y0, y1, cx, warm});
}
export const FRONT = {
  hearth({p, s, x0, x1, y0, y1, cx, warm}){
    // the front door: tall, round-topped, iron-hinged, with a lantern, a doorstep and flowers
    eave(p, x0, x1, y0 - 1, '#b8583c', 4, 5);
    const dx = cx - 6, t = y1 - 23;
    opening(p, dx - 7, t, dx + 7, y1 - 1, 'arch', (x, y) => { const l = (x - dx + 70) % 4 === 0; return at(R7('#a85c34'), l ? 1.4 : (x < dx ? 4.4 : 3) + (hv(x, y >> 2, 3) < .12 ? -.8 : 0)); }, '#b8b0c4');
    for (const y of [t + 7, y1 - 6]){ p.rect(dx - 7, y, dx - 1, y, PAL.s); p.set(dx - 1, y, PAL.S); } p.rect(dx + 3, y1 - 12, dx + 4, y1 - 11, PAL.G);
    p.rect(dx - 2, t + 4, dx + 2, t + 6, INK); p.rect(dx - 1, t + 4, dx + 1, t + 5, PAL.Y);
    p.rect(dx - 11, y1 - 2, dx + 11, y1 - 1, at(R7('#a8a0b4'), 5)); p.rect(dx - 11, y1 - 1, dx + 11, y1 - 1, at(R7('#a8a0b4'), 2));
    const wx = cx + 14, wt = y1 - 23;
    opening(p, wx - 5, wt, wx + 5, wt + 12, 'arch', (x, y) => x === wx || y === wt + 6 ? PAL.n : glass(warm, wt, 13)(x, y), '#8a5430');
    stamp(p, wx - 3, y1 - 8, POT);
    return {windows:[{x:wx, y:wt + 7, w:8, h:11}]};
  },
  kitchen({p, x0, x1, y0, y1, cx, warm}){
    eave(p, x0, x1, y0 - 1, '#c8503c');
    const wx = cx + 5, t = y0 + 10, b = y1 - 9;
    opening(p, wx - 9, t, wx + 9, b, 'arch', (x, y) => x === wx ? PAL.n : glass(warm, t, b - t)(x, y), '#8a5430');
    p.rect(wx - 13, b + 3, wx + 13, b + 4, PAL.N); p.rect(wx - 13, b + 5, wx + 13, b + 5, PAL.n);
    stamp(p, wx - 1, b - 5, PIE);
    p.line(x0 + 2, y0 + 10, x0 + 9, y0 + 10, PAL.n);
    [[x0 + 2, 11], [x0 + 6, 11]].forEach(([x, d], i) => { const y = y0 + d; p.rect(x + 1, y, x + 1, y + 4, PAL.s); p.ellipse(x - 1, y + 4 + i, x + 3, y + 8 + i, INK); p.ellipse(x, y + 5 + i, x + 2, y + 7 + i, PAL.O); p.set(x, y + 5 + i, PAL.G); });
    return {windows:[{x:wx, y:(t + b) >> 1, w:12, h:b - t}], noBoxes:true};
  },
  library({p, s, x0, x1, y0, y1, cx, warm}){
    eave(p, x0, x1, y0 - 1, '#7a4a8c', 4, 5);
    // a bay window as wide as half the floor, packed with books
    const a = x0 + 7, b = x0 + 36, t = y0 + 10, e = y1 - 6, books = ['#c8443c', '#3e78c4', '#e0a83a', '#4a9a58', '#8a54b4', '#d8c49a', '#c86a34', '#2e8a90'];
    opening(p, a, t, b, e, 'rect', (x, y) => { const rowH = 7, row = Math.floor((y - t)/rowH), ly = (y - t) % rowH; if (ly === rowH - 1) return PAL.n;
      let bx = a - (hv(row, 0, s.seed)*3 | 0), i = 0, bw = 2; for (;; i++){ bw = 2 + (hv(row, i, s.seed + 4)*2.4 | 0); if (x < bx + bw) break; bx += bw; }
      if (hv(row, i, s.seed + 5) < .13) return glass(warm, t, 26)(x, t + 8);
      const tall = hv(row, i, s.seed + 6) < .4 ? 1 : 0; if (ly < tall) return [255, 226, 150];
      return at(R7(books[(hv(row, i, s.seed + 7)*8) | 0]), x === bx ? 3.6 : ly === 2 && bw > 2 ? 5 : 2.6); }, '#7a4628');
    p.rect(a - 4, e + 3, b + 4, e + 4, PAL.n);
    const wx = x1 - 13;
    opening(p, wx - 5, y0 + 11, wx + 5, y1 - 8, 'arch', (x, y) => (x - wx) % 4 === 0 || (y - y0) % 5 === 0 ? PAL.n : glass(warm, y0 + 11, 14)(x, y), '#7a4628');
    return {windows:[{x:wx, y:y0 + 19, w:9, h:14}, {x:(a + b) >> 1, y:(t + e) >> 1, w:20, h:18, small:true}]};
  },
  garden({p, s, x0, x1, y0, y1, cx}){
    // a greenhouse: glass from wall to wall over a low stone foot
    const t = y0 + 7, b = y1 - 6;
    p.fill(x0, y0, x1, b, (x, y) => { const c = (x - x0) % 9, bar = c === 0 || x === x1 - 1 || (y - t) % 11 === 0; if (bar) return x < cx ? [232, 246, 226] : [166, 200, 176];
      const sh = (x + y*2) % 26 < 3; return sh ? [238, 255, 246] : y < t + 10 ? [170, 228, 210] : [120, 196, 172]; });
    // what grows inside, up to the glass
    const G = [PAL.D, PAL.l, PAL.L], top = x => b - 8 - Math.round(4*Math.sin((x - x0)*.45 + s.seed % 7) + 3*Math.sin((x - x0)*.21));
    for (let x = x0 + 1; x < x1 - 1; x++) for (let y = top(x); y < b; y++){ if ((x - x0) % 9 === 0) continue; const d = y - top(x), k = hv(x >> 1, y >> 1, s.seed); p.set(x, y, d < 1 ? G[2] : k < .3 ? G[2] : k < .7 ? G[1] : G[0]); }
    for (let i = 0; i < 9; i++){ const x = x0 + 4 + i*6 % (x1 - x0 - 8) + (i*3 % 4), y = top(x) + 2 + i % 3*2, c = [PAL.F, PAL.Y, PAL.R, PAL.W][i % 4]; if ((x - x0) % 9 === 0 || (x + 1 - x0) % 9 === 0) continue; p.rect(x, y, x + 1, y + 1, c); }
    for (const x of [x0 + 13, x1 - 14]) for (let k = 0; k < 7; k++){ p.set(x + (k % 3 === 1 ? 1 : 0), t + 2 + k, G[1]); if (k % 2) p.set(x + 1 - (k & 2), t + 2 + k, G[2]); }
    eave(p, x0, x1, y0 - 1, '#4aa088', 6, 5);
    return {windows:[{x:x0 + 13, y:t + 8, w:7, h:15}, {x:x1 - 14, y:t + 8, w:7, h:15}], noBoxes:true};
  },
  observatory({p, s, x0, x1, y0, y1, cx, warm}){
    eave(p, x0, x1, y0 - 1, '#34407c', 3, 4);
    for (let x = x0 - 3; x < x1 + 3; x += 3) p.set(x, y0 + 1, PAL.g);
    for (const [i, j] of [[4, 9], [w0(x0, x1) - 5, 8], [3, 21], [w0(x0, x1) - 4, 23]]){ const x = x0 + i, y = y0 + j; p.rect(x - 1, y, x + 1, y, PAL.G); p.rect(x, y - 1, x, y + 1, PAL.G); }
    const cy = y0 + 17;
    opening(p, cx - 7, cy - 7, cx + 6, cy + 7, 'oval', (x, y) => { const g = glass(warm, cy - 7, 14)(x, y); return Math.abs(x - cx + (y - cy)*.5) < 1 ? PAL.s : g; }, '#d8a030');
    return {windows:[{x:cx, y:cy, w:9, h:12}], noBoxes:true, after(){ tube(p, cx + 2, y0 + 16, x1 + 14, y0 - 3, 4, R7('#d8982c')); p.set(x1 + 13, y0 - 4, PAL.W); p.set(x1 + 14, y0 - 3, PAL.W); }};
  },
  forge({p, s, x0, x1, y0, y1, cx}){
    eave(p, x0, x1, y0 - 1, '#5a5468', 4, 4);
    // the wide mouth of the fire, an anvil black against it
    const a = cx - 14, b = cx + 13, t = y0 + 8, e = y1 - 2;
    opening(p, a, t, b, e, 'arch', (x, y) => { const fl = 9 + 4*Math.sin(x*.9) + 3*Math.sin(x*.43 + s.seed % 5), d = e - y - fl; const edge = Math.abs(x - cx)/14;
      return y > e - 1 ? PAL.n : d < -6 ? [255, 246, 190] : d < -2 ? PAL.Y : d < 1 ? PAL.O : edge > .8 ? [120, 34, 40] : (x*3 + y*5) % 23 === 0 ? PAL.Y : [178, 54, 40]; }, '#8a8296');
    stamp(p, cx - 5, e - 7, ANVIL);
    p.fill(x0, y1 - 3, x1, y1, (x, y) => at(R7('#6a6478'), y === y1 - 3 ? 5 : 2.5));
    stamp(p, x1 - 8, y0 + 7, HORSESHOE);
    return {windows:[{x:cx - 7, y:y0 + 16, w:5, h:20}, {x:cx + 9, y:y0 + 16, w:5, h:20}], noBoxes:true};
  },
  mirrors({p, s, x0, x1, y0, y1, cx, warm}){
    eave(p, x0, x1, y0 - 1, '#8a4aa0', 3, 4);
    const mir = (x, y) => { const d = (x + y + 40) % 9; return d < 2 ? [255, 255, 255] : d < 5 ? [190, 226, 250] : [140, 176, 230]; }, cy = y0 + 18;
    for (const x of [x0 + 5, x1 - 7]) opening(p, x - 2, cy - 6, x + 2, cy + 6, 'oval', mir, '#e0a834');
    opening(p, cx - 7, y0 + 9, cx + 6, y1 - 5, 'oval', (x, y) => { const g = glass(warm, y0 + 8, 20)(x, y), d = (x + y) % 13; return d < 2 ? PAL.W : g; }, '#e0a834');
    stamp(p, cx - 3, y0 + 5, '..KKK../KKGGgKK/KGgRggK/KKKKKKK');
    return {windows:[{x:cx, y:cy, w:9, h:16}], noBoxes:true};
  },
  rooftop({p, x0, x1, y0, y1, cx, warm}){
    // the Broom Loft: a roof over it, a hangar door slid open, brooms parked inside, and a launch balcony
    eave(p, x0, x1, y0 - 1, '#4e8a94', 4, 5);
    const a = cx - 8, b = cx + 15, t = y0 + 9, e = y1 - 6, W = R7('#b8824a'), S = R7('#e8c050');
    opening(p, a, t, b, e, 'rect', (x, y) => { const k = (y - t)/(e - t); return k < .3 ? glass(warm, t, 22)(x, y) : warm.map((v, i) => Math.round(v*(.62 - k*.2) + [30, 12, 10][i])); }, '#5c8c94');
    for (let i = 0; i < 4; i++){ const x = a + 3 + i*6; p.rect(x - 1, t + 2, x + 3, t + 7, INK); for (let y = t + 2; y < t + 7; y++) for (let k = 0; k < 3; k++) p.set(x + k, y, at(S, 5 - k - (y - t > 5 ? 1 : 0))); p.rect(x, t + 7, x + 2, t + 7, i % 2 ? PAL.T : PAL.R); p.rect(x + 1, t + 8, x + 1, e - 1, W[2]); }
    // the balcony sticks out past the wall, with a broom about to go
    p.rect(x0 - 5, y1 - 4, b + 6, y1 - 1, INK); p.fill(x0 - 4, y1 - 3, b + 6, y1 - 1, (x, y) => at(W, y === y1 - 3 ? 5 : (x + 90) % 6 === 0 ? 1.6 : 3)); for (let x = x0 - 4; x < a - 3; x += 4) p.rect(x, y1 - 9, x, y1 - 4, W[4]); p.rect(x0 - 5, y1 - 10, a - 4, y1 - 10, INK); p.rect(x0 - 5, y1 - 9, a - 4, y1 - 9, W[5]);
    const bx = x0 - 7, by = y0 + 11; p.rect(bx, by - 1, bx + 12, by + 1, INK); p.rect(bx + 1, by, bx + 11, by, W[5]); p.rect(bx + 11, by - 3, bx + 20, by + 3, INK); p.fill(bx + 13, by - 2, bx + 20, by + 3, (x, y) => at(S, 5.4 - (y - by + 2)*.8)); p.rect(bx + 12, by - 1, bx + 12, by + 1, PAL.R);
    // a windsock on the corner
    const sx = x1 - 3; p.rect(sx, y0 + 8, sx, y1 - 5, INK); p.rect(sx + 1, y0 + 8, sx + 1, y1 - 5, W[3]); for (let k = 0; k < 9; k++){ const h = 2 - (k > 5 ? 1 : 0), yy = y0 + 11 + (k >> 2); p.rect(sx + 2 + k, yy - h, sx + 2 + k, yy + h, (k >> 1) % 2 ? PAL.W : PAL.R); p.set(sx + 2 + k, yy - h - 1, INK); p.set(sx + 2 + k, yy + h + 1, INK); }
    return {windows:[{x:(a + b) >> 1, y:(t + e) >> 1, w:22, h:e - t}], noBoxes:true};
  },
  hall({p, s, x0, x1, y0, y1, cx}){
    eave(p, x0, x1, y0 - 1, '#54448c', 4, 4);
    // tall stained glass with a gold star
    const t = y0 + 7, e = y1 - 4, cy = t + 13, cols = ['#d84a5a', '#3a7ad8', '#e8b040', '#8a4ac8', '#3aa888', '#e070b0'];
    opening(p, cx - 9, t, cx + 8, e, 'point', (x, y) => { const dx = x - cx + .5, dy = y - cy, r = Math.hypot(dx, dy), an = Math.atan2(dy, dx) + Math.PI*2.5, sec = Math.floor(an/(Math.PI/4)) % 8, st = 2.2 + 2.8*Math.abs(Math.cos((an + Math.PI/2)*2.5 - Math.PI*.25));
      const edge = Math.abs((an/(Math.PI/4)) % 1 - .5) > .5 - .55/Math.max(2, r); if (r < st) return r < 2.4 ? PAL.W : PAL.G; if (edge || Math.abs(r - 8.4) < .6) return INK;
      return at(R7(cols[(sec + (r > 8.4 ? 3 : 0)) % 6]), dx + dy < 0 ? 3.6 : 2.6); }, '#a0a8a4');
    for (const x of [x0 + 2, x1 - 8]){ p.rect(x - 1, y0 + 6, x + 6, y0 + 6, PAL.g); for (let k = 0; k < 17; k++) for (let i = 0; i < 6; i++) if (k < 14 || Math.abs(i - 2.5) < 17 - k) p.set(x + i, y0 + 7 + k, i === 5 ? PAL.p : i === 0 ? [196, 136, 240] : PAL.P); p.rect(x + 2, y0 + 11, x + 3, y0 + 16, PAL.G); p.rect(x + 1, y0 + 13, x + 4, y0 + 14, PAL.G); }
    return {windows:[{x:cx, y:cy + 1, w:13, h:20}], noBoxes:true};
  },
  workshop({p, s, x0, x1, y0, y1, cx, warm}){
    eave(p, x0, x1, y0 - 1, '#c87a34', 5, 5);
    const wx = x0 + 12;
    opening(p, wx - 6, y0 + 12, wx + 6, y1 - 7, 'rect', (x, y) => x === wx || y === y0 + 16 ? PAL.n : glass(warm, y0 + 10, 14)(x, y), '#e4d4b0');
    // a big wooden cogwheel turning a little one
    const cog = (gx, gy, r, n, col) => { const c = R7(col); for (let y = -r - 3; y <= r + 3; y++) for (let x = -r - 3; x <= r + 3; x++){ const d = Math.hypot(x, y), a = Math.atan2(y, x), tooth = Math.cos(a*n) > 0 ? 2.4 : 0, R = r + tooth; if (d > R + 1) continue; if (d > R || (d < r - 2 && d > r - 3 && r > 4)) p.set(gx + x, gy + y, INK); else if (d < 1.6) p.set(gx + x, gy + y, INK); else if (d < r - 3 && r > 4 && Math.min(Math.abs(x), Math.abs(y)) > 1) p.set(gx + x, gy + y, c[0]); else p.set(gx + x, gy + y, at(c, x + y < 0 ? 5 : 3)); } };
    cog(x1 - 13, y0 + 17, 7, 8, '#d8a038'); cog(x1 - 4, y0 + 23, 2, 5, '#b8703c');
    return {windows:[{x:wx, y:y0 + 16, w:11, h:11}], after(){
      tube(p, x1 - 3, y0 + 9, x1 + 14, y0 + 9, 1, R7('#8a5430')); p.line(x1 + 11, y0 + 11, x1 + 11, y1 - 10, PAL.c); stamp(p, x1 + 6, y1 - 11, CRATE); }};
  },
  bathhouse({p, s, x0, x1, y0, y1, cx, warm}){
    eave(p, x0, x1, y0 - 1, '#3c8ca8', 5, 5);
    p.fill(x0, y1 - 6, x1, y1, (x, y) => { const c = y1 - 5 + Math.round(Math.sin((x - x0)*.7)*1.4); return y < c ? null : y === c ? PAL.W : y < c + 2 ? PAL.B : PAL.b; });
    const ws = [x0 + 12, x1 - 13].map(wx => { const cy = y0 + 14; opening(p, wx - 5, cy - 5, wx + 5, cy + 5, 'oval', (x, y) => y > cy + 1 + Math.sin(x)*.6 ? [150, 214, 244] : glass(warm, cy - 6, 12)(x, y), '#d89a34'); return {x:wx, y:cy, w:8, h:9}; });
    return {windows:ws, noBoxes:true, after(){ [[1, 2, 3], [7, -2, 2], [4, -7, 2], [11, -8, 3], [9, -15, 1], [15, -14, 2]].forEach(([dx, dy, r]) => bubble(p, x1 + dx, y0 + 15 + dy, r)); }};
  },
  armory({p, s, x0, x1, y0, y1, cx, warm}){
    // battlements standing proud of the wall
    const r = R7('#6c7890'); for (let x = x0 - 5; x < x1 + 5; x++){ const m = (x - x0 + 5) % 9 < 6; for (let k = m ? -1 : 3; k < 7; k++) p.set(x, y0 + k, at(r, k === (m ? -1 : 3) ? 6 : k === 6 ? 1.4 : (x - x0 + 5) % 9 === 5 && k < 3 ? 2 : 3.6)); p.set(x, y0 + 7, INK); }
    for (const x of [x0 - 6, x1 + 5]) p.line(x, y0 - 1, x, y0 + 7, INK); p.darken(x0, y0 + 8, x1, y0 + 10, .6);
    for (const x of [x0 + 5, x1 - 6]) opening(p, x - 1, y0 + 14, x + 1, y1 - 6, 'rect', glass(warm, y0 + 13, 14), '#8c98b0');
    stamp(p, cx - 8, y0 + 10, SWORD); stamp(p, cx - 7, y0 + 10, SWORD, true); stamp(p, cx - 5, y0 + 9, SHIELD);
    return {windows:[{x:x0 + 5, y:y0 + 17, w:3, h:10}, {x:x1 - 6, y:y0 + 17, w:3, h:10}], noBoxes:true};
  },
  scriptorium({p, s, x0, x1, y0, y1, cx, warm}){
    eave(p, x0, x1, y0 - 1, '#3e6e9c', 4, 5);
    const wx = x0 + 9;
    opening(p, wx - 4, y0 + 11, wx + 4, y1 - 8, 'arch', (x, y) => x === wx ? PAL.n : glass(warm, y0 + 11, 13)(x, y), '#8a6438');
    return {windows:[{x:wx, y:y0 + 17, w:8, h:12}], after(){
      // a scroll so long it hangs down over the floor below
      const a = x1 - 15, b = x1 - 3, t = y0 + 9, e = y1 + 5; p.rect(a - 1, t - 1, b + 1, e + 1, INK);
      p.fill(a, t, b + 1, e + 1, (x, y) => { const l = y - t; if (l > 4 && l % 4 === 2 && x > a + 1 && x < b - 1 - hv(l, 0, s.seed)*5 && hv(x, l, s.seed) > .16) return [116, 74, 60]; return x > b - 2 ? PAL.c : PAL.C; });
      p.rect(a + 2, t + 3, a + 4, t + 6, PAL.R);
      for (const y of [t - 1, e]){ p.rect(a - 3, y - 1, b + 3, y + 3, INK); p.rect(a - 2, y, b + 2, y, PAL.W); p.rect(a - 2, y + 1, b + 2, y + 1, PAL.C); p.rect(a - 2, y + 2, b + 2, y + 2, PAL.c); }
      stamp(p, x1 + 2, y1 - 22, QUILL); p.rect(x1, y1 - 1, x1 + 9, y1, PAL.n); stamp(p, x1, y1 - 8, INKPOT); }};
  },
  belfry({p, x0, x1, y0, y1, cx}){
    eave(p, x0, x1, y0 - 1, '#5a5f8c', 4, 5);
    opening(p, cx - 9, y0 + 9, cx + 8, y1 - 3, 'arch', (x, y) => y < y0 + 12 ? [40, 28, 66] : [58, 42, 92], '#b0a8c4');
    p.rect(cx - 9, y0 + 12, cx + 8, y0 + 13, PAL.N); stamp(p, cx - 8, y0 + 13, BELL);
    return {windows:[{x:cx, y:y1 - 9, w:12, h:11}], noBoxes:true};
  },
  tearoom({p, s, x0, x1, y0, y1, cx, warm}){
    const aw = R7('#d8485a'), y = y0 - 1; for (let k = 0; k < 8; k++) for (let x = x0 - 5; x < x1 + 5; x++){ const st = Math.floor((x - x0 + 5)/5) % 2, l = (x - x0 + 5) % 5; if (k === 7 && (l === 0 || l === 4)) continue; p.set(x, y + k, st ? at(aw, k < 2 ? 5 : k > 5 ? 2.4 : 3.6) : k > 5 ? PAL.c : k < 2 ? PAL.W : PAL.C); }
    p.line(x0 - 6, y, x0 - 6, y + 6, INK); p.line(x1 + 5, y, x1 + 5, y + 6, INK); p.darken(x0, y + 8, x1, y + 11, .7);
    const ws = [x0 + 12, x1 - 13].map(wx => { opening(p, wx - 6, y0 + 13, wx + 6, y1 - 6, 'rect', (x, yy) => (x - wx) % 4 === 0 ? PAL.n : glass(warm, y0 + 12, 13)(x, yy), '#f4e4d0'); return {x:wx, y:y0 + 18, w:10, h:12}; });
    return {windows:ws, after(){ p.line(x1, y0 + 9, x1 + 12, y0 + 9, PAL.n); p.line(x1 + 7, y0 + 9, x1 + 7, y0 + 13, PAL.n); stamp(p, x1 + 1, y0 + 13, TEAPOT, true); }};
  },
  alchemy({p, s, x0, x1, y0, y1, cx, warm}){
    // a window shaped like the flask everything in here is boiled in
    const fy = y0 + 18, r = 8; eave(p, x0, x1, y0 - 1, '#7a5c34', 3, 4);
    const ins = (x, y, g) => (x - cx)**2 + (y - fy)**2 <= (r + g + .3)**2 || (y < fy && y > y0 + 7 - g && Math.abs(x - cx) <= 2 + g) || (y >= y0 + 7 - g && y < y0 + 9 && Math.abs(x - cx) <= 4 + g);
    p.fill(cx - 13, y0 + 4, cx + 14, y1, (x, y) => ins(x, y, 0) ? (y < fy - 2 + Math.round(Math.sin(x*.8)) ? [216, 250, 232] : (x - cx + 4)**2 + (y - fy + 1)**2 < 6 ? PAL.W : (x*5 + y*3) % 17 === 0 ? [236, 255, 210] : y > fy + 4 ? [66, 186, 96] : [126, 232, 120]) : ins(x, y, 1) ? INK : ins(x, y, 2) && y > y0 + 6 ? at(R7('#c8b070'), x < cx ? 5 : 3) : null);
    return {windows:[{x:cx, y:fy, w:12, h:12}], noBoxes:true, after(){ [[2, 6, 2], [6, 0, 2], [3, -6, 1], [9, -7, 2]].forEach(([dx, dy, q]) => { const x = x1 + dx, y = y0 + 14 + dy; p.ellipse(x - q, y - q, x + q, y + q, PAL.l); p.ellipse(x - q + 1, y - q + 1, x + q - 1, y + q - 1, PAL.L); p.set(x - 1, y - 1, PAL.W); }); }};
  },
  dormitory({p, s, x0, x1, y0, y1, cx, warm}){
    // somebody's bare feet out of one window, a fat gold moon for a sign, stripy curtains on the other
    eave(p, x0, x1, y0 - 1, '#5a4a9c', 5, 5);
    const a = x0 + 13, b = x1 - 12, t = y0 + 11, e = y1 - 9;
    opening(p, a - 7, t, a + 7, e, 'arch', (x, y) => Math.abs(x - a) > 7 - (y - t)*.32 ? ((x + y) % 4 < 2 ? PAL.P : [210, 170, 244]) : glass(warm, t, e - t)(x, y), '#6a5088');
    opening(p, b - 6, t, b + 6, e, 'arch', (x, y) => y > e - 6 ? ((x - b + 30) % 5 < 2 ? PAL.B : [168, 196, 255]) : [54, 44, 104], '#6a5088');
    p.rect(b - 8, e + 2, b + 8, e + 3, PAL.N);
    stamp(p, b - 5, e - 5, FEET);
    return {windows:[{x:a, y:t + 7, w:9, h:12}], noBoxes:true, after(){ stamp(p, x1 - 1, y0 + 6, MOON); }};
  },
  menagerie({p, s, x0, x1, y0, y1, cx, warm}){
    // a barred arch with something large and shy behind it; its tail has found the way out
    eave(p, x0, x1, y0 - 1, '#4a9a58', 5, 5);
    const g = cx - 2, t = y0 + 8, e = y1 - 2, fur = R7('#6fae5e');
    opening(p, g - 13, t, g + 13, e, 'arch', (x, y) => {
      const dx = x - g, dy = y - (e - 5), body = (dx/11)**2 + (dy/12)**2;
      if (body > 1 && !(Math.abs(Math.abs(dx) - 7) < 2 && y > e - 21 && y < e - 14)) return y < t + 8 ? glass(warm, t, 20)(x, y) : [232, 176, 92];
      for (const ex of [-4, 4]){ const d = Math.hypot(dx - ex, y - (e - 11)); if (d < 1.6) return INK; if (d < 3.7) return PAL.W; }
      if (y > e - 6 && y < e - 3 && Math.abs(dx) < 6) return y === e - 5 && (dx === -3 || dx === 3) ? PAL.W : INK;
      return at(fur, 4.4 - body*2 - dx*.08); }, '#b08048');
    for (const d of [-10, 10]) p.rect(g + d, t + 4, g + d, e, PAL.S);
    for (const d of [-5, 0, 5]){ p.rect(g + d, t + 1, g + d, e - 16, PAL.S); p.rect(g + d, e - 2, g + d, e, PAL.S); }
    return {windows:[{x:g, y:t + 6, w:20, h:9}], noBoxes:true, after(){   // the tail curls out round the side
      for (let k = 0; k < 26; k++){ const u = k/25, x = x1 - 1 + Math.sin(u*2.5)*10, y = y1 - 6 - u*17, r = 2.6 - u*1.1; p.ellipse(x - r - 1, y - r - 1, x + r + 1, y + r + 1, INK); }
      for (let k = 0; k < 26; k++){ const u = k/25, x = x1 - 1 + Math.sin(u*2.5)*10, y = y1 - 6 - u*17, r = 2.6 - u*1.1; p.ellipse(x - r, y - r, x + r, y + r, fur[k % 7 < 3 ? 5 : 3]); } }};
  },
  music({p, s, x0, x1, y0, y1, cx, warm}){
    // a brass horn as big as a cow, and what comes out of it
    eave(p, x0, x1, y0 - 1, '#8a3a6a', 4, 5);
    const wx = x0 + 11, t = y0 + 11;
    opening(p, wx - 6, t, wx + 6, y1 - 7, 'arch', (x, y) => (x - wx + 40) % 3 === 0 && y > t + 3 ? [255, 240, 190] : [104, 44, 70], '#e0b060');
    p.rect(wx - 6, y1 - 8, wx + 6, y1 - 8, PAL.g);
    return {windows:[{x:wx, y:t + 6, w:10, h:12}], skip:['balcony_r'], noBoxes:true, after(){
      const br = R7('#e0a030'), hy = y0 + 15;
      p.ellipse(cx - 1, hy - 3, cx + 13, hy + 11, INK); p.ellipse(cx, hy - 2, cx + 12, hy + 10, br[4]); p.ellipse(cx + 2, hy, cx + 10, hy + 8, INK); p.ellipse(cx + 3, hy + 1, cx + 9, hy + 7, R7('#b8505a')[2]);
      tube(p, cx + 5, hy - 1, x1 + 5, hy - 4, 2, br);
      for (let k = 0; k < 9; k++){ const h = 3 + k*k*.095, x = x1 + 3 + k; for (let y = -Math.round(h) - 1; y <= Math.round(h) + 1; y++) p.set(x, hy - 4 + y, Math.abs(y) > h ? INK : at(br, 4.6 - y/h*2)); }
      p.ellipse(x1 + 9, hy - 15, x1 + 14, hy + 7, INK); p.ellipse(x1 + 10, hy - 14, x1 + 13, hy + 6, [92, 48, 24]);
      stamp(p, x1 + 16, hy - 13, NOTE); stamp(p, x1 + 20, hy - 3, NOTE2); }};
  },
  nooks({p, s, x0, x1, y0, y1, cx}){
    // a wall of pigeonholes, most of them occupied
    eave(p, x0, x1, y0 - 1, '#6a5a9a', 4, 5);
    const n = Math.floor((x1 - x0 - 4)/12), ox = cx - Math.floor((n*12 - 1)/2) + 5;
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++){ const x = ox + i*12, y = y0 + 12 + r*10, who = hv(i, r, s.seed), body = R7(['#7a9a8a', '#c07a4a', '#7a8cc0', '#9a6ac0'][(who*40 | 0) % 4]);
      opening(p, x - 3, y - 3, x + 3, y + 3, 'oval', (a, b) => { if (who < .22) return b > y + 1 ? [150, 110, 200] : [60, 40, 90]; if (b < y - 1 - (Math.abs(a - x) < 2 ? 1 : 0)) return [60, 40, 90]; return b === y && (a === x - 1 || a === x + 1) ? PAL.W : body[Math.abs(a - x) > 2 ? 2 : 4]; }, '#c8a070'); }
    return {windows:[{x:cx, y:y0 + 17, w:26, h:14, small:true}], noBoxes:true, after(){ tube(p, x1 - 2, y1 - 3, x1 + 9, y1 - 3, 1, R7('#8a5430')); stamp(p, x1 + 1, y1 - 12, MOTE); }};
  },
  gameroom({p, s, x0, x1, y0, y1, cx, warm}){
    // a chequered window, a die the size of a cupboard and a fan of cards
    eave(p, x0, x1, y0 - 1, '#c84848', 5, 5);
    const wx = x0 + 14, t = y0 + 9;
    opening(p, wx - 9, t, wx + 8, t + 14, 'rect', (x, y) => ((x - wx + 90)/3 | 0) + ((y - t)/3 | 0) & 1 ? glass(warm, t - 2, 18)(x, y) : [44, 84, 62], '#e8d8a8');
    return {windows:[{x:wx, y:t + 7, w:15, h:13}], noBoxes:true, after(){
      const cards = [[x1 - 14, y0 + 8, PAL.R], [x1 - 8, y0 + 6, INK]]; for (const [x, y, c] of cards){ p.rect(x - 1, y - 1, x + 7, y + 11, INK); p.rect(x, y, x + 6, y + 10, PAL.W); p.rect(x + 6, y, x + 6, y + 10, PAL.w); p.rect(x + 1, y + 1, x + 1, y + 2, c); stamp(p, x + 2, y + 4, c === PAL.R ? 'R.R/RRR/.R.' : '.K./KKK/.K.'); }
      const dx = x1 - 4, dy = y1 - 13; p.rect(dx - 1, dy - 1, dx + 13, dy + 13, INK); p.fill(dx, dy, dx + 13, dy + 13, (x, y) => x > dx + 10 || y > dy + 10 ? PAL.w : PAL.W);
      for (const [i, j] of [[2, 2], [8, 2], [5, 5], [2, 8], [8, 8]]) p.rect(dx + i, dy + j, dx + i + 1, dy + j + 1, PAL.R); }};
  },
  sauna({p, s, x0, x1, y0, y1, cx, warm}){
    // one round window, fogged, with a pink and happy face in it, and steam from under the eaves
    eave(p, x0, x1, y0 - 1, '#7a5030', 5, 5);
    const wx = cx - 3, cy = y0 + 15;
    opening(p, wx - 8, cy - 7, wx + 8, cy + 7, 'oval', (x, y) => { const dx = x - wx, d = Math.hypot(dx, y - cy - 1); if (d < 5.5){ if (y < cy - 2) return y < cy - 3 ? PAL.W : PAL.w; if (y === cy && Math.abs(Math.abs(dx) - 2) < 1) return INK; if (y === cy + 3 && Math.abs(dx) < 2) return PAL.r; return Math.abs(dx) > 3 && y > cy ? [255, 128, 128] : [250, 178, 150]; } return (x*3 + y*5) % 11 < 3 ? [255, 236, 214] : [255, 206, 160]; }, '#8a5430');
    return {windows:[{x:wx, y:cy, w:14, h:12}], noBoxes:true, both:true, after(){ stamp(p, x1 - 8, y1 - 9, BUCKET); [[4, 13, 2], [8, 8, 3], [5, 2, 3], [11, -2, 4], [7, -8, 2]].forEach(([dx, dy, r]) => puff(p, x1 + dx, y0 + dy, r)); [[-4, 9, 2], [-8, 4, 3], [-6, -2, 2]].forEach(([dx, dy, r]) => puff(p, x0 + dx, y0 + dy, r)); }};
  },
  gym({p, s, x0, x1, y0, y1, cx, warm}){
    // a barbell right across the front, bending in the middle, and a window under it
    eave(p, x0, x1, y0 - 1, '#3a6a8c', 4, 4);
    const ws = [cx - 9, cx + 9].map(wx => { opening(p, wx - 5, y1 - 14, wx + 5, y1 - 5, 'rect', (x, y) => x === wx ? PAL.n : glass(warm, y1 - 15, 11)(x, y), '#e0c8a0'); return {x:wx, y:y1 - 10, w:9, h:8}; });
    return {windows:ws, noBoxes:true, both:true, after(){
      const by = y0 + 10, w = x1 - x0; for (let x = x0 - 7; x <= x1 + 6; x++){ const b = by - Math.round(2*Math.sin((x - x0 + 7)/(w + 13)*Math.PI)); p.rect(x, b - 1, x, b + 2, INK); p.set(x, b, PAL.W); p.set(x, b + 1, PAL.S); }
      for (const [x, d] of [[x0 - 6, 1], [x1 + 3, -1]]){ p.rect(x - 2, by - 9, x + 4, by + 10, INK); p.fill(x - 1, by - 8, x + 4, by + 10, (a, b) => at(R7('#d84a4a'), a === x - 1 ? 5 : 4 - (b - by)*.16)); const q = x + d*6; p.rect(q - 1, by - 6, q + 3, by + 7, INK); p.fill(q, by - 5, q + 3, by + 7, (a, b) => at(R7('#e8b040'), a === q ? 5 : 4 - (b - by)*.2)); }
      for (const x of [cx - 8, cx + 5]){ p.rect(x - 1, by - 4, x + 4, by + 2, INK); p.rect(x, by - 3, x + 3, by + 1, [250, 190, 150]); p.rect(x + 1, by + 1, x + 1, by + 1, [200, 120, 100]); } }};
  },
  laundry({p, s, x0, x1, y0, y1, cx, warm}){
    // a washing line from wall to wall and out past the corner
    eave(p, x0, x1, y0 - 1, '#4a78b8', 5, 5);
    const ws = [x0 + 10, x1 - 11].map(wx => { opening(p, wx - 5, y0 + 9, wx + 5, y0 + 19, 'oval', (x, y) => { const d = Math.hypot(x - wx, y - y0 - 14); return d < 2.6 && (x + y) % 3 ? [255, 255, 255] : y > y0 + 15 ? [120, 180, 236] : glass(warm, y0 + 9, 10)(x, y); }, '#e8eef8'); return {x:wx, y:y0 + 14, w:8, h:8}; });
    return {windows:ws, skip:['balcony_r', 'balcony_l'], noBoxes:true, after(){
      const ly = x => y1 - 13 + Math.round(3*Math.sin((x - x0 + 6)/(x1 - x0 + 22)*Math.PI)), end = x1 + 15; p.rect(end, y1 - 18, end + 1, y1 - 1, PAL.N); p.rect(end + 2, y1 - 18, end + 2, y1 - 1, INK); p.rect(end - 1, y1 - 18, end - 1, y1 - 1, INK); p.rect(x1, y1 - 2, end + 2, y1 - 1, PAL.n);
      for (let x = x0 - 5; x < end; x++) p.set(x, ly(x), PAL.C);
      [ROBE, SOCKS, SHEET, SOCK, PANTS].reduce((x, a) => { stamp(p, x, ly(x + 4), a); return x + a.indexOf('/') + 2; }, x0 - 4); }};
  },
  pantry({p, s, x0, x1, y0, y1, cx, warm}){
    // shelves of jam behind glass, a cheese by the door and a string of sausages
    eave(p, x0, x1, y0 - 1, '#c89038', 4, 5);
    const a = x0 + 4, b = x1 - 13, t = y0 + 9, e = y1 - 4, jam = ['#d8404a', '#e8a030', '#7a4ab0', '#58a850', '#e87090'];
    opening(p, a, t, b, e, 'rect', (x, y) => { const ly = (y - t) % 7, row = (y - t)/7 | 0, l = (x - a) % 5, i = (x - a)/5 | 0; if (ly === 6) return PAL.n; if (l === 4 || ly < 1) return glass(warm, t, 16)(x, y); if (ly === 1) return PAL.C; return at(R7(jam[(hv(row, i, s.seed)*5) | 0]), l === 0 ? 5.4 : 3.6 - (l === 3 ? 1 : 0)); }, '#8a5a30');
    return {windows:[{x:(a + b) >> 1, y:(t + e) >> 1, w:14, h:12}], noBoxes:true, after(){
      stamp(p, x1 - 8, y1 - 10, CHEESE); for (let k = 0; k < 4; k++){ const x = x1 - 5 + (k % 2), y = y0 + 7 + k*4; p.ellipse(x - 2, y - 1, x + 3, y + 5, INK); p.ellipse(x - 1, y, x + 2, y + 4, [206, 84, 62]); p.set(x, y + 1, [255, 170, 130]); } }};
  },
  jokeshop({p, s, x0, x1, y0, y1, cx, warm}){
    // the whole front is one enormous grin
    eave(p, x0, x1, y0 - 1, '#c84a9c', 5, 5);
    const ey = y0 + 11, ws = [cx - 8, cx + 7].map(wx => { opening(p, wx - 4, ey - 3, wx + 4, ey + 3, 'oval', (x, y) => Math.hypot(x - wx - 1, y - ey - 1) < 2 ? INK : [255, 250, 232], '#7a3a8a'); return {x:wx, y:ey, w:6, h:6}; });
    const my = y0 + 17; for (let x = -13; x <= 13; x++){ const u = x/13, top = Math.round((1 - u*u)*3), bot = Math.round(Math.sqrt(Math.max(0, 1 - u*u))*10); for (let y = top - 1; y <= bot + 1; y++) p.set(cx + x, my + y, y < top || y > bot || Math.abs(x) === 13 ? INK : y < top + 3 ? ((x + 40) % 4 === 0 ? PAL.w : PAL.W) : y > bot - 3 && Math.abs(x) < 6 ? PAL.F : [140, 30, 50]); }
    p.ellipse(cx - 4, ey + 1, cx + 4, ey + 8, INK); p.ellipse(cx - 3, ey + 2, cx + 3, ey + 7, PAL.R); p.set(cx - 1, ey + 3, PAL.W); p.set(cx - 2, ey + 4, PAL.F);
    return {windows:[...ws, {x:cx, y:my + 6, w:16, h:5}], noBoxes:true, after(){ stamp(p, x1 + 1, y0 + 9, BOING); }};
  },
  lostfound({p, s, x0, x1, y0, y1, cx, warm}){
    // so full it is coming out of the window
    eave(p, x0, x1, y0 - 1, '#8a8a4a', 4, 5);
    const wx = cx - 2, t = y0 + 8, e = y1 - 9;
    opening(p, wx - 12, t, wx + 12, e, 'rect', (x, y) => glass(warm, t, e - t)(x, y), '#7a6840');
    stamp(p, wx - 12, e - 9, BOOT); stamp(p, wx - 1, e - 7, HATS); stamp(p, wx + 5, e - 11, TEDDY);
    p.rect(wx - 15, e + 2, wx + 15, e + 3, PAL.N); p.rect(wx - 15, e + 4, wx + 15, e + 4, PAL.n);
    return {windows:[{x:wx, y:t + 3, w:20, h:7}], noBoxes:true, after(){ stamp(p, wx - 9, e + 2, SOCK); stamp(p, x1 - 4, y1 - 21, UMBRELLA); stamp(p, wx + 8, e + 2, 'KKKK/KBbK/KBbK/KWWK/KBbK/KBbK/KWWK/KBbK/.KK.'); }};
  },
  gallery({p, s, x0, x1, y0, y1, cx, warm}){
    // the best picture hangs outside: a goose, in oils, in a gold frame
    eave(p, x0, x1, y0 - 1, '#9c3c4c', 4, 5);
    const g = R7('#e0a834'), a = cx - 10, b = cx + 10, t = y0 + 7, e = y1 - 3;
    p.rect(a - 4, t - 1, b + 4, e + 1, INK); p.fill(a - 3, t, b + 4, e + 1, (x, y) => at(g, (x < a - 1 || y < t + 2 ? 5 : 2.6) + ((x + y) % 4 === 0 ? 1 : 0))); p.rect(a - 1, t + 2, b + 1, e - 1, INK);
    p.fill(a, t + 3, b + 1, e - 1, (x, y) => at(R7('#4a6a5c'), 3.4 - Math.hypot(x - cx + 3, y - t - 8)*.14)); stamp(p, cx - 7, t + 4, GOOSE);
    const ws = [x0 + 6, x1 - 7].map(wx => { opening(p, wx - 3, y0 + 11, wx + 3, y1 - 7, 'arch', (x, y) => x === wx ? PAL.n : glass(warm, y0 + 10, 14)(x, y), '#a86a4a'); return {x:wx, y:y0 + 18, w:6, h:13}; });
    return {windows:ws};
  },
  ballroom({p, s, x0, x1, y0, y1, cx, warm}){
    // three tall windows, a chandelier, and two people who have only just met
    eave(p, x0, x1, y0 - 1, '#a83c78', 5, 5);
    const t = y0 + 8, e = y1 - 5, ws = [cx - 17, cx, cx + 17].map((wx, i) => { const w = i === 1 ? 8 : 6;
      opening(p, wx - w, t, wx + w, e, 'arch', (x, y) => i !== 1 && Math.abs(x - wx) > w - 1 - (y - t)*.12 ? (y % 3 ? PAL.f : PAL.F) : glass(warm, t, e - t)(x, y), '#e8d0a0'); return {x:wx, y:(t + e) >> 1, w:w*2, h:e - t}; });
    stamp(p, cx - 4, t + 1, CHANDELIER); stamp(p, cx - 6, e - 11, DANCERS); stamp(p, cx - 21, e - 9, '..KK..../..KK..../.KKKK.../K.KK.K../..KK..../.KKKK.../KKKKKK../.K..K...'); stamp(p, cx + 14, e - 9, '..KK../..KK../.KKKKK/KKKK../.KKK../.KKK../.K.K../.K.K..');
    return {windows:ws, after(){ stamp(p, x1 + 5, y0 + 4, NOTE); }};
  },
  hatroom({p, s, x0, x1, y0, y1, cx, warm}){
    // the shop hat: taller than the floor it hangs on
    const wx = cx - 8, t = y0 + 10; eave(p, x0, x1, y0 - 1, '#3c8c8c', 4, 5);
    opening(p, wx - 5, t, wx + 5, y1 - 7, 'arch', (x, y) => y > y1 - 14 && Math.abs(x - wx) < 1 + (y - y1 + 14)*.6 ? (y > y1 - 9 ? PAL.r : PAL.R) : glass(warm, t, 14)(x, y), '#8a5430');
    return {windows:[{x:wx, y:t + 5, w:9, h:10}], skip:['turret_r'], noBoxes:true, after(){
      const hx = x1 - 6, by = y1 - 5, r = R7('#8a4ad0'); for (let k = 0; k < 27; k++){ const h = 1 + (26 - k)*.31, m = hx + (k > 17 ? (k - 17)*.8 : 0), y = by - k; for (let x = Math.floor(m - h - 1); x <= Math.ceil(m + h + 1); x++){ const d = (x - m)/h; p.set(x, y, Math.abs(d) > 1 ? INK : k < 5 && k > 1 ? at(R7('#e8b040'), 4.6 - d*1.6) : at(r, 4 - d*1.8 - ((x + y*2) % 9 === 0 ? .7 : 0))); } }
      p.ellipse(hx - 15, by - 2, hx + 15, by + 4, INK); p.ellipse(hx - 14, by - 1, hx + 14, by + 3, r[4]); p.ellipse(hx - 13, by + 1, hx + 14, by + 3, r[2]); stamp(p, hx + 6, by - 29, '.K./KGK/.K.'); stamp(p, hx - 4, by - 14, '..G../.GGG./..G..'); }};
  },
  trophy({p, s, x0, x1, y0, y1, cx}){
    // one very large cup in an alcove of velvet
    eave(p, x0, x1, y0 - 1, '#4a4a8c', 4, 5);
    const g = R7('#ecb23a'), t = y0 + 8, e = y1 - 2;
    opening(p, cx - 12, t, cx + 11, e, 'arch', (x, y) => at(R7('#a02c4c'), 3.4 + ((x + 60) % 4 === 0 ? -1 : 0) - (y - t)*.05), '#c8b8a0');
    const cup = (x, y) => { const k = y - t - 3, d = x - cx + .5; const h = k < 0 ? 0 : k < 2 ? 8.5 : k < 9 ? 7.5 - (k - 2)*.2 : k < 11 ? 5 - (k - 9)*1.5 : k < 14 ? 1.6 : k < 16 ? 4.5 : k < 19 ? 6 : 0; return Math.abs(d) <= h ? d/h : null; };
    for (let y = t; y <= e; y++) for (let x = cx - 14; x < cx + 14; x++){ const d = cup(x, y); if (d !== null) p.set(x, y, y > t + 18 ? PAL.n : at(g, 4.6 - d*2.2 + (Math.abs(d + .4) < .15 ? 1.6 : 0))); else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => cup(x + i, y + j) !== null)) p.set(x, y, INK); }
    for (const sg of [-1, 1]) for (let a = 0; a < 7; a++){ const q = -1.2 + a*.4, x = Math.round(cx - .5 + sg*(8 + 3*Math.cos(q))), y = Math.round(t + 8 + 3.4*Math.sin(q)); p.set(x, y, g[sg < 0 ? 5 : 3]); }
    stamp(p, cx - 2, t + 6, '..W../.WWW./WWWWW/.WWW./.W.W.');
    return {windows:[{x:cx, y:t + 10, w:18, h:16}], noBoxes:true};
  },
  rookery({p, s, x0, x1, y0, y1, cx, warm}){
    // round holes, perches, and crows with somewhere to be
    eave(p, x0, x1, y0 - 1, '#4a4660', 4, 5);
    const hs = [[cx - 8, y0 + 13], [cx + 7, y0 + 12], [cx - 1, y0 + 23]];
    const ws = hs.map(([x, y], i) => { opening(p, x - 3, y - 3, x + 3, y + 3, 'oval', (a, b) => i === 1 ? glass(warm, y - 3, 7)(a, b) : [38, 28, 56], '#b0a890'); p.rect(x - 4, y + 6, x + 4, y + 6, PAL.n); return {x, y, w:6, h:6}; });
    stamp(p, cx - 12, y0 + 8, CROW); p.rect(cx - 2, y0 + 22, cx - 1, y0 + 23, PAL.G); p.rect(cx + 1, y0 + 22, cx + 1, y0 + 23, PAL.G);
    return {windows:[ws[1]], skip:['balcony_r'], noBoxes:true, after(){ tube(p, x1 - 2, y0 + 17, x1 + 14, y0 + 17, 1, R7('#8a5430')); stamp(p, x1 + 1, y0 + 6, CROW, true); stamp(p, x1 + 3, y0 + 19, LETTER); }};
  },
  maze({p, s, x0, x1, y0, y1, cx}){
    // clipped hedge from top to bottom, with a way in and no promise of a way out
    const g = R7('#4a9a44'); p.fill(x0, y0, x1, y1, (x, y) => { const h = hv(x >> 1, y >> 1, s.seed), k = hv(x, y, s.seed + 3); return at(g, 3.2 - (x - x0)/(x1 - x0)*1.4 + (h - .5)*2.2 + (k > .9 ? 1.6 : 0) - (y > y1 - 4 ? 1 : 0)); });
    for (let x = x0 - 2; x < x1 + 2; x++){ const n = 3 + Math.round(1.5*Math.sin(x*.7) + Math.sin(x*.31)); for (let y = -2 - n + 3; y < 3; y++) p.set(x, y0 + y, y === 1 - n ? INK : at(g, y < 2 - n + 1 ? 5.6 : 4)); }
    opening(p, cx - 7, y0 + 9, cx + 7, y1 - 1, 'arch', (x, y) => { const d = y - y0 - 9; if (y > y1 - 5) return [214, 188, 128]; return Math.abs(x - cx) < 3 && d > 6 ? [22, 52, 40] : at(g, Math.abs(x - cx) < 5 ? 1.2 : 2); }, '#7ac060');
    // the plan, for all the good it does, and two topiary balls
    const m = x0 + 3; p.rect(m - 1, y0 + 9, m + 12, y0 + 20, INK); p.rect(m, y0 + 10, m + 11, y0 + 19, PAL.C); stamp(p, m + 1, y0 + 11, 'DDDDDDDD.D/D......D.D/D.DDDD.D.D/D.D..D.D.D/D.D.RD...D/D.DDDDDDDD/D........./DDDDDDDDDD'.replace(/\./g, '.'));
    const bx = x1 - 10; p.rect(bx - 1, y1 - 10, bx, y1 - 5, PAL.n); for (const [dy, r] of [[-14, 5], [-22, 3]]){ p.ellipse(bx - r - 1, y1 + dy - r, bx + r, y1 + dy + r + 1, INK); p.fill(bx - r, y1 + dy - r + 1, bx + r, y1 + dy + r + 1, (x, y) => Math.hypot(x - bx + .5, y - y1 - dy - .5) <= r - .2 ? at(g, 5 - (x - bx + y - y1 - dy)*.3) : null); } stamp(p, bx - 4, y1 - 6, 'KKKKKKK/KOOOOdK/.KKKKK.');
    return {windows:[{x:cx, y:y1 - 10, w:10, h:14, small:true}], noBoxes:true};
  },
};
const w0 = (a, b) => b - a;
