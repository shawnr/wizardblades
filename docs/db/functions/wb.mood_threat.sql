-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mood_threat(wid uuid, at timestamp with time zone DEFAULT now())
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select case
    when exists (select 1 from wb.invasions i where i.targets @> array[wid] and i.warned_at <= at
                   and at < coalesce(i.resolved_at, i.arrives_at + interval '1 hour')) then 'band'
    when exists (select 1 from wb.bigbads b where b.forecast_at <= at
                   and at >= b.arrives_at - make_interval(hours => (wb.cfg('econ')#>>'{mood,bigbad_h}')::int)
                   and at < coalesce(b.resolved_at, b.arrives_at + interval '1 hour')
                   and (not b.drill or b.drill_by = wid)) then 'bigbad'
  end
$function$;
