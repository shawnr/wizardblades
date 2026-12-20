-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.standing(wid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  with s as materialized (select t.wizard_id as id, case when t.wizard_id = wid then wb.tower_stats(wid) else wb.cached_stats(t.wizard_id) end as st from wb.towers t),
       v as (select id, (st->>'might')::float as might, (st->>'wisdom')::float as wisdom, (st->>'mending')::float as mending,
                    (st->>'mischief')::float as mischief from s),
       me as (select * from v where id = wid),
       o as (select * from v where id <> wid)
  select jsonb_build_object(
    'place', 1 + (select count(*) from o, me where o.might + o.wisdom + o.mending + o.mischief > me.might + me.wisdom + me.mending + me.mischief),
    'of', (select count(*) from v),
    'best', (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from me, lateral (values ('might', me.might), ('wisdom', me.wisdom), ('mending', me.mending), ('mischief', me.mischief)) x(k, val)
             where exists (select 1 from o) and val > 0
               and val > (select max(case x.k when 'might' then o.might when 'wisdom' then o.wisdom when 'mending' then o.mending else o.mischief end) from o)))
  from me
$function$;
