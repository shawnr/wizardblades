// A picture for every spell in the spellbook: small pixel drawings on a 16 x 16 square, shared by
// the buttons in a fight (js/play/siege.js) and by what a cast spell looks like when it lands
// (js/play/spellprops.js). Gear moves use the gear's own icon from art/ui.
import { Pix } from '../hodge.js';
import { PAL, stamp, BUCKET, INKPOT, GOOSE } from '../facade.js';

const INK = PAL.K, N = 16;
const star4 = (p, x, y, r, c, core = PAL.W) => { p.line(x - r, y, x + r, y, c); p.line(x, y - r, x, y + r, c); p.rect(x - 1, y - 1, x + 1, y + 1, c); if (r > 3) p.rect(x - 2, y - 1, x + 2, y + 1, c), p.rect(x - 1, y - 2, x + 1, y + 2, c); p.set(x, y, core); };
const flame = (p, x, y, h, w, c) => { for (let k = 0; k < h; k++){ const u = k/h, half = w*Math.sin(Math.min(1, u*1.25 + .15)*2.7), sway = Math.round(Math.sin(u*4)*1.4*(1 - u)); p.rect(Math.round(x - half) + sway, y - h + 1 + k, Math.round(x + half) + sway, y - h + 1 + k, c); } };
const cloudy = (p, y, a, b, c) => { for (const [x, dy, r, k] of [[3, 2, 2, b], [12, 2, 2, b], [6, 0, 3, b], [10, 1, 3, b], [3, 1, 1, a], [6, -1, 2, a], [10, 0, 2, a], [12, 1, 1, a], [6, -2, 1, c]]) p.ellipse(x - r, y + dy - r, x + r, y + dy + r, k); p.rect(3, y + 3, 12, y + 4, b); };
const blade = (p, x0, y0, x1, y1) => { p.line(x0, y0, x1, y1, PAL.W); p.line(x0 + 1, y0, x1 + 1, y1, PAL.S); };

