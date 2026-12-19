// The last attack or Big Bad acted out in pixel art (?art=pixel), side-on like an old RPG battle:
// the band comes in from the left, your tower stands at the right with you and any friends in
// front of it, spells arc across, the nervous ones bolt, and the end shows how it went. The
// fight was settled by the server; this only replays it. The words (each round, the result, who
// was there) sit in RPG windows drawn smooth on top.
import { towerPicture, towerKey } from './pixeltower.js';
import { drawWizard, drawMinion, drawFoe, drawGiant, hash, SCHOOLS, LOOK, LIGHT } from '../figures.js';
import { inset, replay, REPLAY_SECONDS, replayBeats } from '../towerart.js';
import { frame } from './state.js';

const ease = x => x < 0 ? 0 : x > 1 ? 1 : x*x*(3 - 2*x);
// each Big Bad kind brings its own sky; attacks come under a plain night
const SKIES = {
  night:   ['#0a0826', '#110d36', '#1a1448', '#251a58', '#33205f'],
  deluge:  ['#060c1c', '#0a1428', '#101e38', '#162a48', '#1e3858'],
  tempest: ['#0c0c18', '#141626', '#1e2234', '#2a3044', '#384056'],
  curse:   ['#12061e', '#1e0a30', '#2c1044', '#3c1858', '#50206a'],
  sky:     ['#04041a', '#080a2a', '#0e123c', '#161c50', '#202866'],
  horde:   ['#140608', '#220c10', '#341418', '#4a1e1c', '#602a20'],
  wild:    ['#04140e', '#081e16', '#0e2a1e', '#163828', '#1e4832'],
};
const FX = {deluge:[122, 184, 255], tempest:[207, 224, 255], curse:[197, 138, 255], sky:[255, 224, 138], horde:[255, 154, 106], wild:[122, 255, 200]};
const SPELL = {fire:[255, 170, 80], hedge:[150, 240, 120], seeing:[150, 190, 255], trickery:[255, 150, 230], weather:[140, 240, 236]};
const rand = seed => { let s = seed >>> 0 || 1; return () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296; };
const hex = c => `rgb(${c[0]},${c[1]},${c[2]})`;

// a look for a friend we only know by name: the same every time
export function friendLook(name){
  const h = hash(name);
  return {school:SCHOOLS[h % SCHOOLS.length], hat:LOOK.hat[(h >>> 4) % LOOK.hat.length], beard:LOOK.beard[(h >>> 8) % LOOK.beard.length],
    robe:LOOK.robe[(h >>> 12) % LOOK.robe.length], staff:LOOK.staff[(h >>> 16) % LOOK.staff.length]};
}

function backdrop(L, W, H, horizon, field, sky){
  const bands = SKIES[sky] || SKIES.night, bh = Math.ceil(horizon/bands.length);
  bands.forEach((col, i) => {
    L.rect(0, i*bh, W, bh, col);
    if (i) for (let y = i*bh - 2; y < i*bh + 2; y++) for (let x = y & 1; x < W; x += 2) L.rect(x, y, 1, 1, bands[i - 1]);
  });
  const R = rand(11);
  if (sky !== 'tempest' && sky !== 'deluge') for (let i = 0; i < W*horizon/160; i++) L.rect(R()*W, R()*horizon*.8, 1, 1, R() > .85 ? '#fff6c8' : '#8f86c8');
  if (sky === 'night' || sky === 'sky'){ L.x.fillStyle = '#f4ecc8'; L.x.beginPath(); L.x.arc(Math.round(W*.22), Math.round(horizon*.32), sky === 'sky' ? 14 : 8, 0, 7); L.x.fill(); }
  // mountains, then nearer hills, then the field in dithered rows
  const ridge = (base, amp, f1, f2, col) => { L.x.fillStyle = col; L.x.beginPath(); L.x.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) L.x.lineTo(x, Math.round(base - amp*(.6 + .4*Math.sin(x/f1)) - amp*.4*Math.sin(x/f2 + 1))); L.x.lineTo(W, H); L.x.fill(); };
  ridge(horizon - 6, 26, 31, 13, sky === 'horde' ? '#2a1418' : '#241c48');
  ridge(horizon + 4, 12, 23, 9, sky === 'horde' ? '#1e1210' : '#18243a');
  const grass = sky === 'curse' ? ['#1a1428', '#22183a', '#2c2048'] : sky === 'horde' ? ['#1e1a10', '#2a2414', '#36301a'] : ['#142414', '#1c3018', '#263e1e'];
  for (let y = horizon + 6; y < H; y++){
    const v = Math.min(2, Math.floor((y - horizon)/(field - horizon + 1)*2.4));
    L.rect(0, y, W, 1, grass[v]);
    if ((y & 3) === 0) for (let x = (y*7) % 5; x < W; x += 5 + ((x*13 + y) % 4)) L.rect(x, y, 1, 1, grass[Math.min(2, v + 1)]);
  }
  for (const [fx, n] of [[.06, 3], [.3, 1], [.52, 2]]) L.spr(`tree${n}`, fx*W, horizon + 10);
}

