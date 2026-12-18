// Everything apprentices can live through, in one readable place.
// `node tools/life/build.mjs` turns this into a SQL migration (the game reads it
// from the database) and into docs/apprentice-lives.md (for reading and feedback).
//
// Placeholders, filled in per apprentice and per day:
//   {other}      another apprentice in the same tower (a friend, if they have one)
//   {friend}     one of their friends            (the event only happens if they have one)
//   {sweetheart} their sweetheart                (the event only happens if they have one)
//   {like} {fear} {goal}   their own likes, fear and current dream
//   {floor}      the floor they work on (Forge, Kitchen...)
//   {wizard}     the tower's wizard
//   {cause}      what a squabble is about (feuds only)
//   {fad}        the craze going round (fads only)
//   {ailment}    what they caught (ailments only)
//
// Tones: good, meh (in between), bad (mildly bad, never sad: nobody is ever hurt,
// nothing dies, no babies). Writing rule: refer to other apprentices by name only.

// ------------------------------------------------------------ who they are
export const bio = {
  like: [
    'collecting interesting pebbles', 'toast', 'long baths', 'sad songs about turnips', 'reading under the stairs',
    'arguing about the best kind of cloud', 'pressing flowers', 'card games with no rules', 'feeding the pigeons', 'very small hats',
    'puzzles', 'stargazing', 'gossip', 'jam', 'whittling spoons', 'dancing badly', 'maps of places that do not exist',
    'thunderstorms (from indoors)', 'knitting', 'naps', 'soup of any colour', 'riddles with no answers', 'polishing doorknobs',
    'counting things', 'kites', 'the smell of old books', 'skipping stones', 'teaching crows words', 'pickles', 'tidy drawers',
    'humming in echoey places', 'mushroom spotting', 'collecting buttons', 'tiny paintings', 'tall tales', 'board games that take all night',
    'shadow puppets', 'warm socks straight off the hearth', 'snails (as friends)', 'bells', 'rearranging furniture', 'writing letters nobody sends',
    'boiled sweets', 'naming clouds', 'very loud whistles', 'fancy handwriting', 'bread with too much butter', 'sitting on the roof',
    'collecting feathers', 'mending things', 'fog', 'lists', 'origami frogs', 'the first page of every book', 'the last biscuit',
    'little bridges', 'nicknames', 'wearing capes indoors', 'herb gardens', 'clocks', 'swapping hats', 'learning words backwards',
    'jumping in leaf piles', 'sea shanties', 'cheese', 'drawing on fogged windows', 'staying up late', 'getting up early', 'birdwatching',
    'making forts out of cushions', 'string', 'candles of unusual shapes', 'other people\'s cats', 'lanterns',
  ],
  fear: [
    'moths', 'the dark under the bed', 'being asked to sing', 'geese', 'ladders', 'the Goblin Auditors', 'running out of biscuits',
    'very tall hats', 'deep water', 'being forgotten at supper', 'the cellar door that creaks', 'mirrors that wink', 'bats',
    'loud spoons', 'wet socks', 'being the first to arrive', 'being the last to arrive', 'buttons that come off', 'the number seven',
    'unattended soup', 'owls who stare', 'sneezing in the Library', 'running out of ink', 'portraits with eyes that follow you',
    'thunder (but they like storms)', 'goats', 'being tickled', 'stairs with one step missing', 'damp bread', 'surprise parties',
    'cobwebs in the hair', 'squeaky floorboards at night', 'the bottom of the well', 'forgetting a name', 'cold tea',
    'being asked to dance', 'falling asleep in a meeting', 'puddles that look deep', 'rhubarb', 'very quiet rooms',
    'the Foreman\'s whistle', 'pigeons in groups', 'hiccups that won\'t stop', 'being watched while they write',
  ],
  goal: [
    'conjuring a minion that can whistle', 'reading every book in the Library', 'baking the perfect loaf',
    'growing a pumpkin the size of a cart', 'learning to juggle three teacups', 'naming every star', 'writing a song people actually like',
    'becoming a wizard one day', 'taming a very small dragon', 'climbing to the top of the tower without stopping',
    'beating the Foreman at cards', 'finding the lost left sock', 'learning to whistle with two fingers', 'knitting a scarf long enough for the whole tower',
    'making a wand from a branch they found themselves', 'teaching the pigeons to deliver letters', 'brewing a tea that tastes like summer',
    'drawing a map of the whole island', 'learning every bell-ringing pattern', 'growing a moustache (any kind, even a magic one)',
    'getting a minion to sit', 'writing the longest diary in the tower', 'building a boat that floats', 'learning to read upside down',
    'catching the weathervane spinning backwards', 'making friends with a goose', 'sleeping a whole night without talking',
    'carving a spoon for everyone they know', 'inventing a new colour of jam', 'visiting every tower on the map',
    'being trusted with the good teapot', 'learning to cook something with no smoke', 'standing on their head for a minute',
    'finishing a book they started three times', 'finding out what is behind the locked door on the stairs',
  ],
  strength: [
    'endlessly patient', 'very good with minions', 'can lift surprising things', 'never loses their temper', 'remembers everyone\'s birthday',
    'a quick learner', 'makes excellent tea', 'brave in small ways', 'tidy to a fault', 'cheerful before breakfast',
    'can fix anything with string', 'a wonderful listener', 'good at finding lost things', 'never gets lost', 'tells a great story',
    'sees the funny side', 'hard to startle', 'kind to grumpy people', 'very good at stairs', 'neat handwriting',
    'can sleep anywhere', 'knows every plant by smell', 'never forgets a face', 'calm in a crisis', 'shares their snacks',
    'excellent at hide and seek', 'good with animals', 'always on time', 'can carry a tune', 'notices when someone is sad',
  ],
  weakness: [
    'easily distracted by butterflies', 'terrible at directions', 'eats other people\'s toast', 'cannot keep a secret', 'sulks when it rains',
    'talks in their sleep', 'loses their spectacles on their head', 'trusts every goose', 'stubborn as a doorknob', 'laughs at the wrong moment',
    'cannot say no to cake', 'always late', 'hums when thinking, loudly', 'overwaters plants', 'forgets what they came upstairs for',
    'competitive about everything', 'clumsy with teacups', 'sneezes at sunlight', 'gives up on books halfway', 'tells the same joke twice',
    'picks at their robe hems', 'easily flattered', 'snores like a kettle', 'hoards string', 'cannot sit still in lessons',
    'faints at the sight of gravy', 'starts too many projects', 'says "actually" a lot', 'gets lost in thought mid-sentence', 'trips on flat floors',
  ],
  // a short background, so no two biographies read the same
  from: [
    'in a lighthouse with no light', 'above a bakery in Lower Puddling', 'on a barge that never quite moored', 'in a village made mostly of hedges',
    'in a very tall house with very short doors', 'on a goat farm (they will not discuss the goats)', 'in the back room of a lending library',
    'in a fishing town that only catches boots', 'in a windmill that ran on gossip', 'in a market town famous for its cheese rolling',
    'on an island the size of a tablecloth', 'in a castle kitchen, under the table', 'at a crossroads inn called The Sulking Pig',
    'in a forest where the trees hum', 'by a river that ran uphill on Sundays', 'in a city of bells', 'in a cottage made of old boats',
    'on the edge of the Mumbling Marsh', 'in a travelling circus, sweeping up', 'in a quiet abbey that was very loud at night',
    'in a hill fort full of aunties', 'in a mill by the Fizzing Falls', 'among beekeepers', 'in a town where everyone is called Gwen',
    'in a valley of sheep and opinions', 'above a hat shop', 'beside a well that grants very small wishes', 'in a toll house on a bridge to nowhere',
    'in a house on stilts', 'on a turnip farm (hence the songs)', 'in a market of lost things', 'in a lantern-makers\' street',
    'at the bottom of a very long hill', 'at the top of a very long hill', 'in a teashop that never closed', 'on a canal boat called Persistence',
  ],
  before: [
    'a cheese taster', 'a goose herder', 'an assistant to a hat maker', 'a lamplighter', 'a bell polisher', 'a mapmaker\'s apprentice who lost the maps',
    'a juggler (retired after the teacup incident)', 'a candle dipper', 'a ferry pusher', 'a dish washer at a very busy inn', 'a weaver of baskets',
    'a sign painter', 'a mushroom forager', 'a town crier with a quiet voice', 'a minder of other people\'s goats', 'a rope maker', 'a jam stirrer',
    'a scarecrow model', 'a page in a court with no king', 'a pigeon trainer', 'a librarian\'s ladder holder', 'a honey thief (reformed)',
    'a chimney sweep', 'a wandering fiddler', 'a fortune teller who was usually wrong', 'a beekeeper', 'a pickle merchant', 'a boatbuilder\'s helper',
    'a professional queue stander', 'a turnip farmer', 'a puppet maker', 'an inn\'s official stair counter', 'a well-digger', 'a scribe for a forgetful lord',
    'a hedge trimmer with artistic ambitions', 'a sock darner', 'a baker\'s night shift', 'a shepherd of very small sheep',
  ],
  why: [
    'because a crow told them to', 'after a dream about a tower with a green door', 'to get away from the goats', 'because they wanted to learn magic properly',
    'by accident, looking for the bakery', 'on a dare', 'because their aunt said they had "a wizardly sort of face"', 'to find their lost left sock',
    'because the tower was hiring and they were nearby', 'to prove a cousin wrong', 'after reading a pamphlet called "So You Want To Be Mystical"',
    'because they followed a very confident minion', 'to see if wizards really eat that much toast', 'with a letter of introduction nobody could read',
    'because the rain started and the door was open', 'on the advice of a talking fish', 'to learn the secrets of the Forge',
    'after winning a raffle they did not enter', 'because they liked the hats', 'to start over somewhere tall', 'looking for adventure, small sized',
    'because the old job turned into a goose', 'to make their grandmother proud', 'because it seemed like the thing to do',
    'following a trail of glowing pebbles', 'to get better at being brave', 'because the stars spelled it out (badly)',
  ],
};

