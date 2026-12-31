-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_strike(spell text, key text, band bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); v wb.invasions; sk wb.spell_kinds; last timestamptz; r jsonb; live_s double precision := (wb.cfg('econ')->>'attack_live_s')::float; home boolean;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  select * into v from wb.invasions inv where inv.id = band and inv.outcome is null and inv.targets is not null and wb.sees_attack(w.id, inv);
  home := w.id = any(v.targets);
  if v.id is null then perform wb.fail('That band has gone. The tower will tell you how it went.'); end if;
  if not home and not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if home and now() < v.arrives_at - make_interval(secs => live_s) then perform wb.fail('The band isn''t at the gate yet. It will be soon.'); end if;
  if now() >= v.arrives_at then perform wb.fail('Too late: the fight is being settled.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_strike.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then
    perform wb.fail(case when sk.gear is not null then format('Your Arsenal needs some %s for %s.', (select g->>'many' from jsonb_array_elements(wb.cfg('econ')#>'{gear,kinds}') g where g->>'key' = sk.gear), sk.name)
                         else format('Your floors have not found %s yet.', sk.name) end);
  end if;
  if not wb.strike_ok(sk.effect) then perform wb.fail(format('%s won''t help in a fight at the gate. Save it for the Big Bad.', sk.name)); end if;
  perform pg_advisory_xact_lock(hashtext('strike:' || w.id::text));   -- before the recharge check
  if home and sk.gear is null and not (sk.key = any(wb.bag(w.id, true))) then perform wb.fail(format('%s is at home on the shelf. You brought five others.', sk.name)); end if;
  -- at a friend's gate: a few spells, each of them once
  if not home then
    if sk.gear is not null then perform wb.fail('That only reaches your own gate. Throw a spell instead.'); end if;
    if exists (select 1 from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id and x.spell = sk.key) then perform wb.fail(format('They have already seen your %s.', sk.name)); end if;
    if (select count(*) from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id) >= (wb.cfg('econ')->>'throws')::int then
      perform wb.fail('You have thrown all you can at this one. The rest is up to everybody else.'); end if;
  end if;
  select max(x.cast_at) into last from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id and x.spell = sk.key;
  if last is not null and last + make_interval(secs => wb.recharge_s(w.id, sk)) > now() then
    perform wb.fail(format('%s is still coming back: %s more seconds.', sk.name, ceil(extract(epoch from last + make_interval(secs => wb.recharge_s(w.id, sk)) - now()))::int));
  end if;
  r := wb.strike_of(w.id, sk, v);
  insert into wb.strikes (invasion_id, wizard_id, n, spell, as_spell, power, scare)
    values (v.id, w.id, coalesce((select max(x.n) from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id), 0) + 1, sk.key, r->>'as', (r->>'power')::float, (r->>'scare')::float);
  delete from wb.odds_cache c where c.kind = 'attack' and c.id = v.id;   -- the odds on the card move with every strike
  return wb.tower_view(w.id, w.id);
end $function$;
