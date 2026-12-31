// Attacks: small bands go after one to three towers close together. Anyone can
// send Mana or Blades from anywhere; tidying up afterwards only reaches as far as Mending.
import { test, expect } from '@playwright/test';
import { rpc, call, makeWizard, sql, resetLimits, clearTowers, freeSpot } from '../helpers.js';

test.describe.configure({mode: 'serial'});   // one world, one set of bands at a time
test.afterAll(async () => { await sql('delete from wb.invasions'); await sql('delete from wb.bigbads'); await sql(`update wb.config set value = '1.0' where key = 'threat'`); });
test.beforeEach(async () => {
  await resetLimits(); await clearTowers(); await sql('delete from wb.invasions');

  await sql(`update wb.config set value = '1.0' where key = 'threat'`);
});

async function towerFor(request, spot = freeSpot()){
  const w = await makeWizard(request);
  await call(request, 'wb_place', {spell: w.spell, ...spot});
  return w;
}
const tower = (request, w) => call(request, 'wb_tower', {spell: w.spell});
const help = (request, w, args) => rpc(request, 'wb_help', {spell: w.spell, ...args});
const addFloors = async (id, kinds) => { for (const [i, k] of kinds.entries()) await sql(`insert into wb.floors (wizard_id, idx, kind) values ($1, $2, $3)`, [id, i + 1, k]); };
const pending = () => sql(`select * from wb.invasions where outcome is null order by id`);
// replace whatever is coming with one band, seen and arriving this many minutes from now
async function band(targets, foe = 'geese', warnIn = -1, arriveIn = 29){
  await sql('delete from wb.invasions');
  return (await sql(`insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, luck)
    select $1, now() + make_interval(mins => $2), now() + make_interval(mins => $3), $4::uuid[], t.x, t.y, 1 from wb.towers t where t.wizard_id = ($4::uuid[])[1] returning *`,
    [foe, warnIn, arriveIn, targets]))[0];
}
const arrive = (id) => sql(`update wb.invasions set arrives_at = now() - interval '1 second' where id = $1`, [id]);
const threatOf = async w => (await sql('select threat from wb.towers where wizard_id = $1', [w.id]))[0].threat;
const econ = async () => (await sql(`select value v from wb.config where key = 'econ'`))[0].v;

test('a band sets out 45 minutes to 2 hours away and is seen half an hour out', async ({request}) => {
  const w = await towerFor(request);
  let t = await tower(request, w);
  const v = await pending();
  expect(v).toHaveLength(1);
  expect(v[0].targets).toEqual([w.id]);
  const mins = (new Date(v[0].arrives_at) - Date.now()) / 6e4;
  expect(mins).toBeGreaterThan(44); expect(mins).toBeLessThan(121);
  expect((new Date(v[0].arrives_at) - new Date(v[0].warned_at)) / 6e4).toBeCloseTo(30, 5);
  expect(t.attacks).toEqual([]);   // not yet
  await sql(`update wb.invasions set warned_at = now() - interval '1 minute', arrives_at = now() + interval '29 minutes'`);
  t = await tower(request, w);
  expect(t.attacks).toHaveLength(1);
  expect(t.attacks[0].you).toBe(true);
  expect(t.attacks[0].targets[0].name).toBe(w.name);
  expect(t.attacks[0].size).toBeGreaterThan(0);
  expect(t.attacks[0].power).toBeGreaterThan(0);
});

test('one band for every five wizards who have been around; the long-gone are left alone', async ({request}) => {
  const ws = [];
  for (let i = 0; i < 6; i++) ws.push(await towerFor(request));
  const away = ws[5];
  await sql(`update wb.wizards set last_seen = now() - interval '4 days' where id = $1`, [away.id]);
  await sql('delete from wb.invasions');
  await tower(request, ws[0]);
  // five around: one band
  expect(await pending()).toHaveLength(1);
  const w6 = await towerFor(request);
  await tower(request, w6);
  // six around: two bands, and nobody is hit twice
  const v = await pending();
  expect(v).toHaveLength(2);
  const hit = v.flatMap(x => x.targets);
  expect(new Set(hit).size).toBe(hit.length);
  expect(hit).not.toContain(away.id);
});

