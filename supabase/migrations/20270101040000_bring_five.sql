-- Bring five. A wizard carries five spells to a fight, at the gate or against the Big Bad: the five in the
-- battle plan. A plan with doubles in it, or none, is filled up with the best of the rest, one of each
-- stat first. Gear moves come with the Arsenal and are not counted.
create or replace function wb.bag(wid uuid, gate boolean) returns text[] language sql stable as $$
  with known as materialized (
         select k.key, k.stat, k.min_level, k.ord, array_position(p.spells, k.key) as pos
         from wb.spell_kinds k left join wb.plans p on p.wizard_id = wid
         where k.gear is null and wb.spell_level(wid, k) > 0 and (not gate or wb.strike_ok(k.effect))),
       ranked as (
         select q.key, q.pos, q.ord, row_number() over (partition by q.stat order by q.pos nulls last, q.min_level desc, q.ord desc) as nth, q.min_level from known q)
  select coalesce(array_agg(x.key order by x.pos nulls last, x.ord), '{}')
  from (select r.* from ranked r order by r.pos nulls last, r.nth, r.min_level desc, r.ord desc limit (wb.cfg('econ')->>'plan_slots')::int) x
$$;
revoke all on function wb.bag(uuid, boolean) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.strike_hud(viewer uuid, v wb.invasions)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('speed', round(spd::numeric, 2),
    'recharge', (select jsonb_object_agg(k.key, round(wb.recharge_at(k.recharge, spd)::numeric, 1)) from wb.spell_kinds k),
    'ready', (select coalesce(jsonb_object_agg(q.spell, q.ready_at), '{}') from (select x.spell, max(x.cast_at) + make_interval(secs => wb.recharge_at(k.recharge, spd)) as ready_at
                from wb.strikes x join wb.spell_kinds k on k.key = x.spell where x.invasion_id = v.id and x.wizard_id = viewer group by x.spell, k.key) q where q.ready_at > now()),
    'spells', to_jsonb(wb.bag(viewer, true)),
    'moves', (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'stat', k.stat, 'does', k.does, 'gear', k.gear,
        'n', floor(coalesce((t.gear->>k.gear)::float, 0))) order by k.ord), '[]')
      from wb.spell_kinds k join wb.towers t on t.wizard_id = viewer where k.gear is not null and coalesce((t.gear->>k.gear)::float, 0) >= 1),
    'last', (select x.spell from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer order by x.n desc limit 1),
    'others', (select coalesce(json_agg(distinct z.name), '[]') from wb.strikes x join wb.wizards z on z.id = x.wizard_id where x.invasion_id = v.id and x.wizard_id <> viewer))
  from (select wb.recharge_speed(viewer) spd offset 0) s   -- offset 0: work it out once, not once per spell
$function$;

CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'match', round(((wb.bigbad_powers(viewer, v.kind))[3] * 100)::numeric), 'match_each', round((wb.cfg('econ')#>>'{bb_match,per}')::numeric * 100),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    -- this wizard's share of the Ward, until the siege begins, and who has pledged so far
    'share', case when wv < 1 and exists (select 1 from wb.towers t where t.wizard_id = viewer) then (wb.pledge_share(b, viewer)->>'mana')::float end,
    'pledgers', (select coalesce(jsonb_agg(z.name order by z.name), '[]') from wb.bigbad_pledges p join wb.wizards z on z.id = p.wizard_id where p.bigbad_id = b.id and p.ward > 0),
    -- the wizards with a hand in it so far, and how many each of its bars needs
    'hands', (select jsonb_build_object('in', coalesce(jsonb_agg(z.name order by z.name), '[]'), 'you', coalesce(bool_or(z.id = viewer), false), 'need', to_jsonb(wb.hands_need(b)),
        -- and the five spells each of them brings
        'bring', coalesce(jsonb_agg(jsonb_build_object('name', z.name, 'spells', wb.bag(z.id, false)) order by z.name), '[]'))
      from wb.hands_in(b, greatest(1, wv)) h(id) join wb.wizards z on z.id = h.id),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  || jsonb_build_object(
    'wave', wv, 'waves_total', (wb.cfg('econ')->>'siege_waves')::int,
    'wave_ends', b.arrives_at + make_interval(secs => wb.wave_start(greatest(1, wv) + 1)),
    'ends_at', b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'siege_waves')::int + 1)),
    -- the wise see every mood in the forecast; everyone sees one wave ahead, and a Star Chart two
    'moods', (select jsonb_agg(case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float or g <= greatest(1, wv) + 1
        or (g <= wv + 2 and exists (select 1 from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and coalesce(x.as_spell, x.spell) = 'star_chart'))
        then jsonb_build_object('key', md.key, 'stat', md.stat, 'says', md.says) end order by g)
      from generate_series(1, (wb.cfg('econ')->>'siege_waves')::int) g left join wb.moods md on md.key = b.moods[g]),
    'herald_waves', (wb.cfg('econ')->>'herald_waves')::int,
    'boss_at', b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'herald_waves')::int + 1)),
    'heralds', (select jsonb_agg(jsonb_build_object('key', f.key, 'name', f.name, 'solo', f.solo, 'says', k.herald_says[h.i]) order by h.i)
      from unnest(k.heralds) with ordinality h(key, i) join wb.foes f on f.key = h.key),
    'arrival', format(k.arrival, v.name),
    'waves', b.waves,
    'health', case when spd is not null then wb.siege_health(b, o) end,
    'online', (select coalesce(jsonb_agg(w.name order by w.name), '[]') from wb.siege_seen z join wb.wizards w on w.id = z.wizard_id where z.bigbad_id = b.id and z.wave = wv),
    'cast', (select x.spell from wb.siege_casts x where x.bigbad_id = b.id and x.wave = wv and x.wizard_id = viewer and x.slot >= 2 order by x.slot desc limit 1),
    'casts', (select count(*) from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2),
    -- while a wave is on: how fast this wizard's spells come back, each spell's wait, and when the ones just cast are ready
    'speed', round(spd::numeric, 2),
    -- the gear moves this tower's Arsenal can make right now
    'moves', case when spd is not null then (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'stat', k.stat, 'does', k.does, 'gear', k.gear,
        'n', floor(coalesce((t.gear->>k.gear)::float, 0))) order by k.ord), '[]')
      from wb.spell_kinds k join wb.towers t on t.wizard_id = viewer where k.gear is not null and coalesce((t.gear->>k.gear)::float, 0) >= 1) end,
    'bag', case when spd is not null then to_jsonb(wb.bag(viewer, false)) end,
    'recharge', case when spd is not null then (select jsonb_object_agg(k.key, round(wb.recharge_at(k.recharge, spd)::numeric, 1)) from wb.spell_kinds k) end,
    'ready', case when spd is not null then
      (select coalesce(jsonb_object_agg(q.spell, q.ready_at), '{}') from (select x.spell, max(x.cast_at) + make_interval(secs => wb.recharge_at(k.recharge, spd)) as ready_at
         from wb.siege_casts x join wb.spell_kinds k on k.key = x.spell where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2 group by x.spell, k.key) q
       where q.ready_at > now()) end,
    'plan_now', (select p.spells[wv] from wb.plans p where p.wizard_id = viewer)))::json
  from wb.bigbads b cross join lateral wb.bb_words(b) v join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select coalesce(case when b.base_size is not null then jsonb_build_object('size', b.base_size, 'power', b.base_power, 'ratio', b.base_power / greatest(1, b.base_size)) end,
                                coalesce(wb.cached_odds('bigbad', b.id), wb.bigbad_odds(b, now()))) as o offset 0) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis offset 0) ww,
       lateral (select wb.siege_wave(b) as wv offset 0) vv,
       lateral (select case when wv between 1 and (wb.cfg('econ')->>'siege_waves')::int then wb.recharge_speed(viewer) end as spd offset 0) ss   -- offset 0: work each out once, not once per spell
  where b.outcome is null and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;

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
