-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_defend(spell text, key text, remove boolean DEFAULT false)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); t wb.towers; dk wb.defense_kinds; nf int; cost int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into dk from wb.defense_kinds d where d.key = wb_defend.key;
  if dk.key is null then perform wb.fail('Nobody here knows how to build that.'); end if;
  if remove then
    delete from wb.defenses d where d.wizard_id = w.id and d.key = dk.key;
    return wb.tower_view(w.id, w.id);
  end if;
  if exists (select 1 from wb.defenses d where d.wizard_id = w.id and d.key = dk.key) then perform wb.fail(format('You already have %s.', dk.name)); end if;
  if wb.defense_level(w.id, dk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', dk.name)); end if;
  select count(*) into nf from wb.floors f where f.wizard_id = w.id;
  if (select count(*) from wb.defenses d where d.wizard_id = w.id) >= wb.defense_slots(nf) then
    perform wb.fail(format('No room for another defense. Every %s floors make room for one.', (wb.cfg('econ')->>'floors_per_defense'))); end if;
  cost := wb.defense_cost(w.id);
  if t.lore < cost then perform wb.fail(format('%s takes %s Lore.', dk.name, cost)); end if;
  update wb.towers set lore = lore - cost where wizard_id = w.id;
  insert into wb.defenses (wizard_id, key) values (w.id, dk.key);
  insert into wb.chronicle (text, kind) values (format('In this year %s set up %s at their tower.', w.name, dk.name), 'tower');
  return wb.tower_view(w.id, w.id);
end $function$;
