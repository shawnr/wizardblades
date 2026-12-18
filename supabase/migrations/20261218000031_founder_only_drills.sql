-- Drills only touch the founder's tower (Shawn, Dec 18 2026: "Drills and tests should
-- only affect my tower"). A drill Big Bad now remembers who started it (drill_by):
--   * only that tower is counted in its size, fires its plan, fights, and gets rewards and messes
--   * nobody else sees it: not in the forecast, the siege, the siege chat, or casting
--   * drill attacks already target only the founder; now nobody else can see or help them
--   * a drill's chronicle line goes to the founder's tower log, not the world chronicle

alter table wb.bigbads add column drill_by uuid references wb.wizards(id) on delete cascade;
-- a drill started before this knew no founder: call it off
delete from wb.bigbads where drill and outcome is null;

-- the size of a Big Bad: every active tower, or only the founder's for a drill
CREATE OR REPLACE FUNCTION wb.bigbad_odds(b wb.bigbads, at timestamptz) returns jsonb language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); v wb.bigbad_variants; size double precision := 0; power double precision := b.ward; r record;
begin
  select * into v from wb.bigbad_variants where key = b.variant;
  for r in select t.wizard_id, wb.active_at(w, at) as active, (select count(*) from wb.floors f where f.wizard_id = t.wizard_id) as nf
           from wb.towers t join wb.wizards w on w.id = t.wizard_id where b.drill_by is null or t.wizard_id = b.drill_by loop
    if r.active then
      size := size + (e->>'bb_base')::float + (e->>'bb_per_floor')::float * r.nf;
      power := power + wb.bigbad_power(r.wizard_id, v.kind);
    else power := power + wb.bigbad_power(r.wizard_id, v.kind) * (e->>'absent_share')::float; end if;
  end loop;
  size := greatest(size, (e->>'bb_base')::float) * (wb.cfg('bb_threat') #>> '{}')::float;
  return jsonb_build_object('size', size, 'power', power, 'ratio', power / size);
end $$;

-- the siege that's on for this wizard (a drill is only on for its founder)
drop function wb.live_bigbad();
create function wb.live_bigbad(viewer uuid) returns wb.bigbads language sql stable as $$
  select b from wb.bigbads b where b.outcome is null and b.arrives_at <= now()
    and wb.siege_wave(b) <= (wb.cfg('econ')->>'siege_waves')::int
    and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$$;
create or replace function wb.siege_mark(wid uuid) returns void language plpgsql as $$
declare b wb.bigbads := wb.live_bigbad(wid);
begin
  if b.id is null or wid is null then return; end if;
  insert into wb.siege_seen (bigbad_id, wizard_id, wave) values (b.id, wid, wb.siege_wave(b)) on conflict do nothing;
end $$;
create or replace function public.wb_cast(spell text, key text) returns json
language plpgsql security definer set search_path = '' as $$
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
end $$;

-- the siege chat is shared, so drills never open it
create or replace function wb.chat_bigbad() returns wb.bigbads language sql stable as $$
  select b from wb.bigbads b, lateral (select wb.cfg('econ') as e) c
  where not b.drill and now() >= b.arrives_at - make_interval(mins => (e->>'chat_before_minutes')::int)
    and now() < b.arrives_at + make_interval(mins => (e->>'wave_minutes')::int * (e->>'siege_waves')::int + (e->>'chat_after_minutes')::int)
  order by b.arrives_at limit 1
$$;
create or replace function wb.chat_view(since bigint) returns json language sql stable as $$
  select case when b.id is null then
    json_build_object('open', false, 'opens_at', (select n.arrives_at - make_interval(mins => (wb.cfg('econ')->>'chat_before_minutes')::int)
                                                    from wb.bigbads n where n.outcome is null and not n.drill order by n.arrives_at limit 1))
  else json_build_object('open', true, 'bigbad', b.id,
    'closes_at', b.arrives_at + make_interval(mins => (wb.cfg('econ')->>'wave_minutes')::int * (wb.cfg('econ')->>'siege_waves')::int + (wb.cfg('econ')->>'chat_after_minutes')::int),
    'messages', (select coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'text', m.text, 'at', m.at) order by m.id), '[]')
                 from (select * from wb.siege_chat c where c.bigbad_id = b.id and c.id > coalesce(since, 0) order by c.id desc limit (wb.cfg('econ')->>'chat_keep')::int) m))
  end
  from wb.chat_bigbad() b
$$;

-- a drill band is only seen by the tower it's after (so nobody else can send help)
create or replace function wb.sees_attack(wid uuid, v wb.invasions) returns boolean language sql stable as $$
  select (not v.drill or wid = any(v.targets)) and (
         now() >= v.warned_at
      or wb.spotter(wid)
      or (wid = any(v.targets) and now() >= v.warned_at - make_interval(mins => round((wb.cfg('econ')->>'attack_warn_per_wisdom')::float * (wb.tower_stats(wid)->>'wisdom')::float)::int))
      or now() >= v.warned_at - make_interval(hours => coalesce((select (t.levels->>'spyglass')::int from wb.towers t where t.wizard_id = wid), 0)))
