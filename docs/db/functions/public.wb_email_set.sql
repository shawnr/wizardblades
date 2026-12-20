-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_email_set(spell text, email text, level text, alerts text[] DEFAULT NULL::text[])
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); em text := lower(trim(coalesce(email, ''))); e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  if level not in ('none','bigbad','letters') then perform wb.fail('Unknown mail level.'); end if;
  if alerts is not null and not (alerts <@ array['forecast', 'hour', 'result']) then perform wb.fail('Unknown alert.'); end if;
  if not wb.email_ok(em) then perform wb.fail('That does not look like an email address.'); end if;
  if not wb.allow(w.id::text, 'email', 5, interval '1 hour') then perform wb.fail('The crows need a rest. Try again in an hour.'); end if;
  select * into e from wb.emails where wizard_id = w.id;
  if e.wizard_id is not null and e.email = em then
    update wb.emails set level = wb_email_set.level, alerts = coalesce(wb_email_set.alerts, wb.emails.alerts) where wizard_id = w.id returning * into e;
    return json_build_object('address', em, 'level', level, 'confirmed', e.confirmed, 'alerts', e.alerts);
  end if;
  if wb.email_used(em, w.id) >= wb.email_cap(em) then perform wb.fail('That address already belongs to another wizard.'); end if;
  insert into wb.emails (wizard_id, email, level, confirmed, alerts) values (w.id, em, level, false, coalesce(alerts, '{forecast,hour,result}'))
    on conflict (wizard_id) do update set email = excluded.email, level = excluded.level, confirmed = false, alerts = coalesce(wb_email_set.alerts, wb.emails.alerts),
      token = encode(extensions.gen_random_bytes(18), 'hex')
    returning * into e;
  if not wb.allow('to:' || em, 'confirm', 3, interval '1 day') then perform wb.fail('That address has had enough crows for today.'); end if;
  insert into wb.outbox (to_email, subject, body, kind) values (em, 'Confirm your crow',
    format(E'Greetings, %s.\n\nA crow was asked to bring you news from the Wizard Blades. If that was you, confirm here:\n\nhttps://wizardblades.com/play/mail.html?t=%s&confirm=1\n\nIf it was not you, ignore this and no crow will trouble you again.', w.name, e.token), 'confirm');
  return json_build_object('address', em, 'level', level, 'confirmed', false, 'alerts', e.alerts);
end $function$;
