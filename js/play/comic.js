// Comic book touches on the battle replay (js/play/pixelbattle.js): POW! bursts where spells land,
// speed lines behind anyone in a hurry, flop sweat on the nervous ones, a shout bubble when they
// lose their nerve, dizzy stars over a routed band, a battle cry from you, sound words in a Big
// Bad's sky, a "Meanwhile..." caption to open, and focus lines behind the result.
//
// Every battle is printed in one ink (a colour scheme) and draws its words from the lists below,
// both picked from the battle's id, so the same replay always looks the same and two battles
// rarely match. To freshen things up later, add an ink to INKS or words to WORDS: nothing else
// needs to change. Nothing here is a game number; it only decorates what the server decided.
import { hash } from '../figures.js';
import { reduce } from '../art.js';

const ease = x => x < 0 ? 0 : x > 1 ? 1 : x*x*(3 - 2*x);

// burst: the starburst behind a sound word; edge: its outline; word/line: the lettering and its
// outline; dots: the halftone dots printed on the burst; bubble: speech bubbles; caption: the box.
// Contrast rules (checked by tests/e2e/pixelbattle.spec.js, see readable() below): a word and its
// outline differ by 4.5 to 1 or more, and the outline stands out from the burst by 3 to 1 (or the
// word itself does by 7 to 1). Dark letters with a dark outline melt together: Shawn found a purple
// Routed! on lime unreadable on a phone.
export const INKS = {
  pulp:      {burst:'#ffd23e', edge:'#1a0e08', word:'#ff4a2a', line:'#1a0e08', dots:'rgba(224,48,28,.32)', bubble:'#fff8e6', caption:'#ffe27a', text:'#1a0e08'},
  inkwash:   {burst:'#fdfbf2', edge:'#14121c', word:'#14121c', line:'#fdfbf2', dots:'rgba(20,18,28,.22)', bubble:'#fdfbf2', caption:'#e8e4d4', text:'#14121c'},
  moonlight: {burst:'#7ef0ff', edge:'#1c1060', word:'#ff3fae', line:'#1c1060', dots:'rgba(28,16,96,.3)', bubble:'#f2ecff', caption:'#c8b8ff', text:'#1c1060'},
  vellum:    {burst:'#f2dfae', edge:'#4a2810', word:'#ff6a3a', line:'#2a1206', dots:'rgba(110,60,20,.28)', bubble:'#fbf1d6', caption:'#e9cf8e', text:'#3a1e0a'},
  goblin:    {burst:'#b6ff5a', edge:'#14260c', word:'#f2d4ff', line:'#2a0a3a', dots:'rgba(20,38,12,.28)', bubble:'#f4ffe6', caption:'#d8ff9e', text:'#14260c'},
};
export const WORDS = {
  // where a spell lands, by the caster's school
  hit: {
    fire:     ['FWOOSH!', 'WHUMPF!', 'SIZZLE!', 'KA-BLAM!', 'SCORCH!', 'FOOMP!'],
    hedge:    ['THWACK!', 'SPROING!', 'WHAP!', 'THORNK!', 'BLOOM!', 'SPLORT!'],
    seeing:   ['ZING!', 'BZZT!', 'PEW!', 'GLINT!', 'ZAP!', 'TWINKLE!'],
    trickery: ['BOING!', 'PFFT!', 'HONK!', 'POOF!', 'WHEE!', 'SQUEAK!'],
    weather:  ['KRAKOOM!', 'WHOOSH!', 'ZZAP!', 'BRRR!', 'FWASH!', 'PLINK!'],
  },
  // drifting through a Big Bad's sky, by its kind
  storm: {
    deluge:  ['SPLOOSH!', 'DRIP DRIP', 'GLUG!', 'SPLASH!', 'SLOSH!'],
    tempest: ['WHOOOSH!', 'KRAKOOM!', 'HOWWWL!', 'RUMBLE', 'FLAP FLAP'],
    curse:   ['WooOOoo', 'eerie...', 'SHIVER', 'GLOOM!', 'oooOOH'],
    sky:     ['KA-THOOM!', 'FWEEE!', 'BOOM!', 'ZOOM!', 'TWINKLE'],
    horde:   ['STOMP!', 'CLANK!', 'HUP HUP!', 'TRAMP!', 'HONK!'],
    wild:    ['SKRITCH!', 'RUSTLE!', 'CHOMP!', 'HOOT!', 'SNUFFLE'],
    blight:  ['WILT...', 'CRINKLE', 'SHRIVEL!', 'drooop', 'SIGH'],
    dragon:  ['ROAAAR!', 'FWOOSH!', 'WHUMP WHUMP', 'SNORT!', 'KRAKA-THOOM!'],
    colossus:['THOOM...', 'THOOM...', 'RUMBLE', 'CREAK', 'STOMP!'],
    rift:    ['VWORP!', 'SHLOOP!', 'POP!', 'BWAAMP', 'ZZWOOP!'],
    visitors:['BEEP BOOP', 'WOOOooo', 'BLEEP!', 'HUMMMM', 'ZWEEP!'],
    season:  ['DRIP...', 'PHEW!', 'BRRR!', 'BZZZ', 'SIZZLE'],
    plainfolk:['TUT TUT', 'HMPH!', 'AHEM!', 'SHUSH!', 'TSK!'],
    recruiters:['SIGN HERE!', 'FREE PENS!', 'PSST!', 'APPLY NOW!', 'BENEFITS!'],
    rustlers:['SWOOSH!', 'GOTCHA!', 'WHIFF!', 'SNAG!', 'HUP HUP!'],
    developers:['KA-CHING!', 'BEEP BEEP', 'THUNK!', 'STAMP!', 'SOLD!'],
    feast:   ['GLORP!', 'NOM NOM', 'SPLUT!', 'BURP!', 'ROLL ROLL'],
    carnival:['OOM-PAH!', 'TA-DAA!', 'HONK HONK', 'TOOT!', 'ENCORE!'],
    slumber: ['zzz...', 'YAAAWN', 'snore...', 'mumble', 'ZZZ'],
  },
  // and the ones whose kind covers too much ground (a heatwave does not go BRRR)
  own: {
    endless_summer:['PHEW!', 'SIZZLE', 'DRIP...', 'MELT!', 'BASK!'],
    july_snow:   ['BRRR!', 'FLUMP!', 'CRUNCH', 'FWUMP', 'JINGLE'],
    lost_glacier:['DRIP...', 'CREEEAK', 'PLINK', 'SNIFF', 'CRACK!'],
    bee_strike:  ['BZZZ', 'BZZT!', 'HMPH!', 'BZZ BZZ', 'STRIKE!'],
  },
  eek:     ['Eep!', 'Gulp!', 'Nope!', 'Yikes!', 'Mummy!', 'Scared off!', 'Run away!', 'Not paid enough!'],
  rattled: ['Rattled!', 'Spooked!', 'Gulp!', 'Wobbly!', 'Oh dear.', 'Uh oh.'],
  cry: {
    fire:     ['Have at you!', 'Feel the heat!', 'Mind the eyebrows!'],
    hedge:    ['Off my lawn!', 'Root and branch!', 'Leaf it to me!'],
    seeing:   ['Saw that coming!', 'Begone!', 'I foresaw this!'],
    trickery: ['Surprise!', 'Look over there!', 'Pull my finger!'],
    weather:  ['Brace yourselves!', 'Not today!', 'Storm’s coming!'],
  },
  meanwhile: ['Meanwhile, at the foot of the tower...', 'Suddenly...', 'Later that same hour...', 'It began, as these things do, with a knock.', 'Elsewhere, a kettle was boiling...'],
};
const INK_KEYS = Object.keys(INKS);
// WCAG contrast ratio of two #rrggbb colours, 1 to 21
export function contrast(a, b){
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)/255).map(v => v <= .03928 ? v/12.92 : ((v + .055)/1.055)**2.4)
    .reduce((s, v, i) => s + v*[.2126, .7152, .0722][i], 0);
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + .05)/(Math.min(x, y) + .05);
}
// every ink's lettering against what it sits on: the reasons any of them fall short (none, we hope)
export function readable(I){
  const bad = [];
  if (contrast(I.word, I.line) < 4.5) bad.push('word melts into its outline');
  if (contrast(I.line, I.burst) < 3 && contrast(I.word, I.burst) < 7) bad.push('word lost on its burst');
  if (contrast(I.text, I.bubble) < 7) bad.push('bubble text');
  if (contrast(I.text, I.caption) < 7) bad.push('caption text');
  if (contrast(I.burst, I.edge) < 4.5) bad.push('sky words');
  return bad;
}
const pick = (list, seed) => list[seed % list.length];

