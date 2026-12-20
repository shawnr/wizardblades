-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.archivist_picks(t wb.towers)
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare u wb.upgrades; lvl int;
begin
  if not exists (select 1 from wb.floors f where f.wizard_id = t.wizard_id and f.kind in ('library', 'scriptorium')) then return t; end if;
  -- the Archivist works down the reading list; a study already as good as it gets comes off the list
  loop
    if coalesce(array_length(t.study_queue, 1), 0) = 0 then return t; end if;
    select * into u from wb.upgrades x where x.key = t.study_queue[1];
    lvl := coalesce((t.levels->>u.key)::int, 0);
    exit when u.key is not null and lvl < u.max;
    t.study_queue := t.study_queue[2:];
  end loop;
  -- not enough Lore yet: the study waits at the top of the list
  if t.lore < wb.research_cost(lvl) then return t; end if;
  t.lore := t.lore - wb.research_cost(lvl);
  t.research := jsonb_build_object('key', u.key, 'need', wb.research_pages(lvl), 'done', 0, 'by', 'archivist');
  t.study_queue := t.study_queue[2:];
  return t;
end $function$;
