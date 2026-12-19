-- Fourteen new floors (Shawn, Dec 18): the core floors come first, and these give a tall tower
-- something new to build long after the Kitchen, Library and Observatory are levelling up.
-- Some are silly and mundane on purpose. Most unlock from 10 floors up.
--   Minion Nooks (4)       +40 nooks for minions, and you can finally see where they sleep
--   Game Room (10)         apprentices unwind: the tower drinks less Tea; Mischief
--   Sauna (10)             a long sweat calms everyone (less Tea drunk); Mending
--   Workout Room (11)      a little calmer, a little stronger; Might
--   Laundry (12)           clean sheets: Mending, so messes fade quicker
--   Pantry (12)            tea and biscuits: brews some Tea
--   Joke Shop (13)         four new pranks in the Odd Things shop; Mischief
--   Lost and Found (14)    turns up Odd Things
--   Portrait Gallery (15)  the portraits gossip and remember: Lore and Wisdom
--   Ballroom (16)          the calmest floor of all; Mending
--   Hat Room (17)          every hat holds a little magic: extra Mana; Wisdom
--   Trophy Room (18)       a few Blades, and a lot of Might
--   Owlery (19)            letters fly further: Mending (help reaches further) and Wisdom
--   Hedge Maze (20)        lots of Mischief, and a great place to hide
-- "Calm" floors (Bathhouse, Sauna, Game Room, Workout Room, Ballroom) each cut how much Tea the
-- tower drinks, so Mood stays up; together they can cut it by half (was 30% for Bathhouses only).
-- Every new floor has its own pastimes for apprentices' free time, diary lines, and messes.
-- Also (Shawn, Dec 18): an apprentice's Today list only shows what has happened so far.

-- ---------------------------------------------------------------- numbers
update wb.config set value = value
  || jsonb_build_object(
    'unlock', (value->'unlock') || '{"nooks": 4, "gameroom": 10, "sauna": 10, "gym": 11, "laundry": 12, "pantry": 12, "jokeshop": 13,
                                     "lostfound": 14, "gallery": 15, "ballroom": 16, "hatroom": 17, "trophy": 18, "owlery": 19, "maze": 20}'::jsonb,
    'odd', (value->'odd') || '{"lostfound": 0.002}'::jsonb,
    'lore', (value->'lore') || '{"gallery": 0.15}'::jsonb,
    'blades', (value->'blades') || '{"trophy": 0.01}'::jsonb,
    'extra_mana', (value->'extra_mana') || '{"hatroom": 0.08}'::jsonb,
    'nooks_floor', 40,
    'teacups', (value->'teacups') || jsonb_build_object(
      'brew', (value#>'{teacups,brew}') || '{"pantry": 3}'::jsonb,
      'calm_floors', '{"bathhouse": 0.1, "sauna": 0.1, "gameroom": 0.08, "gym": 0.06, "ballroom": 0.12}'::jsonb,
      'bath_calm_max', 0.5))
where key = 'econ';

insert into wb.floor_stats (kind, stat, amount) values
  ('nooks', 'mischief', 0.2), ('gameroom', 'mischief', 0.6), ('sauna', 'mending', 0.6), ('gym', 'might', 0.5),
  ('laundry', 'mending', 0.8), ('pantry', 'mending', 0.3), ('jokeshop', 'mischief', 0.8), ('lostfound', 'mischief', 0.3),
  ('lostfound', 'wisdom', 0.2), ('gallery', 'wisdom', 0.6), ('ballroom', 'mending', 0.5), ('hatroom', 'wisdom', 0.4),
  ('trophy', 'might', 0.8), ('owlery', 'mending', 0.6), ('owlery', 'wisdom', 0.3), ('maze', 'mischief', 1.0)
on conflict do nothing;

create or replace function wb.floor_kind_ok(k text) returns boolean language sql immutable as $$
  select k in ('kitchen','library','garden','observatory','forge','mirrors','rooftop','hall',
               'workshop','bathhouse','armory','scriptorium','belfry','alchemy','dormitory','menagerie','music','tearoom',
               'nooks','gameroom','sauna','gym','laundry','pantry','jokeshop','lostfound','gallery','ballroom','hatroom','trophy','owlery','maze')
$$;
create or replace function wb.floor_name(k text) returns text language sql immutable as $$
  select case k when 'hearth' then 'Hearth' when 'kitchen' then 'Kitchen' when 'library' then 'Library' when 'garden' then 'Garden'
    when 'observatory' then 'Observatory' when 'forge' then 'Forge' when 'mirrors' then 'Hall of Mirrors'
    when 'rooftop' then 'Rooftop' when 'hall' then 'Conjuring Hall' when 'workshop' then 'Tinker''s Workshop'
    when 'bathhouse' then 'Bathhouse' when 'armory' then 'Armory' when 'scriptorium' then 'Scriptorium'
    when 'belfry' then 'Bell Tower' when 'alchemy' then 'Alchemy Lab' when 'dormitory' then 'Dormitory'
    when 'menagerie' then 'Menagerie' when 'music' then 'Music Room' when 'tearoom' then 'Tea Room'
    when 'nooks' then 'Minion Nooks' when 'gameroom' then 'Game Room' when 'sauna' then 'Sauna' when 'gym' then 'Workout Room'
    when 'laundry' then 'Laundry' when 'pantry' then 'Pantry' when 'jokeshop' then 'Joke Shop' when 'lostfound' then 'Lost and Found'
    when 'gallery' then 'Portrait Gallery' when 'ballroom' then 'Ballroom' when 'hatroom' then 'Hat Room' when 'trophy' then 'Trophy Room'
    when 'owlery' then 'Owlery' when 'maze' then 'Hedge Maze' else k end
$$;
-- what the Foreman picks when his list is empty: the old floors first, then the new ones
create or replace function wb.next_floor(kinds text[], school text) returns text language sql stable as $$
  select coalesce(
    (select k from unnest(array[wb.affinity(school),'kitchen','library','hall','garden','observatory','workshop','forge',
                                'bathhouse','nooks','armory','mirrors','scriptorium','belfry','rooftop','alchemy','tearoom','dormitory','menagerie','music',
                                'sauna','gameroom','gym','laundry','pantry','jokeshop','lostfound','gallery','ballroom','hatroom','trophy','owlery','maze'])
       with ordinality as u(k, o)
     where not (k = any(kinds)) and coalesce(array_length(kinds, 1), 0) >= wb.floor_unlock(k) order by o limit 1), 'kitchen')
$$;

-- room for minions: every floor has some nooks, and a floor of Minion Nooks has a lot
create function wb.beds(n_floors int, wid uuid) returns int language sql stable as $$
  select wb.beds(n_floors) + (wb.cfg('econ')->>'nooks_floor')::int * (select count(*) from wb.floors f where f.wizard_id = wid and f.kind = 'nooks')::int
