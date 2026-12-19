-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_days(wid uuid, built timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select count(*)::int from wb.visits v where v.wizard_id = wid and v.day >= wb.pacific_day(built)
$function$;
