// The ground a battle is fought on (js/play/pixelbattle.js draws the sky first): sharp mountains
// lit from the moon's side, a wood along the horizon with a neighbour's tower or two in it, folded
// meadows, the road to your door that the whole fight stands on, and a near bank of long grass,
// flowers, toadstools and fence at your feet. Everything is drawn once into a Pix or a static layer.
import { Pix, q, hsramp } from '../hodge.js';

const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
const rand = seed => { let s = seed >>> 0 || 1; return () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296; };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v)*k));
// a jagged ridge: peaks every step px with straight sides, and smaller ones on top
const ridge = (x, step, s) => { const i = Math.floor(x/step), f = x/step - i, a = hv(i, 0, s), b = hv(i + 1, 0, s); return a + (b - a)*f; };
// what grows in front, by the sky it grows under
const GROWS = {night:['#ffe07a', '#ff9ac8', '#bfe0ff'], wild:['#ffc84a', '#f078d8', '#7affe0'], curse:['#c890ff', '#8affc0', '#e8c8ff'], carnival:['#ff6a8a', '#ffd84a', '#6ad4ff'],
  feast:['#ffb04a', '#fff0b0', '#ff7a4a'], season:['#fff0c0', '#ffc84a', '#ff9a5a'], dragon:['#ffb060', '#ffe08a', '#ff7a5a'], horde:['#e8a060', '#ffe08a', '#d86a5a'],
  deluge:['#9ad8ff', '#e0f0ff', '#8aa0ff'], slumber:['#c8c8ff', '#ffe8a8', '#a0b8ff'], rift:['#d890ff', '#80f0ff', '#ff9ae0'], blight:['#d8d070', '#c89a5a', '#a8b060']};

// one leafy lobe after another, back to front, lit from the upper left
function leafy(p, x, y, r, R, seed, n = 7){
  const lobes = [[0, 0, 1]];
  for (let i = 0; i < n; i++){ const a = i/n*6.283 + hv(i, seed, 3), d = r*.62; lobes.push([Math.cos(a)*d, Math.sin(a)*d*.8, .52 + hv(i, seed, 4)*.18]); }
  const inside = (X, Y) => lobes.some(([lx, ly, k]) => (X - lx)**2 + (Y - ly)**2 < (r*k)**2);
  for (let Y = Math.floor(-r*1.4); Y <= r*1.3; Y++) for (let X = Math.floor(-r*1.4); X <= r*1.4; X++){
    if (!inside(X, Y)) continue;
    const edge = !inside(X + 1, Y) || !inside(X, Y + 1) || !inside(X - 1, Y) || !inside(X, Y - 1);
    let v = .5 - (X*.5 + Y*.75)/r*.36;
    for (const [lx, ly, k] of lobes) if ((X - lx)**2 + (Y - ly)**2 < (r*k)**2) v = Math.max(v - .04, .5 - ((X - lx)*.6 + (Y - ly)*.8)/(r*k)*.34 - Y/r*.12);
    p.set(x + X, y + Y, edge && v < .62 ? R[0] : q(R, v, X + x, Y + y, .5));
  }
}
function pine(p, x, y, h, R){
  for (let j = 0; j < h; j++){
    const tier = (j % 5)/5, w = (j/h)*h*.3*(.62 + tier*.5) + .6, Y = y - h + j;
    for (let i = Math.ceil(-w); i <= w; i++) p.set(x + i, Y, Math.abs(i) > w - 1 && i > 0 ? R[0] : q(R, .62 - i/w*.3 - tier*.22, x + i, Y, .4));
  }
  p.rect(x, y, x, y + 1, R[0]);
}
// a neighbour's tower, far off, with a window lit: somebody is up
function farTower(p, x, y, R, roof, seed){
  let w = 4, top = y;
  for (let f = 0; f < 4; f++){
    const h = 6 + Math.floor(hv(f, seed, 1)*3), dx = Math.round((hv(f, seed, 2) - .5)*3); w = 3 + Math.floor(hv(f, seed, 5)*2);
    for (let Y = top - h; Y < top; Y++) for (let X = -w; X <= w; X++) p.set(x + dx + X, Y, X === w || Y === top - 1 ? R[0] : X < -w + 2 ? R[3] : R[2]);
    if (hv(f, seed, 6) > .3){ p.rect(x + dx - 1, top - h + 2, x + dx, top - h + 3, [255, 214, 120]); }
    top -= h;
  }
  for (let j = 0; j < 8; j++) for (let X = -j*.7 - .5; X <= j*.7 + .5; X++) p.set(x + X, top - 8 + j, X > j*.3 ? roof[1] : roof[3]);
}

