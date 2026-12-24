// Pixel characters, stacked from atlas layers (tools/art/figures.py draws them).
// Every function draws on a pixel Layer (js/pixel.js) with the figure's feet at (x, y)
// and returns where its lights are, so the screen can add them to P.lights.
import { sprite } from './pixel.js';

export const SCHOOLS = ['fire', 'hedge', 'seeing', 'trickery', 'weather'];
export const FACES = ['lit', 'shadow'];   // lit is the default; a shadowed face hides under the hat with glowing eyes
export const LOOK = {hat:['cone', 'bent', 'wide', 'hood', 'crown'], beard:['long', 'forked', 'short', 'none'], robe:['bell', 'slim', 'cloak'], staff:['orb', 'crook', 'crystal']};
export const SKIN_TONES = 5, HAIR_COLOURS = 5, TUNICS = 6, MINION_TINTS = 5;
export const HAIR_STYLES = ['short', 'long', 'bun', 'curly'];
export const PROPS = ['book', 'scroll', 'cup', 'broom', 'ladle', 'hammer', 'bellows', 'quill', 'pot', 'basket', 'watering', 'telescope'];
// every attacker in wb.foes (tests check the two lists match)
export const FOES = ['auditors', 'banshees', 'bards', 'centaurs', 'choir', 'cyclopes', 'damp', 'dragon', 'dwarves', 'eagle', 'elves', 'fairies', 'frogs', 'gargoyles', 'geese', 'ghosts', 'giant', 'gnomes', 'golem', 'golfers', 'griffin', 'hydra', 'imps', 'knights', 'kraken', 'makers', 'medusas', 'merfolk', 'mimics', 'minotaur', 'orcs', 'pegasus', 'phoenix', 'pirates', 'rivals', 'skeletons', 'snails', 'sphinx', 'trolls', 'unicorns', 'vampires', 'weeds', 'werewolves', 'witches', 'wyvern', 'yeti'];
// every Big Bad has a picture of its own (tools/art/bosses.py), named by its key in wb.bigbad_variants
export const GIANTS = ['academy_open_day', 'auditor_general', 'backwards_tuesday', 'baron_helpers', 'bay_dragon', 'bee_strike', 'bottomless_pie', 'butterfly_nets',
  'careers_fair', 'cheese_wheel', 'critic_dragon', 'crowded_rift', 'custard', 'damp_portal', 'drizzle', 'dust_guild', 'eclipse', 'encore_carnival',
  'endless_summer', 'enormous_newt', 'fountain', 'gale', 'giant_puppets', 'giggles', 'grand_army', 'gravity_holiday', 'great_honking', 'great_yawn',
  'hat_collectors', 'hiccups', 'hoard_dragon', 'island_turtle', 'jelly_meteor', 'july_snow', 'knitting_circle', 'late_tortoise', 'leaf_blight',
  'loose_dreams', 'loose_lullaby', 'lost_comet', 'lost_glacier', 'lost_parade', 'luxury_flats', 'moon_nap', 'mountain_moth', 'nap_dragon', 'nice_shoes',
  'odd_socks', 'opinion_mushrooms', 'ordinary_society', 'parking_lords', 'rearranging_wind', 'reflections', 'rhymes', 'risen_bread', 'runaway_colours',
  'sensible_march', 'shy_thunder', 'sock_portal', 'soup_rain', 'sparkle_committee', 'star_saucer', 'star_shuffle', 'strip_mall', 'talent_show',
  'talking_echoes', 'tall_visitors', 'teacups', 'tide', 'tidy_tornado', 'walking_hill'];
// the ones that roll a look come in skins, picked by what they rolled; the first is the plain one
const DRAGON = ['crimson', 'azure', 'golden', 'emerald', 'violet'], TURTLE = ['mossy', 'blossoming', 'snowy', 'coral'], SAUCER = ['silver', 'copper'];
export const GIANT_SKINS = {bay_dragon:DRAGON, critic_dragon:DRAGON, hoard_dragon:DRAGON, nap_dragon:DRAGON, island_turtle:TURTLE, late_tortoise:TURTLE,
  star_saucer:SAUCER, hat_collectors:SAUCER, enormous_newt:['pink', 'golden', 'midnight', 'olive'], mountain_moth:['pale', 'luna', 'rosy'],
  bottomless_pie:['gooseberry', 'treacle', 'cheese_and_onion', 'mushroom', 'rhubarb'],
  crowded_rift:['polite_squids', 'lobsters_in_hats', 'very_small_knights', 'singing_teapots', 'sulking_clouds']};
