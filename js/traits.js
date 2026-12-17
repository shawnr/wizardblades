// What each part of a wizard is good (and bad) at. The wizard maker reads this
// to write the character sheet. The four numbers are a proposal for the
// Jan 1 game: Might (fights), Wits (spotting trouble, Lore), Mending (Tea,
// repairs, helping neighbours) and Mischief (pranks, decoys).

export const STATS = [
  ['might', 'Might', 'Fighting off invaders'],
  ['wits', 'Wits', 'Spotting trouble and gathering Lore'],
  ['mending', 'Mending', 'Tea, repairs, and helping neighbours'],
  ['mischief', 'Mischief', 'Pranks and decoys'],
];

export const TRAITS = {
  school: {
    fire:     {stats: {might: 3}, does: 'hits invaders hardest of anyone', good: 'Strongest in a fight', bad: 'Occasionally sets the kitchen alight'},
    hedge:    {stats: {mending: 3}, does: 'brews extra Tea and patches up other towers', good: 'Brews extra Tea and mends other towers', bad: 'Talks to the plants, and they talk back'},
    seeing:   {stats: {wits: 3}, does: 'spots invaders early and warns the whole map', good: 'Spots invaders early and warns the whole map', bad: 'Already knows how every story ends'},
    trickery: {stats: {mischief: 3}, does: 'confounds invaders with decoys and plays the best pranks', good: 'Decoys in battle, and the best at pranks', bad: 'Nobody believes a word they say'},
    weather:  {stats: {might: 1, wits: 1, mischief: 1}, does: 'changes the weather over nearby towers, for better or worse', good: 'Changes the weather for nearby towers', bad: 'Forecasts are mostly wrong on Tuesdays'},
  },
  hat: {
    cone:  {name: 'Pointed hat', stats: {wits: 1}, wear: 'a pointed hat that keeps the mind sharp', good: 'Apprentices learn a little faster', bad: 'Snags on every doorframe'},
    bent:  {name: 'Bent hat', stats: {mischief: 1}, wear: 'a bent hat that attracts odd luck', good: 'Odd Things turn up on the doorstep', bad: 'Points the wrong way in a strong wind'},
    wide:  {name: 'Wide brim', stats: {mending: 1}, wear: 'a wide brim that keeps the rain off', good: 'The tower shrugs off bad weather', bad: 'Neighbours keep borrowing it for shade'},
    hood:  {name: 'Hood', stats: {mischief: 1}, wear: 'a deep hood that hides a great deal', good: 'Pranks are hard to trace back', bad: 'Often mistaken for a passing monk'},
    crown: {name: 'Crown', stats: {might: 1}, wear: 'a crown that nobody remembers granting', good: 'Apprentices hop to it', bad: 'Unbearable at tea parties'},
  },
  beard: {
    long:   {name: 'Long beard', stats: {wits: 1}, wear: 'a long beard full of old wisdom (and old soup)', good: 'Lore piles up faster', bad: 'Dips into the soup'},
    forked: {name: 'Forked beard', stats: {mischief: 1}, wear: 'a forked beard for plotting two schemes at once', good: 'Can plot two schemes at once', bad: 'The two halves rarely agree'},
    short:  {name: 'Short beard', stats: {mending: 1}, wear: 'a tidy short beard that never gets in the way', good: 'Repairs go quicker', bad: 'Not taken seriously at wizard conferences'},
    none:   {name: 'No beard', stats: {might: 1}, wear: 'no beard at all, and boundless energy', good: 'Bounces back fast after a raid', bad: 'Constantly asked where the beard went'},
  },
  robe: {
    bell:  {name: 'Bell robe', stats: {mending: 1}, wear: 'a roomy bell robe with pockets for extra Tea', good: 'Pockets hold extra Tea', bad: 'Slow on stairs'},
    slim:  {name: 'Slim robe', stats: {wits: 1}, wear: 'a slim robe built for running up battlements', good: 'First to the battlements', bad: 'Always slightly chilly'},
    cloak: {name: 'Cloak', stats: {might: 1}, wear: 'a dramatic cloak that swirls at the right moment', good: 'Invaders hesitate when it swirls', bad: 'Trips over it at the wrong moment'},
  },
  staff: {
    orb:     {name: 'Orb staff', stats: {might: 1}, wear: 'an orb staff that hits hard', good: 'Spells hit harder', bad: 'Heavy. Very heavy.'},
    crook:   {name: 'Crook', stats: {mending: 1}, wear: 'a shepherd’s crook for mending what others break', good: 'Can mend other wizards’ towers', bad: 'Sheep follow everywhere'},
    crystal: {name: 'Crystal staff', stats: {wits: 1}, wear: 'a crystal staff that glimpses trouble coming', good: 'Glimpses invasions before they land', bad: 'Hums during quiet moments'},
  },
};

const EPITHET = {might: 'the Formidable', wits: 'the Far-Seeing', mending: 'the Kindly', mischief: 'the Unpredictable'};
const PARTS = ['school', 'hat', 'beard', 'robe', 'staff'];

// The character sheet for a look and a name (name may be empty).
export function describe(look, name, schoolName){
  const t = Object.fromEntries(PARTS.map(p => [p, TRAITS[p][look[p]]]));
  const stats = {might: 0, wits: 0, mending: 0, mischief: 0};
  for (const p of PARTS) for (const [k, v] of Object.entries(t[p].stats)) stats[k] += v;
  const top = Math.max(...Object.values(stats));
  const best = Object.keys(stats).filter(k => stats[k] === top);
  const who = name || `This ${schoolName} wizard`;
  const prose = `${who} ${name ? `is a ${schoolName} wizard who ` : ''}${t.school.does}. `
    + `Under ${t.hat.wear}, with ${t.beard.wear}, ${name || 'they'} ${name ? 'wears' : 'wear'} ${t.robe.wear} and ${name ? 'carries' : 'carry'} ${t.staff.wear}.`;
  return {
    title: name ? `${name} ${best.length === 1 ? EPITHET[best[0]] : 'the Well-Rounded'}` : `A ${schoolName} wizard`,
    prose,
    stats,
    strengths: PARTS.map(p => ({part: p, from: p === 'school' ? `${schoolName} school` : t[p].name, text: t[p].good})),
    quirks: PARTS.map(p => ({part: p, from: p === 'school' ? `${schoolName} school` : t[p].name, text: t[p].bad})),
  };
}
