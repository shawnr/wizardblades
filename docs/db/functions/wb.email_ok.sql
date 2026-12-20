-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.email_ok(email text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200
$function$;
