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
// no babies; apprentices never die). Hard times (serious illness, lasting injury, heartbreak, a lost
// pet, bad news from home) live in hearts.mjs and follow its rules. Refer to other apprentices by name only.

export * from './hearts.mjs';   // mingling, love, visits, letters, pets, hard times

// a cooldown for things that happen once in a life (a first spell, the Big Spell Test): 100 game years
export const ONCE = 36500;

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
    'unattended soup', 'crows who remember faces', 'sneezing in the Library', 'running out of ink', 'portraits with eyes that follow you',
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
  rooftop: ['combed the bristles of every broom in the Broom Loft', 'flew supplies up and down the tower from the Broom Loft', 'swept the Broom Loft, which the brooms found awkward', 'waved the brooms in to land on the Broom Loft balcony'],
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
  {key: 'crow_stare', tone: 'meh', memo: 'the crow', say: ['A crow watched me through the window for an hour. I gave it a peanut. We have an understanding.']},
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
  {key: 'hat_blown', tone: 'bad', memo: 'my hat blowing away', say: ['Wind took my hat right off the Broom Loft balcony. Watched it sail away over the marsh.'], next: ['hat_returned'], gap: [2, 4]},
  {key: 'hat_returned', tone: 'good', step: true, say: ['My hat came back! A farmer found it on a scarecrow and walked it over.', 'My hat came back on a goose. The goose kept the feather.']},
  {key: 'new_boots', tone: 'good', say: ['New boots! They squeak. Everyone knows where I am at all times now.']},
  {key: 'robe_rip', tone: 'bad', say: ['Tore my robe on a nail. Sewed it with the wrong colour thread. It is a feature now.']},
  {key: 'lost_spectacles', cool: 25, tone: 'meh', say: ['Lost my spectacles for an hour. They were on my head.', 'Spent the morning looking for my spectacles. Looked for them with my spectacles on.']},
  {key: 'spellbook_new', tone: 'good', cool: ONCE, milestone: 'Got their own spellbook', say: ['Got my very own spellbook! Mostly blank pages. Full of possibility.']},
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
  {key: 'spell_success', tone: 'good', cool: ONCE, milestone: 'Cast their first proper spell', say: ['Cast my first proper spell! A tiny flame on my fingertip. I named it Kevin.', 'My spell worked first time! Lit every candle in the room.']},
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
  {key: 'big_test', tone: 'good', cool: ONCE, milestone: 'Passed the Big Spell Test', say: ['Passed the Big Spell Test! I turned a teacup into a slightly different teacup.']},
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
  {key: 'forge_first_blade', tone: 'good', cool: ONCE, floor: 'forge', milestone: 'Forged their first blade', say: ['Helped forge my very first blade in the Forge! It is a bit bendy, but it is mine.']},
  {key: 'kitchen_bread', tone: 'good', floor: 'kitchen', say: ['My bread rose in the Kitchen! It rose so much it touched the ceiling.']},
  {key: 'kitchen_onion', tone: 'meh', floor: 'kitchen', say: ['Chopped onions in the Kitchen all morning. Cried the whole time. Not sad, just onions.']},
  {key: 'library_secret', tone: 'good', floor: 'library', memo: 'the secret door', say: ['Found a secret door in the Library behind the poetry section. It leads to more poetry.']},
  {key: 'library_overdue', tone: 'bad', floor: 'library', say: ['Got a stern note from the Library about a book overdue by three years. I have never seen it.']},
  {key: 'garden_giant', tone: 'good', floor: 'garden', say: ['Grew a radish in the Garden the size of my head. Everyone came to look.']},
  {key: 'garden_slugs', tone: 'bad', floor: 'garden', say: ['Slugs ate the lettuces in the Garden. Had a firm talk with them.']},
  {key: 'obs_star', tone: 'good', floor: 'observatory', say: ['Saw a shooting star from the Observatory. Made a wish. Not telling.']},
  {key: 'obs_cloudy', tone: 'meh', floor: 'observatory', say: ['Too cloudy to see anything from the Observatory. Drew stars on the window instead.']},
  {key: 'mirrors_lost', tone: 'meh', floor: 'mirrors', say: ['Got lost in the Hall of Mirrors. Had a nice chat with myself until someone came.']},
  {key: 'roof_kite', tone: 'good', floor: 'rooftop', say: ['Flew a kite off the Broom Loft balcony. It went so high it scared a cloud.']},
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

// ======================================================================= round two
// Shawn, Dec 18: twice as much of everything, crazes with fallout the whole island
// hears about, crazes and colds that now and then hop between towers, and a few
// long rivalries readers can follow for weeks.

