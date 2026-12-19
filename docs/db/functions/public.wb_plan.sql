-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_plan(spell text, spells text[])
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); s text; slots int := (wb.cfg('econ')->>'plan_slots')::int; sk wb.spell_kinds;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  spells := coalesce(spells, '{}');
  if coalesce(array_length(spells, 1), 0) > slots then perform wb.fail(format('A plan has %s spells, one for each wave.', slots)); end if;
  foreach s in array spells loop
    select * into sk from wb.spell_kinds k where k.key = s;
    if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
    if wb.spell_level(w.id, sk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', sk.name)); end if;
  end loop;
  insert into wb.plans (wizard_id, spells, updated_at) values (w.id, spells, now())
    on conflict (wizard_id) do update set spells = excluded.spells, updated_at = now();
  return wb.tower_view(w.id, w.id);
end $function$;
