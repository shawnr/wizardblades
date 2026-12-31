// The public works as they stand on the Map, painted into the island's own picture (js/pixelmap.js).
// The Island Library grows a piece for every stage that opens: a hall first, then wings, a dome, a
// turret and at last a tower. The stage being built shows as walls rising inside scaffolding.
import { R7 } from './facade.js';

const INK = [24, 16, 34], GLOW = [255, 226, 130], WOOD = R7('#a8743c'), STONE = R7('#8f86a8');
// a wall from x0 to x1, h tall, standing at y: lit from the left, with a course line now and then
function walls(p, x0, x1, y, h, col, brick = true){
  const c = R7(col), w = x1 - x0;
  p.rect(x0 - 1, y - h, x1 + 1, y, INK);
  for (let yy = y - h + 1; yy < y; yy++) for (let x = x0; x <= x1; x++){ let v = 5 - (x - x0)/w*2.4; if (brick && (yy - y) % 3 === 0) v -= .8; else if (brick && (x*3 + yy*5) % 11 === 0) v -= .7; p.set(x, yy, c[Math.max(1, Math.min(6, Math.round(v)))]); }
}
function gable(p, x0, x1, y, h, col, snow){   // a sloping roof with the eaves sticking out
  const c = R7(col); for (let k = 0; k < h; k++){ const i = Math.round(k*(x1 - x0)/2/h*.72), a = x0 - 3 + i, b = x1 + 3 - i;
    for (let x = a; x <= b; x++) p.set(x, y - k, x === a || x === b || k === h - 1 ? INK : c[(k % 3 === 0 ? 2 : 4) + (x < (a + b)/2 ? 1 : 0)]);
    if (snow && k > h*.35) p.line(a + 1, y - k, Math.round((a + b)/2) + 2, y - k, [248, 251, 255]); }
  p.line(x0 - 3, y + 1, x1 + 3, y + 1, INK);
}
function cone(p, x0, x1, y, h, col, snow){
  const c = R7(col), m = (x0 + x1)/2, r = (x1 - x0)/2 + 2;
  for (let k = 0; k < h; k++){ const w = Math.round(r*(1 - k/h)); for (let x = Math.round(m - w); x <= Math.round(m + w); x++) p.set(x, y - k, x === Math.round(m - w) || x === Math.round(m + w) ? INK : snow && k > h*.5 ? [248, 251, 255] : c[x < m ? 5 : 2]); }
  p.rect(Math.round(m), y - h - 1, Math.round(m), y - h, GLOW);
}
const pane = (p, x, y, w = 2, h = 3) => { p.rect(x - 1, y - h, x + w, y + 1, INK); p.rect(x, y - h + 1, x + w - 1, y, GLOW); };