events.push(
  // ---- creatures
  {key: 'toad_boot', tone: 'meh', say: ['A toad was living in my boot. I wore the other boot. We are both making do.']},
  {key: 'magpie_spoon', tone: 'meh', memo: 'the magpie', say: ['A magpie stole my spoon at breakfast. I ate porridge with a fork. It was a long breakfast.']},
  {key: 'duckling_parade', tone: 'good', say: ['Seven ducklings followed me across the courtyard. I have never felt so important.']},
  {key: 'worm_rescue', tone: 'good', say: ['Moved eleven worms off the path after the rain. They did not say thank you, but I could tell.']},
  {key: 'fox_stare', tone: 'meh', say: ['A fox watched me hang the washing. It seemed to have notes.']},
  {key: 'dog_visitor', tone: 'good', say: ['A big shaggy dog wandered up the stairs, sat on my feet and left. Best visit ever.']},
  {key: 'crow_council', tone: 'meh', say: ['The crows held some kind of meeting on the roof. I was not invited. I listened anyway.']},
  {key: 'beetle_army', tone: 'bad', say: ['Beetles got into the flour. Spent the afternoon sieving beetles out, one by one, very politely.']},
  {key: 'squirrel_war', tone: 'meh', say: ['The squirrel is back. It took a whole bread roll this time. We are no longer friends.']},
  {key: 'firefly_jar', tone: 'good', say: ['Caught a firefly in a jar, looked at it for an hour, then let it go. Felt wise and slightly sad.']},
  {key: 'swan_hiss', tone: 'bad', say: ['A swan hissed at me on the river path. I apologised to it. I do not know what for.']},
  {key: 'slug_slipper', tone: 'bad', say: ['Put my foot in my slipper. There was a slug in it. The rest of the day is a blur.']},
  // ---- belongings and kit
  {key: 'wand_polish', tone: 'good', say: ['Polished my wand until it gleamed. It sparked twice out of gratitude.']},
  {key: 'wand_jealous', tone: 'meh', say: ['Saw {other}\'s new wand. It has a crystal on the end. Mine has a knot. I love my knot. Mostly.']},
  {key: 'cloak_shrunk', tone: 'bad', memo: 'my shrunken cloak', say: ['Washed my cloak too hot. It is a short cloak now. A cape, really. I am a caped apprentice.']},
  {key: 'hat_swap', tone: 'meh', say: ['Picked up {other}\'s hat by mistake and wore it all morning. It suited me better, honestly.']},
  {key: 'new_quill', tone: 'good', say: ['Got a new quill. A real heron feather. My handwriting has improved out of respect.']},
  {key: 'boot_hole', tone: 'bad', say: ['Hole in my boot. Found every puddle in the tower. There are more puddles indoors than you would think.']},
  {key: 'lucky_pebble', tone: 'good', memo: 'the lucky pebble', say: ['Found a pebble with a perfect stripe round it. That is a lucky pebble. Everyone knows that.'], next: ['lucky_pebble_works'], gap: [2, 4]},
  {key: 'lucky_pebble_works', tone: 'good', step: true, say: ['The lucky pebble is working. I found a biscuit, a button and a nice view, all before lunch.']},
  {key: 'lost_diary', tone: 'bad', memo: 'my lost diary', say: ['Could not find my diary all day. Writing this on a napkin. If you are reading this, I found it.'], next: ['found_diary'], gap: [1, 2]},
  {key: 'found_diary', tone: 'good', step: true, say: ['Found my diary under the Dormitory stairs. I hope nobody read it. Someone underlined a bit.']},
  {key: 'spectacles_new', tone: 'good', say: ['New spectacles! Everything has edges now. Walls have texture. Who knew.']},
  {key: 'satchel_gift', tone: 'good', cool: ONCE, milestone: 'Got a proper satchel', say: ['Got a proper satchel with lots of pockets. I have put one thing in each pocket and forgotten which.']},
  {key: 'blanket_stolen', tone: 'meh', say: ['Woke up with no blanket. A minion had it. It looked so cosy I let it keep it.']},
  {key: 'umbrella_inside', tone: 'meh', say: ['Opened my umbrella indoors to dry it. Everyone gasped. Nothing happened. Or did it?']},
  // ---- other apprentices
  {key: 'help_hiccup', tone: 'good', say: ['Cured {other}\'s hiccups by jumping out of a cupboard. They screamed. Then they thanked me. Then they screamed again.']},
  {key: 'help_lost', tone: 'good', say: ['{other} got lost looking for the Bathhouse. I drew them a map. They got lost with the map. We went together.']},
  {key: 'help_fear', tone: 'good', say: ['Walked {other} past the thing they are scared of. Held their hand. Nobody needs to know.']},
  {key: 'help_spell', tone: 'good', say: ['Helped {other} get a spell right. Took eleven tries. On the twelfth the candle lit and we both cheered.']},
  {key: 'help_cooking', tone: 'meh', say: ['Helped {other} make soup. It is technically soup.']},
  {key: 'borrowed_back', tone: 'good', say: ['{other} gave back the book they borrowed in the summer. It smells of jam now. I like it better.']},
  {key: 'teased', tone: 'bad', say: ['{other} teased me about my hat all through lunch. It is a good hat. I am keeping the hat.']},
  {key: 'blamed', tone: 'bad', say: ['Got blamed for a broken teapot. It was not me. I know who it was. I am saying nothing. Yet.']},
  {key: 'cheered_up', tone: 'good', say: ['Felt low this morning. {other} did a silly dance in the corridor until I laughed. It worked.']},
  {key: 'inside_joke', tone: 'good', memo: 'the joke about the spoon', say: ['{other} and I have an inside joke now. It is about a spoon. You had to be there.']},
  {key: 'study_group', tone: 'meh', say: ['Study group in the Library. We studied for ten minutes and talked about ghosts for two hours.']},
  {key: 'story_night', tone: 'good', say: ['Story night by the fire. {other} told one about a haunted sock. Everyone checked their socks after.']},
  {key: 'nicknamed', tone: 'meh', say: ['Everyone calls me "Biscuits" now. I do not know how this started. I have to accept it.']},
  {key: 'got_letter_other', tone: 'meh', say: ['{other} got a love letter. It was not meant for them. The whole tower is trying to find out who it was for.']},
  {key: 'swap_chores', tone: 'good', say: ['Swapped chores with {other} for a day. Their job is worse. I will not be swapping again.']},
  {key: 'surprise_party_other', tone: 'good', say: ['Helped throw a surprise party for {other}. They were very surprised. They were also in the bath.']},
  {key: 'sweetheart_song', tone: 'good', needs: 'sweetheart', say: ['{sweetheart} sang me a song they wrote. It rhymed "heart" with "tart". I have never been happier.']},
  {key: 'sweetheart_jealous', tone: 'meh', needs: 'sweetheart', say: ['Saw {sweetheart} laughing with someone else. Felt silly for minding. Got a biscuit later, so it is fine.']},
  {key: 'sweetheart_walk_rain', tone: 'good', needs: 'sweetheart', say: ['Got caught in the rain with {sweetheart}. We did not run. We are both very wet and very pleased.']},
  {key: 'friend_fallout_small', tone: 'meh', needs: 'friend', say: ['{friend} forgot to save me a seat at supper. Did not mind. Minded a bit. Fine now.']},
  {key: 'friend_secret', tone: 'good', needs: 'friend', say: ['{friend} told me their biggest secret. I promised to take it to my grave. (Wizards live a long time, so that is fine.)']},
  {key: 'friend_gift', tone: 'good', needs: 'friend', say: ['{friend} gave me a tiny painted stone for no reason. It is on my windowsill, looking at me fondly.']},
  // ---- food
  {key: 'soup_hat', tone: 'bad', say: ['Dropped my hat in the soup. Wore it anyway. Smell like leeks now. Strong look.']},
  {key: 'pancake_flip', tone: 'good', say: ['Flipped a pancake and caught it! The second one is still on the ceiling.']},
  {key: 'honey_hands', tone: 'meh', say: ['Got honey on everything. Doors. Books. A minion. We are all sticky together now.']},
  {key: 'pie_mystery', tone: 'meh', say: ['Someone left a pie on my bed with a note saying "sorry". I do not know who or why. I ate it.']},
  {key: 'cheese_tasting', tone: 'good', say: ['Cheese tasting in the Kitchen. Tried nine cheeses. Have opinions about all of them.']},
  {key: 'too_much_cake', tone: 'meh', say: ['Ate too much cake. Lay on the floor of the corridor for a while. People stepped over me kindly.']},
  {key: 'tea_ruined', tone: 'bad', say: ['Someone made my tea with salt instead of sugar. I drank half before I noticed. Long day.']},
  {key: 'bread_shape', tone: 'good', say: ['My bread came out of the oven shaped like a duck. Nobody would eat it. It is too charming.']},
  {key: 'porridge_lumps', tone: 'meh', say: ['Porridge had lumps. Named the lumps. Ate them in order.']},
  // ---- magic
  {key: 'spell_sneeze', tone: 'bad', say: ['Sneezed mid-spell. Turned my eyebrows green. It is a strong look. It is not my look.']},
  {key: 'spell_bubbles', tone: 'meh', say: ['A washing spell went wrong and now everything I touch blows bubbles. Very festive.']},
  {key: 'spell_shrink', tone: 'meh', say: ['Shrank my own shoes by mistake. Walked on tiptoe all day. Got a lot taller in spirit.']},
  {key: 'spell_light', tone: 'good', say: ['Made a little light float over my bed. It hums. I have named it Bertram.']},
  {key: 'spell_echo', tone: 'meh', say: ['Tried a quiet spell. Made the room louder. Everything echoes. Everything. Echoes.']},
  {key: 'spell_bird', tone: 'good', say: ['Turned a paper bird real for a whole minute. It flew to the window and back. I will never forget it.']},
  {key: 'wand_backfire', tone: 'bad', say: ['Wand went off in my pocket. Hole in my robe, smell of burnt toffee, no other harm done.']},
  {key: 'potion_float', tone: 'meh', say: ['Drank a potion that was meant to help me sleep. Floated six inches above my bed all night. Slept fine.']},
  {key: 'charm_success', tone: 'good', cool: ONCE, milestone: 'Learned their first charm', say: ['Learned my first real charm: it makes a teacup stay warm. I have never been more useful.']},
  {key: 'spellbook_bite', tone: 'bad', say: ['My spellbook bit me. Only a little. I think I was holding it wrong.']},
  {key: 'conjured_wrong', tone: 'meh', say: ['Tried to conjure a minion. Got a very surprised hedgehog. Put it back where it came from.']},
  {key: 'glow_freckles', tone: 'meh', say: ['A glow charm got on my face. My freckles are shining. People keep using me as a night-light.']},
  // ---- chores and mishaps
  {key: 'bucket_stairs', tone: 'bad', say: ['Dropped a bucket of water at the top of the stairs. Watched it go all the way down. Every step. Every floor.']},
  {key: 'locked_out', tone: 'bad', say: ['Locked myself out of my nook. Slept in the linen cupboard. It was actually very nice.']},
  {key: 'cupboard_stuck', tone: 'meh', say: ['Got stuck in a cupboard for an hour. Found three lost spoons in there. Net positive.']},
  {key: 'ladder_wobble', tone: 'meh', say: ['Had to fix a lamp on a very wobbly ladder. Held my breath for twenty minutes.']},
  {key: 'mopped_twice', tone: 'meh', say: ['Mopped the corridor. Someone walked through it. Mopped it again. Someone walked through it. Gave up.']},
  {key: 'folded_well', tone: 'good', say: ['Folded every towel perfectly. Stacked them into a tower. Nobody noticed. I noticed.']},
  {key: 'window_clean', tone: 'good', say: ['Cleaned the big window. You can see the whole island now. Spotted a tower I had never seen before.']},
  {key: 'dust_sneeze', tone: 'meh', say: ['Dusted the attic. Sneezed forty times. Found a portrait of a very stern goose.']},
  {key: 'chimney_bird', tone: 'meh', say: ['A bird was in the chimney. Coaxed it out with a crumb trail. It took the crumbs and went back in.']},
  {key: 'record_chores', tone: 'good', say: ['Finished all my chores before lunch. A record. Spent the afternoon being smug.']},
  {key: 'forgot_chore', tone: 'bad', say: ['Forgot my chores completely. Remembered at supper. Did them by candlelight, in disgrace.']},
  {key: 'stairs_race', tone: 'good', say: ['Ran up all the stairs without stopping. Lay down at the top for a while. Still counts.']},
  // ---- small joys and troubles
  {key: 'perfect_nap', tone: 'good', say: ['Had the perfect nap. Sunbeam, blanket, no dreams. Woke up a new apprentice.']},
  {key: 'bad_sleep', tone: 'bad', say: ['Could not sleep. Counted sheep, then goats, then minions. Still awake at dawn.']},
  {key: 'stubbed_toe', tone: 'bad', say: ['Stubbed my toe on the same stair three times. That stair has it in for me.']},
  {key: 'good_hair', tone: 'good', say: ['Good hair day. Everyone noticed. Well, one person. Well, I noticed.']},
  {key: 'found_note_old', tone: 'meh', say: ['Found a note in an old book: "If you are reading this, have a nice day." I did, thanks.']},
  {key: 'sunbeam', tone: 'good', say: ['Found a warm sunbeam on the landing and sat in it like a cat. Highly recommend.']},
  {key: 'tired', tone: 'meh', say: ['Very tired. Yawned through supper. Fell asleep in my boots.']},
  {key: 'nostalgic', tone: 'meh', say: ['Smelled bread that reminded me of home. Stood in the corridor for a while just breathing.']},
  {key: 'new_word', tone: 'good', say: ['Learned the word "susurrus". It means whispery rustling. Whispered it all day.']},
  {key: 'rainbow_seen', tone: 'good', say: ['Saw a double rainbow from the window. Made two wishes. Greedy, but worth it.']},
  {key: 'wrong_room', tone: 'meh', say: ['Walked into the wrong room and said "good morning" to a broom cupboard. The broom did not reply.']},
  {key: 'stage_fright', tone: 'bad', say: ['Had to read aloud at supper. Voice went squeaky on the second line. Finished anyway. Brave, I think.']},
  {key: 'won_bet', tone: 'good', say: ['Bet {other} a biscuit that it would rain. It rained. Delicious, delicious victory.']},
  {key: 'lost_bet', tone: 'bad', say: ['Bet {other} a biscuit it would not rain. It rained. I am out a biscuit and very wet.']},
  // ---- outings
  {key: 'fair_day', tone: 'good', memo: 'the fair', say: ['Went to the fair in the village. Won a fish in a bag. The fish is called Doubt.']},
  {key: 'picnic', tone: 'good', say: ['Picnic on the hill with {other}. Ants came. We shared. Everyone had a nice time.']},
  {key: 'well_wish', tone: 'meh', say: ['Dropped a coin in the wishing well. Heard a tiny voice say "thanks". Not sure what to make of that.']},
  {key: 'mud_fall', tone: 'bad', say: ['Fell in the mud on the way back from the village. All of me. Even the hat.']},
  {key: 'berry_picking', tone: 'good', say: ['Went berry picking. Came back with half a basket and a very purple face.']},
  {key: 'hill_roll', tone: 'good', say: ['Rolled down the big hill. Did not mean to. Loved it. Rolled down again on purpose.']},
  // ---- floors
  {key: 'forge_hot', tone: 'meh', floor: 'forge', say: ['So hot in the Forge my eyebrows felt toasted. Drank a whole jug of water standing up.']},
  {key: 'forge_praise', tone: 'good', floor: 'forge', say: ['The Forge master said my blade had "a nice ring to it". I have been ringing it ever since.']},
  {key: 'kitchen_burn', tone: 'bad', floor: 'kitchen', say: ['Burnt the pudding in the Kitchen. The smoke spelled out a rude word. Coincidence, probably.']},
  {key: 'kitchen_taste', tone: 'good', floor: 'kitchen', say: ['Got to be official taster in the Kitchen. A demanding job. I took it very seriously. Four helpings.']},
  {key: 'library_whisper', tone: 'meh', floor: 'library', say: ['Heard whispering from the Library\'s back shelves. Nobody was there. The books like to chat, I think.']},
  {key: 'library_find', tone: 'good', floor: 'library', say: ['Found a book in the Library about my home town. It got everything wrong. I loved it.']},
  {key: 'garden_bloom', tone: 'good', floor: 'garden', say: ['The flower I planted in the Garden bloomed! It is orange and very proud of itself.']},
  {key: 'garden_mole', tone: 'meh', floor: 'garden', say: ['A mole dug up the Garden path. Had a polite word with the hill it left.']},
  {key: 'obs_planet', tone: 'good', floor: 'observatory', say: ['Saw the rings of a planet through the big telescope in the Observatory. Said "oh" out loud for a full minute.']},
  {key: 'obs_cold', tone: 'meh', floor: 'observatory', say: ['Freezing up in the Observatory tonight. Stargazed in three blankets and a tea cosy.']},
  {key: 'mirror_compliment', tone: 'good', floor: 'mirrors', say: ['A mirror in the Hall of Mirrors told me I looked nice today. Mirrors do not lie. (Do they?)']},
  {key: 'roof_view', tone: 'good', floor: 'rooftop', say: ['Watched the sunrise from the Broom Loft balcony. The whole island turned gold. Forgot to do my job for a bit.']},
  {key: 'roof_wind', tone: 'bad', floor: 'rooftop', say: ['Wind in the Broom Loft took my lunch. Watched my sandwich fly over three towers.']},
  {key: 'hall_big', tone: 'good', floor: 'hall', say: ['Helped conjure a minion the size of a dog in the Conjuring Hall! It is very fluffy and very confused.']},
  {key: 'workshop_spring', tone: 'meh', floor: 'workshop', say: ['A spring shot out of a gadget in the Workshop and is still missing. We hear it sometimes. Boing.']},
  {key: 'bath_song', tone: 'good', floor: 'bathhouse', say: ['Sang in the Bathhouse. The echo made me sound amazing. I may have a gift. (I have a Bathhouse.)']},
  {key: 'armory_shield', tone: 'good', floor: 'armory', say: ['Polished a shield in the Armory until I could see myself in it. Waved at myself. I waved back.']},
  {key: 'armory_clatter', tone: 'bad', floor: 'armory', say: ['Knocked over a whole rack in the Armory. The clatter went on for a full minute. Everyone came to look.']},
  {key: 'scriptorium_finish', tone: 'good', floor: 'scriptorium', milestone: 'Finished copying a whole book', say: ['Finished copying a whole book in the Scriptorium! My hand is a claw. A proud claw.']},
  {key: 'belfry_view', tone: 'good', floor: 'belfry', say: ['Sat up in the Bell Tower between rings and watched the world go by. Saw a cart full of geese.']},
  {key: 'belfry_late', tone: 'bad', floor: 'belfry', say: ['Rang the supper bell an hour late in the Bell Tower. Everyone was very hungry and very polite about it.']},
  {key: 'alchemy_colour', tone: 'good', floor: 'alchemy', say: ['Made a potion in the Alchemy Lab that changes colour when you sing to it. Sang to it all afternoon.']},
  {key: 'alchemy_smell', tone: 'bad', floor: 'alchemy', say: ['Something in the Alchemy Lab smells like old socks and will not stop. We opened every window.']},
  {key: 'dorm_whisper', tone: 'good', floor: 'dormitory', say: ['Whispered stories after lights out in the Dormitory. Somebody laughed so hard they fell out of bed.']},
  {key: 'menagerie_name', tone: 'good', floor: 'menagerie', say: ['Got to name the new creature in the Menagerie. Called it Duchess. It approves.']},
  {key: 'menagerie_bite', tone: 'meh', floor: 'menagerie', say: ['Something in the Menagerie nibbled my sleeve. Affectionately, I think. My sleeve is shorter now.']},
  {key: 'music_duet', tone: 'good', floor: 'music', say: ['Played a duet with {other} in the Music Room. We finished at the same time! Nearly.']},
  {key: 'music_lost_note', tone: 'meh', floor: 'music', say: ['Lost a note in the Music Room. Literally. It floated off the page. Still looking.']},
  // ---- minions and the wizard
  {key: 'minion_hat', tone: 'good', say: ['A minion made me a hat out of a leaf. It is too small and I am wearing it anyway.']},
  {key: 'minion_steal', tone: 'meh', say: ['A minion has been taking one sock a day from everyone. We found the nest. It is very cosy.']},
  {key: 'minion_dance', tone: 'good', say: ['Taught three minions a dance. They do it every time someone says "turnip". Chaos at supper.']},
  {key: 'minion_sulk', tone: 'meh', say: ['A minion is sulking in a corner. I do not know what I did. Left it a crumb, just in case.']},
  {key: 'wizard_snore', tone: 'meh', say: ['Heard {wizard} snoring through two floors. Like a gentle bear. Comforting, actually.']},
  {key: 'wizard_cross', tone: 'bad', say: ['{wizard} was cross with all of us today. Nobody knows why. We tiptoed. The minions tiptoed.']},
  {key: 'wizard_story', tone: 'good', say: ['{wizard} told us a story about their first spell. It involved a goose. There is always a goose.']},
  {key: 'wizard_gift', tone: 'good', milestone: 'Got a present from the wizard', say: ['{wizard} gave me a little brass compass. It points to the nearest biscuit. Best gift ever.']},
  // ---- feelings and bigger moments
  {key: 'brave_dark', tone: 'good', say: ['Went down to the cellar in the dark on my own. Came back up very fast, but I went.']},
  {key: 'missed_home', tone: 'meh', say: ['Missed home today. Wrote a long letter. Felt better halfway through.']},
  {key: 'laughed_tea', tone: 'good', say: ['Laughed so hard at supper that tea came out of my nose. Worth it.']},
  {key: 'worried', tone: 'meh', say: ['Worried about nothing in particular all day. Made a list of worries. They looked smaller on paper.']},
  {key: 'proud_of_other', tone: 'good', say: ['{other} did something brave today and I clapped the loudest. They pretended not to notice. They noticed.']},
  {key: 'first_snowman', tone: 'good', say: ['Built a snowman that looks a bit like {wizard}. We are calling it a coincidence.']},
  {key: 'birthday_mine', tone: 'good', cool: 365, milestone: 'Had a birthday in the tower', say: ['My birthday! The Kitchen made me a cake with my name spelled almost right.']},
);

