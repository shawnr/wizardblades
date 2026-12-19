-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.send_alert(kind text, subject text, body text)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare n int;
begin
  insert into wb.outbox (to_email, subject, body, kind)
    select e.email, subject,
           body || format(E'\n\nTo change which alerts the crows bring, or stop them: https://wizardblades.com/play/mail.html?t=%s', e.token), 'alert'
    from wb.emails e where e.confirmed and e.level in ('bigbad', 'letters') and kind = any(e.alerts);
  get diagnostics n = row_count;
  return n;
end $function$;
