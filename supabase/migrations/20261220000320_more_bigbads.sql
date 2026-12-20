-- More Big Bads (Shawn, Dec 19 2026): twelve new kinds, three or four variants each, and traits.
-- A variant can carry trait pools ({"colour": [...], "breath": [...]}). Each Big Bad rolls one value from
-- each pool when it is forecast, and its name and stories fill {trait} (or {~trait}, lower case) from them.
-- The picture uses them too: a giant's colour picks its skin, a dragon's breath picks what it breathes.
-- band names the foe drawn as the crowd in the replay, for Big Bads that come as a crowd.

alter table wb.bigbad_variants add column traits jsonb not null default '{}',
  add column band text references wb.foes(key);
alter table wb.bigbads add column traits jsonb not null default '{}';

-- one value from each pool
create function wb.roll_traits(pools jsonb) returns jsonb language sql volatile as $$
  select coalesce(jsonb_object_agg(k, p -> floor(random() * jsonb_array_length(p))::int), '{}')
  from jsonb_each(coalesce(pools, '{}')) as x(k, p) where jsonb_typeof(p) = 'array' and jsonb_array_length(p) > 0
$$;
revoke all on function wb.roll_traits(jsonb) from public, anon, authenticated;

-- a Big Bad rolls its traits when it is forecast, and again if its variant changes
create function wb.bigbad_traits() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' and new.traits <> '{}' then return new; end if;
  new.traits := wb.roll_traits((select v.traits from wb.bigbad_variants v where v.key = new.variant));
  return new;
end $$;
revoke all on function wb.bigbad_traits() from public, anon, authenticated;
create trigger bigbad_traits before insert or update of variant on wb.bigbads for each row execute function wb.bigbad_traits();

-- fill {trait} and {~trait} from the rolled traits; anything left unfilled is dropped
create function wb.bb_fill(s text, t jsonb) returns text language plpgsql immutable as $$
declare k text; val text;
begin
  for k, val in select key, value from jsonb_each_text(coalesce(t, '{}')) loop
    s := replace(replace(s, '{' || k || '}', val), '{~' || k || '}', lower(val));
  end loop;
  return regexp_replace(s, ' ?\{~?[a-z_]+\}', '', 'g');
end $$;
revoke all on function wb.bb_fill(text, jsonb) from public, anon, authenticated;

-- a Big Bad's variant with its words filled in
create function wb.bb_words(b wb.bigbads) returns wb.bigbad_variants language sql stable as $$
  select v.key, v.kind, wb.bb_fill(v.name, b.traits), wb.bb_fill(v.rout, b.traits), wb.bb_fill(v.standoff, b.traits),
         wb.bb_fill(v.mess, b.traits), v.mark, v.giant, v.traits, v.band
  from wb.bigbad_variants v where v.key = b.variant
$$;
revoke all on function wb.bb_words(wb.bigbads) from public, anon, authenticated;

insert into wb.bigbad_kinds (key, name, floors, stat, hint)
  select key, name, floors, stat, hint from jsonb_to_recordset($j$[
 {
  "key": "dragon",
  "name": "a dragon",
  "floors": [
   "bathhouse",
   "armory",
   "sauna"
  ],
  "stat": "might",
  "hint": "Bathhouses and Saunas are used to whatever a dragon breathes, Armories have the big shields, and the mighty will be wanted on the battlements."
 },
 {
  "key": "colossus",
  "name": "a colossus",
  "floors": [
   "maze",
   "rooftop",
   "gym"
  ],
  "stat": "might",
  "hint": "A Hedge Maze will slow it down and a Rooftop can look it in the eye, and the mighty can push it gently the right way."
 },
 {
  "key": "rift",
  "name": "a rift to Elsewhere",
  "floors": [
   "mirrors",
   "lostfound",
   "library"
  ],
  "stat": "wisdom",
  "hint": "A Hall of Mirrors knows the way to Elsewhere and the Lost and Found knows what comes out of it, and the wise will know how to shut the door."
 },
 {
  "key": "visitors",
  "name": "visitors from the stars",
  "floors": [
   "observatory",
   "owlery",
   "trophy"
  ],
  "stat": "mischief",
  "hint": "Observatories will see them coming and Owleries can talk to anything that flies, and the mischievous can send them off on a wild goose chase."
 },
 {
  "key": "season",
  "name": "a strange season",
  "floors": [
   "garden",
   "sauna",
   "observatory"
  ],
  "stat": "mending",
  "hint": "Gardens and Saunas can stand any weather and an Observatory sees it turning, and those who are good at mending will keep everyone comfortable."
 },
 {
  "key": "plainfolk",
  "name": "the Plainfolk",
  "floors": [
   "jokeshop",
   "gallery",
   "hatroom"
  ],
  "stat": "mischief",
  "hint": "The Plainfolk cannot abide a Joke Shop or a Hat Room, and the mischievous can make them laugh in spite of themselves."
 },
 {
  "key": "recruiters",
  "name": "a recruiting drive",
  "floors": [
   "tearoom",
   "dormitory",
   "gameroom"
  ],
  "stat": "mending",
  "hint": "Apprentices with a good Tea Room and a warm Dormitory do not want to go anywhere, and those who are good at mending will make sure of it."
 },
 {
  "key": "rustlers",
  "name": "a minion rustle",
  "floors": [
   "maze",
   "menagerie",
   "armory"
  ],
  "stat": "might",
  "hint": "Minions hide well in a Hedge Maze or a Menagerie, Armories have nets of their own, and the mighty will stand at the door."
 },
 {
  "key": "developers",
  "name": "developers",
  "floors": [
   "scriptorium",
   "library",
   "gallery"
  ],
  "stat": "wisdom",
  "hint": "Scriptoriums and Libraries can out-paperwork anybody, a Portrait Gallery makes a tower historic, and the wise will find the loophole in the small print."
 },
 {
  "key": "feast",
  "name": "a runaway feast",
  "floors": [
   "kitchen",
   "pantry",
   "gym"
  ],
  "stat": "mending",
  "hint": "Kitchens and Pantries know what to do with food that will not stop, a Workout Room helps with the heavy lifting, and those who are good at mending will see everyone fed."
 },
 {
  "key": "carnival",
  "name": "a carnival",
  "floors": [
   "ballroom",
   "gameroom",
   "music"
  ],
  "stat": "mischief",
  "hint": "Ballrooms and Game Rooms can out-party anything, and the mischievous know how to win at every stall."
 },
 {
  "key": "slumber",
  "name": "a great drowsiness",
  "floors": [
   "belfry",
   "music",
   "gym"
  ],
  "stat": "mischief",
  "hint": "Bell Towers and Music Rooms are too loud to sleep through, and the mischievous know a good prank keeps everyone awake."
 }
]$j$::jsonb) as x(key text, name text, floors text[], stat text, hint text);

