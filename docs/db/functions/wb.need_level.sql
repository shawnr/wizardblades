-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.need_level(wid uuid, kinds text[], min_level integer, distinct_kinds integer)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
AS $function$
declare lv int := 1000000; k text; m int; got int; fk text[]; fv int[];
begin
  fk := coalesce((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = wid), '{}'); fv := wb.floor_levels(wid);
  for k, m in select x, count(*)::int from unnest(kinds) x group by x loop
    select a.level into got from unnest(fk, fv) a(kind, level) where a.kind = k order by a.level desc offset m - 1 limit 1;
    if got is null or got < min_level then return 0; end if;
    lv := least(lv, got);
  end loop;
  if distinct_kinds > 0 then
    select l into got from (select max(a.level) as l from unnest(fk, fv) a(kind, level) where a.kind <> 'hearth' group by a.kind order by 1 desc offset distinct_kinds - 1 limit 1) s;
    if got is null or got < min_level then return 0; end if;
    lv := least(lv, got);
  end if;
  return case when lv = 1000000 then 1 else lv end;
end $function$;