export function scenery(p, W, H, horizon, gy, sky, {FAR, NEAR, GR, DIRT, ROCK, moon, mx, BUSH}){
  const R = rand(29), haze = mix(FAR[2], NEAR[3], .4);
  // clouds lying low behind the peaks, lit along the top by the moon
  if (moon) for (let i = 0; i < 4 + W/120; i++){
    const cx = hv(i, 1, 40)*W, cy = horizon*(.5 + hv(i, 2, 40)*.3), rw = 18 + hv(i, 3, 40)*26;
    for (let y = -5; y <= 3; y++) for (let x = -rw; x <= rw; x++){
      const top = -5*Math.sqrt(Math.max(0, 1 - (x/rw)**2))*(.6 + .4*Math.sin(x/5 + i)); if (y < top || y > 2*(1 - Math.abs(x)/rw)) continue;
      const X = Math.round(cx + x), Y = Math.round(cy + y); if (X < 0 || X >= W) continue;
      const base = p.get(X, Y); p.set(X, Y, mix(base, [150, 140, 214], y - top < 1.2 ? .55 : .22));
    }
  }
  // a storm brings its own ceiling: banks of cloud, back to front, each puff lit on top
  if (sky === 'tempest' || sky === 'deluge'){
    const C = hsramp(sky === 'deluge' ? '#34507e' : '#4c5272', 6);
    for (let row = 0; row < 3; row++) for (let x = -10; x < W + 14; x += 13 - row*2){
      const r = 11 + Math.floor(hv(x, row, 50)*9) - row, y = Math.round(horizon*(.46 - row*.17) + Math.sin(x/37 + row*2)*6 - r*.4);
      p.fill(x - r - 6, y - r, x + r + 7, y + 3, (X, Y) => { const u = (X - x)/(r*1.35), v = (Y - y)/r; if (u*u + v*v > 1) return null; return q(C, .2 + row*.05 - v*.42 - u*.12 + (u*u + v*v > .8 && v < -.3 ? .14 : 0), X, Y, .5); });
      if (row === 2) p.fill(x - r, 0, x + r, y - 3, (X, Y) => q(C, .18, X, Y, .5));
    }
  }
  // two ranges of mountains. A peak has a lit side and a dark side, and the snow follows both
  const snow = [mix(FAR[1], [150, 150, 206], .6), [238, 236, 252]];
  const range = (step, base, tall, s, C, snowy) => {
    for (let x = 0; x < W; x++){
      const f = X => base - tall*ridge(X, step, s) - tall*.22*ridge(X, step*.31, s + 1) - 2*ridge(X, 5, s + 2);
      const top = Math.round(f(x)), up = ridge(x + 1, step, s) > ridge(x - 1, step, s);
      for (let y = top; y < H && y < base + 14; y++){
        const d = y - top, lit = up !== (hv(Math.floor((x + d*.8)/7), Math.floor(d/9), s + 6) > .82);
        let c = q(C, (lit ? .74 : .3) - d/90, x, y, .35);
        if (snowy && top < base - tall*.55 && d < (base - tall*.55 - top)*.8 + 3*ridge(x, 4, s + 3)) c = snow[lit ? 1 : 0];
        if (d === 0) c = snowy && top < base - tall*.55 ? snow[1] : C[4];
        p.set(x, y, mix(c, haze, Math.max(0, Math.min(.55, 1 - (base + 8 - y)/26))));
      }
    }
  };
  range(38, horizon + 2, 52, 7, FAR, sky !== 'horde' && sky !== 'dragon');
  range(27, horizon + 5, 24, 17, NEAR.map(c => mix(c, FAR[2], .3)), false);
  // the meadow: folds of ground, each with a lit crest and its own shade, up close to dark
  const folds = [[horizon + 5, 3, 41], [horizon + (gy - horizon)*.34, 5, 57], [horizon + (gy - horizon)*.7, 5, 73]];
  const crest = (k, x) => Math.round(folds[k][0] + folds[k][1]*Math.sin(x/folds[k][2] + k*2.1) + folds[k][1]*.4*Math.sin(x/17 + k));
  // the wood along the horizon, back row first; your neighbours live in it
  const woodA = NEAR.map((c, i) => mix(mix(c, GR[i], .35), haze, .25)), woodB = GR.map((c, i) => mix(c, NEAR[Math.max(0, i - 1)], .5));
  for (let x = 0; x < W; x += 5) pine(p, x + Math.round(hv(x, 0, 2)*4), crest(0, x) + 3, 11 + Math.floor(hv(x, 1, 2)*13), woodA);
  const roofs = [hsramp('#7a4a9a'), hsramp('#9a4a3a'), hsramp('#3a7a8a')];
  for (let i = 0; i < Math.max(2, W/170); i++) farTower(p, Math.round(W*(.1 + i/Math.max(2, W/170)*.92 + hv(i, 0, 9)*.05)), crest(0, 0) + 4, NEAR.map(c => mix(c, [120, 100, 150], .35)), roofs[i % 3], i + 3);
  for (let k = 0; k < 3; k++) for (let x = 0; x < W; x++){
    const top = crest(k, x), slope = crest(k, x + 2) - crest(k, x - 2);
    for (let y = top; y < H; y++){
      const d = y - top, deep = (y - horizon)/(H - horizon);
      let v = .74 - k*.05 - deep*.34 + (slope < 0 ? .05 : -.05) - Math.min(.2, d/70) + (d === 0 ? .25 : 0);
      let c = q(GR, v, x, y, .34);
      p.set(x, y, k === 0 ? mix(c, haze, Math.max(0, .34 - d/40)) : c);
    }
  }
  // bushes and round trees standing on the folds, with their own shadows
  for (let k = 0; k < 2; k++) for (let i = 0; i < W/(k ? 40 : 22); i++){
    const x = Math.floor(R()*W), y = crest(k, x) + 2 + Math.floor(R()*4), r = (k ? 6 : 4) + Math.floor(R()*4), tree = R() > .45;
    p.fill(x - r, y, x + r + 5, y + 3, (X, Y) => { const g = p.get(X, Y); return Math.abs(X - x - 2) < r + 1 - (Y - y) ? mix(g, GR[0], .55) : null; });
    if (tree){ p.rect(x - 1, y - r, x, y, [70, 44, 34]); leafy(p, x, y - r - Math.round(r*.7), r, BUSH || (k ? GR : woodB), i + k*50); }
    else leafy(p, x, y - 2, Math.max(3, r - 3), k ? GR : woodB, i + k*50, 5);
  }
  // the road: the fight stands on it from one side to the other, and it climbs to your door
  const mid = x => gy + 9 + 2.5*Math.sin(x/29), half = x => 14 + 1.5*Math.sin(x/13) + 1.2*Math.sin(x/5);
  for (let x = 0; x < W; x++){
    const m = mid(x), h = half(x);
    for (let y = Math.floor(m - h); y <= m + h + 1; y++){
      const e = Math.min(y - (m - h), m + h - y), t = (y - m)/h;
      let c = q(DIRT, .74 - (t + 1)*.12, x, y, .4);
      if (e < 1.2) c = y < m ? DIRT[0] : GR[4];                              // the bank's shade above, a lit lip of grass below
      else if (Math.abs(t + .42) < .09 || Math.abs(t - .42) < .1) c = q(DIRT, .36, x, y, .4);   // cart ruts
      else if (hv(x >> 1, y, 21) < .02) c = DIRT[3];
      p.set(x, y, c);
    }
  }
  for (let i = 0; i < W/11; i++){     // cobbles and pebbles
    const x = Math.floor(R()*W), up = R() > .5, y = Math.round(mid(x) + (up ? -1 : 1)*(half(x) - 1 - R()*3)), r = 1 + Math.floor(R()*2.4);
    p.ellipse(x - r - 1, y - r + 1, x + r + 1, y + 1, ROCK[0]); p.ellipse(x - r, y - r, x + r - 1, y, ROCK[2]); p.rect(x - r + 1, y - r, x, y - r, ROCK[3]);
  }
  // tufts of grass, thicker and taller the nearer they are
  for (let i = 0; i < W*(H - horizon)/150; i++){
    const x = Math.floor(R()*W), y = Math.floor(horizon + 14 + R()*(H - horizon - 14)); if (Math.abs(y - mid(x)) < half(x) + 2) continue;
    const s = 1 + Math.floor((y - horizon)/(H - horizon)*3), c = GR[R() > .5 ? 4 : 3], k = GR[1];
    p.line(x, y, x, y - s, c); p.line(x - 1, y, x - 1 - (s >> 1), y - s + 1, c); p.line(x + 1, y, x + 1 + (s >> 1), y - s + 1, k);
  }
  if (sky === 'deluge' || sky === 'tempest'){      // puddles in the ruts that hold the sky
    const PU = hsramp(sky === 'deluge' ? '#5a8ac8' : '#6a7a98', 5);
    for (let i = 0; i < W/30; i++){
      const x = Math.floor(R()*W), y = Math.round(mid(x) + (R() - .5)*16), rx = 7 + Math.floor(R()*9);
      p.ellipse(x - rx, y - 2, x + rx, y + 2, DIRT[0]); p.ellipse(x - rx + 1, y - 2, x + rx - 1, y + 1, PU[2]); p.line(x - rx + 4, y - 1, x, y - 1, PU[4]); p.set(x + 3, y, PU[3]);
    }
  }
}

