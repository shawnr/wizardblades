-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.research_cost(lvl integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select round((wb.cfg('econ')#>>'{research,base}')::float * ((wb.cfg('econ')#>>'{research,growth}')::float ^ lvl))::int
$function$;
