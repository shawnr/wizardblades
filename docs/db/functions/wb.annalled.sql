-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.annalled(wid uuid, d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select d < (wb.cfg('clock')->>'base')::date
      or d < coalesce((select wb.game_day(t.placed_at) from wb.towers t where t.wizard_id = wid), d + 1)
      or exists (select 1 from wb.annals a where a.wizard_id = wid and d between a.first_day and a.last_day)
$function$;
