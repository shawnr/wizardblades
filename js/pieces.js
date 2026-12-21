// The card pieces for the gate: pixel sprites from the card sheet (drawn by tools/art/card.py),
// each with a little smooth light of its own on top.
// Real ones and decoys look equally plausible on purpose.
import { Layer, present, lights, sprite } from './pixel.js';

export const DRAWERS = [
  {kind:'char', label:'Character', items:[['wizard','Wizard with staff'],['cat','Cat'],['frog','Frog'],['knight','Knight'],['goose','Goose'],['ghost','Polite ghost']]},
  {kind:'weapon', label:'Weapon', items:[['blades','Three blades'],['sword','One sword'],['wand','Wand'],['ladle','Ladle'],['axe','Axe'],['bow','Bow']]},
  {kind:'item', label:'Item', items:[['hourglass','Hourglass'],['potion','Potion'],['candle','Candle'],['key','Key'],['teacup','Teacup'],['book','Book']]},
  {kind:'fx', label:'Effects', items:[['glow','Glow spot'],['sparkle','Sparkles'],['smoke','Smoke puff'],['moon','Small moon']]}
];

export const BOX = 52;   // every piece is drawn in a 52x52 box, its anchor in the middle
export const SIZE = BOX*4;   // canvas pixels: whole art pixels, then the browser fits it to the button or the card
const SPEED = {candle:5, hourglass:1, glow:1.5, sparkle:2};   // frames a second; the rest are slower
// a light where the piece shines: x, y from the middle of the box, radius, colour, strength
const SHINE = {
  wizard:[12, -18, 14, [140, 230, 255], .4], cat:[0, -9, 12, [160, 255, 120], .2], frog:[0, -13, 12, [255, 211, 110], .2], knight:[0, -4, 14, [156, 198, 255], .22],
  goose:[-4, -4, 18, [230, 225, 255], .12], ghost:[0, -2, 24, [210, 200, 255], .22],
  blades:[0, -10, 20, [207, 224, 255], .22], sword:[5, -8, 18, [207, 224, 255], .22], wand:[10, -15, 16, [255, 211, 110], .45], ladle:[-8, 5, 14, [255, 180, 100], .2],
  axe:[12, -9, 16, [207, 224, 255], .22], bow:[14, 0, 14, [255, 220, 160], .18],
  hourglass:[0, 4, 20, [255, 176, 96], .25], potion:[0, 9, 20, [255, 130, 230], .3], candle:[0, -13, 22, [255, 176, 96], .5], key:[-10, -11, 14, [120, 230, 220], .25],
  teacup:[-2, -3, 16, [255, 200, 140], .18], book:[11, -6, 14, [255, 211, 110], .25],
  glow:[0, 0, 25, [184, 255, 154], .7], sparkle:[-2, -4, 22, [255, 211, 110], .3], smoke:[0, 0, 24, [200, 180, 230], .15], moon:[-6, 2, 24, [244, 236, 200], .3]
};

const layer = new Layer(BOX, BOX);
const frames = id => { let n = 0; while (sprite(`card_${id}_${n}`)) n++; return n; };

// Draw a piece at time t (seconds) onto its own canvas context, SIZE pixels square. False until the
// art has loaded. The inscription is lettering, so it needs no sprite.
export function drawPiece(c, id, t){
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (id === 'text'){
    c.clearRect(0, 0, SIZE, SIZE); c.textAlign = 'center'; c.font = `700 ${SIZE*.5}px Almendra, serif`;
    c.fillStyle = '#5a3a10'; c.fillText('Aa', SIZE/2, SIZE*.68); c.fillStyle = '#ffd36e'; c.fillText('Aa', SIZE/2, SIZE*.66);
    return true;
  }
  const n = frames(id); if (!n) return false;
  c.clearRect(0, 0, SIZE, SIZE);
  layer.clear(); layer.spr(`card_${id}_${Math.floor(t*(SPEED[id] || 1.2)) % n}`, BOX/2, BOX/2);
  present(c, layer, SIZE/BOX);
  const [x, y, r, col, a] = SHINE[id];
  lights(c, [{x:BOX/2 + x, y:BOX/2 + y, r, col, a:a*(.85 + .15*Math.sin(t*3))}], SIZE/BOX);
  return true;
}