// ------------------------------------------------------------ the day's work, per floor (always says where)
export const work = {
  hearth: ['kept the fire going in the Hearth', 'swept the ashes out of the Hearth', 'toasted things for everyone at the Hearth', 'stacked the Hearth logs into a very satisfying pile'],
  kitchen: ['peeled a mountain of potatoes in the Kitchen', 'stirred the big pot in the Kitchen until my arm went numb', 'washed every cup in the Kitchen', 'kneaded bread in the Kitchen'],
  library: ['reshelved books in the Library', 'dusted the high shelves in the Library', 'mended torn pages in the Library', 'shushed people in the Library (politely)'],
  garden: ['weeded the Garden', 'watered the Garden, and some of myself', 'picked beans in the Garden', 'talked to the cabbages in the Garden, as instructed'],
  observatory: ['polished the big telescope in the Observatory', 'wrote down star positions in the Observatory', 'oiled the Observatory dome so it turns quietly', 'counted comets in the Observatory (none)'],
  forge: ['worked the bellows in the Forge', 'carried coal to the Forge', 'quenched blades in the Forge (hiss!)', 'swept sparks in the Forge'],
  mirrors: ['dusted every mirror in the Hall of Mirrors', 'counted my reflections in the Hall of Mirrors (they counted back)', 'polished the Hall of Mirrors until it shone', 'sorted the Odd Things in the Hall of Mirrors'],
  rooftop: ['chased the weathervane on the Rooftop', 'swept leaves off the Rooftop', 'fixed loose tiles on the Rooftop', 'stood guard on the Rooftop and waved at birds'],
  hall: ['helped with the conjuring in the Conjuring Hall', 'chalked circles in the Conjuring Hall', 'herded new minions in the Conjuring Hall', 'swept up stray sparkles in the Conjuring Hall'],
  workshop: ['fixed a wobbly table in the Workshop', 'sorted screws in the Workshop', 'helped build a gadget in the Workshop', 'sanded a very long plank in the Workshop'],
  bathhouse: ['scrubbed the tubs in the Bathhouse', 'folded towels in the Bathhouse', 'stoked the Bathhouse boiler', 'fished lost things out of the Bathhouse pool'],
  armory: ['oiled the blades in the Armory', 'counted the shields in the Armory', 'polished helmets in the Armory', 'labelled every blade in the Armory'],
  scriptorium: ['copied out a very long scroll in the Scriptorium', 'mixed ink in the Scriptorium', 'ruled lines in the Scriptorium', 'drew tiny snails in the margins in the Scriptorium'],
  belfry: ['rang the bells in the Bell Tower (mostly on time)', 'oiled the bell ropes in the Bell Tower', 'chased pigeons out of the Bell Tower', 'tuned the little bells in the Bell Tower'],
  alchemy: ['stirred something that fizzed in the Alchemy Lab', 'labelled bottles in the Alchemy Lab', 'washed beakers in the Alchemy Lab', 'measured powders in the Alchemy Lab, very carefully'],
  dormitory: ['made all the beds in the Dormitory', 'fluffed pillows in the Dormitory', 'aired out the Dormitory', 'found lost socks under the Dormitory beds'],
  menagerie: ['fed the animals in the Menagerie', 'mucked out the Menagerie', 'brushed something furry in the Menagerie', 'counted the beasts in the Menagerie (one extra?)'],
  music: ['practised scales in the Music Room', 'tuned the harp in the Music Room', 'copied out sheet music in the Music Room', 'dusted the organ pipes in the Music Room'],
};
// how the work is told; %s is the job
export const workFrames = [
  '%s.', 'Long day: %s.', '%s, and did not drop anything.', 'Spent the morning on chores: %s.', '%s. The minions helped, mostly.',
  '%s, then had a nap.', 'Up early, and %s.', 'Same as ever: %s.', '%s. Quiet day.', 'Busy, busy: %s.', '%s, humming the whole time.',
  'After breakfast I %s.', 'All afternoon I %s.', '%s before lunch, which felt like an achievement.', 'Usual work: %s.',
];
// the same weather for everyone on the island that day
export const weather = [
  'Rain all day.', 'Fog so thick the minions got lost.', 'Bright and cold.', 'A warm wind from the south.', 'Drizzle, the sideways kind.',
  'Snow! A little.', 'A grey sort of day.', 'Sunshine, finally.', 'Windy enough to steal a hat.', 'Thunder in the distance all evening.',
  'Frost on every window.', 'A rainbow over the marsh.', 'Hail the size of peas.', 'Muggy and odd.', 'Clouds shaped like teapots.',
  'Very still. Suspiciously still.', 'Mist in the morning, sun by noon.', 'A gale. The tower creaked like a ship.', 'Pink sky at sunset.', 'Icicles on the gutters.',
];
// how a day ends, by its mood
export const closers = {
  good: ['A good day.', 'I went to bed smiling.', 'More days like this, please.', 'Feeling rather pleased with myself.', 'Slept like a log.',
    'Everything is going right, which is suspicious, but I will allow it.', 'Life in the tower is not bad at all.', 'Today was one for the diary. Which this is.'],
  meh: ['Bed now.', 'Nothing else to report.', 'An ordinary sort of day.', 'Could have been worse.', 'Early night.', 'Tomorrow, more of the same, probably.',
    'Wrote this by candlelight. The candle says hello.', 'That is all.'],
  bad: ['Tomorrow will be better.', 'Not my finest day.', 'Had extra toast to make up for it.', 'Going to bed early to make it stop.',
    'Ugh.', 'Well. It is over now.', 'At least nobody saw. Well, some people saw.', 'Note to self: try again tomorrow.'],
};
// a little something for a quiet day
export const small = [
  'Ate an apple. A good one.', 'My left boot squeaks now.', 'Found a feather on the stairs and kept it.', 'Wrote a list of things I like. {like} is near the top.',
  'Watched a minion try to climb a broom for ten minutes.', 'Had a very good sneeze.', 'Somebody was singing in the Bathhouse again. Off key.',
  'Fixed the wobbly leg on my stool with a folded letter.', 'Found a biscuit in my pocket from last week. Ate it. No regrets.', 'Tried to remember a dream all day. Something about ducks.',
  'Had a second cup of tea, just because.', 'Watched the clouds go by from the window seat.', 'Learned a new word: "crepuscular". Used it four times.',
  'My candle burned down to a stub. Will need a new one.', 'The stairs creaked a new note today.', 'Thought about {goal} on the way to bed.',
  'Got ink on my nose. Nobody told me until supper.', 'Practised my signature. It is getting quite swirly.', 'Saw {other} yawn, then yawned myself.',
  'Lost a button. Found a different button. Sewed that one on.', 'Wondered what {wizard} has for breakfast.', 'Hummed the same tune all day without noticing.',
  'Found a nice smooth stone for my windowsill.', 'Sat by the fire until my socks steamed.', 'Ate my soup too fast and burned my tongue a little.',
  'Polished my boots. They are almost presentable.', 'Rearranged my nook. It looks exactly the same.', 'Played noughts and crosses against myself. Draw.',
  'A moth went past. I was very calm about it.', 'Counted my socks. Odd number. Again.', 'Had a little nap after lunch. A big one, really.',
  'Tried to whistle. Produced mostly air.', 'Read three pages of a book and fell asleep on the fourth.', 'Washed my hat. It shrank a bit.',
  'Wrote a letter home and then forgot to post it.', 'Watched the rain run down the window. Picked a winning drop.', 'Shared a crust with a pigeon on the ledge.',
  'Sharpened every pencil I own. All three.', 'Stood on the battlements and waved at a far-off tower. Someone waved back. I think.', 'Fell asleep thinking about toast.',
];
// looking back a few days; %s is a memo like "the bat"
export const callbacks = [
  'Still thinking about %s.', 'Nobody has mentioned %s since, which is suspicious.', 'Still laughing about %s.',
  'I keep dreaming about %s.', 'Told someone about %s today. They did not believe me.', 'The tower has calmed down after %s.',
];
// the dream, step by step
export const goalSteps = [
  ['Made a proper plan for {goal}. It has diagrams.', 'Decided today is the day I start {goal}. Properly this time.', 'Wrote "{goal}" on a scrap of paper and pinned it over my bed.'],
  ['Practised {goal} for an hour. Progress, of a sort.', 'Got a little closer to {goal}.', 'Asked {other} for advice on {goal}. Very helpful, mostly.'],
  ['A setback with {goal}. Starting the tricky bit again tomorrow.', 'Nearly gave up on {goal}. Did not.', 'Everything that could go wrong with {goal} went wrong. Laughed about it eventually.'],
  ['So close to {goal} I can taste it. It tastes like toast.', 'One more push on {goal}.', 'Stayed up late working on {goal}. Nearly there.'],
];
export const goalDone = ['I did it! After all that, I did it: {goal}.', 'It is done: {goal}. I may frame this diary page.', 'Finally! {goal}, done. Everyone clapped. Well, {other} clapped.'];
export const goalNew = ['Picked a new dream: {goal}.', 'New dream, since the old one came true: {goal}.', 'Lay awake deciding what is next. {goal}, I think.'];

