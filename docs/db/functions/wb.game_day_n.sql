-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.game_day_n(d date)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select case when d >= (wb.cfg('clock')->>'base')::date then d - (wb.cfg('clock')->>'base')::date + 1 end
$function$;
