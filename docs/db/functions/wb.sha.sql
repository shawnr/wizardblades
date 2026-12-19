-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.sha(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$ select encode(extensions.digest(convert_to(t, 'UTF8'), 'sha256'), 'hex') $function$;