// ------------------------------------------------------------ friends and sweethearts
export const bonds = {
  newFriend: ['Had a long talk with {other} about {otherlike}. I think we are friends now.', 'Shared my lunch with {other}. We are friends now, apparently.',
    '{other} laughed at my joke. Friends now, I reckon.', 'Got stuck in the stairwell with {other} for an hour. We are friends now.'],
  friendTime: ['Played cards with {other}. I lost, again.', 'Sat on the steps with {other} and watched the minions.', '{other} taught me a card trick. I have forgotten it already.',
    'Walked the battlements with {other}.', 'Swapped stories with {other} until the candle ran out.', '{other} and I raced up the stairs. I let them win (I did not).',
    'Helped {other} with their chores so we could finish early.', 'Shared a pot of tea with {other} and complained about the weather.'],
  inLove: ['Fell completely in love with {other}. I do not know what to do with my hands.', 'I think I am in love with {other}. I walked into a door thinking about it.',
    '{other} smiled at me across the Kitchen and that was that. Smitten.'],
  sweetheart: ['went for a walk on the battlements', 'shared a pot of tea in the Kitchen', 'counted stars together on the roof', 'swapped scarves',
    'held hands under the stairs and pretended not to', 'fed the pigeons together', 'had a picnic on the landing', 'wrote each other terrible poems',
    'carved our initials in a turnip', 'danced in the corridor when nobody was looking', 'shared the last biscuit, evenly', 'watched the rain together from the window seat'],
};

// ------------------------------------------------------------ catching things (spreads to floor-mates and friends)
// days: [shortest, longest]. catch: percent chance a day for someone near a sick person.
export const ailments = [
  {key: 'sniffles', name: 'the sniffles', days: [1, 3], catch: 18,
    start: ['Woke up with the sniffles.', 'Came down with the sniffles. Used every hanky in the tower.'], mid: ['Still sniffly.', 'Sniffles, day two. My nose is a beacon.'], end: ['Sniffles gone. I can smell toast again!']},
  {key: 'hiccups', name: 'the hiccups', days: [1, 2], catch: 25,
    start: ['Got the hiccups at breakfast and they would not stop.', 'Hiccupped all morning. Somebody tried to scare them out of me. It did not work.'], mid: ['Still hiccupping. Tried holding my breath, upside down.'], end: ['The hiccups have finally gone. Peace at last.']},
  {key: 'cold', name: 'a cold in the nose', days: [2, 3], catch: 15,
    start: ['Caught a cold in the nose and stayed in bed.', 'Came down with a cold. Soup was brought.'], mid: ['Cold still going. Sounding like a goose.', 'Spent the day under three blankets.'], end: ['Over my cold. Felt like a new apprentice.']},
  {key: 'wobbles', name: 'a touch of the wobbles', days: [1, 2], catch: 12,
    start: ['Had a touch of the wobbles. Everything tilted a bit.'], mid: ['Still wobbly. Walked along walls all day.'], end: ['The wobbles have passed. The floor is flat again.']},
  {key: 'spots', name: 'spots (the harmless kind)', days: [2, 3], catch: 10,
    start: ['Came out in spots, the harmless kind. They are purple.', 'Woke up spotty. Harmless, says the Bathhouse. Very purple, says everyone else.'], mid: ['Spots still here. Someone tried to play connect-the-dots on me.'], end: ['Spots gone. I almost miss them.']},
  {key: 'sneezes', name: 'the sneezes', days: [1, 1], catch: 20,
    start: ['A sneezing fit that lasted all morning. Blew out three candles.']},
  {key: 'giggles', name: 'the giggles', days: [1, 2], catch: 35,
    start: ['Caught the giggles. Could not stop. Nothing was even funny.', 'Got the giggles during work and had to leave the room.'], mid: ['Still giggling. The Foreman is not amused, which makes it worse.'], end: ['The giggles have worn off. My cheeks hurt.']},
  {key: 'yawns', name: 'the yawns', days: [1, 2], catch: 30,
    start: ['Caught the yawns. Everyone I looked at yawned too.'], mid: ['Still yawning. Dropped off standing up, twice.'], end: ['Slept twelve hours. The yawns are cured.']},
  {key: 'sore_throat', name: 'a sore throat', days: [1, 2], catch: 12,
    start: ['Sore throat. Honey and lemon and a lot of pointing.'], mid: ['Still croaky. Communicated by eyebrow.'], end: ['Voice back. Celebrated by singing, quietly.']},
  {key: 'glitter_pox', name: 'glitter pox', days: [2, 3], catch: 15,
    start: ['Came down with glitter pox. I sparkle when I scratch. Harmless, apparently, and very pretty.', 'Glitter pox! I am leaving a trail everywhere I go.'], mid: ['Glitter pox, day two. My pillow looks like a festival.'], end: ['Glitter pox gone. Still finding sparkles in my ears.']},
  {key: 'hat_hair', name: 'a bad case of hat hair', days: [1, 2], catch: 8,
    start: ['Hat hair so bad it will not lie down. It has a mind of its own.'], mid: ['Hair still up. It waved at someone.'], end: ['Hat hair has calmed down. We have reached an agreement.']},
  {key: 'chilblains', name: 'chilly toes', days: [1, 2], catch: 5,
    start: ['Chilly toes all day. Wore two pairs of socks and still.'], mid: ['Toes still chilly. Sat as close to the fire as allowed.'], end: ['Toes warm again. Back to one pair of socks.']},
  {key: 'tummy', name: 'a grumbly tummy', days: [1, 1], catch: 6,
    start: ['A grumbly tummy after the Kitchen\'s experimental pie. Lay down with a hot water bottle.']},
  {key: 'echoes', name: 'the echoes', days: [1, 2], catch: 22,
    start: ['Caught the echoes. Everything I say comes out twice. Twice.'], mid: ['Echoes still going. Going.'], end: ['Echoes gone. Gone. (Sorry, habit.)']},
];
// how catching it from someone is told
export const caught = ['Caught {ailment} from {other}. Thanks, {other}.', '{other} gave me {ailment}. I knew I should not have shared that spoon.',
  '{ailment} is going round, and now I have it. Blame {other}.'];
// when lots of people are sick at once and you are not
export const goingRound = ['Half the tower has {ailment}. I am keeping my distance.', '{ailment} is going round. I have so far been spared.',
  'Everyone on my floor has {ailment}. I am eating my lunch on the stairs.'];

