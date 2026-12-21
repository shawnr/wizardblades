-- Crows, not owls (Shawn, Dec 21: in the Pacific Northwest an owl in the house is bad news, and crows
-- are the local wizard birds). The Owlery becomes the Rookery (floor key 'rookery', same height and
-- stats), Lookout Owls become Lookout Crows, Gossiping Owls become Gossiping Crows, and the owl lines
-- in diaries, messes and pastimes go to crows. Towers that already have the floor keep it.

-- the floor
update wb.floors set kind = 'rookery' where kind = 'owlery';
update wb.towers set queue = array_replace(queue, 'owlery', 'rookery') where 'owlery' = any(queue);
update wb.config set value = jsonb_set(value #- '{unlock,owlery}', '{unlock,rookery}', value->'unlock'->'owlery')
 where key = 'econ' and value->'unlock' ? 'owlery';
update wb.floor_stats set kind = 'rookery' where kind = 'owlery';
update wb.bigbad_kinds set floors = array_replace(floors, 'owlery', 'rookery'),
       hint = 'Observatories will see them coming, and a Rookery can talk to anything that flies. The mischievous can give them directions.'
 where 'owlery' = any(floors);

delete from wb.pastimes where kind = 'owlery';
insert into wb.pastimes (kind, n, doing, did) values
  ('rookery', 1, 'feeding the crows in the Rookery', 'fed the crows in the Rookery'),
  ('rookery', 2, 'writing a letter home in the Rookery', 'sent a letter home from the Rookery');

delete from wb.life_lines where kind = 'work_owlery';
insert into wb.life_lines (kind, n, text) values
  ('work_rookery', 1, 'fed the crows in the Rookery'), ('work_rookery', 2, 'sorted the post in the Rookery'),
  ('work_rookery', 3, 'swept crow feathers out of the Rookery');

delete from wb.mess_lines where kind = 'owlery';
insert into wb.mess_lines (kind, level, text) values
  ('rookery', 1, 'There are feathers in the post.'),
  ('rookery', 1, 'A crow has delivered a letter to itself.'),
  ('rookery', 2, 'The crows have mixed up every letter and parcel.'),
  ('rookery', 2, 'The Rookery floor is a carpet of feathers and peanut shells.'),
  ('rookery', 3, 'Every crow in the land has come to visit at once.'),
  ('rookery', 3, 'The crows are on strike and the post is piling up to the ceiling.');

CREATE OR REPLACE FUNCTION wb.floor_kind_ok(k text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select k in ('kitchen','library','garden','observatory','forge','mirrors','rooftop','hall',
               'workshop','bathhouse','armory','scriptorium','belfry','alchemy','dormitory','menagerie','music','tearoom',
               'nooks','gameroom','sauna','gym','laundry','pantry','jokeshop','lostfound','gallery','ballroom','hatroom','trophy','rookery','maze')
$function$;

CREATE OR REPLACE FUNCTION wb.floor_name(k text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case k when 'hearth' then 'Hearth' when 'kitchen' then 'Kitchen' when 'library' then 'Library' when 'garden' then 'Garden'
    when 'observatory' then 'Observatory' when 'forge' then 'Forge' when 'mirrors' then 'Hall of Mirrors'
    when 'rooftop' then 'Rooftop' when 'hall' then 'Conjuring Hall' when 'workshop' then 'Tinker''s Workshop'
    when 'bathhouse' then 'Bathhouse' when 'armory' then 'Armory' when 'scriptorium' then 'Scriptorium'
    when 'belfry' then 'Bell Tower' when 'alchemy' then 'Alchemy Lab' when 'dormitory' then 'Dormitory'
    when 'menagerie' then 'Menagerie' when 'music' then 'Music Room' when 'tearoom' then 'Tea Room'
    when 'nooks' then 'Minion Nooks' when 'gameroom' then 'Game Room' when 'sauna' then 'Sauna' when 'gym' then 'Workout Room'
    when 'laundry' then 'Laundry' when 'pantry' then 'Pantry' when 'jokeshop' then 'Joke Shop' when 'lostfound' then 'Lost and Found'
    when 'gallery' then 'Portrait Gallery' when 'ballroom' then 'Ballroom' when 'hatroom' then 'Hat Room' when 'trophy' then 'Trophy Room'
    when 'rookery' then 'Rookery' when 'maze' then 'Hedge Maze' else k end
$function$;

-- a Rookery or a Bell Tower sends the post
CREATE OR REPLACE FUNCTION wb.has_post(wid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('rookery', 'belfry'))
$function$;

-- Lookout Owls -> Lookout Crows (same Ward, same needs)
insert into wb.defense_kinds (key, ord, name, round, does, kinds, min_level, distinct_kinds, effect, amount)
select 'crows', ord, 'Lookout Crows', round, 'The crows put up a Ward of their own before anyone is awake.', kinds, min_level,
       distinct_kinds, effect, amount
  from wb.defense_kinds where key = 'owls'
on conflict (key) do nothing;
update wb.defenses set key = 'crows' where key = 'owls';
delete from wb.defense_kinds where key = 'owls';

-- Gossiping Owls -> Gossiping Crows (same price, same 25% for the Observatory)
insert into wb.shop_items (key, kind, name, price, does, log, effect, ord)
select 'crows', kind, 'Gossiping Crows', price,
       'A flock of crows sits on their roof and gossips for a day. The Observatory overhears most of it and works 25% better.',
       '%s sent some gossiping crows. They know everything about everyone.',
       effect || '{"art": "crows"}'::jsonb, ord
  from wb.shop_items where key = 'owls'
on conflict (key) do nothing;
update wb.sent_items set item = 'crows' where item = 'owls';
delete from wb.shop_items where key = 'owls';

-- apprentice lives (tools/life/content.mjs and hearts.mjs say the same now)
update wb.life_bits set text = 'crows who remember faces' where kind = 'fear' and text = 'owls who stare';
update wb.apprentices set fear = 'crows who remember faces' where fear = 'owls who stare';
update wb.life_events set key = 'crow_stare', memo = 'the crow',
       say = '{"t": ["A crow watched me through the window for an hour. I gave it a peanut. We have an understanding."]}'::jsonb
 where key = 'owl_stare';
update wb.life_events set say = replace(replace(replace(replace(replace(replace(replace(say::text,
         'night owl too', 'up late too'),
         'fed the owls in the Owlery', 'fed the crows in the Rookery'),
         'a family of owls has moved in', 'a family of crows has moved in'),
         'owls moved in', 'crows moved in'),
         'Hope the owl knows', 'Hope the crow knows'),
         'by owl.', 'by crow.'),
         'The owl brought', 'The crow brought')::jsonb
 where say::text ~ '(night owl too|fed the owls|of owls has|owls moved in|the owl knows|by owl\.|The owl brought)';
update wb.life_events set say = replace(say::text, 'Waiting for the owl is', 'Waiting for the crow is')::jsonb
 where say::text like '%Waiting for the owl is%';
update wb.life_events set extra = replace(replace(extra::text,
         'a family of owls has moved in', 'a family of crows has moved in'), 'owls moved in', 'crows moved in')::jsonb
 where extra::text ~ '(of owls has|owls moved in)';
update wb.life_lines set text = 'a feather from the Rookery' where kind = 'gift' and text = 'a feather from the Owlery';

-- one word of the Spell of Return (only new spells are drawn from the list) and one unused title
update wb.spell_words set word = 'crow' where word = 'owl' and not exists (select 1 from wb.spell_words where word = 'crow');
update wb.titles set title = 'of the Midnight Crows'
 where title = 'of the Midnight Owls' and used_by is null and hold is null
   and not exists (select 1 from wb.titles where title = 'of the Midnight Crows');
