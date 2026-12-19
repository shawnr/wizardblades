-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_level(wid uuid, built timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select wb.level_for(wb.floor_days(wid, built))
$function$;
