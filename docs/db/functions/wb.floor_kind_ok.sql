-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_kind_ok(k text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select k in ('kitchen','library','garden','observatory','forge','mirrors','rooftop','hall',
               'workshop','bathhouse','armory','scriptorium','belfry','alchemy','dormitory','menagerie','music','tearoom',
               'nooks','gameroom','sauna','gym','laundry','pantry','jokeshop','lostfound','gallery','ballroom','hatroom','trophy','rookery','maze')
$function$;
