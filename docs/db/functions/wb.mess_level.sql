-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mess_level(until timestamp with time zone, at timestamp with time zone, fade double precision)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when until is null or until <= at or fade <= 0 then 0
              else least(3, ceil(extract(epoch from until - at) / fade))::int end
$function$;
