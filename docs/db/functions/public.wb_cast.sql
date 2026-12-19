-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_cast(spell text, key text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); b wb.bigbads; sk wb.spell_kinds; n int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  perform wb.invasion_tick();
  b := wb.live_bigbad(w.id);
  if b.id is null then perform wb.fail('The Big Bad isn''t here. Line up your plan for when it comes.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_cast.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', sk.name)); end if;
  n := wb.siege_wave(b);
  perform wb.siege_mark(w.id);
  insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, live) values (b.id, n, w.id, 2, sk.key, true) on conflict do nothing;
  if not found then perform wb.fail('You have cast your extra spell this wave. The next wave is coming.'); end if;
  return wb.tower_view(w.id, w.id);
end $function$;
