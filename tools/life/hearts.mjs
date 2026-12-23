// Mingling, love, visits, letters and hard times (design: "Apprentices who mingle and fall in love",
// https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc, approved by Shawn Dec 19 2026).
// content.mjs re-exports all of this, so build.mjs sees one content file.
//
// Extra placeholders used here (filled in by the database when these are wired up):
//   {place}    where two apprentices crossed paths ("the Bathhouse", "the Kitchen table")
//   {tower}    the other tower's wizard, as "Merrow" ("{tower}'s tower"), as for visiting colds
//   {gift}     a small gift, from gifts below
//   {pet}      their pet's name, {petkind} what it is ("goldfish")
//   {kin}      someone back home ("my gran"), {keepsake} the thing they brought from home
//
// Rules (Shawn, Dec 19):
//   * love is allowed, one love each, any two apprentices can fall for each other; names only, no pronouns
//   * tied to their job and tower: nobody moves, moves in, marries into a new home, or has a baby
//   * a promise (swapping hats for good) is allowed; so is a kind, rare parting
//   * hard times are allowed and told sincerely: serious illness, lasting injury, heartbreak, losing a
//     small pet, bad news from home. Apprentices themselves never die. Never caused by players, never cruel.
//   * disability is a life, not a punchline: after a lasting injury they keep their job, friends and dreams
//   * pets are small only: goldfish, beetles, tiny lizards, snails and the like

// ------------------------------------------------------------ bumping into each other
export const meet = {
  // they shared a pastime or a table; {other} is who they met, {place} where
  first: ['Ended up next to {other} at {place}. We talked about {otherlike} for an hour.', 'Met {other} properly at {place}. They do a very good impression of the Foreman.',
    'Shared a bench with {other} at {place}. Neither of us said much. It was nice.', 'Bumped into {other} at {place}, literally. Apologised four times each.',
    'Found out {other} also likes {like}. We had a lot to say about it at {place}.', 'Sat with {other} at {place}. They laughed at my worst joke, which is a good sign.'],
  again: ['{other} was at {place} again. I am starting to think of it as our spot.', 'Saw {other} at {place}. We nodded. We are nodding friends now.',
    'Ran into {other} at {place} again. They saved me a seat. I did not ask. I was very pleased.', 'Same time, same place, same {other}. I like this.',
    '{other} and I are both at {place} most evenings now. Nobody planned it.', 'Spent the evening at {place} with {other}, as usual.'],
  shared: ['{other} and I like the same things. It is almost suspicious.', 'Turns out {other} stays up late too. We had cocoa at midnight.',
    '{other} is good at exactly the thing I am bad at, and does not make a fuss about it.', 'Swapped tips with {other}. Theirs were better.'],
  // meet-up pastimes for two or more
  together: ['played cards at the Hearth', 'sang a duet in the Music Room (badly)', 'built a pillow fort in the Dormitory', 'had a picnic on the Broom Loft balcony',
    'raced rubber ducks in the Bathhouse', 'did a jigsaw in the Library', 'baked something lopsided in the Kitchen', 'counted stars in the Observatory',
    'sat in the Sauna until we were pink', 'played skittles in the Game Room', 'danced a few steps in the Ballroom with nobody watching',
    'got lost in the Hedge Maze on purpose', 'tried on every hat in the Hat Room', 'fed the crows in the Rookery'],
};

export const closeFriends = {
  best: ['{other} is my best friend. I said so out loud and they said "obviously". Best day.', 'Decided {other} is my best friend. Told them. They had already decided the same.',
    'If anyone asks, {other} is my best friend. Nobody asked. I am writing it here anyway.'],
  bestTime: ['{other} knew something was wrong before I said a word. That is what best friends are for.', 'Laughed with {other} until we both had hiccups.',
    'Told {other} a secret. They told me one back. We are even, and closer.', 'Walked the long way round with {other}, just to keep talking.',
    '{other} stood up for me at supper. I will remember that.', 'Did nothing at all with {other} for an hour. Perfect.'],
  mentorStart: {a: ['{other} is new on my floor. I showed them where everything is, and where the good biscuits are hidden.', 'Took {other} under my wing. They are very keen. I was like that once.'],
    b: ['{other} has been showing me the ropes. Very patient. Only sighed once.', '{other} has been looking out for me on the floor. I would be lost without them.']},
  mentorTime: {a: ['Taught {other} the trick with the {floor}. They got it on the third go.', '{other} asked me a question I could not answer. Good. They are learning.'],
    b: ['{other} showed me how they do it. I tried. I am getting there.', 'Did it right the first time today. {other} pretended not to be proud. They were.']},
  mentorDone: {a: ['{other} does not need me looking after them any more. I am pleased. A little sad. Mostly pleased.'],
    b: ['Told {other} I can manage on my own now. They said they knew. We shook hands like proper colleagues.']},
};

