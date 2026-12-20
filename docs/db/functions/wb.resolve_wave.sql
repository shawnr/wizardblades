-- callable by: nobody but the owner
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
             where x.bigbad_id = bid and x.wave < n and y.effect not in ('copy', 'borrow') and y.gear is null
             order by x.wave desc, x.cast_at desc, x.slot desc limit 1) = 'double');
  for c in select x.*, y.effect from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
           where x.bigbad_id = bid and x.wave = n order by x.slot, x.cast_at, x.wizard_id loop
    select * into sk from wb.spell_kinds where key = c.spell;
    ek := sk;
    -- spells that become other spells
    if sk.effect = 'copy' then
      select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
        where x.bigbad_id = bid and x.wave < n and y.effect not in ('copy', 'borrow') and y.gear is null
        order by x.wave desc, x.cast_at desc, x.slot desc limit 1;
    elsif sk.effect = 'borrow' then
      select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
        where x.bigbad_id = bid and x.wave = n and x.wizard_id <> c.wizard_id and y.effect not in ('copy', 'borrow') and y.gear is null order by y.ord desc limit 1;
    elsif sk.effect = 'random' then
      select y.* into ek from wb.spell_kinds y where y.key in ('firebolt', 'star_chart', 'fog', 'kettle_whistle', 'sudden_picnic', 'blade_storm') order by random() limit 1;
    end if;
    if ek.key is null then select * into ek from wb.spell_kinds where key = 'spark'; end if;
    lvl := greatest(1, wb.spell_level(c.wizard_id, sk));
    st := wb.tower_stats(c.wizard_id);
    m := (1 + (e->>'level_bonus')::float * (lvl - 1))
       * case when ek.stat in ('might', 'wisdom', 'mischief', 'mending') then 1 + k * coalesce((st->>ek.stat)::float, 0) else 1 end
       * case when ek.stat = mood.stat or (mood.stat = 'luck' and ek.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end
       * case when c.live then 1 + (e->>'rally')::float + (e->>'rally_each')::float * least(greatest(0, online - 1), coalesce((e->>'rally_cap')::int, online)) else 1 end
       * case when dbl and c.live then 2 else 1 end
       -- a tap while you're there is quick and small; the plan's spell is the big one
       * case when c.slot >= 2 then (e->>'tap_power')::float else 1 end;
    eff := ek.effect; amt := ek.amount; p := 0; s := 0;
    if eff = 'hit' or eff = 'ward' then p := amt * m * sp;
    elsif eff = 'ward2' then p := amt * m * sp; carry_out := carry_out + p;
    elsif eff = 'blade_hit' then p := amt * sqrt(greatest(0, (select blades from wb.towers where wizard_id = c.wizard_id))) * m * sp;
    elsif eff = 'hit_all' then p := amt * m * sp * (nwaves - n + 1);
    elsif eff = 'scare' then s := amt * m;
    -- gear moves: the more of that gear the caster's tower holds, the harder it lands
    elsif eff = 'gear_hit' then p := amt * sqrt(greatest(0, coalesce((select (t.gear->>ek.gear)::float from wb.towers t where t.wizard_id = c.wizard_id), 0))) * m * sp;
    elsif eff = 'gear_scare' then s := amt * sqrt(greatest(0, coalesce((select (t.gear->>ek.gear)::float from wb.towers t where t.wizard_id = c.wizard_id), 0))) * m;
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
  -- scares are a share of the whole Big Bad, so in a big crowd each caster's share is smaller
  sc := sc / greatest(1, (select count(*) from wb.siege_casts x where x.bigbad_id = bid and x.wave = n and x.slot = 1)::float / coalesce((e->>'scare_crowd')::float, 1e9));
  w_size := b.base_size / nwaves * (1 - least((e->>'siege_scare_max')::float, sc));
  w_power := b.base_power / nwaves + pw + b.carry;
  update wb.bigbads set done = n, carry = carry_out,
    waves = waves || jsonb_build_array(jsonb_build_object('wave', n, 'mood', mood.key, 'power', round(w_power::numeric, 1), 'size', round(w_size::numeric, 1),
      'spells', round(pw::numeric), 'scared', round((b.base_size / nwaves - w_size)::numeric), 'online', online, 'best', best))
  where id = bid;
end $function$;
