// The founder's bench: a debug menu for testing attacks and the Big Bad.
// It only appears on a device holding the founder's key (stored by /?key=phrase),
// and the database checks that key on every lever (public.wb_bench), so hiding the
// button is a convenience, not the lock.
import { store, rpc, SITES } from './api.js';

const $ = id => document.getElementById(id);
const clock = iso => new Date(iso).toLocaleString('en-US', Date.parse(iso) - Date.now() > 12 * 36e5 ? {weekday:'short', hour:'numeric', minute:'2-digit'} : {hour:'numeric', minute:'2-digit', second:'2-digit'});
const SAY = {
  attack: m => m ? `A drill band sets out for your tower. It lands in ${m} min.` : 'A drill band hit your tower. The tower shows the replay.',
  attacks_now: () => 'Every drill band has landed.',
  bigbad: m => m ? `A drill Big Bad is forecast. It comes in ${m} min.` : 'A drill Big Bad is on its way in. Its heralds are here.',
  wave: () => 'That wave is over. The next one is on.',
  finish: () => 'The siege is over. The tower shows the result.',
  calloff: () => 'Every drill is called off.',
  works_on: () => 'The public works are open, for everybody. The Board is the Council now.',
  works_off: () => 'The public works are shut. Everything given so far is kept.',
  works_finish: () => 'The stage is finished, and the vote is counted.',
  restart: () => 'Your tower is back to its Hearth. Good luck, beginner.'
};
const inMin = iso => { const m = Math.round((Date.parse(iso) - Date.now()) / 6e4); return m <= 0 ? 'now' : m < 120 ? `in ${m} min` : `in ${Math.round(m / 60)} h`; };

export function bench({onChange = () => {}} = {}){
  const btn = $('bench-btn'), box = $('bench');
  // a hop between the live site and the private staging copy, landing on the same page
  const other = store.env === 'prod' ? 'staging' : 'prod';
  $('bench-site').href = SITES[other] + location.pathname;
  $('bench-site').textContent = other === 'prod' ? 'Go to the live site' : 'Go to the staging copy';
  let on = false;
  const ask = (act, minutes = 0) => rpc('wb_bench', {spell:store.spell, early:store.early, act, minutes});

  function render(s){
    const li = [];
    for (const a of s.attacks) li.push(`${a.drill ? 'Drill: ' : 'Real: '}${a.foe}, ${a.arrives_at && Date.parse(a.arrives_at) > Date.now() ? 'arrives ' + inMin(a.arrives_at) + ' (' + clock(a.arrives_at) + ')' : 'landing'}`);
    if (!s.attacks.length) li.push('No bands coming for your tower.');
    for (const b of s.bigbads){
      const when = b.wave === 0 ? `arrives ${inMin(b.arrives_at)} (${clock(b.arrives_at)})` : b.wave > b.waves ? 'finishing' : b.wave <= b.herald_waves ? `heralds ${b.wave} of ${b.herald_waves}` : `bar ${b.wave - b.herald_waves} of ${b.waves - b.herald_waves}`;
      li.push(`${b.drill ? 'Drill: ' : 'Real: '}${b.name}, ${when}`);
    }
    li.push(`Threat ${(+s.threat).toFixed(2)}, Big Bad threat ${(+s.bb_threat).toFixed(2)}`);
    li.push(`Public works: ${s.works ? 'open' : 'shut'}`);
    const ul = $('bench-now'); ul.replaceChildren();
    for (const t of li){ const el = document.createElement('li'); el.textContent = t; ul.append(el); }
  }
  // ------------------------------------------------ the founder's other levers: crows, notices, the Chronicle, new spells
  const tell = (act, extra = {}) => rpc('wb_founder', {spell:store.spell, early:store.early, act, ...extra});
  const say = (text, cls = 'ok') => { const m = $('bench-msg'); m.className = 'small ' + cls; m.textContent = text; };
  function renderFounder(f){
    $('fd-mail').textContent = f.mail_to ? `Flags, new wizards and distress beacons send a crow to ${f.mail_to}.` : 'No crows yet: flags, new wizards and distress beacons will reach you once you pick an address (your confirmed Settings email).';
    const ul = $('fd-flags'); ul.replaceChildren();
    if (!f.flagged.length){ const li = document.createElement('li'); li.className = 'muted'; li.textContent = 'No flagged notices.'; ul.append(li); }
    for (const p of f.flagged){
      const li = document.createElement('li'), txt = document.createElement('p'), row = document.createElement('div');
      txt.textContent = `${p.heading || '(no heading)'}: ${p.body} (${p.signature || 'unsigned'}; posted by ${p.by || 'a departed wizard'}${p.letter ? ', a letter' : ''}). ${p.flags} flag${p.flags === 1 ? '' : 's'}${p.hidden ? ', hidden' : ''}.`;
      row.className = 'bench-row';
      for (const [act, label] of [['keep', 'Keep it'], ['remove', 'Remove it']]){
        const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.post = p.id; if (act === 'remove') b.className = 'danger';
        b.onclick = async () => { try { renderFounder(await tell(act, {post:p.id})); say(act === 'keep' ? 'Kept. Its flags are cleared.' : 'Removed from the board.'); } catch (err){ say(err.message, 'err'); } };
        row.append(b);
      }
      li.append(txt, row); ul.append(li);
    }
    if (f.link){ $('fd-link').classList.remove('hidden'); $('fd-link').textContent = `Send this to ${f.for}. It works once, for a day: ${f.link}`; }
  }
  async function lookFounder(){ try { renderFounder(await tell('look')); } catch (err){ say(err.message, 'err'); } }
  for (const b of box.querySelectorAll('[data-founder]')) b.onclick = async () => {
    if (b.dataset.confirm && !b.dataset.armed){
      b.dataset.label = b.textContent; b.textContent = b.dataset.confirm; b.dataset.armed = '1';
      setTimeout(() => { if (b.dataset.armed){ delete b.dataset.armed; b.textContent = b.dataset.label; } }, 5000);
      return;
    }
    if (b.dataset.armed){ delete b.dataset.armed; b.textContent = b.dataset.label; }
    const act = b.dataset.founder;
    try {
      renderFounder(await tell(act, act === 'announce' ? {words:$('fd-words').value} : {}));
      if (act === 'announce'){ $('fd-words').value = ''; say('Written in the Chronicle.'); await onChange(); }
      else say('The crows know where to find you.');
    } catch (err){ say(err.message, 'err'); }
  };
  $('fd-respell').onsubmit = async ev => {
    ev.preventDefault();
    try { renderFounder(await tell('respell', {words:$('fd-name').value})); say('A new-spell link is ready below.'); } catch (err){ say(err.message, 'err'); }
  };

  $('fd-onemore').onsubmit = async ev => {
    ev.preventDefault();
    try { const f = await tell('one_more', {words:$('fd-mail-more').value}); renderFounder(f); $('fd-mail-more').value = ''; say(f.said); } catch (err){ say(err.message, 'err'); }
  };

  function open(v){
    box.classList.toggle('hidden', !v); btn.setAttribute('aria-expanded', String(v));
    if (v){ look(); lookFounder(); }
    else if (scrollX || scrollY) scrollTo(0, 0);   // a scroll that ran off the bench's end must not leave the page panned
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
