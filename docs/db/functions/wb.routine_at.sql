-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.routine_at(d date, m integer)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
AS $function$
  select wb.game_start(d) + make_interval(secs => m * (wb.cfg('clock')->>'day_s')::float / 1440)
$function$;