const DRAW = {
  spark(p){ star4(p, 7, 8, 6, PAL.Y); p.set(12, 3, PAL.O); p.set(3, 13, PAL.O); p.set(12, 12, PAL.G); },
  shimmer(p){ star4(p, 5, 9, 4, PAL.B); star4(p, 11, 4, 2, PAL.T); star4(p, 12, 12, 2, PAL.P); },
  firebolt(p){ flame(p, 7, 14, 13, 5, PAL.R); flame(p, 7, 14, 9, 3.4, PAL.O); flame(p, 7, 14, 5, 2, PAL.G); },
  decoy_goose(p){ stamp(p, 1, 1, GOOSE); },
  kettle_whistle(p){ p.ellipse(3, 7, 12, 14, PAL.R); p.ellipse(4, 8, 8, 11, PAL.F); p.rect(5, 5, 10, 6, PAL.r); p.rect(7, 3, 8, 4, PAL.g); p.line(12, 10, 14, 7, PAL.r); p.line(12, 9, 14, 6, PAL.R); p.line(1, 9, 1, 12, PAL.n); p.line(2, 7, 2, 8, PAL.n); p.rect(13, 2, 14, 3, PAL.W); p.set(12, 1, PAL.w); p.rect(5, 14, 10, 14, PAL.r); },
  blade_storm(p){ blade(p, 2, 2, 11, 11); blade(p, 12, 2, 3, 11); p.line(9, 13, 13, 9, PAL.g); p.line(1, 9, 5, 13, PAL.g); p.rect(12, 12, 13, 13, PAL.N); p.rect(1, 12, 2, 13, PAL.N); },
  star_chart(p){ p.rect(2, 3, 13, 12, PAL.b); p.rect(1, 2, 2, 13, PAL.C); p.rect(13, 2, 14, 13, PAL.C); for (const [x, y] of [[4, 5], [7, 9], [11, 6], [9, 4], [5, 11]]) p.set(x, y, PAL.G); p.line(4, 5, 7, 9, PAL.B); p.line(7, 9, 11, 6, PAL.B); p.rect(7, 9, 8, 9, PAL.Y); p.set(11, 6, PAL.W); p.set(4, 5, PAL.W); },
  bucket_brigade(p){ stamp(p, 3, 6, BUCKET); p.rect(4, 7, 9, 7, PAL.T); p.rect(5, 6, 8, 6, PAL.B); p.set(12, 4, PAL.T); p.rect(12, 5, 13, 6, PAL.B); p.set(2, 3, PAL.T); p.rect(1, 4, 2, 5, PAL.B); },
  ink_ward(p){ stamp(p, 4, 8, INKPOT); p.line(6, 8, 12, 1, PAL.w); p.line(7, 8, 13, 1, PAL.W); p.rect(11, 1, 14, 3, PAL.W); p.rect(1, 13, 3, 14, PAL.p); },
  stampede(p){ p.ellipse(3, 4, 12, 13, PAL.N); p.rect(5, 9, 10, 13, PAL.C); p.rect(6, 11, 6, 11, INK); p.rect(9, 11, 9, 11, INK); p.rect(5, 7, 5, 8, PAL.W); p.rect(10, 7, 10, 8, PAL.W); p.set(5, 8, INK); p.set(10, 8, INK); p.line(3, 5, 1, 2, PAL.W); p.line(12, 5, 14, 2, PAL.W); p.rect(1, 1, 1, 3, PAL.w); p.rect(14, 1, 14, 3, PAL.w); p.rect(6, 4, 9, 5, PAL.n); },
  wild_brew(p){ p.rect(6, 2, 9, 7, PAL.w); p.ellipse(2, 6, 13, 14, PAL.w); p.ellipse(3, 8, 12, 14, PAL.L); p.rect(3, 9, 12, 9, PAL.G); p.rect(5, 11, 5, 11, PAL.W); p.rect(9, 12, 10, 12, PAL.W); p.rect(5, 1, 10, 2, PAL.N); p.set(4, 8, PAL.W); p.set(12, 3, PAL.F); p.set(3, 4, PAL.Y); },
  duet(p){ for (const [x, y, c] of [[1, 2, PAL.F], [8, 1, PAL.Y]]){ p.rect(x + 3, y, x + 3, y + 9, c); p.rect(x + 3, y, x + 6, y + 1, c); p.rect(x + 5, y + 2, x + 6, y + 3, c); p.ellipse(x, y + 8, x + 3, y + 11, c); p.set(x + 1, y + 9, PAL.W); } },
  sudden_picnic(p){ for (let y = 7; y < 14; y++) for (let x = 2; x < 14; x++) p.set(x, y, (x + y) % 3 ? PAL.N : PAL.c); p.line(3, 7, 5, 2, PAL.n); p.line(12, 7, 10, 2, PAL.n); p.line(5, 2, 10, 2, PAL.n); for (let x = 1; x < 15; x++) for (let y = 7; y < 10; y++) p.set(x, y, ((x >> 1) + y) % 2 ? PAL.R : PAL.W); },
  polishing_frenzy(p){ blade(p, 3, 1, 11, 9); p.line(4, 1, 12, 9, PAL.w); p.line(8, 12, 13, 7, PAL.g); p.rect(12, 11, 14, 13, PAL.N); star4(p, 4, 9, 2, PAL.G); star4(p, 11, 3, 2, PAL.G); p.set(2, 13, PAL.Y); },
  library_card(p){ p.rect(1, 4, 14, 12, PAL.C); p.rect(1, 4, 14, 5, PAL.R); p.rect(3, 7, 6, 11, PAL.b); p.rect(4, 8, 5, 9, PAL.c); p.rect(8, 7, 13, 7, PAL.n); p.rect(8, 9, 12, 9, PAL.N); p.rect(8, 11, 13, 11, PAL.N); },
  fog(p){ cloudy(p, 6, PAL.w, PAL.S, PAL.W); p.rect(2, 11, 12, 11, PAL.w); p.rect(4, 13, 13, 13, PAL.S); },
  bathtime(p){ p.rect(1, 8, 14, 9, PAL.W); p.rect(2, 10, 13, 12, PAL.w); p.rect(3, 13, 12, 13, PAL.S); p.rect(3, 14, 4, 14, PAL.g); p.rect(11, 14, 12, 14, PAL.g); for (const [x, y, r] of [[4, 6, 2], [8, 5, 2], [11, 6, 1]]) p.ellipse(x - r, y - r, x + r, y + r, PAL.T); p.set(3, 5, PAL.W); p.set(7, 4, PAL.W); p.rect(12, 2, 12, 2, PAL.T); },
  thundering_gong(p){ p.rect(1, 1, 14, 2, PAL.N); p.rect(1, 1, 2, 14, PAL.n); p.rect(13, 1, 14, 14, PAL.n); p.ellipse(3, 4, 12, 13, PAL.g); p.ellipse(5, 6, 10, 11, PAL.G); p.ellipse(6, 7, 9, 10, PAL.d); p.set(5, 5, PAL.W); },
  unhelpful_map(p){ p.rect(1, 3, 14, 12, PAL.C); p.rect(5, 3, 5, 12, PAL.c); p.rect(10, 3, 10, 12, PAL.c); for (const [x, y] of [[3, 10], [4, 8], [6, 7], [8, 9], [9, 10], [7, 11], [5, 5]]) p.set(x, y, PAL.n); p.line(11, 4, 13, 6, PAL.R); p.line(13, 4, 11, 6, PAL.R); p.rect(2, 5, 3, 6, PAL.l); },
  second_breakfast(p){ p.ellipse(0, 4, 14, 13, PAL.w); p.ellipse(2, 5, 12, 12, PAL.W); p.ellipse(3, 6, 8, 11, PAL.C); p.ellipse(4, 7, 7, 9, PAL.O); p.set(5, 7, PAL.G); p.rect(9, 7, 11, 7, PAL.R); p.rect(9, 9, 12, 9, PAL.R); p.rect(9, 8, 11, 8, PAL.F); p.rect(5, 1, 5, 2, PAL.W); p.rect(9, 1, 9, 2, PAL.W); },
  borrowed_thunder(p){ cloudy(p, 5, PAL.S, PAL.s, PAL.w); p.rect(7, 8, 9, 9, PAL.Y); p.rect(6, 10, 9, 10, PAL.Y); p.rect(6, 11, 7, 12, PAL.G); p.rect(5, 13, 6, 14, PAL.G); },
  teapot_golem(p){ p.ellipse(2, 3, 11, 11, PAL.w); p.ellipse(3, 4, 7, 7, PAL.W); p.rect(5, 1, 8, 2, PAL.B); p.rect(3, 9, 10, 9, PAL.B); p.line(11, 8, 14, 4, PAL.w); p.line(11, 7, 14, 3, PAL.W); p.rect(4, 5, 5, 6, INK); p.rect(8, 5, 9, 6, INK); p.set(4, 5, PAL.R); p.set(8, 5, PAL.R); p.rect(3, 12, 5, 14, PAL.S); p.rect(8, 12, 10, 14, PAL.S); p.rect(0, 6, 1, 9, PAL.B); },
  long_nap(p){ p.rect(1, 7, 13, 13, PAL.F); p.rect(2, 7, 9, 10, PAL.W); p.rect(1, 13, 13, 13, PAL.f); p.set(1, 7, PAL.f); p.set(13, 7, PAL.f); for (const [x, y, n] of [[10, 1, 3], [6, 3, 2]]){ p.rect(x, y, x + n, y, PAL.B); p.rect(x, y + n, x + n, y + n, PAL.B); p.line(x, y + n, x + n, y, PAL.B); } },
  moonlit_garden(p){ p.ellipse(5, 0, 14, 9, PAL.G); for (let y = 0; y < 9; y++) for (let x = 7; x < 15; x++) if ((x - 12)**2 + (y - 3)**2 < 17) p.set(x, y, [0, 0, 0], 0); p.rect(4, 9, 4, 14, PAL.l); p.rect(2, 11, 3, 12, PAL.L); p.rect(5, 12, 6, 13, PAL.L); p.rect(3, 6, 5, 8, PAL.F); p.set(4, 5, PAL.F); p.set(2, 7, PAL.F); p.set(6, 7, PAL.F); p.set(4, 7, PAL.Y); p.rect(10, 12, 12, 13, PAL.P); p.set(11, 12, PAL.Y); p.rect(11, 14, 11, 14, PAL.l); },
  // the rare ones
  rewrite_ending(p){ p.rect(2, 1, 11, 14, PAL.C); for (let y = 3; y < 9; y += 2) p.rect(4, y, 9, y, PAL.n); p.line(3, 11, 9, 11, PAL.R); p.line(3, 9, 9, 13, PAL.R); p.line(9, 13, 14, 5, PAL.w); p.rect(12, 3, 14, 6, PAL.W); p.set(9, 13, PAL.p); },
  thousand_doors(p){ for (const [x, y, c, d] of [[0, 1, PAL.B, PAL.b], [9, 1, PAL.P, PAL.p], [4, 4, PAL.R, PAL.r]]){ p.rect(x, y, x + 6, y + 10, INK); p.rect(x + 1, y + 1, x + 5, y + 10, c); p.rect(x + 2, y + 2, x + 4, y + 4, d); p.rect(x + 2, y + 6, x + 4, y + 8, d); p.set(x + 5, y + 5, PAL.G); } },
  great_kettle(p){ p.ellipse(1, 5, 12, 14, PAL.g); p.ellipse(2, 6, 7, 10, PAL.G); p.rect(4, 4, 9, 5, PAL.d); p.rect(6, 2, 7, 3, PAL.R); p.line(12, 9, 15, 5, PAL.g); p.line(12, 8, 15, 4, PAL.G); p.rect(1, 12, 12, 12, PAL.d); p.line(2, 3, 5, 0, PAL.d); p.line(8, 0, 11, 3, PAL.d); p.rect(5, 0, 8, 0, PAL.d); p.rect(5, 9, 7, 11, PAL.R); p.set(15, 1, PAL.W); p.set(14, 2, PAL.w); },
  polite_request(p){ p.rect(1, 4, 14, 13, PAL.C); p.line(1, 4, 7, 9, PAL.c); p.line(14, 4, 8, 9, PAL.c); p.rect(6, 7, 9, 10, PAL.R); p.set(7, 8, PAL.F); p.rect(1, 13, 14, 13, PAL.c); p.rect(10, 1, 11, 2, PAL.F); p.rect(13, 1, 14, 2, PAL.F); p.rect(10, 2, 14, 2, PAL.F); p.rect(11, 3, 13, 3, PAL.F); },
  tower_waltz(p){ for (const [x, y, roof, s] of [[1, 3, PAL.R, 1], [9, 1, PAL.B, -1]]){ for (let k = 0; k < 9; k++) p.rect(x + 1 + (s*k >> 2), y + 12 - k, x + 4 + (s*k >> 2), y + 12 - k, k % 3 ? PAL.S : PAL.w); const u = x + 1 + (s*8 >> 2); p.rect(u - 1, y + 3, u + 4, y + 3, roof); p.rect(u, y + 2, u + 3, y + 2, roof); p.rect(u + 1, y + 1, u + 2, y + 1, roof); p.rect(u + 1, y + 6, u + 1, y + 7, PAL.Y); } p.set(7, 13, PAL.F); p.set(7, 2, PAL.G); },
  founders_song(p){ p.ellipse(1, 1, 14, 14, PAL.g); p.ellipse(2, 2, 13, 13, PAL.b); p.line(5, 4, 5, 10, PAL.G); p.line(10, 4, 10, 10, PAL.G); p.rect(5, 4, 10, 5, PAL.G); p.ellipse(3, 9, 5, 11, PAL.G); p.ellipse(8, 9, 10, 11, PAL.G); p.set(3, 9, PAL.W); p.set(8, 9, PAL.W); },
  parade(p){ p.rect(2, 1, 3, 14, PAL.N); for (let x = 4; x < 15; x++) p.rect(x, 2 + (x > 9 ? 1 : 0), x, 8 + (x > 9 ? 1 : 0), [PAL.R, PAL.Y, PAL.B][((x - 4) >> 2) % 3]); p.rect(1, 0, 4, 1, PAL.G); for (const [x, y, c] of [[6, 11, PAL.F], [9, 13, PAL.L], [12, 11, PAL.T], [14, 13, PAL.Y], [6, 14, PAL.O]]) p.set(x, y, c); },
  comet(p){ for (let k = 0; k < 8; k++){ p.line(5 + k, 10 - k, 7 + k, 8 - k - (k >> 1), k > 5 ? PAL.b : k > 2 ? PAL.B : PAL.T); p.line(3 + k, 8 - k, 6 + k, 8 - k, k > 4 ? PAL.b : PAL.B); p.line(7 + k, 11 - k, 7 + k, 13 - k, k > 4 ? PAL.b : PAL.B); } p.ellipse(1, 7, 8, 14, PAL.T); p.ellipse(2, 8, 7, 13, PAL.W); p.ellipse(4, 10, 7, 13, PAL.w); p.set(3, 9, PAL.W); },
};
export const SPELL_KEYS = Object.keys(DRAW);

const made = {};
// the picture as an 18 x 18 canvas (the drawing with an ink line round it); a spell nobody has drawn gets the spark
export function spellCanvas(key){
  const k = DRAW[key] ? key : 'spark';
  if (made[k]) return made[k];
  const p = new Pix(N, N); DRAW[k](p);
  const o = new Pix(N + 2, N + 2), on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && p.d[(y*N + x)*4 + 3] > 0;
  for (let y = 0; y < N + 2; y++) for (let x = 0; x < N + 2; x++){ const a = x - 1, b = y - 1;
    if (on(a, b)) o.set(x, y, p.get(a, b).slice(0, 3)); else if (on(a - 1, b) || on(a + 1, b) || on(a, b - 1) || on(a, b + 1)) o.set(x, y, INK); }
  const c = document.createElement('canvas'); c.width = c.height = N + 2; c.getContext('2d').putImageData(new ImageData(o.d, N + 2, N + 2), 0, 0);
  return (made[k] = c);
}
const urls = {};
export const spellIcon = key => { const k = DRAW[key] ? key : 'spark'; return urls[k] || (urls[k] = spellCanvas(k).toDataURL()); };
