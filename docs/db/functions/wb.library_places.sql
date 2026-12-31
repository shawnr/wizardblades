-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.library_places()
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select case when wb.works_on() then (select count(*) from wb.work_builds b join wb.work_stages s on s.key = b.stage
    where s.work = 'library' and b.opened_at is not null)::int / (wb.cfg('works')->>'rooms_per_place')::int else 0 end $function$;
