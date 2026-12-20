-- Spells recharge. While a wave is on, a wizard who is there can cast any spell they know whenever
-- it has come back, as often as it comes back. Each spell has its own wait (spell_kinds.recharge,
-- in seconds); Wisdom and a happy tower (Mood) shorten it (econ.recharge). A tap is small next to
-- the plan's spell (econ.tap_power). Mending spells count once per wizard per wave, however often tapped.

alter table wb.siege_casts drop constraint if exists siege_casts_slot_check;
alter table wb.siege_casts add constraint siege_casts_slot_check check (slot >= 1);

alter table wb.spell_kinds add column recharge integer not null default 30;
update wb.spell_kinds set recharge = case when key in ('spark', 'shimmer') then 20 when ord <= 12 then 30 when ord <= 24 then 45 else 60 end;

update wb.config set value = value || '{"tap_power": 0.15, "recharge": {"wisdom": 0.05, "mood_lo": 0.6, "mood_hi": 1.4, "min": 6}}'::jsonb where key = 'econ';

-- how fast this wizard's spells come back: 1 is ordinary; Wisdom and Mood make it quicker
create function wb.recharge_speed(wid uuid) returns double precision language sql stable as $$
  select (1 + (e#>>'{recharge,wisdom}')::float * coalesce((wb.tower_stats(wid)->>'wisdom')::float, 0))
       * ((e#>>'{recharge,mood_lo}')::float + ((e#>>'{recharge,mood_hi}')::float - (e#>>'{recharge,mood_lo}')::float) * coalesce(wb.mood_now(wid), 0.5))
  from (select wb.cfg('econ') e) c
$$;
-- the seconds a spell with this wait takes to come back at this speed (econ.recharge.min at least)
create function wb.recharge_at(secs double precision, speed double precision) returns double precision language sql stable as $$
  select greatest((wb.cfg('econ')#>>'{recharge,min}')::float, secs / greatest(0.1, speed))
$$;
-- the seconds one spell takes to come back for this wizard
create function wb.recharge_s(wid uuid, sk wb.spell_kinds) returns double precision language sql stable as $$
  select wb.recharge_at(sk.recharge, wb.recharge_speed(wid))
$$;
revoke all on function wb.recharge_speed(uuid), wb.recharge_s(uuid, wb.spell_kinds), wb.recharge_at(double precision, double precision) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.wb_cast(spell text, key text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); b wb.bigbads; sk wb.spell_kinds; n int; last timestamptz;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  perform wb.invasion_tick();
  b := wb.live_bigbad(w.id);
  if b.id is null then perform wb.fail('The Big Bad isn''t here. Line up your plan for when it comes.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_cast.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', sk.name)); end if;
  n := wb.siege_wave(b);
  if n > (wb.cfg('econ')->>'siege_waves')::int then perform wb.fail('The last wave is over. The towers are counting up.'); end if;
  -- a spell comes back on its own clock: Wisdom and a happy tower bring it back sooner
  select max(x.cast_at) into last from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = w.id and x.spell = sk.key and x.slot >= 2;
  if last is not null and last + make_interval(secs => wb.recharge_s(w.id, sk)) > now() then
    perform wb.fail(format('%s is still coming back: %s more seconds.', sk.name, ceil(extract(epoch from last + make_interval(secs => wb.recharge_s(w.id, sk)) - now()))::int));
  end if;
  perform wb.siege_mark(w.id);
  perform pg_advisory_xact_lock(hashtext('cast:' || w.id::text));
  insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, live)
    values (b.id, n, w.id, coalesce((select max(x.slot) from wb.siege_casts x where x.bigbad_id = b.id and x.wave = n and x.wizard_id = w.id), 1) + 1, sk.key, true);
  return wb.tower_view(w.id, w.id);
end $function$;

CREATE OR REPLACE FUNCTION wb.resolve_wave(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; o jsonb; r record; c record; sk wb.spell_kinds; ek wb.spell_kinds; mood wb.moods;
        k double precision := (e->>'stat_k')::float; sp double precision := (e->>'spell_power')::float;
        online int; dbl boolean; m double precision; lvl int; st jsonb; amt double precision; eff text; as_key text;
        pw double precision := 0; sc double precision := 0; carry_out double precision := 0; p double precision; s double precision;
        w_size double precision; w_power double precision; best_p double precision := -1; best text; nwaves int := (e->>'siege_waves')::int;
begin
  select * into b from wb.bigbads where id = bid for update;
  if b.done >= n then return; end if;
  if b.base_size is null then
    -- the towers as they stood when it came
    for r in select wizard_id, settled_at from wb.towers loop
      perform wb.settle(r.wizard_id, greatest(b.arrives_at, r.settled_at));
    end loop;
    o := wb.bigbad_odds(b, b.arrives_at);
    update wb.bigbads set base_size = (o->>'size')::float * coalesce(luck, 1), base_power = (o->>'power')::float where id = bid returning * into b;
  end if;
  select * into mood from wb.moods where key = b.moods[n];
  -- every wizard who has been around fires the spell their plan holds for this wave
  insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, live, cast_at)
    select bid, n, t.wizard_id, 1,
      case when pk.key is not null and wb.spell_level(t.wizard_id, pk) > 0 then pk.key else 'spark' end,
      exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id and z.wave = n),
      b.arrives_at + make_interval(secs => 60 * (e->>'wave_minutes')::float * (n - 1))
    from wb.towers t join wb.wizards w on w.id = t.wizard_id left join wb.plans p on p.wizard_id = t.wizard_id
      left join wb.spell_kinds pk on pk.key = p.spells[n]
    where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by)
  on conflict do nothing;
  select count(*) into online from wb.siege_seen z where z.bigbad_id = bid and z.wave = n;
  dbl := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'double')
    -- a Library Card that copies Founders' Song counts too
    or (exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'copy')
        and (select y.effect from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
             where x.bigbad_id = bid and x.wave < n and y.effect not in ('copy', 'borrow')
             order by x.wave desc, x.cast_at desc, x.slot desc limit 1) = 'double');
  for c in select x.*, y.effect from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
           where x.bigbad_id = bid and x.wave = n order by x.slot, x.cast_at, x.wizard_id loop
    select * into sk from wb.spell_kinds where key = c.spell;
    ek := sk;
    -- spells that become other spells
    if sk.effect = 'copy' then
      select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
        where x.bigbad_id = bid and x.wave < n and y.effect not in ('copy', 'borrow')
        order by x.wave desc, x.cast_at desc, x.slot desc limit 1;
    elsif sk.effect = 'borrow' then
      select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
        where x.bigbad_id = bid and x.wave = n and x.wizard_id <> c.wizard_id and y.effect not in ('copy', 'borrow') order by y.ord desc limit 1;
    elsif sk.effect = 'random' then
      select y.* into ek from wb.spell_kinds y where y.key in ('firebolt', 'star_chart', 'fog', 'kettle_whistle', 'sudden_picnic', 'blade_storm') order by random() limit 1;
    end if;
    if ek.key is null then select * into ek from wb.spell_kinds where key = 'spark'; end if;
    lvl := greatest(1, wb.spell_level(c.wizard_id, sk));
    st := wb.tower_stats(c.wizard_id);
    m := (1 + (e->>'level_bonus')::float * (lvl - 1))
       * case when ek.stat in ('might', 'wisdom', 'mischief', 'mending') then 1 + k * coalesce((st->>ek.stat)::float, 0) else 1 end
       * case when ek.stat = mood.stat or (mood.stat = 'luck' and ek.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end
       * case when c.live then 1 + (e->>'rally')::float + (e->>'rally_each')::float * greatest(0, online - 1) else 1 end
       * case when dbl and c.live then 2 else 1 end
       -- a tap while you're there is quick and small; the plan's spell is the big one
       * case when c.slot >= 2 then (e->>'tap_power')::float else 1 end;
    eff := ek.effect; amt := ek.amount; p := 0; s := 0;
    if eff = 'hit' or eff = 'ward' then p := amt * m * sp;
    elsif eff = 'ward2' then p := amt * m * sp; carry_out := carry_out + p;
    elsif eff = 'blade_hit' then p := amt * sqrt(greatest(0, (select blades from wb.towers where wizard_id = c.wizard_id))) * m * sp;
    elsif eff = 'hit_all' then p := amt * m * sp * (nwaves - n + 1);
    elsif eff = 'scare' then s := amt * m;
    elsif eff = 'scare_sneaky' then s := case when mood.key = 'sneak' then amt * m else 0 end;
    elsif eff = 'duet' then
      p := (e->>'duet_hit')::float * m * sp
        * case when (select count(distinct x.wizard_id) from wb.siege_casts x where x.bigbad_id = bid and x.wave = n and x.spell = 'duet') > 1 then 2 else 1 end;
    elsif eff = 'rewrite' then update wb.bigbads set rewrite = true where id = bid;
    end if;   -- tea, mess, mess_all, feast: Mending, after the siege; double, waltz: below
    pw := pw + p; sc := sc + s;
    update wb.siege_casts x set power = p, scare = s, as_spell = case when ek.key <> sk.key then ek.key end
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = c.wizard_id and x.slot = c.slot;
    if p + s * 100 > best_p then best_p := p + s * 100; best := (select name from wb.wizards where id = c.wizard_id) || '''s ' || ek.name; end if;
  end loop;
  -- Tower Waltz: towers in the caster's reach cast their first spell again
  for c in select distinct x.wizard_id from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'waltz' loop
    select coalesce(sum(x.power), 0), coalesce(sum(x.scare), 0) into p, s from wb.siege_casts x
      join wb.towers a on a.wizard_id = x.wizard_id join wb.towers me on me.wizard_id = c.wizard_id
      where x.bigbad_id = bid and x.wave = n and x.slot = 1 and x.spell <> 'tower_waltz'
        and sqrt(power(a.x - me.x, 2) + power(a.y - me.y, 2)) <= wb.reach(c.wizard_id);
    pw := pw + p; sc := sc + s;
    update wb.siege_casts x set power = x.power + p, scare = x.scare + s
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = c.wizard_id and x.spell = 'tower_waltz';
  end loop;
  w_size := b.base_size / nwaves * (1 - least((e->>'siege_scare_max')::float, sc));
  w_power := b.base_power / nwaves + pw + b.carry;
  update wb.bigbads set done = n, carry = carry_out,
    waves = waves || jsonb_build_array(jsonb_build_object('wave', n, 'mood', mood.key, 'power', round(w_power::numeric, 1), 'size', round(w_size::numeric, 1),
      'spells', round(pw::numeric), 'scared', round((b.base_size / nwaves - w_size)::numeric), 'online', online, 'best', best))
  where id = bid;
end $function$;

CREATE OR REPLACE FUNCTION wb.resolve_bigbad(bid bigint)
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; bk wb.bigbad_kinds; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; hero_id uuid; hero_name text; nf int; i int; nwaves int := (e->>'siege_waves')::int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision; hours double precision;
        b_luck double precision; b_size double precision; b_power double precision; b_ratio double precision;
        tea_back double precision; cut int; all_tidy boolean; feast boolean; best double precision := -1; d_lore double precision; nmess int; fl int; ups int[];
begin
  select * into b from wb.bigbads where id = bid;
  if b.outcome is not null then return b; end if;
  for i in b.done + 1 .. nwaves loop perform wb.resolve_wave(bid, i); end loop;
  select * into b from wb.bigbads where id = bid for update;
  select * into v from wb.bigbad_variants where key = b.variant;
  select * into bk from wb.bigbad_kinds where key = v.kind;
  b_luck := coalesce(b.luck, 1);
  select sum((x->>'size')::float), sum((x->>'power')::float) into b_size, b_power from jsonb_array_elements(b.waves) x;
  b_ratio := b_power / greatest(1, b_size);
  oc := case when b_ratio >= (e->>'rout_at')::float then 'rout'
             when b_ratio >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  if oc = 'standoff' and b.rewrite then oc := 'rout'; end if;   -- Rewrite the Ending
  all_tidy := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) where x.bigbad_id = bid and y.effect = 'mess_all');
  feast := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) where x.bigbad_id = bid and y.effect = 'feast');
  for r in select tw.wizard_id from wb.towers tw where b.drill_by is null or tw.wizard_id = b.drill_by loop
    select * into t from wb.towers where wizard_id = r.wizard_id;
    select * into w from wb.wizards where id = r.wizard_id;
    select count(*) into nf from wb.floors where wizard_id = t.wizard_id;
    p := wb.bigbad_power(t.wizard_id, v.kind);
    if not wb.active_at(w, b.arrives_at) then
      insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active) values (bid, t.wizard_id, p, false);
      continue;
    end if;
    -- Mending spells cast by anyone whose reach covers this tower
    select coalesce(sum(case when y.effect = 'tea' then y.amount end), 0), coalesce(sum(case when y.effect = 'mess' then y.amount end), 0)::int
      into tea_back, cut
      -- each Mending spell counts once per wizard per wave, however often it was tapped
      from (select distinct z.wizard_id, z.wave, coalesce(z.as_spell, z.spell) sp from wb.siege_casts z where z.bigbad_id = bid) x
        join wb.spell_kinds y on y.key = x.sp join wb.towers a on a.wizard_id = x.wizard_id
      where y.effect in ('tea', 'mess')
        and (sqrt(power(a.x - t.x, 2) + power(a.y - t.y, 2)) <= wb.reach(x.wizard_id)
             or (y.effect = 'tea' and y.amount >= 1 and exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id)));
    -- everyone who was around gets something, however it went; bigger towers get more, and lose more
    d_mana := ((e->>'bb_mana_base')::float + (e->>'bb_mana_per_floor')::float * nf) * (e->'bb_mana_mult'->>oc)::float
      + case when oc = 'rout' then coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'pledge_refund')::float else 0 end
      + case when feast then (e#>>'{feast,mana}')::float else 0 end;
    d_odd := (e->'bb_odd'->>oc)::float + case when oc = 'shenanigans' then 0 else wb.veteran(nf) end + case when feast then (e#>>'{feast,odd}')::float else 0 end;
    d_lore := case when oc = 'rout' then (e->>'bb_rout_lore_per_floor')::float * nf else 0 end;
    -- a Standoff leaves every tower one Untidy floor; Shenanigans spread two levels of mess (more in big towers)
    messes := null; hours := null; nmess := 0;
    if not all_tidy then
      nmess := greatest(0, case oc when 'standoff' then 1
                                   when 'shenanigans' then least((e->>'bb_mess_max')::int, (e->>'bb_messes')::int + wb.veteran(nf)) else 0 end - cut);
    end if;
    -- spread over different floors first, then round again
    select array_agg(idx order by random()) into ups from wb.floors where wizard_id = t.wizard_id and idx > 0;
    if ups is not null then
      for i in 1..nmess loop
        fl := ups[1 + (i - 1) % array_length(ups, 1)];
        perform wb.add_mess(t.wizard_id, fl, 1, v.mark, b.arrives_at);
        if not (fl = any(coalesce(messes, '{}'))) then messes := coalesce(messes, '{}') || fl; end if;
      end loop;
    end if;
    if messes is not null then hours := wb.mess_hours(t.wizard_id); end if;
    update wb.towers set mana = mana + d_mana, odd = odd + d_odd, lore = lore + d_lore,
      feast_until = case when oc = 'rout' then greatest(coalesce(feast_until, now()), now()) + make_interval(hours => (e->>'bb_feast_hours')::int) else feast_until end,
      tea = least(1, greatest(0, case when oc = 'shenanigans' then tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(t.wizard_id, 'tea_save'))) else tea end
                  + tea_back + case when feast then (e#>>'{feast,tea}')::float else 0 end))
    where wizard_id = t.wizard_id;
    p := p + coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'ward_per_mana')::float
      + coalesce((select sum(x.power) from wb.siege_casts x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0);
    if p > best then best := p; hero_id := t.wizard_id; hero_name := w.name; end if;   -- whoever did the most, spells and pledges counted
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, lore, mess_floors, mess_levels, mess_hours) values (bid, t.wizard_id, p, true, d_mana, d_odd, d_lore, messes, nmess, hours);
  end loop;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'bb_threat';
  insert into wb.chronicle (at, text, kind) values (b.arrives_at,
    case oc when 'rout' then format(v.rout, coalesce(hero_name, 'Nobody in particular')) when 'standoff' then v.standoff else v.mess end, 'bigbad');
  update wb.bigbads set size = b_size, power = b_power, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object('ward', round(b.ward::numeric), 'stat', bk.stat, 'odds', round(b_ratio::numeric, 2), 'luck', round(b_luck::numeric, 3),
      'waves', b.waves, 'rewrite', b.rewrite and b_ratio < (e->>'rout_at')::float and b_ratio >= (e->>'standoff_at')::float,
      'spells', (select count(*) from wb.siege_casts x where x.bigbad_id = bid),
      'live', (select count(distinct z.wizard_id) from wb.siege_seen z where z.bigbad_id = bid),
      'tidied', all_tidy, 'feast', feast)
  where id = bid returning * into b;
  -- the siege's own bookkeeping isn't needed once the chronicle has it
  delete from wb.siege_seen where bigbad_id = bid;
  return b;
end $function$;

CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'giant', v.giant, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  || jsonb_build_object(
    'wave', wv, 'waves_total', (wb.cfg('econ')->>'siege_waves')::int,
    'wave_ends', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * greatest(1, wv)),
    'ends_at', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * (wb.cfg('econ')->>'siege_waves')::int),
    -- the wise see every mood in the forecast; everyone sees one wave ahead, and a Star Chart two
    'moods', (select jsonb_agg(case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float or g <= greatest(1, wv) + 1
        or (g <= wv + 2 and exists (select 1 from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and coalesce(x.as_spell, x.spell) = 'star_chart'))
        then jsonb_build_object('key', md.key, 'stat', md.stat, 'says', md.says) end order by g)
      from generate_series(1, (wb.cfg('econ')->>'siege_waves')::int) g left join wb.moods md on md.key = b.moods[g]),
    'waves', b.waves,
    'online', (select coalesce(jsonb_agg(w.name order by w.name), '[]') from wb.siege_seen z join wb.wizards w on w.id = z.wizard_id where z.bigbad_id = b.id and z.wave = wv),
    'cast', (select x.spell from wb.siege_casts x where x.bigbad_id = b.id and x.wave = wv and x.wizard_id = viewer and x.slot >= 2 order by x.slot desc limit 1),
    'casts', (select count(*) from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2),
    -- while a wave is on: how fast this wizard's spells come back, each spell's wait, and when the ones just cast are ready
    'speed', round(spd::numeric, 2),
    'recharge', case when spd is not null then (select jsonb_object_agg(k.key, round(wb.recharge_at(k.recharge, spd)::numeric, 1)) from wb.spell_kinds k) end,
    'ready', case when spd is not null then
      (select coalesce(jsonb_object_agg(q.spell, q.ready_at), '{}') from (select x.spell, max(x.cast_at) + make_interval(secs => wb.recharge_at(k.recharge, spd)) as ready_at
         from wb.siege_casts x join wb.spell_kinds k on k.key = x.spell where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2 group by x.spell, k.key) q
       where q.ready_at > now()) end,
    'plan_now', (select p.spells[wv] from wb.plans p where p.wizard_id = viewer)))::json
  from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select coalesce(case when b.base_size is not null then jsonb_build_object('size', b.base_size, 'power', b.base_power, 'ratio', b.base_power / greatest(1, b.base_size)) end,
                                coalesce(wb.cached_odds('bigbad', b.id), wb.bigbad_odds(b, now()))) as o) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis) ww,
       lateral (select wb.siege_wave(b) as wv) vv,
       lateral (select case when wv between 1 and (wb.cfg('econ')->>'siege_waves')::int then wb.recharge_speed(viewer) end as spd) ss
  where b.outcome is null and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;
