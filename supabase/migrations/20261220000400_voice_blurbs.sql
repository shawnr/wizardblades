-- Voice pass on the short blurbs (Shawn, Dec 20 2026): plainer and drier, to match the rewritten Codex.
-- Words only. No name, number, key or mechanic changes here, and every row not named keeps its text.
-- Blurbs that already read plainly (all the studies, most spells and decorations) are left alone.

-- tower defenses
update wb.defense_kinds set does = 'The oldest defense there is. It still works, on the whole.' where key = 'bucket';
update wb.defense_kinds set does = 'The geese honk at anyone in a hurry. A few of the band go home.' where key = 'goose_moat';
update wb.defense_kinds set does = 'They glare and mutter. Occasionally one drops a pebble.' where key = 'gargoyles';
update wb.defense_kinds set does = 'Asks the band to leave. Mostly they do.' where key = 'polite_dragon';

-- spells and gear moves
update wb.spell_kinds set does = 'Everything in your Arsenal gets a polish and strikes hard this wave.' where key = 'polishing_frenzy';
update wb.spell_kinds set does = 'A parade goes by. Some of the foe join it and march off.' where key = 'parade';
update wb.spell_kinds set does = 'A small comet, well aimed. The foe is very startled.' where key = 'comet';
update wb.spell_kinds set does = 'A row of wand-swords, for once all pointing the same way.' where key = 'move_wandsword';
update wb.spell_kinds set does = 'Flying war carpets pick up some of the foe and put them down a long way off.' where key = 'move_carpet';

-- the Odd Things shop: pranks
update wb.shop_items set does = 'A goose has the run of their tower for a day and honks at all of it. It lays an Odd Thing every hour.' where key = 'goose';
update wb.shop_items set does = 'Their tower is bubblegum pink for a day. The apprentices say they find it inspiring. +10% Lore.' where key = 'repaint';
update wb.shop_items set does = 'An unlikely Big Bad forecast lands in their tower log, signed "a concerned citizen". Their seers study it anyway. +30 Lore.' where key = 'forecast';
update wb.shop_items set does = 'Confetti falls on their tower all day. Everyone cheers up, and their Tea goes up a tenth.' where key = 'confetti';
update wb.shop_items set does = 'Their chimney blows soap bubbles for a day. The kettles seem to like it. Tea brews 15% better.' where key = 'bubbles';
update wb.shop_items set does = 'A hat three floors tall sits on their roof for a day. It is thought distinguished. +10% Odd Things.' where key = 'hat';
update wb.shop_items set does = 'Every stair in their tower plays a note for a day. The apprentices use the stairs more than they need to. +10% Mana.' where key = 'stairs';
update wb.shop_items set does = 'Snow falls on their tower, and only their tower, for a day. Everyone wants cocoa, so Kitchens brew 20% more.' where key = 'snow';
update wb.shop_items set does = 'A choir of frogs sings on their doorstep all day and all night. The Menagerie enjoys it and works 25% better.' where key = 'frogs';
update wb.shop_items set does = 'Their portrait in the Hall has a large moustache for a day. The Mirrors turn up 25% more Odd Things.' where key = 'portrait';
update wb.shop_items set does = 'A flock of owls sits on their roof and gossips for a day. The Observatory overhears most of it and works 25% better.' where key = 'owls';
update wb.shop_items set does = 'Every window in their tower gets googly eyes for a day. The books feel watched, and behave. +10% Lore.' where key = 'googly';
update wb.shop_items set does = 'Rubber chickens hang from every floor of their tower for a day. They squeak in the wind. +15% Odd Things.' where key = 'chickens';
update wb.shop_items set does = 'A whoopee cushion the size of a cart sits on their roof for a day. It is windy up there. +10% Mana.' where key = 'cushion';
update wb.shop_items set does = 'A ghost in a bedsheet haunts their tower for a day and apologises throughout. Everyone cheers up, and their Tea goes up a tenth.' where key = 'ghost';

-- decorations and gifts
update wb.shop_items set does = 'Ivy on the walls. It makes the tower look older than it is.' where key = 'ivy';
update wb.shop_items set does = 'Small lights all the way up. No fairies are involved.' where key = 'fairy_lights';
update wb.shop_items set does = 'A striped hot-air balloon, tied to the tower so it stays.' where key = 'balloon';
update wb.shop_items set does = 'One of their apprentices finds it and will not be parted from it.' where key = 'stick';
update wb.shop_items set does = 'Their Tea fills right up, and the scones get a mention in the diaries.' where key = 'scones';

