-- Health bars in battles (Shawn, Dec 22): how much of the attacker is left, how the tower is holding,
-- and how much was dealt, thrown and held off, live and on the result.
--
-- The bars are the same sums that decide the fight, so they never disagree with how it ends:
--   the attacker's bar is empty exactly when the fight is a Rout (econ.rout_at),
--   the tower's bar is empty exactly when it ends in Shenanigans (econ.standoff_at),
--   and a Standoff leaves some of both.
-- Everything the towers do lands bit by bit through the fight; a tap lands at once.

-- total: the whole attacker before anyone ran off; fled: how much of it was scared away; dealt: what has
-- landed on it; thrown: what it has thrown at the towers; stood: what the towers held against that;
-- far: how much of the fight is over, 0 to 1. Once settled, the outcome has the last word.
create function wb.battle_health(total double precision, fled double precision, dealt double precision, thrown double precision, stood double precision, far double precision, outcome text default null)
 returns jsonb
 language sql
 stable
as $function$
  select jsonb_build_object(
    'foe', round((case when outcome = 'rout' then 0 when outcome is not null then greatest(0.01, foe) else foe end)::numeric, 3),
    'tower', round((case when outcome = 'shenanigans' then 0 else greatest(0.01, tower) end)::numeric, 3),
    -- the share of the attacker's bar that left on its own feet
    'fled', round((least(1, fled / greatest(1, total)))::numeric, 3),
    'dealt', round(dealt::numeric, 1), 'thrown', round(thrown::numeric, 1), 'held', round(least(thrown, stood)::numeric, 1))
  from (select greatest(0, 1 - (dealt / (e->>'rout_at')::float + fled) / greatest(1, total)) as foe,
               1 - least(1, greatest(0, far)) * least(1, greatest(0, thrown - stood) / greatest(0.001, thrown) / (1 - (e->>'standoff_at')::float)) as tower
        from (select wb.cfg('econ') e) c) h
$function$;

-- a band at the gate: the last minutes before it lands. o: wb.attack_odds
create function wb.attack_health(v wb.invasions, o jsonb)
 returns jsonb
 language sql
 stable
as $function$
  select wb.battle_health(total, fled, far * (pw - struck) + struck, far * (total - fled), far * pw, far)
  from (select (o->>'size')::float * coalesce(v.luck, 1) as total, (o->>'scared')::float * coalesce(v.luck, 1) as fled, (o->>'power')::float as pw,
               coalesce((select sum(x.power) from wb.strikes x where x.invasion_id = v.id), 0) as struck,
               least(1, greatest(0, 1 - extract(epoch from v.arrives_at - now()) / (wb.cfg('econ')->>'attack_live_s')::float)) as far) q
$function$;

-- the Big Bad, wave by wave: the waves already counted, then the one going on. o: wb.bigbad_odds, until the first wave is counted
create function wb.siege_health(b wb.bigbads, o jsonb)
 returns jsonb
 language plpgsql
 stable
as $function$
declare e jsonb := wb.cfg('econ'); nwaves int := (e->>'siege_waves')::int; gone double precision; g double precision; r record; sc double precision; steady double precision;
        total double precision := coalesce(b.base_size, (o->>'size')::float * coalesce(b.luck, 1)); pw double precision := coalesce(b.base_power, (o->>'power')::float);
        fled double precision; dealt double precision; thrown double precision; stood double precision;
