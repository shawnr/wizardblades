-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.send_alert(kind text, subject text, body text)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare n int;
begin
  insert into wb.mailbag (wizard_id, kind, urgent, subject, body)
    select e.wizard_id, 'alert', send_alert.kind = 'hour', subject, body
    from wb.emails e where e.confirmed and e.level in ('bigbad', 'letters') and send_alert.kind = any(e.alerts);
  get diagnostics n = row_count;
  return n;
end $function$;
