-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_scare(wid uuid)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); st jsonb := wb.tower_stats(wid); t wb.towers; w wb.wizards; kinds text[]; named int; r jsonb; mirrors double precision := 0; i int;
begin
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return 0; end if;   -- a tower that has gone scares nobody
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'mirrors' then mirrors := mirrors + (r->'staff'->>(i - 1))::float; end if;
  end loop;
  return (e->>'scare_per_mischief')::float * (st->>'mischief')::float + (e->>'scare_per_mirror')::float * mirrors + wb.def_sum(wid, 'scare')
    + coalesce((wb.gear_perks(wid)->>'scare')::float, 0);   -- flying war carpets carry a few of them off
end $function$;