insert into wb.bigbad_variants (key, kind, name, rout, standoff, mess, mark, giant, traits, band)
  select key, kind, name, rout, standoff, mess, mark, giant, coalesce(traits, '{}'), band
  from jsonb_to_recordset($j$[
 {
  "key": "hoard_dragon",
  "kind": "dragon",
  "name": "the {colour} Dragon of the Hoard",
  "rout": "In this year the {colour} Dragon came to add every spoon in the land to its hoard, breathing {~breath} at anyone who objected. %s offered it a very shiny teapot instead, and it flew home delighted.",
  "standoff": "In this year the {colour} Dragon came for the spoons of the land, and breathed {~breath} at the towers until they handed over the teaspoons. Nobody misses the teaspoons.",
  "mess": "In this year the {colour} Dragon took every spoon in the land, and breathed {~breath} on every floor on its way out. Everyone is eating soup with forks.",
  "mark": "scrolls",
  "giant": "dragon",
  "traits": {
   "colour": [
    "Crimson",
    "Azure",
    "Golden",
    "Emerald",
    "Violet"
   ],
   "breath": [
    "Fire",
    "Frost",
    "Bubbles",
    "Glitter",
    "Confetti"
   ]
  },
  "band": null
 },
 {
  "key": "nap_dragon",
  "kind": "dragon",
  "name": "the {colour} Dragon Who Wanted a Nap",
  "rout": "In this year the {colour} Dragon came looking for somewhere tall to nap, and %s sang it a lullaby so fine that it curled up on a mountain instead and snored {~breath} until spring.",
  "standoff": "In this year the {colour} Dragon napped across three towers at once. It snored {~breath} all afternoon, then flew off without a word.",
  "mess": "In this year the {colour} Dragon napped on every tower in the land and snored {~breath} through every window. The bedding will never be the same.",
  "mark": "notes",
  "giant": "dragon",
  "traits": {
   "colour": [
    "Crimson",
    "Azure",
    "Golden",
    "Emerald",
    "Violet"
   ],
   "breath": [
    "Fire",
    "Frost",
    "Bubbles",
    "Glitter",
    "Confetti"
   ]
  },
  "band": null
 },
 {
  "key": "critic_dragon",
  "kind": "dragon",
  "name": "the {colour} Dragon, Food Critic",
  "rout": "In this year the {colour} Dragon came to review the cooking of the land, breathing {~breath} on any dish it disliked. %s served it a pie so good that it gave the whole island five stars.",
  "standoff": "In this year the {colour} Dragon reviewed the cooking of the land. It called the soup adequate, breathed {~breath} on the pudding, and left.",
  "mess": "In this year the {colour} Dragon reviewed every kitchen in the land and breathed {~breath} on every dish, and the towers are still scraping it off the ceilings. One star.",
  "mark": "teacups",
  "giant": "dragon",
  "traits": {
   "colour": [
    "Crimson",
    "Azure",
    "Golden",
    "Emerald",
    "Violet"
   ],
   "breath": [
    "Fire",
    "Frost",
    "Bubbles",
    "Glitter",
    "Confetti"
   ]
  },
  "band": null
 },
 {
  "key": "bay_dragon",
  "kind": "dragon",
  "name": "the {colour} Dragon Who Rose From the Bay",
  "rout": "In this year the {colour} Dragon rose out of the bay roaring {~breath} and waded towards the towers. %s pointed out that it had seaweed on its head, and it sank back under, embarrassed.",
  "standoff": "In this year the {colour} Dragon rose out of the bay roaring {~breath}, stomped about on the beach for an hour, and went back under. The sandcastles did not survive.",
  "mess": "In this year the {colour} Dragon rose out of the bay roaring {~breath}, and stomped through every tower in the land, and left wet footprints up every stair.",
  "mark": "puddle",
  "giant": "dragon",
  "traits": {
   "colour": [
    "Crimson",
    "Azure",
    "Golden",
    "Emerald",
    "Violet"
   ],
   "breath": [
    "Fire",
    "Frost",
    "Bubbles",
    "Glitter",
    "Confetti"
   ]
  },
  "band": null
 },
 {
  "key": "island_turtle",
  "kind": "colossus",
  "name": "the Turtle With an Island on Its Back",
  "rout": "In this year a turtle the size of a county wandered up with a {~colour} island on its back, and %s found it a warm bay to rest in. Some say the island has a tower of its own now.",
  "standoff": "In this year a turtle with a {~colour} island on its back stopped in the middle of the land to think. It thought for two days, then moved on.",
  "mess": "In this year a turtle with a {~colour} island on its back walked straight through every tower in the land, very slowly and very politely, and the furniture is still out of place.",
  "mark": "cones",
  "giant": "turtle",
  "traits": {
   "colour": [
    "Mossy",
    "Blossoming",
    "Snowy",
    "Coral"
   ]
  },
  "band": null
 },
 {
  "key": "late_tortoise",
  "kind": "colossus",
  "name": "the Tortoise Who Set Out Last Century",
  "rout": "In this year a {~colour} tortoise who set out a hundred years ago finally arrived, and %s gave it the directions it should have been given in the first place. It turned round and set off again.",
  "standoff": "In this year a {~colour} tortoise who set out a hundred years ago finally arrived, and stood in front of the towers trying to remember why.",
  "mess": "In this year a {~colour} tortoise who set out a hundred years ago finally arrived, and slowly, thoroughly, sat on every tower in the land.",
  "mark": "cones",
  "giant": "turtle",
  "traits": {
   "colour": [
    "Mossy",
    "Blossoming",
    "Snowy",
    "Coral"
   ]
  },
  "band": null
 },
 {
  "key": "walking_hill",
  "kind": "colossus",
  "name": "the Hill That Got Up and Walked",
  "rout": "In this year a hill got up and went for a walk, and %s gave it a map to a nicer valley. It went there and lay down again.",
  "standoff": "In this year a hill got up and walked as far as the middle of the land, and lay down. It is still there. The sheep are confused.",
  "mess": "In this year a hill got up and walked over every tower in the land, and left grass on every floor.",
  "mark": "weeds",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "crowded_rift",
  "kind": "rift",
  "name": "a Rift Full of {crew}",
  "rout": "In this year a rift opened to Elsewhere and out poured {~crew} by the hundred. %s held the door and pointed them all politely back through, and the rift closed with a pop.",
  "standoff": "In this year a rift opened to Elsewhere and out came {~crew}. Most went back. A few stayed, and are running a cafe.",
  "mess": "In this year a rift opened to Elsewhere and {~crew} came pouring out into every tower in the land, and nobody has managed to get them all back.",
  "mark": "graffiti",
  "giant": null,
  "traits": {
   "crew": [
    "Polite Squids",
    "Lobsters in Hats",
    "Very Small Knights",
    "Singing Teapots",
    "Opinionated Clouds"
   ]
  },
  "band": null
 },
 {
  "key": "sock_portal",
  "kind": "rift",
  "name": "the Portal Where the Socks Went",
  "rout": "In this year the Portal Where the Socks Went opened, and every sock ever lost came back wanting an explanation. %s matched every one of them to its partner, and they went off in pairs, satisfied.",
  "standoff": "In this year the Portal Where the Socks Went opened, and every sock ever lost came back wanting an explanation. Nobody had one. They are in a drawer now, sulking.",
  "mess": "In this year the Portal Where the Socks Went opened, and every sock ever lost came back and moved into the towers. There are socks in the soup.",
  "mark": "scrolls",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "reflections",
  "kind": "rift",
  "name": "the Day the Reflections Came Out",
  "rout": "In this year every reflection in the land stepped out of its mirror wanting to swap places, and %s talked them all back in with promises of better lighting.",
  "standoff": "In this year every reflection stepped out of its mirror wanting to swap places. Some did. Nobody can tell which.",
  "mess": "In this year every reflection in the land stepped out of its mirror and arranged the towers back to front, and now everything is on the wrong side.",
  "mark": "graffiti",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "star_saucer",
  "kind": "visitors",
  "name": "the Saucer From {home}",
  "rout": "In this year a {~colour} saucer from {home} landed and asked for directions, and %s drew it a map so good that it had the map framed.",
  "standoff": "In this year a {~colour} saucer from {home} hovered over the land for a day, beeping. Then it left. Nobody knows what it wanted.",
  "mess": "In this year a {~colour} saucer from {home} landed on every tower in turn, to be sure, and took one of everything for study.",
  "mark": "cones",
  "giant": "saucer",
  "traits": {
   "colour": [
    "Silver",
    "Copper"
   ],
   "home": [
    "the Fourth Moon",
    "Planet Gloop",
    "Somewhere Past the Plough",
    "the Back of the Sky"
   ]
  },
  "band": null
 },
 {
  "key": "hat_collectors",
  "kind": "visitors",
  "name": "the Star Folk Who Collect Hats",
  "rout": "In this year visitors from {home} came in a {~colour} saucer to collect one of every hat in the land, and %s gave them a tour so thorough that they went home with notebooks full of drawings instead.",
  "standoff": "In this year visitors from {home} came collecting hats in a {~colour} saucer. They took a few and left a few strange ones, and nobody is sure who got the better deal.",
  "mess": "In this year visitors from {home} loaded every hat in the land into a {~colour} saucer and took them home, and the wizards had to go bareheaded for a week. It was not a pretty sight.",
  "mark": "scrolls",
  "giant": "saucer",
  "traits": {
   "colour": [
    "Silver",
    "Copper"
   ],
   "home": [
    "the Fourth Moon",
    "Planet Gloop",
    "Somewhere Past the Plough",
    "the Back of the Sky"
   ]
  },
  "band": null
 },
 {
  "key": "tall_visitors",
  "kind": "visitors",
  "name": "the Very Tall Visitors",
  "rout": "In this year some very tall visitors from {home} mistook the land for a place to park, and %s moved them on with a small, polite sign.",
  "standoff": "In this year some very tall visitors from {home} parked on the land for an afternoon. They left a little ticket on every tower.",
  "mess": "In this year some very tall visitors from {home} parked on every tower in the land, and left marks on every floor.",
  "mark": "stamp",
  "giant": null,
  "traits": {
   "home": [
    "the Fourth Moon",
    "Planet Gloop",
    "Somewhere Past the Plough",
    "the Back of the Sky"
   ]
  },
  "band": null
 },
 {
  "key": "endless_summer",
  "kind": "season",
  "name": "the Summer That Would Not End",
  "rout": "In this year a summer came and refused to leave, and %s built the land a shade so cool that everyone had a lovely picnic, and the summer went off in a sulk.",
  "standoff": "In this year summer lasted until it was nearly next summer. The candles all melted into interesting shapes.",
  "mess": "In this year the summer would not end, and everything in every tower melted a little: the candles, the cheese and the patience.",
  "mark": "puddle",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "july_snow",
  "kind": "season",
  "name": "the Snow That Came in July",
  "rout": "In this year it snowed in the middle of summer, and %s made the best of it with a snow wizard as tall as a tower. Then it melted, sensibly.",
  "standoff": "In this year it snowed in July. The flowers were furious, and wrote letters.",
  "mess": "In this year it snowed in July, and the snow drifted into every tower in the land and melted on the rugs.",
  "mark": "puddle",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "lost_glacier",
  "kind": "season",
  "name": "the Glacier Who Wandered South",
  "rout": "In this year a glacier wandered south looking for somewhere cold, melting as it went, and %s found it a lovely shady valley to settle in. It is doing much better now.",
  "standoff": "In this year a glacier wandered south and stopped at the towers, dripping and looking sorry for itself. It went home smaller.",
  "mess": "In this year a glacier wandered south and melted on every doorstep in the land. Everybody felt terrible about it, and the floors were wet for a week.",
  "mark": "puddle",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "bee_strike",
  "kind": "season",
  "name": "the Bees Going on Strike",
  "rout": "In this year the bees went on strike for better flowers, and %s planted so many that the bees came back early and made honey for everyone.",
  "standoff": "In this year the bees went on strike. The gardens waited, worried, and the bees came back once somebody promised more clover.",
  "mess": "In this year the bees went on strike and picketed every tower in the land, and nothing got pollinated, and weeds grew in all the window boxes.",
  "mark": "weeds",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "ordinary_society",
  "kind": "plainfolk",
  "name": "the Society for Ordinary Things",
  "rout": "In this year the Society for Ordinary Things marched on the towers with leaflets saying magic was showing off, and %s did a card trick so good that half of them joined up on the spot.",
  "standoff": "In this year the Society for Ordinary Things handed a leaflet to every tower saying magic was unnecessary. The leaflets were used to light the fires.",
  "mess": "In this year the Society for Ordinary Things got into every tower in the land and tidied away everything interesting, and now nobody can find anything.",
  "mark": "stamp",
  "giant": null,
  "traits": {},
  "band": "auditors"
 },
 {
  "key": "sensible_march",
  "kind": "plainfolk",
  "name": "the Grand March of the Sensible",
  "rout": "In this year the Sensible came marching in sensible shoes to put a stop to all the nonsense, and %s made them laugh so hard that they took their shoes off and danced.",
  "standoff": "In this year the Sensible marched through the land in sensible shoes, tutting. They tutted at every tower, and went home for an early night.",
  "mess": "In this year the Sensible marched through every tower in the land in sensible shoes, and put up a sign on every floor that said Please Behave.",
  "mark": "stamp",
  "giant": null,
  "traits": {},
  "band": "knights"
 },
 {
  "key": "sparkle_committee",
  "kind": "plainfolk",
  "name": "the Committee Against Sparkles",
  "rout": "In this year the Committee Against Sparkles came to inspect the land, and %s hid every last twinkle in a teapot. The Committee found nothing and went home baffled.",
  "standoff": "In this year the Committee Against Sparkles inspected every tower. They confiscated eleven sparkles and missed the rest.",
  "mess": "In this year the Committee Against Sparkles swept every sparkle out of every tower into one great heap, and the heap went off, and now there is glitter everywhere, forever.",
  "mark": "graffiti",
  "giant": null,
  "traits": {},
  "band": "auditors"
 },
 {
  "key": "academy_open_day",
  "kind": "recruiters",
  "name": "the Academy of Proper Wizardry Open Day",
  "rout": "In this year the Academy of Proper Wizardry held an open day to lure the apprentices away with promises of a pension, and %s made such a good pot of tea that not one apprentice went.",
  "standoff": "In this year the Academy of Proper Wizardry held an open day. The apprentices went, ate the free biscuits, and came back.",
  "mess": "In this year the Academy of Proper Wizardry held an open day, and every apprentice in the land came back with a tote bag, a lanyard and opinions about how things are done there.",
  "mark": "scrolls",
  "giant": null,
  "traits": {},
  "band": "rivals"
 },
 {
  "key": "careers_fair",
  "kind": "recruiters",
  "name": "the Travelling Careers Fair",
  "rout": "In this year a careers fair rolled in offering apprentices work as lighthouse keepers and professional nappers, and %s talked them all into staying with a speech about loyalty, and also cake.",
  "standoff": "In this year a careers fair rolled through. Two apprentices signed up to keep a lighthouse, found out about the stairs, and came back.",
  "mess": "In this year a careers fair set up a stall in every tower in the land, and nobody did any work for a week because they were all filling in forms.",
  "mark": "stamp",
  "giant": null,
  "traits": {},
  "band": "rivals"
 },
 {
  "key": "nice_shoes",
  "kind": "recruiters",
  "name": "the Recruiter With the Very Nice Shoes",
  "rout": "In this year a recruiter with very nice shoes came to poach the best apprentices in the land, and %s pointed out that the shoes pinched. The apprentices stayed put.",
  "standoff": "In this year a recruiter with very nice shoes came to poach apprentices. Nobody went, but everyone wants the shoes now.",
  "mess": "In this year a recruiter with very nice shoes visited every tower in the land, and every apprentice spent a week practising interviews instead of chores.",
  "mark": "notes",
  "giant": null,
  "traits": {},
  "band": "rivals"
 },
 {
  "key": "butterfly_nets",
  "kind": "rustlers",
  "name": "the Army of Butterfly Nets",
  "rout": "In this year an army with butterfly nets came to catch the minions of the land, and %s led every minion into a cupboard and out the other side. The army caught three moths, let them go, and went home.",
  "standoff": "In this year an army with butterfly nets came for the minions. They caught a few, who slipped out through the mesh by teatime.",
  "mess": "In this year an army with butterfly nets chased the minions up and down the stairs of every tower in the land, and knocked everything over, and caught nothing.",
  "mark": "cones",
  "giant": null,
  "traits": {},
  "band": "knights"
 },
 {
  "key": "dust_guild",
  "kind": "rustlers",
  "name": "the Guild of Dust Collectors",
  "rout": "In this year the Guild of Dust Collectors came to collect the minions of the land, who are, to be fair, mostly dust. %s gave them a very large broom and a very dusty attic, and they have been happily busy ever since.",
  "standoff": "In this year the Guild of Dust Collectors swept the land for minions, and collected a great deal of ordinary dust instead. They were pleased with it.",
  "mess": "In this year the Guild of Dust Collectors swept through every tower in the land, and the minions hid in the corners, and nothing has been dusted since.",
  "mark": "scrolls",
  "giant": null,
  "traits": {},
  "band": "auditors"
 },
 {
  "key": "baron_helpers",
  "kind": "rustlers",
  "name": "the Baron Who Wanted a Hundred Helpers",
  "rout": "In this year a baron marched on the land to take a hundred minions home to do his chores, and %s taught him to do his own washing up. He was surprised how much he liked it.",
  "standoff": "In this year a baron came for a hundred minions. He got none, but went home with a very good recipe for soup.",
  "mess": "In this year a baron came for a hundred minions and turned every tower in the land upside down looking for them. They were in the teapot.",
  "mark": "teacups",
  "giant": null,
  "traits": {},
  "band": "knights"
 },
 {
  "key": "strip_mall",
  "kind": "developers",
  "name": "the Strip Mall Surveyors",
  "rout": "In this year surveyors came to turn the land into a strip mall with plenty of parking, and %s found a rare newt in the paperwork. The land is protected now, and so is the newt.",
  "standoff": "In this year surveyors came to build a strip mall and put little flags all over the land. The flags are still there. Nobody knows how to get them out.",
  "mess": "In this year surveyors came to build a strip mall, and put orange cones on every floor of every tower, for measuring.",
  "mark": "cones",
  "giant": null,
  "traits": {},
  "band": "auditors"
 },
 {
  "key": "parking_lords",
  "kind": "developers",
  "name": "the Lords of the Parking Lot",
  "rout": "In this year the Lords of the Parking Lot came to pave the land, and %s pointed out that nobody on the island owns a cart. They went off to pave somewhere with carts.",
  "standoff": "In this year the Lords of the Parking Lot paved one small corner of the land. Moss has already started on it.",
  "mess": "In this year the Lords of the Parking Lot painted white lines on every floor of every tower, and now the furniture has to park between them.",
  "mark": "graffiti",
  "giant": null,
  "traits": {},
  "band": "auditors"
 },
 {
  "key": "luxury_flats",
  "kind": "developers",
  "name": "Wizard-Themed Luxury Apartments Ltd",
  "rout": "In this year a company came to put up wizard-themed luxury apartments where the towers stand, and %s read every page of their contract out loud until they gave up.",
  "standoff": "In this year a company came to build wizard-themed luxury apartments. They built one show flat, and nobody wanted it, because the hats were plastic.",
  "mess": "In this year a company measured every tower in the land for wizard-themed luxury apartments, and left a brochure on every floor.",
  "mark": "scrolls",
  "giant": null,
  "traits": {},
  "band": "auditors"
 },
 {
  "key": "cheese_wheel",
  "kind": "feast",
  "name": "the Great Cheese Wheel",
  "rout": "In this year a wheel of cheese the size of a hill came rolling down the mountain, and %s stopped it with one hand and a very big cracker. Everyone had cheese for a month.",
  "standoff": "In this year a great wheel of cheese rolled down the mountain and came to rest against the towers. It is still there, slowly being eaten.",
  "mess": "In this year a great wheel of cheese rolled through every tower in the land, and the smell will never quite leave.",
  "mark": "cones",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "risen_bread",
  "kind": "feast",
  "name": "the Bread That Rose Too Far",
  "rout": "In this year a loaf rose and rose and would not stop, and %s baked it before it reached the clouds. It fed everyone, with toast left over.",
  "standoff": "In this year a loaf rose over the land like a second moon, then sagged, and was made into an enormous bread pudding.",
  "mess": "In this year a loaf rose and rose until it filled every tower in the land, and crumbs are still turning up in the strangest places.",
  "mark": "scrolls",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "bottomless_pie",
  "kind": "feast",
  "name": "the Bottomless {pie} Pie",
  "rout": "In this year a {~pie} pie with no bottom to it appeared and kept serving slices, and %s organised a picnic so big that everyone ate their fill and the pie gave up.",
  "standoff": "In this year a bottomless {~pie} pie appeared. Everyone had seconds, then thirds, then a lie-down.",
  "mess": "In this year a bottomless {~pie} pie served itself into every tower in the land, and there is filling on the ceilings.",
  "mark": "teacups",
  "giant": null,
  "traits": {
   "pie": [
    "Gooseberry",
    "Treacle",
    "Cheese and Onion",
    "Mushroom",
    "Rhubarb"
   ]
  },
  "band": null
 },
 {
  "key": "encore_carnival",
  "kind": "carnival",
  "name": "the Carnival of Endless Encores",
  "rout": "In this year a carnival rolled in and played encore after encore, and %s finally gave it the standing ovation it wanted. It packed up happy and left at once.",
  "standoff": "In this year a carnival played encores for three days. The towers clapped politely until it ran out of songs.",
  "mess": "In this year a carnival set up in every tower in the land, and there is popcorn in every corner and a carousel in the kitchen.",
  "mark": "notes",
  "giant": null,
  "traits": {},
  "band": "choir"
 },
 {
  "key": "giant_puppets",
  "kind": "carnival",
  "name": "the Parade of Enormous Puppets",
  "rout": "In this year a parade of puppets as tall as towers came marching through, and %s worked out where the strings went and had them all take a bow.",
  "standoff": "In this year a parade of enormous puppets marched across the land, waving. Nobody could see who was working them.",
  "mess": "In this year a parade of enormous puppets got their strings tangled round every tower in the land, and it took a week to unpick.",
  "mark": "cones",
  "giant": null,
  "traits": {},
  "band": "choir"
 },
 {
  "key": "talent_show",
  "kind": "carnival",
  "name": "the Talent Show Nobody Asked For",
  "rout": "In this year a talent show came to the land and insisted that every tower take part, and %s won it with a song about soup. Everyone went home happy.",
  "standoff": "In this year a talent show came to the land. There was juggling, and someone who could hum two tunes at once, and nobody to judge it, so it is technically still going.",
  "mess": "In this year a talent show held auditions in every tower in the land, and every floor was full of jugglers, and things got dropped.",
  "mark": "notes",
  "giant": null,
  "traits": {},
  "band": "choir"
 },
 {
  "key": "great_yawn",
  "kind": "slumber",
  "name": "the Great Yawn",
  "rout": "In this year a yawn swept across the land and every head began to nod, and %s rang the loudest bell on the island and woke everybody just in time.",
  "standoff": "In this year a great yawn swept the land and everyone took a nap at once. It was, everybody agreed, rather nice.",
  "mess": "In this year a great yawn swept the land, and every tower slept through a whole day, and nothing got done, and the kettles boiled dry.",
  "mark": "teacups",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "loose_lullaby",
  "kind": "slumber",
  "name": "the Lullaby That Got Loose",
  "rout": "In this year a lullaby got loose and drifted from tower to tower, and %s taught it a livelier tune. It became a jig and danced away.",
  "standoff": "In this year a lullaby drifted over the land, and everyone slept for an hour and woke up humming it.",
  "mess": "In this year a lullaby got into every tower in the land, and everyone dozed off where they stood: mid-chore, mid-sentence, mid-sandwich.",
  "mark": "notes",
  "giant": null,
  "traits": {},
  "band": null
 },
 {
  "key": "loose_dreams",
  "kind": "slumber",
  "name": "the Night the Dreams Got Out",
  "rout": "In this year everybody's dreams got out and went wandering round the land, and %s rounded them up with a lantern and a kind word and saw each one home.",
  "standoff": "In this year the dreams got out and wandered the land. Most found their way home. One apprentice is still dreaming about somebody else's aunt.",
  "mess": "In this year everybody's dreams got out and moved into the towers, and now the stairs go somewhere new and one door opens onto the sea.",
  "mark": "graffiti",
  "giant": null,
  "traits": {},
  "band": null
 }
]$j$::jsonb) as x(key text, kind text, name text, rout text, standoff text, mess text, mark text, giant text, traits jsonb, band text);

