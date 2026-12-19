-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.is_blocked(t text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  -- once with l33t symbols read as letters, once with them read as spaces
  select wb.is_blocked_raw(t) or wb.is_blocked_raw(regexp_replace(coalesce(t, ''), '[!|$@]+', ' ', 'g'))
$function$;
