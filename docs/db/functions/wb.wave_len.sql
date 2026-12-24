-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.wave_len(n integer)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')->'wave_secs'->>(n - 1))::float
$function$;
