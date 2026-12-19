-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mood_level(tea double precision, mess_pts integer, threat text)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select (m->>'tea')::float * coalesce(tea, 0.7)
       + (m->>'mess')::float * wb.mood_tidy(mess_pts)
       + (m->>'threat')::float * case when threat is null then 1 else 0 end
  from (select wb.cfg('econ')->'mood' m) x
$function$;
