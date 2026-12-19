-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.active_towers(at timestamp with time zone)
 RETURNS TABLE(wizard_id uuid, x integer, y integer)
 LANGUAGE sql
 STABLE
AS $function$
  select t.wizard_id, t.x, t.y from wb.towers t join wb.wizards w on w.id = t.wizard_id where wb.active_at(w, at)
$function$;