// the battle's ink and words: the same every time this battle plays
export function comicPlan(r, kind, school){
  const seed = hash(`${kind}:${r.id || r.name || ''}`), sch = WORDS.hit[school] ? school : 'fire';
  return {seed, ink:INK_KEYS[seed % INK_KEYS.length], school:sch, caption:pick(WORDS.meanwhile, seed >>> 5),
    cry:pick(WORDS.cry[sch], seed >>> 9), shout:pick(r.solo || (kind === 'bigbad' && r.giant) ? WORDS.rattled : WORDS.eek, seed >>> 13)};
}
// a word for one moment (a hit, a gust): different moments get different words
export const word = (list, seed, i) => list[hash(`${seed}:${i}`) % list.length];

// the spells in flight, as pixelbattle.js draws them, and the hits they make; each hit stays
// on screen a moment after it lands
export function hits(t, targets){
  const out = [];
  if (!targets.length) return out;
  for (let s = 0; s < 3; s++){
    const cyc = t*1.6 + s/3, h = Math.floor(cyc), ph = cyc - h;
    const idx = ph >= .9 ? h : ph < .32 ? h - 1 : null;
    if (idx == null || ((idx*3 + s) & 1)) continue;   // every other hit gets a burst, so it never crowds
    out.push({tg:targets[(((idx + s) % targets.length) + targets.length) % targets.length], id:idx*3 + s, age:ph >= .9 ? ph - .9 : ph + .1});
  }
  return out;
}

