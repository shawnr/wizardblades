-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.cached_odds(k text, i bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select c.odds from wb.odds_cache c where c.kind = k and c.id = i
    and c.at > now() - make_interval(secs => coalesce((wb.cfg('econ')->>'odds_ttl_s')::float, 0))
$function$;
