-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.has_post(wid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('rookery', 'belfry'))
$function$;