test('a band only hits towers close together, never more than three', async ({request}) => {
  const a = await towerFor(request, {x: 400, y: 400});
  const b = await towerFor(request, {x: 520, y: 400});
  const c = await towerFor(request, {x: 1240, y: 590});
  for (let i = 0; i < 12; i++){
    await sql('delete from wb.invasions');
    const [v] = await sql('select * from wb.schedule_attack()');
    expect(v.targets.length).toBeGreaterThan(0);
    expect(v.targets.length).toBeLessThanOrEqual(3);
    if (v.targets.includes(c.id)) expect(v.targets).toEqual([c.id]);
    else expect(v.targets.every(id => [a.id, b.id].includes(id))).toBe(true);
  }
});

test('anyone can help once from anywhere: sized to the fight, priced to the sender', async ({request}) => {
  const near = await towerFor(request, {x: 400, y: 400});
  const far = await towerFor(request, {x: 1240, y: 590}), rich = await towerFor(request, {x: 1000, y: 300});
  await addFloors(near.id, ['kitchen', 'library', 'garden', 'hall', 'forge', 'workshop']);
  await sql('update wb.towers set threat = 40 where wizard_id = $1', [near.id]);   // a fight they are losing
  const v = await band([near.id]);
  await sql(`update wb.towers set mana = 100, blades = 0 where wizard_id = $1`, [far.id]);
  await sql(`update wb.towers set mana = 100, blades = 4000 where wizard_id = $1`, [rich.id]);
  const {help: h} = (await econ());
  let [a] = (await tower(request, far)).attacks;
  expect(a.help.mana).toBeGreaterThanOrEqual(h.mana_min);
  const gap = (await econ()).rout_at * (a.size - a.scared) - a.power;
  expect(a.help.ward / (gap * h.gap)).toBeCloseTo(1, 1);          // three of these make up the difference
  // nothing at all, or gear you don't have, is refused
  expect((await help(request, far, {attack: v.id, mana: 0, blades: 0})).error).toContain('nothing to send');
  expect((await help(request, far, {attack: v.id, blades: 5})).error).toContain('gear, and you have 0');
  // the amount asked for is ignored: the price is the server's
  let r = await help(request, far, {attack: v.id, mana: 1000});
  expect(r.body[0].helped).toEqual({mana: a.help.mana, blades: 0});
  expect(r.body[0].ward).toBeCloseTo(a.help.ward, 3);
  expect((await tower(request, far)).mana).toBeCloseTo(100 - a.help.mana, -1);
  expect((await help(request, far, {attack: v.id, mana: 10})).error).toContain('already helped');
  // a rich tower pays more gear for the same sort of help
  r = await help(request, rich, {attack: v.id, blades: 1});
  expect(r.body[0].helped.blades).toBe(Math.ceil(4000 * h.gear));
  expect(r.body[0].ward).toBeGreaterThan(a.help.ward * 1.5);
  // a band nobody can see yet
  const hidden = await band([near.id], 'geese', 60, 90);
  r = await help(request, far, {attack: hidden.id, mana: 1});
  expect(r.error).toContain('see that band');
  r = await help(request, far, {attack: 999999, mana: 1});
  expect(r.error).toContain('already over');
  expect((await rpc(request, 'wb_help', {spell: 'nope nope nope nope', attack: v.id, mana: 1})).error).toBeTruthy();
});

test('a brand new tower, one Hearth high, sees its first band off even with bad luck', async ({request}) => {
  const w = await towerFor(request), v = await band([w.id], 'knights');
  await sql('update wb.invasions set luck = 1 + $2::float where id = $1', [v.id, (await econ()).attack_luck]);
  await arrive(v.id);
  expect((await tower(request, w)).last_raid.outcome).toBe('rout');
});

