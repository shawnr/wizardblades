// Pixel art layer. Sprites come from art/atlas.json (drawn by tools/art/build.py). A screen draws
// them on a small canvas at native size, stage() scales it up with smoothing off, then adds smooth
// light on top: glows, bloom, vignette. Nothing here reads pixels back, so the GPU does the work.

let atlas = null, loading = null;
const sheets = {};
export const ART_BASE = new URL('../art/', import.meta.url);

// load the atlas and every sheet once (the lazy ones wait, see needSheet); later calls get the
// same promise. A page that needs only a
// few sheets (the card gate) names them in `only`
export function loadAtlas(base = ART_BASE, only = null){
  if (loading) return loading;
  loading = (async () => {
    const j = await (await fetch(new URL('atlas.json', base))).json();
    await Promise.all(Object.entries(j.sheets).filter(([k, s]) => only ? only.includes(k) : !s.lazy).map(([k, s]) => loadSheet(k, s, base)));
    atlas = j; atlasBase = base; return j;
  })();
  loading.catch(() => { loading = null; });
  return loading;
}
let atlasBase = ART_BASE;
const loadSheet = (k, s, base) => new Promise((ok, no) => {
  const im = new Image(); im.onload = () => ok(sheets[k] = im); im.onerror = () => no(new Error(`art sheet ${s.file} did not load`)); im.src = new URL(s.file, base).href;
});
// A sheet marked lazy (each kind of Big Bad has one) is fetched the first time something on it is
// drawn, and shows up a moment later. A failed fetch is tried again after a few seconds.
const coming = {};
export const atlasSheets = () => atlas ? atlas.sheets : {};
export function needSheet(k){
  if (sheets[k]) return Promise.resolve(sheets[k]);
  if (!atlas || !atlas.sheets[k]) return Promise.resolve(null);
  return coming[k] ||= loadSheet(k, atlas.sheets[k], atlasBase).catch(() => { setTimeout(() => { delete coming[k]; }, 4000); return null; });
}
export const ready = () => !!atlas;
export const sprite = name => atlas ? atlas.sprites[name] || null : null;
export const names = () => atlas ? Object.keys(atlas.sprites) : [];
export const sheet = name => sheets[name] || null;

function pixCanvas(w, h){ const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; return {cv, x}; }

