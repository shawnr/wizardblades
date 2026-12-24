// Day and night by the game clock (one game day every few real hours, see wb.rules().clock).
// light(m) turns a game minute (0-1439, past game midnight) into how the scenes look then: the
// sky's colour bands, a colour the land and towers are multiplied by, how strongly lit windows
// glow, how many stars show, and where the sun and moon are. Night runs from late evening to
// dawn, day from mid morning to late afternoon, with a pink dawn and an orange dusk between.
// Nothing here prints a number, so these hours are the art's, not the game's rules.

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// the sky's bands, top to horizon, and what it lends everything under it
const LOOKS = {
  night: {sky:['#0a0826', '#110d36', '#1a1448', '#251a58', '#33205f'], tint:'#9a9ed8', glow:1.25, stars:1, vignette:.55, bloom:.45},
  dawn:  {sky:['#2c2a66', '#54407e', '#9a5c88', '#e08a80', '#f6bc8c'], tint:'#f0c8cc', glow:.6, stars:.25, vignette:.45, bloom:.25},
  day:   {sky:['#3a78cc', '#4a88d6', '#62a0e0', '#82b8e8', '#aad0f0'], tint:'#ffffff', glow:.25, stars:0, vignette:.3, bloom:.12},
  dusk:  {sky:['#221e58', '#46307a', '#8a3e72', '#d0645a', '#f2964e'], tint:'#f4b8a0', glow:.75, stars:.2, vignette:.45, bloom:.3},
};
for (const L of Object.values(LOOKS)){ L.sky = L.sky.map(hex); L.tint = hex(L.tint); }
// [game minute, look]: in between two marks the looks blend
const MARKS = [[0, 'night'], [300, 'night'], [390, 'dawn'], [480, 'day'], [1050, 'day'], [1140, 'dusk'], [1230, 'night'], [1440, 'night']];
export const PHASES = Object.keys(LOOKS);

const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v)*k));
const lerp = (a, b, k) => a + (b - a)*k;

// dawn, dusk: how many minutes later the season brings each (js/seasons.js); short winter days, long summer ones
export function light(m, dawn = 0, dusk = 0){
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  const at = i => MARKS[i][0] + (i === 0 || i === MARKS.length - 1 ? 0 : MARKS[i][0] < 720 ? dawn : dusk);
  let i = 0; while (i < MARKS.length - 2 && at(i + 1) <= m) i++;
  const m0 = at(i), a = MARKS[i][1], m1 = at(i + 1), b = MARKS[i + 1][1], k = m1 > m0 ? (m - m0)/(m1 - m0) : 0;
  const A = LOOKS[a], B = LOOKS[b];
  // the phase it is closest to, for words and tests
  const phase = k < .5 ? a : b;
  // the sun is up from 6 am to 6 pm (give or take the season), the moon the rest; each crosses the sky in an arc
  const up = 360 + dawn, down = 1080 + dusk, sunK = (m - up)/(down - up), moonK = ((m - down + 1440) % 1440)/(1440 - down + up);
  return {m, phase, sky:A.sky.map((c, j) => mix(c, B.sky[j], k)), tint:mix(A.tint, B.tint, k),
    glow:lerp(A.glow, B.glow, k), stars:lerp(A.stars, B.stars, k), vignette:lerp(A.vignette, B.vignette, k), bloom:lerp(A.bloom, B.bloom, k),
    sun:sunK >= 0 && sunK <= 1 ? sunK : null, moon:moonK >= 0 && moonK <= 1 ? moonK : null};
}
// a step of the day for cache keys: the sky is repainted every ten game minutes, not every frame
export const step = m => Math.floor(m/10);
export const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
