-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.game_minute(at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select least(1439, floor(1440 * (extract(epoch from at - wb.game_start(wb.game_day(at))) / (c->>'day_s')::float))::int)
  from (select wb.cfg('clock') c) x
$function$;
