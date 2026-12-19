-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.ahash(t text)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$ select abs(hashtext(t)::bigint) $function$;