// ------------------------------------------------------------ crazes (spread to friends, then floor-mates; everyone gets bored eventually)
export const fads = [
  {key: 'knucklebones', name: 'knucklebones', start: ['Learned a game called knucklebones. I cannot stop playing.'], doing: ['More knucklebones. I am getting good.', 'Knucklebones tournament after supper. I came third.'], over: ['I think I am done with knucklebones.']},
  {key: 'goblins_teeth', name: 'Goblin\'s Teeth', start: ['Someone brought a dice game called Goblin\'s Teeth and nobody slept.'], doing: ['Goblin\'s Teeth until midnight again.', 'Won at Goblin\'s Teeth! Lost it all at Goblin\'s Teeth.'], over: ['Gave my Goblin\'s Teeth dice away. Freedom.']},
  {key: 'whistling', name: 'competitive whistling', start: ['Joined the competitive whistling. It is very serious.'], doing: ['Whistled for an hour. My lips are numb.', 'Lost a whistle-off by a single note.'], over: ['Retired from competitive whistling. My lips thank me.']},
  {key: 'poetry', name: 'writing very bad poetry', start: ['Started writing poems. They are very bad. I love them.'], doing: ['Wrote a poem about a spoon. It does not rhyme.', 'Read my poem aloud at supper. Silence. Then applause?'], over: ['I have stopped writing poems. The world is safer.']},
  {key: 'backwards_hats', name: 'wearing hats backwards', start: ['Wearing my hat backwards now. Everyone is.'], doing: ['Hat still backwards. Walked into a door.'], over: ['Hat back the right way round. It was getting silly.']},
  {key: 'tiny_sandwiches', name: 'extremely small sandwiches', start: ['Made my first extremely small sandwich. It was one crumb wide.'], doing: ['Tiny sandwich lunch. Needed fourteen of them.'], over: ['Back to normal sized sandwiches. I was always hungry.']},
  {key: 'the_wobble', name: 'a dance called the Wobble', start: ['Learned a dance called the Wobble. It is mostly wobbling.'], doing: ['Did the Wobble on the stairs. Nearly fell down them.', 'Wobble contest in the corridor!'], over: ['The Wobble is over for me. My knees agree.']},
  {key: 'pebble_trading', name: 'pebble trading', start: ['Started trading pebbles. Got a speckled one for two plain ones. Bargain.'], doing: ['Traded up to a pebble with a hole in it. Very rare.', 'Pebble market behind the Kitchen. Prices are wild.'], over: ['Sold my whole pebble collection for a biscuit. Worth it.']},
  {key: 'naming_minions', name: 'naming the minions', start: ['Started giving the minions names. The first one is Gerald.'], doing: ['Named eleven more minions. They do not answer to them.'], over: ['Ran out of minion names. They are all Gerald now.']},
  {key: 'paper_birds', name: 'folding paper birds', start: ['Folded my first paper bird. It looks like a boot.'], doing: ['Folded thirty paper birds. The Dormitory is full of them.'], over: ['No more paper birds. I have paper cuts on my paper cuts.']},
  {key: 'staring_contests', name: 'staring contests', start: ['Got roped into the staring contests. Lost immediately.'], doing: ['Stared at someone for ten minutes. Nobody won.'], over: ['Given up staring. My eyes need a holiday.']},
  {key: 'humming_choir', name: 'the corridor humming choir', start: ['Joined the corridor humming choir. We hum in the stairwells.'], doing: ['Hummed a whole symphony with the choir. Nobody recognised it.'], over: ['Left the humming choir. The stairs are quiet again.']},
  {key: 'moustaches', name: 'drawing on moustaches', start: ['Drew a moustache on my face with charcoal. Everyone is doing it.'], doing: ['Today my moustache is curly.'], over: ['Washed off my moustache for the last time.']},
  {key: 'snail_racing', name: 'snail racing', start: ['Got into snail racing. My snail is called Thunder.'], doing: ['Thunder came second! (Out of two.)', 'Snail races all evening. Thrilling, slowly.'], over: ['Retired Thunder to the Garden. Rest well, champion.']},
  {key: 'riddles', name: 'riddle swapping', start: ['Someone asked me a riddle and now I collect them.'], doing: ['Stumped three people with my best riddle.'], over: ['No more riddles. I have heard them all.']},
  {key: 'forge_anvils', name: 'naming the anvils', floor: 'forge', start: ['The Forge crew is naming the anvils. Mine is called Margaret.'], doing: ['Said good morning to Margaret the anvil.'], over: ['We have stopped naming anvils. Margaret understands.']},
  {key: 'kitchen_choir', name: 'the potato peeling song', floor: 'kitchen', start: ['The Kitchen has a song for peeling potatoes now. I know all nine verses.'], doing: ['Sang the potato song again. We peeled twice as fast.'], over: ['The Kitchen has dropped the potato song. Verse nine was too much.']},
  {key: 'library_whispers', name: 'whispering in rhyme', floor: 'library', start: ['In the Library we only whisper in rhyme now. It takes ages to ask for a book.'], doing: ['Whispered "pass the quill, if you will". Proud of that one.'], over: ['Stopped rhyming. Asking for books is fast again.']},
  {key: 'bell_tunes', name: 'ringing pop tunes on the bells', floor: 'belfry', start: ['Rang a jig on the bells instead of the hour. Now everyone wants a turn.'], doing: ['Played a sea shanty on the bells. The town hummed along.'], over: ['Back to plain bell ringing. The pigeons are relieved.']},
];
// someone not doing the craze, when lots of people are
export const fadRefuse = ['Everyone is into {fad}. I refuse.', 'Half the tower is obsessed with {fad}. I do not see the appeal.', 'More {fad} in the corridors. I walked the long way round.'];
export const fadCaught = ['{other} got me into {fad}.', '{other} would not stop talking about {fad}, so I tried it.'];

// ------------------------------------------------------------ squabbles between two apprentices (they always make up)
export const feuds = {
  causes: [
    {key: 'biscuit', cause: 'the last biscuit'}, {key: 'bellows', cause: 'who left the bellows running', floor: 'forge'},
    {key: 'goat', cause: 'whose turn it was to feed the goat', floor: 'menagerie'}, {key: 'quill', cause: 'a borrowed quill that came back chewed'},
    {key: 'snoring', cause: 'snoring'}, {key: 'cloak', cause: 'the correct way to fold a cloak'}, {key: 'window', cause: 'whether the window should be open'},
    {key: 'soup', cause: 'how much salt goes in the soup', floor: 'kitchen'}, {key: 'book', cause: 'a library book that was "not lost, just resting"', floor: 'library'},
    {key: 'bath', cause: 'someone using all the hot water', floor: 'bathhouse'}, {key: 'tune', cause: 'humming the same tune for three days', floor: 'music'},
    {key: 'blade', cause: 'whose blade was shinier', floor: 'armory'}, {key: 'potion', cause: 'a potion that turned someone\'s eyebrows green', floor: 'alchemy'},
    {key: 'star', cause: 'who saw the shooting star first', floor: 'observatory'}, {key: 'cabbage', cause: 'a prize cabbage that went missing', floor: 'garden'},
    {key: 'chair', cause: 'the good chair by the fire'}, {key: 'joke', cause: 'a joke that went a bit too far'}, {key: 'cards', cause: 'cheating at cards (allegedly)'},
    {key: 'hammer', cause: 'a hammer that was "borrowed"', floor: 'workshop'}, {key: 'mirror', cause: 'who the mirror likes best', floor: 'mirrors'},
  ],
  start: ['Had words with {other} about {cause}. We are not speaking.', 'Big drama with {other} over {cause}. Doors were shut. Loudly.',
    'Fell out with {other} about {cause}. I was right. (I think I was right.)'],
  mid: ['Still not speaking to {other}. We pass notes through the minions.', '{other} put salt in my tea. I put a frog in their slipper. It is war.',
    'Sat at opposite ends of the table from {other}. Very dignified.', 'Everyone keeps asking about me and {other}. No comment.'],
  end: ['Made up with {other}. We agreed we were both a bit silly.', '{other} said sorry first. Then I said sorry. Then we had cake.',
    'The feud with {other} is over. Hugged it out on the stairs.'],
  // after making up, sometimes they become friends
  friends: ['Made up with {other}, and somehow we are friends now. Funny how that goes.'],
  // a friend's feud, seen from outside
  sides: ['{friend} and {other} are not speaking. I am staying out of it.', '{friend} told me all about the feud with {other}. Took an hour.',
    'Got asked to pick a side between {friend} and {other}. I picked lunch.'],
};