// where everyone is, at p (0 to 1) through the show
export function battleState(r, kind, p, W, gy){
  const march = ease(p/.2), end = ease((p - .72)/.28), foes = [];
  // one big beast (or one enormous Big Bad): it lumbers in alone, gets rattled but never runs early
  if (r.solo || (kind === 'bigbad' && r.giant)){
    const near = Math.round(W*(kind === 'bigbad' ? .3 : .38)), far = -90;
    let x = far + (near - far)*march, flip = false, alpha = 1;
    if (p > .72){
      if (r.outcome === 'rout'){ x += (far - near)*end; flip = true; }
      else if (r.outcome === 'shenanigans'){ x += (W*.86 - x)*end*.6; }
    }
    foes.push({x, y:gy + 6, flip, alpha, nervous:false, i:0, big:true});
    return {foes, fight:p > .5 && p < .72, n:1, shy:0, solo:true, rattled:kind !== 'bigbad' && (r.scared || 0) > 0};
  }
  const n = kind === 'bigbad' ? (r.kind === 'horde' ? 8 : 0) : Math.max(4, Math.min(12, Math.round((r.size || 20)/6)));
  const shy = kind === 'bigbad' ? 0 : Math.min(n - 1, Math.round(n*(r.scared || 0)/Math.max(1, r.size || 1)));
  for (let i = 0; i < n; i++){
    const rank = Math.floor(i/3), file = i % 3, nervous = i >= n - shy;
    const near = Math.round(W*.42 - rank*20 - file*6), far = -30 - rank*14;
    let x = far + (near - far)*march, y = gy - 10 + file*12, flip = false, alpha = 1;
    if (nervous && p > .22){ x += (far - near)*ease((p - .22)/.2); flip = true; }
    if (p > .72 && !nervous){
      if (r.outcome === 'rout'){ x += (far - near)*end; flip = true; }
      else if (r.outcome === 'shenanigans'){ x += (W*.86 - x)*end; alpha = 1 - end*.9; }   // they barge in through the door
    }
    foes.push({x, y, flip, alpha, nervous, i});
  }
  return {foes, fight:p > .5 && p < .72, n, shy};
}

