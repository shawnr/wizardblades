-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.beds(n_floors integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')->>'yard')::int + (wb.cfg('econ')->>'beds_per_floor')::int * n_floors
$function$;
