// Pictures for the cards in the tower panel: a small window onto each floor's room, each shop item on
// a shelf, each spell and defense as an icon, and the band that is coming. Every one is built from
// sprites the game already has (art/atlas.json, js/roomart.js), at whole canvas pixels.
import { Layer, loadAtlas, needSheet, sprite, sheet, lights } from '../pixel.js';
import { drawRoom } from '../roomart.js';
import { stations } from './pixelfloor.js';
import { drawMinion, foeSprite, hash } from '../figures.js';
import { RAINBOW, statue } from '../decor.js';
import { spellIcon } from './spellart.js';
import { S } from './state.js';

const INK = '#120a1a', H = 44;                // the strip along a card's top, in art pixels
const dpr = () => Math.max(1, window.devicePixelRatio || 1);
const artK = () => Math.max(1, Math.round(1.5*dpr()));   // canvas pixels per art pixel, as on the scene

// which sprite stands for what. A string is one sprite; a list is [sprite, dx, dy] pieces round a middle.
const SHOP = {
  lanterns:[['dec_lantern_red', -20, -4], ['dec_lantern_gold', 0, 0], ['dec_lantern_teal', 20, -4]],
  window_boxes:[['dec_window_box', -22, 0], ['dec_window_box', 0, 0], ['dec_window_box', 22, 0]], chimes:'dec_chimes_1', topiary:'dec_topiary',
  vane_rooster:'dec_vane_rooster', vane_dragon:'dec_vane_dragon', vane_fish:'dec_vane_fish', stained_glass:'dec_stained',
  gargoyle:'dec_gargoyle_0', clock:'dec_clock', balloon:'dec_balloon', fountain:'dec_fountain_1', fern:'dec_fern',
  goose:'goose_0', duckify:'pr_duck', raincloud:'pr_cloud_0', hat:'pr_hat', bubbles:[['pr_soap_9', -14, 0], ['pr_soap_6', 6, -8], ['pr_soap_4', 16, 4], ['pr_soap_6', 26, -2]],
  stairs:[['pr_note_0_gold', -20, 2], ['pr_note_1_pink', 0, -4], ['pr_note_0_cyan', 20, 0]], snow:'pr_snow_wizard',
  frogs:[['pr_frog_gold_0', -28, 0], ['pr_frog_lime_0', 0, 0], ['pr_frog_teal_0', 28, 0]], portrait:'pr_frame',
  confetti:[['pr_spark_6_pink', -20, 0], ['pr_spark_4_gold', -4, -9], ['pr_spark_6_blue', 8, 4], ['pr_spark_4_pink', 24, -4]],
  glitter:[['pr_spark_4_gold', -20, 4], ['pr_spark_6_gold', 0, -3], ['pr_spark_4_gold', 18, 5]], forecast:'st_orrery', repaint:'carry_bucket',
  crows:[['pr_crow_0', -18, 0], ['pr_crow_1', 20, 0]], googly:[['pr_googly_0', -9, 0], ['pr_googly_3', 9, 0]], chickens:[['pr_chicken_0', -22, 0], ['pr_chicken_1', 0, 0], ['pr_chicken_2', 22, 0]],
  cushion:'pr_cushion_0', ghost:'pr_ghost_0', stick:'carry_log', scones:'app_prop_basket', seeds:'carry_pot', whetstone:'st_anvil', riddles:'carry_book',
  frog:'card_frog_0', moonlight:'st_barrel', crate:'st_crate', cat:'card_cat_0',
};
const DEFENSE = {bucket:'pr_bucket', goose_moat:'goose_1', crows:'pr_crow_0', gargoyles:'dec_gargoyle_0', bramble:'st_hedge', pillow_fort:'carry_pillow',
  mirror_porch:'st_mirror', weathervane:'dec_vane_rooster', hush_field:'st_bookshelf', soup_ladle:'card_ladle_0', choir_loft:'pr_note_0_gold', polite_dragon:'foe_dragon_0'};
const STUDY = {quills:'app_prop_quill', cauldrons:'st_cauldron', knack:'card_wand_0', teapot:'teapot', scaffolds:'scaffold', whetstones:'st_anvil',
  charms:'icon_odd', spyglass:'st_telescope', gear_swordstaff:'icon_g_swordstaff', gear_wandsword:'icon_g_wandsword', gear_broom:'icon_g_broom', gear_tea:'icon_g_tea', gear_carpet:'icon_g_carpet', gear_hat:'icon_g_hat'};

