-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.defense_level(wid uuid, dk wb.defense_kinds)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
AS $function$
declare lv int := 1000000; k text; m int; got int;
begin
  for k, m in select x, count(*)::int from unnest(dk.kinds) x group by x loop
    -- the m-th best floor of this kind
    select l into got from (select wb.floor_level(wid, f.built_at) as l from wb.floors f where f.wizard_id = wid and f.kind = k order by 1 desc offset m - 1 limit 1) s;
    if got is null or got < dk.min_level then return 0; end if;
    lv := least(lv, got);
  end loop;
  if dk.distinct_kinds > 0 then
    -- the n-th best kind, each kind at its best floor
    select l into got from (select max(wb.floor_level(wid, f.built_at)) as l from wb.floors f where f.wizard_id = wid and f.kind <> 'hearth' group by f.kind order by 1 desc offset dk.distinct_kinds - 1 limit 1) s;
    if got is null or got < dk.min_level then return 0; end if;
    lv := least(lv, got);
  end if;
  return case when lv = 1000000 then 1 else lv end;
end $function$;