// who is running: those who lost their nerve, a routed band, a routed beast
const fleeing = (f, p, r) => f.flip && ((f.nervous && p > .22 && p < .44) || (p > .72 && r.outcome === 'rout'));
const head = f => f.y - (f.top || (f.big ? 70 : 24));

// behind the figures, on the pixel layer: speed lines
export function comicUnder(L, st, p, t, r){
  let lines = 0;
  for (const f of st.foes){
    const run = fleeing(f, p, r), come = p > .02 && p < .2;
    if (!run && !come) continue;
    const dir = run ? 1 : -1, big = f.big ? 3 : 1;   // lines trail behind: left while coming in, right while running away
    L.x.save(); L.x.globalAlpha = .55*f.alpha;
    for (let k = 0; k < 3 + big; k++){
      const len = 6 + ((f.i*7 + k*5) % 9)*big, y = f.y - 4 - k*(f.big ? 14 : 5), wob = reduce ? 0 : Math.round(Math.sin(t*20 + k))*2;
      L.rect(f.x + dir*(6*big + 2 + wob) + (dir < 0 ? -len : 0), y, len, 1, k & 1 ? '#c8d0ff' : '#ffffff');
      lines++;
    }
    L.x.restore();
  }
  return lines;
}

// over the figures, on the pixel layer: flop sweat on the nervous ones, dizzy stars over a routed band
export function comicOver(P, st, p, t, r){
  const L = P.layer; let sweat = 0, stars = 0;
  const nervy = st.solo ? (st.rattled && p > .2 && p < .5 ? st.foes : []) : st.foes.filter(f => f.nervous && p > .14 && p < .42);
  for (const f of nervy){
    const big = f.big ? 2 : 1, hy = head(f);
    for (let d = 0; d < 2 + big; d++){
      const q = reduce ? .4 : (t*1.7 + d/(2 + big) + f.i*.37) % 1, side = d & 1 ? 1 : -1;
      const x = f.x + side*(3*big + q*7*big), y = hy + q*q*16*big - q*7*big;
      L.x.save(); L.x.globalAlpha = (1 - q)*f.alpha;
      L.rect(x, y, big, 2*big, '#8fd8ff'); L.rect(x, y, big, big, '#ffffff');
      L.x.restore(); sweat++;
    }
  }
  if (p > .74 && r.outcome === 'rout') for (const f of st.foes.filter(g => !g.nervous).slice(0, 6)){
    const big = f.big ? 2 : 1;
    for (let k = 0; k < 3; k++){
      const a = (reduce ? 0 : t*5) + k*2.09, x = f.x + Math.cos(a)*6*big, y = head(f) - 5*big + Math.sin(a)*2*big;
      L.x.save(); L.x.globalAlpha = f.alpha*(Math.sin(a) > -.3 ? 1 : .5);
      L.rect(x - 1, y, 3, 1, '#ffe27a'); L.rect(x, y - 1, 1, 3, '#ffe27a');
      L.x.restore(); stars++;
      if (k === 0) P.lights.push({x, y, r:5, col:[255, 226, 122], a:.35});
    }
  }
  return {sweat, stars};
}