test('three friends turn a fight that was going to be lost', async ({request}) => {
  const near = await towerFor(request, {x: 400, y: 400}), friends = [];
  for (const x of [800, 1000, 1200]) friends.push(await towerFor(request, {x, y: 450}));
  await addFloors(near.id, ['kitchen', 'library', 'garden', 'hall']);
  await sql('update wb.towers set threat = 10 where wizard_id = $1', [near.id]);
  const v = await band([near.id]);
  await sql('update wb.invasions set luck = 1 where id = $1', [v.id]);
  const [{r0}] = await sql(`select (wb.attack_odds(v)->>'ratio')::float r0 from wb.invasions v where id = $1`, [v.id]);
  expect(r0).toBeLessThan((await econ()).standoff_at);
  await sql('update wb.towers set mana = 500 where wizard_id = any($1::uuid[])', [friends.map(f => f.id)]);
  for (const f of friends) expect((await help(request, f, {attack: v.id, mana: 1})).ok).toBe(true);
  const [{r1}] = await sql(`select (wb.attack_odds(v)->>'ratio')::float r1 from wb.invasions v where id = $1`, [v.id]);
  expect(r1).toBeGreaterThan((r0 + 2 * (await econ()).rout_at) / 3);
});

test('a Rout: helpers get half their Mana back and a thank-you, and the chronicle names them', async ({request}) => {
  const near = await towerFor(request, {x: 400, y: 400});
  const far = await towerFor(request, {x: 1240, y: 590});
  const v = await band([near.id], 'geese');
  await sql(`update wb.towers set mana = 100, odd = 0 where wizard_id = $1`, [far.id]);
  const sent = (await help(request, far, {attack: v.id, mana: 1})).body[0].helped.mana;
  await arrive(v.id);
  await tower(request, far);
  const [done] = await sql('select * from wb.invasions where id = $1', [v.id]);
  expect(done.outcome).toBe('rout');
  expect(done.hero).toBe(near.id);
  const t = await tower(request, far);
  expect(t.mana).toBeGreaterThan(100 - sent / 2 - 1); expect(t.odd).toBeGreaterThanOrEqual(1);
  const [ch] = await sql(`select text from wb.chronicle where kind = 'help' order by id desc limit 1`);
  expect(ch.text).toContain(far.name);
  expect(ch.text).toContain(near.name);
  expect(ch.text).toContain('put to flight');
  expect(ch.text).not.toContain('In this year');
  const mine = await tower(request, near);
  expect(mine.last_raid.outcome).toBe('rout');
});

test('help that came while you were out is in the next bundle of mail; if you were around it is not', async ({request}) => {
  const near = await towerFor(request, {x: 400, y: 400}), far = await towerFor(request, {x: 1240, y: 590});
  const letters = () => sql(`select subject, body from wb.mailbag where wizard_id = $1 and kind = 'help'`, [near.id]);
  for (const [away, n] of [['1 minute', 0], ['9 hours', 1]]){
    const v = await band([near.id]);
    await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [far.id]);
    await help(request, far, {attack: v.id, mana: 1});
    await sql(`update wb.wizards set last_seen = now() - $2::interval where id = $1`, [near.id, away]);
    await arrive(v.id); await tower(request, far);
    expect(await letters()).toHaveLength(n);
  }
  expect((await letters())[0].body).toContain(`${far.name} sent help`);
  await sql('delete from wb.emails where wizard_id = $1', [near.id]);
  await sql(`insert into wb.emails (wizard_id, email, confirmed, level) values ($1, 'near-help@example.test', true, 'letters')`, [near.id]);
  await sql(`select wb.build_digests(date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles' + interval '1 day 12 hours')`);
  const [mail] = await sql(`select subject, body from wb.outbox where to_email = 'near-help@example.test' order by id desc limit 1`);
  expect(mail.subject).toBe(`${far.name} helped defend your tower`);
  expect(mail.body).toContain('while you were out');
  await sql(`delete from wb.outbox where to_email = 'near-help@example.test'`);
});

