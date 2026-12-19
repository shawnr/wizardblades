-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_rekey(token text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r wb.rekeys; sp text;
begin
  if not wb.allow(wb.client(), 'rekey', 20, interval '1 hour') then perform wb.fail('Too many tries. Rest a while.'); end if;
  select * into r from wb.rekeys where wb.rekeys.token = wb_rekey.token and not used and expires_at > now();
  if r.wizard_id is null then perform wb.fail('That link has expired or was already used.'); end if;
  loop
    sp := wb.new_spell();
    exit when not exists (select 1 from wb.wizards where spell_hash = wb.sha(sp));
  end loop;
  update wb.wizards set spell_hash = wb.sha(sp) where id = r.wizard_id;
  update wb.rekeys set used = true where wb.rekeys.token = r.token;
  return json_build_object('spell', sp);
end $function$;