// each stage of the library: the box it fills (from the middle of the front step) and how to draw it.
// They are drawn back to front, whichever order the island chose to build them in.
const LIBRARY = [
  ['library_stacks', -6, 6, 46, (p, x, y, sn) => { walls(p, x - 6, x + 6, y, 46, '#8c84ac'); for (const [a, b] of [[-4, 28], [2, 34], [-4, 40]]) pane(p, x + a, y - b, 2, 4); p.rect(x - 8, y - 47, x + 8, y - 46, INK); cone(p, x - 6, x + 6, y - 47, 15, '#7a4ab0', sn); }],
  ['library_locked', -44, -35, 21, (p, x, y, sn) => { walls(p, x - 44, x - 35, y - 1, 20, '#7d7694'); cone(p, x - 44, x - 35, y - 22, 11, '#5c4a9a', sn); p.rect(x - 41, y - 13, x - 38, y - 10, INK); p.rect(x - 40, y - 12, x - 39, y - 11, GLOW); p.rect(x - 40, y - 10, x - 39, y - 7, INK); }],
  ['library_voyages', 32, 44, 15, (p, x, y, sn) => { walls(p, x + 32, x + 44, y - 1, 14, '#6f86b8'); p.ellipse(x + 31, y - 24, x + 45, y - 9, INK); p.ellipse(x + 32, y - 23, x + 44, y - 10, R7('#3f74c0')[3]); p.ellipse(x + 33, y - 22, x + 39, y - 15, R7('#3f74c0')[sn ? 6 : 5]); walls(p, x + 32, x + 44, y - 1, 13, '#6f86b8'); for (let k = 0; k < 9; k++){ p.set(x + 39 + k, y - 19 - k, INK); p.rect(x + 39 + k, y - 21 - k, x + 40 + k, y - 20 - k, k % 4 === 3 ? GLOW : R7('#c89a4a')[4]); } pane(p, x + 35, y - 5); pane(p, x + 40, y - 5); }],
  ['library_folk', -33, -15, 13, (p, x, y, sn) => { walls(p, x - 33, x - 15, y, 13, '#c8b48a', false); for (const a of [-33, -27, -21, -15]) p.rect(x + a, y - 12, x + a, y - 1, R7('#6a4426')[2]); gable(p, x - 33, x - 15, y - 13, 10, '#4a9450', sn); pane(p, x - 31, y - 5); pane(p, x - 25, y - 5); pane(p, x - 19, y - 5); }],
  ['library_children', 15, 30, 11, (p, x, y, sn) => { walls(p, x + 15, x + 30, y, 11, '#e0a878', false); gable(p, x + 15, x + 30, y - 11, 8, '#d8543c', sn); p.ellipse(x + 20, y - 9, x + 25, y - 4, INK); p.ellipse(x + 21, y - 8, x + 24, y - 5, GLOW); p.rect(x + 27, y - 4, x + 29, y - 1, INK); p.rect(x + 28, y - 3, x + 28, y - 1, R7('#4a86c8')[4]); p.rect(x + 29, y - 26, x + 29, y - 17, INK); for (let k = 0; k < 4; k++) p.rect(x + 30, y - 26 + k, x + 35 - k, y - 26 + k, R7('#e8c040')[4]); }],
  ['library_reading', -13, 13, 17, (p, x, y, sn, has) => {
    const up = has('library_gallery') ? 11 : 0;   // the Gallery is another storey on the hall
    if (up){ walls(p, x - 12, x + 12, y - 17, up, '#d8c4b4'); for (let a = -10; a <= 8; a += 6) pane(p, x + a, y - 20, 3, 5); }
    walls(p, x - 13, x + 13, y, 17, '#b0a2c0'); gable(p, x - 13, x + 13, y - 17 - up, 12, '#a8443c', sn);
    // a pediment with an open book, two columns, the door and three steps
    p.ellipse(x - 4, y - 25 - up, x + 4, y - 19 - up, INK); for (let k = 1; k < 4; k++){ const d = y - 21 - up - (k > 2 ? 1 : 0); p.rect(x - k, d - 1, x - k, d + 1, [250, 244, 224]); p.rect(x + k, d - 1, x + k, d + 1, [226, 214, 186]); } p.rect(x, y - 21 - up, x, y - 20 - up, [150, 120, 90]);
    for (const a of [-6, 5]){ p.rect(x + a - 1, y - 13, x + a + 2, y, INK); p.rect(x + a, y - 12, x + a, y - 1, STONE[6]); p.rect(x + a + 1, y - 12, x + a + 1, y - 1, STONE[4]); }
    p.rect(x - 3, y - 10, x + 3, y, INK); p.rect(x - 2, y - 9, x - 1, y - 1, WOOD[3]); p.rect(x + 1, y - 9, x + 2, y - 1, WOOD[2]); p.set(x - 1, y - 5, GLOW); p.set(x + 1, y - 5, GLOW);
    pane(p, x - 11, y - 6, 2, 5); pane(p, x + 10, y - 6, 2, 5);
    for (let k = 0; k < 3; k++) p.rect(x - 6 - k, y + 1 + k, x + 6 + k, y + 1 + k, STONE[5 - k]); }],
  ['library_cellar', -31, -22, 5, (p, x, y) => { p.rect(x - 32, y + 1, x - 21, y + 6, INK); p.rect(x - 31, y + 2, x - 22, y + 5, R7('#6a6484')[3]); for (let k = 0; k < 4; k++) p.rect(x - 29 + k, y + 5 - k, x - 24 - k, y + 5 - k, [74 + k*30, 40, 110 + k*34]); p.set(x - 28, y + 3, GLOW); }],
];
const SPOT = {library_gallery:[-12, 12, 13, 17]};   // where scaffolding goes for a storey on top of something

export function drawLibrary(p, x, y, w, {snow = false, meadow = null} = {}){
  const has = k => w.built.includes(k), next = w.next && w.next.key;
  // a trodden clearing, and the shadow the whole thing throws
  if (meadow) for (let j = -7; j <= 10; j++) for (let i = -50; i <= 50; i++) if ((i/50)**2 + (j/10)**2 <= 1) p.set(x + i, y + j, meadow[(i*7 + j*13) % 9 === 0 ? 2 : 3]);
  for (let k = 4; k < 14; k++) p.rect(x - 1 - (k & 1), y + k, x + 1 + (k & 1), y + k, [214, 190, 140]);
  for (const [key, a, b, h, draw] of LIBRARY){
    if (has(key)){ p.darken(x + b, y - 1, x + b + 8, y + 3, .75); draw(p, x, y, snow, has); }
    else if (key === next) scaffold(p, x + a, x + b, y, h, w.next.part);
    if (key === 'library_reading' && next === 'library_gallery'){ const [c, d, sh, up] = SPOT.library_gallery; scaffold(p, x + c, x + d, y - up, sh, w.next.part); }
  }
  // until the hall opens, a crate of books waits by the path
  if (!has('library_reading')){ p.rect(x + 17, y - 3, x + 26, y + 3, INK); p.rect(x + 18, y - 2, x + 25, y + 2, WOOD[4]); p.rect(x + 18, y, x + 25, y, WOOD[2]); [['#c8483c', 18], ['#4a78c8', 21], ['#5aa04c', 23]].forEach(([c, a], i) => p.rect(x + a, y - 5 - (i & 1), x + a + 1, y - 3, R7(c)[4])); }
  return {x, y, top:y - (has('library_stacks') ? 62 : has('library_gallery') ? 42 : 30)};
}
function scaffold(p, x0, x1, y, h, part){
  const up = Math.round(h*part); if (up > 1) walls(p, x0, x1, y, up, '#a89cb8');
  const pole = [], c = WOOD; for (let x = x0 - 2; x <= x1 + 2; x += Math.max(6, Math.floor((x1 - x0 + 4)/3))) pole.push(x); if (pole[pole.length - 1] < x1) pole.push(x1 + 2);
  for (const x of pole){ p.rect(x, y - h - 2, x, y, c[5]); p.rect(x + 1, y - h - 2, x + 1, y, c[1]); }
  for (let k = 5; k <= h + 1; k += 7){ p.rect(x0 - 3, y - k, x1 + 4, y - k, c[4]); p.rect(x0 - 3, y - k + 1, x1 + 4, y - k + 1, c[1]); }
}
