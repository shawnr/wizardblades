-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mess_text(k text, lv integer, seed text)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select m.text from wb.mess_lines m where m.level = lv and (m.kind = k or m.kind is null)
  order by wb.ahash(seed || ':' || m.id) limit 1
$function$;
