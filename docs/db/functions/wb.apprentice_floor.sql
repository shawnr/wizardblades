-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.apprentice_floor(aid bigint)
 RETURNS wb.floors
 LANGUAGE sql
 STABLE
AS $function$
  select f.* from wb.apprentices a join wb.floors f on f.wizard_id = a.wizard_id where a.id = aid order by f.idx
  offset ((select count(*) from wb.apprentices x join wb.apprentices y on y.wizard_id = x.wizard_id and y.id < x.id where x.id = aid)
          % greatest(1, (select count(*) from wb.apprentices a2 join wb.floors f2 on f2.wizard_id = a2.wizard_id where a2.id = aid))) limit 1
$function$;
