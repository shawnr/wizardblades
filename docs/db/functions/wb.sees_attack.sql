-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.sees_attack(wid uuid, v wb.invasions)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select (not v.drill or wid = any(v.targets)) and (
         now() >= v.warned_at
      or wb.spotter(wid)
      or (wid = any(v.targets) and now() >= v.warned_at - make_interval(mins => round((wb.cfg('econ')->>'attack_warn_per_wisdom')::float * (wb.tower_stats(wid)->>'wisdom')::float)::int))
      or now() >= v.warned_at - make_interval(hours => coalesce((select (t.levels->>'spyglass')::int from wb.towers t where t.wizard_id = wid), 0)))
$function$;
