-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bigbad_power(wid uuid, kind text)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.bigbad_powers(wid, kind))[1]
$function$;