happenings.push(
  {key: 'wrong_season', memo: 'the strange weather', say: ['It snowed inside the Library for an hour. Nobody can explain it. The books looked lovely.', 'Summer weather in the middle of winter for one afternoon. Everyone went outside in their nightclothes.']},
  {key: 'lost_dog', memo: 'the dog', say: ['A lost dog wandered in. It followed everyone around all day until its owner came. We miss it already.', 'A big friendly dog visited the whole tower floor by floor. Every floor agreed it was the best day.']},
  {key: 'door_moved', memo: 'the moving door', say: ['The front door was on the other side of the tower this morning. It moved back by lunch.', 'Someone\'s bedroom door opened onto the Garden today. Very confusing for the cabbages.']},
  {key: 'travelling_circus', memo: 'the circus', say: ['A travelling circus camped by the tower. A juggler taught us three tricks. We broke nine cups.', 'The circus came to town. Saw a man balance a goose on his head. The goose was very calm.']},
  {key: 'tax_goblin', memo: 'the tax goblin', say: ['A tax goblin came to count the windows. Then the doors. Then the spoons again. He left with a biscuit.']},
  {key: 'bell_lost', memo: 'the bell', say: ['The dinner bell went missing. Nobody knew when supper was. We ate whenever we felt like it. Chaos and joy.']},
  {key: 'paint_day', memo: 'painting day', say: ['Painting day! We repainted the corridor. It is now three different blues because nobody agreed.']},
  {key: 'everyone_late', memo: 'the late morning', say: ['The whole tower overslept. Even the minions. Even {wizard}. Breakfast was at lunchtime.']},
  {key: 'giant_pumpkin', memo: 'the giant pumpkin', say: ['A pumpkin the size of a cart rolled down the hill and stopped at our door. We have been eating soup for days.']},
  {key: 'smoke_signals', memo: 'the smoke signals', say: ['Another tower sent smoke signals all afternoon. We sent some back. Nobody knows what either side said.']},
  {key: 'tower_lean', memo: 'the lean', say: ['The tower leaned a little to the left overnight. Everything rolled to one side. It straightened up by supper.']},
  {key: 'carnival_night', memo: 'carnival night', say: ['Carnival night! Masks, music and a lot of pie. I danced with a minion. It led.']},
  {key: 'hiccup_spell', memo: 'the hiccup spell', say: ['A spell went wrong and the whole tower hiccupped at once, every hour, on the hour.']},
  {key: 'ghost_rumour', memo: 'the ghost', say: ['Everyone swears there is a ghost on the stairs. I think it is a curtain. A very convincing curtain.']},
  {key: 'auction', memo: 'the auction', say: ['{wizard} auctioned off old junk from the attic. I bought a lamp shaped like a fish. No regrets.']},
  {key: 'puppet_show', memo: 'the puppet show', say: ['A puppet show came to the courtyard. The dragon puppet fell apart halfway. Best part.']},
  {key: 'first_snow', memo: 'the first snow', say: ['First snow of the year! Everyone ran outside, even the ones who said they would not.']},
  {key: 'clean_water', memo: 'the well', say: ['The well water tasted of lemonade all day. Nobody complained. Nobody asked questions.']},
  {key: 'mail_mixup', memo: 'the mixed-up post', say: ['The post got mixed up with another tower\'s. I read a letter about someone\'s aunt\'s knees. Very gripping.']},
  {key: 'kitchen_strike', memo: 'the Kitchen strike', floor: 'kitchen', say: ['The Kitchen went on strike for one afternoon. We ate bread and jam and complained. Then said sorry.']},
  {key: 'forge_sing', memo: 'the singing anvil', floor: 'forge', say: ['An anvil in the Forge started singing when struck. Everyone came to hear it. It knows four songs.']},
  {key: 'garden_turnip', memo: 'the giant turnip', floor: 'garden', say: ['A turnip in the Garden grew to the size of a minion overnight. It has been given a name and a hat.']},
  {key: 'dorm_flood', memo: 'the pillow flood', floor: 'dormitory', say: ['Every pillow in the Dormitory burst at once. Feathers everywhere. We look like geese.']},
  {key: 'workshop_bang', memo: 'the Workshop gadget', floor: 'workshop', say: ['A gadget in the Workshop started walking around on its own. It got as far as the Kitchen and sat down.']},
);