// ------------------------------------------------------------ things that happen to the whole tower at once
// Everyone writes about it in their own words. floor: only in towers with that floor.
export const happenings = [
  {key: 'bat', memo: 'the bat', say: ['A bat got into the tower. Chaos. It was very small and very polite in the end.', 'There was a bat in the house! It lived in the stairwell all day and everyone screamed whenever it moved.', 'A bat flew in. I helped shoo it out with a tea towel. Hero of the hour.'], fear: 'bats'},
  {key: 'stairs', memo: 'the stairs moving', say: ['The stairs rearranged themselves overnight. It took me an hour to get to breakfast.', 'The stairs went the wrong way today. Ended up on the roof twice.']},
  {key: 'cheese', memo: 'the cheese delivery', say: ['A delivery of the wrong cheese arrived. A whole cartful. We will be eating it for weeks.', 'Someone ordered one wheel of cheese and got forty. The tower smells extraordinary.']},
  {key: 'fog_inside', memo: 'the indoor fog', say: ['Fog got inside the tower somehow. Bumped into everybody.', 'Indoor fog all day. Found a minion by stepping on it (it was fine).']},
  {key: 'bard', memo: 'the bard', say: ['A wandering bard stopped by and sang about {wizard}. Mostly accurate.', 'A bard visited. Three hours of songs. Some of them were about lettuce.']},
  {key: 'wizard_birthday', memo: '{wizard}\'s birthday', say: ['It was {wizard}\'s birthday. There was cake! A lot of cake.', 'Surprise party for {wizard}. I hid behind a curtain for an hour. Worth it.'], fear: 'surprise parties'},
  {key: 'leak', memo: 'the leak', say: ['The roof sprang a leak. Ran around with every pot in the Kitchen.', 'Water dripping through three floors. We made a game of catching it.']},
  {key: 'lost_minion', memo: 'the lost minion', say: ['A minion went missing. Whole tower searched. It was in a teapot.', 'Everyone looked for a lost minion all morning. It had been asleep in a sock drawer.']},
  {key: 'goose_inside', memo: 'the goose', say: ['A goose got in. Nobody knows how. It honked at everyone and left with a bread roll.', 'There was a goose in the corridor. We all agreed to let it be in charge for the day.'], fear: 'geese'},
  {key: 'pie_day', memo: 'pie day', say: ['Pie day! The Kitchen made pies for everyone. I had three.', 'Pies all round today. Mine had a surprise in it (more pie).']},
  {key: 'inspection', memo: 'the inspection', say: ['The Goblin Auditors came to inspect the tower. We all stood very straight.', 'An inspection from the Goblin Auditors. They counted the spoons twice.'], fear: 'the Goblin Auditors'},
  {key: 'echo_day', memo: 'the echo day', say: ['The tower had a strong echo today. Every whisper went round the whole tower.', 'Echo day. Someone said something about the soup and everyone heard.']},
  {key: 'spring_clean', memo: 'the big clean', say: ['Big clean-up day. Found three spoons and a mystery key under my bed.', 'The whole tower cleaned from top to bottom. I hid in a cupboard for some of it.']},
  {key: 'moth_swarm', memo: 'the moths', say: ['A cloud of moths came in after the lanterns. Very pretty, from a distance.', 'Moths everywhere tonight. They loved the candles. We gave them one of their own.'], fear: 'moths'},
  {key: 'lantern_night', memo: 'lantern night', say: ['Lantern night! We hung lanterns from every window.', 'Lit lanterns on the battlements. You could see the tower from the whole island.']},
  {key: 'power_surge', memo: 'the mana surge', say: ['A mana surge made all the candles burn blue for an hour.', 'The mana went funny and every spoon in the tower floated. Lunch was hard.']},
  {key: 'pigeons', memo: 'the pigeons', say: ['Pigeons got into the rafters. Lots of them. They have opinions.', 'A flock of pigeons moved in. We had a meeting. The pigeons won.'], fear: 'pigeons in groups'},
  {key: 'new_rule', memo: 'the new rule', say: ['{wizard} made a new rule: no running on the stairs. Everyone is walking very fast.', '{wizard} announced hats must be worn at supper. Some of us are wearing two.']},
  {key: 'parade', memo: 'the parade', say: ['A small parade went past the tower. We waved from every window.', 'There was a parade of travelling musicians. Danced on the steps.']},
  {key: 'cat', memo: 'the cat', say: ['A cat turned up and now lives here. It chose {wizard}\'s chair.', 'A stray cat moved in. It is in charge now.']},
  {key: 'snowball', memo: 'the snowball fight', say: ['Snowball fight in the courtyard! I hit {wizard} by accident. Nobody saw. Everyone saw.', 'Huge snowball fight. My hat is still wet.']},
  {key: 'rumour', memo: 'the rumour', say: ['A rumour went round that the tower is moving to a hill. It is not. Probably.', 'Everyone was whispering about treasure in the cellar. Turned out to be turnips.']},
  {key: 'clock_stopped', memo: 'the clock', say: ['The big clock stopped. Nobody knew when lunch was. We had it three times.', 'Clocks all ran backwards today. I arrived at breakfast before I left.']},
  {key: 'letters', memo: 'post day', say: ['A huge bag of post arrived. I got a letter from home!', 'Post day. I got nothing, but someone shared their aunt\'s biscuits with me.']},
  {key: 'thunder', memo: 'the storm', say: ['Huge thunderstorm. We all sat by the Hearth telling stories.', 'Storm all night. The tower swayed and the minions hid under beds.'], fear: 'thunder (but they like storms)'},
  {key: 'feast', memo: 'the feast', say: ['A feast in honour of nothing in particular. Best day of the month.', 'Feast night! I danced, and so did the soup (spell went wrong).']},
  {key: 'quiet_day', memo: 'the quiet day', say: ['{wizard} declared a day of quiet. Very hard. I sneezed and everyone glared.', 'Silent day. Communicated by pointing. Pointed at the wrong thing several times.'], fear: 'very quiet rooms'},
  {key: 'forge_fire', memo: 'the Forge chimney', floor: 'forge', say: ['The Forge chimney got blocked and smoke filled three floors. We all came out looking like soot sprites.', 'Forge smoke everywhere today. Everyone is grey. The minions felt very at home.']},
  {key: 'menagerie_escape', memo: 'the great escape', floor: 'menagerie', say: ['Something escaped from the Menagerie. It was found in the bathtub, very happy.', 'A creature got out of the Menagerie and ate everyone\'s socks. It is back now, full.']},
  {key: 'alchemy_bang', memo: 'the bang in the Lab', floor: 'alchemy', say: ['There was a bang in the Alchemy Lab. Purple smoke. Everyone\'s hair is curly now.', 'The Alchemy Lab turned the whole tower minty for a day. Fresh!']},
  {key: 'concert', memo: 'the concert', floor: 'music', say: ['Big concert in the Music Room. Everyone came. Encores, plural.', 'The Music Room put on a show for the whole tower. I clapped till my hands hurt.']},
  {key: 'library_flood', memo: 'the book avalanche', floor: 'library', say: ['A whole shelf fell over in the Library. Book avalanche. We spent the day picking up.', 'The Library books rearranged themselves by colour overnight. Lovely, and useless.']},
  {key: 'bath_bubbles', memo: 'the bubbles', floor: 'bathhouse', say: ['Someone put too much soap in the Bathhouse. Bubbles up to the fourth floor.', 'The Bathhouse overflowed with bubbles. We slid down the stairs on them.']},
  {key: 'bells_stuck', memo: 'the stuck bell', floor: 'belfry', say: ['The big bell got stuck ringing. For an hour. Everyone is a little deaf.', 'The bells rang on their own all night. Nobody slept. The pigeons left in protest.']},
  {key: 'mirror_swap', memo: 'the mirror swap', floor: 'mirrors', say: ['The Hall of Mirrors swapped everyone\'s reflections. I was {wizard} for an hour.', 'The mirrors showed tomorrow instead of today. It looked rainy.']},
  {key: 'comet', memo: 'the comet', floor: 'observatory', say: ['A comet! The Observatory let everyone have a look.', 'Stayed up to see the comet from the Observatory. It winked.']},
];

