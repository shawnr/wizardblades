// What each tapped spell does on the field (js/play/pixelbattle.js calls it): every spell brings its
// own picture (js/play/spellart.js) and one of a few ways to move. A hit or a trick goes for the foe,
// a Ward rises over your side, mending rains on your side. Gear moves fly the gear itself across.
// Also the props that make an ending: what a rout leaves on the road, the tea of a standoff, and the
// legs in the door after shenanigans. Nothing here decides anything.
import { reduce } from '../art.js';
import { Pix } from '../hodge.js';
import { stamp, BOOT, HATS, LETTER, UMBRELLA } from '../facade.js';
import { spellCanvas } from './spellart.js';

export const PROP_S = 1.9;      // how long a spell's own picture stays, in seconds from the tap
const LAND = .35;               // when it gets there
const clamp = x => Math.max(0, Math.min(1, x)), ease = x => { x = clamp(x); return x*x*(3 - 2*x); };
// how a spell moves; anything not named here goes by its stat
const MOVE = {decoy_goose:'walk', stampede:'herd', teapot_golem:'stand', sudden_picnic:'drop', bathtime:'drop', thundering_gong:'ring', long_nap:'drop',
  fog:'hang', borrowed_thunder:'hang', kettle_whistle:'pour', bucket_brigade:'pour', second_breakfast:'pour', moonlit_garden:'pour', great_kettle:'pour', comet:'drop', parade:'herd', tower_waltz:'ring', founders_song:'ring', rewrite_ending:'hang', thousand_doors:'drop'};
const BY_STAT = {wisdom:'ward', mending:'pour'};
export const propMove = f => f.gear ? 'gear' : MOVE[f.key] || BY_STAT[f.stat] || 'fling';
// spells for your own side don't throw your school's bolt at the foe
export const helpsUs = f => ['ward', 'pour'].includes(propMove(f));

function pic(L, im, x, y, k, o = {}){   // centred on x, standing on y
  const X = L.x, w = im.width || im.naturalWidth; X.save(); X.imageSmoothingEnabled = false; X.globalAlpha *= o.a == null ? 1 : o.a;
  X.translate(Math.round(x), Math.round(y - w*k/2)); if (o.turn) X.rotate(o.turn); if (o.flip) X.scale(-1, 1);
  X.drawImage(im, -Math.round(w*k/2), -Math.round(w*k/2), w*k, w*k); X.restore();
}
const plus = (L, x, y, c) => { L.rect(x - 1, y - 3, 3, 7, '#12301e'); L.rect(x - 3, y - 1, 7, 3, '#12301e'); L.rect(x, y - 2, 1, 5, c); L.rect(x - 2, y, 5, 1, c); };

