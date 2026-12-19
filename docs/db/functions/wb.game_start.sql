-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.game_start(d date)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
AS $function$
  select (c->>'epoch')::timestamptz + make_interval(secs => (d - (c->>'base')::date) * (c->>'day_s')::float)
  from (select wb.cfg('clock') c) x
$function$;
