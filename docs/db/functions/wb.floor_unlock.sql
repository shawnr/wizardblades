-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_unlock(k text)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce((wb.cfg('econ')->'unlock'->>k)::int, 0)
$function$;
