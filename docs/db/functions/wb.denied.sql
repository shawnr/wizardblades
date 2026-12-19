-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.denied()
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('error', coalesce(current_setting('wb.denied', true), 'That spell opens no door here.'))
$function$;
