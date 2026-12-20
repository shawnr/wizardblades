-- Thirty-five more attackers (Shawn's ideas first: frisbee golfers, unicorns with notes on their portrayal,
-- orcs into shares, medusas for better coffee, a pegasus looking for its rider, a cyclops investment
-- circle and a goblin craft circle; the rest made up to match). Nine of them come alone.
--
-- Each foe now has a temperament:
--   size_k  how big a band it sends for the towers it is after (1 = as before)
--   nerve   how easily tricks rattle it (1 = as before; 0.5 shrugs off half of it, 1.4 scares easily)
-- and a hint, one dry line for the Codex and the attack card, so players can tell a stubborn band
-- from a nervous one without seeing numbers. plural says whether the name "are" or "is" coming.

alter table wb.foes add column plural boolean not null default false,
  add column size_k double precision not null default 1 check (size_k between 0.5 and 2),
  add column nerve double precision not null default 1 check (nerve between 0.2 and 2),
  add column hint text;

update wb.foes set plural = true where key in ('auditors', 'knights', 'weeds');
update wb.foes f set hint = h.hint from (values
  ('damp', 'Weather, more or less. Hard to argue with.'),
  ('auditors', 'Thorough. They will want receipts.'),
  ('knights', 'Armoured, and mostly in the way.'),
  ('dragon', 'Comes alone. Sensitive about its poem.'),
  ('weeds', 'Many of them, and they keep growing.'),
  ('choir', 'Sincere and loud.'),
  ('rivals', 'Wizards like you, but worse at it.'),
  ('geese', 'Geese.'),
  ('griffin', 'Comes alone. Has a library book to find.'),
  ('wyvern', 'Comes alone. Has hiccups.'),
  ('eagle', 'Comes alone. Wants somewhere high to nest.')) h(key, hint) where f.key = h.key;

