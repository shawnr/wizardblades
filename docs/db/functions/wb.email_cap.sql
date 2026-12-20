-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.email_cap(email text)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce((wb.cfg('email_caps') ->> wb.email_key(email))::int, (wb.cfg('econ') ->> 'wizards_per_email')::int, 1)
$function$;
