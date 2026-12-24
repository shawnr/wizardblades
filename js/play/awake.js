// A tab left open for days: knowing when nobody is there, noticing when the computer has been asleep,
// and moving an old tab on to a new version of the game.
import { S } from './state.js';

export const IDLE_MS = 5*6e4;            // no touch for this long: the page takes it easy
const TICK = 5000, GAP = 45000;          // a tick this late means the computer (or the tab) was asleep
const CHECK = 10*6e4;                    // how often to ask whether a new version is out
const wakers = [];
let touched = Date.now(), ticked = Date.now();

// nobody has touched the page for a while, and there is no battle on
export const idle = () => !S.siege && Date.now() - touched > IDLE_MS;
// fn runs when somebody comes back: the tab is shown again, the computer wakes, the network
// returns, or a hand moves after a long quiet
export const onWake = fn => { wakers.push(fn); };
const wake = () => { ticked = Date.now(); if (!document.hidden) for (const f of wakers) f(); };
function touch(){ const was = idle(); touched = Date.now(); if (was) wake(); }
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(ev, touch, {capture: true, passive: true});
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
addEventListener('online', wake);
setInterval(() => { const late = Date.now() - ticked > GAP; ticked = Date.now(); if (late) wake(); }, TICK);

// ---------------------------------------------------------------- a new version
// GitHub Pages stamps every file with the time of the last go-live, so one small question about one
// file tells whether this tab is running old code. A new stamp has to be there twice, ten minutes
// apart, so every copy of the site has caught up. Then the page reloads itself, but only once it has
// been left alone for a while and ok() says nothing would be lost.
async function stamp(){
  try {
    const r = await fetch(new URL('../play.js', import.meta.url), {method: 'HEAD', cache: 'no-store'});
    return r.ok && !r.redirected ? r.headers.get('last-modified') || r.headers.get('etag') : null;
  } catch { return null; }
}
export function keepFresh(ok, reload = () => location.reload()){
  let first = null, seen = null, stale = false;
  const check = async () => {
    const s = await stamp(); if (!s) return;
    first ??= s; stale = s !== first && s === seen; seen = s;
  };
  check(); setInterval(check, CHECK);
  setInterval(() => { if (stale && idle() && navigator.onLine !== false && ok()){ stale = false; reload(); } }, TICK);
}