-- what the seers say about each kind of Big Bad (the same floors and the same stat as before)
update wb.bigbad_kinds set hint = 'Gardens and Tea Rooms should keep the kettles going. Those who are good at mending will share out what is left.' where key = 'blight';
update wb.bigbad_kinds set hint = 'A Ballroom or a Game Room can keep going longer than a carnival can. The mischievous know how the stalls are rigged.' where key = 'carnival';
update wb.bigbad_kinds set hint = 'A Hedge Maze will slow it down, and a Rooftop can at least look it in the eye. The mighty can then push it, gently, somewhere else.' where key = 'colossus';
update wb.bigbad_kinds set hint = 'A curse gets confused in a Hall of Mirrors or a Music Room. The mischievous can usually talk one into leaving.' where key = 'curse';
update wb.bigbad_kinds set hint = 'Gardens and Bathhouses will take a good deal of it. Those who are good at mending get the rest, and a mop.' where key = 'deluge';
update wb.bigbad_kinds set hint = 'Scriptoriums and Libraries can produce more paperwork than any developer, and a Portrait Gallery makes a tower historic. The wise will read the small print.' where key = 'developers';
update wb.bigbad_kinds set hint = 'Bathhouses and Saunas are used to most of what a dragon breathes, and Armories have the big shields. The mighty will be wanted on the battlements.' where key = 'dragon';
update wb.bigbad_kinds set hint = 'Kitchens and Pantries know what to do with food that will not stop, and a Workout Room helps with the lifting. Those who are good at mending will see that everyone gets a plate.' where key = 'feast';
update wb.bigbad_kinds set hint = 'The Plainfolk cannot abide a Joke Shop or a Hat Room. The mischievous may get a laugh out of them, which they will deny.' where key = 'plainfolk';
update wb.bigbad_kinds set hint = 'Apprentices with a good Tea Room and a warm Dormitory tend to stay where they are. Those who are good at mending will see to the rest.' where key = 'recruiters';
update wb.bigbad_kinds set hint = 'A Hall of Mirrors knows the way to Elsewhere, and a Lost and Found has seen what comes out of it. The wise will know how to shut the door.' where key = 'rift';
update wb.bigbad_kinds set hint = 'Minions hide well in a Hedge Maze or a Menagerie, and Armories have nets of their own. The mighty will stand at the door.' where key = 'rustlers';
update wb.bigbad_kinds set hint = 'Gardens and Saunas can stand most weather, and an Observatory will see it turning. Those who are good at mending will keep everyone comfortable.' where key = 'season';
update wb.bigbad_kinds set hint = 'Observatories and Bell Towers will see it coming. The wise will know what to do, or will say they do.' where key = 'sky';
update wb.bigbad_kinds set hint = 'Bell Towers and Music Rooms are too loud to sleep through. The mischievous have their own ways of keeping people awake.' where key = 'slumber';
update wb.bigbad_kinds set hint = 'Rooftops and Workshops will have the hatches battened in time. The mighty get to hold the shutters.' where key = 'tempest';
update wb.bigbad_kinds set hint = 'Observatories will see them coming, and an Owlery can talk to anything that flies. The mischievous can give them directions.' where key = 'visitors';
update wb.bigbad_kinds set hint = 'Conjuring Halls and Alchemy Labs have the most practice with wild magic. Wisdom keeps it on a lead.' where key = 'wild';

-- what the lookouts say about a band (size and nerve read the same as before)
update wb.foes set hint = 'Cheerful and persistent. They will wait while you stretch.' where key = 'centaurs';
update wb.foes set hint = 'Large, and in no hurry to leave.' where key = 'cyclopes';
update wb.foes set hint = 'Organised, and not easily moved off a good seam.' where key = 'dwarves';
update wb.foes set hint = 'Tall and certain. They have brought red ink.' where key = 'elves';
update wb.foes set hint = 'Comes alone, from the lake. Polite, and quite large.' where key = 'kraken';
update wb.foes set hint = 'Large and very excitable. They have brought their own leads.' where key = 'werewolves';

-- Arsenal gear: only the "says" and "perk" words named here change; every other field of every kind is kept
update wb.config set value = jsonb_set(value, '{gear,kinds}', (
  select jsonb_agg(k || case k->>'key'
      when 'swordstaff' then jsonb_build_object('perk', 'Does most of the actual fighting.')
      when 'tea' then jsonb_build_object(
        'says', 'Stewed for nine hours. A sip is usually enough for the band to reconsider. Brewed on the side, so the ordinary Tea is not affected.',
        'perk', 'Helps hold the Ward. Nobody sleeps through an attack after a cup of it.')
      when 'hat' then jsonb_build_object('says', 'Padded and pointed. Hard to take seriously until one hits you.')
      else '{}'::jsonb end order by ord)
  from jsonb_array_elements(value #> '{gear,kinds}') with ordinality x(k, ord)))
where key = 'econ';
