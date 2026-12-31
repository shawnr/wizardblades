-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.match_bonus(staff double precision)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select least((e#>>'{bb_match,max}')::float, (e#>>'{bb_match,per}')::float * staff / (e->>'floor_staff')::float) from (select wb.cfg('econ') e) c
$function$;
