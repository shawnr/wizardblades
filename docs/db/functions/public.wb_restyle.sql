-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_restyle(spell text, look jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; free boolean; school_moves boolean; parts_move boolean; heart boolean;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.look_ok(look) then perform wb.fail('The tailor does not make that.'); end if;
  look := wb.look_clean(look);
  free := now() < w.created_at + interval '48 hours';
  school_moves := look->>'school' <> w.look->>'school';
  parts_move := (look - 'school') <> (w.look - 'school');
  if not school_moves and not parts_move then return json_build_object('look', w.look); end if;
  if parts_move and not free and w.look_changed_at is not null and w.look_changed_at > now() - interval '1 day' then
    perform wb.fail('The tailor sees each wizard once a day. Come back tomorrow.');
  end if;
  if school_moves and not free then
    select * into t from wb.towers where wizard_id = w.id;
    heart := t.foreman or exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = 'hall');
    if not coalesce(heart, false) then perform wb.fail('A Change of Heart unlocks once your tower runs a lane on its own: hire a Foreman or build a Conjuring Hall.'); end if;
    if w.school_changed_at is not null and w.school_changed_at > now() - interval '30 days' then perform wb.fail('A heart can only change once a month.'); end if;
    perform wb.settle(w.id);
    if (select lore from wb.towers where wizard_id = w.id) < (e->>'heart_lore')::float then perform wb.fail(format('A Change of Heart costs %s Lore.', e->>'heart_lore')); end if;
    update wb.towers set lore = lore - (e->>'heart_lore')::float where wizard_id = w.id;
  end if;
  if school_moves then
    perform wb.settle(w.id);
    insert into wb.chronicle (text, kind) values (format('In this year the wizard %s forsook %s for %s, and the apprentices pretended not to notice.',
      w.name, initcap(case w.look->>'school' when 'hedge' then 'nature' else w.look->>'school' end),
      initcap(case look->>'school' when 'hedge' then 'nature' else look->>'school' end)), 'heart');
  end if;
  update wb.wizards set look = wb_restyle.look,
    look_changed_at = case when parts_move and not free then now() else look_changed_at end,
    school_changed_at = case when school_moves and not free then now() else school_changed_at end
  where id = w.id;
  return json_build_object('look', look);
end $function$;