// where a dragon breathes from (sprite pixels from its feet, facing right)
export const GIANT_MOUTH = {bay_dragon:[62, -112], critic_dragon:[62, -112], hoard_dragon:[62, -112], nap_dragon:[84, -34]};
// how high the ones that fly hang in the air; they bob there
export const GIANT_HOVER = {star_saucer:34, hat_collectors:34, mountain_moth:22, gale:22, lost_comet:24, moon_nap:16, eclipse:0, teacups:12, giggles:14, gravity_holiday:18};
// the ones that shine: [how far up, radius, colour, strength]
export const GIANT_GLOW = {endless_summer:[70, 95, [255, 180, 80], .3], eclipse:[70, 90, [255, 170, 70], .26], lost_comet:[60, 80, [120, 200, 255], .24], jelly_meteor:[70, 80, [255, 140, 60], .24],
  moon_nap:[70, 85, [255, 246, 200], .22], star_shuffle:[65, 80, [255, 220, 120], .24], mountain_moth:[36, 40, [255, 220, 130], .4], crowded_rift:[65, 85, [190, 110, 255], .3],
  sock_portal:[55, 60, [190, 110, 255], .3], damp_portal:[65, 75, [140, 110, 255], .22], reflections:[70, 75, [150, 230, 255], .22], sparkle_committee:[80, 60, [220, 150, 255], .22]};
// what a Big Bad rolled that changes how it looks: a colour, a pie's filling, who came through the rift
export const giantLook = traits => { const t = traits || {}; return t.colour || t.pie || t.crew || ''; };
// the skin that look asks for ('Polite Squids' -> 'polite_squids'), or the plain one; null when there is only one
export const giantSkin = (key, look) => { const s = String(look || '').toLowerCase().replace(/\W+/g, '_'), l = GIANT_SKINS[key]; return !l ? null : l.includes(s) ? s : l[0]; };
// each school's light, for staff orbs and eyes
export const LIGHT = {fire:[255, 177, 90], hedge:[166, 242, 138], seeing:[156, 198, 255], trickery:[255, 158, 232], weather:[143, 246, 238]};

