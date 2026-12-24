// The four seasons, by the wizards' calendar (one game day every three real hours, so a season is
// about eleven real days). Everything here is the art's: which greens the grass takes, what the
// trees wear, what drifts past in the air and how much snow lies about. dawn and dusk: how many game
// minutes later (or, below 0, earlier) the light comes and goes. field and bush: what the season lends
// a battlefield (nothing in summer, which is how battlefields are painted). hills: seen from a window.
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);

export const SEASONS = {
  winter: {name: 'Winter', icon: 'snowflake',
    dawn: 45, dusk: -120, field: '#8496c0', bush: '#8a9cc4', hills: [96, 112, 150],
    meadow: ramp('#7c8cb4', '#98a8cc', '#b6c4e0', '#d0dcf0', '#e6eefa', '#fafcff'), dry: ramp('#8e92a4', '#a8aeb8', '#bcc6ce', '#d4dce4', '#e8eef4', '#fafcff'),
    grass: '#c0d0ea', mid: '#7a90b0', near: '#a0b4d4', dirt: '#8c86a0', flowers: [], tufts: '#8a8c70',
    leaf: ['#d8e4f6', '#c4d2ea', '#dfe9f8'], trees: [['#8a7c80', 2], ['#4a7c72', 3], ['#8a7c80', 2], ['#7c7078', 2], ['#40746c', 3], ['#8a7c80', 2], ['#4a7c72', 3]], snow: 1, air: 'snow', drifts: 0},
  spring: {name: 'Spring', icon: 'blossom',
    dawn: 0, dusk: 0, field: '#417c3a', bush: '#a86a88', hills: [20, 48, 26],
    meadow: ramp('#2f6a34', '#3e8440', '#56a04a', '#74b854', '#96cc62', '#c0e07c'), dry: ramp('#5e8a3c', '#78a048', '#90b454', '#a8c662', '#c2d676', '#dce892'),
    grass: '#6cb850', mid: '#5c9c8c', near: '#5ca05c', dirt: '#a07a4c', flowers: ['#fff0a0', '#ff9ec4', '#ffffff', '#c8a0ff', '#8ec8ff'],
    leaf: ['#f0a0c0', '#8ccc58', '#fbdce8'], trees: [['#f0a0c0', 0], ['#3a7e50', 1], ['#8ccc58', 0], ['#fbd4e2', 0], ['#38786a', 1], ['#e886ac', 0], ['#78bc50', 0]], snow: 0, air: 'petals', drifts: 4},
  summer: {name: 'Summer', icon: 'sunflower',
    dawn: -60, dusk: 75, field: null, bush: null, hills: [14, 34, 22],
    meadow: ramp('#28582f', '#347038', '#458a40', '#5ba049', '#78b655', '#a0cc68'), dry: ramp('#7c7434', '#988c3c', '#b4a446', '#ccba54', '#dece68', '#f0e28a'),
    grass: '#4f9a48', mid: '#4f7f8c', near: '#3f7f58', dirt: '#b08850', flowers: ['#ffec82', '#ffa0be', '#f0f4ff', '#be96fa', '#ff7a4a'],
    leaf: ['#3f8a3c', '#3f8a3c', '#4c9640'], trees: [['#3f8a3c', 0], ['#2f6e48', 1], ['#5c9a3a', 0], ['#4a9440', 0], ['#2c6654', 1], ['#6aa840', 0], ['#3c7c34', 0]], snow: 0, air: 'motes', drifts: 1.4},
  autumn: {name: 'Autumn', icon: 'leaf',
    dawn: 0, dusk: 0, field: '#70602e', bush: '#a8562a', hills: [60, 40, 18],
    meadow: ramp('#5a5428', '#746a30', '#90803a', '#a89446', '#beaa56', '#d8c674'), dry: ramp('#7a5428', '#966a30', '#b0803a', '#c69648', '#d8ac5c', '#ecc880'),
    grass: '#a09444', mid: '#8a7078', near: '#a07a44', dirt: '#8a6440', flowers: ['#d86030', '#f0a030', '#b04040', '#f0c850'],
    leaf: ['#d86a2c', '#e8a834', '#b83c34'], trees: [['#d86a2c', 0], ['#3a6a48', 1], ['#e8a834', 0], ['#b83c34', 0], ['#34604e', 1], ['#c8803a', 0], ['#e0902c', 0]], snow: 0, air: 'leaves', drifts: 1.6},
};
// whole months, so the date and the trees agree: winter is December, January and February, and so on
export const seasonOf = month => ['winter', 'spring', 'summer', 'autumn'][Math.floor(((month + 1) % 12)/3)];
// ?season=winter on the address shows that season whatever the date, the way ?hour= does the light;
// the browser tests pin it the same way (localStorage wb.season)
const asked = (() => { let v = new URLSearchParams(location.search).get('season'); try { v ??= localStorage.getItem('wb.season'); } catch {} return SEASONS[v] ? v : null; })();
// the season of a month (0-11); no calendar yet: summer, as the art always was
export const season = month => asked || (month == null ? 'summer' : seasonOf(month));

