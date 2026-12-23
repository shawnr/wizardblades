// Gentle suggestions for new players: a star on one or two floors and one study that would help
// most right now. Plain rules, not a solver; players are free to ignore them and learn their own way.
// Floors being built or on the Foreman's list count as had, so the star moves on once you've picked.

const has = (have, ...ks) => ks.some(k => have[k]);
// tw is the tower view; returns [{kind, why}] in order, at most two, only floors unlocked now
export function suggestFloors(tw){
  const have = {};
  for (const f of tw.floors || []) have[f.kind] = (have[f.kind] || 0) + 1;
  for (const k of [...(tw.queue || []), tw.building && tw.building.kind].filter(Boolean)) have[k] = (have[k] || 0) + 1;
  const height = (tw.floors || []).length + (tw.queue || []).length + (tw.building ? 1 : 0), U = tw.unlocks || {};
  const open = k => height >= (U[k] || 0);
  const C = tw.teacup || {}, thirsty = C.target != null && C.target < tw.rules.moods.calm;
  const ideas = [
    !has(have, 'kitchen') && ['kitchen', 'Tea keeps your apprentices happy.'],
    !has(have, 'library', 'scriptorium') && ['library', 'Lore pays for research, a Foreman and defenses.'],
    thirsty && [['tearoom', 'garden', 'kitchen'].find(open), 'Your Tea is running low.'],
    C.comfort < 1 && [Object.keys(C.comfort_floors || {}).filter(k => k !== 'hearth' && open(k))
      .sort((a, b) => (have[a] || 0) - (have[b] || 0) || C.comfort_floors[b] - C.comfort_floors[a])[0], 'The tower could use somewhere to unwind.'],
    !has(have, 'forge', 'armory') && ['forge', 'Sword-staffs for the Arsenal, which fights in every battle.'],
    !has(have, 'observatory', 'belfry') && ['observatory', 'Spots invaders early, and makes Lore.'],
    !has(have, 'workshop') && ['workshop', 'Floors go up faster.'],
    !has(have, 'hall') && ['hall', 'Conjures minions on its own.'],
    !has(have, 'rooftop') && ['rooftop', 'Its brooms carry supplies, so every floor works a little better.'],
    tw.affinity && ['' + tw.affinity, 'Your school runs it half again as well.'],
  ].filter(x => x && x[0] && open(x[0]));
  const out = [];
  for (const [kind, why] of ideas) if (!out.some(o => o.kind === kind) && out.length < 2) out.push({kind, why});
  return out;
}
// one study, or none when nothing is worth suggesting
export function suggestStudy(tw){
  const ups = tw.upgrades || [], lv = k => (ups.find(u => u.key === k) || {}).level ?? 0, ok = k => { const u = ups.find(x => x.key === k); return u && u.level < u.max; };
  const C = tw.teacup || {};
  const ideas = [
    lv('quills') < 1 && ['quills', 'More Lore pays for every other study.'],
    C.target != null && C.target < tw.rules.moods.calm && ['teapot', 'Your Tea is running low; this keeps it warm longer.'],
    !tw.builders && lv('knack') < 1 && ['knack', 'Every tap does more while you build by hand.'],
    tw.builders && lv('scaffolds') < 2 && ['scaffolds', 'Your builders lay stones faster.'],
    lv('cauldrons') < 1 && ['cauldrons', 'More Mana for floors.'],
    lv('quills') < 3 && ['quills', 'More Lore pays for every other study.'],
  ].filter(x => x && ok(x[0]));
  return ideas.length ? {key: ideas[0][0], why: ideas[0][1]} : null;
}
