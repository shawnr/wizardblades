-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mood_tidy(mess_pts integer)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select greatest(0, 1 - coalesce(mess_pts, 0)::float / greatest(1, (wb.cfg('econ')#>>'{mood,mess_full}')::float))
$function$;
