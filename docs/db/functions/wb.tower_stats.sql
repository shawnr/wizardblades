-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_stats(wid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  with base as (select wb.stats(w.look) as s from wb.wizards w where w.id = wid),
       lv as (select f.kind, coalesce(l.level, 1) as level
              from (select f.kind, row_number() over (order by f.idx) as n from wb.floors f where f.wizard_id = wid) f
              left join unnest(wb.floor_levels(wid)) with ordinality as l(level, n) on l.n = f.n),
       add as (select fs.stat, sum(fs.amount * (1 + (wb.cfg('econ')->>'level_stat')::float * (lv.level - 1))) as amt
               from lv join wb.floor_stats fs on fs.kind = lv.kind group by fs.stat),
       dd as (select coalesce((select t.deeds from wb.towers t where t.wizard_id = wid), '{}'::jsonb) as d)
  select jsonb_build_object(
    'might',    round(((b.s->>'might')::numeric    + coalesce((select amt from add where stat = 'might'), 0)::numeric    + coalesce((dd.d->>'might')::numeric, 0)), 1),
    'wisdom',   round(((b.s->>'wisdom')::numeric   + coalesce((select amt from add where stat = 'wisdom'), 0)::numeric   + coalesce((dd.d->>'wisdom')::numeric, 0)), 1),
    'mending',  round(((b.s->>'mending')::numeric  + coalesce((select amt from add where stat = 'mending'), 0)::numeric  + coalesce((dd.d->>'mending')::numeric, 0)), 1),
    'mischief', round(((b.s->>'mischief')::numeric + coalesce((select amt from add where stat = 'mischief'), 0)::numeric + coalesce((dd.d->>'mischief')::numeric, 0)), 1))
  from base b, dd
$function$;
