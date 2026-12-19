-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.live_bigbad(viewer uuid)
 RETURNS wb.bigbads
 LANGUAGE sql
 STABLE
AS $function$
  select b from wb.bigbads b where b.outcome is null and b.arrives_at <= now()
    and wb.siege_wave(b) <= (wb.cfg('econ')->>'siege_waves')::int
    and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;
