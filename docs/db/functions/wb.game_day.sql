-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.game_day(at timestamp with time zone)
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$
  select (c->>'base')::date + floor(extract(epoch from at - (c->>'epoch')::timestamptz) / (c->>'day_s')::float)::int
  from (select wb.cfg('clock') c) x
$function$;
