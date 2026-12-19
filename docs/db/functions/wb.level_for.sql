-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.level_for(days integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select greatest(1, floor(power(greatest(days, 0) + 0.5, 1 / (wb.cfg('econ')->>'level_exp')::float)))::int
$function$;