insert into wb.foes (key, name, rout, standoff, mess, mark, solo, plural, size_k, nerve, hint) values
  ('golfers', 'The Frisbee Golf Enthusiasts',
   'In this year the Frisbee Golf Enthusiasts came looking for a course, and %s pointed them at a lake with a lot of trees. They were thrilled. Nobody has seen the discs again.',
   'In this year the Frisbee Golf Enthusiasts played a full round through the towers. They counted the belfry as a basket. Scores were not shared.',
   'In this year the Frisbee Golf Enthusiasts played eighteen holes through the towers and left a disc on every roof. They will be back for them, they said.',
   'cones', false, true, 1.15, 0.67,
   'Many of them, and hard to discourage. They have their own discs.'),
  ('unicorns', 'The Unicorns With Notes on the Puppet Show',
   'In this year the Unicorns With Notes on the Puppet Show came to complain about how they are drawn, and %s drew one properly, with no sparkles. They took the drawing home.',
   'In this year the Unicorns With Notes on the Puppet Show stood outside the towers and read out their notes. They are not that sparkly, apparently. They were quite sparkly.',
   'In this year the Unicorns With Notes on the Puppet Show came upon the towers to make their point, and shed glitter on everything while making it.',
   'glitter', false, true, 0.9, 1.34,
   'Proud, and easily upset by being looked at the wrong way.'),
  ('orcs', 'The Orcs Who Have Got Into Shares',
   'In this year the Orcs Who Have Got Into Shares came to buy the towers, and %s sold them shares in a turnip instead. They are very pleased with the turnip.',
   'In this year the Orcs Who Have Got Into Shares stood outside the towers shouting prices at each other all afternoon. Nothing was bought.',
   'In this year the Orcs Who Have Got Into Shares came upon the towers and bought most of the furniture, then sold it back at a loss. The receipts are everywhere.',
   'notes', false, true, 1.1, 0.9,
   'Confident. They expect the towers to go up in value.'),
  ('medusas', 'The Medusas for Better Coffee',
   'In this year the Medusas for Better Coffee came to inspect the kingdom''s beans, and %s made them a cup they could not fault. They left a small donation.',
   'In this year the Medusas for Better Coffee tasted the towers'' coffee one cup at a time and wrote notes. The notes were not kind.',
   'In this year the Medusas for Better Coffee came upon the towers, emptied every tin of beans into the gardens and started over. The rooms smell of a dark roast.',
   'coffee', false, true, 0.85, 0.78,
   'Few, and firm in their views. They wear dark spectacles as a courtesy.'),
  ('pegasus', 'A Pegasus Looking for Its Rider',
   'In this year a pegasus came looking for its rider, and %s found the rider asleep in a haystack two valleys over. The pegasus is still a little cross about it.',
   'In this year a pegasus circled the towers all day, looking into every window for its rider. Its rider was not in any of them.',
   'In this year a pegasus came looking for its rider, searched every room twice and moulted in all of them.',
   'feathers', true, false, 0.95, 1.23,
   'Comes alone. Anxious, and quick to spook.'),
  ('cyclopes', 'The Cyclops Investment Circle',
   'In this year the Cyclops Investment Circle came to fund a monocle that shows depth, and %s explained, kindly, how depth works. They are reconsidering their portfolio.',
   'In this year the Cyclops Investment Circle held a meeting on the lawn about the three-dimensional monocle. It ran long. No decision was reached.',
   'In this year the Cyclops Investment Circle came upon the towers to look for founders, and left a prospectus in every room.',
   'notes', false, false, 1.2, 1.01,
   'Large, patient, and in no hurry to leave.'),
  ('makers', 'The Goblin Craft Circle',
   'In this year the Goblin Craft Circle came with gifts nobody asked for, and %s admired every one at length until they went home happy.',
   'In this year the Goblin Craft Circle set up stalls outside the towers and sold each other birdhouses. Prices were reasonable.',
   'In this year the Goblin Craft Circle came upon the towers and improved everything with glitter and doilies. It cannot be undone.',
   'glitter', false, false, 1.05, 1.12,
   'Ordinary goblins with glue guns. Do not accept a birdhouse.'),
  ('trolls', 'The Trolls Reviewing Their Bridge Tolls',
   'In this year the Trolls Reviewing Their Bridge Tolls came to charge for the stairs, and %s showed them the stairs are not a bridge. They checked twice and left.',
   'In this year the Trolls Reviewing Their Bridge Tolls set up a booth at the front door and charged a small fee. It was refunded at dusk.',
   'In this year the Trolls Reviewing Their Bridge Tolls came upon the towers and declared every doorway a bridge. Fees were stamped on the walls.',
   'stamp', false, true, 0.8, 0.56,
   'Not many of them. Very hard to frighten.'),
  ('kraken', 'A Kraken Asking for Directions',
   'In this year a kraken came up from the lake asking the way to the sea, and %s turned its map the right way up. It went off waving several tentacles.',
   'In this year a kraken sat beside the towers all afternoon holding a map upside down. Nobody liked to say.',
   'In this year a kraken came up from the lake to ask for directions and tried every door at once. Everything is a bit wet.',
   'puddle', true, false, 1.1, 0.78,
   'Comes alone, from the lake. Damp, polite and quite large.'),
  ('skeletons', 'The Skeleton Book Club',
   'In this year the Skeleton Book Club came to discuss this month''s book, and %s had read it. The skeletons were too embarrassed to stay.',
   'In this year the Skeleton Book Club met in the courtyard and talked about the first chapter for five hours.',
   'In this year the Skeleton Book Club came upon the towers to borrow next month''s book and took the library apart choosing it.',
   'scrolls', false, false, 1.0, 1.23,
   'A large book club. Nobody has finished the book.'),
  ('gnomes', 'The Gnomes Who Want the Doorknobs Lower',
   'In this year the Gnomes Who Want the Doorknobs Lower came with placards, and %s lowered one doorknob as a trial. The gnomes went home to think about it.',
   'In this year the Gnomes Who Want the Doorknobs Lower picketed the front door. They could not reach it to knock.',
   'In this year the Gnomes Who Want the Doorknobs Lower came upon the towers and lowered all the doorknobs themselves. Everyone else now has to crouch.',
   'cones', false, true, 1.25, 1.46,
   'A great many gnomes, each of them small and easily put off.'),
  ('sphinx', 'A Sphinx With One More Riddle',
   'In this year a sphinx came with one more riddle, and %s answered it before it had finished asking. The sphinx went home to write a harder one.',
   'In this year a sphinx lay across the front door and asked the same riddle all day. Nobody knew the answer. It was "a towel".',
   'In this year a sphinx came upon the towers with one more riddle, and wrote the answer on every wall in case anyone needed a hint.',
   'scrolls', true, false, 0.9, 0.67,
   'Comes alone. Not easily rattled, but will settle for a good answer.'),
  ('ghosts', 'The Ghosts Who Want Their Deposit Back',
   'In this year the Ghosts Who Want Their Deposit Back came with the original lease, and %s found a clause about chain-rattling. The ghosts withdrew their claim.',
   'In this year the Ghosts Who Want Their Deposit Back went through the towers listing damage that was there before them. The list is long and correct.',
   'In this year the Ghosts Who Want Their Deposit Back came upon the towers and haunted every room until someone signed something. Everything is slightly cold.',
   'puddle', false, true, 0.95, 1.34,
   'Former tenants. Easily startled, as you would expect.'),
  ('minotaur', 'A Minotaur Between Mazes',
   'In this year a minotaur came looking for a maze to live in, and %s pointed it at a hedge maze in need of a tenant. It sends a card at midwinter.',
   'In this year a minotaur walked through the towers looking for somewhere that felt like home. It left a ball of string behind, in case it came back.',
   'In this year a minotaur came upon the towers and rearranged the furniture into a maze to feel at home. Nobody can find the kitchen.',
   'cones', true, false, 1.05, 0.9,
   'Comes alone, carrying its belongings. Strong, and tired of moving.'),
  ('vampires', 'The Vampires With a Timeshare Offer',
   'In this year the Vampires With a Timeshare Offer came knocking, and %s asked them to leave the brochure on the step. They did, and went home.',
   'In this year the Vampires With a Timeshare Offer stood at the doors until dawn waiting to be invited in. Nobody did.',
   'In this year somebody invited the Vampires With a Timeshare Offer in, and they gave a presentation in every room. There are brochures everywhere.',
   'notes', false, true, 0.9, 0.9,
   'They have to be invited in. They are working on it.'),
  ('mimics', 'The Mimics Posing as Furniture',
   'In this year the Mimics Posing as Furniture came to blend in, and %s sat on every one of them until they gave up and went home.',
   'In this year the Mimics Posing as Furniture stood very still in the courtyard all day. It was quite convincing.',
   'In this year the Mimics Posing as Furniture came upon the towers and moved in among the chairs. Several are still here. Sit carefully.',
   'teacups', false, true, 1.0, 1.12,
   'They look like chests. Some of the chests are chests.'),
  ('merfolk', 'The Merfolk Asking About Ramps',
   'In this year the Merfolk Asking About Ramps came with plans, and %s agreed the plans were good. The merfolk went home to wait for the builders.',
   'In this year the Merfolk Asking About Ramps waited at the bottom of the stairs all day. Nobody had an answer for them.',
   'In this year the Merfolk Asking About Ramps came upon the towers and made their own way up, with buckets. The stairs are wet now and probably always will be.',
   'puddle', false, true, 0.9, 1.01,
   'Reasonable people with a reasonable question.'),
  ('hydra', 'A Hydra Deciding on Lunch',
   'In this year a hydra came to the towers unable to decide on lunch, and %s offered all five heads a different soup. It ate well and left.',
   'In this year a hydra sat outside the towers arguing with itself about lunch until it was time for supper.',
   'In this year a hydra came upon the towers and ate a little of everything in the pantry, because it could not agree on any one thing.',
   'crumbs', true, false, 1.15, 1.34,
   'Comes alone, as five opinions. Easily distracted.'),
  ('fairies', 'The Tooth Fairies on Strike',
   'In this year the Tooth Fairies on Strike came to picket, and %s negotiated a better rate per tooth. They flew back to work.',
   'In this year the Tooth Fairies on Strike picketed the towers until dark. Three pillows went unvisited.',
   'In this year the Tooth Fairies on Strike came upon the towers and held a rally in every room. There is glitter in the tea.',
   'glitter', false, true, 1.2, 1.57,
   'A great many very small fairies, not hard to discourage.'),
  ('bards', 'The Bards Who Wrote You a Song',
   'In this year the Bards Who Wrote You a Song came to perform it, and %s asked for the second verse in writing. The bards are still working on it.',
   'In this year the Bards Who Wrote You a Song performed it under the windows all evening. It rhymes "tower" with "tower".',
   'In this year the Bards Who Wrote You a Song came upon the towers and sang it in every room. Copies of the lyrics were left for later.',
   'notes', false, true, 1.05, 1.23,
   'Several bards, one song. It is about you.'),
  ('snails', 'The Snail Post',
   'In this year the Snail Post came with a letter for the previous tenant, and %s signed for it. The snails went home after a short rest.',
   'In this year the Snail Post arrived with a parcel and spent the day getting from the gate to the door.',
   'In this year the Snail Post came upon the towers and delivered a letter to every room, slowly, so that every floor has a silver trail.',
   'puddle', false, false, 0.8, 0.67,
   'Slow, and not to be put off. They have a letter.'),
  ('golem', 'A Golem With Incomplete Instructions',
   'In this year a golem came to the towers with instructions that only said DO, and %s added "go home". It did.',
   'In this year a golem stood in front of the towers all day waiting for the rest of its instructions.',
   'In this year a golem came upon the towers and did things in every room, without being told which. Some of them were helpful.',
   'cones', true, false, 1.2, 0.45,
   'Comes alone. Very strong. Cannot be frightened, only instructed.'),
  ('witches', 'The Witches Who Heard About a Bake Sale',
   'In this year the Witches Who Heard About a Bake Sale came with pies, and %s quickly held one. Everyone did well out of it.',
   'In this year the Witches Who Heard About a Bake Sale waited in the courtyard for it to begin. It never did. They ate the pies.',
   'In this year the Witches Who Heard About a Bake Sale came upon the towers and held one in every kitchen. There are crumbs in the books.',
   'crumbs', false, true, 1.0, 1.01,
   'They brought pies and expect a bake sale. Neighbours, more or less.'),
  ('pirates', 'The Pirates Who Are Lost Inland',
   'In this year the Pirates Who Are Lost Inland came looking for the coast, and %s turned their chart the right way up. They sailed off down the river, singing.',
   'In this year the Pirates Who Are Lost Inland anchored by the towers and asked everyone the way to the sea. It is a long way.',
   'In this year the Pirates Who Are Lost Inland came upon the towers, called it a ship and swabbed every deck. Everything is wet and smells of tar.',
   'puddle', false, true, 1.1, 1.12,
   'Many pirates, a long way from the sea. They have a chart.'),
  ('giant', 'A Giant Whose Ball Came Over the Wall',
   'In this year a giant came to ask for its ball back, and %s found it in the garden and rolled it out of the gate. The giant was very grateful.',
   'In this year a giant stood beside the towers all afternoon, looking for its ball. It was very polite about it.',
   'In this year a giant came upon the towers looking for its ball, and looked in every window, and moved a few things to check behind them.',
   'cones', true, false, 1.15, 1.01,
   'Comes alone. Very tall and very sorry.'),
  ('dwarves', 'The Dwarves Surveying for a Mine',
   'In this year the Dwarves Surveying for a Mine came to dig under the towers, and %s showed them a better hill. They have found a little gold there.',
   'In this year the Dwarves Surveying for a Mine measured the towers from every side and wrote it all down. They were not impressed with the rock.',
   'In this year the Dwarves Surveying for a Mine came upon the towers and dug a test hole in every floor. There is gravel everywhere.',
   'sand', false, true, 1.0, 0.78,
   'Sturdy, organised, not easily moved off a good seam.'),
  ('centaurs', 'The Centaurs Who Want You to Take Up Running',
   'In this year the Centaurs Who Want You to Take Up Running came to train the towers, and %s outran them to the bottom of the hill. They went home to rethink their programme.',
   'In this year the Centaurs Who Want You to Take Up Running jogged round the towers all day, calling encouragement. Nobody came out.',
   'In this year the Centaurs Who Want You to Take Up Running came upon the towers and ran laps of every floor. There are hoofprints on the ceilings, somehow.',
   'sand', false, true, 0.95, 0.9,
   'Fit, cheerful and persistent. They will wait while you stretch.'),
  ('yeti', 'A Yeti on Holiday',
   'In this year a yeti came on holiday and found it too warm, and %s showed it the coldest cellar in the land. It has booked again for next year.',
   'In this year a yeti spent the day beside the towers fanning itself and asking about the snow.',
   'In this year a yeti came upon the towers to find somewhere cool, opened every window and melted a little in each room.',
   'puddle', true, false, 0.9, 1.46,
   'Comes alone, and finds it very warm here. Easily put off its holiday.'),
  ('imps', 'The Imps With an Extended Warranty',
   'In this year the Imps With an Extended Warranty came to sell cover for the cauldrons, and %s read the small print aloud. The imps left before the end.',
   'In this year the Imps With an Extended Warranty went door to door with their offer. Several people signed to get rid of them. It covers nothing.',
   'In this year the Imps With an Extended Warranty came upon the towers and left a contract in every room, each one already signed by somebody.',
   'notes', false, true, 1.15, 1.23,
   'Many imps, all with paperwork.'),
  ('gargoyles', 'The Gargoyles Wanting a Better Ledge',
   'In this year the Gargoyles Wanting a Better Ledge came to inspect the roofs, and %s found them a fine ledge on the old belfry. They have not moved since.',
   'In this year the Gargoyles Wanting a Better Ledge measured every ledge in the towers and found them all a little narrow.',
   'In this year the Gargoyles Wanting a Better Ledge came upon the towers and tried every windowsill. Several broke. Several gargoyles are still on them.',
   'sand', false, true, 0.85, 0.67,
   'Stone, so not easily frightened. They have measured everything.'),
  ('frogs', 'The Frogs Who Are All Princes',
   'In this year the Frogs Who Are All Princes came hoping for a kiss, and %s gave them a very formal handshake each. They hopped off satisfied.',
   'In this year the Frogs Who Are All Princes sat on the steps and waited. They are still frogs.',
   'In this year the Frogs Who Are All Princes came upon the towers and held court in every bath, sink and teapot.',
   'puddle', false, true, 1.25, 1.46,
   'A great many frogs. Each one is a prince, it says.'),
  ('phoenix', 'A Phoenix Having a Bad Week',
   'In this year a phoenix having a bad week came to the towers, and %s made it a cup of tea and let it talk. It flew off much brighter.',
   'In this year a phoenix sat on the roof all afternoon, catching fire every so often and sighing.',
   'In this year a phoenix having a bad week came upon the towers and burst into flames in every room in turn. Everything has a fine layer of ash.',
   'soot', true, false, 1.0, 1.12,
   'Comes alone, smouldering. It has been a long week.'),
  ('werewolves', 'The Werewolves Who Would Like a Walk',
   'In this year the Werewolves Who Would Like a Walk came by, and %s took them all the way round the lake. They were asleep by moonset.',
   'In this year the Werewolves Who Would Like a Walk waited at the door all night with their leads in their mouths.',
   'In this year the Werewolves Who Would Like a Walk came upon the towers and went round every room sniffing things. There is fur on all the cushions.',
   'soot', false, true, 1.0, 1.23,
   'Big, shaggy and very excitable. They have brought their own leads.'),
  ('elves', 'The Elves Who Correct Your Calligraphy',
   'In this year the Elves Who Correct Your Calligraphy came with red ink, and %s''s hand was so neat that they had nothing to mark. They left in silence.',
   'In this year the Elves Who Correct Your Calligraphy went through the towers'' letters and marked them up. The marks were fair.',
   'In this year the Elves Who Correct Your Calligraphy came upon the towers and corrected every page in the library. Several books now say something else.',
   'scrolls', false, true, 0.9, 0.9,
   'Tall, precise, and certain. Red ink.'),
  ('banshees', 'The Banshees With Good News',
   'In this year the Banshees With Good News came wailing, and %s wrote the news down for them. It was a wedding. Everyone is invited.',
   'In this year the Banshees With Good News wailed outside the towers all night. The news was good, everyone agreed later.',
   'In this year the Banshees With Good News came upon the towers and wailed it in every room. The glass is cracked and the milk has turned.',
   'puddle', false, true, 1.0, 1.34,
   'Very loud. The news is good. Nobody can hear it.');

