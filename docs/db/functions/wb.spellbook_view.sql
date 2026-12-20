-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.spellbook_view(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(json_build_object('key', sk.key, 'name', sk.name, 'stat', sk.stat, 'does', sk.does,
    'kinds', sk.kinds, 'min_level', sk.min_level, 'distinct', sk.distinct_kinds, 'level', wb.spell_level(wid, sk)) order by sk.ord), '[]')
  from wb.spell_kinds sk where sk.gear is null   -- gear moves come with the Arsenal, not the Spellbook
$function$;
