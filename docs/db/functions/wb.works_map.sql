-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.works_map()
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(json_build_object('work', h->>'work', 'places', case when h->>'work' = 'library' then wb.library_places() end, 'per_place', (wb.cfg('works')->>'rooms_per_place')::int, 'x', (h->>'x')::int, 'y', (h->>'y')::int,
      'built', (select coalesce(json_agg(s.key order by s.sort), '[]') from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work' and b.opened_at is not null),
      'next', (select json_build_object('key', s.key, 'name', s.name, 'part', case when b.filled_at is not null then 1 else floor(10.0*b.got/b.need)/10 end, 'opens_at', b.opens_at)
        from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work' and b.opened_at is null),
      'stages', (select json_agg(json_build_object('key', s.key, 'name', s.name, 'says', s.says) order by s.sort) from wb.work_stages s where s.work = h->>'work'))), '[]')
  from jsonb_array_elements(coalesce(wb.cfg('held_spots'), '[]')) h
  where wb.works_on() and exists (select 1 from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work')
$function$;
