-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.clean(t text, maxlen integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select left(trim(regexp_replace(coalesce(t, ''), '[\x00-\x08\x0B-\x1F\x7F]', '', 'g')), maxlen)
$function$;
