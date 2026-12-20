-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.email_key(email text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when d in ('gmail.com', 'googlemail.com') then replace(l, '.', '') || '@gmail.com' else l || '@' || d end
  from (select split_part(split_part(e, '@', 1), '+', 1) l, split_part(e, '@', 2) d
        from (select lower(trim(coalesce(email, ''))) e) x) y
$function$;
