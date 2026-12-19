-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.chat_bigbad()
 RETURNS wb.bigbads
 LANGUAGE sql
 STABLE
AS $function$
  select b from wb.bigbads b, lateral (select wb.cfg('econ') as e) c
  where not b.drill and now() >= b.arrives_at - make_interval(mins => (e->>'chat_before_minutes')::int)
    and now() < b.arrives_at + make_interval(mins => (e->>'wave_minutes')::int * (e->>'siege_waves')::int + (e->>'chat_after_minutes')::int)
  order by b.arrives_at limit 1
$function$;
