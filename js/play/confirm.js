// Tap once to pick, tap again to do it. Spending choices in the tower panel (floors, studies,
// defenses, shop items) ask first: the first tap marks the button and shows what a second tap
// will do; tapping anything else, or waiting a few seconds, lets it go. After the second tap a
// short line under the lane heading says what happened, so a choice never vanishes off screen.

let armed = null, timer = null;
const WAIT = 6000;

function mark(btn, prompt){
  btn.classList.add('armed');
  let q = btn.querySelector('.confirm');
  if (!q){ q = document.createElement('em'); q.className = 'confirm'; btn.appendChild(q); }
  q.textContent = prompt;
}
export function disarm(){
  clearTimeout(timer); timer = null; armed = null;
  for (const b of document.querySelectorAll('button.armed')){
    b.classList.remove('armed');
    const q = b.querySelector('.confirm'); if (q) q.remove();
  }
}
// key: stays the same when the panel redraws the button, so a pick survives a refresh
export function twoTap(btn, key, prompt, run){
  btn.dataset.tap = key;
  if (armed && armed.key === key && !btn.disabled) mark(btn, armed.prompt = prompt);
  btn.onclick = e => {
    e.stopPropagation();
    if (btn.classList.contains('armed')){ disarm(); run(); return; }
    disarm(); armed = {key, prompt}; mark(btn, prompt);
    timer = setTimeout(disarm, WAIT);
  };
}
// a tap anywhere else lets the pick go
document.addEventListener('click', e => { if (armed && !e.target.closest('button.armed')) disarm(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && armed) disarm(); });

// what just happened, said right above the list that was tapped (it stays even if the list hides)
const said = new Map();
export function say(list, text, ok = true){
  if (!list) return;
  let p = list.previousElementSibling;
  if (!p || !p.classList.contains('said')){ p = document.createElement('p'); p.className = 'said small'; p.setAttribute('role', 'status'); list.before(p); }
  p.textContent = text; p.classList.toggle('bad', !ok); p.classList.remove('hidden');
  if (p.scrollIntoView && p.offsetParent){ const r = p.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) p.scrollIntoView({block: 'nearest'}); }
  clearTimeout(said.get(list)); said.set(list, setTimeout(() => p.classList.add('hidden'), 8000));
}