test('each tower has its own threat: strong ones meet bigger bands next time, struggling ones smaller, and help never counts against you', async ({request}) => {
  const strong = await towerFor(request, {x: 400, y: 400}), weak = await towerFor(request, {x: 1240, y: 590}), fresh = await towerFor(request, {x: 1000, y: 300});
  const e = await econ(), move = async (w, luck = 1) => {
    const v = await band([w.id]); await sql('update wb.invasions set luck = $2 where id = $1', [v.id, luck]);
    const before = await threatOf(w); await arrive(v.id); const t = await tower(request, w);
    return {by: await threatOf(w) / before, next: t.last_raid.next, outcome: t.last_raid.outcome};
  };
  await sql('update wb.towers set blades = 4000 where wizard_id = $1', [strong.id]);
  await sql('update wb.towers set threat = 50 where wizard_id = $1', [weak.id]);
  const up = await move(strong), down = await move(weak);
  expect(up.by).toBeCloseTo(e.threat_track.up_max, 3); expect(up.next).toBe(1);
  expect(down.by).toBeCloseTo(e.threat_track.down_min, 3); expect(down.next).toBe(-1);
  expect(await threatOf(fresh)).toBe(0.6);                       // nobody else's bands moved
  // luck and a friend's Ward change the fight, never the size of the next one
  const [{hold}] = await sql(`select wb.tower_hold(jsonb_populate_record(null::wb.invasions, '{"foe": "geese"}'), $1) hold`, [weak.id]);
  await sql('update wb.towers set threat = threat * $2 where wizard_id = $1', [weak.id, hold / e.threat_track.target]);
  const v = await band([weak.id]); await sql('update wb.invasions set ward = 1e6 where id = $1', [v.id]);
  const before = await threatOf(weak); await arrive(v.id);
  expect((await tower(request, weak)).last_raid.outcome).toBe('rout');
  expect(await threatOf(weak) / before).toBeCloseTo(1, 1);
});

test('every fight dents some gear, and losing dents more', async ({request}) => {
  const w = await towerFor(request), {blades_used: u} = await econ();
  expect(u.rout).toBeGreaterThan(0); expect(u.standoff).toBeGreaterThan(u.rout); expect(u.shenanigans).toBeGreaterThan(u.standoff);
  await sql('update wb.towers set blades = 1000 where wizard_id = $1', [w.id]);
  const v = await band([w.id]); await arrive(v.id);
  const t = await tower(request, w);
  expect(t.last_raid.outcome).toBe('rout');
  expect(t.last_raid.blades).toBeCloseTo(-1000 * u.rout, 0);
  expect(t.blades).toBeCloseTo(1000 * (1 - u.rout), 0);
});

test('Shenanigans leave two upper floors Untidy; nobody writes it in the chronicle', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['kitchen', 'library']);
  await sql(`update wb.config set value = '5' where key = 'threat'`);
  const helpLines = async () => (await sql(`select count(*)::int as n from wb.chronicle where kind = 'help'`))[0].n;
  const before = await helpLines();
  const v = await band([w.id], 'weeds');
  await arrive(v.id);
  const t = await tower(request, w);
  const [done] = await sql('select * from wb.invasions where id = $1', [v.id]);
  expect(done.outcome).toBe('shenanigans');
  const messy = t.floors.filter(f => f.mess);
  expect(messy).toHaveLength(2);
  expect(messy.every(f => f.idx > 0 && f.mess_level === 1 && f.works === 0.8 && f.mess_text)).toBe(true);
  expect(await helpLines()).toBe(before);
});