ailments.push(
  {key: 'squeaks', name: 'the squeaks', days: [1, 2], catch: 20,
    start: ['Caught the squeaks. My voice comes out like a mouse. Everyone leans in to listen.'], mid: ['Still squeaky. A mouse answered me.'], end: ['Voice back to normal. The mouse seems disappointed.']},
  {key: 'blue_tongue', name: 'blue tongue', days: [1, 2], catch: 10,
    start: ['Woke up with a blue tongue. Harmless, apparently. Very alarming in the mirror.'], end: ['Tongue back to pink. I almost miss the blue.']},
  {key: 'floaty', name: 'the floaties', days: [1, 1], catch: 15,
    start: ['Had the floaties. Kept drifting a few inches off the floor. Someone tied a string to my boot.']},
  {key: 'sleepy_sickness', name: 'a bad case of the snoozes', days: [1, 2], catch: 18,
    start: ['Caught the snoozes. Fell asleep in my soup. And on the stairs. And mid-sentence.'], mid: ['Still snoozy. Napped in a cupboard.'], end: ['Fully awake again. Almost too awake.']},
  {key: 'itchy_ears', name: 'itchy ears', days: [1, 2], catch: 12,
    start: ['Itchy ears all day. Scratched them with a feather. It helped and also tickled.'], end: ['Ears are calm again. Peace.']},
  {key: 'rhymes', name: 'the rhymes', days: [1, 2], catch: 28,
    start: ['Caught the rhymes. Everything I say comes out in verse. It is worse than it sounds, of course.'], mid: ['Still rhyming. I tried to stop. It did not work. Back to the soup and back to work.'], end: ['The rhymes have gone. I can talk normally. Thank goodness.']},
  {key: 'static', name: 'the sparks', days: [1, 2], catch: 14,
    start: ['Caught the sparks. Every doorknob zaps me. My hair is standing straight up.'], end: ['No more sparks. Touched a doorknob with confidence.']},
  {key: 'hiccup_bubbles', name: 'bubble hiccups', days: [1, 2], catch: 22,
    start: ['Bubble hiccups! Every hiccup comes out as a soap bubble. Very pretty. Very embarrassing.'], end: ['Bubble hiccups gone. Popped the last one with ceremony.']},
);

fads.push(
  {key: 'cloud_spotting', name: 'cloud spotting', start: ['Joined the cloud spotting club. We lie on the roof and argue about shapes.'], doing: ['Spotted a cloud shaped like the Foreman. Nobody else could see it.'], over: ['Done with cloud spotting. They are just clouds, in the end.']},
  {key: 'knitting_circle', name: 'the knitting circle', start: ['Joined the knitting circle. Started a scarf. It is already longer than me.'], doing: ['Knitted until my fingers went numb. The scarf has reached the stairs.'], over: ['Left the knitting circle. The scarf will never be finished. It is art.']},
  {key: 'backwards_talk', name: 'talking backwards', start: ['Everyone is talking backwards. "Gninrom doog." It takes ages.'], doing: ['Asked for "daerb" at breakfast. Got bread. Progress.'], over: ['Talking forwards again. Relief.']},
  {key: 'conkers', name: 'conkers', start: ['Got into conkers. My conker is called The Destroyer. It has never won.'], doing: ['The Destroyer finally won a match! A small one.'], over: ['Retired The Destroyer. A legend in its own mind.']},
  {key: 'hat_decorating', name: 'hat decorating', start: ['Started decorating my hat. Added a feather, two buttons and a small bell.'], doing: ['Added a tiny flag to my hat. It is getting heavy.'], over: ['Took all the decorations off my hat. It sighed with relief.']},
  {key: 'ghost_stories', name: 'telling ghost stories', start: ['Everyone is telling ghost stories at bedtime. Slept with the candle on.'], doing: ['Told my best ghost story. Scared myself the most.'], over: ['No more ghost stories. I need my sleep back.']},
  {key: 'leaf_collecting', name: 'leaf collecting', start: ['Started collecting leaves. Pressed six in a book. Already competitive about it.'], doing: ['Found a red leaf with a hole shaped like a heart. Top of my collection.'], over: ['Gave my leaf collection to the Garden. Back where they belong.']},
  {key: 'silly_walks', name: 'silly walks', start: ['Started doing silly walks in the corridor. Everyone is doing it. Even the minions.'], doing: ['Invented a new silly walk. It involves a hop and a sigh.'], over: ['Walking normally again. My knees are grateful.']},
  {key: 'tea_tasting', name: 'fancy tea tasting', start: ['Became a tea snob overnight. Can taste "notes of rain" now.'], doing: ['Rated nine teas out of ten. Most got a seven.'], over: ['Back to ordinary tea. It tastes of tea. Fine.']},
  {key: 'minion_racing', name: 'minion racing', floor: 'hall', start: ['The Conjuring Hall has started minion racing. Mine runs in circles. I love it.'], doing: ['My minion came second. The one that won was going the wrong way.'], over: ['Stopped minion racing. The minions seemed relieved.']},
  {key: 'star_naming', name: 'naming stars', floor: 'observatory', start: ['The Observatory crew is naming stars after each other. I have a star now. It is quite small.'], doing: ['Named another star after the Kitchen cat.'], over: ['We have run out of names and stars. Mostly names.']},
);

