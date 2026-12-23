-- The Rooftop becomes the Broom Loft (Shawn, Dec 23: a rooftop with nine floors on top of it is a strange
-- kind of room). A drafty hangar with a launch balcony: brooms zip supplies between floors, which is why
-- every floor works a little better for having one. Only the name and the words change. The floor key
-- stays 'rooftop', so towers that have one keep it, with its staff, level and boost.
-- Diary pages and Chronicle lines already written keep the words of their day.

CREATE OR REPLACE FUNCTION wb.floor_name(k text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case k when 'hearth' then 'Hearth' when 'kitchen' then 'Kitchen' when 'library' then 'Library' when 'garden' then 'Garden'
    when 'observatory' then 'Observatory' when 'forge' then 'Forge' when 'mirrors' then 'Hall of Mirrors'
    when 'rooftop' then 'Broom Loft' when 'hall' then 'Conjuring Hall' when 'workshop' then 'Tinker''s Workshop'
    when 'bathhouse' then 'Bathhouse' when 'armory' then 'Armory' when 'scriptorium' then 'Scriptorium'
    when 'belfry' then 'Bell Tower' when 'alchemy' then 'Alchemy Lab' when 'dormitory' then 'Dormitory'
    when 'menagerie' then 'Menagerie' when 'music' then 'Music Room' when 'tearoom' then 'Tea Room'
    when 'nooks' then 'Minion Nooks' when 'gameroom' then 'Game Room' when 'sauna' then 'Sauna' when 'gym' then 'Workout Room'
    when 'laundry' then 'Laundry' when 'pantry' then 'Pantry' when 'jokeshop' then 'Joke Shop' when 'lostfound' then 'Lost and Found'
    when 'gallery' then 'Portrait Gallery' when 'ballroom' then 'Ballroom' when 'hatroom' then 'Hat Room' when 'trophy' then 'Trophy Room'
    when 'rookery' then 'Rookery' when 'maze' then 'Hedge Maze' else k end
$function$;

-- the catalogues
update wb.upgrades set does = replace(does, 'Rooftops', 'Broom Lofts') where key = 'gear_broom';
update wb.bigbad_kinds set hint = 'A Hedge Maze will slow it down, and a Broom Loft can send someone up to look it in the eye. The mighty can then push it, gently, somewhere else.' where key = 'colossus';
update wb.bigbad_kinds set hint = replace(hint, 'Rooftops', 'Broom Lofts') where key = 'tempest';

-- what goes wrong there
update wb.mess_lines m set text = v.new from (values
  ('A kite is stuck on the weathervane.', 'A kite is tangled in the broom racks.'),
  ('Pigeons have been holding meetings up here.', 'Pigeons have been holding meetings on the launch balcony.'),
  ('The rooftop is covered in pigeon paperwork.', 'The whole loft is covered in pigeon paperwork.'),
  ('A cloud got snagged on the chimney and won''t leave.', 'A cloud drifted in off the balcony and won''t leave.'),
  ('The rooftop is one giant nest, and the egg is enormous.', 'The broom racks are one giant nest, and the egg is enormous.')) v(old, new)
 where m.kind = 'rooftop' and m.text = v.old;
update wb.tea_chaos set text = 'every kite in the Broom Loft was flown at once, and they are now one big knot' where key = 'roof_kites';
update wb.tea_chaos set text = 'the wind in the Broom Loft took six hats, and the apprentices went after them',
       diary = 'Lost my hat off the Broom Loft balcony. Went after it. Lost my other hat.' where key = 'rooftop_hats';

-- apprentice lives (tools/life/content.mjs and hearts.mjs say the same now)
update wb.pastimes set doing = 'watching the clouds from the Broom Loft', did = 'watched the clouds go by from the Broom Loft' where kind = 'rooftop' and n = 1;
update wb.pastimes set doing = 'flying a kite off the Broom Loft balcony', did = 'flew a kite off the Broom Loft balcony' where kind = 'rooftop' and n = 2;
update wb.life_lines l set text = v.new from (values
  (0, 'combed the bristles of every broom in the Broom Loft'),
  (1, 'flew supplies up and down the tower from the Broom Loft'),
  (2, 'swept the Broom Loft, which the brooms found awkward'),
  (3, 'waved the brooms in to land on the Broom Loft balcony')) v(n, new)
 where l.kind = 'work_rooftop' and l.n = v.n;
update wb.life_events set
  say = replace(replace(replace(replace(replace(replace(say::text,
    'fell from the Rooftop ladder', 'fell off a parked broom in the Broom Loft'),
    'Wind on the Rooftop', 'Wind in the Broom Loft'),
    'off the Rooftop', 'off the Broom Loft balcony'),
    'from the Rooftop', 'from the Broom Loft balcony'),
    'on the Rooftop', 'on the Broom Loft balcony'),
    'the Rooftop', 'the Broom Loft')::jsonb,
  extra = replace(extra::text, 'fell from the Rooftop ladder', 'fell off a parked broom in the Broom Loft')::jsonb
 where say::text like '%Rooftop%' or extra::text like '%Rooftop%';

-- "met at the Rooftop" on an apprentice's card
update wb.pairs set met_at = replace(met_at, 'the Rooftop', 'the Broom Loft') where met_at like '%the Rooftop%';