update wb.bigbad_variants set traits = '{"colour": ["Pale", "Luna", "Rosy"]}', band = null, name = 'the {colour} Moth the Size of a Mountain' where key = 'mountain_moth';
update wb.bigbad_variants set traits = '{"colour": ["Pink", "Golden", "Midnight", "Olive"]}', band = null, name = 'the Enormous {colour} Newt' where key = 'enormous_newt';
update wb.bigbad_variants set traits = '{}', band = 'choir' where key = 'knitting_circle';
update wb.bigbad_variants set traits = '{}', band = 'knights' where key = 'grand_army';
update wb.bigbad_variants set traits = '{}', band = 'auditors' where key = 'auditor_general';
update wb.bigbad_variants set traits = '{}', band = 'choir' where key = 'lost_parade';
update wb.bigbad_variants set traits = '{}', band = 'geese' where key = 'great_honking';
-- Big Bads already forecast (and past ones) roll their traits now, so every name reads whole
update wb.bigbads b set traits = wb.roll_traits(v.traits) from wb.bigbad_variants v where v.key = b.variant and b.traits = '{}' and v.traits <> '{}';

CREATE OR REPLACE FUNCTION wb.schedule_bigbad()
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; last_at timestamptz; wk timestamp; arrive timestamptz; v wb.bigbad_variants; k wb.bigbad_kinds; local timestamp; hr text;
        last_slot int; mins int; tries int := 0; slot_m int := 60 * (wb.cfg('econ')->>'bb_slot_hours')::int;
