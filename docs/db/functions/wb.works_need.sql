-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.works_need()
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select ceil((c->>'per_visitor')::float * greatest(1, v.n / least((c->>'days')::float, greatest(1, wb.pacific_day(now()) - v.first))))::int
  from (select wb.cfg('works') c) k,
       lateral (select (select count(*)::float from wb.visits x where x.day >= wb.pacific_day(now()) - (c->>'days')::int and x.day < wb.pacific_day(now())) n,
                       coalesce((select min(x.day) from wb.visits x), wb.pacific_day(now())) first) v $function$;
