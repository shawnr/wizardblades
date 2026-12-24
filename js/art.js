// Wizard Blades shared stage: the canvas loop, cameras and soft light every screen uses, plus
// the schools' colours. The pictures themselves are pixel sprites (js/pixel.js, art/).
import { Layer, Bloom, pixelScale, present, lights, vignette } from './pixel.js';
export const VW = 1600, VH = 900;
export let c = null, cv = null;
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function bind(canvas){ cv = canvas; c = canvas.getContext('2d'); gpat = null; }
export const SCH = {
  fire:     {name:'Fire',     deep:'#7a1f2b', mid:'#c8402e', light:'#ffb15a'},
  hedge:    {name:'Nature',   deep:'#1f4a35', mid:'#3f8a4e', light:'#a6f28a'},
  seeing:   {name:'Seeing',   deep:'#1d2a6e', mid:'#3d5fd0', light:'#9cc6ff'},
  trickery: {name:'Trickery', deep:'#5a1d62', mid:'#b0419f', light:'#ff9ee8'},
  weather:  {name:'Weather',  deep:'#154a5a', mid:'#2f9aa8', light:'#8ff6ee'}
};
export const OPT = { hat:['cone','bent','wide','hood','crown'], beard:['long','forked','short','none'], robe:['bell','slim','cloak'], staff:['orb','crook','crystal'] };
export function rng(seed){ let s = seed>>>0 || 1; return ()=>((s = (s*1664525 + 1013904223)>>>0)/4294967296); }

// ---------- primitives ----------
export function glow(x,y,r,col,a){ const g = c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,hexA(col,a)); g.addColorStop(1,hexA(col,0)); c.fillStyle = g; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); }
export function hexA(h,a){ const n = parseInt(h.slice(1),16); return `rgba(${n>>16},${n>>8&255},${n&255},${a})`; }
export function lin(x0,y0,x1,y1,stops){ const g = c.createLinearGradient(x0,y0,x1,y1); stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s)); return g; }

// film grain: one noise tile, laid over the frame softly
const gn = document.createElement('canvas'); gn.width = gn.height = 192;
{ const gx = gn.getContext('2d'), id = gx.createImageData(192, 192); for (let i = 0; i < id.data.length; i += 4){ const v = Math.random()*255; id.data[i] = id.data[i+1] = id.data[i+2] = v; id.data[i+3] = 255; } gx.putImageData(id, 0, 0); }
let gpat = null;
export function grain(){
  if (!gpat) gpat = c.createPattern(gn, 'repeat');
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .07;
  const o = reduce ? 0 : Math.floor(Math.random()*192); c.translate(-o, -o); c.fillStyle = gpat; c.fillRect(0, 0, cv.width + 192, cv.height + 192); c.restore();
}
// bloom: shrink the frame, keep only the bright parts, blur by scaling, add it back
const b1 = document.createElement('canvas'), b2 = document.createElement('canvas'), x1 = b1.getContext('2d'), x2 = b2.getContext('2d');
export function bloom(k = 1){
  const w = Math.max(1, Math.round(cv.width/8)), h = Math.max(1, Math.round(cv.height/8));
  if (b1.width !== w || b1.height !== h){ b1.width = w; b1.height = h; b2.width = Math.max(1, Math.round(w/4)); b2.height = Math.max(1, Math.round(h/4)); }
  x1.globalCompositeOperation = 'copy'; x1.imageSmoothingQuality = 'high'; x1.drawImage(cv, 0, 0, w, h);
  x1.globalCompositeOperation = 'multiply'; x1.drawImage(b1, 0, 0);
  x2.globalCompositeOperation = 'copy'; x2.imageSmoothingQuality = 'high'; x2.drawImage(b1, 0, 0, b2.width, b2.height);
  c.save(); c.imageSmoothingQuality = 'high'; c.globalCompositeOperation = 'lighter';
  c.globalAlpha = .3*k; c.drawImage(b1, 0, 0, cv.width, cv.height);
  c.globalAlpha = .8*k; c.drawImage(b2, 0, 0, cv.width, cv.height);
  c.restore();
}


