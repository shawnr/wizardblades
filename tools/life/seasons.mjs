// What the seasons bring to the apprentices' diaries: events that only come at their time of year,
// which of the older events belong to a season, weather by season, and the one line the Chronicle
// gets when a season turns.
//   node tools/life/seasons.mjs supabase/migrations/<timestamp>_<name>.sql    writes just this part
// tools/life/build.mjs puts it after everything else, so a full rebuild keeps the seasons.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const SEASONS = ['winter', 'spring', 'summer', 'autumn'];

// The day a season begins, every tower notices. (winter's is first_snow, from content.mjs)
export const TURNS = {winter: 'first_snow', spring: 'first_blossom', summer: 'first_heat', autumn: 'first_leaf'};

// happenings: the whole tower lives through it. day: one apprentice's own. crazes spread, and lead somewhere.
export const CONTENT = {
  spring: {
    happenings: [
      {key: 'first_blossom', memo: 'the first blossom', say: ['The first blossom is out! One tree, one branch, eleven flowers. We have all been to look at it.', 'First day of spring. {wizard} opened every window and the winter blew out all at once, with some of the paperwork.']},
      {key: 'under_the_beds', memo: 'what was under the beds', say: ['Spring cleaning. We moved the beds and found nine odd socks, a trombone and Tuesday\'s soup.', 'Spring cleaning. Nobody knows whose the trombone is. Nobody is asking loudly.']},
      {key: 'lamb_visit', memo: 'the lambs', say: ['Lambs got in downstairs. They bounced up two flights and could not work out down.', 'Four lambs in the tower today. We formed a chain on the stairs and passed them along like buckets.']},
      {key: 'nest_hat', memo: 'the nest', say: ['A robin has nested in {wizard}\'s second best hat. The hat is not to be moved until the robin says so.', 'There is a nest in {wizard}\'s hat. We are all tiptoeing past the hat stand.']},
    ],
    day: [
      {key: 'sneeze_season', tone: 'bad', memo: 'the sneezing', say: ['Pollen. I sneezed forty times before lunch and put out two candles that were in another room.']},
      {key: 'puddle_jump', tone: 'good', say: ['Jumped in every puddle between here and the gate. One was much deeper than the others. Worth it.', 'Found the best puddle of the year. Told nobody. Went back twice.']},
      {key: 'seed_mystery', tone: 'good', memo: 'the mystery seed', next: ['seed_grown'], gap: [6, 12], say: ['Planted a seed with no label. Everyone has a guess. {other} has put a biscuit on "marrow".']},
      {key: 'seed_grown', tone: 'good', step: true, say: ['The mystery seed has come up. It is a slightly larger mystery.', 'The mystery seed is a marrow. {other} is insufferable, and has eaten my biscuit.']},
      {key: 'coat_off', tone: 'meh', say: ['Went out without a coat because it is spring. It is not that much spring.']},
      {key: 'lambing_song', tone: 'good', say: ['The birds start at four in the morning now. I lay there and learned the tune.']},
      {key: 'blossom_soup', tone: 'meh', say: ['Blossom blew in at supper and landed in everybody\'s soup. We ate it. It tasted of soup.']},
    ],
    crazes: [
      {key: 'kite_flying', name: 'kite flying', start: ['Made a kite out of an old robe. It flew better than the robe ever fitted.', 'Someone let me hold their kite for one minute. I need a kite.'],
        doing: ['Got my kite higher than the weathercock. The weathercock looked away.', 'My kite is stuck in the only tree for a mile. I have written to it.'], over: ['My kite came down on its own and I left it folded. We had a good spring.'],
        fallout: [{c: 'So many kites went up from {wizard}\'s tower that a passing heron had to ask for directions.', d: 'There were so many kites up today that a heron landed and asked the way. Somebody drew it a map.'},
          {c: 'The kite flyers of {wizard}\'s tower tied all their strings to one doorknob, and the wind has taken the door.', d: 'We tied all the kites to one door so we could have lunch. We have no door there now. Lunch was nice.'}]},
    ],
  },
  summer: {
    happenings: [
      {key: 'first_heat', memo: 'the first hot day', say: ['First day of summer. The candles have gone soft and so has the Foreman.', 'Summer is here! Everyone took their boots off at once. It was a mistake, but a shared one.']},
      {key: 'cellar_nap', memo: 'the nap in the cellar', say: ['Too hot to work, so the whole tower had a nap in the cellar. Woke up stuck to a barrel.', 'We all slept in the cellar because it is cool down there. {wizard} snores in Latin.']},
      {key: 'ice_wizardry', memo: 'the ice', say: ['{wizard} magicked up one enormous block of ice for the hot weather. We sat round it all day like a campfire.', 'There was ice today! A piece the size of a cow. By supper it was the size of a cat and we said our goodbyes.']},
      {key: 'midnight_swim', memo: 'the midnight swim', say: ['Too hot to sleep, so we all went for a swim by moonlight. Something in the river joined in. It had lovely manners.', 'Midnight swim! I went in with one towel and came out with three.']},
    ],
    day: [
      {key: 'nose_burn', tone: 'bad', say: ['Fell asleep on the grass with a book on my face. I now have a pale rectangle.']},
      {key: 'butter_melt', tone: 'bad', say: ['The butter melted, ran off the table and was last seen on the stairs.']},
      {key: 'grass_nap', tone: 'good', say: ['Lay in the long grass and did nothing with great skill.', 'Found a patch of shade exactly my shape. Stayed till it moved.']},
      {key: 'wasp_picnic', tone: 'meh', memo: 'the wasp', say: ['Ate lunch outside with a wasp. The wasp chose the menu.']},
      {key: 'robe_sleeves', tone: 'meh', say: ['Cut the sleeves off my robe for the heat. {other} asked for the sleeves. I do not know why and I did not ask.']},
      {key: 'late_light', tone: 'good', say: ['It stays light so late now. Read on the front step until the page went blue.']},
      {key: 'cricket_choir', tone: 'meh', say: ['There is one cricket in my room. I have thanked it. It thinks I want more.']},
    ],
    crazes: [
      {key: 'splash_ambush', name: 'splash ambushes', start: ['Got a jug of water down the neck on the stairs. It is war, and I am so much cooler.', 'I have joined the splashing. I keep a full teapot on me at all times.'],
        doing: ['Waited behind a door for an hour with a bucket. It was {wizard}. We have agreed it was a leak.', 'Soaked twice before breakfast. My revenge is chilling in the cellar.'], over: ['Laid down my bucket. I would like one dry sock.'],
        fallout: [{c: 'The splashing at {wizard}\'s tower reached such heights that three ducks moved in.', d: 'There are ducks on the second landing. In fairness, there is a pond there now.'},
          {c: 'A great splash battle in {wizard}\'s tower ended in a draw when somebody drank the ammunition.', d: 'The big splash battle ended because somebody drank all the water. It was a hot day. I am not sorry.'}]},
    ],
  },
  autumn: {
    happenings: [
      {key: 'first_leaf', memo: 'the first leaf', say: ['The first leaf came down today. A minion caught it and will not put it down.', 'First day of autumn. The trees went gold overnight and are being very modest about it.']},
      {key: 'jam_flood', memo: 'the jam', say: ['Jam day. The pot boiled over and we now have a jam landing. It is sticky, but it is a very good year for plums.', 'Everyone made jam. I have jam in my boots, and I was nowhere near the jam.']},
      {key: 'leaf_pile', memo: 'the leaf pile', say: ['We raked every leaf into one pile as high as the door and took turns. {wizard} went last and has not come out.', 'Jumped in the great leaf pile. So had a hedgehog, earlier. We have both apologised.']},
      {key: 'fog_supper', memo: 'the foggy supper', say: ['Fog so thick at supper that I ate somebody else\'s. It was better than mine.', 'Autumn fog all day. We rang a spoon on a pan so people could find the stairs.']},
    ],
    day: [
      {key: 'mushroom_walk', tone: 'good', say: ['Went looking for mushrooms. Found a ring of them, stood in it, and was home by last Tuesday.', 'Found a mushroom as big as my hat. Swapped them for a joke. Nobody noticed until noon.']},
      {key: 'geese_leaving', tone: 'meh', memo: 'the geese leaving', say: ['The geese flew south over the tower, shouting. I shouted back. I think we parted as friends.']},
      {key: 'wet_leaf_slip', tone: 'bad', say: ['Slipped on a wet leaf and slid the whole length of the courtyard. Got a round of applause and a bruise.']},
      {key: 'apple_shoulder', tone: 'bad', say: ['An apple fell on me. Then another. I looked up and the squirrel looked away.']},
      {key: 'first_fire', tone: 'good', say: ['They lit the big fire tonight, the first time since spring. Everybody was suddenly very interested in sitting still.']},
      {key: 'chestnut_pop', tone: 'good', say: ['Roasted chestnuts with {other}. One went off like a cannon and is still up there in the rafters.']},
      {key: 'dark_early', tone: 'meh', say: ['Dark before supper now. I walked into {other}, and we both said sorry to the coat stand.']},
    ],
    crazes: [],
  },
  winter: {
    happenings: [
      {key: 'neighbour_snow_war', memo: 'the snowball war', say: ['The tower next door started a snowball war. We finished it. Then they finished it again. Then there was soup.', 'Snowball war with the tower next door. We won, but they have my mitten and are asking for terms.']},
      {key: 'snowed_in', memo: 'being snowed in', say: ['Snowed in. The front door opens on to a wall of white with the shape of the door in it.', 'We could not get out for snow, so nobody could make us. Best day of the year.']},
      {key: 'frozen_wash', memo: 'the frozen washing', say: ['The washing froze on the line. Nine robes marched in through the door on their own two hems.', 'All our robes froze solid. We stood them round the fire and they bowed, one by one, as they thawed.']},
      {key: 'long_night_tales', memo: 'the long night of stories', say: ['Longest night yet, so we sat up and told stories. Mine had a goose in it. They all have a goose in them.', 'Everyone piled round the fire with blankets for stories. I was a pillow for three people and proud of it.']},
    ],
    day: [
      {key: 'ice_slide', tone: 'good', say: ['Somebody polished the ice in the courtyard. I went from the gate to the kitchen in one go, still holding the tray.', 'Slid all the way across the frozen pond on purpose. The second half was not on purpose.']},
      {key: 'chilblain', tone: 'bad', say: ['My toes have gone a colour we do not have a name for. Sat with them by the fire until they forgave me.']},
      {key: 'hot_brick', tone: 'good', say: ['Took a hot brick to bed. {other} asked what its name was. It did not have one until then. It is Gerald.']},
      {key: 'snow_boots_wet', tone: 'bad', say: ['Put my boots on. There was snow in them. I would like to speak to whoever did that, and I know it was a minion.']},
      {key: 'breath_dragon', tone: 'good', say: ['So cold that my breath smoked. Was a dragon all morning. {other} surrendered.']},
      {key: 'robin_crumbs', tone: 'good', say: ['Fed the robin on the sill. It brought a friend. By noon I had a committee.']},
      {key: 'six_blankets', tone: 'meh', say: ['Slept under six blankets. Could not turn over. Had to be let out by {other}.']},
    ],
    crazes: [
      {key: 'tray_sledging', name: 'tea tray sledging', start: ['Went down the hill on a tea tray. Went straight back up the hill.', 'Someone lent me their second best tray. I am a sledger now.'],
        doing: ['New record on the tea tray: gate to duck pond. The ducks have asked for a warning next time.', 'Waxed my tray. Regretted it about halfway down.'], over: ['Gave the tray back to the Kitchen. It is a different shape from when I borrowed it.'],
        fallout: [{c: 'Every tray in {wizard}\'s tower has gone down the hill, and tea there is now served by hand, one cup at a time, by someone walking very slowly.', d: 'There are no trays left. I carried tea up four floors in my hands today. Every tray is at the bottom of the hill.'},
          {c: 'Sledgers from {wizard}\'s tower came down the hill so fast that two of them arrived in tomorrow, and had to wait for the rest.', d: 'The sledging got very fast. Two of us arrived a bit before we set off. They had already put the kettle on.'}]},
    ],
  },
};

