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
// every wizard needs its own email (one wizard per address); tests get a fresh made-up one each time
let mailN = 0;
export const newEmail = () => `wiz${process.pid}x${Date.now().toString(36)}x${++mailN}@example.test`;
export async function makeWizard(request, name = `Testwiz ${++n}`, look = LOOK){
  // the whole suite makes more wizards than the Hourglass has titles (580), so the test database
  // hands old ones round again once it is nearly out
  await sql(`update wb.titles set used_by = null, used_at = null where used_at is not null
             and (select count(*) from wb.titles t where t.used_at is null and (t.held_until is null or t.held_until < now())) < 20`);
  const r = await call(request, 'wb_join', {card: CARD, name, look, email: newEmail()});
  return {...r, name};  // r has id, spell and title
}
// a free spot on the island, a little apart from every other test's tower
let slot = 0;
export function freeSpot(){
  const spots = [];
  for (let y = 330; y <= 640; y += 130) for (let x = 330; x <= 1270; x += 130) if (y > 330 || ![590, 720, 980].includes(x)) spots.push({x, y});   // those three are on the patches kept for public works
  return spots[slot++ % spots.length];
}
export const clearTowers = () => sql('delete from wb.towers');
// the solstice gate: close the doors to new wizards (opening this far from now), or open them
export const closeDoors = (from = '3 days 2 hours') => sql(`update wb.config set value = to_jsonb(to_char((now() + $1::interval) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) where key = 'doors_open_at'`, [from]);
export const openDoors = async () => {
  await sql(`update wb.config set value = '"2000-01-01T00:00:00Z"' where key = 'doors_open_at'`);
  await sql(`delete from wb.config where key = 'early_hash'`);
};
export const FOUNDER_KEY = 'velvet founders lantern';
export const setFounderKey = () => sql(`insert into wb.config (key, value) values ('early_hash', to_jsonb(wb.sha('early:' || $1::text))) on conflict (key) do update set value = excluded.value`, [FOUNDER_KEY]);
