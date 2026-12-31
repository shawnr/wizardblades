-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bench_view(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object(
    'founder', true, 'works', wb.works_on(),
    'attacks', coalesce((select json_agg(json_build_object('id', i.id, 'foe', f.name, 'arrives_at', i.arrives_at, 'drill', i.drill) order by i.arrives_at)
                 from wb.invasions i join wb.foes f on f.key = i.foe where i.outcome is null and wid = any(i.targets)), '[]'),
    'bigbads', coalesce((select json_agg(json_build_object('id', b.id, 'name', v.name, 'arrives_at', b.arrives_at, 'drill', b.drill,
                   'wave', wb.siege_wave(b), 'waves', (wb.cfg('econ')->>'siege_waves')::int, 'herald_waves', (wb.cfg('econ')->>'herald_waves')::int) order by b.arrives_at)
                 from wb.bigbads b cross join lateral wb.bb_words(b) v where b.outcome is null and (b.drill_by is null or b.drill_by = wid)), '[]'),
    'threat', (select t.threat from wb.towers t where t.wizard_id = wid), 'bb_threat', wb.cfg('bb_threat'))
$function$;