$$;

-- a drill's chronicle line goes to the founder's tower log ('tower' news), not the world
create or replace function wb.drill_settled() returns trigger language plpgsql as $$
declare e jsonb := wb.cfg('econ'); f double precision := coalesce((e->'threat_after'->>new.outcome)::float, 1);
        big boolean := tg_table_name = 'bigbads';
        k text := case when tg_table_name = 'bigbads' then 'bb_threat' else 'threat' end;
        who uuid;
begin
  if big then who := new.drill_by; else who := new.targets[1]; end if;
  if f > 0 then
    update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float / f))) where key = k;
  end if;
  update wb.chronicle set text = '(A drill) ' || text, kind = 'tower', wizard_id = who
    where at = new.arrives_at and kind = case when big then 'bigbad' else 'help' end and text not like '(A drill)%';
  return new;
end $$;

-- plans fire only from the founder's tower in a drill
create or replace function wb.resolve_wave(bid bigint, n int) returns void language plpgsql as $$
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
  dbl := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'double');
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
       * case when dbl and c.live then 2 else 1 end;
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
end $$;

-- a drill settles only the founder's tower
CREATE OR REPLACE FUNCTION wb.resolve_bigbad(bid bigint)
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; bk wb.bigbad_kinds; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; hero_id uuid; hero_name text; nf int; i int; nwaves int := (e->>'siege_waves')::int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision; hours double precision;
        b_luck double precision; b_size double precision; b_power double precision; b_ratio double precision;
        tea_back double precision; cut int; all_tidy boolean; feast boolean; best double precision := -1;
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
      from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) join wb.towers a on a.wizard_id = x.wizard_id
      where x.bigbad_id = bid and y.effect in ('tea', 'mess')
        and (sqrt(power(a.x - t.x, 2) + power(a.y - t.y, 2)) <= wb.reach(x.wizard_id)
             or (y.effect = 'tea' and y.amount >= 1 and exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id)));
    -- everyone who was around gets something, however it went; bigger towers get more, and lose more
    d_mana := (e->>'bb_mana_base')::float + (e->>'bb_mana_per_floor')::float * nf
      + case when oc = 'rout' then coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'pledge_refund')::float else 0 end
      + case when feast then (e#>>'{feast,mana}')::float else 0 end;
    d_odd := (e->'bb_odd'->>oc)::float + wb.veteran(nf) + case when feast then (e#>>'{feast,odd}')::float else 0 end;
    messes := null; hours := null;
    if oc = 'shenanigans' and not all_tidy then
      hours := (e->>'mess_hours')::float / (1 + k * (wb.tower_stats(t.wizard_id)->>'mending')::float) * (1 - least(0.8, wb.def_sum(t.wizard_id, 'mess_cut')));
      select array_agg(idx) into messes from (select idx from wb.floors where wizard_id = t.wizard_id and idx > 0 order by random()
        limit greatest(0, least((e->>'bb_mess_max')::int, (e->>'bb_messes')::int + wb.veteran(nf)) - cut)) m;
      update wb.floors set mess = v.mark, mess_until = b.arrives_at + make_interval(secs => 3600 * hours)
      where wizard_id = t.wizard_id and idx = any(coalesce(messes, '{}'));
      if messes is null then hours := null; end if;
    end if;
    update wb.towers set mana = mana + d_mana, odd = odd + d_odd,
      tea = least(1, greatest(0, case when oc = 'shenanigans' then tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(t.wizard_id, 'tea_save'))) else tea end
                  + tea_back + case when feast then (e#>>'{feast,tea}')::float else 0 end))
    where wizard_id = t.wizard_id;
    p := p + coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'ward_per_mana')::float
      + coalesce((select sum(x.power) from wb.siege_casts x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0);
    if p > best then best := p; hero_id := t.wizard_id; hero_name := w.name; end if;   -- whoever did the most, spells and pledges counted
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, mess_floors, mess_hours) values (bid, t.wizard_id, p, true, d_mana, d_odd, messes, hours);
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

-- nobody else sees a drill coming
CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'hint', k.hint, 'arrives_at', b.arrives_at,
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
    'cast', (select x.spell from wb.siege_casts x where x.bigbad_id = b.id and x.wave = wv and x.wizard_id = viewer and x.slot = 2),
    'plan_now', (select p.spells[wv] from wb.plans p where p.wizard_id = viewer)))::json
  from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select coalesce(case when b.base_size is not null then jsonb_build_object('size', b.base_size, 'power', b.base_power, 'ratio', b.base_power / greatest(1, b.base_size)) end,
                                wb.bigbad_odds(b, now())) as o) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis) ww,
       lateral (select wb.siege_wave(b) as wv) vv
  where b.outcome is null and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;

