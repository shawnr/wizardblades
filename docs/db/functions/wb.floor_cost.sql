-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_cost(n_floors integer)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select round((wb.cfg('econ')->>'floor_cost')::float * ((wb.cfg('econ')->>'floor_cost_growth')::float ^ (least(n_floors, (wb.cfg('econ')->>'steep_after')::int) - 1))
    -- past steep_after floors each one costs steep_growth times the last, gentler than doubling, so tall towers keep growing
    * ((wb.cfg('econ')->>'steep_growth')::float ^ greatest(0, n_floors - (wb.cfg('econ')->>'steep_after')::int)))
$function$;
