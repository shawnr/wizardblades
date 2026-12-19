-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.heart_mark(aid bigint, d date, k text, other bigint, role text, place text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE sql
AS $function$
  insert into wb.life_marks as m (apprentice_id, day, kind, key, step, len, other, role, place) values (aid, d, 'heart', k, 1, 1, other, role, place)
  on conflict (apprentice_id, day, kind) do update set key = excluded.key, other = excluded.other, role = excluded.role, place = excluded.place
    where wb.heart_rank(m.key) < wb.heart_rank(excluded.key)
$function$;
