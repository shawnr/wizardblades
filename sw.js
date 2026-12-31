// Wizard Blades service worker: makes the site installable and quick to open.
// Pages, scripts and styles are network-first, so a new version always wins
// when there is a connection; the cached copy is only used offline.
// Database calls are never cached. SHELL is checked by tests/api/shell.spec.js: every
// script, style and art sheet the pages load must be listed, so a fresh install works offline.
const CACHE = 'wb-shell-v72';
const SHELL = ['/', '/card/', '/play/', '/play/mail.html', '/codex/', '/css/codex.css', '/js/codex.js', '/css/wb.css', '/css/play.css', '/css/gate.css', '/css/landing.css', '/css/skin.css',
  '/js/api.js', '/js/art.js', '/js/bench.js', '/js/gate.js', '/js/gatescene.js', '/js/landing.js', '/js/pieces.js', '/js/play.js', '/js/play/state.js', '/js/play/awake.js', '/js/play/tower.js', '/js/play/battle.js', '/js/play/siege.js', '/js/play/board.js', '/js/play/council.js', '/js/play/library.js', '/js/play/shelf.js', '/js/worksart.js', '/js/play/tomes.js', '/js/play/bookart.js', '/js/play/cardart.js', '/js/play/doorstep.js', '/js/epub.js', '/js/play/folds.js', '/js/play/forecast.js', '/js/play/health.js', '/js/play/confirm.js', '/js/play/suggest.js', '/js/play/welcome.js', '/js/play/settings.js', '/js/public-db.js', '/js/sealed.js', '/js/traits.js', '/js/towerart.js', '/js/roomset.js', '/js/roomkit.js', '/js/rooms/set2.js', '/js/rooms/set3.js', '/js/rooms/set4.js', '/js/decor.js', '/js/antics.js', '/js/capers.js', '/js/pixel.js', '/js/figures.js', '/js/power.js', '/js/pranks.js', '/js/hodge.js', '/js/facade.js', '/js/roomart.js', '/js/daylight.js', '/js/seasons.js', '/js/festival.js', '/js/play/pixeltower.js', '/js/play/pixelfloor.js', '/js/pixelmap.js', '/js/play/pixelbattle.js', '/js/play/battlefield.js', '/js/play/battlefx.js', '/js/play/spellart.js', '/js/play/spellprops.js', '/js/play/comic.js', '/js/play/pixelmaker.js', '/js/sound.js', '/js/play/sounds.js', '/js/play/nozoom.js',
  '/art/atlas.json', '/art/beasts.png', '/art/card.png', '/art/decor.png', '/art/foes.png', '/art/folk.png', '/art/pranks.png', '/art/props.png', '/art/rooms.png', '/art/ui.png', '/art/sets.png', '/art/wizards.png',
  '/art/bb_blight.png', '/art/bb_carnival.png', '/art/bb_colossus.png', '/art/bb_curse.png', '/art/bb_deluge.png', '/art/bb_developers.png', '/art/bb_dragon.png', '/art/bb_feast.png', '/art/bb_horde.png', '/art/bb_plainfolk.png', '/art/bb_recruiters.png', '/art/bb_rift.png', '/art/bb_rustlers.png', '/art/bb_season.png', '/art/bb_sky.png', '/art/bb_slumber.png', '/art/bb_tempest.png', '/art/bb_visitors.png', '/art/bb_wild.png',
  '/art/ui/slab.png', '/art/ui/tower.png', '/art/ui/map.png', '/art/ui/board.png', '/art/ui/gear.png', '/art/ui/mana.png', '/art/ui/lore.png', '/art/ui/tea.png', '/art/ui/odd.png', '/art/ui/blade.png', '/art/ui/horn.png', '/art/ui/horn_off.png', '/art/ui/sun.png', '/art/ui/moon.png', '/art/ui/blossom.png', '/art/ui/sunflower.png', '/art/ui/leaf.png', '/art/ui/snowflake.png', '/art/ui/maypole.png', '/art/ui/bonfire.png', '/art/ui/harvest.png', '/art/ui/fir.png', '/art/ui/broom.png', '/art/ui/comet.png', '/art/ui/flask.png',
  '/art/ui/raven.png', '/art/ui/snail.png', '/art/ui/courier_goose.png', '/art/ui/paper_dragon.png',
  '/art/ui/g_swordstaff.png', '/art/ui/g_wandsword.png', '/art/ui/g_broom.png', '/art/ui/g_carpet.png', '/art/ui/g_tea.png', '/art/ui/g_hat.png',
  '/manifest.webmanifest', '/icons/favicon-32.png', '/icons/icon-180.png', '/icons/icon-192.png', '/icons/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/rest/') || u.pathname.startsWith('/functions/')) return;
  e.respondWith(
    fetch(e.request, {cache: 'no-cache'}).then(r => {
      if (r.ok && !u.search){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || new Response(
      '<!doctype html><meta name=viewport content="width=device-width"><body style="background:#0b0920;color:#efe8ff;font:18px sans-serif;padding:2em">The crows cannot reach the Reaches right now. Check your connection and try again.',
      {headers: {'Content-Type': 'text/html'}})))
  );
});