// draw a sprite by its box, middle at (cx) and standing on (foot), k canvas pixels per art pixel
function put(c, name, cx, foot, k){
  const s = sprite(name), im = s && sheet(s.s); if (!im) return;
  c.drawImage(im, s.x, s.y, s.w, s.h, Math.round(cx - s.w*k/2), Math.round(foot - s.h*k), s.w*k, s.h*k);
}
// the largest whole scale (up to max) that fits w x h art pixels into a box of canvas pixels
const fit = (w, h, bw, bh, max) => Math.max(1, Math.min(max, Math.floor(Math.min(bw/w, bh/h))));

function shelfBack(L){
  ['#17103a', '#1e1648', '#271c56', '#312462'].forEach((col, i, a) => { L.rect(0, i*10, L.w, 10, col);
    if (i) for (let y = i*10 - 2; y < i*10 + 2; y++) for (let x = y & 1; x < L.w; x += 2) L.rect(x, y, 1, 1, a[i - 1]); });
  L.rect(0, H - 6, L.w, 1, '#c8925a'); L.rect(0, H - 5, L.w, 3, '#7a4a24'); L.rect(0, H - 2, L.w, 2, '#3a2012');
  for (let x = 5; x < L.w; x += 19) L.rect(x, H - 4, 8, 1, '#5e3819');
}
// the things in the shop that the game draws by hand, not from one sprite
const SPECIAL = {
  bunting(L, m){ const cols = ['red', 'gold', 'teal', 'purple']; for (let i = 0; i < 9; i++){ const x = m - 48 + i*12, y = 9 + Math.round(12*(1 - ((i - 4)/4.6)**2)); if (i < 8) { const y2 = 9 + Math.round(12*(1 - ((i - 3)/4.6)**2)); for (let q = 0; q < 12; q++) L.rect(x + q, Math.round(y + (y2 - y)*q/12), 1, 1, '#e8dcc0'); }
    const s = sprite(`dec_pennant_${cols[i % 4]}_0`); L.x.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, x - 4, y, s.w, s.h); } },
  fairy_lights(L, m){ const B = ['#ff5a6e', '#ffd23c', '#4adf8a', '#5ab4ff', '#e07aff'], out = [];
    for (const [r, y0] of [[0, 6], [1, 18]]) for (let x = -56; x <= 56; x++){ const p = ((x + 56)/28 + r*.5) % 1, y = y0 + Math.round(4*7*p*(1 - p)); L.rect(m + x, y, 1, 1, '#2f6a48');
      if ((x + 56 + r*4) % 9 === 0){ const col = B[((x + 56)/9 | 0) % 5]; L.rect(m + x - 1, y + 1, 3, 3, INK); L.rect(m + x, y + 1, 2, 2, col); out.push({x:m + x, y:y + 2, r:7, col:[1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)), a:.55}); } }
    return out; },
  ivy(L, m){ for (let i = -3; i <= 3; i++) L.spr(`dec_ivy_${(i + 3) % 3}`, m + i*15, H - 6, {flip:!!(i & 1)}); },
  pride_flag(L, m){ L.rect(m - 24, 5, 2, 33, '#e8dcc0'); L.rect(m - 22, 5, 1, 33, INK); RAINBOW.forEach((col, i) => { for (let x = 0; x < 42; x++) L.rect(m - 21 + x, 7 + i*4 + Math.round(Math.sin(x*.28)*1.4), 1, 4, col); }); },
  moat(L, m){ for (let y = 0; y < 13; y++) L.rect(0, H - 13 + y, L.w, 1, ['#6fb4e8', '#3f7ec4', '#356fb4', '#2c5fa4', '#2c5fa4', '#25528f', '#25528f'][Math.min(6, y >> 1)]);
    for (let i = 0; i < 18; i++) L.rect((i*37) % L.w, H - 10 + (i*5) % 9, 6, 1, '#7cc0ee'); L.spr('dec_duck', m, H - 8); },
  statue(L, m){ L.x.drawImage(statue(S.tw && S.tw.look || {}), 0, 0, 60, 48, m - 30, H - 6 - 48 + 8, 60, 48); L.spr('dec_plinth', m, H + 10); },
  banner(L, m){ const s = sprite(`dec_banner_${(S.tw && S.tw.look.school) || 'trickery'}`); if (s) L.x.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, m - (s.w >> 1), 0, s.w, s.h); },
  teapot_flag(L, m){ L.rect(m - 19, 4, 1, H - 10, INK); L.rect(m - 18, 4, 2, H - 10, '#e8dcc0'); L.rect(m - 16, 4, 1, H - 10, INK); const s = sprite('dec_teapot_flag'); L.x.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, m - 15, 6, s.w, s.h); },
};

