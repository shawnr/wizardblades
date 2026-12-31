-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_days(wid uuid, built timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select wb.growth_days((select coalesce(array_agg(v.day), '{}') from wb.visits v where v.wizard_id = wid), wb.pacific_day(built))
$function$;