// f: {key, stat, gear, t0}; g: {tg (who it is for), wx, gy (your feet), W, icon(gear)}
export function castProp(P, f, g, t){
  const age = t - f.t0; if (age < 0 || age > PROP_S) return null;
  const L = P.layer, {tg, wx, gy, W} = g, move = propMove(f), q = age/LAND, after = clamp((age - LAND)/(PROP_S - LAND)), fade = 1 - ease((age - PROP_S + .35)/.35), im = f.gear ? g.icon(f.gear) : spellCanvas(f.key);
  if (!im || (im.complete === false) || !(im.width || im.naturalWidth)) return move;
  const still = reduce, hop = still ? 0 : Math.abs(Math.sin(t*9))*3, tall = tg ? (tg.big ? 66 : 26) : 40, tx = tg ? tg.x + (tg.big ? 10 : 0) : W*.35, ty = tg ? tg.y : gy;
  if (move === 'gear') for (let i = 0; i < 5; i++){       // five of them in a wedge, twice their size
    const u = clamp((age - i*.09)/.75), x = wx - 10 + (tx - 26 - wx)*u, y = gy - 30 - Math.sin(u*Math.PI)*34 + (i % 2 ? 9 : -6)*(i > 0) - (tg && tg.big ? 20*u : 0); if (u <= 0 || u >= 1) continue;
    if (!still) for (let k = 1; k < 5; k++) L.rect(x + 8 + k*5, y - 8 + (k & 1)*4, 4, 1, '#dff0ff');
    pic(L, im, x, y, 2, {turn:f.gear === 'broom' || f.gear === 'carpet' || f.gear === 'hat' ? 0 : -t*14 - i});
    P.lights.push({x, y:y - 8, r:14, col:[255, 230, 170], a:.35});
  }
  else if (move === 'walk' || move === 'herd'){          // straight along the road, through the lot of them
    const n = move === 'herd' ? 5 : 1, u = age/PROP_S;
    for (let i = 0; i < n; i++){ const x = wx - 16 + i*20 - (wx + 10 + i*20)*u, y = gy + 12 + (i % 2)*8; if (x > wx + 4) continue; pic(L, im, x, y - hop*(i % 2 ? .6 : 1), n > 1 ? 1.5 : 2, {turn:still ? 0 : Math.sin(t*9 + i)*.12});
      if (n > 1) for (let k = 0; k < 3; k++) L.rect(x + 12 + k*5, y - 1 - ((t*20 + k*3) % 6), 3, 2, '#c8b494'); }
  }
  else if (move === 'stand'){                            // a large teapot takes its place on the road
    const x = wx - 34 + (1 - ease(age/.5))*34; pic(L, im, x, gy + 6 - (age < .5 ? hop : 0), 3, {a:fade});
    for (let k = 0; k < 4; k++){ const s = (t*.9 + k/4) % 1; L.rect(x + 20 + Math.sin(s*7 + k)*3, gy - 42 - s*18, 3, 3, `rgba(240,246,255,${(1 - s)*.8*fade})`); }
  }
  else if (move === 'drop'){                             // down out of the sky and onto their heads
    const u = ease(q), y = ty - tall*.55 - (1 - u)*90; pic(L, im, tx, y + (after > 0 && after < .12 && !still ? 3 : 0), tg && tg.big ? 3 : 2, {a:fade});
    if (after > 0) for (let k = 0; k < 6; k++){ const s = (after*2.4 + k/6) % 1, z = f.key === 'long_nap'; if (z) { const X = tx - 14 + k*6, Y = y - 14 - s*20; L.rect(X, Y, 4, 1, '#cfe0ff'); L.rect(X + 2, Y + 1, 1, 1, '#cfe0ff'); L.rect(X + 1, Y + 2, 1, 1, '#cfe0ff'); L.rect(X, Y + 3, 4, 1, '#cfe0ff'); }
      else L.rect(tx - 20 + k*8, y - 6 - s*16, 2, 2, f.key === 'bathtime' ? '#bff0ff' : '#ffd84a'); }
  }
  else if (move === 'ring'){                             // one clang, felt all over the field
    const x = wx - 30, y = gy + 2; if (after > 0){ L.x.save(); L.x.strokeStyle = '#ffe27a'; L.x.lineWidth = 2; for (let k = 0; k < 3; k++){ const r = after*W*.7 - k*16; if (r > 4){ L.x.globalAlpha = (1 - after)*.8; L.x.beginPath(); L.x.ellipse(x, y - 20, r, r*.45, 0, 0, 7); L.x.stroke(); } } L.x.restore(); }
    pic(L, im, x + (after > 0 && after < .5 && !still ? Math.round(Math.sin(t*50)*2) : 0), y, 2, {a:fade}); P.lights.push({x, y:y - 20, r:26, col:[255, 226, 122], a:.5*fade});
  }
  else if (move === 'hang'){                             // over their heads, and it stays there
    const y = ty - tall - 12, x = tx + (1 - ease(q))*50; for (const [dx, k, a] of [[-20, 1.5, .75], [20, 1.5, .75], [0, 2, 1]]) pic(L, im, x + dx + (still ? 0 : Math.sin(t*1.6 + dx)*2), y + Math.abs(dx)*.2, k, {a:a*fade});
    if (f.key === 'fog' && after > 0) for (let k = 0; k < 7; k++) L.rect(tx - 34 + ((k*17 + t*12) % 60), ty - tall*(.2 + k*.11), 16, 2, `rgba(214,222,240,${.6*fade})`);
    if (f.key === 'borrowed_thunder' && after > 0 && after < .3){ let bx = tx; for (let k = 0; k < tall; k += 4){ bx += (k*7 % 9) - 4; L.rect(bx - 1, y + k, 4, 4, '#ffe27a'); L.rect(bx, y + k, 1, 4, '#ffffff'); } P.lights.push({x:tx, y:ty - tall/2, r:50, col:[255, 240, 170], a:.8}); }
  }
  else if (move === 'ward'){                             // a dome over you and your door
    const r = 46*ease(q), cx = wx + 10, a = fade*(.75 + (still ? 0 : .25*Math.sin(t*8)));
    for (let i = 0; i <= 44; i++){ const b = Math.PI*(1 + i/44), x = cx + Math.cos(b)*r*1.15, y = gy + 8 + Math.sin(b)*r*1.35; L.x.globalAlpha = a; L.rect(x - 1, y - 1, 3, 3, i % 3 ? '#6aa8ff' : '#dff0ff'); L.x.globalAlpha = 1; }
    L.x.save(); L.x.globalAlpha = .16*fade; L.x.fillStyle = '#8ab8ff'; L.x.beginPath(); L.x.ellipse(cx, gy + 8, r*1.15, r*1.35, 0, Math.PI, 0); L.x.fill(); L.x.restore();
    pic(L, im, cx - 2, gy - 52 - (still ? 0 : Math.sin(t*3)*2), 2, {a:fade}); P.lights.push({x:cx, y:gy - 26, r:54, col:[130, 180, 255], a:.4*fade});
  }
  else if (move === 'pour'){                             // something good, coming down on your side
    const cx = wx + 14, y = gy - 58; pic(L, im, cx, y - (1 - ease(q))*30, 2, {a:fade, turn:still || !after ? 0 : Math.sin(t*5)*.18});
    if (after > 0) for (let k = 0; k < 7; k++){ const s = (after*2 + k/7) % 1; plus(L, cx - 27 + k*9, y + 6 + s*46, k % 2 ? '#8aff9a' : '#ffe08a'); }
    P.lights.push({x:cx, y:gy - 24, r:46, col:[150, 255, 170], a:.35*fade});
  }
  else {                                                 // flung: over it goes, and it bounces off them
    const u = Math.min(1, q), up = after > 0 ? Math.sin(Math.min(1, after*2)*Math.PI)*24 : Math.sin(u*Math.PI)*28, x = after > 0 ? tx - after*46 : wx - 10 + (tx - wx + 10)*u;
    pic(L, im, x, ty - tall*(after > 0 ? .5*(1 - after) : .5) - up + 8, 2, {turn:still ? 0 : -t*(after > 0 ? 7 : 12), a:fade});
  }
  return move;
}

