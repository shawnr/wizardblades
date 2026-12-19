-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.routine_of(aid bigint, d date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select wb.routine(aid, d,
    (select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') from wb.floors f join wb.apprentices a on a.wizard_id = f.wizard_id where a.id = aid),
    (wb.apprentice_floor(aid)).idx,
    exists (select 1 from wb.life_marks m where m.apprentice_id = aid and m.day = d and m.kind = 'sick'))
$function$;
