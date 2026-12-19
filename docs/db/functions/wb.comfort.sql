-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.comfort(kinds text[])
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select least(1, coalesce(sum((m->'comfort_floors'->>k)::float), 0)
               / greatest(1, coalesce(array_length(kinds, 1), 0)::float / (m->>'comfort_per')::float))
  from (select wb.cfg('econ')->'mood' m) c left join unnest(coalesce(kinds, '{}')) k on m->'comfort_floors' ? k
  group by m
$function$;
