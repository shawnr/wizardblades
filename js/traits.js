// What each part of a wizard is good (and bad) at. The wizard maker reads this
// to write the character sheet. The four numbers are a proposal for the
// Jan 1 game: Might (fights), Wisdom (reputation: apprentices and Lore), Mending (Tea,
// repairs, helping neighbours) and Mischief (pranks, decoys).

export const STATS = [
  ['might', 'Might', 'The Arsenal hits harder and the tower holds up better'],
  ['wisdom', 'Wisdom', 'Earlier warning, a stronger Ward, more Lore and spells that come back sooner'],
  ['mending', 'Mending', 'Faster healing and tidying, and a longer reach for your help'],
  ['mischief', 'Mischief', 'Decoys that send attackers away, and lower prices in the Odd Things shop'],
];

export const TRAITS = {
  school: {
    fire:     {stats: {might: 3}, does: 'hits invaders hardest of anyone', good: 'Strongest in a fight', bad: 'Occasionally sets the kitchen alight'},
    hedge:    {stats: {mending: 3}, does: 'brews extra Tea and reaches farther to help other towers', good: 'Brews extra Tea and helps towers farther away', bad: 'Talks to the plants, and they talk back'},
    seeing:   {stats: {wisdom: 3}, does: 'spots invaders early and reads the Big Bad\'s moods ahead', good: 'Spots invaders early and reads the Big Bad\'s moods', bad: 'Already knows how every story ends'},
    trickery: {stats: {mischief: 3}, does: 'confounds invaders with decoys and plays the best pranks', good: 'Decoys in battle, and the best at pranks', bad: 'Nobody believes a word they say'},
    weather:  {stats: {might: 1, wisdom: 1, mischief: 1}, does: 'is a little good at everything, like a mild spring day', good: 'A bit of Might, Wisdom and Mischief', bad: 'Forecasts are mostly wrong on Tuesdays'},
  },
  hat: {
    cone:  {name: 'Pointed hat', stats: {wisdom: 1}, wear: 'a pointed hat that keeps the mind sharp', good: 'Apprentices learn a little faster', bad: 'Snags on every doorframe'},
    bent:  {name: 'Bent hat', stats: {mischief: 1}, wear: 'a bent hat that attracts odd luck', good: 'Odd Things turn up on the doorstep', bad: 'Points the wrong way in a strong wind'},
    wide:  {name: 'Wide brim', stats: {mending: 1}, wear: 'a wide brim that keeps the rain off', good: 'The tower shrugs off bad weather', bad: 'Neighbours keep borrowing it for shade'},
    hood:  {name: 'Hood', stats: {mischief: 1}, wear: 'a deep hood that hides a great deal', good: 'Pranks are hard to trace back', bad: 'Often mistaken for a passing monk'},
    crown: {name: 'Crown', stats: {might: 1}, wear: 'a crown that nobody remembers granting', good: 'Apprentices hop to it', bad: 'Unbearable at tea parties'},
  },
  beard: {
    long:   {name: 'Long beard', stats: {wisdom: 1}, wear: 'a long beard full of old wisdom and older soup', good: 'Lore piles up faster', bad: 'Dips into the soup'},
    forked: {name: 'Forked beard', stats: {mischief: 1}, wear: 'a forked beard for plotting two schemes at once', good: 'Can plot two schemes at once', bad: 'The two halves rarely agree'},
    short:  {name: 'Short beard', stats: {mending: 1}, wear: 'a tidy short beard that never gets in the way', good: 'Repairs go quicker', bad: 'Not taken seriously at wizard conferences'},
    none:   {name: 'No beard', stats: {might: 1}, wear: 'no beard at all, and time to spare for it', good: 'Bounces back fast after a raid', bad: 'Constantly asked where the beard went'},
  },
  robe: {
    bell:  {name: 'Bell robe', stats: {mending: 1}, wear: 'a roomy bell robe with pockets for extra Tea', good: 'Pockets hold extra Tea', bad: 'Slow on stairs'},
    slim:  {name: 'Slim robe', stats: {wisdom: 1}, wear: 'a slim robe built for running up battlements', good: 'First to the battlements', bad: 'Always slightly chilly'},
    cloak: {name: 'Cloak', stats: {might: 1}, wear: 'a cloak that swirls at the right moment', good: 'Invaders hesitate when it swirls', bad: 'Trips over it at the wrong moment'},
  },
  staff: {
    orb:     {name: 'Orb staff', stats: {might: 1}, wear: 'an orb staff that hits hard', good: 'Spells hit harder', bad: 'Heavier than it looks, and it looks heavy'},
    crook:   {name: 'Crook', stats: {mending: 1}, wear: 'a shepherd’s crook for mending what others break', good: 'Can mend other wizards’ towers', bad: 'Sheep follow it everywhere'},
    crystal: {name: 'Crystal staff', stats: {wisdom: 1}, wear: 'a crystal staff that glimpses trouble coming', good: 'Glimpses invasions before they land', bad: 'Hums during quiet moments'},
  },
};

const PARTS = ['school', 'hat', 'beard', 'robe', 'staff'];

// The character sheet for a look and a name (name may be empty).
export function describe(look, name, schoolName, title = ''){
  const t = Object.fromEntries(PARTS.map(p => [p, TRAITS[p][look[p]]]));
  const stats = {might: 0, wisdom: 0, mending: 0, mischief: 0};
  for (const p of PARTS) for (const [k, v] of Object.entries(t[p].stats)) stats[k] += v;
  const top = Math.max(...Object.values(stats));
  const best = Object.keys(stats).filter(k => stats[k] === top);
  const who = name || `This ${schoolName} wizard`;
  const prose = `${who} ${name ? `is a ${schoolName} wizard who ` : ''}${t.school.does}. `
    + `Under ${t.hat.wear}, with ${t.beard.wear}, ${name || 'they'} ${name ? 'wears' : 'wear'} ${t.robe.wear} and ${name ? 'carries' : 'carry'} ${t.staff.wear}.`;
  return {
    title: `${name || 'Your wizard'} ${title}`.trim(),
    best: best.length === 1 ? STATS.find(s => s[0] === best[0])[1] : null,
    prose,
    stats,
    strengths: PARTS.map(p => ({part: p, from: p === 'school' ? `${schoolName} school` : t[p].name, text: t[p].good})),
    quirks: PARTS.map(p => ({part: p, from: p === 'school' ? `${schoolName} school` : t[p].name, text: t[p].bad})),
  };
}
