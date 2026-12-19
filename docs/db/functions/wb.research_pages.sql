-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.research_pages(lvl integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select round((wb.cfg('econ')#>>'{research,pages}')::float * ((wb.cfg('econ')#>>'{research,pages_growth}')::float ^ lvl))::int
$function$;
