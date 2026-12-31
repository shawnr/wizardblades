-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.throw_offer(viewer uuid, v wb.invasions)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select case when not (viewer = any(v.targets)) and exists (select 1 from wb.towers t where t.wizard_id = viewer) then
    (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'thrown', exists (select 1 from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer and x.spell = k.key)) order by k.min_level desc, k.ord desc), '[]')
     from (select s.* from wb.spell_kinds s where s.gear is null and wb.strike_ok(s.effect) and wb.spell_level(viewer, s) > 0
           order by s.min_level desc, s.ord desc limit (wb.cfg('econ')->>'throws')::int) k) end
$function$;
