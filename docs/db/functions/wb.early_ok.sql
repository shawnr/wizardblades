-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.early_ok(early text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(early, '') <> '' and wb.cfg('early_hash') is not null
     and wb.sha('early:' || early) = (wb.cfg('early_hash') #>> '{}')
$function$;
