-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_stats(wid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  with base as (select wb.stats(w.look) as s from wb.wizards w where w.id = wid),
       add as (select fs.stat, sum(fs.amount) as amt from wb.floors f join wb.floor_stats fs on fs.kind = f.kind where f.wizard_id = wid group by fs.stat)
  select jsonb_build_object(
    'might',    round(((b.s->>'might')::numeric    + coalesce((select amt from add where stat = 'might'), 0)::numeric), 1),
    'wisdom',   round(((b.s->>'wisdom')::numeric   + coalesce((select amt from add where stat = 'wisdom'), 0)::numeric), 1),
    'mending',  round(((b.s->>'mending')::numeric  + coalesce((select amt from add where stat = 'mending'), 0)::numeric), 1),
    'mischief', round(((b.s->>'mischief')::numeric + coalesce((select amt from add where stat = 'mischief'), 0)::numeric), 1))
  from base b
$function$;
