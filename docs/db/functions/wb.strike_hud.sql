-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.strike_hud(viewer uuid, v wb.invasions)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('speed', round(spd::numeric, 2),
    'recharge', (select jsonb_object_agg(k.key, round(wb.recharge_at(k.recharge, spd)::numeric, 1)) from wb.spell_kinds k),
    'ready', (select coalesce(jsonb_object_agg(q.spell, q.ready_at), '{}') from (select x.spell, max(x.cast_at) + make_interval(secs => wb.recharge_at(k.recharge, spd)) as ready_at
                from wb.strikes x join wb.spell_kinds k on k.key = x.spell where x.invasion_id = v.id and x.wizard_id = viewer group by x.spell, k.key) q where q.ready_at > now()),
    'spells', (select coalesce(jsonb_agg(k.key order by k.ord), '[]') from wb.spell_kinds k where k.gear is null and wb.strike_ok(k.effect)),
    'moves', (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'stat', k.stat, 'does', k.does, 'gear', k.gear,
        'n', floor(coalesce((t.gear->>k.gear)::float, 0))) order by k.ord), '[]')
      from wb.spell_kinds k join wb.towers t on t.wizard_id = viewer where k.gear is not null and coalesce((t.gear->>k.gear)::float, 0) >= 1),
    'last', (select x.spell from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer order by x.n desc limit 1),
    'others', (select coalesce(json_agg(distinct z.name), '[]') from wb.strikes x join wb.wizards z on z.id = x.wizard_id where x.invasion_id = v.id and x.wizard_id <> viewer))
  from (select wb.recharge_speed(viewer) spd offset 0) s   -- offset 0: work it out once, not once per spell
$function$;
