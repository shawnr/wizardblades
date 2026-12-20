-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.month_days(y integer, m integer, OUT d0 date, OUT d1 date)
 RETURNS record
 LANGUAGE sql
 STABLE
AS $function$
  select (c->>'base')::date + (make_date(y, m, 1) - make_date(coalesce((c->>'year')::int, 1), 1, 1)),
         (c->>'base')::date + ((make_date(y, m, 1) + interval '1 month')::date - 1 - make_date(coalesce((c->>'year')::int, 1), 1, 1))
  from (select wb.cfg('clock') c) x
$function$;