// a small stable hash, so a wizard or apprentice without a stored choice still always looks the same
export function hash(s){ let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
const pick = (list, v, seed) => list.includes(v) ? v : list[seed % list.length];
const idx = (v, n, seed) => Number.isInteger(v) && v >= 0 && v < n ? v : seed % n;

// a look as stored ({school, hat, beard, robe, staff}, maybe skin, hair and face) made complete
export function wizardLook(look = {}){
  const seed = hash(`${look.school}${look.hat}${look.beard}${look.robe}${look.staff}`);
  return {school:pick(SCHOOLS, look.school, seed), hat:pick(LOOK.hat, look.hat, seed >>> 3), beard:pick(LOOK.beard, look.beard, seed >>> 6),
    robe:pick(LOOK.robe, look.robe, seed >>> 9), staff:pick(LOOK.staff, look.staff, seed >>> 12),
    skin:idx(look.skin, SKIN_TONES, seed >>> 15), hair:idx(look.hair, HAIR_COLOURS, seed >>> 18), face:look.face === 'shadow' ? 'shadow' : 'lit'};
}
// the layer names, bottom to top. frame 0-1 idle, 2-3 walking
// mood: '' (at ease), blink, joy, fierce or wow. A shadowed face only has glowing eyes, so it can blink and no more
export const MOODS = ['', 'blink', 'joy', 'fierce', 'wow'];
// a blink every few seconds, each wizard in their own time
export const blinks = (t, who = 0) => (t + who*1.37) % 3.9 < .13 ? 'blink' : '';
export function wizardLayers(look, frame = 0, mood = ''){
  const L = wizardLook(look);
  return [`wiz_staff_${L.staff}`, `wiz_robe_${L.robe}_${L.school}_${frame & 3}`, `wiz_skin_${L.skin}`,
    `wiz_beard_${L.beard}_${L.hair}`, ...(L.face === 'shadow' ? ['wiz_shade', `wiz_hat_${L.hat}_${L.school}`, ...(mood === 'blink' ? [] : ['wiz_eyes'])] : ['wiz_face' + (mood && '_' + mood), `wiz_hat_${L.hat}_${L.school}`])];
}
// draw a wizard; returns its lights (staff head and the glow of the eyes under the hat)
export function drawWizard(layer, look, x, y, o = {}){
  const L = wizardLook(look), flip = !!o.flip;
  // breathing and walking: everything above the robe dips a pixel on every other frame
  for (const n of wizardLayers(L, o.frame || 0, o.mood || '')) layer.spr(n, x, y + ((o.frame & 1) && !/robe|staff/.test(n) ? 1 : 0), {flip});
  const s = flip ? -1 : 1, col = LIGHT[L.school];
  // the staff's glow, and with a shadowed face the eyes glowing under the hat
  const out = [{x:x + s*(L.staff === 'crook' ? 21 : 16), y:y - (L.staff === 'crook' ? 48 : 52), r:12, col, a:.5}];
  if (L.face === 'shadow') out.push({x:x + s, y:y - 33, r:7, col:[255, 236, 150], a:.35});
  return out;
}

// apprentices have no stored look: it comes from their id
export function apprenticeLook(id){
  const h = hash(id);
  return {tunic:h % TUNICS, skin:(h >>> 4) % SKIN_TONES, hair:(h >>> 8) % HAIR_COLOURS, style:HAIR_STYLES[(h >>> 12) % HAIR_STYLES.length]};
}
// what the season puts on them (js/seasons.js names the seasons): flower crowns, straw hats, scarves, woolly
// hats. T is the turn of the year, so they change over one by one in a season's first days; a few never bother.
export const WEAR = {flowers:2, straw:2, scarf:3, woolly:3};
const WARDROBE = {spring:['flowers'], summer:['straw'], autumn:['scarf'], winter:['scarf', 'woolly']};
export function dress(look, id, T){
  const h = hash(`${id}:wear`), s = T && ((h >>> 3) % 97/97 < T.k ? T.key : T.from);
  return h % 5 === 0 || !WARDROBE[s] ? look : {...look, wear:WARDROBE[s].map((w, i) => `${w}_${((h >>> 11) + i) % WEAR[w]}`)};
}
// standing still they can sit (on a stool), lean over the work, or throw both arms up: how far the head,
// the hands and whatever they hold move with each
export const POSE = {sit:[0, 3], lean:[3, 2], up:[0, 0]};
export function apprenticeLayers(look, frame = 0, prop = null, pose = null){
  const n = [pose ? `app_${pose}_${look.tunic}` : `app_body_${look.tunic}_${frame & 3}`, `app_skin${pose === 'up' ? 'up' : ''}_${look.skin}`, `app_hair_${look.style}_${look.hair}`];
  for (const w of look.wear || []) n.push(`app_wear_${w}`);
  if (prop) n.push(`app_prop_${prop}`);
  return n;
}
export function drawApprentice(layer, look, x, y, o = {}){
  const flip = !!o.flip;
  if (o.asleep){      // tucked up on the floor: a pillow, the head laid down on it with the eyes shut, a quilt over the rest
    layer.spr('app_pillow', x, y, {flip});
    for (const n of [`app_shut_${look.skin}`, `app_hair_${look.style}_${look.hair}`]) layer.spr(n, x, y + 4, {flip});
    layer.spr(`app_nap_${look.tunic}`, x, y + (o.breath ? 1 : 0), {flip}); return [];
  }
  if (POSE[o.pose]){      // swing: the tool goes up and down with the work
    const [dx, dy] = POSE[o.pose];
    apprenticeLayers(look, 0, o.prop, o.pose).forEach((n, i) => layer.spr(n, x + (i ? dx*(flip ? -1 : 1) : 0), y + (i ? dy : 0) - (o.swing && n.startsWith('app_prop') ? 2 : 0), {flip})); return [];
  }
  for (const n of apprenticeLayers(look, o.frame || 0, o.prop)) layer.spr(n, x, y + ((o.frame & 1) && !n.startsWith('app_body') ? 1 : 0) - (o.swing && n.startsWith('app_prop') ? 2 : 0), {flip});
  return [];
}

export function drawMinion(layer, tint, x, y, o = {}){
  layer.spr(`minion_${tint % MINION_TINTS}_${(o.frame || 0) % 3}`, x, y, {flip:!!o.flip});
  return [];
}
// The attackers that come alone; the rest come as a band, and each band has three looks to share out.
export const BEASTS = new Set(['dragon', 'eagle', 'giant', 'golem', 'griffin', 'hydra', 'kraken', 'minotaur', 'pegasus', 'phoenix', 'sphinx', 'wyvern', 'yeti']);
// the sprite for one attacker; who = which one of the band it is
export const foeSprite = (key, who = 0, frame = 0) => { const k = FOES.includes(key) ? key : 'geese'; return `foe_${k}${BEASTS.has(k) ? '' : ['', '_b', '_c'][who % 3]}_${frame & 1}`; };
// every attacker is drawn facing right
export function drawFoe(layer, key, x, y, o = {}){
  layer.spr(foeSprite(key, o.who, o.frame || 0), x, y, {flip:!!o.flip});
  return [];
}
export const giantSprite = (key, look, frame = 0) => { const k = GIANTS.includes(key) ? key : 'enormous_newt', sk = giantSkin(k, look); return `giant_${k}_${sk ? sk + '_' : ''}${frame & 1}`; };
// a Big Bad with its shadow on the grass; returns its glow. o.t (seconds) makes the flying ones bob
export function drawGiant(layer, key, x, y, o = {}){
  const name = giantSprite(key, o.skin, o.frame || 0), s = sprite(name); if (!s) return [];
  const up = GIANT_HOVER[key] || 0, bob = up && o.t != null ? Math.round(Math.sin(o.t*1.7)*3) : 0, half = Math.round(s.w*(up ? .3 : .4));
  layer.x.save(); layer.x.globalAlpha *= up ? .22 : .34;
  for (let j = -5; j <= 5; j++){ const w = Math.round(half*Math.sqrt(1 - (j/6)**2)); layer.rect(x - w, y + j, w*2, 1, '#05040e'); }
  layer.x.restore();
  layer.spr(name, x, y - up + bob, {flip:!!o.flip});
  const g = GIANT_GLOW[key];
  return g ? [{x, y:y - up + bob - g[0], r:g[1], col:g[2], a:g[3]}] : [];
}
export function drawGoose(layer, x, y, o = {}){ layer.spr(`goose_${(o.frame || 0) & 1}`, x, y, {flip:!o.flip}); return []; }

// every sprite name the characters can ask for (tests check the atlas has them all)
export function allCharacterSprites(){
  const out = new Set();
  for (const school of SCHOOLS) for (const hat of LOOK.hat) for (const beard of LOOK.beard) for (const robe of LOOK.robe) for (const staff of LOOK.staff)
    for (let skin = 0; skin < SKIN_TONES; skin++) for (let hair = 0; hair < HAIR_COLOURS; hair++) for (let f = 0; f < 4; f++)
      wizardLayers({school, hat, beard, robe, staff, skin, hair}, f).forEach(n => out.add(n));
  for (let tunic = 0; tunic < TUNICS; tunic++) for (let skin = 0; skin < SKIN_TONES; skin++) for (let hair = 0; hair < HAIR_COLOURS; hair++) for (const style of HAIR_STYLES) for (let f = 0; f < 4; f++)
    apprenticeLayers({tunic, skin, hair, style}, f).forEach(n => out.add(n));
  MOODS.forEach(m => out.add('wiz_face' + (m && '_' + m))); out.add('wiz_shade'); out.add('wiz_eyes');
  out.add('app_pillow'); for (let i = 0; i < SKIN_TONES; i++) { out.add(`app_shut_${i}`); out.add(`app_skinup_${i}`); } for (let i = 0; i < TUNICS; i++) for (const p of ['nap', ...Object.keys(POSE)]) out.add(`app_${p}_${i}`);
  for (const p of PROPS) out.add(`app_prop_${p}`);
  for (const [w, n] of Object.entries(WEAR)) for (let i = 0; i < n; i++) out.add(`app_wear_${w}_${i}`);
  for (let t = 0; t < MINION_TINTS; t++) for (let f = 0; f < 3; f++) out.add(`minion_${t}_${f}`);
  for (const k of FOES) for (let who = 0; who < 3; who++) for (let f = 0; f < 2; f++) out.add(foeSprite(k, who, f));
  for (const k of GIANTS) for (let f = 0; f < 2; f++){ out.add(`giant_${k}_${f}`); for (const sk of GIANT_SKINS[k] || []) out.add(`giant_${k}_${sk}_${f}`); }
  out.add('goose_0'); out.add('goose_1');
  return [...out];
}
export const missing = () => allCharacterSprites().filter(n => !sprite(n));
