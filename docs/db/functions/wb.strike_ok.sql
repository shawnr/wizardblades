-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.strike_ok(effect text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select effect in ('hit', 'ward', 'ward2', 'hit_all', 'blade_hit', 'gear_hit', 'scare', 'scare_sneaky', 'gear_scare', 'random', 'duet')
$function$;
