-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_prefs(spell text, no_pranks boolean)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  update wb.wizards set no_pranks = wb_prefs.no_pranks where id = w.id;
  return json_build_object('no_pranks', no_pranks);
end $function$;
