-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_plea(name text, note text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare nm text := wb.clean(name, 40); nt text := wb.clean(note, 300);
begin
  if nm = '' then perform wb.fail('The beacon needs a name to shout.'); end if;
  if nt = '' then perform wb.fail('Say how the founder can find you: a phone, an address, a pigeon.'); end if;
  if not wb.allow(wb.client(), 'plea', 3, interval '1 hour') or not wb.allow('all', 'plea', 30, interval '1 day') then
    perform wb.fail('The beacon is still smoking. Try again in an hour.');
  end if;
  perform wb.tell_founder(format('A distress beacon: %s', nm),
    format(E'Someone lit the distress beacon on the front page.\n\nWizard: %s\nHow to reach them: %s\n\nIf you know them, open the Founder''s bench and make a new-spell link for that name, then send it to them.', nm, nt));
  return json_build_object('ok', true);
end $function$;
