// The threshold (front page): a cold vista of crags, a broken spire and a field of
// old blades, with fog and green wisps; and the two ways in: the card, or the Spell of Return.
import { store, rpc, gate } from './api.js';
import { sfx, setScene, muteButton, taps } from './sound.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
if (q.get('db')) store.env = q.get('db');
// ?key=... hands this device the founder's key; it leaves the address bar at once
const newKey = q.get('key');
if (newKey){ store.early = newKey; q.delete('key'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '')); }
// keep ?db=... on the way in, so testing against staging stays on staging
for (const a of document.querySelectorAll('a[href="card/"], a[href="play/"]')) a.href = a.getAttribute('href') + location.search;
if (store.spell) $('known').classList.remove('hidden');

// ---------------------------------------------------------------- the gate
// While the database keeps the doors shut (staging does, on purpose), the card is sealed
// unless this device holds the founder's key. The database refuses new wizards too (wb_join),
// so this is only the face of the lock.
const present = $('present'), cardHref = present.getAttribute('href');
const cardText = [present.querySelector('.name').textContent, present.querySelector('.hint').textContent];
let open = true, early = false, badKey = false;   // if the crows are lost, the doors look open
function seal(){
  const shut = !open && !early;
  present.classList.toggle('sealed', shut);
  if (shut){ present.removeAttribute('href'); present.setAttribute('aria-disabled', 'true'); present.querySelector('.name').textContent = 'The gate is sealed'; present.querySelector('.hint').textContent = 'Only those who hold the key may pass'; }
  else { present.setAttribute('href', cardHref); present.removeAttribute('aria-disabled'); present.querySelector('.name').textContent = cardText[0]; present.querySelector('.hint').textContent = cardText[1]; }
  $('gate-key').classList.toggle('hidden', open || (!early && !badKey));
  $('gate-key').textContent = early ? "The founder's key is accepted. The gate opens for you." : 'That key turns no lock.';
}
async function ask(){
  const g = await gate();
  if (g){
    ({open, early} = g);
    if (store.early && !early){ store.early = null; badKey = true; }
  }
  seal();
  document.body.dataset.gate = open ? 'open' : early ? 'early' : 'sealed';
}
present.addEventListener('click', e => { if (present.classList.contains('sealed')) e.preventDefault(); });
ask();

// ---------------------------------------------------------------- the incantation
const words = [1, 2, 3, 4].map(i => $('w' + i));
const form = $('incant'), omen = $('omen');
$('speak').onclick = () => {
  const open = form.hidden;
  form.hidden = !open; $('speak').setAttribute('aria-expanded', open);
  if (open) words[0].focus();
};
// one word per slot: a space (or a pasted spell) moves on to the next
function spread(from, text){
  const parts = text.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return;
  parts.slice(0, 4 - from).forEach((w, k) => words[from + k].value = w);
  words[Math.min(3, from + parts.length - (text.endsWith(' ') ? 0 : 1))].focus();
}
words.forEach((el, i) => {
  el.addEventListener('input', () => { if (/\s/.test(el.value)) { const v = el.value; el.value = ''; spread(i, v); } });
  el.addEventListener('paste', e => { const t = (e.clipboardData || window.clipboardData).getData('text'); if (/\s/.test(t.trim())) { e.preventDefault(); spread(i, t); } });
  el.addEventListener('keydown', e => { if (e.key === 'Backspace' && !el.value && i > 0){ e.preventDefault(); words[i - 1].focus(); } });
});
form.onsubmit = async e => {
  e.preventDefault();
  const spell = words.map(w => w.value.trim()).filter(Boolean).join(' ');
  omen.className = 'omen'; form.classList.remove('shake');
  if (spell.split(' ').length < 4){ sfx('ui_error'); omen.textContent = 'The spell is four words. Fewer, and the stone does not stir.'; shake(); return; }
  $('utter').disabled = true; omen.textContent = '';
  try {
    await rpc('wb_me', {spell});
    store.spell = spell;
    omen.className = 'omen ok'; omen.textContent = 'The stone remembers you. Go.'; sfx('gate_unlock');
    flare = 1;
    setTimeout(() => location.href = 'play/' + location.search, 1200);
  } catch (err){
    omen.textContent = err.message; shake(); sfx('ui_error');
    $('utter').disabled = false;
  }
};
function shake(){ void form.offsetWidth; form.classList.add('shake'); }

