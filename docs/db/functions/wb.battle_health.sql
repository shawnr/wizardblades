-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.battle_health(total double precision, fled double precision, dealt double precision, thrown double precision, stood double precision, far double precision, outcome text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'foe', round((case when outcome = 'rout' then 0 when outcome is not null then greatest(0.01, foe) else foe end)::numeric, 3),
    'tower', round((case when outcome = 'shenanigans' then 0 else greatest(0.01, tower) end)::numeric, 3),
    -- the share of the attacker's bar that left on its own feet
    'fled', round((least(1, fled / greatest(1, total)))::numeric, 3),
    'dealt', round(dealt::numeric, 1), 'thrown', round(thrown::numeric, 1), 'held', round(least(thrown, stood)::numeric, 1))
  from (select greatest(0, 1 - (dealt / (e->>'rout_at')::float + fled) / greatest(1, total)) as foe,
               1 - least(1, greatest(0, far)) * least(1, greatest(0, (e->>'rout_at')::float - stood / greatest(0.001, thrown)) / ((e->>'rout_at')::float - (e->>'standoff_at')::float)) as tower
        from (select wb.cfg('econ') e) c) h
$function$;
