-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.works_on()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$ select coalesce((wb.cfg('works_on') #>> '{}')::boolean, false) $function$;