// what a craze leads to, when a quarter of the tower is caught up in it: everyone in the
// tower writes about it (d), and the world Chronicle hears of it (c). {wizard} = the tower's wizard.
export const fallout = {
  goblins_teeth: [
    {c: 'Every apprentice in {wizard}\'s tower stayed up playing Goblin\'s Teeth. Nobody rang the morning bell, and the whole tower slept until noon.', d: 'Nobody rang the morning bell because of Goblin\'s Teeth. The whole tower slept till noon.'},
    {c: 'A game of Goblin\'s Teeth in {wizard}\'s tower got so heated the dice were confiscated and locked in the cellar. They have been heard rattling.', d: 'The Goblin\'s Teeth dice were locked in the cellar. You can hear them rattling at night.'},
    {c: 'The apprentices of {wizard}\'s tower bet their supper on Goblin\'s Teeth. The Kitchen made one enormous stew and gave it to whoever won.', d: 'We bet our suppers on Goblin\'s Teeth. One person won all the stew. They shared, eventually.'},
  ],
  whistling: [
    {c: 'Competitive whistling in {wizard}\'s tower got so loud that every dog for three miles came to the door.', d: 'Every dog on the island turned up at the door because of all the whistling. Lovely afternoon, actually.'},
    {c: 'A whistling contest in {wizard}\'s tower shattered a window. The winner has been asked to whistle more quietly in future.', d: 'Someone whistled so high a window cracked. The contest has new rules.'},
    {c: 'The apprentices of {wizard}\'s tower whistled so much the kettle stopped knowing when it had boiled.', d: 'The kettle is confused by all the whistling. Tea is late every time.'},
  ],
  poetry: [
    {c: 'The apprentices of {wizard}\'s tower wrote so much bad poetry that the Library has opened a new shelf for it, labelled "Sorry".', d: 'The Library opened a new shelf for our poems. It is labelled "Sorry".'},
    {c: 'A poetry reading in {wizard}\'s tower ran until dawn. Every poem was about turnips.', d: 'Poetry night went until dawn. Every single poem was about turnips. Some were very moving.'},
    {c: 'Bad poems were pinned to every wall in {wizard}\'s tower. Visitors report that the stairs now rhyme.', d: 'There are poems on every wall now. The stairs rhyme. Going up is "slow", going down is "go".'},
  ],
  backwards_hats: [
    {c: 'Every apprentice in {wizard}\'s tower wears their hat backwards. Three walked into the moat.', d: 'Three people walked into the moat because of the backwards hats. We fished them out.'},
    {c: '{wizard} was seen wearing a hat backwards. The craze is now official in that tower.', d: 'Even {wizard} wore their hat backwards today. It is official now.'},
  ],
  tiny_sandwiches: [
    {c: 'The apprentices of {wizard}\'s tower made a thousand extremely small sandwiches. The pigeons ate well.', d: 'We made a thousand tiny sandwiches. The pigeons had a feast. We are still hungry.'},
    {c: 'The Kitchen of {wizard}\'s tower ran out of bread, crumb by crumb, making extremely small sandwiches.', d: 'The Kitchen ran out of bread one crumb at a time. Tiny sandwiches are over now, sort of.'},
    {c: 'A sandwich in {wizard}\'s tower was made so small it was lost forever. A search is ongoing.', d: 'Someone made a sandwich so small it is lost. We are all looking for it.'},
  ],
  the_wobble: [
    {c: 'So many apprentices in {wizard}\'s tower did the Wobble at once that the tower itself began to wobble. It has since settled.', d: 'So many of us did the Wobble at once that the whole tower wobbled. Then it stopped. Mostly.'},
    {c: 'A Wobble contest in {wizard}\'s tower went on until the floorboards gave up. The new boards are sturdier.', d: 'The floorboards gave up during the Wobble contest. We are getting new ones.'},
  ],
  pebble_trading: [
    {c: 'Pebble trading in {wizard}\'s tower got out of hand. The courtyard has been dug up in the search for rare stones.', d: 'Someone dug up the courtyard looking for rare pebbles. It looks like the moon out there.'},
    {c: 'A single striped pebble sold in {wizard}\'s tower for eleven biscuits and a hat. Economists are baffled.', d: 'A striped pebble sold for eleven biscuits and a hat. The market has gone mad.'},
    {c: 'The apprentices of {wizard}\'s tower traded pebbles until every pocket in the tower sagged. Several robes have torn.', d: 'Every pocket in the tower is full of pebbles. Robes are tearing. We clink when we walk.'},
  ],
  naming_minions: [
    {c: 'Every minion in {wizard}\'s tower now has a name, and most of them are Gerald. Roll call takes all morning.', d: 'Roll call took all morning because nearly every minion is called Gerald.'},
    {c: 'The minions of {wizard}\'s tower, having been named, now refuse to work without being called by name.', d: 'The minions will not work unless you use their names. Nobody remembers the names.'},
  ],
  paper_birds: [
    {c: 'The apprentices of {wizard}\'s tower folded so many paper birds that a flock of them escaped out of the window and was seen over the marsh.', d: 'A flock of our paper birds blew out of the window. Someone saw them over the marsh.'},
    {c: '{wizard}\'s tower ran out of paper making birds. The Scriptorium is furious.', d: 'We used up all the paper on birds. The Scriptorium is not speaking to us.'},
  ],
  staring_contests: [
    {c: 'A staring contest in {wizard}\'s tower lasted so long that both apprentices fell asleep with their eyes open.', d: 'The big staring contest ended with both of them asleep with their eyes open. Draw.'},
    {c: 'The apprentices of {wizard}\'s tower stared at each other so much that nobody noticed the soup boil over.', d: 'Everyone was staring at each other and the soup boiled over. Supper was crusty.'},
  ],
  humming_choir: [
    {c: 'The corridor humming choir of {wizard}\'s tower hummed so low that the windows buzzed for a day.', d: 'The humming choir made every window buzz. My teeth buzzed too.'},
    {c: 'A humming choir in {wizard}\'s tower was mistaken for a swarm of bees. The beekeepers came round.', d: 'The beekeepers came round because they thought our humming was bees. We gave them tea.'},
  ],
  moustaches: [
    {c: 'Every face in {wizard}\'s tower now wears a drawn-on moustache. The tower portrait has been redone.', d: 'We all had moustaches for the tower portrait. It will hang forever.'},
    {c: 'The apprentices of {wizard}\'s tower used up every stick of charcoal on moustaches. The Forge had to borrow from a neighbour.', d: 'We used up all the charcoal on moustaches. The Forge had to borrow some.'},
  ],
  snail_racing: [
    {c: 'A snail race in {wizard}\'s tower took nine hours. The crowd stayed for all of it.', d: 'The big snail race took nine hours. Everyone stayed. It was gripping.'},
    {c: 'The snails of {wizard}\'s tower escaped their track and are now in the Garden, being cheered on by the cabbages.', d: 'The racing snails escaped into the Garden. We can still hear the cabbages cheering.'},
  ],
  riddles: [
    {c: 'The apprentices of {wizard}\'s tower got stuck on one riddle and nobody did any work for a day.', d: 'One riddle stopped the whole tower for a day. Nobody solved it. We are still thinking.'},
    {c: 'A riddle from {wizard}\'s tower has spread to the village. Nobody there can solve it either.', d: 'Our best riddle has reached the village. They cannot solve it either. We are very proud.'},
  ],
  forge_anvils: [
    {c: 'The anvils of {wizard}\'s Forge, now all named, are said to sulk when struck too hard.', d: 'The named anvils in the Forge are sulking. You have to say please now.'},
    {c: 'A naming ceremony for an anvil in {wizard}\'s tower drew a crowd. There was cake.', d: 'There was a naming ceremony for the new anvil. Cake was served. The anvil is called Gwen.'},
  ],
  kitchen_choir: [
    {c: 'The potato peeling song of {wizard}\'s tower has reached the village. The miller cannot stop singing it.', d: 'The potato song has reached the village. The miller sings it now. All nine verses.'},
    {c: 'Peeling so many potatoes to a song, the Kitchen of {wizard}\'s tower has potatoes for a year.', d: 'We peeled so many potatoes to the song that we have potatoes for a year.'},
  ],
  library_whispers: [
    {c: 'Rhyming whispers in {wizard}\'s Library got so complicated that nobody has found a book in a week.', d: 'Nobody can find a book because asking takes too long in rhyme. The Library is very quiet.'},
  ],
  bell_tunes: [
    {c: 'The bells of {wizard}\'s tower played a jig at midnight. Three towers danced in their nightclothes.', d: 'The bells played a jig at midnight. Everyone danced in their nightclothes.'},
    {c: 'Nobody in {wizard}\'s tower knows the real time any more, because the bells only play tunes now.', d: 'The bells only play tunes now, so nobody knows what time it is. We eat when the jig plays.'},
  ],
  cloud_spotting: [
    {c: 'Cloud spotters lay on the roof of {wizard}\'s tower so long that one of them got a sunburn in winter.', d: 'Someone got sunburned in winter from cloud spotting. Impressive, really.'},
    {c: 'The cloud spotters of {wizard}\'s tower named a cloud. It has since been seen over three other towers, and they claim it too.', d: 'The cloud we named has floated over to other towers. They say it is theirs now. It is not.'},
  ],
  knitting_circle: [
    {c: 'The knitting circle of {wizard}\'s tower knitted a scarf long enough to wrap the whole tower twice.', d: 'The knitting circle wrapped the whole tower in one scarf. It is very cosy in here now.'},
    {c: 'All the wool for three villages around was bought by {wizard}\'s knitting circle. The sheep are nervous.', d: 'We have bought all the wool in three villages. The sheep look worried.'},
  ],
  backwards_talk: [
    {c: 'A delivery to {wizard}\'s tower went wrong because the order was written backwards. They received forty "selkcip".', d: 'Our order was written backwards. We got forty pickles. Or "selkcip". Either way, pickles.'},
    {c: '{wizard} spent a day unable to understand a word their apprentices said, owing to a craze for talking backwards.', d: '{wizard} could not understand any of us today. We were talking backwards. They talked backwards back.'},
  ],
  conkers: [
    {c: 'A conker from {wizard}\'s tower has won forty matches. It is kept on a velvet cushion.', d: 'The champion conker is kept on a velvet cushion now. We take turns guarding it.'},
    {c: 'Every horse chestnut tree near {wizard}\'s tower has been stripped bare by conker hunters.', d: 'We have picked every conker off every tree for a mile. The squirrels are furious.'},
  ],
  hat_decorating: [
    {c: 'Hats in {wizard}\'s tower are now so decorated that several will not fit through doors.', d: 'Some hats are so decorated they will not go through doors. Their owners stay in one room now.'},
    {c: 'A hat parade was held in {wizard}\'s tower. The winning hat had a small working fountain.', d: 'Hat parade! The winning hat had a little fountain on it. I came fourth with my bell.'},
  ],
  ghost_stories: [
    {c: 'The apprentices of {wizard}\'s tower told so many ghost stories that nobody will go to the cellar. The jam is running low.', d: 'Nobody will go to the cellar after all the ghost stories. We are running out of jam.'},
    {c: 'A ghost story from {wizard}\'s tower got so good that the actual ghost came to listen. It asked for more.', d: 'A real ghost came to listen to our ghost stories. It asked for an encore. We think.'},
  ],
  leaf_collecting: [
    {c: 'The leaf collectors of {wizard}\'s tower stripped the Garden bare. The trees are said to feel exposed.', d: 'We collected so many leaves the trees look embarrassed. Sorry, trees.'},
  ],
  silly_walks: [
    {c: 'Visitors to {wizard}\'s tower report that nobody there walks normally any more. Deliveries take twice as long.', d: 'Nobody walks normally in the tower any more. The post took an hour to get upstairs.'},
    {c: 'The Goblin Auditors visited {wizard}\'s tower during the silly walk craze and left with notes we will never see.', d: 'The Goblin Auditors came while we were doing silly walks. They wrote a lot down.'},
  ],
  tea_tasting: [
    {c: 'The apprentices of {wizard}\'s tower have become so particular about tea that the Kitchen now offers forty kinds.', d: 'The Kitchen offers forty kinds of tea now. Choosing takes all of breakfast.'},
    {c: 'A tea tasting in {wizard}\'s tower ended with everyone wide awake until dawn, discussing notes of rain.', d: 'Too much tea tasting. Nobody slept. We discussed the notes of rain until sunrise.'},
  ],
  minion_racing: [
    {c: 'A minion race in {wizard}\'s tower went out of the front door and down the hill. Most minions have come back.', d: 'The minion race went out of the door and down the hill. Most of them came back.'},
  ],
  star_naming: [
    {c: 'The Observatory of {wizard}\'s tower has named so many stars that the star charts are now mostly apprentices\' names.', d: 'The star charts are mostly our names now. Mine is near a nice bright one.'},
  ],
};

feuds.causes.push(
  {key: 'blanket', cause: 'who stole the good blanket'}, {key: 'singing', cause: 'singing in the corridor at dawn'},
  {key: 'candle', cause: 'a candle left burning all night'}, {key: 'minion', cause: 'whose minion it really was'},
  {key: 'diary', cause: 'a diary that was "only glanced at"'}, {key: 'boots', cause: 'muddy boots on a clean floor'},
  {key: 'joke2', cause: 'a joke about someone\'s eyebrows'}, {key: 'pie', cause: 'the last slice of pie'},
  {key: 'laundry', cause: 'a red sock in the white wash'}, {key: 'whistle', cause: 'whistling the same four notes'},
  {key: 'scroll', cause: 'a smudged scroll', floor: 'scriptorium'}, {key: 'bell', cause: 'who rang the bell wrong', floor: 'belfry'},
  {key: 'bed', cause: 'the bed by the window', floor: 'dormitory'}, {key: 'telescope', cause: 'hogging the telescope', floor: 'observatory'},
);

// a craze or a cold that came from another tower
export const visitor = {
  caught: ['Caught {ailment} from {other}, an apprentice visiting from {tower}\'s tower. Lovely person. Terrible germs.',
    'An apprentice from {tower}\'s tower came by with {ailment}. Now I have {ailment}. Hospitality.'],
  fad: ['{other} from {tower}\'s tower showed us {fad}. Now we are all at it.',
    'Picked up {fad} from {other}, who was visiting from {tower}\'s tower.'],
};

