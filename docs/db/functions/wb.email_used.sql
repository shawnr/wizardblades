-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.email_used(email text, but uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select count(*)::int from wb.emails e where wb.email_key(e.email) = wb.email_key(email_used.email) and e.wizard_id is distinct from but
$function$;