// ---------------------------------------------------------------- endings
const ends = {};
function endArt(key){
  if (ends[key]) return ends[key];
  const p = new Pix(24, 18), c = document.createElement('canvas'); c.width = 24; c.height = 18;
  if (key === 'pot'){ const K = [14, 8, 22]; p.ellipse(5, 4, 17, 15, K); p.ellipse(6, 5, 16, 14, [214, 92, 120]); p.ellipse(7, 6, 11, 10, [255, 170, 190]); p.rect(8, 2, 14, 4, K); p.rect(9, 3, 13, 3, [255, 220, 90]); p.line(17, 9, 21, 5, K); p.line(17, 10, 21, 6, [214, 92, 120]); p.line(17, 11, 21, 7, K); p.rect(2, 7, 4, 7, K); p.rect(2, 7, 2, 12, K); p.rect(2, 12, 5, 12, K); p.rect(7, 15, 15, 16, K); }
  else if (key === 'cup'){ const K = [14, 8, 22]; p.rect(6, 9, 14, 15, K); p.rect(7, 10, 13, 13, [250, 246, 236]); p.rect(8, 14, 12, 14, [220, 210, 200]); p.rect(7, 10, 13, 10, [160, 92, 44]); p.rect(15, 11, 16, 13, K); p.rect(4, 16, 16, 16, K); }
  else if (key === 'legs'){ const K = [14, 8, 22]; for (const x of [2, 11]){ p.rect(x, 6, x + 5, 17, K); p.rect(x + 1, 7, x + 4, 17, x === 2 ? [226, 66, 60] : [84, 140, 232]); for (let y = 9; y < 17; y += 4) p.rect(x + 1, y, x + 4, y + 1, [255, 255, 255]); p.rect(x - 1, 2, x + 7, 6, K); p.rect(x, 3, x + 6, 5, [92, 52, 34]); p.rect(x, 3, x + 2, 3, [154, 98, 52]); } }
  else stamp(p, 4, 18 - {boot:9, hats:8, letter:6, umbrella:16}[key], {boot:BOOT, hats:HATS, letter:LETTER, umbrella:UMBRELLA}[key]);
  c.getContext('2d').putImageData(new ImageData(p.d, 24, 18), 0, 0);
  return (ends[key] = c);
}
const put = (L, key, x, y, a = 1) => { L.x.save(); L.x.globalAlpha = a; L.x.drawImage(endArt(key), Math.round(x - 12), Math.round(y - 17)); L.x.restore(); };
// e runs 0 to 1 through the last quarter of a replay. door: {x, y} your front door; windows: the tower's, on screen
export function drawEnding(P, outcome, e, g, t){
  const L = P.layer, {W, gy, wx, door, windows, seed} = g, out = {props:0, tea:0, legs:0};
  if (outcome === 'rout'){           // they left in such a hurry
    const kit = ['boot', 'hats', 'letter', 'umbrella']; for (let i = 0; i < 3; i++) if (e > .2 + i*.14){ const fall = clamp((e - .2 - i*.14)/.12); put(L, kit[(seed + i) % 4], W*(.42 - i*.13), gy + 6 + (i % 2)*9 - (reduce ? 0 : Math.sin(fall*Math.PI)*16)); out.props++; }
  } else if (outcome === 'standoff' && e > .25){      // somebody puts the kettle on
    const x = (g.near + wx)/2 - 6, a = ease((e - .25)/.15);
    L.x.globalAlpha = a; for (let j = 0; j < 9; j++) for (let i = -26; i < 26; i++) L.rect(x + i + (4 - j), gy + 5 + j, 1, 1, ((i >> 2) + (j >> 1)) & 1 ? '#f4ead0' : '#d2584c'); L.x.globalAlpha = 1;
    put(L, 'pot', x, gy + 11, a); put(L, 'cup', x - 20, gy + 13, a); put(L, 'cup', x + 18, gy + 13, a); out.tea = 1;
    for (let k = 0; k < 4; k++){ const s = (t*.6 + k/4) % 1; L.rect(x + 9 + Math.sin(s*6 + k)*2, gy - 6 - s*16, 2, 2, `rgba(240,244,255,${(1 - s)*.8*a})`); }
  } else if (outcome === 'shenanigans' && e > .35 && door){      // too many at once, and the lights upstairs go mad
    const kick = reduce ? 0 : Math.round(Math.sin(t*12)*2); put(L, 'legs', door.x - 4, door.y - 1 + kick, 1); put(L, 'legs', door.x + 9, door.y - 5 - kick, 1); out.legs = 2;
    windows.forEach((w, i) => { if (reduce || (Math.floor(t*7) + i) % windows.length < 2) P.lights.push({x:w.x, y:w.y, r:22, col:i % 2 ? [255, 120, 200] : [255, 236, 120], a:.8}); });
  }
  return out;
}
// how high your side jumps for joy, in art pixels
export const cheer = (outcome, e, t, i = 0) => outcome === 'rout' && e > .3 && !reduce ? Math.round(Math.abs(Math.sin(t*6 + i*1.3))*7) : 0;