// long rivalries: a few squabbles never quite end, and come back for weeks.
// Each episode has the instigator's side (a) and the other side (b); {other} is the rival.
export const rivalry = {
  start: ['Did not make up with {other}. Fine. This is a rivalry now.', '{other} and I have decided not to forgive each other. It is a rivalry. We shook on it.'],
  episodes: [
    {key: 'r_salt', a: ['Swapped {other}\'s sugar for salt. Revenge is sweet. Well, salty.'], b: ['Someone swapped my sugar for salt. I know it was {other}. I KNOW.']},
    {key: 'r_cake', a: ['Beat {other} in the cake contest. They said my cake was "dense". It was dense with victory.'], b: ['Lost the cake contest to {other}. Their cake was dense. Everyone could see that.']},
    {key: 'r_race', a: ['Raced {other} up the stairs and won by a step. A single, glorious step.'], b: ['{other} beat me up the stairs by one step. They pushed off the banister. Cheating.']},
    {key: 'r_seat', a: ['Took {other}\'s favourite seat by the fire. Sat there all evening, very comfortable.'], b: ['{other} sat in my seat by the fire all evening. On purpose. I sat on the floor, with dignity.']},
    {key: 'r_hat', a: ['Hid {other}\'s hat on top of the weathervane. Very hard to get up there. Worth it.'], b: ['My hat was on the weathervane this morning. {other} pretended to be surprised. Badly.']},
    {key: 'r_compliment', a: ['Complimented {other} so politely that they could not tell if I meant it. I did not.'], b: ['{other} said my hair looked "brave". I have been thinking about it all day.']},
    {key: 'r_spell', a: ['Out-spelled {other} in front of {wizard}. My candle lit first. Theirs fizzled.'], b: ['{other} lit their candle before mine in front of {wizard}. My wand was damp. Obviously.']},
    {key: 'r_frog', a: ['Put a frog in {other}\'s slipper. The scream was heard on every floor.'], b: ['A frog in my slipper. A FROG. {other} will pay for this, slowly.']},
    {key: 'r_singing', a: ['Sang louder than {other} at supper. They tried to keep up. They could not.'], b: ['{other} sang over me at supper again. I was clearly on key. They were clearly loud.']},
    {key: 'r_chores', a: ['Finished my chores before {other}. Made sure they saw me relaxing.'], b: ['{other} finished first and then lay about looking smug. Smug is not a chore.']},
    {key: 'r_gossip', a: ['Told everyone {other} snores like a goose. It is true. It is also funny.'], b: ['{other} told everyone I snore. I do not. I breathe enthusiastically.']},
    {key: 'r_cards', a: ['Beat {other} at cards five times in a row. They demanded to check the deck. The deck was fine.'], b: ['Lost to {other} at cards five times. I am sure the deck was marked. I could not prove it.']},
    {key: 'r_truce_fail', a: ['Offered {other} half a biscuit as a peace offering. Ate the half myself when they hesitated.'], b: ['{other} offered me half a biscuit, then ate it. Peace is not possible.']},
    {key: 'r_mud', a: ['Accidentally splashed {other} with a puddle. Mostly accidentally.'], b: ['{other} splashed me with a puddle. "Accidentally." My robe disagrees.']},
    {key: 'r_wizard', a: ['{wizard} praised my work in front of {other}. I did not gloat. Much.'], b: ['{wizard} praised {other} in front of me. I clapped politely through my teeth.']},
    {key: 'r_help', a: ['Helped {other} when they dropped their books. Do not read anything into it.'], b: ['{other} helped me pick up my books. Very suspicious. What are they planning?']},
  ],
  truce: {a: ['After all this time, {other} and I called a truce. Shook hands. Then had cake. I think we might be friends.'],
    b: ['{other} came to make peace today. I said yes before I could think about it. Strange to not be cross.']},
};

