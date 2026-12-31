-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bag(wid uuid, gate boolean)
 RETURNS text[]
 LANGUAGE sql
 STABLE
AS $function$
  with known as materialized (
         select k.key, k.stat, k.min_level, k.ord, array_position(p.spells, k.key) as pos
         from wb.spell_kinds k left join wb.plans p on p.wizard_id = wid
         where k.gear is null and wb.spell_level(wid, k) > 0 and (not gate or wb.strike_ok(k.effect))),
       ranked as (
         select q.key, q.pos, q.ord, row_number() over (partition by q.stat order by q.pos nulls last, q.min_level desc, q.ord desc) as nth, q.min_level from known q)
  select coalesce(array_agg(x.key order by x.pos nulls last, x.ord), '{}')
  from (select r.* from ranked r order by r.pos nulls last, r.nth, r.min_level desc, r.ord desc limit (wb.cfg('econ')->>'plan_slots')::int) x
$function$;
