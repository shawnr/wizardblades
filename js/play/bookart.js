// Pictures for the Tomes of History, drawn from the game's own pixel art: three cover styles, a portrait
// of each apprentice for the cast page, and room scenes for the chapters. No model is asked for any of it.
import { Layer, loadAtlas } from '../pixel.js';
import { drawWizard, drawApprentice, apprenticeLook, hash, LIGHT, wizardLook } from '../figures.js';
import { drawRoom } from '../roomart.js';
import { KINDS } from '../towerart.js';
import { light } from '../daylight.js';
import { stations } from './pixelfloor.js';
import { towerPicture } from './pixeltower.js';

export const COVERS = {tower:'The tower', wizard:'The wizard', both:'The wizard before the tower'};
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const PROP = {kitchen:'ladle', library:'book', garden:'watering', observatory:'telescope', forge:'hammer', scriptorium:'quill', workshop:'hammer',
  tearoom:'cup', alchemy:'pot', menagerie:'basket', owlery:'basket', maze:'watering', lostfound:'basket', pantry:'ladle', gallery:'quill'};

// the art sheets, once; false if they will not load (the book then has no pictures)
let atlas = null;
export const ready = () => atlas || (atlas = loadAtlas().then(() => true, () => false));

function canvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return {c, x}; }
// a layer scaled up k times, every art pixel a crisp square (e-readers smooth pictures; big squares stay sharp)
function up(L, k){ const {c, x} = canvas(L.w*k, L.h*k); x.drawImage(L.cv, 0, 0, L.w*k, L.h*k); return c; }
export async function bytes(c, type = 'image/png', q){
  const b = await new Promise(ok => c.toBlob(ok, type, q));
  return b ? new Uint8Array(await b.arrayBuffer()) : null;
}

// one apprentice, standing in a lit doorway of their floor's colour
export function portrait(name, kind = 'hearth'){
  const L = new Layer(36, 44), K = KINDS[kind] || KINDS.hearth, h = hash(name);
  L.rect(0, 0, 36, 44, K.wall || '#3a2140');
  const X = L.x, g = X.createRadialGradient(18, 22, 2, 18, 22, 22);
  g.addColorStop(0, rgba(hexRgb(K.warm || '#ffb060'), .55)); g.addColorStop(1, 'rgba(0,0,0,0)');
  X.fillStyle = g; X.fillRect(0, 0, 36, 44);
  L.rect(0, 38, 36, 6, '#2a1c24');
  drawApprentice(L, apprenticeLook(name), h % 2 === 1 ? 21 : 15, 40, {prop:PROP[kind] || null, flip:h % 2 === 1});
  // a plain wooden frame
  for (const [x, y, w, hh] of [[0, 0, 36, 2], [0, 42, 36, 2], [0, 0, 2, 44], [34, 0, 2, 44]]) L.rect(x, y, w, hh, '#7a5230');
  return up(L, 6);
}
function hexRgb(h){ const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }

// a room of the tower with some of its people in it, by day or by lamplight
export function scene(tw, kind, names, seed){
  const W = 168, H = 100, floorY = 66, D = light(seed % 3 === 0 ? 21*60 : 11*60 + seed % 300);
  const room = drawRoom(kind, W, H, floorY, hash(`${tw.id}:${kind}`), D);
  const {c, x} = canvas(W, H); x.putImageData(new ImageData(room.pix.d, W, H), 0, 0);
  const L = new Layer(W, H); L.x.drawImage(c, 0, 0);
  for (const s of stations(kind)) L.spr(`st_${s.s}`, Math.round(6 + s.x*(W - 12)), floorY + 4);
  const who = names.slice(0, 5);
  who.forEach((n, i) => {
    const xx = Math.round((i + 1)*W/(who.length + 1) + (hash(n + seed) % 9) - 4);
    drawApprentice(L, apprenticeLook(n), xx, floorY + 20 + (i % 2)*3, {prop:i % 2 ? PROP[kind] || null : 'cup', flip:xx > W/2});
  });
  return up(L, 5);
}

