-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.veteran(nf integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select floor(nf / greatest(1, (wb.cfg('econ')->>'per_floors')::float))::int
$function$;
