-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.recharge_speed(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select (1 + (e#>>'{recharge,wisdom}')::float * coalesce((wb.tower_stats(wid)->>'wisdom')::float, 0))
       * ((e#>>'{recharge,mood_lo}')::float + ((e#>>'{recharge,mood_hi}')::float - (e#>>'{recharge,mood_lo}')::float) * coalesce(wb.mood_now(wid), 0.5))
  from (select wb.cfg('econ') e) c
$function$;
