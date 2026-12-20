-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.relief(wid uuid, at timestamp with time zone DEFAULT now())
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(max(case o.outcome when 'rout' then (r->>'rout')::float when 'standoff' then (r->>'standoff')::float end), 0)
  from (select wb.cfg('econ')#>'{mood,relief}' r) c,
       lateral (select v.outcome, v.resolved_at from wb.invasions v where v.targets @> array[wid] and v.resolved_at is not null
                  and v.resolved_at <= at and v.resolved_at > at - interval '1 day'
                union all
                select g.outcome, g.resolved_at from wb.bigbads g where g.resolved_at is not null and (not g.drill or g.drill_by = wid)
                  and g.resolved_at <= at and g.resolved_at > at - interval '1 day') o
  where (o.outcome = 'rout' and o.resolved_at > at - make_interval(hours => (r->>'rout_h')::int))
     or (o.outcome = 'standoff' and o.resolved_at > at - make_interval(hours => (r->>'standoff_h')::int))
$function$;
