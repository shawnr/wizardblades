-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_email_token(token text, confirm boolean DEFAULT false, level text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e wb.emails;
begin
  if not wb.allow(wb.client(), 'mailtoken', 60, interval '1 hour') then perform wb.fail('Too many tries. Rest a while.'); end if;
  select * into e from wb.emails where wb.emails.token = wb_email_token.token;
  if e.wizard_id is null then perform wb.fail('That crow has flown. The link is old or wrong.'); end if;
  if level is not null and level not in ('none','bigbad','letters') then perform wb.fail('Unknown mail level.'); end if;
  update wb.emails set confirmed = confirmed or wb_email_token.confirm, level = coalesce(wb_email_token.level, wb.emails.level)
    where wizard_id = e.wizard_id returning * into e;
  return json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed, 'alerts', e.alerts);
end $function$;
