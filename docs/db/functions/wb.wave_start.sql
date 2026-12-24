-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.wave_start(n integer)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(sum(s::float), 0) from jsonb_array_elements_text(wb.cfg('econ')->'wave_secs') with ordinality x(s, i) where i < n
$function$;
