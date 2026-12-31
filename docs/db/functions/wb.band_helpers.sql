-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.band_helpers(v wb.invasions)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE
AS $function$
  select h.id from (select p.wizard_id as id from wb.pledges p where p.invasion_id = v.id union select x.wizard_id from wb.strikes x where x.invasion_id = v.id) h
  where not (h.id = any(coalesce(v.targets, '{}')))
$function$;