test('Mischief and a Hall of Mirrors scare some of the band off', async ({request}) => {
  const w = await towerFor(request);
  const v = await band([w.id]);
  let t = await tower(request, w);
  const plain = t.attacks[0];
  await addFloors(w.id, ['mirrors', 'menagerie', 'music']);
  await sql(`update wb.towers set minions = 60 where wizard_id = $1`, [w.id]);
  t = await tower(request, w);
  expect(t.attacks[0].scared).toBeGreaterThan(plain.scared);
  expect(t.attacks[0].scared).toBeLessThanOrEqual(t.attacks[0].size * 0.5);
  expect(t.attacks[0].id).toBe(Number(v.id));
});

test('Wisdom spots a band coming for you sooner; an Observatory sees every band', async ({request}) => {
  const w = await towerFor(request, {x: 400, y: 400});
  const other = await towerFor(request, {x: 1240, y: 590});
  await band([w.id], 'geese', 8, 40);   // seen by all in 8 minutes
  expect((await tower(request, other)).attacks).toHaveLength(0);
  const t = await tower(request, w);
  if (t.stats.wisdom * 5 >= 8) expect(t.attacks).toHaveLength(1);
  await band([w.id], 'geese', 300, 330);
  expect((await tower(request, other)).attacks).toHaveLength(0);
  await addFloors(other.id, ['observatory']);
  expect((await tower(request, other)).attacks).toHaveLength(1);
});

test('tidying a whole room at once: a level per tidy_mana, never more levels than the mess has', async ({request}) => {
  const me = await towerFor(request, {x: 400, y: 400});
  await addFloors(me.id, ['kitchen']);
  const e = (await sql(`select value from wb.config where key = 'econ'`))[0].value;
  const disaster = () => sql(`update wb.floors set mess = 'goose', mess_until = now() + make_interval(secs => 2.5 * wb.mess_fade(wb.tower_stats($1))) where wizard_id = $1 and idx = 1`, [me.id]);
  await disaster();
  await sql(`update wb.towers set mana = $2 where wizard_id = $1`, [me.id, 3 * e.tidy_mana - 1]);
  let r = await rpc(request, 'wb_tidy', {spell: me.spell, tower: me.id, idx: 1, levels: 3});
  expect(r.error).toContain(`${3 * e.tidy_mana} Mana`);
  // asking for more levels than there are costs only what is there
  await sql(`update wb.towers set mana = 100 where wizard_id = $1`, [me.id]);
  r = await rpc(request, 'wb_tidy', {spell: me.spell, tower: me.id, idx: 1, levels: 9});
  expect(r.ok).toBe(true);
  expect(r.body.floors[1].mess).toBeNull();
  expect((await tower(request, me)).mana).toBeCloseTo(100 - 3 * e.tidy_mana, 0);
  // two of three levels leaves it Untidy
  await disaster();
  r = await rpc(request, 'wb_tidy', {spell: me.spell, tower: me.id, idx: 1, levels: 2});
  expect(r.body.floors[1].mess_level).toBe(1);
});

test('tidying a mess: your own or a neighbour within reach, for a little Mana', async ({request}) => {
  const me = await towerFor(request, {x: 400, y: 400});
  const next = await towerFor(request, {x: 530, y: 400});
  const far = await towerFor(request, {x: 1240, y: 590});
  await addFloors(next.id, ['kitchen']);
  await sql(`update wb.floors set mess = 'feathers', mess_until = now() + interval '1 hour' where wizard_id = $1 and idx = 1`, [next.id]);
  await sql(`update wb.towers set mana = 100 where wizard_id in ($1, $2)`, [me.id, far.id]);
  let r = await rpc(request, 'wb_tidy', {spell: far.spell, tower: next.id, idx: 1});
  expect(r.error).toContain('out of your reach');
  r = await rpc(request, 'wb_tidy', {spell: me.spell, tower: next.id, idx: 1});
  expect(r.ok).toBe(true);
  expect(r.body.floors[1].mess).toBeNull();
  expect((await tower(request, me)).mana).toBeCloseTo(80, 0);
  const [ch] = await sql(`select text from wb.chronicle where kind = 'help' order by id desc limit 1`);
  expect(ch.text).toContain('mop');
  r = await rpc(request, 'wb_tidy', {spell: me.spell, tower: next.id, idx: 1});
  expect(r.error).toContain('tidy');
  // broke wizards cannot tidy
  await sql(`update wb.floors set mess = 'feathers', mess_until = now() + interval '1 hour' where wizard_id = $1 and idx = 1`, [next.id]);
  await sql(`update wb.towers set mana = 5 where wizard_id = $1`, [me.id]);
  r = await rpc(request, 'wb_tidy', {spell: me.spell, tower: next.id, idx: 1});
  expect(r.error).toContain('20 Mana');
  // the reach grows with Mending
  const reach = (await tower(request, me)).reach;
  expect(reach).toBeGreaterThanOrEqual(200);
});

