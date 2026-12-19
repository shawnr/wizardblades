-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.snippet(h text, b text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when length(x) > 140 then rtrim(left(x, 139)) || '…' else x end
  from (select regexp_replace(trim(concat_ws(' - ', nullif(h, ''), nullif(b, ''))), '\s+', ' ', 'g') x) y
$function$;
