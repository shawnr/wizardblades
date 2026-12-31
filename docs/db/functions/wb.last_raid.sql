-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.last_raid(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('id', v.id, 'foe', f.key, 'name', f.name, 'solo', f.solo, 'outcome', v.outcome, 'at', v.arrives_at,
    'mana', r.mana, 'blades', r.blades, 'odd', r.odd, 'lore', r.lore, 'mess_floor', r.mess_floor, 'active', r.active,
    'mess_floors', coalesce(r.mess_floors, case when r.mess_floor is not null then array[r.mess_floor] end),
    'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', v.rounds, 'next', case when r.threat_move > 1.02 then 1 when r.threat_move < 0.98 then -1 else 0 end,
    'size', round(coalesce(v.size, 0)::numeric), 'scared', round(coalesce(v.scared, 0)::numeric), 'power', round(coalesce(v.power, 0)::numeric),
    'health', wb.battle_health(coalesce(v.size, 0), coalesce(v.scared, 0), coalesce(v.power, 0), coalesce(v.size - v.scared, 0), coalesce(v.power, 0), 1, v.outcome),
    'with', (select json_agg(z.name order by z.name) from unnest(v.targets) u join wb.wizards z on z.id = u where u <> wid),
    'helpers', (select json_agg(z.name order by z.name) from wb.pledges p join wb.wizards z on z.id = p.wizard_id
                where p.invasion_id = v.id and not (p.wizard_id = any(coalesce(v.targets, '{}')))),
    'hero', (select name from wb.wizards where id = v.hero),
    'story', case v.outcome when 'rout' then format(f.rout, coalesce((select name from wb.wizards where id = v.hero), 'Somebody'))
                            when 'standoff' then f.standoff else f.mess end)
  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes f on f.key = v.foe
  where r.wizard_id = wid order by v.arrives_at desc limit 1
$function$;