const made = new Map();
function strip(kind, key){
  const id = `${kind}:${key}:${dpr()}`; if (made.has(id)) return made.get(id);
  const k = artK(), W = 132, m = W >> 1, L = new Layer(W, H), cv = document.createElement('canvas'), c = cv.getContext('2d'); let glow = [];
  cv.width = W*k; cv.height = H*k; c.imageSmoothingEnabled = false;
  const show = () => c.drawImage(L.cv, 0, 0, W*k, H*k);
  if (kind === 'floor'){
    // the room itself, a size smaller: its wall, its window and what stands in it, with a minion at work
    const fy = 33, R = drawRoom(key, W, H, fy, hash('card:' + key));
    const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(new ImageData(R.pix.d, W, H), 0, 0); L.x.drawImage(t, 0, 0);
    const st = stations(key), used = [];
    // the most telling pieces, spread along the wall so none covers another
    const names = [...new Set(st.map(s => s.s))].slice(0, 3), at = names.length === 1 ? [m] : names.length === 2 ? [m - 26, m + 26] : [m - 40, m, m + 40];
    names.forEach((n, i) => { L.spr('st_' + n, at[i], fy + 5); used.push(at[i]);
      if (/fireplace|cauldron|bellows|stove/.test(n)) glow.push({x:at[i], y:fy - 4, r:18, col:[255, 140, 60], a:.4}); if (n === 'crystal') glow.push({x:at[i], y:fy - 8, r:18, col:[200, 150, 255], a:.45}); });
    const gap = names.length === 3 ? m + 20 : names.length === 2 ? m : m + 26, h = hash(key);
    drawMinion(L, h % 5, gap, H - 2, {frame:0, flip:!!(h & 1)});
    show(); glow = [...R.lights.map(l => ({...l, r:l.r*.8})), ...glow]; lights(c, glow, k);
  } else {
    shelfBack(L);
    const what = SHOP[key];
    if (SPECIAL[key]) glow = SPECIAL[key](L, m) || [];
    show();
    if (typeof what === 'string'){ const s = sprite(what); if (s){ const q = fit(s.w, s.h, W*k*.8, (H - 7)*k, s.h < 16 ? k*2 : k); put(c, what, W*k/2, (H - 5)*k, q); } }
    else if (what) for (const [n, dx, dy] of what){ const s = sprite(n); if (s){ const small = s.h <= 16 && what.length < 4; put(c, n, (m + dx)*k, (/lantern/.test(n) ? 34 : H - 5 + (/spark|soap|note/.test(n) ? -13 : 0) + dy)*k, k*(small && what.length < 3 ? 2 : 1)); } }
    if (key === 'lanterns') glow = [[-20, [255, 120, 60]], [0, [255, 196, 80]], [20, [80, 230, 200]]].map(([dx, col]) => ({x:m + dx, y:22, r:16, col, a:.4}));
    if (glow.length) lights(c, glow, k);
  }
  made.set(id, cv); return cv;
}
// one sprite centred in a square of size css pixels
function square(name, size){
  const px = Math.round(size*dpr()), cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = px; c.imageSmoothingEnabled = false;
  const s = sprite(name); if (!s) return cv;
  const q = fit(s.w, s.h, px*.94, px*.94, Math.round(dpr()*2.5)), w = s.w*q, h = s.h*q;
  if (w > px || h > px){ const f = Math.min(px/w, px/h); c.imageSmoothingEnabled = true; c.drawImage(sheet(s.s), s.x, s.y, s.w, s.h, (px - w*f)/2, (px - h*f)/2, w*f, h*f); }
  else put(c, name, px/2, (px + h)/2, q);
  return cv;
}
const sheetsFor = async names => { await loadAtlas(); await Promise.all(names.map(n => sprite(n)).filter(Boolean).map(s => needSheet(s.s))); };
const need = v => !v ? [] : typeof v === 'string' ? [v] : v.map(x => x[0]);

// a holder that is there from the start, so nothing moves when the picture arrives
export function cardPic(kind, key){
  const el = document.createElement('span'); el.className = `pic pic-${kind}`; el.setAttribute('aria-hidden', 'true');
  const tall = kind === 'floor' || kind === 'shop';
  if (kind === 'spell'){ const i = document.createElement('img'); i.src = spellIcon(key); i.alt = ''; i.className = 'px'; i.width = i.height = 40; el.append(i); return el; }
  const name = kind === 'defense' ? DEFENSE[key] : kind === 'study' ? STUDY[key] : kind === 'foe' ? foeSprite(key, 0, 0) : null;
  sheetsFor(tall ? need(SHOP[key]) : [name]).then(() => {
    if (tall){ const src = strip(kind, key), cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
      cv.style.width = src.width/dpr() + 'px'; cv.style.height = src.height/dpr() + 'px'; el.append(cv); }
    else { const z = kind === 'foe' ? 66 : 40, cv = square(name, z); cv.style.width = cv.style.height = z + 'px'; el.append(cv); }
  }).catch(() => {});
  return el;
}