// ------------------------------------------------------------ love, in stages
// crush: only the one with the crush writes; {other} is who they like
export const love = {
  crush: ['I think I like {other}. As in LIKE like. Oh no.', 'Something odd happens to my stomach whenever {other} walks in. Not the tummy kind.',
    '{other} said good morning to me and I said "good, you". I meant something else entirely.', 'Cannot stop thinking about {other}. Got nothing done. Did it twice.',
    '{other} laughed at my joke. I have written this down so I can remember it.', 'I like {other}. I am not telling anyone. Except you, diary.'],
  crushDay: ['Saw {other} at {place}. Pretended to be very interested in a spoon.', 'Practised what I would say to {other}. Said none of it.',
    '{other} sat next to me. I forgot how chairs work.', 'Wrote {other}\'s name in the margin and then scribbled over it very hard.',
    'Took the long way past {other}\'s floor. Three times.', '{other} borrowed my quill. I will never wash it. (I will, it is a quill.)',
    'Nearly said something to {other}. Then a minion fell down the stairs and the moment passed.', 'Asked someone what {other} likes. Casually. Very casually. They saw right through it.'],
  shy: ['Still have not said anything to {other}. Maybe next week. Maybe next year.', 'Watched {other} from across the room again. This is going nowhere, slowly.',
    'Decided to tell {other} today. Decided not to at lunch. Decided again at supper. Did not.'],
  // courting: a is the one doing it, b is who it is for (b now writes too)
  court: {a: ['Left {gift} for {other} where they would find it. Ran away before they did.', 'Gave {other} {gift}. My hands were shaking. They said thank you. THANK YOU!',
      'Wrote {other} a poem. It was terrible. I gave it to them anyway.', 'Asked {other} to walk the battlements with me. They said yes before I finished asking.',
      'Saved {other} the best seat at supper. They noticed.', 'Carried {other}\'s things up four flights of stairs. Worth every step.'],
    b: ['Someone left me {gift}. I think it was {other}. I hope it was {other}.', '{other} gave me {gift} and went very red. I went very red too. Two tomatoes.',
      '{other} wrote me a poem. It does not rhyme. I have read it eleven times.', 'Walked the battlements with {other}. I think they like me. I think I like that.',
      '{other} keeps saving me a seat. I have started saving them one back.', '{other} carried my things up the stairs. I did not need help. I did not say so.']},
  gifts: ['a bunch of flowers from the Garden', 'a very smooth pebble', 'a hat from the Hat Room', 'a jar of honey', 'a tiny painted portrait',
    'a scarf, slightly lopsided', 'a biscuit shaped like a heart (mostly)', 'a pressed leaf in a letter', 'a feather from the Rookery', 'a little bell from the Bell Tower',
    'a pot of jam with a bow on', 'a polished conker', 'a candle that smells of toffee', 'a drawing of the two of us, with labels'],
  // becoming sweethearts, both sides
  together: {a: ['Told {other} how I feel. They feel the same. THE SAME. I am writing this in very large letters.', 'Asked {other} to be my sweetheart. They said "about time". So, yes!',
      '{other} and I are sweethearts now. It is official. I told a pigeon first.'],
    b: ['{other} told me how they feel. I said me too, but it came out as "mmf". They understood.', '{other} finally asked. I said yes so fast I startled a minion.',
      'Sweethearts with {other}! I have been grinning so long my face hurts.']},
  // a crush that is not returned: a had the crush, b is kind about it
  fade: {a: ['Told {other} how I feel. They like me as a friend. That is a nice thing to be, actually.', '{other} was very kind about it. Not that kind of love, they said. My heart is a bit bruised. Toast helps.',
      'Turns out {other} does not feel the same. We had tea anyway. Still friends. Good.'],
    b: ['{other} told me how they feel. I do not feel the same, and I said so as kindly as I know how. We had tea.', 'Had a hard talk with {other}. I hope we stay friends. I think we will.']},
  fadeAfter: ['Not thinking about {other} quite so much. Progress.', 'Saw {other} today and it was fine. Mostly fine. Fine.', '{other} and I laughed together today, like before. I am glad.'],
  // steady: after a few weeks
  steady: ['{sweetheart} and I have a Thursday walk on the battlements now. It is our thing.', '{sweetheart} knows how I take my tea without asking.',
    'Had our first silly argument, {sweetheart} and I. Made up before supper. Easy.', '{sweetheart} hummed our song on the stairs and I hummed it back.',
    'Sat with {sweetheart} and said nothing for an hour. Best hour of the week.', '{sweetheart} stuck up for me at supper. I would do the same.',
    '{sweetheart} remembered something I said weeks ago. I did not know anyone was listening.', 'A quiet evening with {sweetheart}. The kind I used to think was boring.'],
  anniversary: ['A month since {sweetheart} and I became sweethearts. We had a cake. A small one. Then another small one.', 'Our anniversary! {sweetheart} gave me {gift}. I gave them a very long hug.',
    'Remembered our anniversary before {sweetheart} did. Will be mentioning this for weeks.'],
  // a long-steady pair makes a promise at a Ballroom party: swap hats for good. They still live in their own towers.
  promise: {a: ['Made a promise to {other} in the Ballroom tonight. We swapped hats, for good. Everyone cheered. I cried a bit. Good crying.'],
    b: ['{other} and I swapped hats in front of everyone. Theirs is a bit big. I will never give it back.']},
  promiseSeen: ['{other} and their sweetheart swapped hats at the party tonight. Not a dry eye in the Ballroom.', 'Went to the hat-swapping. Danced till late. Love is in the air, and also some confetti.'],
  // rare and kind: steady sweethearts agree to be friends
  part: {a: ['{other} and I talked for a long time. We are better as friends, we think. It is sad and also it is right.'],
    b: ['{other} and I decided to be friends instead. Nobody did anything wrong. I will miss how it was. I will not miss {other}, because they are staying.']},
  // a line or two of comic jealousy, never a feud
  jealous: ['{sweetheart} danced with everyone at the party. EVERYONE. Fine. I danced with a hatstand.', 'Watched {sweetheart} laugh at someone else\'s joke. My joke was better. I will say no more.',
    '{sweetheart} spent all evening talking to a visitor. I sulked. Then they brought me cake and I stopped.'],
  // some apprentices never fall for anyone, and are happy that way
  single: ['Everyone is pairing off. I have a good book and a warm sock. I am set.', 'Someone asked who I fancy. Nobody. I fancy toast. It was a complete answer.',
    'Love is lovely for other people. I like my evenings as they are.', 'Helped two friends sort out their romance. Glad it is not my job to have one.',
    'Another hat swap in the Ballroom. Happy for them. Happier still to go to bed in my own hat.'],
};

