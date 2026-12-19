-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.defenses_view(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(json_build_object('key', dk.key, 'name', dk.name, 'round', dk.round, 'does', dk.does,
    'kinds', dk.kinds, 'min_level', dk.min_level, 'distinct', dk.distinct_kinds,
    'level', wb.defense_level(wid, dk), 'built', exists (select 1 from wb.defenses d where d.wizard_id = wid and d.key = dk.key)) order by dk.ord), '[]')
  from wb.defense_kinds dk
$function$;