begin
  gone := extract(epoch from now() - b.arrives_at) / (60 * (e->>'wave_minutes')::float);   -- in waves
  if gone < 0 then return null; end if;
  select coalesce(sum((x->>'scared')::float), 0), coalesce(sum((x->>'power')::float), 0), coalesce(sum((x->>'size')::float), 0) into fled, dealt, thrown from jsonb_array_elements(b.waves) x;
  stood := dealt;
  for i in b.done + 1 .. least(nwaves, floor(gone)::int + 1) loop
    g := least(1, gone - (i - 1));
    select coalesce(sum(x.power) filter (where x.slot = 1), 0) as planned, coalesce(sum(x.power) filter (where x.slot >= 2), 0) as taps, coalesce(sum(x.scare), 0) as scare,
        count(*) filter (where x.slot = 1) as crowd into r from wb.siege_casts x where x.bigbad_id = b.id and x.wave = i;
    sc := least((e->>'siege_scare_max')::float, r.scare / greatest(1, r.crowd / coalesce((e->>'scare_crowd')::float, 1e9)));
    steady := pw / nwaves + r.planned + case when i = b.done + 1 then b.carry else 0 end;
    fled := fled + total / nwaves * sc;
    dealt := dealt + g * steady + r.taps;
    thrown := thrown + g * total / nwaves * (1 - sc);
    stood := stood + g * (steady + r.taps);
  end loop;
  return wb.battle_health(total, fled, dealt, thrown, stood, gone / nwaves);
end $function$;

-- ---------------------------------------------------------------- what one cast is worth
-- Taken out of wb.resolve_wave unchanged, so a spell can be counted the moment it is cast (for the bars)
-- as well as when its wave is settled (which still decides).

-- the spell a cast turns into: a Library Card copies, a borrower borrows, a wild one rolls (once: what you saw is what counts)
create function wb.cast_as(c wb.siege_casts, sk wb.spell_kinds)
 returns wb.spell_kinds
 language plpgsql
as $function$
declare ek wb.spell_kinds := sk;
begin
  if sk.effect = 'copy' then
    select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
      where x.bigbad_id = c.bigbad_id and x.wave < c.wave and y.effect not in ('copy', 'borrow') and y.gear is null
      order by x.wave desc, x.cast_at desc, x.slot desc limit 1;
  elsif sk.effect = 'borrow' then
    select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
      where x.bigbad_id = c.bigbad_id and x.wave = c.wave and x.wizard_id <> c.wizard_id and y.effect not in ('copy', 'borrow') and y.gear is null order by y.ord desc limit 1;
  elsif sk.effect = 'random' then
    if c.as_spell is not null then select y.* into ek from wb.spell_kinds y where y.key = c.as_spell;
    else select y.* into ek from wb.spell_kinds y where y.key in ('firebolt', 'star_chart', 'fog', 'kettle_whistle', 'sudden_picnic', 'blade_storm') order by random() limit 1; end if;
  end if;
  if ek.key is null then select * into ek from wb.spell_kinds where key = 'spark'; end if;
  return ek;
end $function$;

-- does this wave count live spells twice (Founders' Song, or a Library Card that copies it)
create function wb.wave_doubled(bid bigint, n integer)
 returns boolean
 language sql
 stable
as $function$
  select exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'double')
    or (exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'copy')
        and (select y.effect from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
             where x.bigbad_id = bid and x.wave < n and y.effect not in ('copy', 'borrow') and y.gear is null
             order by x.wave desc, x.cast_at desc, x.slot desc limit 1) = 'double')
$function$;

create function wb.cast_worth(c wb.siege_casts, sk wb.spell_kinds, ek wb.spell_kinds, mood wb.moods, online integer, dbl boolean)
 returns jsonb
 language plpgsql
 stable
as $function$
declare e jsonb := wb.cfg('econ'); sp double precision := (e->>'spell_power')::float; nwaves int := (e->>'siege_waves')::int;
        st jsonb := wb.tower_stats(c.wizard_id); m double precision; g double precision; p double precision := 0; s double precision := 0;
