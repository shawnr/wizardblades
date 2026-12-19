-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.need_level(wid uuid, kinds text[], min_level integer, distinct_kinds integer)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
AS $function$
declare lv int := 1000000; k text; m int; got int;
begin
  for k, m in select x, count(*)::int from unnest(kinds) x group by x loop
    select l into got from (select wb.floor_level(wid, f.built_at) as l from wb.floors f where f.wizard_id = wid and f.kind = k order by 1 desc offset m - 1 limit 1) s;
    if got is null or got < min_level then return 0; end if;
    lv := least(lv, got);
  end loop;
  if distinct_kinds > 0 then
    select l into got from (select max(wb.floor_level(wid, f.built_at)) as l from wb.floors f where f.wizard_id = wid and f.kind <> 'hearth' group by f.kind order by 1 desc offset distinct_kinds - 1 limit 1) s;
    if got is null or got < min_level then return 0; end if;
    lv := least(lv, got);
  end if;
  return case when lv = 1000000 then 1 else lv end;
end $function$;