// older events (content.mjs) that only make sense at their time of year
export const TAGS = {
  first_snow: ['winter'], snowball: ['winter'], first_snowman: ['winter'], obs_cold: ['autumn', 'winter'],
  spring_clean: ['spring'], duckling_parade: ['spring'], garden_bloom: ['spring', 'summer'], bee_ear: ['spring', 'summer'],
  picnic: ['spring', 'summer'], firefly_jar: ['summer'], berry_picking: ['summer', 'autumn'],
  giant_pumpkin: ['autumn'], conkers: ['autumn'], leaf_collecting: ['autumn'],
};

// the older weather by its place in content.mjs (the rest can come any day), and some more for each season
export const WEATHER_TAGS = {1: ['autumn', 'winter', 'spring'], 2: ['autumn', 'winter'], 3: ['spring', 'summer', 'autumn'], 5: ['winter'], 9: ['spring', 'summer', 'autumn'], 10: ['winter'],
  12: ['winter', 'spring'], 13: ['summer'], 16: ['spring', 'autumn'], 17: ['autumn', 'winter'], 19: ['winter']};
export const WEATHER_FROM = 40;      // our own lines count up from here, clear of content.mjs
export const WEATHER = {
  spring: ['Sun and rain at once. Nobody knew what to wear.', 'Blossom blowing about like confetti.', 'Soft rain, and everything smelled green.', 'April weather: all of it, twice.'],
  summer: ['Hot. The gargoyles were panting.', 'Not one cloud. We checked.', 'So warm the candles leaned.', 'A summer storm, and then steam off the roof.'],
  autumn: ['Leaves going past the window sideways.', 'Cold in the morning, gold by noon.', 'Wind with leaves in it.', 'The first real chill. Scarves everywhere.'],
  winter: ['Snow up to the second step.', 'So cold the bell rang flat.', 'Snowing in big slow flakes, like it had all day.', 'Dark by teatime, and very starry.'],
};

