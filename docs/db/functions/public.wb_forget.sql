-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_forget(spell text, name text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  if lower(trim(coalesce(wb_forget.name, ''))) <> lower(trim(w.name)) then
    perform wb.fail('Type your wizard''s name exactly to confirm.');
  end if;
  delete from wb.wizards where id = w.id;
  insert into wb.chronicle (text, kind) values (format('In this year the wizard %s packed a small bag and wandered off the map. The scaffolding was taken down by morning.', w.name), 'leave');
  return json_build_object('ok', true);
end $function$;
