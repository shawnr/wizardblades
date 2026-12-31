-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_work(n_floors integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select round((e->>'floor_work')::float * ((e->>'floor_work_growth')::float ^ least(n_floors, (e->>'work_steep_after')::int))
    -- past work_steep_after floors the climb is gentler
    * ((e->>'work_steep_growth')::float ^ greatest(0, n_floors - (e->>'work_steep_after')::int)))::int
  from (select wb.cfg('econ') e) c
$function$;