// The turn: over a season's first days the old one gives way patch by patch, a step every three game
// hours. from: the season on its way out, k: how much of the land the new one (key) has, 1 once it is
// all done, id: names the picture, for caches. ?season=spring&turn=.4 shows a turn part way.
const TURN_DAYS = 5, STEP = 180, ORDER = ['winter', 'spring', 'summer', 'autumn'];
const askedTurn = (() => { const k = parseFloat(new URLSearchParams(location.search).get('turn')); return k > 0 && k < 1 ? k : 1; })();
export function turnOf(month, day = 28, minute = 0){
  const key = season(month), from = ORDER[(ORDER.indexOf(key) + 3) % 4];
  const steps = TURN_DAYS*1440/STEP, at = Math.floor(((day - 1)*1440 + minute)/STEP);
  const k = asked ? askedTurn : month != null && month % 3 === 2 && at < steps ? (at + 1)/(steps + 1) : 1;
  return k < 1 ? {key, from, k, id: `${from}>${key}:${k.toFixed(3)}`} : {key, from: key, k: 1, id: key};
}
// Two Big Bads bring their own season with them, for as long as they are here (by their picture's name)
const SPELLS = {endless_summer: 'summer', july_snow: 'winter'};
export function spellOf(giant){ const key = !asked && SPELLS[giant]; return key ? {key, from: key, k: 1, id: `${key}!`, spell: true} : null; }
// The festival on a date, from the server's list (clock.festivals): the entry, with nth: which of its days it
// is. ?festival=midwinter shows one whatever the date (festivalday= which day); a pinned season has none.
export function festivalOf(list, c){
  const q = new URLSearchParams(location.search), key = q.get('festival');
  if (key) { const f = (list || []).find(x => x.key === key); return f ? {...f, nth:+q.get('festivalday') || 1} : null; }
  if (asked || !c) return null;
  for (const f of list || []){ const nth = Math.round((Date.UTC(2001, c.mo, c.d) - Date.UTC(2001, f.month - 1, f.day))/864e5) + 1; if (nth >= 1 && nth <= f.days) return {...f, nth}; }
  return null;
}
// something the two seasons have in different amounts, part way through a turn
export const between = (T, f) => f(SEASONS[T.from])*(1 - T.k) + f(SEASONS[T.key])*T.k;

const hv = (x, y, s) => { let h = (x*374761393 + y*668265263 + s*1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
// when each pixel turns, 0 to 1: soft patches, spread evenly so k of the picture has turned at k
const whens = new Map();
function when(w, h, scale, wide){
  const id = `${w}x${h}:${scale}:${wide}`; let r = whens.get(id); if (r) return r;
  const v = new Float32Array(w*h), sm = t => t*t*(3 - 2*t), count = new Uint32Array(1024);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
    const X = x/scale/wide, Y = y/scale, i = Math.floor(X), j = Math.floor(Y), fx = sm(X - i), fy = sm(Y - j);
    const n = (hv(i, j, 7) + (hv(i + 1, j, 7) - hv(i, j, 7))*fx)*(1 - fy) + (hv(i, j + 1, 7) + (hv(i + 1, j + 1, 7) - hv(i, j + 1, 7))*fx)*fy;
    count[Math.floor((v[y*w + x] = Math.min(.999, n*.86 + hv(x, y, 8)*.14))*1024)]++;
  }
  const rank = new Float32Array(1024); let sum = 0; for (let i = 0; i < 1024; i++){ sum += count[i]; rank[i] = sum/v.length; }
  for (let i = 0; i < v.length; i++) v[i] = rank[Math.floor(v[i]*1024)];
  if (whens.size > 5) whens.clear();
  whens.set(id, v); return v;
}
// two pictures of the same place (RGBA data): the old one, with k of its patches taken from the new.
// wide: how much longer than tall a patch is, for ground seen from the side
export function patchwork(old, fresh, w, h, k, scale = 14, wide = 1){
  const out = new Uint8ClampedArray(old), at = when(w, h, scale, wide), A = new Uint32Array(out.buffer), B = new Uint32Array(fresh.buffer, fresh.byteOffset, w*h);
  for (let i = 0; i < at.length; i++) if (at[i] <= k) A[i] = B[i];
  return out;
}
// what the season sends past: a few flakes, petals, leaves or fireflies, never a storm. put(x, y, w, h,
// colour) draws one speck, glow(x, y, a) lights a firefly. Returns how many there are.
const SPECK = {snow: ['#ffffff', '#dfe9fa'], petals: ['#ffc4dc', '#fff0f6'], leaves: ['#e0702c', '#f0b03c', '#b84034']};
export function drift(T, W, H, t, stars, put, glow = () => {}, dense = 1){
  let n = 0;
  for (const [key, share] of T.k < 1 ? [[T.from, 1 - T.k], [T.key, T.k]] : [[T.key, 1]]){
    const air = SEASONS[key].air, snow = air === 'snow'; if (air === 'motes' && stars < .15) continue;   // fireflies wait for the dark
    const many = Math.round(W/(snow ? 5 : 13)*share*dense); n += many;
    for (let i = 0; i < many; i++){
      const r = hv(i, 1, 101);
      if (air === 'motes'){ const X = hv(i, 4, 101)*W + Math.sin(t*.5 + i)*9, Y = H - 4 - hv(i, 5, 101)*Math.min(46, H*.8) + Math.sin(t*.8 + i*2)*4, a = Math.max(0, Math.sin(t*1.4 + i*1.7)); put(X, Y, 1, 1, `rgba(240,255,150,${.4 + .6*a})`); if (i < 4) glow(X, Y, a); continue; }
      const x = ((hv(i, 2, 101)*W + t*(snow ? 2 : 6) + Math.sin(t*(.6 + r) + i)*6) % W + W) % W, y = (hv(i, 3, 101)*H*1.1 + t*(7 + r*8)) % (H + 14), big = snow ? (r > .55 ? 2 : 1) : 2;
      put(x, y, big, snow ? big : Math.sin(t*3 + i) > 0 ? 2 : 1, SPECK[air][i % SPECK[air].length]);
    }
  }
  return n;
}
