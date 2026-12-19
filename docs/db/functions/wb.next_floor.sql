-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.next_floor(kinds text[], school text)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    (select k from unnest(array[wb.affinity(school),'kitchen','library','hall','garden','observatory','workshop','forge',
                                'bathhouse','nooks','armory','mirrors','scriptorium','belfry','rooftop','alchemy','tearoom','dormitory','menagerie','music',
                                'sauna','gameroom','gym','laundry','pantry','jokeshop','lostfound','gallery','ballroom','hatroom','trophy','owlery','maze'])
       with ordinality as u(k, o)
     where not (k = any(kinds)) and coalesce(array_length(kinds, 1), 0) >= wb.floor_unlock(k) order by o limit 1), 'kitchen')
$function$;
