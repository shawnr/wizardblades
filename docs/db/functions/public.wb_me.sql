-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_me(spell text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); t wb.towers; e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  select * into t from wb.towers where wizard_id = w.id;
  select * into e from wb.emails where wizard_id = w.id;
  return json_build_object('id', w.id, 'name', w.name, 'title', w.title, 'look', w.look, 'no_pranks', w.no_pranks, 'gentle', w.gentle,
    'stats', wb.stats(w.look), 'created_at', w.created_at, 'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at,
    'tower', case when t.wizard_id is null then null else json_build_object('x', t.x, 'y', t.y) end,
    'email', case when e.wizard_id is null then null else json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed, 'alerts', e.alerts) end);
end $function$;