// Shawn wants "quite a few" kinds of fallout per craze: every craze gets at least four
const moreFallout = {
  goblins_teeth: [
    {c: 'In {wizard}\'s tower, a lost game of Goblin\'s Teeth means sweeping the stairs. The stairs have never been cleaner, and nobody has won twice.', d: 'Whoever loses at Goblin\'s Teeth sweeps the stairs. I lost. The stairs are spotless. I am tired.'},
  ],
  whistling: [
    {c: 'The geese near {wizard}\'s tower have learned the apprentices\' whistling tunes and now whistle them back at dawn.', d: 'The geese whistle our tunes back at us at dawn now. Slightly out of key. Very smug about it.'},
  ],
  poetry: [
    {c: 'A shopping list from {wizard}\'s tower arrived at the market written as a sonnet. The grocer sent back a limerick and the wrong cheese.', d: 'Our shopping list went out as a sonnet. We got a limerick back and the wrong cheese.'},
  ],
  backwards_hats: [
    {c: 'The hat pegs of {wizard}\'s tower have been turned around to match the backwards hats. Now nobody can find their coat.', d: 'Someone turned all the hat pegs around to match. Now the coats hang facing the wall and nobody can find theirs.'},
    {c: 'A visiting wizard to {wizard}\'s tower thought everyone was walking away from them and left in a huff.', d: 'A visitor thought we were all walking away from them, because of the hats. They left in a huff. We waved. Backwards.'},
  ],
  tiny_sandwiches: [
    {c: 'A mouse in {wizard}\'s tower has been eating the tiny sandwiches and is now, by all accounts, enormous.', d: 'The mouse in the pantry has eaten so many tiny sandwiches that it is now a large mouse. Very polite, though.'},
  ],
  the_wobble: [
    {c: 'The Wobble has spread from {wizard}\'s tower to the cart that carries its post. Letters arrive shaken but cheerful.', d: 'The post cart does the Wobble now too. Our letters arrive all shook up.'},
    {c: 'Every jar of jam in {wizard}\'s tower has set at an angle from all the Wobbling.', d: 'All the jam set sideways from the Wobble. You have to tilt the jar to spread it. Fine by me.'},
  ],
  pebble_trading: [
    {c: 'The pebble market of {wizard}\'s tower crashed overnight when someone found a whole beach of striped pebbles.', d: 'Someone found a beach full of striped pebbles. My collection is worth nothing now. Gutted.'},
  ],
  naming_minions: [
    {c: 'One minion in {wizard}\'s tower has been given eleven names by eleven apprentices and now answers to none of them.', d: 'The minion by the stairs has eleven names now and answers to none. We call it "Oi". It answers to that.'},
    {c: 'The apprentices of {wizard}\'s tower held a naming ceremony for the minions that went on so long the minions fell asleep.', d: 'The minion naming ceremony went so long that the minions fell asleep in a heap. Cutest thing I have ever seen.'},
  ],
  paper_birds: [
    {c: 'A paper bird from {wizard}\'s tower flew into the next valley carrying a shopping list. The goods arrived the next day.', d: 'One of our paper birds flew off with the shopping list. The shopping turned up the next day. We are trying it again.'},
    {c: 'So many paper birds hang from the ceilings of {wizard}\'s tower that the tall apprentices now walk bent over.', d: 'There are so many paper birds on the ceiling that the tall ones walk bent double. I am short. I am thriving.'},
  ],
  staring_contests: [
    {c: 'A staring contest in {wizard}\'s tower was won by a portrait on the wall. The portrait has been very smug since.', d: 'The staring champion of the tower is now a painting. It did not blink once. It will not stop gloating.'},
    {c: 'Nobody in {wizard}\'s tower blinked for a whole lunch. The cook thought the bread was bad and threw it out.', d: 'Nobody blinked all through lunch. The cook thought we hated the bread and threw it out. We loved the bread.'},
  ],
  humming_choir: [
    {c: 'A humming choir in {wizard}\'s tower was mistaken for a swarm of bees. The beekeepers came round.', d: 'The beekeepers came round because of our humming. They stayed for tea and joined in.'},
    {c: 'The pots and pans of {wizard}\'s tower have started humming along with the apprentices and will not stop.', d: 'The pans in the Kitchen hum along with us now. Even after we stop. Spooky but in tune.'},
  ],
  moustaches: [
    {c: 'The apprentices of {wizard}\'s tower used up every stick of charcoal on moustaches. The Forge had to borrow from a neighbour.', d: 'We used up all the charcoal drawing moustaches. The Forge had to borrow some. Worth it.'},
    {c: 'The portraits of {wizard}\'s tower all have drawn-on moustaches now. Several of them suit it.', d: 'Someone drew moustaches on every portrait in the tower. Great-Aunt Wizard Pell looks fantastic.'},
  ],
  snail_racing: [
    {c: 'A snail race in {wizard}\'s tower took nine hours. The crowd stayed for all of it.', d: 'The snail race took nine hours. We stayed for the whole thing. The finish was very tense.'},
    {c: 'The champion racing snail of {wizard}\'s tower has retired to a velvet cushion and receives visitors.', d: 'The champion snail has retired to a cushion. You have to bow when you visit. I bowed.'},
  ],
  riddles: [
    {c: 'The apprentices of {wizard}\'s tower got stuck on one riddle and nobody did any work for a day.', d: 'One riddle stopped the whole tower for a day. Nobody got it. The answer was "a chair".'},
    {c: 'The front door of {wizard}\'s tower now asks a riddle before it opens. The postman has stopped coming.', d: 'Someone taught the front door to ask a riddle. The postman gave up. We get no letters now.'},
  ],
  forge_anvils: [
    {c: 'The anvil music from {wizard}\'s tower can be heard three valleys away. The cows there now walk in time.', d: 'The anvil music is so loud the cows three valleys over walk in time to it, apparently.'},
    {c: 'Every horseshoe made in {wizard}\'s tower this week is slightly musical. The horses are delighted.', d: 'All the horseshoes we made ring a little note when they land. The horses keep tap dancing.'},
  ],
  kitchen_choir: [
    {c: 'The Kitchen choir of {wizard}\'s tower sang the porridge too long, and it set like cement. It is now a step.', d: 'We sang over the porridge so long it set solid. It is a step by the back door now. Good step.'},
    {c: 'Every meal in {wizard}\'s tower now comes with a song, and dinner takes three hours.', d: 'Every course comes with its own song now. Dinner took three hours. I fell asleep by pudding.'},
  ],
  library_whispers: [
    {c: 'The apprentices of {wizard}\'s tower whisper so much in the Library that the books have started whispering back.', d: 'The books in the Library whisper back now. Mostly gossip about other books.'},
    {c: 'Nobody in {wizard}\'s tower speaks above a whisper any more. A delivery of forty pies was ordered by mistake.', d: 'Everyone whispers now, and an order for "four pies" came out as forty. We are eating pie for a week.'},
    {c: 'The tower of {wizard} has gone so quiet with whispering that a family of crows has moved in to enjoy it.', d: 'It is so quiet with all the whispering that crows moved in. They glare if you sneeze.'},
  ],
  bell_tunes: [
    {c: 'The bell of {wizard}\'s tower has been rung in so many tunes that it now plays one by itself at midnight.', d: 'The bell played a tune all by itself at midnight. We all pretended to be asleep.'},
    {c: 'The villagers near {wizard}\'s tower can no longer tell the time, because the bell only plays jigs now.', d: 'The village can\'t tell the time any more because the bell only does jigs. They are dancing a lot, though.'},
  ],
  cloud_spotting: [
    {c: 'Cloud spotters lay on the roof of {wizard}\'s tower so long that one of them got a sunburn in winter.', d: 'Someone got a sunburn from cloud spotting on the roof. In winter. Impressive, really.'},
    {c: 'The apprentices of {wizard}\'s tower have named every cloud for a mile. The clouds have not been told.', d: 'We have named every cloud for a mile around. The big one over the marsh is Bernard.'},
  ],
  knitting_circle: [
    {c: 'The knitting circle of {wizard}\'s tower knitted a scarf long enough to wrap the whole tower twice.', d: 'The scarf goes round the whole tower twice now. It is surprisingly cosy inside.'},
    {c: 'There is no wool left in {wizard}\'s tower. Two apprentices have been caught unravelling the curtains.', d: 'We ran out of wool. Someone started on the curtains. The Common Room is very bright now.'},
  ],
  backwards_talk: [
    {c: 'A delivery to {wizard}\'s tower went wrong because the order was written backwards. They received forty "selkcip".', d: 'Our order went out backwards. We got forty jars of something called "selkcip". They are pickles.'},
    {c: 'The talking raven of {wizard}\'s tower now only speaks backwards and refuses to change back.', d: 'The raven picked up backwards talk. It says "olleh" to everyone and looks very pleased.'},
  ],
  conkers: [
    {c: 'Every horse chestnut tree near {wizard}\'s tower has been stripped bare by conker hunters.', d: 'There is not a conker left on any tree for miles. We got every one.'},
    {c: 'A conker from {wizard}\'s tower, soaked in a secret potion, is now harder than the anvil. The Forge would like it back.', d: 'Someone soaked a conker in a potion and now it\'s harder than the anvil. It broke the anvil. The Forge is upset.'},
  ],
  hat_decorating: [
    {c: 'Hats in {wizard}\'s tower are now so decorated that several will not fit through doors.', d: 'Several hats in the tower no longer fit through doors. We are building a hat door.'},
    {c: 'A hat parade was held in {wizard}\'s tower. The winning hat had a small working fountain.', d: 'The hat parade winner had a fountain on top. It worked! Mine had a spoon on it.'},
  ],
  ghost_stories: [
    {c: 'The apprentices of {wizard}\'s tower told so many ghost stories that nobody will go to the cellar. The jam is running low.', d: 'Nobody will go to the cellar after the ghost stories. We are running out of jam.'},
    {c: 'The ghost of {wizard}\'s tower, if there is one, has complained that the stories about it are inaccurate.', d: 'A note appeared on the stairs: "That is NOT what I sound like. - the ghost". Everyone screamed, then fact-checked.'},
  ],
  leaf_collecting: [
    {c: 'The leaf collectors of {wizard}\'s tower stripped the Garden bare. The trees are said to feel exposed.', d: 'We collected every leaf in the Garden. The trees look embarrassed.'},
    {c: 'The leaf collection of {wizard}\'s tower is now so large it has its own room, and its own smell.', d: 'The leaf collection has its own room now. It smells like autumn and a bit like socks.'},
    {c: 'The apprentices of {wizard}\'s tower pressed so many leaves in the Library books that the books will no longer close.', d: 'Every book in the Library has a leaf in it now. None of them shut. The Librarian is beside themselves.'},
  ],
  silly_walks: [
    {c: 'Visitors to {wizard}\'s tower report that nobody there walks normally any more. Deliveries take twice as long.', d: 'Nobody walks normally any more. Getting lunch takes twice as long. Worth it.'},
    {c: 'The minions of {wizard}\'s tower have copied the silly walks, and now the whole tower goes about like a parade.', d: 'The minions copy our silly walks now. The whole tower looks like a parade.'},
  ],
  tea_tasting: [
    {c: 'The apprentices of {wizard}\'s tower tasted so many teas that they are now awake at all hours, and very polite about it.', d: 'Too much tea tasting. Nobody slept. Everyone kept saying "after you" at three in the morning.'},
    {c: 'Every cup in {wizard}\'s tower now has a tasting note pinned to it. Some of the notes are longer than the tea.', d: 'All the cups have tasting notes on them now. Mine says "hints of hay and regret".'},
  ],
  minion_racing: [
    {c: 'A minion race round {wizard}\'s tower ended with three minions stuck in the chimney. They have been coaxed out with crumbs.', d: 'Three minions raced up the chimney and got stuck. We coaxed them out with crumbs. Sooty but proud.'},
    {c: 'The minions of {wizard}\'s tower have got so fast from racing that they finish their chores before anyone asks.', d: 'The minions are so fast from all the racing that the chores were done before breakfast. Strange day.'},
    {c: 'Bets on the minion races in {wizard}\'s tower have used up every button in the place. Robes are held on with string.', d: 'Everyone bet their buttons on minion races. Robes are held on with string now. Mind the draughts.'},
  ],
  star_naming: [
    {c: 'The apprentices of {wizard}\'s tower have named every star they can see, and are now arguing over the faint ones.', d: 'All the bright stars have names now. Huge argument over a faint one. I called it Pudding.'},
    {c: 'A map of the stars made in {wizard}\'s tower has so many names on it that it is mostly ink.', d: 'Our star map is mostly ink now. You can\'t see the stars for the names.'},
    {c: 'So many apprentices of {wizard}\'s tower stayed on the roof naming stars that the roof sagged. It has been propped up.', d: 'Too many of us on the roof naming stars. It sagged. It has a pole under it now.'},
  ],
};
for (const [k, v] of Object.entries(moreFallout)){
  for (const f of v) if (!fallout[k].some(x => x.c === f.c)) fallout[k].push(f);
}
const evenMoreFallout = {
  humming_choir: [{c: 'The humming in {wizard}\'s tower has gone on so long that the walls now hum on their own when it rains.', d: 'The walls hum by themselves when it rains now. We hum back. It seems polite.'}],
  moustaches: [{c: 'A moustache contest in {wizard}\'s tower was won by a minion wearing a borrowed broom head.', d: 'A minion won the moustache contest with a broom head. Nobody could argue. It was magnificent.'}],
  snail_racing: [{c: 'The snail racers of {wizard}\'s tower have built a tiny grandstand. The snails seem to prefer it to racing.', d: 'We built the snails a grandstand. Now they just sit in it and watch us. The tables have turned.'}],
  riddles: [{c: 'The cook of {wizard}\'s tower now answers every question with a riddle. Nobody has had pudding in a week.', d: 'The cook only answers in riddles now. "What has a crust but no bread?" I still don\'t know. No pudding again.'}],
  cloud_spotting: [{c: 'The apprentices of {wizard}\'s tower spent a day spotting clouds and forgot the washing on the line. It rained. The clouds looked pleased.', d: 'We were too busy cloud spotting to take in the washing. It rained. I swear one cloud smirked.'}],
  knitting_circle: [{c: 'The knitting circle of {wizard}\'s tower has knitted cosies for every teapot, chair leg and minion. The minions are thrilled.', d: 'Everything has a knitted cosy now. Teapots, chair legs, minions. The minions wear theirs proudly.'}],
  backwards_talk: [{c: 'The apprentices of {wizard}\'s tower sang the evening song backwards. Several pigeons flew in reverse.', d: 'We sang the evening song backwards and some pigeons flew backwards. Or it looked like it.'}],
  conkers: [{c: 'A conker match in {wizard}\'s tower went so long the strings wore through, and two conkers rolled down every stair in the tower.', d: 'Two conkers rolled down every single stair after the strings broke. We all chased them. Best match ever.'}],
  hat_decorating: [
    {c: 'A pigeon has nested in the most decorated hat in {wizard}\'s tower. The owner has decided this is an honour.', d: 'A pigeon built a nest in the fanciest hat. The owner says it is a decoration now.'},
    {c: 'Every feather in {wizard}\'s tower, and some from the Menagerie, has gone onto a hat.', d: 'All the feathers went on hats. Even a few from the Menagerie. The chickens are cross.'},
  ],
  ghost_stories: [{c: 'After a night of ghost stories, the apprentices of {wizard}\'s tower all slept in one room. The snoring was the scariest part.', d: 'After the ghost stories we all slept in one room. The snoring was much scarier than any ghost.'}],
  leaf_collecting: [{c: 'The leaf collectors of {wizard}\'s tower have started gluing leaves back on the trees, out of guilt.', d: 'We are gluing the leaves back on the trees. It is slow. The trees seem grateful.'}],
  silly_walks: [{c: 'A silly walk from {wizard}\'s tower has been adopted by the whole village for going to market.', d: 'The village does our silly walk to market now. We are trendsetters.'}],
};
for (const [k, v] of Object.entries(evenMoreFallout)) fallout[k].push(...v);

