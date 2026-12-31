-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.known_for(wid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('what', q.what, 'n', q.n) || case when q.kind is null then '{}'::jsonb else jsonb_build_object('kind', q.kind) end order by q.ord), '[]')
  from (
    (select 1 as ord, 'floor' as what, f.kind, count(*) as n from wb.floors f where f.wizard_id = wid and f.idx > 0
       group by f.kind having count(*) > 1 order by count(*) desc, min(f.idx) limit 1)
    union all
    select 2, 'helped', null, count(distinct x.id) from wb.invasions v, unnest(v.targets) x(id)
      where not v.drill and wid <> all(v.targets)
        and (exists (select 1 from wb.pledges p where p.invasion_id = v.id and p.wizard_id = wid)
          or exists (select 1 from wb.strikes s where s.invasion_id = v.id and s.wizard_id = wid))
    union all
    select 3, 'bigbads', null, count(*) from wb.bigbads b where b.outcome is not null and b.drill_by is null
      and (exists (select 1 from wb.siege_seen z where z.bigbad_id = b.id and z.wizard_id = wid)
        or exists (select 1 from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = wid and p.mana > 0))
    union all
    select 4, i.kind || 's', null, count(*) from wb.sent_items s join wb.shop_items i on i.key = s.item
      where s.from_id = wid and s.at > now() - interval '30 days' and i.kind in ('gift', 'prank') group by i.kind
  ) q where q.n > 0
$function$;
