-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mood_level(tea double precision, mess_pts integer, comfort double precision, dread double precision, relief double precision, clamp boolean DEFAULT true)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select case when clamp then least(1, greatest(0, x)) else x end
  from (select (m->>'tea')::float * coalesce(tea, 0.7)
             + (m->>'comfort')::float * coalesce(comfort, 1)
             + (m->>'mess')::float * wb.mood_tidy(mess_pts)
             - coalesce(dread, 0) + coalesce(relief, 0) x
        from (select wb.cfg('econ')->'mood' m) c) y
$function$;
