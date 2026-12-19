-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.kind_cost(kinds text[], kind text)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select round(wb.floor_cost(coalesce(array_length(kinds, 1), 0))
    * ((wb.cfg('econ')->>'same_kind_growth')::float ^ (select count(*) from unnest(coalesce(kinds, '{}')) k where k = kind)))
$function$;
