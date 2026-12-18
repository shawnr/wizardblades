// The founder's bench: a debug menu for testing attacks and the Big Bad.
// It only appears on a device holding the founder's key (stored by /?key=phrase),
// and the database checks that key on every lever (public.wb_bench), so hiding the
// button is a convenience, not the lock.
import { store, rpc } from './api.js';

const $ = id => document.getElementById(id);
const clock = iso => new Date(iso).toLocaleString('en-US', Date.parse(iso) - Date.now() > 12 * 36e5 ? {weekday:'short', hour:'numeric', minute:'2-digit'} : {hour:'numeric', minute:'2-digit', second:'2-digit'});
const SAY = {
  attack: m => m ? `A drill band sets out for your tower. It lands in ${m} min.` : 'A drill band hit your tower. The tower shows the replay.',
  attacks_now: () => 'Every drill band has landed.',
  bigbad: m => m ? `A drill Big Bad is forecast. It comes in ${m} min.` : 'A drill Big Bad is here. Wave 1 has begun.',
  wave: () => 'That wave is over. The next one is on.',
  finish: () => 'The siege is over. The tower shows the result.',
  calloff: () => 'Every drill is called off.',
  restart: () => 'Your tower is back to its Hearth. Good luck, beginner.'
};
const inMin = iso => { const m = Math.round((Date.parse(iso) - Date.now()) / 6e4); return m <= 0 ? 'now' : m < 120 ? `in ${m} min` : `in ${Math.round(m / 60)} h`; };

export function bench({onChange = () => {}} = {}){
  const btn = $('bench-btn'), box = $('bench');
  let on = false;
  const ask = (act, minutes = 0) => rpc('wb_bench', {spell:store.spell, early:store.early, act, minutes});

  function render(s){
    const li = [];
    for (const a of s.attacks) li.push(`${a.drill ? 'Drill: ' : 'Real: '}${a.foe}, ${a.arrives_at && Date.parse(a.arrives_at) > Date.now() ? 'arrives ' + inMin(a.arrives_at) + ' (' + clock(a.arrives_at) + ')' : 'landing'}`);
    if (!s.attacks.length) li.push('No bands coming for your tower.');
    for (const b of s.bigbads){
      const when = b.wave === 0 ? `arrives ${inMin(b.arrives_at)} (${clock(b.arrives_at)})` : b.wave > b.waves ? 'finishing' : `wave ${b.wave} of ${b.waves}`;
      li.push(`${b.drill ? 'Drill: ' : 'Real: '}${b.name}, ${when}`);
    }
    li.push(`Threat ${(+s.threat).toFixed(2)}, Big Bad threat ${(+s.bb_threat).toFixed(2)}`);
    const ul = $('bench-now'); ul.replaceChildren();
    for (const t of li){ const el = document.createElement('li'); el.textContent = t; ul.append(el); }
  }
  function open(v){
    box.classList.toggle('hidden', !v); btn.setAttribute('aria-expanded', String(v));
    if (v) look();
  }
  async function look(){ try { render(await ask('look')); } catch (err){ $('bench-msg').textContent = err.message; } }

  btn.onclick = () => open(box.classList.contains('hidden'));
  $('bench-x').onclick = () => open(false);
  document.addEventListener('keydown', ev => {
    if (!on || ev.key !== '`' || ev.target.closest?.('input,textarea,select')) return;
    open(box.classList.contains('hidden'));
  });
  for (const b of box.querySelectorAll('[data-bench]')) b.onclick = async () => {
    const msg = $('bench-msg');
    // a lever that can't be undone wants a second tap within five seconds
    if (b.dataset.confirm && !b.dataset.armed){
      b.dataset.label = b.textContent; b.textContent = b.dataset.confirm; b.dataset.armed = '1';
      setTimeout(() => { if (b.dataset.armed){ delete b.dataset.armed; b.textContent = b.dataset.label; } }, 5000);
      return;
    }
    if (b.dataset.armed){ delete b.dataset.armed; b.textContent = b.dataset.label; }
    msg.className = 'small'; msg.textContent = 'Pulling the lever…';
    for (const x of box.querySelectorAll('[data-bench]')) x.disabled = true;
    try {
      render(await ask(b.dataset.bench, +(b.dataset.min || 0)));
      msg.className = 'small ok'; msg.textContent = SAY[b.dataset.bench](+(b.dataset.min || 0));
      await onChange();
    } catch (err){ msg.className = 'small err'; msg.textContent = err.message; }
    finally { for (const x of box.querySelectorAll('[data-bench]')) x.disabled = false; }
  };

  // show the button only once the database agrees this device holds the key
  return async function check(){
    on = false; btn.classList.add('hidden'); box.classList.add('hidden');
    if (!store.spell || !store.early) return false;
    try { render(await ask('look')); on = true; btn.classList.remove('hidden'); } catch {}
    return on;
  };
}
