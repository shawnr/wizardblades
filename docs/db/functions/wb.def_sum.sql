-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.def_sum(wid uuid, eff text)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(sum(case when eff = 'count' then 1 else dk.amount end * (1 + (wb.cfg('econ')->>'level_bonus')::float * (greatest(1, wb.defense_level(wid, dk)) - 1))), 0)
  from wb.defenses d join wb.defense_kinds dk on dk.key = d.key
  where d.wizard_id = wid and (eff = 'count' or dk.effect = eff)
$function$;
