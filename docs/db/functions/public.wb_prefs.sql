-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_prefs(spell text, no_pranks boolean DEFAULT NULL::boolean, gentle boolean DEFAULT NULL::boolean)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  update wb.wizards z set no_pranks = coalesce(wb_prefs.no_pranks, z.no_pranks), gentle = coalesce(wb_prefs.gentle, z.gentle) where z.id = w.id returning z.* into w;
  return json_build_object('no_pranks', w.no_pranks, 'gentle', w.gentle);
end $function$;
