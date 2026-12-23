-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.attack_health(v wb.invasions, o jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select wb.battle_health(total, fled, far * (pw - struck) + struck, far * (total - fled), far * pw, far)
  from (select (o->>'size')::float * coalesce(v.luck, 1) as total, (o->>'scared')::float * coalesce(v.luck, 1) as fled, (o->>'power')::float as pw,
               coalesce((select sum(x.power) from wb.strikes x where x.invasion_id = v.id), 0) as struck,
               least(1, greatest(0, 1 - extract(epoch from v.arrives_at - now()) / (wb.cfg('econ')->>'attack_live_s')::float)) as far) q
$function$;
