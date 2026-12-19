-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.hard_now(aid bigint, d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists (select 1 from wb.life_marks m where m.apprentice_id = aid and m.day = d
                   and ((m.kind = 'sick' and m.key like 'hd\_%') or (m.kind = 'hard' and m.key in ('hd_heartbreak', 'hd_home') and m.role is distinct from 'b' and m.step <= 3)
                        or (m.kind = 'pet' and m.key in ('p_lost', 'p_ran', 'p_grieve'))))
$function$;