begin
  select arrives_at into last_at from wb.bigbads order by arrives_at desc limit 1;
  last_slot := case when last_at is null then null else floor(extract(epoch from (last_at at time zone 'America/Los_Angeles')::time) / 60 / slot_m)::int end;
  -- the Monday that starts the Big Bad's week, Pacific time
  wk := date_trunc('week', (coalesce(last_at + interval '7 days', now() + interval '1 day')) at time zone 'America/Los_Angeles');
  loop
    loop
      mins := 300 + floor(random() * 1140)::int;
      tries := tries + 1;
      exit when last_slot is null or mins / slot_m <> last_slot or tries > 50;
    end loop;
    arrive := (wk + make_interval(days => floor(random() * 7)::int, mins => mins)) at time zone 'America/Los_Angeles';
    -- always forecast more than a day ahead, so the Dread (econ.mood.bigbad_h) builds from nothing
    exit when arrive > now() + make_interval(hours => (wb.cfg('econ')#>>'{mood,bigbad_h}')::int + 1);
    wk := wk + interval '7 days';
  end loop;
  -- a kind that has not come lately, then one of its variants that has not come lately either
  select x.* into v from wb.bigbad_variants x
    join (select kk.key from wb.bigbad_kinds kk
          where kk.key not in (select y.kind from wb.bigbads z join wb.bigbad_variants y on y.key = z.variant order by z.arrives_at desc limit 6)
          order by random() limit 1) pick on pick.key = x.kind
    where x.key not in (select variant from wb.bigbads order by arrives_at desc limit 24) order by random() limit 1;
  if v.key is null then select * into v from wb.bigbad_variants order by random() limit 1; end if;
  select * into k from wb.bigbad_kinds where key = v.kind;
  insert into wb.bigbads (variant, arrives_at) values (v.key, arrive) returning * into b;
  v := wb.bb_words(b);
  local := arrive at time zone 'America/Los_Angeles';
  hr := to_char(local, 'FMHH12') || case when to_char(local, 'MI') = '00' then ' o''clock' else ':' || to_char(local, 'MI') end
        || case when extract(hour from local) < 12 then ' in the morning' when extract(hour from local) < 18 then ' in the afternoon' else ' in the evening' end;
  insert into wb.chronicle (text, kind) values (format('Be it known that %s shall come upon the land on %s at %s, Pacific reckoning. %s',
    v.name, to_char(local, 'FMDay "the" FMDDth "of" FMMonth'), hr, k.hint), 'bigbad');
  return b;
end $function$;;

CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  || jsonb_build_object(
    'wave', wv, 'waves_total', (wb.cfg('econ')->>'siege_waves')::int,
    'wave_ends', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * greatest(1, wv)),
    'ends_at', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * (wb.cfg('econ')->>'siege_waves')::int),
    -- the wise see every mood in the forecast; everyone sees one wave ahead, and a Star Chart two
    'moods', (select jsonb_agg(case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float or g <= greatest(1, wv) + 1
        or (g <= wv + 2 and exists (select 1 from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and coalesce(x.as_spell, x.spell) = 'star_chart'))
        then jsonb_build_object('key', md.key, 'stat', md.stat, 'says', md.says) end order by g)
      from generate_series(1, (wb.cfg('econ')->>'siege_waves')::int) g left join wb.moods md on md.key = b.moods[g]),
    'waves', b.waves,
    'online', (select coalesce(jsonb_agg(w.name order by w.name), '[]') from wb.siege_seen z join wb.wizards w on w.id = z.wizard_id where z.bigbad_id = b.id and z.wave = wv),
    'cast', (select x.spell from wb.siege_casts x where x.bigbad_id = b.id and x.wave = wv and x.wizard_id = viewer and x.slot = 2),
    'plan_now', (select p.spells[wv] from wb.plans p where p.wizard_id = viewer)))::json
  from wb.bigbads b cross join lateral wb.bb_words(b) v join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select coalesce(case when b.base_size is not null then jsonb_build_object('size', b.base_size, 'power', b.base_power, 'ratio', b.base_power / greatest(1, b.base_size)) end,
                                coalesce(wb.cached_odds('bigbad', b.id), wb.bigbad_odds(b, now()))) as o) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis) ww,
       lateral (select wb.siege_wave(b) as wv) vv
  where b.outcome is null and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;;

