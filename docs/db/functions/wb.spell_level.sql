-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.spell_level(wid uuid, sk wb.spell_kinds)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  -- a gear move is known as soon as the tower holds one piece of that gear
  select case when sk.gear is not null then (coalesce((select (t.gear->>sk.gear)::float from wb.towers t where t.wizard_id = wid), 0) >= 1)::int
              else wb.need_level(wid, sk.kinds, sk.min_level, sk.distinct_kinds) end
$function$;