// The Chronicle gets one of these each time a season turns, a different one each year.
export const CHRONICLE = {
  winter: ['The first snow fell on the 1st of December. The geese took it personally.', 'Winter came in the night and left its boots in the hall. The whole island is white and rather quiet.', 'Snow fell on every tower at once, and for one morning nobody was late, because nobody went.'],
  spring: ['Spring arrived on the 1st of March, a little out of breath. The first blossom has been seen, counted and congratulated.', 'The snow packed up and left without paying. Blossom has moved into its room.', 'The island thawed on the 1st of March, and several hats lost in December have come to light.'],
  summer: ['Summer began on the 1st of June. The cheese has been moved to the cellar for its own safety.', 'Summer came, and every tower on the island opened every window it had. The hum is thought to be bees.', 'The long days are here. The sun was asked to leave at nine and said it would just finish its drink.'],
  autumn: ['The leaves turned on the 1st of September, all of them, as if somebody had given a signal.', 'Autumn came in with muddy boots and an armful of apples, and was forgiven.', 'The trees went gold on the 1st of September. The squirrels have declared it a working holiday.'],
};

const q = s => s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`;
const arr = a => a == null ? 'null' : `array[${a.map(q).join(', ')}]::text[]`;
const js = o => `${q(JSON.stringify(o))}::jsonb`;

// every new event: {key, grp, tone, say, seasons, ...}
export function events(){
  const out = [];
  for (const s of SEASONS){
    const c = CONTENT[s];
    for (const h of c.happenings) out.push({...h, grp: 'happening', tone: 'meh', say: {t: h.say}, seasons: [s], extra: TURNS[s] === h.key ? {turn: s} : null});
    for (const e of c.day) out.push({...e, grp: 'day', say: {t: e.say}, seasons: [s]});
    for (const f of c.crazes) out.push({key: f.key, grp: 'fad', tone: 'good', say: {start: f.start, doing: f.doing, over: f.over}, seasons: [s], extra: {name: f.name, fallout: f.fallout}});
  }
  return out;
}
export function seasonsSql(){
  const ev = events(), sql = [];
  sql.push(`delete from wb.life_events where key in (${ev.map(e => q(e.key)).join(', ')});`);
  sql.push(`insert into wb.life_events (key, grp, tone, memo, say, next, gap, step, extra, seasons) values\n  ${ev.map(e =>
    `(${q(e.key)}, ${q(e.grp)}, ${q(e.tone)}, ${q(e.memo)}, ${js(e.say)}, ${arr(e.next)}, ${e.gap ? `array[${e.gap}]::int[]` : 'null'}, ${!!e.step}, ${e.extra ? js(e.extra) : 'null'}, ${arr(e.seasons)})`).join(',\n  ')};`);
  sql.push(`update wb.life_events e set seasons = x.s from (values\n  ${Object.entries(TAGS).map(([k, s]) => `(${q(k)}, ${arr(s)})`).join(',\n  ')}) x(k, s) where e.key = x.k;`);
  sql.push(`update wb.life_events set extra = coalesce(extra, '{}') || '{"turn": "winter"}' where key = 'first_snow';`);
  const w = SEASONS.flatMap(s => WEATHER[s].map(t => [s, t]));
  sql.push(`delete from wb.life_lines where (kind = 'weather' and n >= ${WEATHER_FROM}) or kind in (${SEASONS.map(s => q('turn_' + s)).join(', ')});`);
  sql.push(`insert into wb.life_lines (kind, n, text, seasons) values\n  ${w.map(([s, t], i) => `('weather', ${WEATHER_FROM + i}, ${q(t)}, ${arr([s])})`).join(',\n  ')};`);
  sql.push(`update wb.life_lines l set seasons = x.s from (values\n  ${Object.entries(WEATHER_TAGS).map(([n, s]) => `(${n}, ${arr(s)})`).join(',\n  ')}) x(n, s) where l.kind = 'weather' and l.n = x.n;`);
  sql.push(`insert into wb.life_lines (kind, n, text) values\n  ${SEASONS.flatMap(s => CHRONICLE[s].map((t, i) => `(${q('turn_' + s)}, ${i}, ${q(t)})`)).join(',\n  ')};`);
  return sql.join('\n\n') + '\n';
}
// the same, to read
export function seasonsDoc(){
  const cap = s => s[0].toUpperCase() + s.slice(1), li = l => l.map(t => `  - ${t}`).join('\n');
  return [`## The seasons\n\nThese only come at their time of year on the wizards' calendar (source: \`tools/life/seasons.mjs\`). On the day a season begins, every tower writes about it, and the Chronicle gets one line.`,
    ...['spring', 'summer', 'autumn', 'winter'].map(s => { const c = CONTENT[s];
      return `### ${cap(s)}\n\n${[...c.happenings.map(h => `- **${h.key}** _(the whole tower${TURNS[s] === h.key ? ', on the first day' : ''})_\n${li(h.say)}`), ...c.day.map(e => `- **${e.key}**${e.step ? ' _(a follow-up)_' : ''}\n${li(e.say)}`),
        ...c.crazes.map(f => `- **${f.name}** _(a craze)_\n${li([...f.start, ...f.doing, ...f.over, ...f.fallout.flatMap(x => ['Chronicle: ' + x.c, 'Diaries: ' + x.d])])}`)].join('\n')}\n\nOlder events kept to this season: ${Object.keys(TAGS).filter(k => TAGS[k].includes(s)).join(', ')}.\n\nWeather:\n${WEATHER[s].map(t => `- ${t}`).join('\n')}\n\nChronicle:\n${CHRONICLE[s].map(t => `- ${t}`).join('\n')}`; })].join('\n\n');
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href){
  if (!process.argv[2]){ console.error('usage: node tools/life/seasons.mjs <migration.sql>'); process.exit(1); }
  writeFileSync(process.argv[2], '-- Generated by tools/life/seasons.mjs. Edit that file, not this one.\n' + seasonsSql());
}
