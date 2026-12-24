-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.last_bigbad(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('id', b.id, 'name', v.name, 'kind', v.kind, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'outcome', b.outcome, 'at', b.arrives_at, 'active', r.active,
    'mana', r.mana, 'odd', r.odd, 'lore', r.lore, 'mess_floors', r.mess_floors, 'mess_levels', r.mess_levels,
    'feast', b.outcome = 'rout' and r.active, 'feast_pct', round(100 * (wb.cfg('econ')->>'bb_feast_pct')::numeric), 'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', b.rounds,
    'hero', (select name from wb.wizards where id = b.hero),
    'size', round(coalesce(b.size, 0)::numeric), 'power', round(coalesce(b.power, 0)::numeric),
    'health', wb.siege_health(b, null), 'bonus', r.bonus,
    'heralds', (select to_jsonb(k.heralds) from wb.bigbad_kinds k where k.key = v.kind),
    'story', case b.outcome when 'rout' then format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                            when 'standoff' then v.standoff else v.mess end)
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id cross join lateral wb.bb_words(b) v
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$function$;
