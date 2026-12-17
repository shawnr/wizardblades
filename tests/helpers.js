// Shared bits for API and browser tests.
import { sql, resetLimits } from './stack/db.mjs';
import { TEST_CARD } from './stack/testcard.mjs';
export { sql, resetLimits };

// the test database accepts this card in place of the real one
export const CARD = TEST_CARD;
export const LOOK = {school: 'hedge', hat: 'cone', beard: 'long', robe: 'bell', staff: 'orb'};

let ipN = 0;
// a fresh "client address" so per-address rate limits don't leak between tests
export const newIp = () => `10.9.${Math.floor(++ipN / 250)}.${ipN % 250 + 1}`;

// call a public database function the way the site does
export async function rpc(request, name, args = {}, ip = '10.0.0.1'){
  const r = await request.post(`/rest/v1/rpc/${name}`, {data: args, headers: {'cf-connecting-ip': ip}});
  const body = await r.json().catch(() => null);
  // like js/api.js: a refused spell is a 200 with only {error}
  const refused = !!body && typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 1 && !!body.error;
  return {ok: r.ok() && !refused, status: r.status(), body, error: !r.ok() ? body && body.message : refused ? body.error : null};
}
// like rpc, but throws on failure
export async function call(request, name, args = {}, ip){
  const r = await rpc(request, name, args, ip);
  if (!r.ok) throw new Error(`${name} failed: ${r.status} ${r.error}`);
  return r.body;
}
let n = 0;
export async function makeWizard(request, name = `Testwiz ${++n}`, look = LOOK){
  const r = await call(request, 'wb_join', {card: CARD, name, look});
  return {...r, name};  // r has id, spell and title
}
// a free spot on the island, a little apart from every other test's tower
let slot = 0;
export function freeSpot(){
  const spots = [];
  for (let y = 330; y <= 640; y += 130) for (let x = 330; x <= 1270; x += 130) spots.push({x, y});
  return spots[slot++ % spots.length];
}
export const clearTowers = () => sql('delete from wb.towers');
