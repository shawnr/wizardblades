-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.pick(seed text, n integer)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$ select (wb.ahash(seed) % greatest(n, 1))::int $function$;
