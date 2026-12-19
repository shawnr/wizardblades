-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.reach(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')->>'reach_base')::float + (wb.cfg('econ')->>'reach_per_mending')::float * (wb.tower_stats(wid)->>'mending')::float
$function$;