test('a band whose towers have gone wanders off', async ({request}) => {
  const w = await towerFor(request);
  const v = await band([w.id]);
  await sql('delete from wb.towers where wizard_id = $1', [w.id]);
  const other = await towerFor(request);
  await tower(request, other);
  expect((await sql('select * from wb.invasions where id = $1', [v.id]))).toHaveLength(0);
});

test('the last attack carries what its replay needs', async ({request}) => {
  const w = await towerFor(request, {x: 400, y: 400});
  const n = await towerFor(request, {x: 530, y: 400});
  const far = await towerFor(request, {x: 1240, y: 590});
  const v = await band([w.id, n.id], 'knights');
  await sql(`update wb.towers set mana = 500 where wizard_id = $1`, [far.id]);
  await help(request, far, {attack: v.id, mana: 300});
  await arrive(v.id);
  const t = await tower(request, w);
  const r = t.last_raid;
  expect(r.id).toBe(Number(v.id));
  expect(r.foe).toBe('knights');
  expect(r.size).toBeGreaterThan(0);
  expect(r.power).toBeGreaterThan(0);
  expect(r.with).toEqual([n.name]);
  expect(r.helpers).toEqual([far.name]);
  expect(r.story.length).toBeGreaterThan(20);
  expect(r.story).not.toContain('%s');
});

test('one big beast: a little weaker than the band it replaces, and half as easy to scare', async ({request}) => {
  const w = await towerFor(request);
  await addFloors(w.id, ['mirrors', 'menagerie', 'music']);
  await sql(`update wb.towers set minions = 60 where wizard_id = $1`, [w.id]);
  await band([w.id], 'geese');
  const crowd = (await tower(request, w)).attacks[0];
  const v = await band([w.id], 'dragon');
  const t = await tower(request, w), beast = t.attacks[0];
  expect(crowd.solo).toBe(false);
  expect(beast.solo).toBe(true);
  const [{e}] = await sql(`select value as e from wb.config where key = 'econ'`);
  expect(beast.size).toBeCloseTo(crowd.size * e.solo_size, -1);
  expect(beast.scared / beast.size).toBeCloseTo((crowd.scared / crowd.size) * e.solo_scare, 1);
  // the replay knows it was one beast
  await arrive(v.id);
  const after = await tower(request, w);
  expect(after.last_raid.solo).toBe(true);
  expect(after.last_raid.name).toBe('A Dragon With a Poem');
  // the lone beasts are all on the roster, with words for every outcome
  const solos = await sql(`select key, rout, standoff, mess from wb.foes where solo order by key`);
  expect(solos.map(f => f.key)).toEqual(['dragon', 'eagle', 'giant', 'golem', 'griffin', 'hydra', 'kraken', 'minotaur', 'pegasus', 'phoenix', 'sphinx', 'wyvern', 'yeti']);
  expect(solos.every(f => f.rout.includes('%s') && f.standoff && f.mess)).toBe(true);
});