// ---------------------------------------------------------------- smooth drawing, in CSS px
const dotCache = {};
function dots(c, ink){
  if (dotCache[ink]) return dotCache[ink];
  const cv = document.createElement('canvas'); cv.width = cv.height = 6;
  const x = cv.getContext('2d'); x.fillStyle = INKS[ink].dots; x.beginPath(); x.arc(1.5, 1.5, 1.2, 0, 7); x.arc(4.5, 4.5, 1.2, 0, 7); x.fill();
  return (dotCache[ink] = c.createPattern(cv, 'repeat'));
}
// a spiky starburst with a sound word on it; pop runs 0 to 1 as it appears
export function burst(c, x, y, text, ink, o = {}){
  const I = INKS[ink], size = o.size || 18, seed = o.seed || 0;
  c.save(); c.translate(x, y); c.rotate(o.rot || 0);
  const pop = reduce ? 1 : o.pop == null ? 1 : o.pop, sc = pop < 1 ? .4 + pop*.8 : 1.2 - Math.min(.2, (pop - 1)*.4);
  c.scale(sc, sc); c.globalAlpha *= o.alpha == null ? 1 : o.alpha;
  c.font = `italic 800 ${size}px "Alegreya Sans", sans-serif`;
  const tw = c.measureText(text).width, rx = tw/2 + size*.9, ry = size*1.25, n = 14;
  c.beginPath();
  for (let i = 0; i < n*2; i++){
    const a = i/(n*2)*Math.PI*2, k = i & 1 ? .66 : 1 + ((hash(`${seed}:${i}`) % 100)/100)*.28;
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a)*rx*k, Math.sin(a)*ry*k);
  }
  c.closePath(); c.fillStyle = I.burst; c.fill();
  c.fillStyle = dots(c, ink); c.fill();
  c.lineWidth = 2.5; c.strokeStyle = I.edge; c.lineJoin = 'round'; c.stroke();
  // a hard drop shadow, then a thick outline, then the letters: they read on any burst
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = Math.max(3.5, size/4.5);
  const sh = Math.max(1.5, size/14);
  c.strokeStyle = I.line; c.fillStyle = I.line; c.strokeText(text, sh, 1 + sh); c.fillText(text, sh, 1 + sh);
  c.strokeText(text, 0, 1); c.fillStyle = I.word; c.fillText(text, 0, 1);
  c.restore();
  return {w:rx*2*sc, h:ry*2*sc};
}
// a speech bubble with its tail pointing at (tx, ty); jag makes it a shout
export function bubble(c, x, y, text, ink, tx, ty, o = {}){
  const I = INKS[ink], size = o.size || 14;
  c.save(); c.font = `${o.jag ? 'italic 800' : '700'} ${size}px "Alegreya Sans", sans-serif`;
  const w = c.measureText(text).width + 18, h = size + 14, l = x - w/2, t = y - h/2;
  c.beginPath();
  if (o.jag){
    const pts = 18;
    for (let i = 0; i < pts; i++){
      const a = i/pts*Math.PI*2, k = i & 1 ? 1 : 1.18;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a)*w*.58*k, y + Math.sin(a)*h*.72*k);
    }
    c.closePath();
  } else c.roundRect(l, t, w, h, h/2);
  // the tail
  // (none when the speaker is behind the bubble: it would fold up inside and strike out the word)
  const bx = Math.max(l + 10, Math.min(l + w - 10, tx)), by = ty > y ? t + h - 2 : t + 2, clear = Math.abs(ty - y) > h*(o.jag ? .9 : .6);
  if (clear){ c.moveTo(bx - 6, by); c.lineTo(tx, ty); c.lineTo(bx + 6, by); }
  c.fillStyle = I.bubble; c.strokeStyle = I.edge; c.lineWidth = 2; c.lineJoin = 'round'; c.fill(); c.stroke();
  // paint over the outline where the tail joins, so the tail opens into the bubble
  if (clear){ c.beginPath(); c.moveTo(bx - 5, by); c.lineTo(bx + (tx - bx)*.35, by + (ty - by)*.35); c.lineTo(bx + 5, by); c.fill(); }
  c.fillStyle = I.text; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1);
  c.restore();
  return w;
}
// how far a bubble reaches from its middle, its points included
function bubbleReach(c, text, o = {}){
  const size = o.size || 14; c.save(); c.font = `${o.jag ? 'italic 800' : '700'} ${size}px "Alegreya Sans", sans-serif`;
  const w = c.measureText(text).width + 18, h = size + 14; c.restore();
  return o.jag ? {rx:w*.69, ry:h*.86} : {rx:w/2, ry:h/2};
}
// where a bubble goes so that it hides nobody's face. who and crowd are drawn figures {x, top, half, tall}
// in CSS px. Over the speaker's head is best, then over the heads of everyone near, then beside the
// speaker's face; with no clear spot left, the one that hides the least. tx, ty: where its tail points.
export function bubbleSpot(who, crowd, reach, area){
  const {rx, ry} = reach, gap = 9, keep = x => Math.max(rx + 6, Math.min(area.w - rx - 6, x));
  const face = f => ({x0:f.x - f.half, x1:f.x + f.half, y0:f.top, y1:f.top + f.tall*.55}), all = [who, ...crowd.filter(f => f !== who)].map(face);
  const hides = s => all.reduce((n, f) => n + Math.max(0, Math.min(s.x + rx, f.x1) - Math.max(s.x - rx, f.x0))*Math.max(0, Math.min(s.y + ry, f.y1) - Math.max(s.y - ry, f.y0)), 0);
  const x = keep(who.x), near = all.filter(f => f.x1 > x - rx && f.x0 < x + rx), high = Math.min(...near.map(f => f.y0)), over = {tx:who.x, ty:who.top + Math.min(8, who.tall*.12)};
  const level = who.top + who.tall*.3, side = d => ({x:who.x + d*(who.half + rx + gap), y:Math.max(area.top + ry, level), tx:who.x + d*who.half*.7, ty:level + 4});
  const spots = [{x, y:who.top - ry - gap, ...over}, {x, y:high - ry - gap, ...over}, side(1), side(-1)]
    .filter(s => s.y - ry >= area.top && s.x - rx >= 0 && s.x + rx <= area.w);
  spots.push({x, y:Math.max(area.top + ry, who.top - ry - gap), ...over});
  let best = null; for (const s of spots){ s.hides = hides(s); if (!best || s.hides < best.hides - 1) best = s; }
  return best;
}
// the narrator's box, top left
export function caption(c, x, y, text, ink, maxW){
  const I = INKS[ink];
  c.save(); c.font = 'italic 700 13px "Alegreya Sans", sans-serif';
  const w = Math.min(maxW, c.measureText(text).width + 20);
  c.fillStyle = I.caption; c.strokeStyle = I.edge; c.lineWidth = 2; c.fillRect(x, y, w, 26); c.strokeRect(x, y, w, 26);
  c.fillStyle = I.text; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, x + 10, y + 14, w - 20);
  c.restore();
  return w;
}
// lines rushing in from the edges toward (cx, cy), like a comic's big moment
export function focusLines(c, cx, cy, w, h, seed, alpha){
  const n = 44, R = Math.hypot(w, h);
  c.save(); c.globalAlpha = alpha; c.fillStyle = 'rgba(255,240,205,.32)';
  for (let i = 0; i < n; i++){
    const v = hash(`${seed}:f${i}`), a = (i + (v % 100)/120)/n*Math.PI*2, r0 = 110 + (v >>> 8) % 80, wid = .008 + ((v >>> 16) % 8)/1000;
    c.beginPath(); c.moveTo(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0*.6);
    c.lineTo(cx + Math.cos(a - wid)*R, cy + Math.sin(a - wid)*R); c.lineTo(cx + Math.cos(a + wid)*R, cy + Math.sin(a + wid)*R); c.closePath(); c.fill();
  }
  c.restore();
  return n;
}