CREATE OR REPLACE FUNCTION wb.last_bigbad(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('id', b.id, 'name', v.name, 'kind', v.kind, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'outcome', b.outcome, 'at', b.arrives_at, 'active', r.active,
    'mana', r.mana, 'odd', r.odd, 'lore', r.lore, 'mess_floors', r.mess_floors, 'mess_levels', r.mess_levels,
    'feast', b.outcome = 'rout' and r.active, 'feast_pct', round(100 * (wb.cfg('econ')->>'bb_feast_pct')::numeric), 'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', b.rounds,
    'hero', (select name from wb.wizards where id = b.hero),
    'size', round(coalesce(b.size, 0)::numeric), 'power', round(coalesce(b.power, 0)::numeric),
    'story', case b.outcome when 'rout' then format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                            when 'standoff' then v.standoff else v.mess end)
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id cross join lateral wb.bb_words(b) v
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$function$;;

CREATE OR REPLACE FUNCTION wb.bench_view(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object(
    'founder', true,
    'attacks', coalesce((select json_agg(json_build_object('id', i.id, 'foe', f.name, 'arrives_at', i.arrives_at, 'drill', i.drill) order by i.arrives_at)
                 from wb.invasions i join wb.foes f on f.key = i.foe where i.outcome is null and wid = any(i.targets)), '[]'),
    'bigbads', coalesce((select json_agg(json_build_object('id', b.id, 'name', v.name, 'arrives_at', b.arrives_at, 'drill', b.drill,
                   'wave', wb.siege_wave(b), 'waves', (wb.cfg('econ')->>'siege_waves')::int) order by b.arrives_at)
                 from wb.bigbads b cross join lateral wb.bb_words(b) v where b.outcome is null and (b.drill_by is null or b.drill_by = wid)), '[]'),
    'threat', wb.cfg('threat'), 'bb_threat', wb.cfg('bb_threat'), 'wave_minutes', (wb.cfg('econ')->>'wave_minutes')::float)
$function$;;

CREATE OR REPLACE FUNCTION wb.bigbad_alerts()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; v wb.bigbad_variants; k wb.bigbad_kinds; adv text; head text := E'*** EMERGENCY WIZARD BROADCAST SYSTEM ***\n';
        link text := E'\n\nhttps://wizardblades.com/play/';
begin
  for b in select * from wb.bigbads x where x.drill_by is null and not x.drill
             and (x.outcome is not null and not 'result' = any(x.alerted)
                  or x.outcome is null and x.arrives_at > now() and (not 'forecast' = any(x.alerted) or not 'hour' = any(x.alerted) and x.arrives_at <= now() + interval '1 hour'))
           for update skip locked loop
    v := wb.bb_words(b);
    select * into k from wb.bigbad_kinds where key = v.kind;
    select text into adv from wb.alert_advice order by random() limit 1;
    if b.outcome is not null then
      perform wb.send_alert('result',
        case b.outcome when 'rout' then 'ALL CLEAR: ' when 'standoff' then 'STAND DOWN (MOSTLY): ' else 'CLEAN-UP IN AISLE EVERYWHERE: ' end || v.name,
        head || case b.outcome when 'rout' then E'ALL CLEAR. The danger has passed.\n\n' || format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                                    || E'\n\nEvery wizard who was around gets triple Mana, Lore, Odd Things and a victory feast: every floor works 15% better for a day.'
                               when 'standoff' then E'STAND DOWN. Nobody won, but nobody minded much.\n\n' || v.standoff
                                    || E'\n\nEvery wizard who was around gets the usual Mana and 2 Odd Things, and one floor left Untidy.'
                               else E'THE BIG BAD GOT THE BETTER OF US.\n\n' || v.mess
                                    || E'\n\nEvery wizard who was around gets a little Mana and a mess to tidy. Mops are in the cupboard.' end
             || E'\n\nCome and see the replay:' || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour', 'result'] where id = b.id;
    elsif b.arrives_at <= now() + interval '1 hour' then
      perform wb.send_alert('hour', 'ONE HOUR WARNING: ' || v.name,
        head || format(E'THIS IS NOT A DRILL. %s arrives in about an hour, on %s.\n\n%s\n\nThe siege lasts 15 minutes, in five waves. Your plan casts its spells even if you look away, but wizards who are there can cast an extra spell every wave. The siege chat is open.\n\n%s',
                       v.name, wb.alert_time(b.arrives_at), k.hint, adv) || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour'] where id = b.id;
    else
      perform wb.send_alert('forecast', 'EMERGENCY WIZARD BROADCAST: ' || v.name || ' forecast',
        head || format(E'THIS IS NOT A DRILL. %s is forecast for %s.\n\n%s\n\n%s\n\nPledge Mana to the Ward, plan your spells, and tell your friends.',
                       v.name, wb.alert_time(b.arrives_at), k.hint, adv) || link
             || E'\n\nThis has been a test of the Emergency Wizard Broadcast System. Had this been an actual emergency, you would have been told to put the kettle on. It is an actual emergency. Put the kettle on.');
      update wb.bigbads set alerted = alerted || array['forecast'] where id = b.id;
    end if;
  end loop;
end $function$;;

CREATE OR REPLACE FUNCTION wb.resolve_bigbad(bid bigint)
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; bk wb.bigbad_kinds; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; hero_id uuid; hero_name text; nf int; i int; nwaves int := (e->>'siege_waves')::int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision; hours double precision;
        b_luck double precision; b_size double precision; b_power double precision; b_ratio double precision;
        tea_back double precision; cut int; all_tidy boolean; feast boolean; best double precision := -1; d_lore double precision; nmess int; fl int; ups int[];
begin
  select * into b from wb.bigbads where id = bid;
  if b.outcome is not null then return b; end if;
  for i in b.done + 1 .. nwaves loop perform wb.resolve_wave(bid, i); end loop;
  select * into b from wb.bigbads where id = bid for update;
  v := wb.bb_words(b);
  select * into bk from wb.bigbad_kinds where key = v.kind;
  b_luck := coalesce(b.luck, 1);
  select sum((x->>'size')::float), sum((x->>'power')::float) into b_size, b_power from jsonb_array_elements(b.waves) x;
  b_ratio := b_power / greatest(1, b_size);
  oc := case when b_ratio >= (e->>'rout_at')::float then 'rout'
             when b_ratio >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  if oc = 'standoff' and b.rewrite then oc := 'rout'; end if;   -- Rewrite the Ending
  all_tidy := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) where x.bigbad_id = bid and y.effect = 'mess_all');
  feast := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) where x.bigbad_id = bid and y.effect = 'feast');
  for r in select tw.wizard_id from wb.towers tw where b.drill_by is null or tw.wizard_id = b.drill_by loop
    select * into t from wb.towers where wizard_id = r.wizard_id;
    select * into w from wb.wizards where id = r.wizard_id;
    select count(*) into nf from wb.floors where wizard_id = t.wizard_id;
    p := wb.bigbad_power(t.wizard_id, v.kind);
    if not wb.active_at(w, b.arrives_at) then
      insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active) values (bid, t.wizard_id, p, false);
      continue;
    end if;
    -- Mending spells cast by anyone whose reach covers this tower
    select coalesce(sum(case when y.effect = 'tea' then y.amount end), 0), coalesce(sum(case when y.effect = 'mess' then y.amount end), 0)::int
      into tea_back, cut
      from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) join wb.towers a on a.wizard_id = x.wizard_id
      where x.bigbad_id = bid and y.effect in ('tea', 'mess')
        and (sqrt(power(a.x - t.x, 2) + power(a.y - t.y, 2)) <= wb.reach(x.wizard_id)
             or (y.effect = 'tea' and y.amount >= 1 and exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id)));
    -- everyone who was around gets something, however it went; bigger towers get more, and lose more
    d_mana := ((e->>'bb_mana_base')::float + (e->>'bb_mana_per_floor')::float * nf) * (e->'bb_mana_mult'->>oc)::float
      + case when oc = 'rout' then coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'pledge_refund')::float else 0 end
      + case when feast then (e#>>'{feast,mana}')::float else 0 end;
    d_odd := (e->'bb_odd'->>oc)::float + case when oc = 'shenanigans' then 0 else wb.veteran(nf) end + case when feast then (e#>>'{feast,odd}')::float else 0 end;
    d_lore := case when oc = 'rout' then (e->>'bb_rout_lore_per_floor')::float * nf else 0 end;
    -- a Standoff leaves every tower one Untidy floor; Shenanigans spread two levels of mess (more in big towers)
    messes := null; hours := null; nmess := 0;
    if not all_tidy then
      nmess := greatest(0, case oc when 'standoff' then 1
                                   when 'shenanigans' then least((e->>'bb_mess_max')::int, (e->>'bb_messes')::int + wb.veteran(nf)) else 0 end - cut);
    end if;
    -- spread over different floors first, then round again
    select array_agg(idx order by random()) into ups from wb.floors where wizard_id = t.wizard_id and idx > 0;
    if ups is not null then
      for i in 1..nmess loop
        fl := ups[1 + (i - 1) % array_length(ups, 1)];
        perform wb.add_mess(t.wizard_id, fl, 1, v.mark, b.arrives_at);
        if not (fl = any(coalesce(messes, '{}'))) then messes := coalesce(messes, '{}') || fl; end if;
      end loop;
    end if;
    if messes is not null then hours := wb.mess_hours(t.wizard_id); end if;
    update wb.towers set mana = mana + d_mana, odd = odd + d_odd, lore = lore + d_lore,
      feast_until = case when oc = 'rout' then greatest(coalesce(feast_until, now()), now()) + make_interval(hours => (e->>'bb_feast_hours')::int) else feast_until end,
      tea = least(1, greatest(0, case when oc = 'shenanigans' then tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(t.wizard_id, 'tea_save'))) else tea end
                  + tea_back + case when feast then (e#>>'{feast,tea}')::float else 0 end))
    where wizard_id = t.wizard_id;
    p := p + coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'ward_per_mana')::float
      + coalesce((select sum(x.power) from wb.siege_casts x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0);
    if p > best then best := p; hero_id := t.wizard_id; hero_name := w.name; end if;   -- whoever did the most, spells and pledges counted
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, lore, mess_floors, mess_levels, mess_hours) values (bid, t.wizard_id, p, true, d_mana, d_odd, d_lore, messes, nmess, hours);
  end loop;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'bb_threat';
  insert into wb.chronicle (at, text, kind) values (b.arrives_at,
    case oc when 'rout' then format(v.rout, coalesce(hero_name, 'Nobody in particular')) when 'standoff' then v.standoff else v.mess end, 'bigbad');
  update wb.bigbads set size = b_size, power = b_power, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object('ward', round(b.ward::numeric), 'stat', bk.stat, 'odds', round(b_ratio::numeric, 2), 'luck', round(b_luck::numeric, 3),
      'waves', b.waves, 'rewrite', b.rewrite and b_ratio < (e->>'rout_at')::float and b_ratio >= (e->>'standoff_at')::float,
      'spells', (select count(*) from wb.siege_casts x where x.bigbad_id = bid),
      'live', (select count(distinct z.wizard_id) from wb.siege_seen z where z.bigbad_id = bid),
      'tidied', all_tidy, 'feast', feast)
  where id = bid returning * into b;
  -- the siege's own bookkeeping isn't needed once the chronicle has it
  delete from wb.siege_seen where bigbad_id = bid;
  return b;
end $function$;;

CREATE OR REPLACE FUNCTION wb.write_diary(aid bigint)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare a wb.apprentices; today date := wb.game_day(now()); d date; s text; r jsonb := wb.cfg('life');
        f wb.floors; kinds text[]; wiz text; parts text[]; ks text[]; good int; bad int; ctx jsonb; l wb.life_lines;
        e wb.life_events; m record; other wb.apprentices; bond wb.bonds; raid record; bb record; hap text; t text;
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; rt jsonb; v_tone text; v_memo text; wx int;  -- wx: how many lines are not their own (weather, work, the tower's day)
begin
  select * into a from wb.apprentices where id = aid;
  if a.id is null then return; end if;
  perform wb.sim_tower(a.wizard_id);
  -- read them again, locked: another request may have written pages while this one waited
  select * into a from wb.apprentices where id = aid for update;
  d := greatest(wb.game_day(a.joined_at), today - 13,
                coalesce((select max(day) + 1 from wb.diary where apprentice_id = aid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = a.wizard_id;
  kinds := coalesce(kinds, '{}');
  select name into wiz from wb.wizards where id = a.wizard_id;
  f := wb.apprentice_floor(aid);
  v_story := a.story; v_life := a.life; cur_goal := a.goal;
  while d < today loop   -- only finished days get a page
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0;
    select count(*) into crew from wb.crew(a.wizard_id, d);
    -- a friend for the day's story: their best friend more often than not
    select * into friend from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind in ('friend', 'best', 'mentor') and b.since <= d
      order by (b.kind = 'best' and wb.pick(s || 'bf', 3) > 0) desc, wb.ahash((s || b.a || b.b)) limit 1);
    select * into heart from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind in ('sweetheart', 'steady') and b.since <= d limit 1);
    -- someone else in the day's story: a friend half the time, else anyone
    select * into other from wb.apprentices x where x.wizard_id = a.wizard_id and x.id <> aid and wb.game_day(x.joined_at) <= d
      order by (friend.id is not null and x.id = friend.id and wb.pick(s || 'pal', 2) = 0) desc, wb.ahash((s || 'o' || x.id)) limit 1;
    ctx := jsonb_build_object('like', a.likes[1 + wb.pick(s || 'which', 2)], 'fear', a.fear, 'goal', cur_goal, 'floor', wb.floor_name(f.kind),
      'wizard', coalesce(wiz, 'the wizard'), 'other', other.name, 'otherlike', coalesce(other.likes[1], 'nothing much'),
      'friend', friend.name, 'sweetheart', heart.name, 'gift', (select text from wb.life_lines where kind = 'gift' order by wb.ahash((s || 'gift' || n)) limit 1));

    -- the weather, the same all over the island
    if wb.pick(d::text || 'wx', 100) < (r->>'weather')::int then
      select text into t from wb.life_lines where kind = 'weather' order by wb.ahash((d::text || 'weather' || wb.life_lines.n)) limit 1;
      parts := parts || t; wx := 1;
    end if;
    -- the day's work (unless it was their day off), then how they spent the evening (wb.routine)
    rt := wb.routine_of(aid, d);
    -- no work while laid up with something serious
    if not coalesce((rt->>'off')::boolean, false)
       and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'sick' and x.key like 'hd\_%' and x.step < x.len) then
      l := wb.fresh_line('frame', s, aid, d, 4); ks := ks || (l.kind || ':' || l.n); t := l.text;
      l := wb.fresh_line('work_' || coalesce(f.kind, 'hearth'), s, aid, d, 2); ks := ks || (l.kind || ':' || l.n);
      parts := parts || wb.fill(format(t, coalesce(l.text, 'worked hard')), ctx);
    end if;
    t := wb.routine_line(rt, s);
    if t is not null and (coalesce((rt->>'off')::boolean, false) or wb.pick(s || 'rt', 100) < (r->>'evening')::int) then parts := parts || t; end if;
    -- nowhere proper to sleep: a hint, once the tower is tall enough to build a Dormitory
    if not coalesce((rt->>'dorm')::boolean, true) and cardinality(kinds) >= wb.floor_unlock('dormitory') and wb.pick(s || 'nodorm', 100) < (r->>'no_dorm')::int then
      l := wb.fresh_line('no_dorm', s, aid, d, 4); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;

    -- an attack or the Big Bad that day
    select v.outcome, fo.name into raid from wb.raids rd join wb.invasions v on v.id = rd.invasion_id join wb.foes fo on fo.key = v.foe
      where rd.wizard_id = a.wizard_id and wb.game_day(v.arrives_at) = d limit 1;
    if raid.outcome is not null then
      parts := parts || format('%s came to the tower. %s', raid.name,
        case raid.outcome when 'rout' then (array['We sent them packing! I cheered until I was hoarse.', 'We won! I threw a spoon at one. It helped.'])[1 + wb.pick(s || 'rv', 2)]
                          when 'standoff' then (array['Nobody won. I hid behind a barrel, just in case.', 'A draw. Everyone is pretending they meant it.'])[1 + wb.pick(s || 'rv', 2)]
                          else (array['They made a terrible mess. I spent the evening tidying and found three of my own socks.', 'They tracked mud up every stair. I mopped till midnight.'])[1 + wb.pick(s || 'rv', 2)] end);
      v_memo := coalesce(v_memo, 'the attack');
    end if;
    select v.name, b.outcome into bb from wb.bigbad_raids rd join wb.bigbads b on b.id = rd.bigbad_id cross join lateral wb.bb_words(b) v
      where rd.wizard_id = a.wizard_id and wb.game_day(b.arrives_at) = d limit 1;
    if bb.outcome is not null then
      parts := parts || format('%s came upon the land! %s', bb.name,
        case bb.outcome when 'rout' then 'Everyone was splendid.' when 'standoff' then 'We muddled through.' else 'What a day. We will be finding bits of it for weeks.' end);
      v_memo := coalesce(v_memo, bb.name);
    end if;

    -- whatever happened to the whole tower, in their own words
    select happening into hap from wb.tower_days where wizard_id = a.wizard_id and day = d;
    if hap is not null then
      select * into e from wb.life_events where key = hap;
      parts := parts || (wb.fill(e.say->'t'->>wb.pick(s || 'hv', jsonb_array_length(e.say->'t')), ctx)
                         || case when e.fear = a.fear then ' I was terrified, obviously.' else '' end);
      if e.fear = a.fear then bad := bad + 1; end if;
      v_memo := coalesce(v_memo, wb.fill(e.memo, ctx, false));
    end if;

    -- what a craze led to, for the whole tower
    select t.fallout, t.fallout_n into hap, cnt from wb.tower_days t where t.wizard_id = a.wizard_id and t.day = d;
    if hap is not null then
      parts := parts || wb.fill((select ev.extra->'fallout'->cnt->>'d' from wb.life_events ev where ev.key = hap), ctx);
    end if;
    wx := cardinality(parts);   -- everything after this is their own
    -- sick, a craze, a squabble
    for m in select lm.*, ev.say, ev.extra, o.name as oname, case when o.wizard_id <> a.wizard_id then ow.name end as otower
             from wb.life_marks lm join wb.life_events ev on ev.key = lm.key
             left join wb.apprentices o on o.id = lm.other left join wb.wizards ow on ow.id = o.wizard_id
             where lm.apprentice_id = aid and lm.day = d and lm.kind in ('sick', 'fad', 'feud', 'rival') and lm.key not like 'hd\_%' order by lm.kind loop
      ctx := ctx || jsonb_build_object('other', m.oname, 'ailment', m.extra->>'name', 'fad', m.extra->>'name', 'cause', m.extra->>'cause', 'tower', m.otower);
      if m.kind = 'sick' then
        if m.step = 1 then
          bad := bad + 1;
          if m.otower is not null then
            l := wb.fresh_line(case when exists (select 1 from wb.app_visits vv where vv.apprentice_id = aid and vv.day = d) then 'caught_away' else 'caught_visitor' end, s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          elsif m.other is not null and wb.pick(s || 'cv', 100) < 60 then
            l := wb.fresh_line('caught', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          else parts := parts || wb.fill(m.say->'start'->>wb.pick(s || 'sv', jsonb_array_length(m.say->'start')), ctx); end if;
          v_memo := coalesce(v_memo, m.extra->>'name');
        elsif m.step = m.len then
          good := good + 1;
          if jsonb_array_length(m.say->'end') > 0 then parts := parts || wb.fill(m.say->'end'->>wb.pick(s || 'ev', jsonb_array_length(m.say->'end')), ctx); end if;
        elsif jsonb_array_length(m.say->'mid') > 0 then
          parts := parts || wb.fill(m.say->'mid'->>wb.pick(s || 'mv', jsonb_array_length(m.say->'mid')), ctx);
        end if;
      elsif m.kind = 'fad' then
        if m.step = 1 then
          good := good + 1;
          if m.otower is not null then l := wb.fresh_line(case when exists (select 1 from wb.app_visits vv where vv.apprentice_id = aid and vv.day = d) then 'fad_away' else 'fad_visitor' end, s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          elsif m.other is not null then l := wb.fresh_line('fad_caught', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx); end if;
          parts := parts || wb.fill(m.say->'start'->>wb.pick(s || 'fv', jsonb_array_length(m.say->'start')), ctx);
          v_memo := coalesce(v_memo, m.extra->>'name');
        elsif m.step = m.len then
          parts := parts || wb.fill(m.say->'over'->>wb.pick(s || 'fo', jsonb_array_length(m.say->'over')), ctx);
        elsif wb.pick(s || 'fd', 100) < 60 then
          parts := parts || wb.fill(m.say->'doing'->>((m.step + wb.pick(aid::text || m.key, 7)) % jsonb_array_length(m.say->'doing')), ctx);
        end if;
      elsif m.kind = 'rival' then
        parts := parts || wb.fill(m.say->(m.role)->>wb.pick(s || 'rv', jsonb_array_length(m.say->(m.role))), ctx);
        if m.key = 'r_truce' then
          good := good + 2;
          v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Made peace with ' || m.oname));
        end if;
        v_memo := coalesce(v_memo, 'the business with ' || m.oname);
        continue;
      else  -- feud
        if m.step = 1 then
          bad := bad + 1; l := wb.fresh_line('feud_start', s, aid, d, 30);
          v_memo := coalesce(v_memo, 'the row with ' || m.oname);
        elsif m.step = m.len then
          good := good + 1;
          bond := null;
          select * into bond from wb.bonds b where b.a = least(aid, m.other) and b.b = greatest(aid, m.other) and b.since = d;
          l := case when bond.kind = 'rival' then wb.fresh_line('rival_start', s, aid, d, 60)
                    when bond.kind = 'friend' then wb.fresh_line('feud_friends', s, aid, d, 30) else wb.fresh_line('feud_end', s, aid, d, 30) end;
          if bond.kind = 'rival' then
            v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Started a rivalry with ' || m.oname));
          end if;
        else
          l := wb.fresh_line('feud_mid', s, aid, d, 7);
        end if;
        ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
      end if;
    end loop;
    ctx := ctx || jsonb_build_object('other', other.name);
    -- hard times and small pets (wb.hard_page); a dream that will not happen makes way for a new one
    rt := wb.hard_page(aid, d, s, ctx);
    if rt is not null then
      parts := parts || array(select jsonb_array_elements_text(rt->'parts')); ks := ks || array(select jsonb_array_elements_text(rt->'keys'));
      good := good + (rt->>'good')::int; bad := bad + (rt->>'bad')::int;
      v_story := v_story || coalesce(rt->'story', '[]'); v_memo := coalesce(v_memo, rt->>'memo');
      if rt->>'goal' is not null then
        v_life := v_life || jsonb_build_object('goal_step', 0, 'goal_at', d); cur_goal := rt->>'goal';
        ctx := ctx || jsonb_build_object('goal', cur_goal);
      end if;
    end if;

    -- what's going on around them that they're not part of
    select ev.extra->>'name', count(*) into t, cnt from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices x on x.id = lm.apprentice_id
      where x.wizard_id = a.wizard_id and lm.day = d and lm.kind = 'sick' group by 1 order by 2 desc limit 1;
    if cnt >= 3 and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'sick') and wb.pick(s || 'gr', 100) < 40 then
      l := wb.fresh_line('going_round', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('ailment', t));
    end if;
    cnt := 0;
    select ev.extra->>'name', count(*) into t, cnt from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices x on x.id = lm.apprentice_id
      where x.wizard_id = a.wizard_id and lm.day = d and lm.kind = 'fad' group by 1 order by 2 desc limit 1;
    if cnt >= 3 and cnt * 3 >= crew and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'fad') and wb.pick(s || 'fr', 100) < 30 then
      l := wb.fresh_line('fad_refuse', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('fad', t));
    end if;
    if friend.id is not null and wb.pick(s || 'sd', 100) < 50 then
      select o.name into t from wb.life_marks lm join wb.apprentices o on o.id = lm.other
        where lm.apprentice_id = friend.id and lm.day = d and lm.kind = 'feud' and lm.step = 1 and lm.other <> aid;
      if t is not null then
        l := wb.fresh_line('feud_sides', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('other', t));
      end if;
    end if;

    -- one thing of their own: a follow-up that is due, or something new
    e := null; nxt := v_life->'next';
    if nxt is not null and (nxt->>'on')::date <= d then
      select * into e from wb.life_events where key = nxt->>'key';
      if nxt->>'other' is not null then ctx := ctx || jsonb_build_object('other', (select name from wb.apprentices where id = (nxt->>'other')::bigint)); end if;
      v_life := v_life - 'next';
    elsif wb.pick(s || 'ev', 100) < (r->>'event')::int and cardinality(parts) < 4 then
      cnt := wb.pick(s || 'tone', 100);
      v_tone := case when cnt < (r->>'good')::int then 'good' when cnt < (r->>'good')::int + (r->>'meh')::int then 'meh' else 'bad' end;
      select * into e from wb.life_events ev where ev.grp = 'day' and not ev.step
        and (ev.floor is null or ev.floor = f.kind or (ev.floor = any(kinds) and wb.pick(s || 'away', 3) = 0))
        and (ev.fear is null or ev.fear = a.fear)
        and (ev.needs is null or (ev.needs = 'friend' and friend.id is not null) or (ev.needs = 'sweetheart' and heart.id is not null))
        and (other.id is not null or ev.say::text not like '%{other}%')
        and (v_life->'next' is null or ev.next is null)
        and not exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day > d - ev.cool and ev.key = any(x.keys))
        and not exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ev.key = any(x.keys))
        order by (ev.tone = v_tone) desc, wb.ahash((s || ev.key)) limit 1;
    end if;
    if e.key is not null then
      -- each telling of an event they have had before uses its next wording
      cnt := (select count(*) from wb.diary x where x.apprentice_id = aid and e.key = any(x.keys))::int;
      parts := parts || wb.fill(e.say->'t'->>((cnt + wb.pick(aid::text || e.key, 7)) % jsonb_array_length(e.say->'t')), ctx);
      ks := ks || e.key;
      if e.tone = 'good' then good := good + 1; elsif e.tone = 'bad' then bad := bad + 1; end if;
      v_memo := coalesce(v_memo, wb.fill(e.memo, ctx, false));
      if e.milestone is not null then v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', e.milestone)); end if;
      if e.next is not null then
        v_life := v_life || jsonb_build_object('next', jsonb_build_object('key', e.next[1 + wb.pick(s || 'nx', cardinality(e.next))],
          'on', d + e.gap[1] + wb.pick(s || 'gap', e.gap[2] - e.gap[1] + 1), 'other', other.id));
      end if;
    end if;

    -- their dream, a step at a time
    if wb.pick(s || 'goal', 100) < (r->>'goal')::int and cardinality(parts) < 5
       and (v_life->>'goal_at' is null or d - (v_life->>'goal_at')::date >= 3) then
      cnt := coalesce((v_life->>'goal_step')::int, 0) + 1;
      if cnt <= 4 then
        l := wb.fresh_line('goal_' || cnt, s, aid, d, 60); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
        v_life := v_life || jsonb_build_object('goal_step', cnt, 'goal_at', d);
      else
        l := wb.fresh_line('goal_done', s, aid, d, 60); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
        v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Achieved a dream: ' || cur_goal));
        good := good + 2; v_memo := coalesce(v_memo, cur_goal);
        v_life := v_life || jsonb_build_object('goal_step', 0, 'goal_at', d, 'goals', coalesce(v_life->'goals', '[]') || to_jsonb(cur_goal));
        cur_goal := wb.fresh_bit('goal', s, array(select x.goal from wb.apprentices x where x.wizard_id = a.wizard_id)
                  || array(select jsonb_array_elements_text(v_life->'goals')));
        l := wb.fresh_line('goal_new', s, aid, d, 60); ks := ks || (l.kind || ':' || l.n);
        parts := parts || wb.fill(l.text, ctx || jsonb_build_object('goal', cur_goal));
      end if;
    end if;

    -- friends and sweethearts: new ones (made in the tower's day), and time with old ones
    for bond in select * from wb.bonds b where aid in (b.a, b.b) and b.since = d loop
      ctx := ctx || jsonb_build_object('other', (select x.name from wb.apprentices x where x.id = case when bond.a = aid then bond.b else bond.a end),
                                       'otherlike', (select x.likes[1] from wb.apprentices x where x.id = case when bond.a = aid then bond.b else bond.a end));
      if bond.kind <> 'friend'
         or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind = 'heart' and lm.other in (bond.a, bond.b)) or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind in ('feud', 'rival') and lm.other in (bond.a, bond.b)) then
        continue;   -- told with the squabble or the rivalry, or by a heart mark (wb.heart_page)
      else
        l := wb.fresh_line('new_friend', s, aid, d, 14); good := good + 1;
      end if;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end loop;
    -- who they bumped into, and how love and friendship moved along today (both sides tell it)
    rt := wb.heart_page(aid, d, s, ctx);
    if rt is not null then
      parts := parts || array(select jsonb_array_elements_text(rt->'parts')); ks := ks || array(select jsonb_array_elements_text(rt->'keys'));
      good := good + (rt->>'good')::int; bad := bad + (rt->>'bad')::int;
      v_story := v_story || coalesce(rt->'story', '[]'); v_memo := coalesce(v_memo, rt->>'memo');
    end if;
    -- some apprentices never fall for anyone, and are happy that way
    if wb.single(aid) and wb.pick(s || 'solo', 100) < (r->>'solo')::int and cardinality(parts) < 5 then
      l := wb.fresh_line('single', s, aid, d, 40); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;
    if wb.pick(s || 'bond', 100) < (r->>'bond')::int and cardinality(parts) < 5 and (heart.id is not null or friend.id is not null) then
      if heart.id is not null and (friend.id is null or wb.pick(s || 'hf', 2) = 0) then
        if not exists (select 1 from wb.bonds b where b.a = least(aid, heart.id) and b.b = greatest(aid, heart.id) and b.since = d) then
          l := wb.fresh_line('sweetheart', s, aid, d, 10); good := good + 1;
          ks := ks || (l.kind || ':' || l.n); parts := parts || (heart.name || ' and I ' || l.text || '.');
        end if;
      elsif not exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.since = d) then
        l := wb.fresh_line(case when exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.kind = 'best')
                                and wb.pick(s || 'bt', 2) = 0 then 'best_time' else 'friend_time' end, s, aid, d, 10);
        ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('other', friend.name));
      end if;
    end if;

    -- looking back a few days
    if wb.pick(s || 'cb', 100) < (r->>'callback')::int and cardinality(parts) < 5 then
      select x.memo into t from wb.diary x where x.apprentice_id = aid and x.day between d - 6 and d - 2 and x.memo is not null order by x.day desc limit 1;
      if t is not null then l := wb.fresh_line('callback', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || format(l.text, t); end if;
    end if;
    -- a quiet day still gets a little something of its own
    if cardinality(parts) = wx then
      -- not one they used lately, nor one a tower-mate used today
      select * into l from wb.life_lines ll where ll.kind = 'small'
        order by exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day >= d - 14 and ('small:' || ll.n) = any(x.keys)),
                 exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ('small:' || ll.n) = any(x.keys)),
                 wb.ahash((s || ll.n)) limit 1;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end if;
    -- and how it felt
    v_tone := case when bad > good then 'bad' when good > bad then 'good' else 'meh' end;
    if wb.pick(s || 'close', 100) < (r->>'close')::int then
      l := wb.fresh_line('close_' || v_tone, s, aid, d, 7); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;

    insert into wb.diary (apprentice_id, day, text, keys, tone, memo) values (aid, d, array_to_string(parts, ' '), ks, v_tone, v_memo) on conflict do nothing;
    d := d + 1;
  end loop;
  update wb.apprentices set story = v_story, life = v_life, goal = cur_goal where id = aid;
end $function$;;
