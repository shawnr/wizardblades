-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.doors_open(early text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select now() >= coalesce((wb.cfg('doors_open_at') #>> '{}')::timestamptz, '-infinity'::timestamptz)
      or wb.early_ok(early)
$function$;
