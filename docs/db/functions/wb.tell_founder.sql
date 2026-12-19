-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tell_founder(subject text, body text)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
declare em text := nullif(wb.cfg('founder_email') #>> '{}', '');
begin
  if em is null then return false; end if;
  insert into wb.outbox (to_email, subject, body, kind) values (em, subject, body, 'founder');
  return true;
end $function$;
