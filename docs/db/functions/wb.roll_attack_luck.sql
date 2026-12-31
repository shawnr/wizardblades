-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.roll_attack_luck()
 RETURNS double precision
 LANGUAGE sql
AS $function$
  select 1 + coalesce((wb.cfg('econ')->>'attack_luck')::float, 0) * (2 * random() - 1)
$function$;