// the near bank, drawn after the tower: long grass, flowers, toadstools, a leaning fence and a signpost
export function front(L, W, H, gy, sky, field, door, snowy = false){
  const p = new Pix(W, H), R = rand(71), GR = hsramp(field), DK = GR.map(c => mix(c, [10, 14, 40], .16)), WOOD = hsramp('#7a5234'), F = (snowy ? ['#f4f8ff', '#d4e2f6', '#ffffff'] : GROWS[sky] || GROWS.night).map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const bank = (y0, C, seed, tall) => {
    const top = x => Math.round(y0 + 4*Math.sin(x/33 + seed) + 2*Math.sin(x/11 + seed));
    for (let x = 0; x < W; x++){ const t = top(x); for (let y = t; y < H; y++) p.set(x, y, q(C, .66 - (y - t)/54, x, y, .45)); }
    for (let x = -2; x < W + 2; x++){   // blades of grass along the crest, leaning this way and that
      const h = 2 + Math.floor(hv(x, seed, 1)**2*tall), lean = (hv(x, seed, 2) - .5)*h*.7, t = top(x) + 1, c = C[2 + Math.floor(hv(x, seed, 3)*2.99)];
      for (let j = 0; j <= h; j++) p.set(Math.round(x + lean*(j/h)**2), t - j, j === h ? C[4] : c);
    }
    return top;
  };
  const flower = (x, y, h, c) => { p.line(x, y, x, y - h, GR[1]); p.set(x + 1, y - (h >> 1), GR[3]); p.set(x - 1, y - h, c); p.set(x + 1, y - h, c); p.set(x, y - h - 1, c); p.set(x, y - h + 1, mix(c, [40, 10, 60], .3)); p.set(x, y - h, [255, 250, 210]); };
  const shroom = (x, y, r, col) => {
    const C = hsramp(col), S = hsramp('#d8c8b0'); p.rect(x - 1, y - r, x + 1, y, S[3]); p.rect(x + 1, y - r, x + 1, y, S[1]);
    for (let Y = -r; Y <= 1; Y++) for (let X = -r - 1; X <= r + 1; X++) if ((X/(r + 1.2))**2 + (Y/(r + .4))**2 <= 1) p.set(x + X, y - r + Y, Y === 1 ? C[0] : q(C, .66 - X/r*.25 - Y/r*.25, x + X, y + Y, .3));
    p.set(x - (r >> 1), y - r - (r >> 1), [255, 246, 226]); p.set(x + (r >> 1), y - r - 1, [255, 246, 226]); if (r > 3) p.rect(x - 1, y - r*2 + 1, x, y - r*2 + 2, [255, 246, 226]);
  };
  // your doorstep: worn flags from the door down to the road, and grass grown up round the walls
  const FL = hsramp('#7c7288'), DT = hsramp('#7a5a3a', 4);
  for (let y = gy - 14; y < gy - 3; y++) for (let x = door - 15 - Math.round((y - gy + 14)*.6); x < door + 15 + Math.round((y - gy + 14)*.6); x++){
    const row = Math.floor((y - gy + 14)/4), gap = (x + row*5 + 900) % 11 === 0 || (y - gy + 14) % 4 === 3; p.set(x, y, gap ? DT[0] : q(FL, .66 - ((y - gy + 14) % 4)*.09 + (hv(Math.floor((x + row*5)/11), row, 31) - .5)*.2, x, y, .3)); }
  for (let x = door - 46; x < door + 46; x++) if (Math.abs(x - door) > 14){ const h = 1 + Math.floor(hv(x, 5, 32)**2*6); for (let j = -3; j <= h; j++) p.set(x + (j > 3 ? (x & 1) : 0), gy - 14 - j, j === h ? GR[4] : GR[2 + (x & 1)]); }
  const y1 = gy + 39, t1 = bank(y1, GR, 1, 7);
  // the fence nobody has mended
  for (let i = 0, x = Math.round(W*.04); x < W*.5; x += 17, i++){
    const y = t1(x) + 5, tilt = Math.round((hv(i, 0, 77) - .5)*3), h = 14 + Math.floor(hv(i, 1, 77)*4);
    if (i && i % 4 !== 3) for (const d of [5, 10]){ p.line(x - 17, y - d, x, y - d + tilt, WOOD[3]); p.line(x - 17, y - d + 1, x, y - d + 1 + tilt, WOOD[1]); }
    for (let j = 0; j < h; j++){ const X = x + Math.round(tilt*j/h); p.set(X, y - j, WOOD[4]); p.set(X + 1, y - j, WOOD[2]); p.set(X + 2, y - j, WOOD[0]); }
    p.set(x + tilt + 1, y - h, WOOD[4]);
  }
  for (let i = 0; i < W/13; i++){ const x = Math.floor(R()*W), y = t1(x) + 3 + Math.floor(R()*16); flower(x, y, 3 + Math.floor(R()*4), F[i % 3]); }
  if (!snowy) for (let i = 0; i < W/70; i++){ const x = Math.floor(W*.55 + R()*W*.4), y = t1(x) + 5 + Math.floor(R()*9); shroom(x, y, 4 + Math.floor(R()*3), sky === 'curse' || sky === 'rift' ? '#8a4ad0' : '#d8483a'); shroom(x + 9, y + 3, 3, sky === 'curse' || sky === 'rift' ? '#4ab0c0' : '#e08a3a'); }
  const t2 = bank(gy + 68, GR.map(c => mix(c, [255, 250, 190], .05)), 4, 12);
  for (let i = 0; i < W/19; i++){ const x = Math.floor(R()*W); leafy(p, x, t2(x) + 4, 5 + Math.floor(R()*5), GR.map(c => mix(c, [190, 240, 150], .14)), i + 90, 6); }
  for (let i = 0; i < W/15; i++){ const x = Math.floor(R()*W), y = t2(x) + 4 + Math.floor(R()*14); flower(x, y, 5 + Math.floor(R()*5), F[(i + 1) % 3]); }
  bank(gy + 102, DK, 8, 15);
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(p.d, W, H), 0, 0);
  L.x.drawImage(c, 0, 0);
}
