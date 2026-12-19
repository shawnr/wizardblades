-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.routine_at(d date, m integer)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
AS $function$
  select (d::timestamp + make_interval(mins => m)) at time zone 'America/Los_Angeles'
$function$;
