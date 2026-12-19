-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.clock_alive()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce((wb.cfg('clock_at') #>> '{}')::timestamptz > now() - interval '2 minutes', false)
$function$;
