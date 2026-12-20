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
// Big Bads that come as one enormous creature, each in skins picked by the colour it rolled
// (tools/art/giants.py); the first skin is the plain one
export const GIANTS = ['dragon', 'moth', 'newt', 'saucer', 'turtle'];
export const GIANT_SKINS = {dragon:['crimson', 'azure', 'golden', 'emerald', 'violet'], moth:['pale', 'luna', 'rosy'],
  newt:['pink', 'golden', 'midnight', 'olive'], saucer:['silver', 'copper'], turtle:['mossy', 'blossoming', 'snowy', 'coral']};
// where a giant breathes from (sprite pixels from its feet, facing right), and how high it hovers
export const GIANT_MOUTH = {dragon:[90, -122]};
export const GIANT_HOVER = {saucer:34};
// the skin a Big Bad's rolled colour asks for ('Glowing Green' -> 'glowing_green'), or the plain one
export const giantSkin = (key, colour) => { const s = String(colour || '').toLowerCase().replace(/\W+/g, '_'), l = GIANT_SKINS[key] || []; return l.includes(s) ? s : l[0]; };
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
export function wizardLayers(look, frame = 0){
  const L = wizardLook(look);
  return [`wiz_staff_${L.staff}`, `wiz_robe_${L.robe}_${L.school}_${frame & 3}`, `wiz_skin_${L.skin}`,
    `wiz_beard_${L.beard}_${L.hair}`, ...(L.face === 'shadow' ? ['wiz_shade', `wiz_hat_${L.hat}_${L.school}`, 'wiz_eyes'] : ['wiz_face', `wiz_hat_${L.hat}_${L.school}`])];
}
// draw a wizard; returns its lights (staff head and the glow of the eyes under the hat)
export function drawWizard(layer, look, x, y, o = {}){
  const L = wizardLook(look), flip = !!o.flip;
  for (const n of wizardLayers(L, o.frame || 0)) layer.spr(n, x, y, {flip});
  const s = flip ? -1 : 1, col = LIGHT[L.school];
  // the staff's glow, and with a shadowed face the eyes glowing under the hat
  const out = [{x:x + s*9, y:y - 42, r:10, col, a:.5}];
  if (L.face === 'shadow') out.push({x:x - s*2, y:y - 32, r:5, col:[255, 236, 150], a:.35});
  return out;
}

// apprentices have no stored look: it comes from their id
export function apprenticeLook(id){
  const h = hash(id);
  return {tunic:h % TUNICS, skin:(h >>> 4) % SKIN_TONES, hair:(h >>> 8) % HAIR_COLOURS, style:HAIR_STYLES[(h >>> 12) % HAIR_STYLES.length]};
}
export function apprenticeLayers(look, frame = 0, prop = null){
  const n = [`app_body_${look.tunic}_${frame & 3}`, `app_skin_${look.skin}`, `app_hair_${look.style}_${look.hair}`];
  if (prop) n.push(`app_prop_${prop}`);
  return n;
}
export function drawApprentice(layer, look, x, y, o = {}){
  for (const n of apprenticeLayers(look, o.frame || 0, o.prop)) layer.spr(n, x, y, {flip:!!o.flip});
  return [];
}

export function drawMinion(layer, tint, x, y, o = {}){
  layer.spr(`minion_${tint % MINION_TINTS}_${(o.frame || 0) % 3}`, x, y, {flip:!!o.flip});
  return [];
}
// Every character faces right unless flipped. Most sprites are drawn facing right; these were
// drawn facing left, so they are mirrored the other way round.
const DRAWN_LEFT = new Set(['geese']);
export const foeFlip = (key, flip = false) => !!flip !== DRAWN_LEFT.has(FOES.includes(key) ? key : 'geese');
export function drawFoe(layer, key, x, y, o = {}){
  layer.spr(`foe_${FOES.includes(key) ? key : 'geese'}_${(o.frame || 0) & 1}`, x, y, {flip:foeFlip(key, o.flip)});
  return [];
}
export function drawGiant(layer, key, x, y, o = {}){
  const k = GIANTS.includes(key) ? key : 'newt';
  layer.spr(`giant_${k}_${giantSkin(k, o.skin)}_${(o.frame || 0) & 1}`, x, y - (GIANT_HOVER[k] || 0), {flip:!!o.flip});
  return [];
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
  out.add('wiz_face'); out.add('wiz_shade'); out.add('wiz_eyes');
  for (const p of PROPS) out.add(`app_prop_${p}`);
  for (let t = 0; t < MINION_TINTS; t++) for (let f = 0; f < 3; f++) out.add(`minion_${t}_${f}`);
  for (const k of FOES) for (let f = 0; f < 2; f++) out.add(`foe_${k}_${f}`);
  for (const k of GIANTS) for (let f = 0; f < 2; f++){ out.add(`giant_${k}_${f}`); for (const sk of GIANT_SKINS[k]) out.add(`giant_${k}_${sk}_${f}`); }
  out.add('goose_0'); out.add('goose_1');
  return [...out];
}
export const missing = () => allCharacterSprites().filter(n => !sprite(n));