export function drawPixelBattle(P, t, dt, tw){
  const r = replay.r, kind = replay.kind, p = Math.min(1, (t - replay.start)/REPLAY_SECONDS);
  const W = P.w, H = P.h, ps = P.scale, k = P.k, toArt = ps/k;
  const box = frame.getBoundingClientRect();
  const freeW = Math.max(60, Math.floor(((box.width || 1) - inset.r)/toArt)), freeH = Math.max(60, Math.floor(((box.height || 1) - inset.b)/toArt));
  const horizon = Math.round(freeH*.36), gy = Math.round(freeH*.62), sky = kind === 'bigbad' ? r.kind : 'night';
  const {built: T, canvas} = towerPicture(tw);
  // the sky, the hills and your tower don't move: cached in the static layer, which bloom reads
  P.static.cached(`battle:${W}x${H}:${freeW}x${freeH}:${sky}:${towerKey(tw)}`, L => {
    backdrop(L, W, H, horizon, gy, sky);
    L.x.drawImage(canvas, Math.round(freeW + 4 - T.cx), gy - 14 - T.ground);
  });
  P.layer.blit(P.static);
  P.bloomK = .35;
  // the lit tower windows still glow
  for (const f of T.floors) for (const w of f.windows) if (!w.small && f.y0 + gy - 14 - T.ground > -10) P.lights.push({x:w.x + freeW + 4 - T.cx, y:w.y + gy - 14 - T.ground, r:12, col:[255, 190, 110], a:.22});
  const st = battleState(r, kind, p, freeW, gy);
  // a Big Bad darkens the sky and fills it with its weather, then lifts
  if (kind === 'bigbad'){
    const storm = ease(p/.25)*(1 - ease((p - .8)/.2)*(r.outcome === 'shenanigans' ? .3 : 1)), col = FX[r.kind] || [255, 211, 110];
    P.layer.x.save(); P.layer.x.globalAlpha = .4*storm; P.layer.rect(0, 0, W, H, '#05040e'); P.layer.x.restore();
    const R = rand(3), n = Math.round(90*storm);
    for (let i = 0; i < n; i++){
      const sx = R()*W, sp = .4 + R()*.6, ph = (t*sp*.6 + R()) % 1, sy = ph*gy*1.1;
      if (r.kind === 'deluge'){ P.layer.rect(sx - ph*6, sy, 1, 4, hex(col)); }
      else if (r.kind === 'tempest'){ const x = (sx + t*90*sp) % W; P.layer.rect(x, sy*.8, 7 + (i % 3)*3, 1, hex(col)); }
      else if (r.kind === 'sky'){ if (i % 6 === 0){ const x = sx - ph*40; for (let k2 = 0; k2 < 5; k2++) P.layer.rect(x + k2, sy - k2, 1, 1, hex(col)); if (i % 18 === 0) P.lights.push({x, y:sy, r:10, col, a:.4}); } }
      else if (r.kind === 'curse' || r.kind === 'wild'){ const x = sx + Math.sin(t*2 + i)*8, y = gy - ph*gy*.9; P.layer.rect(x, y, 2, 2, hex(col)); if (i % 15 === 0) P.lights.push({x, y, r:8, col, a:.35}); }
      else P.layer.rect(sx, sy, 1, 3, hex(col));
    }
    P.lights.push({x:W*.4, y:horizon*.5, r:W*.5, col, a:.12*storm});
  }
  // the band
  for (const f of st.foes){
    P.layer.x.save(); P.layer.x.globalAlpha = f.alpha;
    let x = f.x; if (st.fight) x += Math.round(Math.sin(t*14 + f.i*1.7)*2);
    const fr = Math.floor(t*(p < .2 || f.flip ? 8 : 3) + f.i) % 2;
    if (kind === 'bigbad' && r.giant) drawGiant(P.layer, r.giant, x, f.y, {frame:fr, flip:f.flip});
    else drawFoe(P.layer, kind === 'bigbad' ? 'knights' : r.foe, x, f.y, {frame:fr, flip:f.flip});
    P.layer.x.restore();
  }
  // your side: you, up to two friends who stood with you, and a couple of minions
  const look = tw.look, wx = Math.round(freeW*.68), friends = (r.with || []).slice(0, 2);
  P.lights.push(...drawWizard(P.layer, look, wx, gy, {flip:true, frame:st.fight ? 2 + (Math.floor(t*6) & 1) : Math.floor(t*1.5) % 2}));
  friends.forEach((name, i) => P.lights.push(...drawWizard(P.layer, friendLook(name), wx + 14 + i*12, gy + 16 + i*4, {flip:true, frame:Math.floor(t*1.5 + i) % 2})));
  for (let m = 0; m < 2; m++) drawMinion(P.layer, m, wx - 16 - m*10, gy + 8 + m*5, {frame:Math.floor(t*6 + m) % 3, flip:true});
  // spells arc from the staff to the band while they clash
  const spell = SPELL[look.school] || SPELL.fire, targets = st.foes.filter(f => !f.nervous);
  if (st.fight && targets.length){
    for (let s = 0; s < 3; s++){
      const ph = (t*1.6 + s/3) % 1, tg = targets[(Math.floor(t*1.6 + s/3) + s) % targets.length];
      const sx = wx - 9, sy = gy - 42, ex = tg.x, ey = tg.y - (tg.big ? 40 : 14), x = sx + (ex - sx)*ph, y = sy + (ey - sy)*ph - Math.sin(ph*Math.PI)*24;
      for (let tr = 0; tr < 5; tr++){ const q = Math.max(0, ph - tr*.03), tx = sx + (ex - sx)*q, ty = sy + (ey - sy)*q - Math.sin(q*Math.PI)*24; P.layer.rect(tx, ty, tr ? 1 : 2, tr ? 1 : 2, tr % 2 ? hex(spell) : '#fff4d0'); }
      P.lights.push({x, y, r:9, col:spell, a:.6});
      if (ph > .9) P.lights.push({x:ex, y:ey, r:18, col:[255, 230, 170], a:.7});
    }
  }
  // the words: this round's beat at the top, who came and how it ended below
  const beats = replayBeats(kind, r).filter(([a, b]) => p >= a && p < b);
  const word = p > .75 ? (kind === 'bigbad' ? {rout:'Held off!', standoff:'Weathered it', shenanigans:'What a mess!'} : {rout:'Routed!', standoff:'A Standoff', shenanigans:'Shenanigans!'})[r.outcome] || '' : '';
  const shyNow = p > .22 && p < .5 ? (st.rattled ? st.foes : st.foes.filter(f => f.nervous)).slice(0, 1) : [];   // one label says it for the lot
  P.post.push((c, ps2) => {
    const kk = ps2/toArt, cw = freeW*toArt;   // canvas px per CSS px; the free width in CSS px
    c.save(); c.setTransform(kk, 0, 0, kk, 0, 0);
    const win = (x, y, w, h) => { c.fillStyle = 'rgba(16,20,58,.88)'; c.strokeStyle = '#c9a24a'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); c.stroke(); };
    // the band's name and size, top left
    const title = kind === 'bigbad' || st.solo ? r.name : `${r.name}${st.n ? ` ×${Math.max(0, st.n - (p > .4 ? st.shy : 0))}` : ''}`;
    // the band's window sits on the field below them, clear of the chips along the top
    c.font = '700 17px Almendra, serif'; const tw2 = Math.min(cw - 24, c.measureText(title).width + 24), ty = (gy + 30)*toArt;
    win(12, ty, tw2, 34); c.fillStyle = '#f0e8ff'; c.textAlign = 'left'; c.fillText(title, 24, ty + 23, tw2 - 24);
    for (const [, , words] of beats){
      c.font = '600 15px "Alegreya Sans", sans-serif'; const bw = Math.min(cw - 24, c.measureText(words).width + 28);
      const by = horizon*toArt - 24; win((cw - bw)/2, by, bw, 30); c.fillStyle = '#e8f4ff'; c.textAlign = 'center'; c.fillText(words, cw/2, by + 20, bw - 20);
    }
    for (const f of shyNow){ c.font = '700 14px Almendra, serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,8,30,.85)';
      const say = f.big ? 'Rattled!' : 'Scared off!', x = f.x*toArt, y = (f.y - (f.big ? 90 : 36))*toArt - Math.abs(Math.sin(t*6 + f.i))*6; c.strokeText(say, x, y); c.fillStyle = '#ffd36e'; c.fillText(say, x, y); }
    if (word){
      c.globalAlpha = ease((p - .75)/.1); c.font = '700 36px Almendra, serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(10,8,30,.85)';
      const y = (gy - 62)*toArt; c.strokeText(word, cw/2, y); c.fillStyle = r.outcome === 'shenanigans' ? '#ff9a7a' : '#ffd36e'; c.fillText(word, cw/2, y);
    }
    c.restore();
  });
  window.wbBattle = {kind, p, foes:st.foes.length, solo:!!st.solo, rattled:!!st.rattled, shy:st.shy, fight:st.fight, word, friends:friends.length, sky};
}