// ------------------------------------------------------------ one apprentice's own day
// tone: good / meh / bad. floor: only in towers with that floor. needs: friend / sweetheart.
// next: a follow-up a few days later (gap days). memo: how it is remembered later.
// milestone: written into their "Life so far".
export const events = [
  // ---- creatures
  {key: 'spider_friend', tone: 'good', memo: 'the spider', say: ['Made friends with a spider in my room. Named it Rupert. It is very good at corners.', 'A spider moved into my hat. We have agreed to share.']},
  {key: 'mouse_mischief', tone: 'meh', memo: 'the mouse', say: ['A mouse stole my bread crust right off my plate. Fair play to it.', 'A mouse has been eating my candle. I moved the candle. The mouse followed.']},
  {key: 'owl_stare', tone: 'meh', memo: 'the owl', say: ['An owl stared at me through the window for an hour. I stared back. Draw.']},
  {key: 'frog_pocket', tone: 'meh', memo: 'the frog', say: ['Found a frog in my pocket. No idea how long it had been there. It looked comfortable.']},
  {key: 'crow_gift', tone: 'good', memo: 'the crow\'s present', say: ['A crow left me a shiny button on the windowsill. I think we are friends.', 'The crow I feed brought me a present: a key. To what? Unknown.']},
  {key: 'goose_chase', tone: 'bad', memo: 'the goose chase', say: ['Chased by a goose across the courtyard. It was personal.', 'A goose took my hat. I got it back. The goose won on points.']},
  {key: 'squirrel_heist', tone: 'meh', memo: 'the squirrel', say: ['A squirrel stole a whole biscuit from my hand. Bold. I respect it.']},
  {key: 'beetle_race', tone: 'good', say: ['Found a beetle with a shiny green shell. Watched it all lunch. Best lunch.']},
  {key: 'snail_trail', tone: 'meh', say: ['A snail crossed my whole page while I was writing. Kept the page. It is art now.']},
  {key: 'pigeon_message', tone: 'good', memo: 'the pigeon post', say: ['A pigeon landed on my head and refused to leave. Felt chosen.', 'A pigeon brought me a note that said "hello". From whom? A mystery.']},
  {key: 'moth_visit', tone: 'bad', say: ['A moth landed on my nose during supper. I was very brave. I was not.'], needsFear: 'moths'},
  {key: 'cat_lap', tone: 'good', say: ['A cat sat on my lap for the whole evening. Could not move. Did not want to.']},
  {key: 'bat_room', tone: 'bad', say: ['There was a bat in my room. It hung off my bedpost all night. We have not been introduced.'], needsFear: 'bats'},
  {key: 'hedgehog', tone: 'good', say: ['Found a hedgehog in the woodpile and made it a little bed. It snored.']},
  {key: 'bee_ear', tone: 'meh', say: ['A bee followed me around all afternoon. I think it liked my hat.']},
  // ---- wands, kit and belongings
  {key: 'wand_lost', tone: 'bad', memo: 'losing my wand', say: ['Lost my wand. Looked everywhere. Even in the soup.', 'Put my wand down for one minute and it was gone.'], next: ['wand_found', 'wand_new'], gap: [2, 3]},
  {key: 'wand_found', tone: 'good', step: true, say: ['Found my wand! It was in the bread bin the whole time.', 'My wand turned up in {other}\'s boot. Nobody can explain it.']},
  {key: 'wand_new', tone: 'good', step: true, milestone: 'Got a new wand', say: ['Gave up and got a new wand. Willow, with a bit of a wobble. I love it.', 'New wand day! It sparks when I sneeze.']},
  {key: 'wand_snap', tone: 'bad', memo: 'my wand going floppy', say: ['My wand went floppy, like a noodle. Had to cast spells by waving it very fast.'], next: ['wand_fixed'], gap: [1, 3]},
  {key: 'wand_fixed', tone: 'good', step: true, say: ['Wand fixed with string and hope. Works better than before, somehow.']},
  {key: 'hat_blown', tone: 'bad', memo: 'my hat blowing away', say: ['Wind took my hat right off the Rooftop. Watched it sail away over the marsh.'], next: ['hat_returned'], gap: [2, 4]},
  {key: 'hat_returned', tone: 'good', step: true, say: ['My hat came back! A farmer found it on a scarecrow and walked it over.', 'My hat came back on a goose. The goose kept the feather.']},
  {key: 'new_boots', tone: 'good', say: ['New boots! They squeak. Everyone knows where I am at all times now.']},
  {key: 'robe_rip', tone: 'bad', say: ['Tore my robe on a nail. Sewed it with the wrong colour thread. It is a feature now.']},
  {key: 'lost_spectacles', cool: 25, tone: 'meh', say: ['Lost my spectacles for an hour. They were on my head.', 'Spent the morning looking for my spectacles. Looked for them with my spectacles on.']},
  {key: 'spellbook_new', tone: 'good', milestone: 'Got their own spellbook', say: ['Got my very own spellbook! Mostly blank pages. Full of possibility.']},
  {key: 'ink_spill', tone: 'bad', say: ['Knocked ink all over my notes. Two weeks of work, one big blot. The blot looks a bit like a horse.']},
  {key: 'scarf_found', tone: 'good', say: ['Found the scarf I lost last winter. It had been keeping a minion warm.']},
  {key: 'sock_lost', cool: 25, tone: 'meh', say: ['Lost a sock. Just the one. They always go one at a time.']},
  {key: 'candle_hat', tone: 'bad', say: ['Set the tip of my hat on fire with a candle. Only a little. Smells of toast now.']},
  {key: 'key_mystery', tone: 'meh', memo: 'the mystery key', say: ['Found a little brass key in my porridge. Nobody claims it.'], next: ['key_opens'], gap: [3, 5]},
  {key: 'key_opens', tone: 'good', step: true, say: ['The porridge key opened a drawer in the Workshop. Inside: a smaller key. Of course.']},
  // ---- helping and being helped
  {key: 'help_lift', tone: 'good', say: ['Helped {other} carry a wardrobe up four floors. We did not speak for the last two.', 'Helped {other} move their whole bed to a different corner. They moved it back.']},
  {key: 'help_letter', tone: 'good', say: ['Helped {other} write a letter home. It took all evening. We crossed out most of it.']},
  {key: 'help_study', tone: 'good', say: ['Helped {other} study for the Big Spell Test. We both learned something (about napping).']},
  {key: 'helped_me', tone: 'good', say: ['{other} helped me when I got stuck in a chimney. Very kind. Only laughed a bit.', '{other} lent me a jumper when I was cold. Still have it. Not giving it back.']},
  {key: 'cover_shift', tone: 'meh', say: ['Covered {other}\'s shift so they could have a nap. They owe me a biscuit.']},
  {key: 'teach_trick', tone: 'good', say: ['Taught {other} how to whistle through an acorn cap. They are a natural.']},
  {key: 'lost_found_other', tone: 'good', say: ['Found {other}\'s lost ring in the Garden. They nearly cried. I nearly cried.']},
  {key: 'carry_minion', tone: 'meh', say: ['A tired minion fell asleep on my shoulder. Carried it around all afternoon.']},
  {key: 'rescue_cat', tone: 'good', say: ['Got a cat down from the weathervane. It was not grateful. I was proud.']},
  {key: 'mend_for', tone: 'good', say: ['Mended {other}\'s cloak while they were out. Did not say anything. Felt like a secret hero.']},
  // ---- drama and people
  {key: 'gossip_heard', tone: 'meh', memo: 'the gossip', say: ['Heard some gossip about {other}. Promised not to tell. It is very hard.', 'Everyone is whispering about {other} and a mysterious letter.']},
  {key: 'secret_kept', tone: 'good', say: ['{other} told me a secret. I have kept it for a whole day. Personal best.']},
  {key: 'secret_spilled', tone: 'bad', say: ['Accidentally told everyone {other}\'s secret. Apologised four times. Baked an apology cake.']},
  {key: 'prank_victim', tone: 'bad', say: ['Someone filled my boots with porridge. Prime suspect: {other}.', 'Somebody sewed my sleeves shut. Very funny. I was late for everything.']},
  {key: 'prank_pulled', tone: 'good', say: ['Put a rubber frog in {other}\'s teacup. Best scream of the year.']},
  {key: 'compliment', tone: 'good', say: ['{other} said my handwriting is lovely. I have been looking at it all day.', '{wizard} said "well done" to me in the corridor. I will remember this forever.']},
  {key: 'told_off', tone: 'bad', say: ['Got told off by the Foreman for daydreaming. I was daydreaming about the Foreman telling me off, oddly.', 'Told off for whistling indoors. It is a very good whistle, though.']},
  {key: 'awkward_wave', tone: 'meh', say: ['Waved at someone who was waving at someone behind me. Pretended I was stretching.']},
  {key: 'wrong_name', tone: 'meh', say: ['Called {other} by the wrong name all day. Nobody corrected me until supper.']},
  {key: 'letter_home', tone: 'good', say: ['Got a letter from home. Everyone is well and the goats send their regards.', 'A parcel from home: socks, a cake, and a stern note to eat vegetables.']},
  {key: 'pen_pal', tone: 'good', memo: 'my pen pal', say: ['Started writing to an apprentice in another tower. They say their wizard snores.'], next: ['pen_pal_reply'], gap: [3, 5]},
  {key: 'pen_pal_reply', tone: 'good', step: true, say: ['Letter from my pen pal! They sent a pressed flower and a very long joke.']},
  {key: 'drama_forge', tone: 'meh', floor: 'forge', memo: 'the Forge drama', say: ['Drama in the Forge: someone said someone else\'s blade looked "like a spoon". Tears. Then laughing. Then more tears.', 'The Forge crew had a huge argument about the proper colour of hot metal. I kept my head down.']},
  {key: 'drama_kitchen', tone: 'meh', floor: 'kitchen', say: ['Big row in the Kitchen about whether soup is a drink. Unresolved.']},
  {key: 'drama_library', tone: 'meh', floor: 'library', say: ['Two apprentices had a whispered argument in the Library. Loudest whisper I ever heard.']},
  {key: 'tea_spill_on', tone: 'bad', say: ['Spilled tea down {other}\'s back. They were very nice about it. Too nice. Suspicious.']},
  {key: 'new_arrival', tone: 'good', say: ['Showed a new minion around. It nodded at everything.']},
  {key: 'dance_lesson', tone: 'good', say: ['{other} taught me a dance. I trod on their feet eleven times. They counted.']},
  {key: 'laugh_snort', tone: 'meh', say: ['Laughed so hard at supper that milk came out of my nose. {other} will never let me forget it.']},
  {key: 'bad_haircut', tone: 'bad', memo: 'my haircut', say: ['{other} cut my hair. It is… shorter on one side. A brave look.'], next: ['haircut_grows'], gap: [4, 6]},
  {key: 'haircut_grows', tone: 'good', step: true, say: ['My hair has finally grown back even. I can face the world.']},
  {key: 'sweetheart_gift', tone: 'good', needs: 'sweetheart', say: ['{sweetheart} gave me a pebble shaped like a heart. Keeping it forever.', 'Made {sweetheart} a tiny hat. They wore it all day.']},
  {key: 'sweetheart_tiff', tone: 'meh', needs: 'sweetheart', say: ['Little tiff with {sweetheart} about who loves who more. I won. Or lost. Unclear.']},
  {key: 'sweetheart_note', tone: 'good', needs: 'sweetheart', say: ['Found a note from {sweetheart} in my boot. It just said "hello, you". Melted.']},
  {key: 'friend_birthday', tone: 'good', needs: 'friend', say: ['It was {friend}\'s birthday. Made them a card with a minion on it. It looked like a potato.']},
  {key: 'friend_away', cool: 15, tone: 'meh', needs: 'friend', say: ['{friend} was busy all day. Talked to the bricks instead. The bricks were fine company.']},
  {key: 'friend_secret_project', tone: 'good', needs: 'friend', memo: 'the secret present', say: ['Started making something secret for {friend}. Hiding it under the bed.'], next: ['secret_present_given'], gap: [3, 5]},
  {key: 'secret_present_given', tone: 'good', step: true, say: ['Gave {friend} the secret present at last. They loved it. Or are very good at pretending.']},
  // ---- food
  {key: 'burnt_toast', cool: 25, tone: 'bad', say: ['Burnt the toast. All of it. Set off the minions.', 'Toast came out black. Ate it anyway. Character building.']},
  {key: 'perfect_toast', tone: 'good', say: ['Made the perfect piece of toast. Golden. I am not sure I can ever top it.']},
  {key: 'mystery_stew', cool: 20, tone: 'meh', say: ['Mystery stew for supper. Still a mystery. Delicious mystery.']},
  {key: 'last_biscuit', tone: 'good', say: ['Got the last biscuit in the tin. Felt like a champion.']},
  {key: 'no_biscuits', tone: 'bad', say: ['No biscuits left anywhere in the tower. Dark times.'], needsFear: 'running out of biscuits'},
  {key: 'jam_disaster', tone: 'bad', say: ['Dropped a jar of jam on the stairs. Everyone stuck to step nine all afternoon.']},
  {key: 'soup_spell', tone: 'meh', say: ['Tried a warming spell on my soup. Now it is very warm and slightly purple.']},
  {key: 'midnight_snack', tone: 'good', say: ['Snuck to the Kitchen at midnight. {other} was already there. Shared a pie in silence.']},
  {key: 'turnip_surprise', tone: 'meh', say: ['Turnip surprise for lunch. The surprise was more turnip.']},
  {key: 'cake_contest', tone: 'good', memo: 'the cake contest', say: ['Entered the tower cake contest. Came second to a cake shaped like {wizard}.']},
  {key: 'pickle_jar', tone: 'meh', say: ['Could not open the pickle jar. Neither could four other apprentices. A minion did it.']},
  // ---- magic mishaps and wins
  {key: 'spell_backfire', tone: 'bad', memo: 'my spell going wrong', say: ['Tried a tidying spell. Now my room is very tidy and upside down.', 'Cast a light spell. It worked, but now my hair glows.']},
  {key: 'spell_success', tone: 'good', milestone: 'Cast their first proper spell', say: ['Cast my first proper spell! A tiny flame on my fingertip. I named it Kevin.', 'My spell worked first time! Lit every candle in the room.']},
  {key: 'levitation', tone: 'good', say: ['Floated a spoon for nearly a minute. Then it hit {other}. Still counts.']},
  {key: 'colour_change', tone: 'meh', memo: 'my blue hands', say: ['Accidentally turned my hands blue. It will wear off. Apparently.']},
  {key: 'talking_door', tone: 'meh', say: ['A door started talking to me after a spell went sideways. It mostly complains about hinges.']},
  {key: 'conjured_minion', tone: 'good', say: ['Conjured a minion all by myself! It is very small and keeps sneezing.']},
  {key: 'minion_ran', tone: 'bad', say: ['A minion I conjured ran off and hid in the chimney. Coaxed it out with a crumpet.']},
  {key: 'potion_taste', tone: 'bad', say: ['Tasted a potion I was not meant to taste. Hiccupped bubbles for an hour.']},
  {key: 'tiny_rain', tone: 'meh', say: ['Made a raincloud the size of a teacup. It follows me around now and rains on my hat.']},
  {key: 'mirror_talk', tone: 'meh', say: ['My reflection waved at me a second before I waved. We need to talk.'], needsFear: 'mirrors that wink'},
  {key: 'lesson_good', cool: 20, tone: 'good', say: ['{wizard} gave a lesson on spells and I understood all of it. Well, most of it. A bit.']},
  {key: 'lesson_snooze', tone: 'meh', say: ['Fell asleep in {wizard}\'s lesson. Woke up with "pay attention" written on my hand.']},
  {key: 'big_test', tone: 'good', milestone: 'Passed the Big Spell Test', say: ['Passed the Big Spell Test! I turned a teacup into a slightly different teacup.']},
  {key: 'test_flop', tone: 'bad', say: ['Did not pass a little spell test. The candle was meant to light, not sing.']},
  // ---- chores and small wins
  {key: 'tidy_room', tone: 'good', say: ['Tidied my whole nook. Found three biscuits and a hat I forgot I owned.']},
  {key: 'stuck_window', tone: 'meh', say: ['The window in my nook is stuck open. Wore my hat to bed.']},
  {key: 'leaky_bucket', tone: 'meh', say: ['Carried water all day in a bucket with a hole in it. Very efficient at watering my own feet.']},
  {key: 'stair_count', tone: 'meh', say: ['Counted the stairs all the way up. Got a different number from yesterday.']},
  {key: 'fell_asleep_work', tone: 'bad', say: ['Fell asleep at work. Woke up with a minion on my face.']},
  {key: 'early_bird', tone: 'good', say: ['Up before everyone. Watched the sun rise from the window. Felt very wise.']},
  {key: 'overslept', tone: 'bad', say: ['Overslept and missed breakfast. Missed second breakfast too.']},
  {key: 'found_coin', tone: 'good', say: ['Found a coin in the courtyard. Spent it on a very fancy biscuit.']},
  {key: 'sore_feet', tone: 'meh', say: ['Walked up and down the tower so many times my feet are writing their own diary.']},
  {key: 'chore_chart', tone: 'meh', say: ['Made a chore chart for my floor. Nobody looks at it. It is a lovely chart.']},
  {key: 'praise_foreman', tone: 'good', say: ['The Foreman said my work was "acceptable". Highest praise there is.']},
  {key: 'trip_stairs', tone: 'bad', say: ['Tripped on the stairs carrying a tray of cups. Caught every one. Then dropped them all clapping.']},
  {key: 'perfect_day', tone: 'good', say: ['Nothing went wrong today. Not one thing. I keep checking.']},
  {key: 'cleaned_chimney', tone: 'meh', say: ['Got sent up a chimney to clean it. Came down a different one.']},
  // ---- hobbies and their likes
  {key: 'like_time', cool: 6, tone: 'good', say: ['Spent the evening on {like}. Bliss.', 'Found an hour for {like} after supper.', 'Lost a whole afternoon to {like}. No regrets.']},
  {key: 'like_shared', tone: 'good', say: ['Found out {other} also loves {like}! Talked about it until the candles went out.']},
  {key: 'like_ruined', tone: 'bad', say: ['Tried to enjoy some {like} but got interrupted every five minutes.']},
  {key: 'new_hobby', tone: 'good', memo: 'my new hobby', say: ['Took up a new hobby: whittling. Made a spoon. It is mostly handle.', 'Started learning the fiddle. The cat left.', 'Decided to learn embroidery. Embroidered my finger.']},
  {key: 'collection', tone: 'good', say: ['My collection of interesting things now fills a whole shoebox. Proud.']},
  {key: 'diary_reread', tone: 'meh', say: ['Read my old diary pages. I was very dramatic last week.']},
  {key: 'book_finish', tone: 'good', say: ['Finished a whole book! It was about a lighthouse keeper and a turnip. Wept a little at the end.']},
  {key: 'book_borrowed', tone: 'meh', say: ['Borrowed a book from {other}. Spilled tea on it. Will confess tomorrow.']},
  {key: 'song_stuck', cool: 20, tone: 'meh', say: ['Had a song stuck in my head all day. I do not know the words, so I sang "la la potato".']},
  {key: 'drawing', tone: 'good', say: ['Drew a picture of the tower. It looks more like a carrot. A fine carrot, though.']},
  {key: 'stargazing', tone: 'good', say: ['Lay on the battlements and looked at the stars. Counted 312 before I lost count.']},
  {key: 'fear_faced', tone: 'good', milestone: 'Faced their fear', say: ['Faced my fear of {fear} today. Well, looked at it from across the room. Progress!']},
  {key: 'fear_met', cool: 12, tone: 'bad', say: ['Ran into {fear} again. I was brave about it, mostly.', 'Had a nasty brush with {fear}. Hid in the pantry for a bit.']},
  {key: 'dream_odd', cool: 12, tone: 'meh', say: ['Dreamed I was a teapot. I poured very well.', 'Dreamed the tower could walk. It went to the seaside.', 'Had a dream about {other} riding a goose. Will not mention it to them.']},
  {key: 'nightmare_small', tone: 'bad', say: ['Bad dream about {fear}. Slept with the candle on.']},
  // ---- visitors and outings
  {key: 'trip_market', tone: 'good', memo: 'the market', say: ['Went to the market with {other}. Bought a whistle shaped like a fish.']},
  {key: 'trip_river', tone: 'good', say: ['Walked down to the river. Skipped a stone eight times. Personal best.']},
  {key: 'got_lost', tone: 'bad', say: ['Got lost on the way back from the well. Took the long way. The very long way.']},
  {key: 'visit_tower', tone: 'good', say: ['Ran an errand to another tower. Their stairs go the other way round. Unsettling.']},
  {key: 'peddler', tone: 'meh', say: ['A peddler sold me a "magic" bean. It is a bean.'], next: ['bean_sprouts'], gap: [3, 5]},
  {key: 'bean_sprouts', tone: 'good', step: true, say: ['The peddler\'s bean has sprouted! It is a very small beanstalk. It hums.']},
  {key: 'fortune', tone: 'meh', say: ['A fortune teller said I will "meet a tall stranger". I met a ladder.']},
  {key: 'aunt_visit', tone: 'meh', say: ['My aunt visited. Pinched my cheek in front of everyone. Brought cake, so forgiven.']},
  // ---- floor-specific days
  {key: 'forge_spark', tone: 'meh', floor: 'forge', say: ['A spark from the Forge landed on my sleeve. Put it out with tea. Tea is useful.']},
  {key: 'forge_first_blade', tone: 'good', floor: 'forge', milestone: 'Forged their first blade', say: ['Helped forge my very first blade in the Forge! It is a bit bendy, but it is mine.']},
  {key: 'kitchen_bread', tone: 'good', floor: 'kitchen', say: ['My bread rose in the Kitchen! It rose so much it touched the ceiling.']},
  {key: 'kitchen_onion', tone: 'meh', floor: 'kitchen', say: ['Chopped onions in the Kitchen all morning. Cried the whole time. Not sad, just onions.']},
  {key: 'library_secret', tone: 'good', floor: 'library', memo: 'the secret door', say: ['Found a secret door in the Library behind the poetry section. It leads to more poetry.']},
  {key: 'library_overdue', tone: 'bad', floor: 'library', say: ['Got a stern note from the Library about a book overdue by three years. I have never seen it.']},
  {key: 'garden_giant', tone: 'good', floor: 'garden', say: ['Grew a radish in the Garden the size of my head. Everyone came to look.']},
  {key: 'garden_slugs', tone: 'bad', floor: 'garden', say: ['Slugs ate the lettuces in the Garden. Had a firm talk with them.']},
  {key: 'obs_star', tone: 'good', floor: 'observatory', say: ['Saw a shooting star from the Observatory. Made a wish. Not telling.']},
  {key: 'obs_cloudy', tone: 'meh', floor: 'observatory', say: ['Too cloudy to see anything from the Observatory. Drew stars on the window instead.']},
  {key: 'mirrors_lost', tone: 'meh', floor: 'mirrors', say: ['Got lost in the Hall of Mirrors. Had a nice chat with myself until someone came.']},
  {key: 'roof_kite', tone: 'good', floor: 'rooftop', say: ['Flew a kite off the Rooftop. It went so high it scared a cloud.']},
  {key: 'hall_sparkles', tone: 'meh', floor: 'hall', say: ['A conjuring in the Conjuring Hall went sparkly. I am still shedding glitter.']},
  {key: 'workshop_gadget', tone: 'good', floor: 'workshop', milestone: 'Built a gadget that works', say: ['Built a gadget in the Workshop that butters toast! It also butters the wall.']},
  {key: 'workshop_thumb', tone: 'bad', floor: 'workshop', say: ['Hit my thumb with a hammer in the Workshop. Said a very rude word. Then a ruder one.']},
  {key: 'bath_soak', tone: 'good', floor: 'bathhouse', say: ['Long soak in the Bathhouse after work. Came out pink and wise.']},
  {key: 'bath_cold', tone: 'bad', floor: 'bathhouse', say: ['Someone used all the hot water in the Bathhouse. Cold bath. I am still shivering.']},
  {key: 'armory_helmet', tone: 'meh', floor: 'armory', say: ['Tried on a helmet in the Armory. It was too big. Walked into a wall.']},
  {key: 'scriptorium_snail', tone: 'good', floor: 'scriptorium', say: ['Drew a snail in the margin of an important scroll in the Scriptorium. Nobody has noticed. Yet.']},
  {key: 'scriptorium_blot', tone: 'bad', floor: 'scriptorium', say: ['Made a big blot on a scroll in the Scriptorium. Had to start the page again. All forty lines.']},
  {key: 'belfry_deaf', tone: 'meh', floor: 'belfry', say: ['Was standing too close when the bells rang in the Bell Tower. Everything sounds like soup now.']},
  {key: 'alchemy_fizz', tone: 'meh', floor: 'alchemy', say: ['Something in the Alchemy Lab fizzed over and turned my boots green. Green boots now. Fashion.']},
  {key: 'alchemy_win', tone: 'good', floor: 'alchemy', say: ['Mixed my first proper potion in the Alchemy Lab. It makes your hair smell of lemons.']},
  {key: 'dorm_pillow', tone: 'good', floor: 'dormitory', say: ['Huge pillow fight in the Dormitory. I won. (There are no winners. I won.)']},
  {key: 'dorm_snorer', tone: 'bad', floor: 'dormitory', say: ['Someone in the Dormitory snored like a goose all night. Slept with my hat over my ears.']},
  {key: 'menagerie_lick', tone: 'good', floor: 'menagerie', say: ['Something in the Menagerie licked my whole face. I think it likes me.']},
  {key: 'menagerie_escape_me', tone: 'bad', floor: 'menagerie', say: ['Left the Menagerie gate open. Spent all afternoon chasing a very happy lizard.']},
  {key: 'music_solo', tone: 'good', floor: 'music', milestone: 'Played a solo in the Music Room', say: ['Played a solo in the Music Room! Only got two notes wrong. Three.']},
  {key: 'music_wrong', tone: 'bad', floor: 'music', say: ['Practised the same tune all day in the Music Room. Still wrong. The harp sighed at me.']},
  {key: 'show_seen', cool: 5, tone: 'good', floor: 'music', memo: 'the show', say: ['Saw a puppet play about a heroic teapot in the Music Room. Wonderful!', 'Saw three minions doing a very serious dance in the Music Room. I did not understand it, but I clapped.',
    'Saw a harp concert in the Music Room that went on rather long. I am still humming it.', 'Saw a comedy about the Foreman in the Music Room. I cried laughing.']},
  // ---- minions
  {key: 'minion_hug', cool: 20, tone: 'good', say: ['A minion hugged my leg for no reason. Best part of the day.']},
  {key: 'minion_mess', tone: 'bad', say: ['The minions tidied my nook "helpfully". I cannot find anything now.']},
  {key: 'minion_name', tone: 'meh', say: ['A minion follows me around now. I call it Biscuit. It does not answer to Biscuit.']},
  {key: 'minion_song', tone: 'good', say: ['Heard the minions humming together in the stairwell. Strangely beautiful.']},
  // ---- the wizard
  {key: 'wizard_chat', cool: 20, tone: 'good', say: ['{wizard} stopped to ask how I was. I said "fine" in a very high voice.']},
  {key: 'wizard_errand', tone: 'meh', say: ['Ran an errand for {wizard}: fetch "the thing from the place". Took four tries.']},
  {key: 'wizard_hat', tone: 'meh', say: ['Saw {wizard}\'s hat without {wizard} in it. Very strange. It looked at me.']},
  {key: 'wizard_praise', tone: 'good', milestone: 'Praised by the wizard', say: ['{wizard} said I am "one to watch". I have been watching myself all day.']},
  // ---- feelings
  {key: 'homesick', tone: 'meh', say: ['A bit homesick today. {other} made me tea and let me talk about home for an hour. Better now.']},
  {key: 'grumpy', cool: 20, tone: 'bad', say: ['Grumpy all day for no reason. Apologised to the bricks.']},
  {key: 'joyful', cool: 20, tone: 'good', say: ['Woke up happy for no reason at all. Skipped down the stairs.']},
  {key: 'bored', cool: 20, tone: 'meh', say: ['Bored. Counted the cracks in the ceiling. There are 41. Possibly 42.']},
  {key: 'proud_moment', tone: 'good', say: ['Did something brave today: spoke up at the meeting. My voice wobbled, but I said it.']},
  {key: 'embarrassed', tone: 'bad', memo: 'the hiccup at supper', say: ['Hiccupped during {wizard}\'s supper speech. Very loudly. Twice.']},
];