begin
  m := (1 + (e->>'level_bonus')::float * (greatest(1, wb.spell_level(c.wizard_id, sk)) - 1))
     * case when ek.stat in ('might', 'wisdom', 'mischief', 'mending') then 1 + (e->>'stat_k')::float * coalesce((st->>ek.stat)::float, 0) else 1 end
     * case when ek.stat = mood.stat or (mood.stat = 'luck' and ek.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end
     * case when c.live then 1 + (e->>'rally')::float + (e->>'rally_each')::float * least(greatest(0, online - 1), coalesce((e->>'rally_cap')::int, online)) else 1 end
     * case when dbl and c.live then 2 else 1 end
     -- a tap while you're there is quick and small; the plan's spell is the big one
     * case when c.slot >= 2 then (e->>'tap_power')::float else 1 end;
  -- gear moves: the more of that gear the caster's tower holds, the harder it lands
  if ek.effect in ('gear_hit', 'gear_scare') then g := sqrt(greatest(0, coalesce((select (t.gear->>ek.gear)::float from wb.towers t where t.wizard_id = c.wizard_id), 0))); end if;
  case ek.effect
    when 'hit', 'ward', 'ward2' then p := ek.amount * m * sp;
    when 'blade_hit' then p := ek.amount * sqrt(greatest(0, (select blades from wb.towers where wizard_id = c.wizard_id))) * m * sp;
    when 'hit_all' then p := ek.amount * m * sp * (nwaves - c.wave + 1);
    when 'scare' then s := ek.amount * m;
    when 'gear_hit' then p := ek.amount * g * m * sp;
    when 'gear_scare' then s := ek.amount * g * m;
    when 'scare_sneaky' then s := case when mood.key = 'sneak' then ek.amount * m else 0 end;
    when 'duet' then p := (e->>'duet_hit')::float * m * sp
      * case when (select count(distinct x.wizard_id) from wb.siege_casts x where x.bigbad_id = c.bigbad_id and x.wave = c.wave and x.spell = 'duet') > 1 then 2 else 1 end;
    else null;   -- tea, mess, mess_all, feast: Mending, after the siege; double, waltz, rewrite: in wb.resolve_wave
  end case;
  return jsonb_build_object('power', p, 'scare', s);
end $function$;

-- count casts as things stand now, for the bars; wb.resolve_wave counts them again for good when the wave is over
create function wb.count_casts(bid bigint, n integer, who uuid default null, at_slot integer default null)
 returns void
 language plpgsql
as $function$
declare c wb.siege_casts; sk wb.spell_kinds; ek wb.spell_kinds; mood wb.moods; online int; dbl boolean := wb.wave_doubled(bid, n); r jsonb;
begin
  select md.* into mood from wb.bigbads b join wb.moods md on md.key = b.moods[n] where b.id = bid;
  select count(*) into online from wb.siege_seen z where z.bigbad_id = bid and z.wave = n;
  for c in select * from wb.siege_casts x where x.bigbad_id = bid and x.wave = n and (who is null or x.wizard_id = who) and (at_slot is null or x.slot = at_slot) loop
    select * into sk from wb.spell_kinds where key = c.spell;
    ek := wb.cast_as(c, sk);
    r := wb.cast_worth(c, sk, ek, mood, online, dbl);
    update wb.siege_casts x set power = (r->>'power')::float, scare = (r->>'scare')::float, as_spell = case when ek.key <> sk.key then ek.key end
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = c.wizard_id and x.slot = c.slot;
  end loop;
end $function$;

-- every wizard who has been around fires the spell their plan holds for this wave (again when it is settled, in case the plan changed)
create function wb.plan_casts(b wb.bigbads, n integer)
 returns void
 language plpgsql
as $function$
begin
  insert into wb.siege_casts as c (bigbad_id, wave, wizard_id, slot, spell, live, cast_at)
    select b.id, n, t.wizard_id, 1,
      case when pk.key is not null and wb.spell_level(t.wizard_id, pk) > 0 then pk.key else 'spark' end,
      exists (select 1 from wb.siege_seen z where z.bigbad_id = b.id and z.wizard_id = t.wizard_id and z.wave = n),
      b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * (n - 1))
    from wb.towers t join wb.wizards w on w.id = t.wizard_id left join wb.plans p on p.wizard_id = t.wizard_id
      left join wb.spell_kinds pk on pk.key = p.spells[n]
    where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by)
  on conflict (bigbad_id, wave, wizard_id, slot) do update set spell = excluded.spell, live = excluded.live,
    as_spell = case when c.spell = excluded.spell then c.as_spell end
    where b.opened >= n;
