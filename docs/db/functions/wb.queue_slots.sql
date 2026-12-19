-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.queue_slots(clipboard integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')->>'queue_slots')::int + (wb.cfg('econ')->>'clipboard_slots')::int * clipboard
$function$;
