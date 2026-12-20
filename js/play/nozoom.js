// iPhone Safari zoom guard for the play page. The game has its own zoom (pinch on the tower
// and the map), so Safari's page zoom is never wanted on a scene screen. Once Safari has
// zoomed, a pinch out over the scene goes to the game, not to Safari, and Safari keeps the
// zoom through a reload, so the page stays stuck with the tab bar under the toolbar.
// Two parts: stop Safari's own pinch (its gesture events) while a scene is up, and if the
// page is zoomed anyway, put it back to 1x by briefly capping the viewport's scale.
const onScene = () => document.body.classList.contains('scene');

export function zoomed(){ return !!window.visualViewport && visualViewport.scale > 1.01; }

let busy = false;
export function unzoom(){
  if (busy || !onScene() || !zoomed()) return false;
  const meta = document.querySelector('meta[name=viewport]');
  if (!meta) return false;
  busy = true;
  const was = meta.getAttribute('content');
  meta.setAttribute('content', was.replace(/,\s*maximum-scale=[^,]*/, '') + ', maximum-scale=1');
  if (scrollX || scrollY) scrollTo(0, 0);
  // give the browser a moment to apply the cap, then let people zoom other pages again
  setTimeout(() => { meta.setAttribute('content', was); busy = false; }, 400);
  return true;
}

export function guard(){
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => { if (onScene()) e.preventDefault(); }, {passive:false});
  document.addEventListener('gestureend', () => setTimeout(unzoom, 50));
  addEventListener('pageshow', () => setTimeout(unzoom, 50));
  if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(unzoom, 250));
  setTimeout(unzoom, 50);
}
