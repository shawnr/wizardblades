-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.growth_days(ds date[], bd date)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(sum(case when k.n >= v.need then greatest(k.since, least(wk + 6, wb.pacific_day(now())) - greatest(wk, bd) + 1) else k.since end), 0)::int
  from (select (wb.cfg('econ')->>'full_week_visits')::int as need) v,
    (select date_trunc('week', d)::date as wk, count(*)::int as n, (count(*) filter (where d >= bd))::int as since from unnest(ds) d group by 1) k
  where wk + 6 >= bd
$function$;
