-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.hands_in(b wb.bigbads, n integer)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE
AS $function$
  select p.wizard_id from wb.bigbad_pledges p where p.bigbad_id = b.id and p.ward > 0
  union
  select p.wizard_id from wb.plans p join wb.towers t on t.wizard_id = p.wizard_id join wb.wizards w on w.id = p.wizard_id
    where cardinality(p.spells) > 0 and wb.active_at(w, least(now(), b.arrives_at)) and (b.drill_by is null or p.wizard_id = b.drill_by)
  union
  select z.wizard_id from wb.siege_seen z where z.bigbad_id = b.id and z.wave <= n
$function$;