// ======================================================================= skill toys
// Shawn, Dec 19: crazes for knucklebones, begleri, chetki, dubulo, yoyo and kendama. These are skill
// toys: nobody wins, you learn tricks, and you "play" them. Some readers really do, so the details
// are right: a knucklebone is a little dumbbell rolled over and between the fingers; begleri is two
// beads on a short cord, flipped and rolled round the fingers; chetki is a loop of beads spun and
// flipped round the hand; a dubulo is two balls on a cord with a small bead at each end, swung and
// rolled in a flow; a yoyo sleeps, binds, walks the dog; a kendama is a ken (big cup, small cup,
// base cup, spike) and a tama on a string, and everyone tells you to bend your knees.
fads.push(
  {key: 'knucklebones', name: 'knucklebones',
    start: ["Got a knucklebone: a little wooden dumbbell you roll across your knuckles. Rolled it over one finger and dropped it. Rolled it again. I am hooked.",
      "A friend whittled me a knucklebone. You roll it over and between your fingers. I have not put it down since lunch."],
    doing: ["Rolled my knucklebone from my first finger to my little finger and back without looking. Nobody saw. It still counts.",
      "Played knucklebones under the table all through supper. I can weave it between my fingers now.",
      "Dropped my knucklebone down the stairs. It went all the way to the bottom. So did I, to fetch it.",
      "Started a second knucklebone in my other hand. My other hand is not as clever. We are working on it."],
    over: ["Put my knucklebone in a drawer. My fingers still roll nothing when I am thinking."]},
  {key: 'begleri', name: 'begleri',
    start: ["Someone showed me begleri: two beads on a short cord that you flip and roll around your fingers. I have hit my own knuckles nine times. I love it.",
      "Learned to play begleri. Two beads, one cord, and a lot of clacking. I can do one flip. One!"],
    doing: ["Played begleri all evening. Got a clean roll over my middle finger and nearly shouted.",
      "Begleri in the corridor. Clack, clack, ow. Clack, clack, yes!",
      "Tried passing my begleri to my other hand in the middle of a flip. A bead went in the soup.",
      "Tied a shorter cord on my begleri. Faster flips. Much faster mistakes."],
    over: ["Hung my begleri on the nail by my bed. My knuckles are glad. I miss the clack."]},
  {key: 'chetki', name: 'chetki',
    start: ["Got into chetki. It is a loop of beads you spin around your fingers and flip over the back of your hand. The clicking is very calming.",
      "Borrowed a friend's chetki. Spun it round one finger and it flew across the room. Spun it again. It stayed."],
    doing: ["Played chetki all through the wizard's talk. Spun it, flipped it over my knuckles, caught it. Learned nothing else today.",
      "Counted the beads on my chetki. Fourteen. Spun them all about four hundred times.",
      "Flipped my chetki over my hand and back twice in a row. Could not do it a third time. Two is a lot.",
      "Restrung my chetki on a new cord. It clicks a little softer now. I like it better."],
    over: ["Wrapped my chetki round my wrist and left it there. My hands have gone quiet."]},
  {key: 'dubulo', name: 'dubulo',
    start: ["Someone brought a dubulo: two wooden balls on a cord with a little bead at each end. You swing it and roll it and it sort of flows. I flowed into a wall.",
      "Tried a friend's dubulo. Got the basic roll on the third go. Now I need my own."],
    doing: ["Strung three dubulo moves together without stopping. Forgot to breathe for all three.",
      "Missed a move on my dubulo and rolled straight into another one. Pretended I meant it. Nobody could tell.",
      "Swung my dubulo in the courtyard like a little pair of poi. A goose watched the whole time. I think it was impressed.",
      "Made up my own dubulo move. It is called the Teapot. It does look a bit like a teapot."],
    over: ["Coiled up my dubulo and put it on the shelf. I still swing my arms at nothing sometimes."]},
  {key: 'yoyo', name: 'yoyo',
    start: ["Got a yoyo. Threw a sleeper that spun for a whole breath before it came back. I am a different person now.",
      "A friend taught me to throw a yoyo. Up, down, up, down. Then they did walk the dog and I needed to sit down."],
    doing: ["Walked the dog down the Library corridor. The minions loved it. The books did not.",
      "Learned to bind my yoyo back up to my hand. No more tugging. I feel like a real yoyo player.",
      "Tried trapeze: swing the yoyo up and land it on the string. Missed eleven times. Landed the twelfth. Did not breathe for the twelfth.",
      "Snapped a string on around the world. The yoyo went one way and the rest of me went the other.",
      "Spent all evening picking a knot out of my yoyo string. Then tied a new one doing a trick."],
    over: ["Wound up my yoyo for the last time this week and put it in my pocket. It still feels nice there."]},
  {key: 'kendama', name: 'kendama',
    start: ["Someone gave me a kendama: a wooden cup-and-spike with a ball on a string. Landed big cup on the very first try. Have not landed anything since.",
      "Took up kendama. There is a big cup, a small cup, a base cup and a spike, and the ball wants to go in none of them."],
    doing: ["Went for spike for an hour. Landed it once. Did a lap of the courtyard.",
      "Everyone says to bend your knees for kendama. I bent my knees. They were right. That is annoying.",
      "Did moshikame, big cup and base cup back and forth, a hundred and twelve times before I sneezed.",
      "Tried lighthouse: the whole ken balanced on top of the ball. It stood for one second. Best second of my life.",
      "Landed airplane at last: swung the ken up and it slid right onto the spike. Clack!"],
    over: ["Hung my kendama on the bedpost by its string. The ball sways when anyone walks past. Still pretty."]},
);
Object.assign(fallout, {
  knucklebones: [
    {c: "The apprentices of {wizard}'s tower took up knucklebones and forgot the recycling. The tower is now knee-deep in used potion bottles.", d: "Everyone was too busy rolling knucklebones to take out the recycling. We are knee-deep in potion bottles."},
    {c: "Dropped knucklebones roll down the stairs of {wizard}'s tower all night long. Nobody can sneak to the Kitchen any more.", d: "Somebody drops a knucklebone on the stairs every few minutes. Clonk, clonk, clonk, all the way down. No midnight snacks for anyone."},
    {c: "Every apprentice in {wizard}'s tower rolls a knucklebone while they think. Meetings there are silent but for a soft clicking.", d: "We all roll knucklebones in meetings now. Nobody talks. It is the best meeting we have ever had."},
    {c: "The Workshop of {wizard}'s tower has made nothing but knucklebones all week: oak, brass, one in moonstone. Every other order waits until spring.", d: "The Workshop only makes knucklebones now. I ordered a new stool. I got a knucklebone. I am not even cross."},
  ],
  begleri: [
    {c: "The corridors of {wizard}'s tower ring with clacking begleri day and night. The bell ringers say they have competition.", d: "You cannot walk a corridor without hearing begleri. The bell ringers say we are taking their job."},
    {c: "A bead flew off someone's begleri in {wizard}'s tower and has not been found. It is believed to be in orbit.", d: "A begleri bead flew off its cord and vanished. Someone says they heard it land on Tuesday."},
    {c: "The apprentices of {wizard}'s tower used every bit of string in the tower for begleri cords. The kites are grounded and the parcels come unwrapped.", d: "All the string went on begleri cords. Parcels arrive unwrapped now. The kites are sulking."},
    {c: "A begleri jam in {wizard}'s tower went on so late that the Kitchen fire went out. Breakfast was cold porridge and a great deal of clacking.", d: "The begleri jam went so late the Kitchen fire went out. Cold porridge. Worth it. I learned a new roll."},
  ],
  chetki: [
    {c: "Nobody in {wizard}'s tower has kept their hands still for a week. The soft click of chetki can be heard from the road.", d: "The whole tower clicks with chetki. A visitor asked if the walls had crickets."},
    {c: "The apprentices of {wizard}'s tower took apart the bead curtains to string more chetki. The doorways are bare and the draught is terrible.", d: "Someone took down the bead curtain for chetki. It is very draughty. The chetki are great, though."},
    {c: "A chetki spun loose in {wizard}'s tower and landed on the weathervane. It now spins with the wind, and the wind seems to enjoy it.", d: "Somebody's chetki flew up and caught on the weathervane. It spins in the wind now. The wind is better at it than us."},
    {c: "The Scriptorium of {wizard}'s tower missed its deadline because every scribe was spinning chetki between lines.", d: "The scribes spin chetki between every line. The scrolls are late. The scribes are very calm about it."},
  ],
  dubulo: [
    {c: "The apprentices of {wizard}'s tower swing dubulos in the courtyard every evening at dusk. Passers-by think it is a ritual. It is mostly practice.", d: "Dubulo practice in the courtyard at dusk. Some people walking by bowed to us. We bowed back, mid-swing."},
    {c: "So many dubulos were swinging at once in {wizard}'s tower that they stirred up a breeze. The washing dried in an hour.", d: "So many dubulos swinging in the Dormitory it made a breeze. The washing dried in an hour. We are calling it useful."},
    {c: "There are now more named dubulo moves in {wizard}'s tower than apprentices. Two of them both claim to have invented the Teapot.", d: "Everyone has a dubulo move named after them. Two people say they invented the Teapot. There will be a flow-off."},
    {c: "Little wooden balls from the dubulos of {wizard}'s tower have rolled under every bed and into most of the soup.", d: "Found a dubulo bead in my soup, one under my pillow and one in my boot. None of them are mine."},
  ],
  yoyo: [
    {c: "The apprentices of {wizard}'s tower used up every spool of thread in the tower on yoyo strings. Robes there are being held together by hope.", d: "All the thread went on yoyo strings. My robe has a hole and nothing to mend it with. My yoyo is fine."},
    {c: "Everyone in {wizard}'s tower is walking the dog with a yoyo. The tower's actual dog sits by the door looking left out.", d: "Everyone walks the dog with their yoyo now. The real dog looks a bit left out. I took it for a real walk."},
    {c: "An apprentice in {wizard}'s tower threw an around the world from the roof. The yoyo was gone an hour and came back with a postcard from somewhere warm.", d: "Someone threw around the world from the roof and the yoyo came back an hour later with a postcard. Nobody can explain it."},
    {c: "A yoyo contest in {wizard}'s tower ended in a tie when both finalists snapped their strings on the same trick. Both yoyos are still rolling about the Hall.", d: "Both finalists snapped their strings on the same trick! The yoyos rolled off in opposite directions. Tie. Cheering."},
  ],
  kendama: [
    {c: "The apprentices of {wizard}'s tower stood in a circle doing moshikame all night. Nobody rang the morning bell, and breakfast was carried to the circle.", d: "Moshikame circle all night. Big cup, base cup, big cup, base cup. Someone brought us breakfast. Nobody stopped."},
    {c: "The apprentices of {wizard}'s tower now land their kendama balls in anything cup-shaped: teacups, helmets, and once {wizard}'s hat, while {wizard} was wearing it.", d: "Someone landed their kendama ball in {wizard}'s hat. While {wizard} was wearing it. {wizard} clapped."},
    {c: "A spike contest in {wizard}'s tower ended at once: the first apprentice landed spike on the first throw and refused to try again, to keep the record perfect.", d: "Spike contest! The first person landed it first go and then would not try again. Perfect record. We are all furious and impressed."},
    {c: "So many apprentices in {wizard}'s tower bend their knees for kendama that the floorboards creak in time all day.", d: "Everyone bends their knees for kendama all day. The floorboards creak in time. It is nearly a song."},
  ],
});
