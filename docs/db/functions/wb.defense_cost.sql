-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.defense_cost(wid uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select round((wb.cfg('econ')->>'defense_lore')::float * (wb.cfg('econ')->>'defense_lore_growth')::float ^ (select count(*) from wb.defenses where wizard_id = wid))::int
$function$;