$$;
revoke all on function wb.beds(int, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- the Joke Shop's pranks
-- Prank and gift items can need a floor in the sender's tower (effect.needs)
insert into wb.shop_items (key, kind, name, price, does, log, effect, ord) values
  ('googly', 'prank', 'Googly Eyes', 20, 'Every window in their tower gets googly eyes for a day. The books feel watched and behave: +10% Lore.',
   '%s stuck googly eyes on every window. The tower looks permanently surprised.', '{"art": "googly", "pct": {"lore": 0.1}, "hours": 24, "needs": "jokeshop"}', 101),
  ('chickens', 'prank', 'Rubber Chickens', 15, 'Rubber chickens dangle from every floor of their tower for a day. They squeak in the wind: +15% Odd Things.',
   '%s hung rubber chickens off every floor. The squeaking has not stopped.', '{"art": "chickens", "pct": {"odd": 0.15}, "hours": 24, "needs": "jokeshop"}', 102),
  ('cushion', 'prank', 'Whoopee Throne', 25, 'A whoopee cushion the size of a cart sits on their roof for a day. Every gust of wind is hilarious: +10% Mana.',
   '%s put an enormous whoopee cushion on the roof. Nobody can keep a straight face.', '{"art": "cushion", "pct": {"mana": 0.1}, "hours": 24, "needs": "jokeshop"}', 103),
  ('ghost', 'prank', 'A Very Polite Ghost', 20, 'A ghost in a bedsheet haunts their tower for a day, apologising constantly. Everyone cheers up: their Tea jumps a tenth.',
   '%s sent a very polite ghost. It said sorry for the draught.', '{"art": "ghost", "hours": 24, "tea_up": 0.1, "needs": "jokeshop"}', 104);

-- ---------------------------------------------------------------- words
-- what apprentices do there on their own time (see wb.routine)
insert into wb.pastimes (kind, n, doing, did) values
  ('nooks', 1, 'counting minions in the Minion Nooks', 'counted the minions in the Minion Nooks and lost count at forty'),
  ('nooks', 2, 'tucking a minion in in the Minion Nooks', 'tucked a purring minion into its nook'),
  ('gameroom', 1, 'playing knucklebones in the Game Room', 'played knucklebones in the Game Room'),
  ('gameroom', 2, 'losing at wizard chess in the Game Room', 'lost at wizard chess in the Game Room (the knight cheated)'),
  ('gameroom', 3, 'building a card castle in the Game Room', 'built a card castle in the Game Room, eleven storeys high'),
  ('sauna', 1, 'sweating in the Sauna', 'sat in the Sauna until I was a raisin'),
  ('sauna', 2, 'pouring water on the Sauna stones', 'poured water on the Sauna stones (too much)'),
  ('gym', 1, 'lifting a very small dumbbell in the Workout Room', 'lifted a very small dumbbell in the Workout Room, twice'),
  ('gym', 2, 'skipping rope in the Workout Room', 'skipped rope in the Workout Room until my hat fell off'),
  ('gym', 3, 'doing star jumps in the Workout Room', 'did star jumps in the Workout Room and saw actual stars'),
  ('laundry', 1, 'pairing up socks in the Laundry', 'paired up socks in the Laundry (three left over)'),
  ('laundry', 2, 'napping on the warm towels in the Laundry', 'napped on the warm towels in the Laundry'),
  ('pantry', 1, 'sneaking a snack from the Pantry', 'snuck a snack from the Pantry'),
  ('pantry', 2, 'counting the jam jars in the Pantry', 'counted the jam jars in the Pantry (one is missing, and it was me)'),
  ('jokeshop', 1, 'trying on fake noses in the Joke Shop', 'tried on every fake nose in the Joke Shop'),
  ('jokeshop', 2, 'practising pratfalls in the Joke Shop', 'practised pratfalls in the Joke Shop'),
  ('lostfound', 1, 'rummaging in the Lost and Found', 'rummaged in the Lost and Found and found my other glove'),
  ('lostfound', 2, 'trying on lost hats in the Lost and Found', 'tried on lost hats in the Lost and Found'),
  ('gallery', 1, 'listening to the portraits gossip in the Gallery', 'listened to the portraits gossip in the Portrait Gallery'),
  ('gallery', 2, 'having a staring contest with a portrait', 'had a staring contest with a portrait in the Gallery and lost'),
  ('ballroom', 1, 'dancing a jig in the Ballroom', 'danced a jig in the Ballroom'),
  ('ballroom', 2, 'waltzing with a mop in the Ballroom', 'waltzed with a mop in the Ballroom'),
  ('ballroom', 3, 'sliding across the Ballroom in socks', 'slid across the whole Ballroom in my socks'),
  ('hatroom', 1, 'trying on hats in the Hat Room', 'tried on forty hats in the Hat Room'),
  ('hatroom', 2, 'asking the old hats for advice in the Hat Room', 'asked the oldest hat in the Hat Room for advice (it said "hmm")'),
  ('trophy', 1, 'admiring the trophies in the Trophy Room', 'admired the trophies in the Trophy Room (one is a very good stick)'),
  ('trophy', 2, 'polishing a trophy they did not win', 'polished a trophy I did not win, lovingly'),
  ('owlery', 1, 'feeding the owls in the Owlery', 'fed the owls in the Owlery'),
  ('owlery', 2, 'writing a letter home in the Owlery', 'sent a letter home from the Owlery'),
  ('maze', 1, 'getting lost in the Hedge Maze', 'got lost in the Hedge Maze for an hour'),
  ('maze', 2, 'hiding in the Hedge Maze', 'hid in the Hedge Maze, though nobody was looking for me');

-- what they do there at work, for the diary
insert into wb.life_lines (kind, n, text) values
  ('work_nooks', 1, 'tucked minions into their nooks'), ('work_nooks', 2, 'fluffed the tiny pillows in the Minion Nooks'),
  ('work_nooks', 3, 'sang lullabies to the minions in the Nooks'),
  ('work_gameroom', 1, 'found all the missing dice in the Game Room'), ('work_gameroom', 2, 'refereed a very heated game of knucklebones'),
  ('work_gameroom', 3, 'glued the chess pieces back together in the Game Room'),
  ('work_sauna', 1, 'stoked the Sauna stove'), ('work_sauna', 2, 'fetched buckets of water for the Sauna'),
  ('work_sauna', 3, 'folded the Sauna towels into swans'),
  ('work_gym', 1, 'tidied the dumbbells in the Workout Room'), ('work_gym', 2, 'untangled the skipping ropes in the Workout Room'),
  ('work_gym', 3, 'shouted encouragement in the Workout Room'),
  ('work_laundry', 1, 'washed a mountain of robes in the Laundry'), ('work_laundry', 2, 'turned the mangle in the Laundry'),
  ('work_laundry', 3, 'hung the sheets out of the Laundry window'),
  ('work_pantry', 1, 'stacked the jam jars in the Pantry'), ('work_pantry', 2, 'chased a mouse out of the Pantry'),
  ('work_pantry', 3, 'labelled everything in the Pantry, twice'),
  ('work_jokeshop', 1, 'wound up the jack-in-the-boxes in the Joke Shop'), ('work_jokeshop', 2, 'tested whoopee cushions in the Joke Shop'),
  ('work_jokeshop', 3, 'baked custard pies (for throwing) in the Joke Shop'),
  ('work_lostfound', 1, 'sorted odd socks in the Lost and Found'), ('work_lostfound', 2, 'labelled lost umbrellas in the Lost and Found'),
  ('work_lostfound', 3, 'returned a lost wand to a very grateful goose'),
  ('work_gallery', 1, 'dusted the portraits in the Gallery'), ('work_gallery', 2, 'straightened every frame in the Portrait Gallery'),
  ('work_gallery', 3, 'settled an argument between two portraits'),
  ('work_ballroom', 1, 'polished the Ballroom floor'), ('work_ballroom', 2, 'tuned the Ballroom band'),
  ('work_ballroom', 3, 'counted the chandelier crystals in the Ballroom'),
  ('work_hatroom', 1, 'brushed the hats in the Hat Room'), ('work_hatroom', 2, 'found a hat for every head in the Hat Room'),
  ('work_hatroom', 3, 'put the grumpy hats on the top shelf'),
  ('work_trophy', 1, 'polished the trophies'), ('work_trophy', 2, 'wrote labels for the Trophy Room'),
  ('work_trophy', 3, 'made room in the Trophy Room for next time'),
  ('work_owlery', 1, 'fed the owls in the Owlery'), ('work_owlery', 2, 'sorted the post in the Owlery'),
  ('work_owlery', 3, 'swept owl feathers out of the Owlery'),
  ('work_maze', 1, 'trimmed the Hedge Maze'), ('work_maze', 2, 'rescued two lost apprentices from the Hedge Maze'),
  ('work_maze', 3, 'moved the Hedge Maze''s exit, just a little')
on conflict do nothing;

-- messes, by how bad they are
insert into wb.mess_lines (kind, level, text) values
  ('nooks', 1, 'Somebody put a minion in the wrong nook and it is sulking.'),
  ('nooks', 1, 'There is fluff everywhere. Minion fluff.'),
  ('nooks', 2, 'The minions have swapped every nook and nobody can find their own.'),
  ('nooks', 2, 'A pillow fight broke out in the Nooks and the minions won.'),
  ('nooks', 3, 'The minions have built one enormous shared nook and refuse to come out.'),
  ('nooks', 3, 'Every nook is full of acorns. Nobody knows why.'),
  ('gameroom', 1, 'The dice are under the sofa again.'),
  ('gameroom', 1, 'Someone left a game of knucklebones half finished and it is still going.'),
  ('gameroom', 2, 'The chess pieces have unionised.'),
  ('gameroom', 2, 'A card castle collapsed and the cards are everywhere.'),
  ('gameroom', 3, 'The board game has come to life and the Game Room is now its kingdom.'),
  ('gameroom', 3, 'There are marbles on every surface. Walking is an adventure.'),
  ('sauna', 1, 'The towels are damp and in a heap.'),
  ('sauna', 1, 'Somebody left their socks steaming on the stove.'),
  ('sauna', 2, 'The Sauna is so steamy nobody can find the door.'),
  ('sauna', 2, 'The stove rocks have rolled under the benches.'),
  ('sauna', 3, 'The Sauna is a cloud now. It drifts up and down the stairs.'),
  ('sauna', 3, 'Every bench is slippery and the bucket has gone missing.'),
  ('gym', 1, 'The skipping ropes are tangled.'),
  ('gym', 1, 'The dumbbells are not where they go.'),
  ('gym', 2, 'Somebody dropped a dumbbell and it has rolled off somewhere important.'),
  ('gym', 2, 'The Workout Room smells of very old socks.'),
  ('gym', 3, 'The skipping ropes have knotted themselves into a hammock and someone is asleep in it.'),
  ('gym', 3, 'The weights are stacked into a tower taller than the tower.'),
  ('laundry', 1, 'One sock is missing. As usual.'),
  ('laundry', 1, 'There are suds on the floor.'),
  ('laundry', 2, 'A red robe got in with the whites and now everything is pink.'),
  ('laundry', 2, 'The mangle ate a tablecloth.'),
  ('laundry', 3, 'The Laundry is waist-deep in bubbles.'),
  ('laundry', 3, 'Every sheet in the tower is on the washing line, and the line goes to the next tower.'),
  ('pantry', 1, 'Somebody has been at the biscuits.'),
  ('pantry', 1, 'The jam jars are in the wrong order.'),
  ('pantry', 2, 'A sack of flour burst and everyone looks like a ghost.'),
  ('pantry', 2, 'Mice have moved in and are running a small restaurant.'),
  ('pantry', 3, 'The Pantry is knee-deep in spilled porridge oats.'),
  ('pantry', 3, 'A cheese has escaped and is hiding somewhere in the tower.'),
  ('jokeshop', 1, 'There are whoopee cushions on every chair.'),
  ('jokeshop', 1, 'A jack-in-the-box keeps going off on its own.'),
  ('jokeshop', 2, 'Somebody threw the custard pies early.'),
  ('jokeshop', 2, 'The fake spiders have escaped. At least, we hope they are the fake ones.'),
  ('jokeshop', 3, 'The Joke Shop exploded in confetti and nobody can stop laughing.'),
  ('jokeshop', 3, 'Every door in the Joke Shop has a bucket of water on top.'),
  ('lostfound', 1, 'The lost things are getting more lost.'),
  ('lostfound', 1, 'The odd socks have been mixed up with the odd gloves.'),
  ('lostfound', 2, 'The Lost and Found has lost its own front door.'),
  ('lostfound', 2, 'Somebody tipped out every box looking for one earring.'),
  ('lostfound', 3, 'The Lost and Found is now itself lost. Nobody can find it.'),
  ('lostfound', 3, 'A hundred lost umbrellas opened at once.'),
  ('gallery', 1, 'A portrait is hanging crooked and complaining about it.'),
  ('gallery', 1, 'Somebody drew a moustache on a portrait.'),
  ('gallery', 2, 'The portraits are having a loud argument about the rain.'),
  ('gallery', 2, 'Half the portraits have swapped frames.'),
  ('gallery', 3, 'The portraits have all left their frames to visit each other.'),
  ('gallery', 3, 'Every portrait is upside down and sulking.'),
  ('ballroom', 1, 'There are scuff marks all over the dance floor.'),
  ('ballroom', 1, 'The chandelier is swinging a bit.'),
  ('ballroom', 2, 'The dance floor is covered in spilled punch.'),
  ('ballroom', 2, 'The band left their instruments everywhere.'),
  ('ballroom', 3, 'The Ballroom is one big conga line that will not stop.'),
  ('ballroom', 3, 'The chandelier is on the floor and the floor is on the chandelier.'),
  ('hatroom', 1, 'The hats are on the wrong pegs.'),
  ('hatroom', 1, 'A hat has gone off on its own.'),
  ('hatroom', 2, 'The hats are arguing about who is the tallest.'),
  ('hatroom', 2, 'Every hat has been tried on and thrown in a heap.'),
  ('hatroom', 3, 'The hats have stacked themselves into one enormous hat.'),
  ('hatroom', 3, 'A hat has eaten another hat. It is fine. It is a big hat.'),
  ('trophy', 1, 'The trophies are smudged with fingerprints.'),
  ('trophy', 1, 'A trophy has been turned round to face the wall.'),
  ('trophy', 2, 'Somebody used the biggest trophy as a soup tureen.'),
  ('trophy', 2, 'The shelf tipped and the trophies are in a heap.'),
  ('trophy', 3, 'Every trophy is full of frogspawn.'),
  ('trophy', 3, 'The trophies are lined up down the stairs like dominoes.'),
  ('owlery', 1, 'There are feathers in the post.'),
  ('owlery', 1, 'An owl has delivered a letter to itself.'),
  ('owlery', 2, 'The owls have mixed up every letter and parcel.'),
  ('owlery', 2, 'The Owlery floor is a carpet of feathers and mouse bits.'),
  ('owlery', 3, 'Every owl in the land has come to visit at once.'),
  ('owlery', 3, 'The owls are on strike and the post is piling up to the ceiling.'),
  ('maze', 1, 'The hedges need a trim.'),
  ('maze', 1, 'Somebody has left a trail of breadcrumbs through the Maze.'),
  ('maze', 2, 'The Maze has grown a new dead end overnight.'),
  ('maze', 2, 'Three apprentices are lost in the Maze and one of them is the gardener.'),
  ('maze', 3, 'The Hedge Maze has grown out of the window and into the floor above.'),
  ('maze', 3, 'Nobody can find the middle of the Maze, or the edges.');

-- ---------------------------------------------------------------- redefined (from the live definitions)
CREATE OR REPLACE FUNCTION wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer, upto timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float; tc jsonb := e->'teacups';
        here int := greatest(0, named - coalesce(t.tea_away, 0) + coalesce(t.tea_guests, 0));
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + here;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision; mess_pts int := 0; threat text := wb.mood_threat(t.wizard_id, upto); roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        brew double precision := 0; drink double precision; calm double precision := 0; target double precision; recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
        lvls int[] := coalesce(nullif(current_setting('wb.lvls', true), '')::int[],   -- wb.settle works these out once for all its steps
          (select array_agg(wb.floor_level(f.wizard_id, f.built_at) order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id));
        grow double precision := coalesce((e->>'level_bonus')::float, 0);
        mus timestamptz[] := (select array_agg(f.mess_until order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id);
        fade double precision := 3600 * (e->>'mess_fade_h')::float / men; works double precision[] := '{}';
        fe double precision := case when t.feast_until > upto then 1 + (e->>'bb_feast_pct')::float else 1 end;
        fx jsonb := (select coalesce(jsonb_agg(si.effect), '[]') from wb.sent_items s join wb.shop_items si on si.key = s.item
                     where s.to_id = t.wizard_id and s.at <= upto and s.until > upto);
        x jsonb; px jsonb := '{}'; kx jsonb := '{}'; hx jsonb := '{}'; bx double precision := 1; kk text;
begin
  -- pranks and gifts in effect: a share more of some resource or floor, a trickle per hour, better brewing
  for x in select * from jsonb_array_elements(fx) loop
    for kk in select jsonb_object_keys(coalesce(x->'pct', '{}')) loop px := px || jsonb_build_object(kk, coalesce((px->>kk)::float, 0) + (x->'pct'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'kind', '{}')) loop kx := kx || jsonb_build_object(kk, coalesce((kx->>kk)::float, 0) + (x->'kind'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'per_hour', '{}')) loop hx := hx || jsonb_build_object(kk, coalesce((hx->>kk)::float, 0) + (x->'per_hour'->>kk)::float); end loop;
    bx := bx + coalesce((x->>'brew')::float, 0);
  end loop;
  -- a messy floor works less, and a Disaster not at all
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    works := works || (e->'mess_work'->>wb.mess_level(mus[i], upto, fade))::float;
    mess_pts := mess_pts + wb.mess_level(mus[i], upto, fade);
  end loop;
  -- Mood: mostly the Tea, partly a tidy tower and no trouble on the way. Happy apprentices work faster.
  mood := 0.6 + 0.6 * wb.mood_level(t.tea, mess_pts, threat);
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * works[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  -- the Music Room lifts everyone's mood
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'music' then mood := mood + (e->>'music')::float * staff[i] * works[i]; end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1)) * works[i] * (1 + coalesce((kx->>kinds[i])::float, 0));   -- older floors work better, messy ones worse, pranked ones better
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if e->'lore' ? kinds[i] then lore := lore + s * (e->'lore'->>kinds[i])::float * a * mood * roof * wis; end if;
    if tc->'brew' ? kinds[i] then brew := brew + s * (tc->'brew'->>kinds[i])::float * a * men; end if;
    if tc->'calm_floors' ? kinds[i] then calm := calm + (tc->'calm_floors'->>kinds[i])::float; end if;   -- Bathhouse, Sauna, Game Room, Workout Room, Ballroom
    if e->'blades' ? kinds[i] then blades := blades + s * (e->'blades'->>kinds[i])::float * a * mood * roof * mig; end if;
    if e->'odd' ? kinds[i] then odd := odd + s * (e->'odd'->>kinds[i])::float * a * mood * roof * mis; end if;
    if e->'extra_mana' ? kinds[i] then mana := mana + s * (e->'extra_mana'->>kinds[i])::float * a * mood * roof; end if;
    if e->'conjure' ? kinds[i] then recruit := recruit + s * (e->'conjure'->>kinds[i])::float * a * mood * wis; end if;
    if kinds[i] = 'workshop' then tinker := tinker + s * (e->>'workshop')::float * a; end if;
    if kinds[i] in ('library', 'scriptorium') then pages := pages + s * (e#>>'{research,scribe_rate}')::float * a * mood * wis; end if;
  end loop;
  -- a victory feast after a routed Big Bad
  mana := mana * fe; lore := lore * fe; odd := odd * fe; blades := blades * fe;
  mana := mana * (1 + coalesce((px->>'mana')::float, 0)) + coalesce((hx->>'mana')::float, 0) / 60;
  lore := lore * (1 + coalesce((px->>'lore')::float, 0)) + coalesce((hx->>'lore')::float, 0) / 60;
  odd := odd * (1 + coalesce((px->>'odd')::float, 0)) + coalesce((hx->>'odd')::float, 0) / 60;
  blades := blades * (1 + coalesce((px->>'blades')::float, 0)) + coalesce((hx->>'blades')::float, 0) / 60;
  brew := brew * bx;
  -- research upgrades
  mana := mana * (1 + 0.1 * coalesce((lv->>'cauldrons')::int, 0));
  lore := lore * (1 + 0.1 * coalesce((lv->>'quills')::int, 0));
  odd := odd * (1 + 0.15 * coalesce((lv->>'charms')::int, 0));
  tinker := tinker * (1 + 0.15 * coalesce((lv->>'scaffolds')::int, 0));
  if t.conjuring then recruit := recruit + (e->>'conjure_rate')::float * named * mood * wis; end if;
  -- Tea: whoever is on the kettle today, against everyone's thirst
  brew := brew * coalesce(t.duty_mult, 1);
  drink := (t.minions * (tc->>'drink_minion')::float + here * (tc->>'drink_named')::float)
           * (1 - least((tc->>'bath_calm_max')::float, calm))
           * greatest(0, 1 - (tc->>'teapot_cut')::float * coalesce((lv->>'teapot')::int, 0));
  target := case when drink <= 0 then 1 else least(1, brew / drink) end;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades,
    'tea', sign(target - t.tea) * least(abs(target - t.tea), (tc->>'drift')::float / 60), 'tea_target', target, 'brew', brew, 'drink', drink, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood, 'mess_pts', mess_pts, 'threat', threat, 'works', to_jsonb(works), 'feast', fe > 1);
end $function$;

CREATE OR REPLACE FUNCTION wb.settle(wid uuid, upto timestamp with time zone DEFAULT now())
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; st jsonb; kinds text[]; named int;
        mins double precision; steps int; dt double precision; r jsonb; i int; cap int; nf int;
        new_kinds text[] := '{}'; nm text; q text; need int;
        tc jsonb := e->'teacups'; step_at timestamptz; h bigint; tgt double precision; awake boolean;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return t; end if;
  perform set_config('wb.wizard', wid::text, true);
  select * into w from wb.wizards where id = wid;
  st := wb.tower_stats(wid);
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  -- who is off for tea, who is staying here for it, and whose turn on the kettle today
  t.tea_away := (select count(*) from wb.apprentices a where a.wizard_id = wid and a.away_since is not null);
  t.tea_guests := (select count(*) from wb.apprentices a where a.away_to = wid and a.away_since is not null);
  t := wb.tea_duty(t, wb.pacific_day(upto));
  mins := least(extract(epoch from (upto - t.settled_at)) / 60.0, (e->>'cap_hours')::float * 60);
  if mins > 0 then
    steps := greatest(1, least(240, ceil(mins)::int)); dt := mins / steps;
    -- floor levels change once a day at most, so work them out once instead of in every step's wb.rates
    perform set_config('wb.lvls', coalesce((select array_agg(wb.floor_level(f.wizard_id, f.built_at) order by f.idx)
      from wb.floors f where f.wizard_id = wid), '{}')::text, true);
    for i in 1..steps loop
      r := wb.rates(t, kinds, st, w.look->>'school', named, t.settled_at + make_interval(secs => (i - 0.5) * dt * 60));
      t.mana := t.mana + dt * (r->>'mana')::float;
      t.lore := t.lore + dt * (r->>'lore')::float;
      t.odd := t.odd + dt * (r->>'odd')::float;
      t.blades := t.blades + dt * (r->>'blades')::float;
      -- Tea drifts toward what the tower brews against what it drinks; never under 40% while the wizard is away
      step_at := t.settled_at + make_interval(secs => i * dt * 60);
      awake := wb.tea_active(wid, step_at);
      tgt := (r->>'tea_target')::float;
      if not awake then tgt := greatest(tgt, (tc->>'away_floor')::float); end if;
      t.tea := least(1, greatest(0, case when t.tea < tgt then least(tgt, t.tea + dt * (tc->>'drift')::float / 60)
                                         else greatest(tgt, t.tea - dt * (tc->>'drift')::float / 60) end));
      t.tea_low_since := case when t.tea < (tc->>'jittery')::float then coalesce(t.tea_low_since, step_at) end;
      t.tea_ok_since := case when t.tea >= (tc->>'home_at')::float then coalesce(t.tea_ok_since, step_at) end;
      -- a Frazzled tower has an accident now and then, about once in six hours (Frazzled is the Mood: Tea, mess and trouble)
      h := floor(extract(epoch from step_at) / 3600);
      if awake and wb.mood_level(t.tea, (r->>'mess_pts')::int, r->>'threat') < (tc->>'jittery')::float and h is distinct from t.chaos_hour then
        t.chaos_hour := h;
        if wb.pick(wid::text || ':' || h || ':chaos', (tc->>'chaos')::int) = 0 then perform wb.tea_chaos_event(wid, step_at); end if;
      end if;
      cap := wb.beds(array_length(kinds, 1), wid);
      t.minions := least(greatest(cap, t.minions), t.minions + dt * (r->>'minions')::float);
      if not t.conjuring and t.minions >= (e->>'conjure_at')::float then
        t.conjuring := true;
        insert into wb.chronicle (at, text, kind) values (t.settled_at + make_interval(secs => i * dt * 60),
          format('In this year the apprentices of %s learned to conjure minions, and the tower grew noisy.', w.name), 'tower');
      end if;
      if t.building is not null then
        t.building := jsonb_set(t.building, '{done}', to_jsonb(least((t.building->>'need')::float, (t.building->>'done')::float + dt * (r->>'stones')::float)));
        if (t.building->>'done')::float >= (t.building->>'need')::float then
          kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
          insert into wb.chronicle (at, text, kind) values (t.settled_at + make_interval(secs => i * dt * 60),
            format('In this year a %s was raised upon the tower of %s.', wb.floor_name(t.building->>'kind'), w.name), 'tower');
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
          t.building := null;
        end if;
      end if;
      -- scribes turn the pages of the current research; the Archivist starts the next one
      if t.research is not null then
        t.research := jsonb_set(t.research, '{done}', to_jsonb(least((t.research->>'need')::float, (t.research->>'done')::float + dt * (r->>'pages')::float)));
      end if;
      t := wb.finish_research(t, w, t.settled_at + make_interval(secs => i * dt * 60));
      if t.archivist and t.research is null then t := wb.archivist_picks(t); end if;
      -- the Foreman builds what is queued first, and picks only when the queue is empty
      if t.foreman and t.building is null
         and t.mana >= wb.kind_cost(kinds, coalesce(t.queue[1], wb.next_floor(kinds, w.look->>'school'))) then
        nf := array_length(kinds, 1);
        t.mana := t.mana - wb.kind_cost(kinds, coalesce(t.queue[1], wb.next_floor(kinds, w.look->>'school')));
        if coalesce(array_length(t.queue, 1), 0) > 0 then
          t.building := jsonb_build_object('kind', t.queue[1], 'need', wb.floor_work(nf), 'done', 0, 'by', 'queue');
          t.queue := t.queue[2:];
        else
          t.building := jsonb_build_object('kind', wb.next_floor(kinds, w.look->>'school'), 'need', wb.floor_work(nf), 'done', 0, 'by', 'foreman');
        end if;
      end if;
    end loop;
    perform set_config('wb.lvls', '', true);
  end if;
  -- a floor whose last stone was laid by hand
  if t.building is not null and (t.building->>'done')::float >= (t.building->>'need')::float then
    kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
    insert into wb.chronicle (text, kind) values (format('In this year a %s was raised upon the tower of %s.', wb.floor_name(t.building->>'kind'), w.name), 'tower');
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
    t.building := null;
  end if;
  -- research finished by hand
  t := wb.finish_research(t, w, now());
  -- the Foreman starts a floor right away when you queue one (no time has passed)
  if t.foreman and t.building is null and coalesce(array_length(t.queue, 1), 0) > 0
     and t.mana >= wb.kind_cost(kinds, t.queue[1]) then
    nf := array_length(kinds, 1);
    t.mana := t.mana - wb.kind_cost(kinds, t.queue[1]);
    t.building := jsonb_build_object('kind', t.queue[1], 'need', wb.floor_work(nf), 'done', 0, 'by', 'queue');
    t.queue := t.queue[2:];
  end if;
  -- floors finished while settling
  nf := (select coalesce(max(idx), -1) from wb.floors where wizard_id = wid);
  for i in 1..coalesce(array_length(new_kinds, 1), 0) loop
    insert into wb.floors (wizard_id, idx, kind) values (wid, nf + i, new_kinds[i]);
  end loop;
  -- named apprentices arrive at minion-count milestones (up to 12 in all)
  need := 1 + (select count(*) from jsonb_array_elements_text(e->'named_at') m where m::float <= t.minions);
  while named < least(need, 12) loop
    select n.name into nm from wb.apprentice_names n
      where n.name not in (select a.name from wb.apprentices a where a.wizard_id = wid) order by random() limit 1;
    select quirk into q from wb.quirks order by random() limit 1;
    insert into wb.apprentices (wizard_id, name, quirk) values (wid, coalesce(nm, 'Apprentice ' || (named + 1)), q);
    insert into wb.chronicle (text, kind) values (format('In this year the apprentice %s came to the tower of %s, and %s.', coalesce(nm, 'Nobody'), w.name, q), 'apprentice');
    named := named + 1;
  end loop;
  -- apprentices off for tea, and home again
  t := wb.tea_moves(t, w, upto);
  t.settled_at := upto;
  update wb.towers set mana = t.mana, lore = t.lore, odd = t.odd, blades = t.blades, minions = t.minions, tea = t.tea,
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring, queue = t.queue, research = t.research, levels = t.levels,
    tea_low_since = t.tea_low_since, tea_ok_since = t.tea_ok_since, chaos_hour = t.chaos_hour,
    duty_day = t.duty_day, duty_id = t.duty_id, duty_mult = t.duty_mult, tea_away = t.tea_away, tea_guests = t.tea_guests where wizard_id = wid;
  return t;
end $function$;

CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; tc jsonb := e->'teacups'; tgt double precision; fl jsonb; today date := wb.pacific_day(now());
        mnow int := (extract(hour from now() at time zone 'America/Los_Angeles') * 60 + extract(minute from now() at time zone 'America/Los_Angeles'))::int;
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') into fl from wb.floors f where f.wizard_id = wid;
  select count(*) into named from wb.apprentices where wizard_id = wid;
  t.tea_away := (select count(*) from wb.apprentices a where a.wizard_id = wid and a.away_since is not null);
  t.tea_guests := (select count(*) from wb.apprentices a where a.away_to = wid and a.away_since is not null);
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  tgt := (r->>'tea_target')::float;
  if not wb.tea_active(wid, now()) then tgt := greatest(tgt, (tc->>'away_floor')::float); end if;
  return (jsonb_build_object(
    'id', wid, 'name', w.name, 'title', w.title, 'look', w.look, 'you', wid = viewer, 'stats', st,
    'affinity', wb.affinity(w.look->>'school'),
    'at', t.settled_at,
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf, wid), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'nooks_floor', (e->>'nooks_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'level', wb.floor_level(wid, f.built_at), 'days', wb.floor_days(wid, f.built_at),
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end,
                 'mess_level', wb.mess_level(f.mess_until, now(), wb.mess_fade(st)),
                 'mess_text', case when wb.mess_level(f.mess_until, now(), wb.mess_fade(st)) > 0
                   then wb.mess_text(f.kind, wb.mess_level(f.mess_until, now(), wb.mess_fade(st)), wid::text || f.idx || f.mess) end,
                 'works', (r->'works'->>(f.idx))::float) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'away', a.away_since is not null,
        -- their own floor, and where today's routine has them right now (wb.routine)
        'work', case when nf > 0 then (fl->((a.n % nf)::int)->>'idx')::int end, 'at', (rt.b->>'idx')::int, 'what', rt.b->>'what', 'doing', rt.b->>'doing',
        'until', wb.routine_at(today, (rt.b->>'to')::int)) order by a.id), '[]')
      from (select x.*, row_number() over (order by x.id) - 1 as n from wb.apprentices x where x.wizard_id = wid) a
      left join lateral (select case when a.away_since is null and nf > 0 then wb.routine_now(wb.routine(a.id, today, fl, (fl->((a.n % nf)::int)->>'idx')::int,
          exists (select 1 from wb.life_marks m where m.apprentice_id = a.id and m.day = today and m.kind = 'sick'), mnow)) end as b) rt on true),
    'building', t.building, 'floor_cost', wb.floor_cost(nf), 'kind_growth', (e->>'same_kind_growth')::float,
    'conjuring', t.conjuring, 'conjure_at', (e->>'conjure_at')::int,
    'builders', nf >= (e->>'builders_after')::int, 'builders_after', (e->>'builders_after')::int,
    'foreman', t.foreman, 'foreman_lore', (e->>'foreman_lore')::int,
    'heart', t.foreman or 'hall' = any(kinds), 'heart_lore', (e->>'heart_lore')::int,
    'next_floor', wb.next_floor(kinds, w.look->>'school'),
    'unlocks', e->'unlock',
    'queue', to_json(t.queue), 'queue_slots', wb.queue_slots(t.clipboard), 'clipboard', t.clipboard,
    'clipboard_lore', case when t.clipboard < jsonb_array_length(e->'clipboard_lore') then (e->'clipboard_lore'->>t.clipboard)::int end,
    'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at
  ) || jsonb_build_object(
    'x', t.x, 'y', t.y,
    'teacup', jsonb_build_object('mood', wb.tea_mood(wb.mood_level(t.tea, (r->>'mess_pts')::int, r->>'threat')),
      'level', wb.mood_level(t.tea, (r->>'mess_pts')::int, r->>'threat'), 'mess_pts', r->'mess_pts', 'threat', r->'threat',
      'tidy', wb.mood_tidy((r->>'mess_pts')::int), 'weights', wb.cfg('econ')->'mood', 'target', tgt, 'brew', r->'brew', 'drink', r->'drink', 'drift', (tc->>'drift')::float,
      'kettle', (tc->>'kettle')::float, 'kettle_at', t.kettle_at + make_interval(secs => (tc->>'kettle_secs')::int),
      'pot', (tc->>'pot')::float, 'pot_mana', (tc->>'pot_mana')::int, 'party', (tc->>'party')::float,
      'tearoom', 'tearoom' = any(kinds), 'party_ready', t.party_day is distinct from wb.pacific_day(now()),
      'duty', (select a.name from wb.apprentices a where a.id = t.duty_id and t.duty_day = wb.pacific_day(now())),
      'away', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'at', coalesce(o.name || '''s tower', 'the Crossroads Teahouse')) order by a.id), '[]')
               from wb.apprentices a left join wb.wizards o on o.id = a.away_to where a.wizard_id = wid and a.away_since is not null),
      'guests', (select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'from', o.name) order by a.id), '[]')
                 from wb.apprentices a join wb.wizards o on o.id = a.wizard_id where a.away_to = wid and a.away_since is not null)),
    'spells', wb.spellbook_view(wid), 'plan', coalesce((select to_jsonb(p.spells) from wb.plans p where p.wizard_id = wid), '[]'::jsonb), 'plan_slots', (wb.cfg('econ')->>'plan_slots')::int,
    'defenses', wb.defenses_view(wid), 'defense_slots', wb.defense_slots(nf), 'defense_lore', wb.defense_cost(wid),
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'feast_until', case when t.feast_until > now() then t.feast_until end,
    'decor', (select coalesce(jsonb_agg(d.key order by d.at), '[]') from wb.decor d where d.wizard_id = wid),
    'pranks', (select coalesce(jsonb_agg(jsonb_build_object('item', s.item, 'kind', i.kind, 'name', i.name, 'does', i.does, 'art', i.effect->>'art',
                 'from', z.name, 'until', s.until) order by s.at), '[]')
               from wb.sent_items s join wb.shop_items i on i.key = s.item join wb.wizards z on z.id = s.from_id where s.to_id = wid and s.until > now()),
    'no_pranks', w.no_pranks, 'shop', wb.shop_view(wid, viewer), 'mess_fade_h', round((wb.mess_fade(st) / 3600)::numeric, 1),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ))::json;
end $function$;

CREATE OR REPLACE FUNCTION public.wb_act(spell text, act text, n integer DEFAULT 1, kind text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; b wb.bigbads; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  st := wb.tower_stats(w.id); k := (e->>'stat_k')::float;
  select count(*) into nf from wb.floors where wizard_id = w.id;
  select count(*) into named from wb.apprentices where wizard_id = w.id;
  if act in ('conjure', 'stone', 'page') then
    -- clicks arrive in batches; no more than a few a second since the last batch
    most := least(120, greatest(1, ceil(extract(epoch from (now() - t.click_at)) * (e->>'clicks_per_sec')::float)::int));
    n := least(greatest(coalesce(n, 1), 1), most)::int;
    boost := 1 + 0.25 * coalesce((t.levels->>'knack')::int, 0);   -- The Knack: every click counts for more
    if act = 'page' then
      if t.research is null then perform wb.fail('Nothing is being researched. Pick something to study first.'); end if;
      update wb.towers set research = jsonb_set(research, '{done}', to_jsonb(least((research->>'need')::float,
          (research->>'done')::float + n * boost * (1 + k * (st->>'wisdom')::float)))), click_at = now()
        where wizard_id = w.id;
    elsif act = 'conjure' then
      if t.minions >= wb.beds(nf, w.id) then perform wb.fail('Every nook is full of minions. Build another floor first.'); end if;
      update wb.towers set minions = least(wb.beds(nf, w.id), minions + n * boost * (e->>'click_minions')::float * (1 + k * (st->>'wisdom')::float)), click_at = now() where wizard_id = w.id;
    else
      if t.building is null then perform wb.fail('Nothing is being built. Start a floor first.'); end if;
      update wb.towers set building = jsonb_set(building, '{done}', to_jsonb(least((building->>'need')::float,
          (building->>'done')::float + n * boost * (e->>'click_stones')::float * (1 + k * (st->>'might')::float)))), click_at = now()
        where wizard_id = w.id;
    end if;
    perform wb.settle(w.id);   -- finishes a floor or a study if that was the last stone or page
  elsif act = 'build' then
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf < wb.floor_unlock(kind) then perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if t.building is not null then perform wb.fail('One floor at a time. The builders insist.'); end if;
    if t.mana < wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), kind) then
      perform wb.fail(format('Not enough Mana for another %s yet.', wb.floor_name(kind))); end if;
    update wb.towers set mana = mana - wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), wb_act.kind),
      building = jsonb_build_object('kind', kind, 'need', wb.floor_work(nf), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'foreman' then
    if t.foreman then perform wb.fail('You already have a Foreman. One is plenty.'); end if;
    if t.lore < (e->>'foreman_lore')::float then perform wb.fail(format('A Foreman wants %s Lore before they will sign on.', e->>'foreman_lore')); end if;
    update wb.towers set lore = lore - (e->>'foreman_lore')::float, foreman = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year %s hired a Foreman, who arrived with a clipboard and opinions.', w.name), 'tower');
  elsif act = 'queue' then
    if not t.foreman then perform wb.fail('Only a Foreman keeps a building queue. Hire one first.'); end if;
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf + coalesce(array_length(t.queue, 1), 0) + (case when t.building is null then 0 else 1 end) < wb.floor_unlock(kind) then
      perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if coalesce(array_length(t.queue, 1), 0) >= wb.queue_slots(t.clipboard) then perform wb.fail('The Foreman''s clipboard is full. Wait for a floor to start, or get a bigger clipboard.'); end if;
    update wb.towers set queue = queue || kind where wizard_id = w.id;
    perform wb.settle(w.id);   -- starts it now if the builders are free and there is Mana
  elsif act = 'unqueue' then
    if n is null or n < 1 or n > coalesce(array_length(t.queue, 1), 0) then perform wb.fail('That is not on the Foreman''s list.'); end if;
    update wb.towers set queue = queue[:n-1] || queue[n+1:] where wizard_id = w.id;
  elsif act = 'clipboard' then
    if not t.foreman then perform wb.fail('A clipboard is no use without a Foreman to hold it.'); end if;
    if t.clipboard >= jsonb_array_length(e->'clipboard_lore') then perform wb.fail('The Foreman''s clipboard is already as big as a door.'); end if;
    if t.lore < (e->'clipboard_lore'->>t.clipboard)::float then perform wb.fail(format('A bigger clipboard costs %s Lore.', e->'clipboard_lore'->>t.clipboard)); end if;
    update wb.towers set lore = lore - (e->'clipboard_lore'->>t.clipboard)::float, clipboard = clipboard + 1 where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year the Foreman of %s was given a bigger clipboard, and wept openly.', w.name), 'tower');
  elsif act = 'research' then
    select * into u from wb.upgrades where key = kind;
    if u.key is null then perform wb.fail('The scribes have never heard of that.'); end if;
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind in ('library', 'scriptorium')) then perform wb.fail('Research needs a Library or a Scriptorium.'); end if;
    if t.research is not null then perform wb.fail('The scribes are already studying something. One book at a time.'); end if;
    lvl := coalesce((t.levels->>u.key)::int, 0);
    if lvl >= u.max then perform wb.fail(format('%s is already as good as it gets.', u.name)); end if;
    if t.lore < wb.research_cost(lvl) then perform wb.fail(format('That study costs %s Lore.', wb.research_cost(lvl))); end if;
    update wb.towers set lore = lore - wb.research_cost(lvl),
      research = jsonb_build_object('key', u.key, 'need', wb.research_pages(lvl), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'archivist' then
    if t.archivist then perform wb.fail('You already have an Archivist. They would only argue.'); end if;
    if t.lore < (e#>>'{research,archivist_lore}')::float then perform wb.fail(format('An Archivist wants %s Lore before they will sign on.', e#>>'{research,archivist_lore}')); end if;
    update wb.towers set lore = lore - (e#>>'{research,archivist_lore}')::float, archivist = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year %s hired an Archivist, who alphabetized the apprentices.', w.name), 'tower');
  elsif act = 'pledge' then
    -- pour Mana into the shared Ward against the coming Big Bad (Wisdom makes each drop count for more)
    select * into b from wb.bigbads where outcome is null order by arrives_at limit 1;
    if b.id is null then perform wb.fail('The horizon is quiet. There is nothing to pledge against yet.'); end if;
    if b.arrives_at <= now() then perform wb.fail('The siege has begun and the Ward is set. Cast a spell instead.'); end if;
    n := least(coalesce(n, 0), floor(t.mana)::int);
    if n < 1 then perform wb.fail('Not enough Mana to pledge.'); end if;
    update wb.towers set mana = mana - n where wizard_id = w.id;
    insert into wb.bigbad_pledges (bigbad_id, wizard_id, mana) values (b.id, w.id, n)
      on conflict (bigbad_id, wizard_id) do update set mana = wb.bigbad_pledges.mana + excluded.mana;
    update wb.bigbads set ward = ward + n * (e->>'ward_per_mana')::float * (1 + k * (st->>'wisdom')::float) where id = b.id;
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $function$;

CREATE OR REPLACE FUNCTION wb.shop_view(wid uuid, viewer uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select case when v.wizard_id is null then null else jsonb_build_object(
    'odd', v.odd,
    'off', round(100 * (1 - wb.shop_price(1000, st) / 1000.0)),
    'prank_ready', wb.prank_ready(viewer),
    'items', (select jsonb_agg(jsonb_build_object('key', i.key, 'kind', i.kind, 'name', i.name, 'price', wb.shop_price(i.price, st), 'does', i.does,
                'needs', i.effect->>'needs', 'locked', i.effect ? 'needs' and not exists (select 1 from wb.floors f where f.wizard_id = viewer and f.kind = i.effect->>'needs'),
                'owned', exists (select 1 from wb.decor d where d.wizard_id = viewer and d.key = i.key),
                'active', exists (select 1 from wb.sent_items s where s.to_id = wid and s.item = i.key and s.until > now())) order by i.ord)
              from wb.shop_items i)) end
  from (select t.*, wb.tower_stats(viewer) st from wb.towers t where t.wizard_id = viewer) v
  right join (select 1) one on true
$function$;

CREATE OR REPLACE FUNCTION public.wb_shop(spell text, item text, tower uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); mine wb.towers; there wb.towers; i wb.shop_items; price int; ef jsonb; who bigint; whon text;
        pname text; extra text := ''; r double precision; tgt uuid;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'shop', 60, '1 hour') then perform wb.fail('The shopkeeper needs a little sit-down. Try again later.'); end if;
  select * into i from wb.shop_items s where s.key = wb_shop.item;
  if i.key is null then perform wb.fail('The shop has never heard of that.'); end if;
  -- the Joke Shop's pranks need one in your own tower
  if i.effect ? 'needs' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = i.effect->>'needs') then
    perform wb.fail(format('That one needs a %s in your tower.', wb.floor_name(i.effect->>'needs')));
  end if;
  price := wb.shop_price(i.price, wb.tower_stats(w.id));
  ef := i.effect;
  if i.kind = 'decoration' then
    if exists (select 1 from wb.decor d where d.wizard_id = w.id and d.key = i.key) then perform wb.fail('Your tower already has one.'); end if;
    if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
    insert into wb.decor (wizard_id, key) values (w.id, i.key);
    update wb.towers set odd = odd - price where wizard_id = w.id;
    return wb.tower_view(w.id, w.id);
  end if;
  -- pranks and gifts go to another wizard
  if tower is null or tower = w.id then perform wb.fail('Pranks and gifts are for other wizards.'); end if;
  select * into there from wb.towers t where t.wizard_id = tower;
  if there.wizard_id is null then perform wb.fail('There is no tower there.'); end if;
  if i.kind = 'prank' then
    if (select z.no_pranks from wb.wizards z where z.id = tower) then perform wb.fail('A No Pranks gnome stands guard here. Send a gift instead.'); end if;
    if not wb.prank_ready(w.id) then perform wb.fail('One prank a day. Your next one is ready tomorrow.'); end if;
    if exists (select 1 from wb.sent_items s where s.to_id = tower and s.item = i.key and s.until > now()) then
      perform wb.fail('They already have one of those. Try something else.');
    end if;
  end if;
  if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
  there := wb.settle(tower);   -- what they made before it arrived, at the old rates
  update wb.towers set odd = odd - price where wizard_id = w.id;
  insert into wb.sent_items (item, from_id, to_id, until) values (i.key, w.id, tower, now() + make_interval(hours => coalesce((ef->>'hours')::int, 0)));
  -- what it does right away
  if ef ? 'give' then
    update wb.towers set mana = mana + coalesce((ef#>>'{give,mana}')::float, 0), lore = lore + coalesce((ef#>>'{give,lore}')::float, 0),
      blades = blades + coalesce((ef#>>'{give,blades}')::float, 0) where wizard_id = tower;
  end if;
  if ef ? 'tea' then update wb.towers set tea = greatest(tea, (ef->>'tea')::float) where wizard_id = tower; end if;
  if ef ? 'tea_up' then update wb.towers set tea = least(1, tea + (ef->>'tea_up')::float) where wizard_id = tower; end if;
  if ef ? 'decor' then insert into wb.decor (wizard_id, key) values (tower, ef->>'decor') on conflict do nothing; end if;
  if ef ? 'crate' then
    r := random();
    if r < 0.34 then extra := (60 + floor(random() * 61))::int || ' Mana'; update wb.towers set mana = mana + split_part(extra, ' ', 1)::int where wizard_id = tower;
    elsif r < 0.67 then extra := (20 + floor(random() * 21))::int || ' Lore'; update wb.towers set lore = lore + split_part(extra, ' ', 1)::int where wizard_id = tower;
    else extra := (8 + floor(random() * 8))::int || ' Blades'; update wb.towers set blades = blades + split_part(extra, ' ', 1)::int where wizard_id = tower; end if;
  end if;
  -- an apprentice of theirs takes it to heart
  if ef ? 'pet' or ef ? 'diary' then
    select a.id, a.name into who, whon from wb.apprentices a where a.wizard_id = tower and a.away_since is null order by random() limit 1;
    if who is not null and ef ? 'pet' then
      pname := ef->'pet'->'names'->>(floor(random() * jsonb_array_length(ef->'pet'->'names')))::int;
      insert into wb.pets (apprentice_id, kind, name, from_id) values (who, ef#>>'{pet,kind}', pname, w.id);
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()),
        format('A present came from %s today: %s. I have called it %s.', w.name,
          case ef#>>'{pet,kind}' when 'frog' then 'a frog' when 'cat' then 'a cat, or rather I came with the cat' else 'a very good stick' end, pname));
      extra := whon;
    elsif who is not null then
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()), ef->>'diary');
    end if;
    if extra = '' then extra := 'somebody'; end if;
  end if;
  -- their tower log hears of it
  if ef ? 'forecast' then
    insert into wb.chronicle (text, kind, wizard_id) values ((select f.text from wb.fake_forecasts f order by random() limit 1), 'tower', tower);
  end if;
  if i.log is not null then
    insert into wb.chronicle (text, kind, wizard_id) values ('In this year ' || format(i.log, w.name, extra), 'tower', tower);
  end if;
  return wb.tower_view(tower, w.id);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_apprentice(spell text, id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); a wb.apprentices; f wb.floors; today date := (now() at time zone 'America/Los_Angeles')::date;
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  if a.id is null then perform wb.fail('Nobody by that name works here.'); end if;
  perform wb.write_diary(a.id);
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  f := wb.apprentice_floor(a.id);
  return json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'tower', a.wizard_id, 'joined_at', a.joined_at,
    'likes', a.likes, 'fear', a.fear, 'goal', a.goal, 'strength', a.strength, 'weakness', a.weakness,
    'home', a.home, 'before', a.before, 'why', a.why, 'story', a.story,
    'floor', json_build_object('idx', f.idx, 'kind', f.kind),
    -- today so far, with real times, and where they are now
    'today', (select jsonb_build_object('off', x.r->'off', 'owl', x.r->'owl', 'dorm', x.r->'dorm', 'now', wb.routine_now(x.r),
                'blocks', (select jsonb_agg(b || jsonb_build_object('start', wb.routine_at(today, (b->>'from')::int), 'end', wb.routine_at(today, (b->>'to')::int))
                                            order by (b->>'from')::int) from jsonb_array_elements(x.r->'blocks') b
                            -- only what has happened so far: nobody gets to read ahead
                            where wb.routine_at(today, (b->>'from')::int) <= now()))
              from (select wb.routine_of(a.id, today) r) x where a.away_since is null),
    'now', (select coalesce(json_agg(case m.kind when 'sick' then 'has ' || (e.extra->>'name')
                                                 when 'fad' then 'into ' || (e.extra->>'name')
                                                 else 'not speaking to ' || o.name end order by m.kind), '[]')
            from wb.life_marks m join wb.life_events e on e.key = m.key left join wb.apprentices o on o.id = m.other
            where m.apprentice_id = a.id and m.day = today and m.kind <> 'rival' and (m.step < m.len or m.kind = 'sick')),
    'people', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'kind', b.kind, 'since', b.since) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id order by x.day desc limit 14) d),
    'pets', (select coalesce(json_agg(json_build_object('kind', p.kind, 'name', p.name, 'from', z.name, 'at', p.at) order by p.at), '[]')
             from wb.pets p left join wb.wizards z on z.id = p.from_id where p.apprentice_id = a.id),
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;
