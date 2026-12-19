-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.roll_moods()
 RETURNS text[]
 LANGUAGE sql
AS $function$
  select array_agg(m order by g) from (select g, (select key from wb.moods where g > 0 order by random() limit 1) m from generate_series(1, 5) g) s
$function$;