// ------------------------------------------------------------ visits between towers
// a = the visitor, b = someone in the host tower; {tower} is always the other tower
export const visits = {
  help: {a: ['Carried the Mana over to {tower}\'s tower while they were under attack. My arms are still humming.', 'Went with the help to {tower}\'s tower. Their stairs are steeper than ours.'],
    b: ['An apprentice called {other} came from {tower}\'s tower with the help. Brave, and a bit out of breath.', '{other} from {tower}\'s tower brought help during the attack. I gave them a biscuit.']},
  tidy: {a: ['Went to {tower}\'s tower to help mop up after the attack. Found a goblin\'s sock. Kept it.', 'Spent the afternoon tidying at {tower}\'s tower. They make a lot of mess over there. Nice people though.'],
    b: ['{other} from {tower}\'s tower came to help us tidy. Mopped like a champion.', 'Some neighbours from {tower}\'s tower helped with the mess. {other} found my lost spoon.']},
  errand: {a: ['Popped over to {tower}\'s tower to borrow a cup of sugar. Came back with sugar and gossip.', 'Returned a book to {tower}\'s tower. Stayed for tea. Was late back. Worth it.',
      'Took some seeds to {tower}\'s tower for swapping. Got three kinds of bean back.', 'Went to {tower}\'s tower on an errand. Their Kitchen smells of cinnamon. I am jealous.'],
    b: ['{other} came over from {tower}\'s tower to borrow sugar. We chatted on the step for ages.', '{other} from {tower}\'s tower brought back a book we lent. Stayed for tea.',
      'Had a visitor from {tower}\'s tower called {other}. Showed them round. They liked our Garden.', '{other} from {tower}\'s tower stopped by. Seems nice. Very nice. Hm.']},
  tournament: {a: ['Went over to {tower}\'s tower for a {fad} match. We lost. The cake was good.', 'Big {fad} night at {tower}\'s tower. Our side won! Carried home on shoulders. Well, one shoulder.'],
    b: ['The {tower} lot came over for a {fad} match. {other} was very good. Annoyingly good.', '{fad} night against {tower}\'s tower. Loud, silly, brilliant.']},
  dance: {a: ['Dance night at {tower}\'s Ballroom! Danced until my feet gave up.', 'Went to the dance at {tower}\'s tower. Their fiddler knows every tune.'],
    b: ['A dance in our Ballroom tonight. Apprentices from all over. {other} from {tower}\'s tower danced like nobody was watching. Everyone was watching.', 'Danced with {other} from {tower}\'s tower. They step on toes. I did not mind.']},
  home: ['Back home in time for supper. Home always smells best when you have been away.', 'Home by supper. Told everyone everything. Twice.', 'Back in my own bed. Good to visit. Better to come home.'],
  // catching something while over at someone else's tower ({other} is who they caught it from)
  caughtAway: ['Caught {ailment} from {other} while I was over at {tower}\'s tower. Lovely visit. Terrible germs.',
    'Came back from {tower}\'s tower with {ailment}. {other} had it first. I should not have shared their scarf.'],
  fadAway: ['{other} at {tower}\'s tower got me into {fad}. Brought it home with me.', 'Went to {tower}\'s tower and came back into {fad}, thanks to {other}.'],
  seen: ['There was a visitor from {tower}\'s tower today. Everyone was on their best behaviour. For a bit.', 'Saw someone from {tower}\'s tower on our stairs. Waved. They waved. Neighbourly.'],
};

