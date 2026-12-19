-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tea_mood(x double precision)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select case when x >= (wb.cfg('econ')#>>'{teacups,calm}')::float then 'calm'
              when x >= (wb.cfg('econ')#>>'{teacups,fine}')::float then 'fine'
              when x >= (wb.cfg('econ')#>>'{teacups,jittery}')::float then 'jittery'
              else 'frazzled' end
$function$;
