-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.study_slots(reading_list integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')#>>'{research,list_slots}')::int + (wb.cfg('econ')#>>'{research,list_extra}')::int * reading_list
    + wb.library_places()   -- the island's library lends everyone a hand
$function$;
