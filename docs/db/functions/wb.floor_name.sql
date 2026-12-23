-- callable by: nobody but the owner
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
