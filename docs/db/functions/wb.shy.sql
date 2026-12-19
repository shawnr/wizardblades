-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.shy(x bigint)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$ select wb.pick(x::text || 'shy', 3) = 0 $function$;
