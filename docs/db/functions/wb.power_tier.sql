-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.power_tier(st jsonb)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(max(o.n) - 1, 0)::int
  from jsonb_array_elements(wb.cfg('econ')->'power'->'tiers') with ordinality o(x, n)
  where (o.x->>'at')::float <= coalesce((st->>'might')::float, 0) + coalesce((st->>'wisdom')::float, 0)
                               + coalesce((st->>'mending')::float, 0) + coalesce((st->>'mischief')::float, 0)
$function$;