// ------------------------------------------------------------ letters (needs a Rookery or a Bell Tower)
export const letters = {
  penpal: ['Wrote to {other} at {tower}\'s tower. Hope the crow knows the way.', 'Got a letter from {other} at {tower}\'s tower! Pen pals now, I suppose.'],
  send: ['Wrote {other} four pages. Four. About my week. It was not that interesting a week.', 'Sent a letter to {other} by crow. Drew a picture of a minion on the back.',
    'Wrote back to {other}. Asked a lot of questions. Answered none of theirs. Will do better.'],
  got: ['A letter from {other}! Read it at breakfast, lunch and supper.', 'The crow brought a letter from {other}. It smelled faintly of {tower}\'s Kitchen.',
    '{other} wrote about their week. I feel like I was there.', 'Letter from {other}. They drew me a map of their tower. I will treasure it.'],
  love: ['A letter from {sweetheart}. I kept it under my pillow.', 'Wrote to {sweetheart}. Crossed out "love" three times, then left it in.',
    'Missed {sweetheart} today. Wrote it down, sent it off. Waiting for the crow is the worst part.', '{sweetheart}\'s letter came. Every line made me smile. One made me snort tea.'],
  pine: ['Missed {sweetheart} today. Our towers feel very far apart.', 'Looked out at {sweetheart}\'s tower from the window. Waved, just in case.',
    'Only six more days until the next dance night. Not that I am counting. Six.'],
};

