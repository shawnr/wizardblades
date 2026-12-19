-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mood_now(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select wb.mood_level(coalesce((select t.tea from wb.towers t where t.wizard_id = wid), 0.7),
    (select coalesce(sum(wb.mess_level(f.mess_until, now(), wb.mess_fade(wb.tower_stats(wid)))), 0)::int from wb.floors f where f.wizard_id = wid),
    wb.mood_threat(wid, now()))
$function$;