// the cover: the tower by moonlight, the wizard in their own light, or the wizard before the tower
export function cover(style, tw, wizard, year){
  const W = 600, H = 900, {c, x} = canvas(W, H), look = wizardLook(tw.look || {}), glow = LIGHT[look.school] || [255, 220, 160];
  const night = light(22*60), sky = x.createLinearGradient(0, 0, 0, H);
  night.sky.forEach((col, i) => sky.addColorStop(i/(night.sky.length - 1), rgb(col)));
  x.fillStyle = style === 'wizard' ? '#141026' : sky; x.fillRect(0, 0, W, H);
  if (style !== 'wizard'){
    for (let i = 0; i < 90; i++){ const h = hash(`${tw.id}star${i}`); x.fillStyle = `rgba(255,250,230,${.3 + (h % 60)/100})`; x.fillRect(h % W, (h >>> 10) % 560, 2 + (h >>> 20) % 2, 2 + (h >>> 20) % 2); }
    x.fillStyle = '#f4ecd0'; x.beginPath(); x.arc(470, 210, 34, 0, 7); x.fill();
    x.fillStyle = '#1b1430'; x.fillRect(0, 780, W, 120);
    const {canvas:t} = towerPicture(tw), k = Math.max(1, Math.floor(Math.min((style === 'both' ? 420 : 520)/t.width, (style === 'both' ? 560 : 620)/t.height)));
    const tx = style === 'both' ? W - 40 - t.width*k : (W - t.width*k)/2;
    x.drawImage(t, tx, 790 - t.height*k, t.width*k, t.height*k);
  }
  if (style !== 'tower'){
    const L = new Layer(48, 62); drawWizard(L, look, 23, 60);
    const k = style === 'wizard' ? 9 : 6, wx = style === 'wizard' ? W/2 : 150, wy = style === 'wizard' ? 790 : 800;
    const g = x.createRadialGradient(wx, wy - 26*k, 10, wx, wy - 26*k, 30*k);
    g.addColorStop(0, rgba(glow, .45)); g.addColorStop(1, rgba(glow, 0));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.drawImage(L.cv, wx - 23*k, wy - 60*k, 48*k, 62*k);
  }
  // the words, on a dark band so they read over any sky
  x.fillStyle = 'rgba(12,8,24,.72)'; x.fillRect(0, 40, W, 120); x.fillRect(0, 812, W, 64);
  x.fillStyle = '#f3e6c4'; x.textAlign = 'center';
  x.font = '44px Almendra, Georgia, serif'; x.fillText('The Tomes of History', W/2, 98);
  x.font = '28px Almendra, Georgia, serif'; x.fillText(`The Tower of ${wizard}`, W/2, 140); x.fillText(`Year ${year}`, W/2, 856);
  return c;
}

// which room and which people a stretch of the story is about: the first room it names, else the
// floor of the first person it names; people by full name, or by a first name nobody else has
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function cast(text, folk, rooms, wizards = []){
  // a wizard who shares an apprentice's name ("Odo Fennick" and Odo) is not that apprentice
  let t = String(text || ''); for (const w of [...wizards].sort((a, b) => b.length - a.length)) t = t.split(w).join(' ');
  const firsts = {};
  for (const f of folk){ const n = f.name.split(' ')[0]; firsts[n] = (firsts[n] || 0) + 1; }
  const find = n => { const m = t.match(new RegExp(`(^|[^\\p{L}])${reEsc(n)}(?![\\p{L}])`, 'u')); return m ? m.index + m[1].length : -1; };
  const at = f => { const i = find(f.name); if (i >= 0) return i; const n = f.name.split(' ')[0];
    return n.length < 3 || n === f.name || firsts[n] > 1 ? -1 : find(n); };
  const who = folk.map(f => ({f, i:at(f)})).filter(w => w.i >= 0).sort((a, b) => a.i - b.i).map(w => w.f);
  const named = rooms.map(k => ({k, i:t.indexOf((KINDS[k] || {}).name || '\u0000')})).filter(r => r.i >= 0).sort((a, b) => a.i - b.i);
  const kind = named.length ? named[0].k : who.find(f => f.floor)?.floor || 'hearth';
  return {kind:KINDS[kind] ? kind : 'hearth', names:who.map(f => f.name)};
}
export const roomName = kind => (KINDS[kind] || KINDS.hearth).name;
