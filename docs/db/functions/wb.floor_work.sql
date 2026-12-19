-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_work(n_floors integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select round((wb.cfg('econ')->>'floor_work')::float * ((wb.cfg('econ')->>'floor_work_growth')::float ^ n_floors))::int
$function$;