// ------------------------------------------------------------ small pets
export const pets = {
  kinds: [{kind: 'goldfish', names: ['Bubbles', 'Captain', 'Sir Fin', 'Marmalade']}, {kind: 'beetle', names: ['Clicky', 'Duchess', 'Bertram', 'Jewel']},
    {kind: 'tiny lizard', names: ['Flick', 'Pebble', 'Dragon (aspiring)', 'Lady Scales']}, {kind: 'snail', names: ['Slowpoke', 'Thunder', 'Shelly', 'Professor']},
    {kind: 'newt', names: ['Newton', 'Wiggle', 'Ember', 'Puddle']}, {kind: 'cricket', names: ['Chirp', 'Fiddle', 'Mister Hop', 'Tuneful']},
    {kind: 'mouse', names: ['Crumb', 'Whisker', 'Button', 'Nibs']}, {kind: 'spider', names: ['Eight', 'Lacey', 'Spindle', 'Doris']}],
  get: ['Got a {petkind}! Called it {pet}. It lives in a jar by my bed and judges me gently.', 'Found a {petkind} in the Garden and it would not leave. {pet} lives with me now.',
    'Traded a biscuit for a {petkind}. Named it {pet}. Best biscuit I ever spent.'],
  day: ['{pet} the {petkind} did something new today. I think. Very hard to tell with a {petkind}.', 'Told {pet} all about my day. Good listener.',
    'Built {pet} a little house out of a matchbox. Moved in at once.', '{pet} escaped for an hour. Found on the cheese. Of course.',
    'Introduced {pet} to {friend}. They got on, I think.', 'Fed {pet} a crumb of something special. Pleased, in a {petkind} sort of way.'],
  // hard times: old age or it runs away
  old: ['{pet} is slowing down. Spends most of the day in the sun spot. I sit with them.', '{pet} did not eat much today. I think {pet} is getting old.'],
  lost: ['{pet} died in the night, quietly, in the sun spot. I knew it was coming. It does not help.', 'My {petkind}, {pet}, is gone. Old age, the Menagerie keeper said. I keep looking at the empty jar.'],
  ranAway: ['{pet} got out and did not come back. I looked everywhere. I left the jar open by the window, just in case.', 'No sign of {pet}. Everyone helped look. Maybe {pet} wanted an adventure.'],
  grieve: ['Buried {pet} in the Garden under the bean rows. {friend} came and stood with me.', 'Did not feel like supper. {friend} brought me some anyway and sat with me while I did not eat it.',
    'Kept {pet}\'s little house. Cannot throw it out. Not yet.', 'Everyone was very kind today. I wish I did not need them to be.'],
  memory: ['Saw a {petkind} in the Garden and thought of {pet}. Smiled, mostly.', 'Told a new apprentice about {pet}. Funny how it gets easier to say.'],
};

