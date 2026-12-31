-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_help(spell text, attack bigint, mana integer DEFAULT 0, blades integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); t wb.towers; v wb.invasions; o jsonb; h jsonb; m int := 0; bl int := 0;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into v from wb.invasions where id = attack for update;
  if v.id is null or v.outcome is not null then perform wb.fail('That fight is already over.'); end if;
  if not wb.sees_attack(w.id, v) then perform wb.fail('Nobody can see that band yet.'); end if;
  if exists (select 1 from wb.pledges p where p.invasion_id = v.id and p.wizard_id = w.id) then perform wb.fail('You have already helped against this one. The rest is up to everybody else.'); end if;
  -- the caller only says which kind; the size and the price are worked out here
  o := wb.attack_odds(v); h := wb.help_offer(w.id, o);
  if coalesce(wb_help.mana, 0) > 0 then m := (h->>'mana')::int; elsif coalesce(wb_help.blades, 0) > 0 then bl := (h->>'gear')::int; end if;
  if m + bl < 1 then perform wb.fail('You have nothing to send.'); end if;
  if floor(t.mana) < m then perform wb.fail(format('That takes %s Mana, and you have %s.', m, floor(t.mana))); end if;
  if floor(t.blades) < bl then perform wb.fail(format('That takes %s gear, and you have %s.', bl, floor(t.blades))); end if;
  update wb.towers tw set mana = tw.mana - m, blades = tw.blades - bl where tw.wizard_id = w.id;
  insert into wb.pledges (invasion_id, wizard_id, mana, blades) values (v.id, w.id, m, bl);
  update wb.invasions i set ward = i.ward + (h->>'ward')::float where i.id = v.id;
  delete from wb.odds_cache c where c.kind = 'attack' and c.id = v.id;
  return wb.attacks_view(w.id);
end $function$;