-- the bench works only on the founder's own drills
create or replace function wb.bench_view(wid uuid) returns json language sql stable as $$
  select json_build_object(
    'founder', true,
    'attacks', coalesce((select json_agg(json_build_object('id', i.id, 'foe', f.name, 'arrives_at', i.arrives_at, 'drill', i.drill) order by i.arrives_at)
                 from wb.invasions i join wb.foes f on f.key = i.foe where i.outcome is null and wid = any(i.targets)), '[]'),
    'bigbads', coalesce((select json_agg(json_build_object('id', b.id, 'name', v.name, 'arrives_at', b.arrives_at, 'drill', b.drill,
                   'wave', wb.siege_wave(b), 'waves', (wb.cfg('econ')->>'siege_waves')::int) order by b.arrives_at)
                 from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant where b.outcome is null and (b.drill_by is null or b.drill_by = wid)), '[]'),
    'threat', wb.cfg('threat'), 'bb_threat', wb.cfg('bb_threat'), 'wave_minutes', (wb.cfg('econ')->>'wave_minutes')::float)
$$;
create or replace function public.wb_bench(spell text, early text, act text default 'look', minutes int default 0) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); b wb.bigbads; t wb.towers; m int := least(180, greatest(0, coalesce(minutes, 0)));
        nwaves int := (wb.cfg('econ')->>'siege_waves')::int; wm double precision := (wb.cfg('econ')->>'wave_minutes')::float;
begin
  if w.id is null then return wb.denied(); end if;
  -- ten wrong keys an hour, per wizard and per address; a wrong key is remembered, so it
  -- answers with {error} instead of raising (raising would forget the attempt)
  if (select count(*) from wb.actions a where a.action = 'badbench' and a.at > now() - interval '1 hour' and a.who in (w.id::text, wb.client())) >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    insert into wb.actions (who, action) values (w.id::text, 'badbench'), (wb.client(), 'badbench');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;
  if not wb.towers_open() and act <> 'look' then perform wb.fail('The towers have not risen yet.'); end if;
  select * into t from wb.towers where wizard_id = w.id;
  if t.wizard_id is null and act <> 'look' then perform wb.fail('Choose where your tower will stand first.'); end if;

  if act = 'attack' then
    insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, drill)
      values ((select key from wb.foes order by random() limit 1), now(), now() + make_interval(mins => m), array[w.id], t.x, t.y, true);
  elsif act = 'attacks_now' then
    update wb.invasions set arrives_at = now(), warned_at = least(warned_at, now())
      where outcome is null and drill and w.id = any(targets) and arrives_at > now();
  elsif act = 'bigbad' then
    if exists (select 1 from wb.bigbads x where x.outcome is null and x.drill_by = w.id) then perform wb.fail('A drill Big Bad is already on its way. Call it off or finish it first.'); end if;
    insert into wb.bigbads (variant, arrives_at, drill, drill_by)
      values ((select key from wb.bigbad_variants order by random() limit 1), now() + make_interval(mins => m), true, w.id);
  elsif act in ('wave', 'finish') then
    select * into b from wb.bigbads x where x.outcome is null and x.drill_by = w.id order by x.arrives_at limit 1;
    if b.id is null then perform wb.fail('No drill Big Bad to hurry along. Start one first.'); end if;
    if act = 'wave' and b.arrives_at > now() then
      -- not here yet: it arrives now, wave 1 begins
      update wb.bigbads set arrives_at = now() where id = b.id;
    elsif act = 'wave' then
      -- the wave that's on ends now, and the next one starts
      update wb.bigbads set arrives_at = now() - make_interval(secs => 60 * wm * wb.siege_wave(b)) where id = b.id;
    else
      update wb.bigbads set arrives_at = least(arrives_at, now()) - make_interval(secs => 60 * wm * nwaves + 1) where id = b.id;
    end if;
  elsif act = 'calloff' then
    delete from wb.invasions where outcome is null and drill and w.id = any(targets);
    delete from wb.bigbads where outcome is null and drill_by = w.id;
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  perform wb.invasion_tick();
  return wb.bench_view(w.id);
end $$;

revoke all on function wb.bench_view(uuid) from public, anon, authenticated;
revoke all on function public.wb_bench(text, text, text, int) from public, anon, authenticated;
grant execute on function public.wb_bench(text, text, text, int) to anon;
revoke all on function wb.live_bigbad(uuid), wb.siege_mark(uuid), wb.chat_bigbad(), wb.chat_view(bigint), wb.sees_attack(uuid, wb.invasions),
  wb.bigbad_odds(wb.bigbads, timestamptz), wb.resolve_wave(bigint, int), wb.resolve_bigbad(bigint), wb.bigbad_view(uuid), wb.drill_settled() from public, anon, authenticated;
revoke all on function public.wb_cast(text, text) from public, anon, authenticated;
grant execute on function public.wb_cast(text, text) to anon;
