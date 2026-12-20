-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.cached_stats(wid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce((select c.st from wb.stat_cache c where c.wizard_id = wid
                     and c.at > now() - make_interval(secs => coalesce((wb.cfg('econ')->>'stat_ttl_s')::float, 0))),
                  wb.tower_stats(wid))
$function$;
