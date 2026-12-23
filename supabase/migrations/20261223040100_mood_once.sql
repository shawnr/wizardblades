-- wb.mood_now worked out the tower's stats once per floor again whenever Postgres chose to loop over
-- the floors first: `offset 0` keeps the subquery apart, but a loop still runs it again for each row.
-- A materialized CTE is worked out once whatever the plan (tests/api/battlespeed.spec.js).
CREATE OR REPLACE FUNCTION wb.mood_now(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select greatest(0, wb.mood_level(coalesce((select t.tea from wb.towers t where t.wizard_id = wid), 0.7),
    (with m as materialized (select wb.mess_fade(wb.tower_stats(wid)) as fade)   -- once, not once per floor
     select coalesce(sum(wb.mess_level(f.mess_until, now(), m.fade)), 0)::int from wb.floors f, m where f.wizard_id = wid),
    wb.comfort((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = wid)),
    wb.dread(wid, now()), wb.relief(wid, now()))
  -- someone going through a hard time weighs on everyone a little
  - least((wb.cfg('econ')#>>'{mood,hard_max}')::float,
          (wb.cfg('econ')#>>'{mood,hard}')::float * (select count(*) from wb.apprentices a where a.wizard_id = wid and wb.hard_now(a.id, wb.game_day(now())))))
$function$;
