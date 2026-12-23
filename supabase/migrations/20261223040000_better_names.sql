-- Better names (Shawn, Dec 22: every name with "opinion" in it was weak), to match the new pictures.
-- Three Big Bads lose the word, and so do the other lines that leaned on it.
update wb.bigbad_variants set name = 'the Great Hat Robbery',
  rout = 'In this year a gale blew through the land stealing hats, and %s held on to every hat until it ran out of puff.',
  standoff = 'In this year a gale blew through the land stealing hats. Some were returned by the next wind, not always to the right head.',
  mess = 'In this year a gale stole every hat in the land, tried them all on, and dropped the ones it did not like down the chimneys.'
  where key = 'gale';
update wb.bigbad_variants set name = 'the Toadstools Who Want a Word',
  rout = 'In this year the toadstools came up overnight and wanted a word. %s gave them several, and they went back underground to look them up.',
  standoff = 'In this year the toadstools came up overnight and wanted a word. The word was "damp". They seemed pleased with it.',
  mess = 'In this year the toadstools came up through every floor in the land, wanting a word. It has been four hundred words so far, and they are only clearing their throats.'
  where key = 'opinion_mushrooms';
update wb.bigbad_variants set traits = jsonb_set(traits, '{crew}', (select jsonb_agg(case when x = 'Opinionated Clouds' then 'Sulking Clouds' else x end) from jsonb_array_elements_text(traits->'crew') x))
  where key = 'crowded_rift';
update wb.bigbads set traits = jsonb_set(traits, '{crew}', '"Sulking Clouds"') where traits->>'crew' = 'Opinionated Clouds';
update wb.bigbad_variants set mess = replace(mess, 'a tote bag, a lanyard and opinions about how things are done there', 'a tote bag, a lanyard and a second tote bag') where key = 'academy_open_day';
update wb.bigbad_variants set mess = replace(mess, 'and several have moved in, and they have opinions', 'and several have moved in, and they have taken the good chairs') where key = 'great_honking';

-- the attackers
update wb.foes set mess = replace(mess, 'and it has opinions', 'and it has a favourite chair') where key = 'geese';
update wb.foes set hint = 'Comes alone, with five heads and one stomach. Easily distracted.' where key = 'hydra';
update wb.foes set name = 'The Second-Best Wizards',
  rout = 'In this year the Second-Best Wizards came to show off, and %s showed off harder. They went home to practise.',
  standoff = 'In this year the Second-Best Wizards came to duel the towers. Both sides agreed that they had won.',
  mess = 'In this year the Second-Best Wizards came upon the towers and drew rude moustaches on the portraits. They are worse at magic, but very good at moustaches.',
  hint = 'Wizards like you, but worse at it. They have a rosette.', plural = true
  where key = 'rivals';
update wb.foes set name = 'An Eagle Who Is House-Hunting',
  rout = 'In this year an eagle came house-hunting, and %s found it a lovely mountain with a view. It sends a feather every spring.',
  standoff = 'In this year an eagle came house-hunting and sat on the tallest roof all day, tutting at the gutters. It said it would let everyone know.',
  mess = 'In this year an eagle came house-hunting, liked the place, and built a nest out of the furniture. The good chairs are on the roof now.',
  hint = 'Comes alone. Wants somewhere high, with good light.'
  where key = 'eagle';
update wb.foes set name = 'A Kraken With a Dinner Reservation',
  rout = 'In this year a kraken came up from the lake with a dinner reservation, and %s cooked it a supper so large that it had to be rolled home.',
  standoff = 'In this year a kraken came up from the lake with a dinner reservation for the wrong night. It waited by the towers with its fork up until bedtime.',
  mess = 'In this year a kraken came up from the lake with a dinner reservation and tried every door at once. It has eaten the menu, and everything is a bit wet.',
  hint = 'Comes alone, from the lake. Table for one, eight chairs.'
  where key = 'kraken';
update wb.foes set name = 'The Unicorns Who Are Not Sparkly',
  rout = 'In this year the Unicorns Who Are Not Sparkly came to complain about how they are drawn, and %s drew one properly, with no sparkles. They took the drawing home.',
  standoff = 'In this year the Unicorns Who Are Not Sparkly stood outside the towers to show everyone how plain they are. It was quite dazzling.',
  mess = 'In this year the Unicorns Who Are Not Sparkly came upon the towers to make their point, and shed glitter on everything while making it.',
  hint = 'Proud, and easily upset. Do not mention the glitter.'
  where key = 'unicorns';
update wb.foes set name = 'The Trolls Who Think Everything Is a Bridge',
  rout = 'In this year the Trolls Who Think Everything Is a Bridge came to charge for the stairs, and %s showed them the stairs are not a bridge. They checked twice and left.',
  standoff = 'In this year the Trolls Who Think Everything Is a Bridge set up a booth at the front door and charged a small fee. It was refunded at dusk.',
  mess = 'In this year the Trolls Who Think Everything Is a Bridge came upon the towers and charged a toll on every doorway, two tables and a cat.'
  where key = 'trolls';