-- the band's size and nerve come from its temperament
CREATE OR REPLACE FUNCTION wb.attack_odds(v wb.invasions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); size double precision := 0; power double precision := 0; scare double precision := 0; tid uuid; nf int; hush double precision := 0; home double precision := 0;
        fo wb.foes; solo boolean;
begin
  select * into fo from wb.foes f where f.key = v.foe;
  solo := coalesce(fo.solo, false);
  foreach tid in array coalesce(v.targets, '{}') loop
    select count(*) into nf from wb.floors where wizard_id = tid;
    size := size + (e->>'foe_base')::float + (e->>'foe_per_floor')::float * nf;
    power := power + wb.tower_defense(tid);
    -- wand-swords and bitter tea hold up the Ward; battle hats make the tower harder to knock about
    power := power + coalesce((wb.gear_perks(tid)->>'ward')::float, 0) + coalesce((wb.gear_perks(tid)->>'guard')::float, 0);
    scare := scare + wb.tower_scare(tid);
    -- a tower that poured the bitter tea out for this band
    if exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = tid) then scare := scare + (e#>>'{gear,pour,scare}')::float; end if;
    hush := greatest(hush, wb.def_sum(tid, 'ward_pct'));   -- a Hush Field makes the Ward count for more
    home := home + wb.def_sum(tid, 'home_ward');            -- Lookout Owls put up a Ward of their own
  end loop;
  power := power + (v.ward + home) * (1 + hush);
  size := greatest(size, 1) * (wb.cfg('threat') #>> '{}')::float * coalesce(fo.size_k, 1);
  -- some bands scare more easily than others; the cap still holds
  scare := least((e->>'scare_max')::float, scare * coalesce(fo.nerve, 1));
  -- one big beast: a little weaker than a band, and harder to spook
  if solo then
    size := size * coalesce((e->>'solo_size')::float, 0.85);
    scare := scare * coalesce((e->>'solo_scare')::float, 0.5);
  end if;
  return jsonb_build_object('size', size, 'scared', size * scare, 'power', power, 'ratio', power / greatest(1, size * (1 - scare)), 'solo', solo);
end $function$;

-- the attack card says "is" or "are", and passes on the lookouts' one line about the band
CREATE OR REPLACE FUNCTION wb.attacks_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'solo', f.solo, 'plural', f.plural, 'hint', f.hint, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'poured', exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = viewer),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$function$;

-- the Codex lists every attacker with its hint
CREATE OR REPLACE FUNCTION public.wb_codex()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object(
    'unlock', e->'unlock',
    'schools', (select json_object_agg(s, wb.affinity(s)) from unnest(array['fire','hedge','seeing','trickery','weather']) s),
    'start_mana', (e->>'start_mana')::int,
    'floor_cost', (e->>'floor_cost')::int,
    'conjure_at', (e->>'conjure_at')::int,
    'named_at', (e->'named_at'->>0)::int,
    'floors_per_defense', (e->>'floors_per_defense')::int,
    'builders_after', (e->>'builders_after')::int,
    'queue_slots', (e->>'queue_slots')::int,
    'foreman_lore', (e->>'foreman_lore')::int,
    'cap_hours', (e->>'cap_hours')::int,
    'affinity_pct', round(((e->>'affinity')::numeric - 1) * 100),
    'rules', wb.rules(),
    'studies', (select json_agg(json_build_object('name', u.name, 'does', u.does, 'max', u.max, 'needs', u.needs) order by u.ord) from wb.upgrades u),
    'defenses', (select json_agg(json_build_object('name', d.name, 'stat', d.round, 'does', d.does, 'kinds', d.kinds,
                   'min_level', d.min_level, 'distinct_kinds', d.distinct_kinds) order by d.ord) from wb.defense_kinds d),
    'spells', (select json_agg(json_build_object('name', s.name, 'stat', s.stat, 'does', s.does, 'kinds', s.kinds,
                 'min_level', s.min_level, 'distinct_kinds', s.distinct_kinds) order by s.ord) from wb.spell_kinds s),
    'bigbads', (select json_agg(json_build_object('name', b.name, 'floors', b.floors, 'stat', b.stat, 'hint', b.hint) order by b.key) from wb.bigbad_kinds b),
    'foes', (select json_agg(json_build_object('key', f.key, 'name', f.name, 'solo', f.solo, 'plural', f.plural, 'hint', f.hint) order by f.key) from wb.foes f),
    'shop', (select json_agg(json_build_object('kind', i.kind, 'name', i.name, 'price', i.price, 'does', i.does, 'needs', i.effect->>'needs') order by i.kind, i.ord) from wb.shop_items i))
  from (select wb.cfg('econ') e) c
$function$;
