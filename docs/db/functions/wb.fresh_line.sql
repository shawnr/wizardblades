-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.fresh_line(kind text, seed text, aid bigint, d date, days integer)
 RETURNS wb.life_lines
 LANGUAGE sql
 STABLE
AS $function$
  select l.* from wb.life_lines l where l.kind = fresh_line.kind
  order by exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day >= d - days and x.day < d and (l.kind || ':' || l.n) = any(x.keys)),
           wb.ahash((seed || l.n)) limit 1
$function$;