// everything drawn smooth on top, in CSS px. g holds the scene: toArt (CSS px per art px), cw (free
// width in CSS px), horizon, gy, st, p, t, r, kind, wx (your x, art px), targets, word (the result)
export function comicPost(c, g, plan){
  const {toArt, cw, st, p, t, r, kind} = g, ink = plan.ink, out = {bursts:0, storm:0, words:[], focus:0, caption:false, cry:false, shout:false};
  const A = v => v*toArt;
  // the opening caption
  if (p < .16){
    c.save(); c.globalAlpha = 1 - ease((p - .12)/.04);
    caption(c, 12, Math.max(64, A(g.horizon) - 70), plan.caption, ink, cw - 24); c.restore(); out.caption = true;
  }
  // sound words drifting through a Big Bad's sky
  if (kind === 'bigbad' && p > .22 && p < .8){
    const list = WORDS.own[r.giant] || WORDS.storm[r.kind] || WORDS.storm.horde;
    for (let j = 0; j < 2; j++){
      const cyc = t/1.8 + j*.5, n = Math.floor(cyc), age = cyc - n, v = hash(`${plan.seed}:s${n}:${j}`);
      // one word keeps to the upper left, the other to the lower right, so they never land on each other
      const x = cw*((j ? .6 : .17) + (v % 18)/100), top = Math.max(A(g.horizon)*.38, (g.top || 0) + 44), y = top + (A(g.horizon)*.8 - top)*(j ? .62 : 0) + ((v >>> 8) % 12) - (reduce ? 0 : age*14);
      c.save(); c.globalAlpha = Math.sin(age*Math.PI)*.9; c.translate(x, y); c.rotate(((v >>> 16) % 30 - 15)/100);
      c.font = 'italic 800 22px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = INKS[ink].edge;
      const sw = word(list, plan.seed, `s${n}:${j}`); c.strokeText(sw, 0, 0); c.fillStyle = INKS[ink].burst; c.fillText(sw, 0, 0);
      c.restore(); out.storm++; out.words.push({x, y, text:sw});
    }
  }
  // your battle cry as the fight begins
  if (p > .5 && p < .61){
    const s = bubbleSpot({x:A(g.wx), top:A(g.gy - 60), half:A(16), tall:A(60)}, [], bubbleReach(c, plan.cry), {w:cw, top:Math.max(56, g.top || 0)});
    c.save(); c.globalAlpha = ease((p - .5)/.02)*(1 - ease((p - .58)/.03)); bubble(c, s.x, s.y, plan.cry, ink, s.tx, s.ty); c.restore(); out.cry = true;
  }
  // POW! where the spells land
  if (st.fight) for (const h of hits(t, g.targets)){
    const v = hash(`${plan.seed}:h${h.id}`), size = h.tg.big ? 22 : 16;
    burst(c, A(h.tg.x) + ((v % 17) - 8), A(h.tg.y - (h.tg.big ? 44 : 16)) - ((v >>> 5) % 12), word(WORDS.hit[plan.school], plan.seed, `h${h.id}`), ink,
      {size, seed:v, rot:((v >>> 10) % 50 - 25)/100, pop:h.age/.08, alpha:1 - ease((h.age - .3)/.12)});
    out.bursts++;
  }
  // the nervous ones shout as they bolt (one shout says it for the lot)
  const shy = p > .22 && p < .5 ? (st.rattled ? st.foes : st.foes.filter(f => f.nervous)).slice(0, 1) : [];
  for (const f of shy){
    const box = q => ({x:A(q.x), top:A(q.y - (q.tall || (q.big ? 80 : 34))), half:A((q.wide || (q.big ? 60 : 24))*.5), tall:A(q.tall || (q.big ? 80 : 34))});
    const who = box(f), reach = bubbleReach(c, plan.shout, {jag:true, size:15}), s = bubbleSpot(who, st.foes.filter(q => q !== f && q.alpha > .2).map(box), reach, {w:cw, top:Math.max(56, g.top || 0)});
    const hop = reduce ? 0 : Math.abs(Math.sin(t*6 + f.i))*4;   // it bounces, always away from the face
    if (who.x > -who.half){ bubble(c, s.x, s.y - hop, plan.shout, ink, s.tx, s.ty, {jag:true, size:15}); out.shoutAt = {x:s.x, y:s.y, rx:reach.rx, ry:reach.ry, face:{x0:who.x - who.half, x1:who.x + who.half, y0:who.top, y1:who.top + who.tall*.55}}; }
    out.shout = true;
  }
  // the result, in a burst for a Rout or Shenanigans, with lines rushing in behind it
  if (g.word){
    const fade = ease((p - .75)/.1), y = Math.min(A(g.gy - 62), A(g.horizon - 6));   // over the hills, clear of everyone's faces
    // the lines flash in with the word, then settle back so the field shows through
    out.focus = focusLines(c, cw/2, y, cw, A(g.gy)*2, plan.seed, fade*(1 - .65*ease((p - .84)/.08))*(r.outcome === 'standoff' ? .6 : 1));
    c.save(); c.globalAlpha = fade;
    if (r.outcome === 'standoff'){
      c.font = '700 36px Almendra, serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(10,8,30,.85)';
      c.strokeText(g.word, cw/2, y); c.fillStyle = '#ffd36e'; c.fillText(g.word, cw/2, y);
    } else burst(c, cw/2, y - 10, g.word, ink, {size:Math.min(32, cw/12), seed:plan.seed, rot:r.outcome === 'shenanigans' ? -.08 : .05, pop:(p - .75)/.025});
    c.restore();
  }
  return out;
}
