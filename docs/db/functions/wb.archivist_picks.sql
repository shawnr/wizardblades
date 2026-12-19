-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.archivist_picks(t wb.towers)
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare u wb.upgrades; lvl int;
begin
  if not exists (select 1 from wb.floors f where f.wizard_id = t.wizard_id and f.kind in ('library', 'scriptorium')) then return t; end if;
  select * into u from wb.upgrades x where coalesce((t.levels->>x.key)::int, 0) < x.max
    order by coalesce((t.levels->>x.key)::int, 0), x.ord limit 1;
  if u.key is null then return t; end if;
  lvl := coalesce((t.levels->>u.key)::int, 0);
  if t.lore < wb.research_cost(lvl) then return t; end if;
  t.lore := t.lore - wb.research_cost(lvl);
  t.research := jsonb_build_object('key', u.key, 'need', wb.research_pages(lvl), 'done', 0, 'by', 'archivist');
  return t;
end $function$;
