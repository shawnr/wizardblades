-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.defense_slots(nf integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select (nf / (wb.cfg('econ')->>'floors_per_defense')::int)::int
$function$;