// A canvas at art-pixel size. Coordinates are whole art pixels; sprites stand on their anchor.
export class Layer {
  constructor(w = 1, h = 1){ Object.assign(this, pixCanvas(w, h)); this.key = undefined; this.ver = 0; }
  get w(){ return this.cv.width; }
  get h(){ return this.cv.height; }
  // returns true when the size changed (the contents are gone and any cache key is reset)
  size(w, h){
    if (this.cv.width === w && this.cv.height === h) return false;
    this.cv.width = w; this.cv.height = h; this.x.imageSmoothingEnabled = false; this.key = undefined; return true;
  }
  clear(){ this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.clearRect(0, 0, this.w, this.h); }
  // draw a sprite by name with its anchor at (x, y); o.flip mirrors it about the anchor, o.alpha fades it
  spr(name, x, y, o = {}){
    const s = sprite(name); if (!s) return false;
    const X = this.x, im = sheets[s.s];
    if (!im){ needSheet(s.s); return false; }
    x = Math.round(x); y = Math.round(y);
    X.save();
    if (o.alpha != null) X.globalAlpha = o.alpha;
    if (o.flip){ X.translate(x, y); X.scale(-1, 1); X.drawImage(im, s.x, s.y, s.w, s.h, -s.ax, -s.ay, s.w, s.h); }
    else X.drawImage(im, s.x, s.y, s.w, s.h, x - s.ax, y - s.ay, s.w, s.h);
    X.restore();
    return true;
  }
  rect(x, y, w, h, col){ this.x.fillStyle = col; this.x.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  // copy another layer on top (the cached static scene under the moving sprites)
  blit(layer, x = 0, y = 0){ this.x.drawImage(layer.cv, x, y); }
  // redraw only when key changes: the static part of a scene (walls, furniture, the tower) lives here
  cached(key, draw){
    if (this.key !== key){ this.clear(); draw(this); this.key = key; this.ver++; }
    return this;
  }
}

// Light a layer with a colour: every drawn pixel is multiplied by col ([r, g, b]), the empty ones
// stay empty (so a sky can go in behind afterwards). White changes nothing and costs nothing.
const scratch = pixCanvas(1, 1);
export function tint(L, col){
  if (!col || (col[0] >= 255 && col[1] >= 255 && col[2] >= 255)) return false;
  const S = scratch;
  if (S.cv.width !== L.w || S.cv.height !== L.h){ S.cv.width = L.w; S.cv.height = L.h; } else S.x.clearRect(0, 0, L.w, L.h);
  S.x.drawImage(L.cv, 0, 0);
  const X = L.x; X.save(); X.setTransform(1, 0, 0, 1, 0, 0);
  X.globalCompositeOperation = 'multiply'; X.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; X.fillRect(0, 0, L.w, L.h);
  X.globalCompositeOperation = 'destination-in'; X.drawImage(S.cv, 0, 0);
  X.restore();
  return true;
}

// how many canvas pixels one art pixel covers: about 1.5 CSS px, whole numbers only so pixels stay square
export const pixelScale = k => Math.max(1, Math.round(1.5*k));

// scale a layer up sharply onto the screen canvas
export function present(c, layer, scale, ox = 0, oy = 0){
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
  c.drawImage(layer.cv, ox, oy, layer.w*scale, layer.h*scale);
  c.restore();
}

const rgba = (col, a) => `rgba(${col[0]},${col[1]},${col[2]},${a})`;
export const MAX_LIGHTS = 24;
// smooth glows at full resolution: {x, y, r} in art pixels, col [r, g, b], a strength 0-1.
// At most MAX_LIGHTS a frame (the first ones win), drawn with the 'lighter' blend.
export function lights(c, list, scale, ox = 0, oy = 0){
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter';
  const n = Math.min(list.length, MAX_LIGHTS);
  for (let i = 0; i < n; i++){
    const L = list[i], x = ox + (L.x + .5)*scale, y = oy + (L.y + .5)*scale, r = L.r*scale;
    if (r <= 0 || L.a <= 0) continue;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(L.col, L.a)); g.addColorStop(.4, rgba(L.col, L.a*.35)); g.addColorStop(1, rgba(L.col, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r*2, r*2);
  }
  c.restore();
  return n;
}

// Bloom from a layer: the bright parts, blurred, added back. Worked out at quarter size and only
// when the layer changes (its ver), so a static scene pays once. Multiplying the image by itself
// darkens everything but the brights, which stands in for a threshold without reading pixels.
export class Bloom {
  constructor(){ Object.assign(this, pixCanvas(1, 1)); this.ver = -1; this.src = null; this.tiny = pixCanvas(1, 1); }
  update(layer){
    if (this.src === layer && this.ver === layer.ver && this.cv.width === Math.ceil(layer.w/2)) return this;
    this.src = layer; this.ver = layer.ver;
    const w = Math.max(1, Math.ceil(layer.w/2)), h = Math.max(1, Math.ceil(layer.h/2)), X = this.x;
    this.cv.width = w; this.cv.height = h; X.imageSmoothingEnabled = true;
    X.drawImage(layer.cv, 0, 0, w, h);
    X.globalCompositeOperation = 'multiply'; X.drawImage(this.cv, 0, 0); X.drawImage(this.cv, 0, 0);
    X.globalCompositeOperation = 'source-over';
    // blur by squeezing to an eighth and stretching back with smoothing on
    const T = this.tiny, tw = Math.max(1, Math.ceil(w/4)), th = Math.max(1, Math.ceil(h/4));
    T.cv.width = tw; T.cv.height = th; T.x.imageSmoothingEnabled = true; T.x.drawImage(this.cv, 0, 0, tw, th);
    X.clearRect(0, 0, w, h); X.drawImage(T.cv, 0, 0, w, h);
    return this;
  }
  draw(c, scale, k = .5, ox = 0, oy = 0){
    if (!this.src || k <= 0) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, k); c.imageSmoothingEnabled = true;
    c.drawImage(this.cv, ox, oy, this.src.w*scale, this.src.h*scale);
    c.restore();
  }
}

export function vignette(c, a = .55){
  const w = c.canvas.width, h = c.canvas.height;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  const g = c.createRadialGradient(w/2, h/2, Math.min(w, h)*.45, w/2, h/2, Math.hypot(w, h)/2);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(5,3,20,${a})`);
  c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
}