end $function$;

-- a wave has begun: the plans go off, so the bars can show them landing
alter table wb.bigbads add column opened integer not null default 0;
create function wb.open_wave(bid bigint, n integer)
 returns void
 language plpgsql
as $function$
declare b wb.bigbads;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.opened >= n or b.done >= n then return; end if;
  update wb.bigbads set opened = n where id = bid;
  perform wb.plan_casts(b, n);
  perform wb.count_casts(bid, n);
end $function$;

revoke all on function wb.battle_health(double precision, double precision, double precision, double precision, double precision, double precision, text), wb.attack_health(wb.invasions, jsonb), wb.siege_health(wb.bigbads, jsonb),
  wb.cast_as(wb.siege_casts, wb.spell_kinds), wb.wave_doubled(bigint, integer), wb.cast_worth(wb.siege_casts, wb.spell_kinds, wb.spell_kinds, wb.moods, integer, boolean),
  wb.count_casts(bigint, integer, uuid, integer), wb.plan_casts(wb.bigbads, integer), wb.open_wave(bigint, integer) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.resolve_wave(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; o jsonb; r record; c record; sk wb.spell_kinds; ek wb.spell_kinds; mood wb.moods;
        cast_row wb.siege_casts; worth jsonb; online int; dbl boolean;
        pw double precision := 0; sc double precision := 0; carry_out double precision := 0; p double precision; s double precision;
        w_size double precision; w_power double precision; best_p double precision := -1; best text; nwaves int := (e->>'siege_waves')::int;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.done >= n then return; end if;
  if b.base_size is null then
    -- the towers as they stood when it came
    -- only the towers taking part (a drill: only the founder's), so the tick doesn't stall on towers nobody is using
    for r in select t.wizard_id, t.settled_at from wb.towers t join wb.wizards w on w.id = t.wizard_id
             where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by) loop
      perform wb.settle(r.wizard_id, greatest(b.arrives_at, r.settled_at));
    end loop;
    o := wb.bigbad_odds(b, b.arrives_at);
    update wb.bigbads set base_size = (o->>'size')::float * coalesce(luck, 1), base_power = (o->>'power')::float where id = bid returning * into b;
  end if;
  select * into mood from wb.moods where key = b.moods[n];
  perform wb.plan_casts(b, n);
  select count(*) into online from wb.siege_seen z where z.bigbad_id = bid and z.wave = n;
  dbl := wb.wave_doubled(bid, n);
  for cast_row in select x.* from wb.siege_casts x where x.bigbad_id = bid and x.wave = n order by x.slot, x.cast_at, x.wizard_id loop
    select * into sk from wb.spell_kinds where key = cast_row.spell;
    ek := wb.cast_as(cast_row, sk);
    worth := wb.cast_worth(cast_row, sk, ek, mood, online, dbl);
    p := (worth->>'power')::float; s := (worth->>'scare')::float;
    if ek.effect = 'ward2' then carry_out := carry_out + p;
    elsif ek.effect = 'rewrite' then update wb.bigbads set rewrite = true where id = bid;
    end if;   -- tea, mess, mess_all, feast: Mending, after the siege; double, waltz: below
    pw := pw + p; sc := sc + s;
    update wb.siege_casts x set power = p, scare = s, as_spell = case when ek.key <> sk.key then ek.key end
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = cast_row.wizard_id and x.slot = cast_row.slot;
    if p + s * 100 > best_p then best_p := p + s * 100; best := (select name from wb.wizards where id = cast_row.wizard_id) || '''s ' || ek.name; end if;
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
  -- scares are a share of the whole Big Bad, so in a big crowd each caster's share is smaller
  sc := sc / greatest(1, (select count(*) from wb.siege_casts x where x.bigbad_id = bid and x.wave = n and x.slot = 1)::float / coalesce((e->>'scare_crowd')::float, 1e9));
  w_size := b.base_size / nwaves * (1 - least((e->>'siege_scare_max')::float, sc));
  w_power := b.base_power / nwaves + pw + b.carry;
  update wb.bigbads set done = n, carry = carry_out,
    waves = waves || jsonb_build_array(jsonb_build_object('wave', n, 'mood', mood.key, 'power', round(w_power::numeric, 1), 'size', round(w_size::numeric, 1),
      'spells', round(pw::numeric), 'scared', round((b.base_size / nwaves - w_size)::numeric), 'online', online, 'best', best))
  where id = bid;
end $function$;

CREATE OR REPLACE FUNCTION wb.invasion_tick(force boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ'); i int; nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if not force and wb.clock_alive() then return; end if;   -- the clock has it
  -- one tick at a time; if another request is already ticking, this one doesn't wait for it
  if not pg_try_advisory_xact_lock(4242) then return; end if;
  -- a band whose towers have all gone (a wizard started over) wanders off, and the help sent to meet it goes home
  -- (summed first: a wizard who helped against two such bands gets both back, not just one)
  update wb.towers t set mana = t.mana + p.mana, blades = t.blades + p.blades
    from (select p.wizard_id, sum(p.mana) as mana, sum(p.blades) as blades
          from wb.pledges p join wb.invasions i on i.id = p.invasion_id
          where i.outcome is null and i.targets is not null
            and not exists (select 1 from wb.towers x where x.wizard_id = any(i.targets))
          group by p.wizard_id) p
    where p.wizard_id = t.wizard_id;
  delete from wb.invasions i where i.outcome is null and i.targets is not null
    and not exists (select 1 from wb.towers t where t.wizard_id = any(i.targets));
  -- a band some of whose towers have gone keeps coming for the rest
  update wb.invasions i set targets = array(select u from unnest(i.targets) u where exists (select 1 from wb.towers t where t.wizard_id = u))
    where i.outcome is null and i.targets is not null and exists (select 1 from unnest(i.targets) u where not exists (select 1 from wb.towers t where t.wizard_id = u));
  for v in select * from wb.invasions where outcome is null and arrives_at <= now() order by arrives_at loop
    -- one battle that can't be settled must not stop the clock for everyone
    begin perform wb.resolve_invasion(v.id); exception when others then raise warning 'band % not settled: %', v.id, sqlerrm; end;
  end loop;
  for b in select * from wb.bigbads where outcome is null and arrives_at <= now() order by arrives_at loop
    -- a wave is over once its 3 minutes are up
    begin
      for i in b.done + 1 .. least(nwaves, wb.siege_wave(b) - 1) loop perform wb.resolve_wave(b.id, i); end loop;
      if wb.siege_wave(b) <= nwaves then perform wb.open_wave(b.id, wb.siege_wave(b)); end if;
      if wb.siege_wave(b) > nwaves then perform wb.resolve_bigbad(b.id); end if;
    exception when others then raise warning 'Big Bad % not settled: %', b.id, sqlerrm; end;
  end loop;
  -- one band for every five wizards who have been around
  slots := ceil((select count(*) from wb.active_towers(now())) / (e->>'wizards_per_band')::float)::int;
  select count(*) into pending from wb.invasions where outcome is null and not drill;   -- a founder's drill isn't a real band
  while pending < slots loop
    exit when wb.schedule_attack() is null;
    pending := pending + 1;
  end loop;
  if not exists (select 1 from wb.bigbads where outcome is null and not drill) then perform wb.schedule_bigbad(); end if;
  perform wb.chat_sweep();
  perform wb.bigbad_alerts();   -- the Emergency Wizard Broadcast System
end $function$;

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
  b := wb.live_bigbad(w.id);
  if b.id is null then perform wb.fail('The Big Bad isn''t here. Line up your plan for when it comes.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_cast.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then
    perform wb.fail(case when sk.gear is not null then format('Your Arsenal needs some %s for %s.', (select g->>'many' from jsonb_array_elements(wb.cfg('econ')#>'{gear,kinds}') g where g->>'key' = sk.gear), sk.name)
                         else format('Your floors have not found %s yet.', sk.name) end);
  end if;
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

CREATE OR REPLACE FUNCTION wb.attacks_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'solo', f.solo, 'plural', f.plural, 'hint', f.hint, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'poured', exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = viewer),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      -- the fight at the gate: the last minutes before it lands, when its towers can strike at it
      'fight_at', v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float),
      'struck', case when viewer = any(v.targets) then (select json_build_object('power', round(coalesce(sum(x.power), 0)::numeric, 1), 'scare', round(coalesce(sum(x.scare), 0)::numeric, 3), 'n', count(*))
                  from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer) end,
      'hud', case when viewer = any(v.targets) and now() >= v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float) and now() < v.arrives_at
                  then wb.strike_hud(viewer, v) end,
      'health', case when viewer = any(v.targets) and now() >= v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float) and now() < v.arrives_at
                  then wb.attack_health(v, o) end,
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o offset 0) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$function$;

CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'hint', k.hint, 'arrives_at', b.arrives_at,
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

CREATE OR REPLACE FUNCTION wb.last_raid(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('id', v.id, 'foe', f.key, 'name', f.name, 'solo', f.solo, 'outcome', v.outcome, 'at', v.arrives_at,
    'mana', r.mana, 'blades', r.blades, 'odd', r.odd, 'lore', r.lore, 'mess_floor', r.mess_floor, 'active', r.active,
    'mess_floors', coalesce(r.mess_floors, case when r.mess_floor is not null then array[r.mess_floor] end),
    'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', v.rounds,
    'size', round(coalesce(v.size, 0)::numeric), 'scared', round(coalesce(v.scared, 0)::numeric), 'power', round(coalesce(v.power, 0)::numeric),
    'health', wb.battle_health(coalesce(v.size, 0), coalesce(v.scared, 0), coalesce(v.power, 0), coalesce(v.size - v.scared, 0), coalesce(v.power, 0), 1, v.outcome),
    'with', (select json_agg(z.name order by z.name) from unnest(v.targets) u join wb.wizards z on z.id = u where u <> wid),
    'helpers', (select json_agg(z.name order by z.name) from wb.pledges p join wb.wizards z on z.id = p.wizard_id
                where p.invasion_id = v.id and not (p.wizard_id = any(coalesce(v.targets, '{}')))),
    'hero', (select name from wb.wizards where id = v.hero),
    'story', case v.outcome when 'rout' then format(f.rout, coalesce((select name from wb.wizards where id = v.hero), 'Somebody'))
                            when 'standoff' then f.standoff else f.mess end)
  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes f on f.key = v.foe
  where r.wizard_id = wid order by v.arrives_at desc limit 1
$function$;

CREATE OR REPLACE FUNCTION wb.last_bigbad(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('id', b.id, 'name', v.name, 'kind', v.kind, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'outcome', b.outcome, 'at', b.arrives_at, 'active', r.active,
    'mana', r.mana, 'odd', r.odd, 'lore', r.lore, 'mess_floors', r.mess_floors, 'mess_levels', r.mess_levels,
    'feast', b.outcome = 'rout' and r.active, 'feast_pct', round(100 * (wb.cfg('econ')->>'bb_feast_pct')::numeric), 'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', b.rounds,
    'hero', (select name from wb.wizards where id = b.hero),
    'size', round(coalesce(b.size, 0)::numeric), 'power', round(coalesce(b.power, 0)::numeric),
    'health', (select wb.battle_health(coalesce(b.size, 0) + fled, fled, coalesce(b.power, 0), coalesce(b.size, 0), coalesce(b.power, 0), 1, b.outcome)
       from (select coalesce(sum((x->>'scared')::float), 0) as fled from jsonb_array_elements(b.waves) x) f),
    'story', case b.outcome when 'rout' then format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                            when 'standoff' then v.standoff else v.mess end)
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id cross join lateral wb.bb_words(b) v
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$function$;
