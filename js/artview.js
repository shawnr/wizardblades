// The art sheet viewer (play/art.html): every sprite in the atlas with its name, plus a test scene
// on the pixel stage that is about as busy as a real screen. Tests use it to check sheets and speed.
import { stage, rng } from './art.js';
import { loadAtlas, needSheet, sprite, names, sheet } from './pixel.js';
import { drawWizard, drawApprentice, apprenticeLook, drawMinion, drawFoe, drawGoose, SCHOOLS, LOOK, PROPS, FOES, missing } from './figures.js';

const $ = id => document.getElementById(id);
const info = window.wbArt = {ready:false, sprites:0, blank:[], missing:[], st:null};

// is any pixel of this sprite drawn? (a sprite that came out empty is a broken sheet)
function drawn(cv){ const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }

function showSheets(atlas){
  const by = {};
  for (const n of names()) (by[sprite(n).s] ||= []).push(n);
  for (const s of Object.keys(atlas.sheets).sort()){
    const h = document.createElement('h2'); h.textContent = `${s} (${by[s].length})`; $('art-sheets').appendChild(h);
    const ul = document.createElement('ul'); ul.className = 'sprites'; ul.dataset.sheet = s;
    for (const n of by[s].sort()){
      const p = sprite(n), cv = document.createElement('canvas'); cv.width = p.w; cv.height = p.h;
      cv.style.width = `${p.w*2}px`; cv.style.height = `${p.h*2}px`;
      cv.getContext('2d').drawImage(sheet(s), p.x, p.y, p.w, p.h, 0, 0, p.w, p.h);
      if (!drawn(cv)) info.blank.push(n);
      const li = document.createElement('li'); li.dataset.sprite = n; li.append(cv, n); ul.appendChild(li);
    }
    $('art-sheets').appendChild(ul);
  }
  info.sprites = names().length;
}

// a night scene: sky, stars, hills and trees in the cached static layer; drifting motes and
// flickering lanterns move every frame. About as much as a busy tower screen asks for.
const R = rng(7);
const stars = Array.from({length:90}, () => ({x:R(), y:R()*.6, b:R()}));
const motes = Array.from({length:30}, () => ({x:R(), y:R(), s:.2 + R()*.6, p:R()*6}));
const lamps = Array.from({length:12}, () => ({x:R(), y:.55 + R()*.35, p:R()*6}));
const trees = Array.from({length:12}, (_, i) => ({x:(i + .5)/12 + (R() - .5)*.05, n:1 + (i % 3)}));
function scene(P, t){
  const W = P.w, H = P.h, g = Math.round(H*.78);
  P.static.cached(`${W}x${H}`, L => {
    const bands = ['#0a0826', '#110d36', '#1a1448', '#251a58', '#33205f'];
    const bh = Math.ceil(g/bands.length);
    bands.forEach((col, i) => {
      L.rect(0, i*bh, W, bh, col);
      if (i) for (let y = i*bh - 2; y < i*bh + 2; y++) for (let x = (y & 1); x < W; x += 2) L.rect(x, y, 1, 1, bands[i - 1]);
    });
    for (const s of stars) L.rect(s.x*W, s.y*g, 1, 1, s.b > .85 ? '#fff6c8' : '#8f86c8');
    L.x.fillStyle = '#1b1640'; L.x.beginPath(); L.x.moveTo(0, g);
    for (let x = 0; x <= W; x += 4) L.x.lineTo(x, Math.round(g - 18 - 10*Math.sin(x/37) - 6*Math.sin(x/11)));
    L.x.lineTo(W, g); L.x.fill();
    L.rect(0, g, W, H - g, '#18241c'); L.rect(0, g, W, 2, '#2c4a2a');
    for (const tr of trees) L.spr(`tree${tr.n}`, tr.x*W, g + 2);
    L.spr('banner_red', W*.5 - 20, g - 6); L.spr('barrel', W*.5 + 12, g + 2); L.spr('crate', W*.5 + 26, g + 2);
  });
  P.layer.blit(P.static);
  for (const m of motes){ const x = (m.x*W + t*8*m.s) % W, y = m.y*g + Math.sin(t*m.s*2 + m.p)*4; P.layer.rect(x, y, 1, 1, '#d8f0a0'); }
  // the cast: a wizard of each school, apprentices walking with their tools, minions, the foes
  SCHOOLS.forEach((school, i) => {
    const look = {school, hat:LOOK.hat[i], beard:LOOK.beard[i % 4], robe:LOOK.robe[i % 3], staff:LOOK.staff[i % 3], skin:i, hair:(i*2) % 5};
    P.lights.push(...drawWizard(P.layer, look, W*.08 + i*20, g + 14, {frame:Math.floor(t*2 + i) % 2, flip:i % 2 === 1}));
  });
  PROPS.slice(0, 6).forEach((prop, i) => {
    const x = (W*.2 + t*10*(i % 2 ? -1 : 1) + i*30 + W) % W;
    drawApprentice(P.layer, apprenticeLook(`a${i}`), x, g + 26, {frame:Math.floor(t*6 + i) % 4, prop, flip:i % 2 === 1});
  });
  for (let i = 0; i < 5; i++) drawMinion(P.layer, i, W*.62 + i*14, g + 12 + Math.round(Math.sin(t*3 + i)*2), {frame:Math.floor(t*4 + i) % 3});
  FOES.forEach((key, i) => drawFoe(P.layer, key, W*.72 + i*24, g + 30, {frame:Math.floor(t*3 + i) % 2, flip:true, who:i}));
  drawGoose(P.layer, W*.55, g + 30, {frame:Math.floor(t) % 2});
  for (const l of lamps){ const x = l.x*W, y = g - 4 + (l.y - .7)*20; P.layer.spr('candle', x, y); P.lights.push({x, y:y - 6, r:14, col:[255, 190, 110], a:.35 + .1*Math.sin(t*7 + l.p)}); }
}

loadAtlas().then(async atlas => {
  await Promise.all(Object.keys(atlas.sheets).map(needSheet));
  showSheets(atlas);
  info.missing = missing();
  const st = info.st = stage($('art-cv'), $('art-frame'), () => {}, {pixel:() => scene, fps:() => 30});
  setInterval(() => { $('art-ms').textContent = `${st.medianMs().toFixed(1)} ms a frame`; }, 1000);
  info.ready = true;
}).catch(e => { info.error = e.message; $('art-sheets').textContent = `The art did not load: ${e.message}`; });
