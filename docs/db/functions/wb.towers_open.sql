-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.towers_open()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$ select coalesce((wb.cfg('towers_open') #>> '{}')::boolean, false) $function$;