// ------------------------------------------------------------ hard times
// rare, sincere, never caused by players; nobody is a villain; apprentices never die
export const hard = {
  // a serious illness that lasts many game days
  illness: {name: ['a terrible fever', 'the grey sickness', 'a chest that will not clear', 'a fever that came back twice'],
    start: ['Woke up burning hot and could not stand. They have put me to bed and called the Bathhouse healer.', 'Very ill. Writing this lying down. Writing is hard.'],
    mid: ['Still very ill.', 'Bad night. Could not keep anything down.', 'Slept most of the day. Dreamt of home.', 'Too tired to write much.'],
    worse: ['Worse today. Everyone is talking quietly outside my door. I can hear them.', 'The healer stayed all night. I do not remember most of it.'],
    visited: ['{friend} sat with me all afternoon and read aloud. I did not follow the story. I followed their voice.', '{sweetheart} came and held my hand and did not say anything. It was exactly right.',
      'The whole floor sent a card. Even the minions signed it, with soot.'],
    better: ['A little better. Ate some soup. The soup was a triumph.', 'Sat up today. The room spun, then stopped.', 'Walked to the window and back. Small, but it counts.'],
    over: ['Back on my feet. Wobbly, slow, but here. Thank you, everyone. Really.', 'Went back to work today, just a little. The {floor} has never looked so good.'],
    lasting: ['The healer says the cough will come back every winter now. I will keep a scarf handy.', 'I tire much faster than before. I take the stairs slowly now, and I am learning that is all right.'],
  },
  // a fall or an accident; never in an attack
  injury: {cause: ['fell off a parked broom in the Broom Loft', 'slipped on the wet Bathhouse steps', 'had a bad burn at the Forge', 'fell down the tower stairs carrying too much', 'was caught when a shelf came down in the Library'],
    start: ['I {cause}. Everything hurts. They carried me to bed.', 'Had an accident: I {cause}. The healer says I must not move for days.'],
    mid: ['Still in bed. My leg is in a splint and very itchy.', 'Bored and sore. Sore and bored.', 'Tried to get up. Should not have tried to get up.'],
    visited: ['{friend} brought me my work so I would not feel left out. I fell asleep on it.', '{sweetheart} drew funny pictures on my splint.'],
    healed: ['Walking again! Slowly. Like a very careful heron.', 'Splint off today. My leg looks pale and surprised. So am I.'],
    // a few live with it for good: the routine and the sprite change to fit, and they keep working
    lasting: {cane: ['The healer says my leg will not be quite right again. I have a cane now. I have decided it is a wizard\'s staff.'],
      hand: ['My hand will stay stiff. I am learning to do my work the other way round. Slower. Still mine.'],
      eye: ['I cannot see much out of my left eye now. I bump into the door on that side. The door is getting used to it.']},
    living: ['Took the stairs at my own pace today. Got there.', 'Someone tried to carry my things. I said thank you, I have got it. I had got it.',
      'Showed the new apprentice how I do the job my way. They copied it. Ha.', 'A long day. My leg aches when it rains. It rained. I did it anyway.'],
  },
  // tragic heartbreak: feelings changed; nobody is cruel or unfaithful
  heartbreak: {a: ['{other} told me tonight that their feelings have changed. They were gentle about it. It does not hurt less.', 'It is over between {other} and me. I did not see it coming. I do not know what to do with my evenings.'],
    b: ['I told {other} my feelings have changed. It was the hardest thing I have ever said. I hope one day they will understand.'],
    after: ['Did not sleep. Kept thinking of things I should have said.', 'Saw {other} on the stairs. We both looked at our feet.', 'Our Thursday walk. Walked it alone. Bad idea.',
      'Could not face supper with everyone. {friend} brought me a bowl and stayed.', 'Cried in the Bathhouse where nobody could tell.'],
    mend: ['Laughed today, properly, for the first time in a while. It felt strange. Good strange.', 'Said hello to {other} and meant it. Getting there.',
      'I think, one day, I will be glad for {other}. Not yet. But one day.']},
  // bad news from home, by letter; family can die off screen, apprentices never do
  home: {kin: ['my gran', 'my grandad', 'my old aunt', 'my great-uncle'],
    death: ['A letter from home. {kin} died last week. I did not get to say goodbye. I keep reading the letter in case it says something different.',
      'Bad news from home. {kin} has passed away. They taught me to whistle. I tried, tonight. Could not.'],
    flood: ['A letter from home: the river flooded the farm. Everyone is safe, but the house is ruined. I wish I could help.'],
    trouble: ['A worried letter from home. Things are hard there. I sent my savings. It was not much.'],
    after: ['Homesick today. Everything here feels a long way from everything there.', '{friend} covered my shift so I could write home. I will not forget it.',
      'Lit a candle in the window for {kin}.'],
    remember: ['A year since {kin}. I whistled their tune. Managed most of it.', 'Thought of {kin} today, and it was a warm thought. That is new.']},
  // after months of trying, their dream fails for good; they grieve, then pick a new one
  dream: {broken: ['It is over: {goal} is not going to happen. I gave it everything. It was not enough. I do not know who I am without it.',
      'Got the answer today. No. After all that work, no.'],
    after: ['Took down the note about {goal} from over my bed. Left the pin.', '{friend} said I was brave for trying. I do not feel brave. I feel tired.'],
    newDream: ['{friend} helped me think about what is next. Maybe {goal}. Maybe. I wrote it on a scrap of paper. Just in case.']},
  // a falling-out that never heals (best friend or rival); nobody is a villain
  rift: {start: ['{other} said something I cannot forgive, and I said something back I cannot take back. We are not friends any more.'],
    after: ['Sat at the other end of the table from {other}. The table felt long.', 'Heard {other} laughing in the corridor. Used to be me making them laugh.',
      'Someone asked if {other} and I will make up. I do not think so. I wish I did.']},
  // a fire or a flood ruins the one thing they brought from home
  keepsake: {items: ['my mother\'s shawl', 'the wooden bird my brother carved', 'my first spellbook', 'the quilt from home', 'my grandad\'s compass'],
    lost: ['The damp got into the chest by my bed. {keepsake} is ruined. It is only a thing, they say. It was not only a thing.'],
    kindness: ['{friend} made me something to replace {keepsake}. It is not the same. It is something new, and it is from {friend}, and I love it.']},
  // a week of hard times shows in their friends' diaries too
  friendWorried: ['Worried about {other}. Took them some soup and sat a while.', 'Everyone on the floor is doing {other}\'s chores until they are well. Nobody had to be asked.',
    '{other} is having a hard time. I do not know what to say, so I just stay near.'],
};
