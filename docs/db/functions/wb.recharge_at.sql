-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.recharge_at(secs double precision, speed double precision)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select greatest((wb.cfg('econ')#>>'{recharge,min}')::float, secs / greatest(0.1, speed))
$function$;
