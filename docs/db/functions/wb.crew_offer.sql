-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.crew_offer(t wb.towers, r jsonb, nf integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select case when t.building is not null and nf >= (wb.cfg('econ')->>'builders_after')::int then jsonb_build_object(
    -- to two figures, so the button says 1,300 and not 1,287
    'mana', (select round(m, 1 - floor(log(m))::int) from (select greatest((c->>'least')::numeric, (r->>'mana')::numeric * (c->>'minutes')::numeric) * (c->>'growth')::numeric ^ n as m) p),
    'stones', least(ceil((t.building->>'need')::float * (c->>'share')::float), ceil((t.building->>'need')::float - (t.building->>'done')::float)), 'hired', n) end
  from (select wb.cfg('econ')->'crew' as c, case when t.hired_day = wb.pacific_day(now()) then t.hired else 0 end as n) x
$function$;
