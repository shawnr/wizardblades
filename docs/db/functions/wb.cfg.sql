-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.cfg(k text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$ select value from wb.config where key = k $function$;
