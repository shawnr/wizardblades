-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.norm(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select regexp_replace(
           regexp_replace(translate(lower(t), '0134578@$!|', 'oieastbasil'), '[^a-z]+', ' ', 'g'),
           '([a-z])\1+', '\1', 'g')
$function$;
