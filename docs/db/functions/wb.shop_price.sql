-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.shop_price(base integer, st jsonb)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select ceil(base * (1 - least((e->>'shop_off_max')::float, (e->>'shop_off_per_mischief')::float * coalesce((st->>'mischief')::float, 0))))::int
  from (select wb.cfg('econ') e) x
$function$;