// ---------------------------------------------------------------- the vista
const cv = $('vista'), g = cv.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let W = 0, H = 0, S = 1, back = null, fog = null, grain = null, flare = 0, sunY = 0;
// a seeded random, so the crags stay put between visits
function rng(seed){ return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
function layer(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// a jagged ridge line across the width, `rough` sets how broken it is
function ridge(c, r, base, height, rough, color){
  c.beginPath(); c.moveTo(0, H);
  let y = base;
  for (let x = 0; x <= W + 20; x += 6 + r() * 14 * S){
    y += (r() - .5) * rough * S; y = Math.max(base - height, Math.min(base + height * .25, y));
    if (r() < .04) y -= height * .5 * r();          // a sudden spur
    c.lineTo(x, y);
  }
  c.lineTo(W, H); c.closePath(); c.fillStyle = color; c.fill();
}
// the broken spire on the far crag, with one lit window
function spire(c, x, base, h){
  const w = h * .16;
  c.fillStyle = '#0a0f0c';
  c.beginPath();
  c.moveTo(x - w * 1.5, base); c.lineTo(x - w, base - h * .7); c.lineTo(x - w * .8, base - h);
  c.lineTo(x - w * .2, base - h * .88); c.lineTo(x + w * .1, base - h * 1.04); c.lineTo(x + w * .45, base - h * .82);
  c.lineTo(x + w * .9, base - h * .9); c.lineTo(x + w, base - h * .7); c.lineTo(x + w * 1.6, base); c.closePath(); c.fill();
  const wy = base - h * .62, ww = Math.max(1.5, w * .14);
  const glow = c.createRadialGradient(x, wy, 0, x, wy, w * 1.6);
  glow.addColorStop(0, 'rgba(92,240,140,.55)'); glow.addColorStop(1, 'rgba(92,240,140,0)');
  c.fillStyle = glow; c.fillRect(x - w * 2, wy - w * 2, w * 4, w * 4);
  c.fillStyle = '#a6ffc0'; c.fillRect(x - ww / 2, wy - ww * 1.6, ww, ww * 2.4);
}
// a sword driven into the ground, leaning
function sword(c, x, y, len, lean){
  c.save(); c.translate(x, y); c.rotate(lean);
  c.fillStyle = '#0a090b';
  c.beginPath(); c.moveTo(-len * .022, 0); c.lineTo(-len * .022, -len * .7); c.lineTo(len * .022, -len * .7); c.lineTo(len * .022, 0); c.lineTo(0, len * .08); c.fill();
  c.fillRect(-len * .12, -len * .72, len * .24, len * .025);   // the guard
  c.fillRect(-len * .015, -len * .9, len * .03, len * .18);    // the grip
  c.beginPath(); c.arc(0, -len * .92, len * .03, 0, 7); c.fill();
  c.strokeStyle = 'rgba(130,210,155,.4)'; c.lineWidth = Math.max(1, len * .006);   // a cold edge of light
  c.beginPath(); c.moveTo(len * .02, -len * .05); c.lineTo(len * .02, -len * .68); c.stroke();
  c.restore();
}

function build(){
  const dpr = Math.min(2, devicePixelRatio || 1) * .75;   // a little soft is fine, and cheaper
  W = cv.width = Math.round(innerWidth * dpr); H = cv.height = Math.round(innerHeight * dpr); S = Math.max(.6, Math.min(W, H * 1.6) / 1000);
  let c; [back, c] = layer(W, H);
  const r = rng(1213);
  // a starless, smoky sky that glows green toward the horizon
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#050507'); sky.addColorStop(.45, '#0a0f0d'); sky.addColorStop(.72, '#10221a'); sky.addColorStop(.86, '#143a24'); sky.addColorStop(1, '#080b09');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // the dark sun behind the far crags: a black disc in a thin ring of green
  // it never rises past the top of the title, so its rim stays clear of the small lines above
  const sr = Math.min(W, H) * .2, sx = W * .5, sy = sunY = Math.max(H * .66, $('title').offsetTop * H / innerHeight + sr * 1.08);
  const halo = c.createRadialGradient(sx, sy, sr * .9, sx, sy, sr * 2.6);
  halo.addColorStop(0, 'rgba(130,230,165,.26)'); halo.addColorStop(.25, 'rgba(60,170,100,.12)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = halo; c.fillRect(0, 0, W, H);
  c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fillStyle = '#060907'; c.fill();
  c.lineWidth = Math.max(1, 2 * S); c.strokeStyle = 'rgba(170,245,195,.65)'; c.stroke();
  c.lineWidth = Math.max(.5, .7 * S); c.strokeStyle = 'rgba(170,245,195,.25)';
  c.beginPath(); c.arc(sx, sy, sr * 1.08, 0, 7); c.stroke();
  // three ranges, far to near, each darker and more broken
  ridge(c, r, H * .66, H * .16, 26, '#121c17');
  ridge(c, r, H * .74, H * .14, 34, '#0d1310');
  // on a tall phone screen the text runs down the middle, so the spire stands lower and further out
  if (H > W) spire(c, W * .88, H * .9, H * .3); else spire(c, W * .78, H * .70, H * .3);
  ridge(c, r, H * .86, H * .08, 22, '#090c0a');
  // the field of blades along the near ground
  const n = Math.round(9 + W / (140 * S));
  for (let i = 0; i < n; i++){
    const x = (i + r() * .8) * W / n, near = r();
    sword(c, x, H * (.9 + near * .1), H * (.1 + near * .18), (r() - .5) * .7);
  }
  const floor = c.createLinearGradient(0, H * .9, 0, H); floor.addColorStop(0, 'rgba(5,5,7,0)'); floor.addColorStop(1, '#050507');
  c.fillStyle = floor; c.fillRect(0, H * .9, W, H * .1);
  // the vignette closes in on the middle
  const vg = c.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .3, W / 2, H * .5, Math.max(W, H) * .8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.78)');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);

  // a strip of fog, drawn once small and stretched, that drifts sideways forever
  let f; [fog, f] = layer(512, 96);
  const fr = rng(77);
  for (let i = 0; i < 70; i++){
    const x = fr() * 512, y = 30 + fr() * 40, rad = 18 + fr() * 40;
    const b = f.createRadialGradient(x, y, 0, x, y, rad); b.addColorStop(0, 'rgba(135,155,143,.09)'); b.addColorStop(1, 'rgba(135,155,143,0)');
    f.fillStyle = b; for (const dx of [-512, 0, 512]) { f.save(); f.translate(dx, 0); f.fillRect(x - rad, y - rad, rad * 2, rad * 2); f.restore(); }
  }
  // film grain
  let gr; [grain, gr] = layer(160, 160);
  const img = gr.createImageData(160, 160), gn = rng(5);
  for (let i = 0; i < img.data.length; i += 4){ const v = gn() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 14; }
  gr.putImageData(img, 0, 0);
}

// embers drift up from the field and wink out
const embers = [];
function ember(fresh){
  return {x:Math.random() * W, y:fresh ? H * (.85 + Math.random() * .2) : Math.random() * H, vx:(Math.random() - .5) * 8, vy:-(10 + Math.random() * 26),
    r:(.5 + Math.random() * 1.2) * S, life:0, max:5 + Math.random() * 9, ph:Math.random() * 7};
}
function frame(ts){
  const t = ts / 1000, dt = Math.min(.05, t - (frame.t || t)); frame.t = t;
  g.globalCompositeOperation = 'source-over';
  g.drawImage(back, 0, 0);
  // two fog banks at different heights and speeds
  for (const [y, h, sp, a] of [[.6, .2, 6, .8], [.76, .22, 11, .7]]){
    const off = ((t * sp * S) % W + W) % W;
    g.globalAlpha = a;
    g.drawImage(fog, -off, H * y, W, H * h); g.drawImage(fog, W - off, H * y, W, H * h);
  }
  g.globalAlpha = 1;
  // embers, added light
  g.globalCompositeOperation = 'lighter';
  while (embers.length < 60 + W / 40) embers.push(ember(false));
  for (let i = embers.length - 1; i >= 0; i--){
    const e = embers[i]; e.life += dt; e.x += (e.vx + Math.sin(t * 1.3 + e.ph) * 9) * dt * S; e.y += e.vy * dt * S;
    if (e.life > e.max || e.y < -10){ embers[i] = ember(true); continue; }
    const k = Math.sin(Math.PI * e.life / e.max) * (.6 + .4 * Math.sin(t * 9 + e.ph));
    g.fillStyle = `rgba(${70 + 80 * k | 0},255,${120 + 40 * k | 0},${.8 * k})`;
    g.beginPath(); g.arc(e.x, e.y, e.r, 0, 7); g.fill();
    g.fillStyle = `rgba(60,230,120,${.08 * k})`;
    g.beginPath(); g.arc(e.x, e.y, e.r * 3, 0, 7); g.fill();
  }
  // when the spell is right, the dark sun flares
  if (flare > 0){
    const sx = W * .5, sy = sunY, rr = Math.min(W, H) * (.2 + (1 - flare) * .9);
    const b = g.createRadialGradient(sx, sy, 0, sx, sy, rr * 2);
    b.addColorStop(0, `rgba(190,255,210,${.5 * flare})`); b.addColorStop(1, 'rgba(80,230,130,0)');
    g.fillStyle = b; g.fillRect(0, 0, W, H); flare = Math.max(0, flare - dt * .7);
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = g.createPattern(grain, 'repeat');
  g.save(); g.translate((t * 997) % 160, (t * 613) % 160); g.fillRect(-160, -160, W + 320, H + 320); g.restore();
  if (!still) requestAnimationFrame(frame);
}
build(); frame(0);
if (still) for (let i = 0; i < 3; i++) frame(i * 400);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { build(); if (still) frame(0); }, 120); });
document.fonts.ready.then(() => { build(); if (still) frame(0); });   // the title settles once its font is in
window.wbThreshold = {embers, sunTop: () => (sunY - Math.min(W, H) * .2 * 1.08) * innerHeight / H};   // for tests

// the grim threshold music, from the first tap; the speaker in the corner mutes it
setScene({music:'threshold'}); taps(); muteButton($('snd'));
