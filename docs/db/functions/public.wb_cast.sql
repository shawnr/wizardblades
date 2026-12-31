-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_cast(spell text, key text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); b wb.bigbads; sk wb.spell_kinds; n int; n_slot int; last timestamptz;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  perform wb.invasion_tick();
  perform wb.siege_step(w.id, false);
  b := wb.live_bigbad(w.id);
  if b.id is null then perform wb.fail('The Big Bad isn''t here. Line up your plan for when it comes.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_cast.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then
    perform wb.fail(case when sk.gear is not null then format('Your Arsenal needs some %s for %s.', (select g->>'many' from jsonb_array_elements(wb.cfg('econ')#>'{gear,kinds}') g where g->>'key' = sk.gear), sk.name)
                         else format('Your floors have not found %s yet.', sk.name) end);
  end if;
  if sk.gear is null and not (sk.key = any(wb.bag(w.id, false))) then perform wb.fail(format('%s is at home on the shelf. You brought five others.', sk.name)); end if;
  n := wb.siege_wave(b);
  if n > (wb.cfg('econ')->>'siege_waves')::int then perform wb.fail('The last wave is over. The towers are counting up.'); end if;
  -- a spell comes back on its own clock: Wisdom and a happy tower bring it back sooner
  perform pg_advisory_xact_lock(hashtext('cast:' || w.id::text));   -- before the recharge check, so two quick taps can't both pass
  select max(x.cast_at) into last from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = w.id and x.spell = sk.key and x.slot >= 2;
  if last is not null and last + make_interval(secs => wb.recharge_s(w.id, sk)) > now() then
    perform wb.fail(format('%s is still coming back: %s more seconds.', sk.name, ceil(extract(epoch from last + make_interval(secs => wb.recharge_s(w.id, sk)) - now()))::int));
  end if;
  perform wb.siege_mark(w.id);
  insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, live)
    values (b.id, n, w.id, coalesce((select max(x.slot) from wb.siege_casts x where x.bigbad_id = b.id and x.wave = n and x.wizard_id = w.id), 1) + 1, sk.key, true) returning slot into n_slot;
  perform wb.count_casts(b.id, n, w.id, n_slot);   -- it shows on the health bars at once
  return wb.tower_view(w.id, w.id);
end $function$;