// ---------- stage: sizing, the loop, finishing passes ----------
// draw(t, dt) works in a 1600x900 space. The browser pauses it while the tab is hidden; opts.idle() pauses it too.
export function stage(canvas, frame, draw, opts = {}){
  bind(canvas);
  let last = 0, on = true, k = 1, frames = 0, asleep = false;
  const times = new Float32Array(120);   // how long the last 120 frames took to draw, in ms
  // the camera maps the 1600x900 world onto the canvas: scale s, offset ox/oy in canvas pixels.
  // By default the world fills the canvas width; screens can pass opts.camera(w, h) to frame it differently.
  let cam = {s:1, ox:0, oy:0};
  const fit = () => { const cw = canvas.width, ch = canvas.height; cam = opts.camera ? opts.camera(cw, ch) || {s:cw/VW, ox:0, oy:0} : {s:cw/VW, ox:0, oy:0}; };
  // opts.res lowers the canvas resolution (a soft background needs far fewer pixels than the game)
  const resize = () => { const r = frame.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1)*(opts.res || 1); canvas.width = Math.max(1, Math.round(r.width*dpr)); canvas.height = Math.max(1, Math.round(r.height*dpr)); k = canvas.width/Math.max(1, r.width); };
  new ResizeObserver(resize).observe(frame); resize();
  // opts.idle(): nothing on screen needs the canvas (the Board, Settings), so the loop sleeps until wake()
  // one frame that throws (a field the server left out) must not freeze the picture for the rest of the visit
  // (said once, not sixty times a second for days)
  let oops = '';
  const loop = ts => { try { step(ts); } catch (err){ if (oops !== err.message) console.error(err); oops = err.message; requestAnimationFrame(loop); } };
  const step = ts => {
    if (!on) return;
    if (opts.idle && opts.idle()){ asleep = true; last = 0; return; }
    // 60 frames a second is plenty, even on a 120 Hz screen (a 90 Hz one keeps its own pace). opts.fps()
    // can ask for 30 when nobody is there or only gentle ambient motion is on screen
    const fps = opts.fps ? opts.fps() : 60;
    if (last && ts/1000 - last < 1/fps - .006){ requestAnimationFrame(loop); return; }
    frames++;
    bind(canvas);
    const t = ts/1000, dt = Math.min(.05, t - last || 0); last = t;
    const t0 = performance.now();
    fit();
    // opts.pixel() returns a pixel-art draw function for this screen, or null for the old art
    const pdraw = opts.pixel ? opts.pixel() : null;
    if (pdraw){ drawPixel(pdraw, t, dt); times[frames % times.length] = performance.now() - t0; requestAnimationFrame(loop); return; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (opts.backdrop){ c.fillStyle = opts.backdrop(); c.fillRect(0, 0, canvas.width, canvas.height); }
    c.setTransform(cam.s, 0, 0, cam.s, cam.ox, cam.oy);
    draw(t, dt);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const b = typeof opts.bloom === 'function' ? opts.bloom() : (opts.bloom ?? 1);
    if (b) bloom(b);
    grain();
    const g = c.createRadialGradient(cv.width/2, cv.height/2, cv.height*.4, cv.width/2, cv.height/2, cv.height); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(5,3,20,.75)'); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    times[frames % times.length] = performance.now() - t0;
    requestAnimationFrame(loop);
  };
  // the pixel path: the screen draws on a small layer (P.layer, P.w x P.h art pixels) and lists its
  // lights in P.lights and full-resolution extras (text) in P.post; P.static is a second layer for the parts that rarely change (use .cached)
  // P.view: a screen may zoom its finished picture (z, a whole number of canvas px per art pixel
  // times P.scale) and shift it (ox, oy canvas px); the whole tower does, for a closer look
  const P = {layer:new Layer(), static:new Layer(), bloom:new Bloom(), lights:[], post:[], under:[], cam:null, scale:1, k:1, w:1, h:1, bloomK:.45, vignette:.55, view:{z:1, ox:0, oy:0}};
  const drawPixel = (pdraw, t, dt) => {
    // a screen can ask for bigger art pixels (pdraw.zoom()), like the close-up floor view; they always cover a whole number of canvas px
    const ps = Math.round(pixelScale(k)*Math.max(1, pdraw.zoom ? pdraw.zoom() : 1)), w = Math.ceil(canvas.width/ps), h = Math.ceil(canvas.height/ps);
    P.layer.size(w, h); P.static.size(w, h); P.scale = ps; P.k = k; P.w = w; P.h = h; P.cam = cam; P.bloomK = .45; P.vignette = .55; P.view = {z:1, ox:0, oy:0}; P.lights.length = 0; P.post.length = 0; P.under.length = 0;
    P.layer.clear();
    pdraw(P, t, dt);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    // P.under: full-resolution drawing beneath the layer (the map paints its island here under its camera)
    for (const f of P.under) f(c, ps);
    const V = P.view, vs = ps*V.z;
    present(c, P.layer, vs, V.ox, V.oy);
    P.bloom.update(P.static).draw(c, vs, P.bloomK, V.ox, V.oy);
    lights(c, P.lights, vs, V.ox, V.oy);
    if (P.vignette) vignette(c, P.vignette);
    // P.post: smooth full-resolution drawing on top (labels), given the canvas and the art pixel size
    for (const f of P.post) f(c, ps);
  };
  requestAnimationFrame(loop);
  // pointer position in world (1600x900) units, and back
  const toWorld = e => { fit(); const r = frame.getBoundingClientRect(); return {x:((e.clientX - r.left)*k - cam.ox)/cam.s, y:((e.clientY - r.top)*k - cam.oy)/cam.s}; };
  const toScreen = (x, y) => { fit(); const r = frame.getBoundingClientRect(); return {x:r.left + (x*cam.s + cam.ox)/k, y:r.top + (y*cam.s + cam.oy)/k}; };
  return {toWorld, toScreen, get k(){ return k; }, get frames(){ return frames; },
    // median draw time of recent frames, in ms (tests check phones stay quick)
    medianMs(){ const a = [...times.slice(0, Math.min(frames, times.length))].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, stop(){ on = false; }, wake(){ if (asleep){ asleep = false; requestAnimationFrame(loop); } }};
}
// a camera that keeps a region of the world on screen: zoom 1 = the whole width (or height) just covers
// the canvas; pan.x/pan.y in world units move the centre. Clamped so you never see past the world's edge
// when zoomed in, and centred when zoomed out past it.
export function coverCamera(cw, ch, cx, cy, zoom = 1, minS = 0){
  const s = Math.max(minS, Math.max(cw/VW, ch/VH)*zoom);
  const clamp = (o, view, world) => world <= view ? (view - world)/2 : Math.min(0, Math.max(view - world, o));
  return {s, ox:clamp(cw/2 - cx*s, cw, VW*s), oy:clamp(ch/2 - cy*s, ch, VH*s)};
}

// ---------- the world map ----------
// Where a tower may stand: the island ellipse, minus the mountains. The server checks the same.
export function plotOk(x, y){ const dx = (x - 800)/620, dy = (y - 470)/340; return dx*dx + dy*dy <= .82 && !(y < 260 && x > 500 && x < 1160); }
