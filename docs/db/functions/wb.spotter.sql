-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.spotter(wid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('observatory', 'belfry'))
$function$;
