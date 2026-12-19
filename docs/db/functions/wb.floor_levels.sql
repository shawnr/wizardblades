-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_levels(wid uuid)
 RETURNS integer[]
 LANGUAGE plpgsql
AS $function$
declare key text := 'wb.lv_' || replace(wid::text, '-', ''); v text := current_setting(key, true);
        n int := (select count(*) from wb.floors f where f.wizard_id = wid); lv int[];
begin
  if v is not null and v <> '' and split_part(v, '|', 1) = n::text then return split_part(v, '|', 2)::int[]; end if;
  lv := (select coalesce(array_agg(a.level order by a.idx), '{}') from wb.floor_ages(wid) a);
  perform set_config(key, n || '|' || lv::text, true);
  return lv;
end $function$;
