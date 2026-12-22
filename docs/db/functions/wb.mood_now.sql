-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mood_now(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select greatest(0, wb.mood_level(coalesce((select t.tea from wb.towers t where t.wizard_id = wid), 0.7),
    (select coalesce(sum(wb.mess_level(f.mess_until, now(), m.fade)), 0)::int
       from wb.floors f, (select wb.mess_fade(wb.tower_stats(wid)) as fade offset 0) m   -- offset 0: once, not once per floor
       where f.wizard_id = wid),
    wb.comfort((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = wid)),
    wb.dread(wid, now()), wb.relief(wid, now()))
  -- someone going through a hard time weighs on everyone a little
  - least((wb.cfg('econ')#>>'{mood,hard_max}')::float,
          (wb.cfg('econ')#>>'{mood,hard}')::float * (select count(*) from wb.apprentices a where a.wizard_id = wid and wb.hard_now(a.id, wb.game_day(now())))))
$function$;
