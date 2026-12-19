-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_help(spell text, attack bigint, mana integer DEFAULT 0, blades integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; v wb.invasions; st jsonb; k double precision; m int; bl int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into v from wb.invasions where id = attack for update;
  if v.id is null or v.outcome is not null then perform wb.fail('That fight is already over.'); end if;
  if not wb.sees_attack(w.id, v) then perform wb.fail('Nobody can see that band yet.'); end if;
  m := least(greatest(coalesce(wb_help.mana, 0), 0), floor(t.mana)::int); bl := least(greatest(coalesce(wb_help.blades, 0), 0), floor(t.blades)::int);
  if m + bl < 1 then perform wb.fail('You have nothing to send.'); end if;
  st := wb.tower_stats(w.id); k := (e->>'stat_k')::float;
  update wb.towers tw set mana = tw.mana - m, blades = tw.blades - bl where tw.wizard_id = w.id;
  insert into wb.pledges (invasion_id, wizard_id, mana, blades) values (v.id, w.id, m, bl)
    on conflict (invasion_id, wizard_id) do update set mana = wb.pledges.mana + excluded.mana, blades = wb.pledges.blades + excluded.blades;
  update wb.invasions i set ward = i.ward + m * (e->>'ward_per_mana')::float * (1 + k * (st->>'wisdom')::float)
                                      + bl * (e->>'help_blade_ward')::float * (1 + k * (st->>'might')::float)
  where i.id = v.id;
  return wb.attacks_view(w.id);
end $function$;
