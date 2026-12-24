-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.resolve_bigbad(bid bigint)
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; bk wb.bigbad_kinds; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; hero_id uuid; hero_name text; nf int; i int; nwaves int := (e->>'siege_waves')::int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision; hours double precision;
        b_luck double precision; b_size double precision; b_power double precision; b_ratio double precision;
        tea_back double precision; cut int; all_tidy boolean; feast boolean; best double precision := -1; d_lore double precision; nmess int; fl int; ups int[];
        hw int := (e->>'herald_waves')::int; lost int; nbonus int;
begin
  select * into b from wb.bigbads where id = bid;
  if b.outcome is not null then return b; end if;
  for i in b.done + 1 .. nwaves loop perform wb.resolve_wave(bid, i); end loop;
  select * into b from wb.bigbads where id = bid for no key update;
  v := wb.bb_words(b);
  select * into bk from wb.bigbad_kinds where key = v.kind;
  b_luck := coalesce(b.luck, 1);
  select sum((x->>'size')::float), sum((x->>'power')::float) into b_size, b_power from jsonb_array_elements(b.waves) x;
  b_ratio := b_power / greatest(1, b_size);
  -- the Big Bad's own bars decide it: none left is a Rout, one a Standoff (the heralds' only made it bigger)
  select count(*) into lost from jsonb_array_elements(b.waves) x where (x->>'wave')::int > hw and (x->>'power')::float < (x->>'size')::float;
  oc := case lost when 0 then 'rout' when 1 then 'standoff' else 'shenanigans' end;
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
    -- the bonus crowds seen off while this wizard was there
    select coalesce(sum((x->>'bonus')::int), 0) into nbonus from jsonb_array_elements(b.waves) x
      where exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id and z.wave = (x->>'wave')::int);
    d_mana := d_mana + nbonus * ((e#>>'{bonus,mana}')::float + (e#>>'{bonus,mana_per_floor}')::float * nf);
    d_odd := d_odd + floor(nbonus / (e#>>'{bonus,odd_every}')::float);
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
                  + tea_back + case when feast then (e#>>'{feast,tea}')::float else 0 end)),
      -- a real Big Bad leaves everyone who was around a little better at what it tested
      deeds = case when b.drill_by is null and bk.stat in ('might', 'wisdom', 'mending', 'mischief')
                   then deeds || jsonb_build_object(bk.stat, round((coalesce((deeds->>bk.stat)::numeric, 0) + (e->>'bb_stat_gain')::numeric), 1))
                   else deeds end
    where wizard_id = t.wizard_id;
    p := p + coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'ward_per_mana')::float
      + coalesce((select sum(x.power) from wb.siege_casts x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0);
    if p > best then best := p; hero_id := t.wizard_id; hero_name := w.name; end if;   -- whoever did the most, spells and pledges counted
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, lore, mess_floors, mess_levels, mess_hours, bonus) values (bid, t.wizard_id, p, true, d_mana, d_odd, d_lore, messes, nmess, hours, nbonus);
  end loop;
  -- a drill teaches it nothing; after a loss it comes back smaller, and never bigger than the towers it meets
  if not b.drill then
    update wb.config set value = to_jsonb(least(1, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'bb_threat';
  end if;
  insert into wb.chronicle (at, text, kind) values (b.arrives_at,
    wb.fill(wb.log_line(case oc when 'rout' then format(v.rout, coalesce(hero_name, 'Nobody in particular')) when 'standoff' then v.standoff else v.mess end), '{}'), 'bigbad');
  update wb.bigbads set size = b_size, power = b_power, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object('ward', round(b.ward::numeric), 'stat', bk.stat, 'odds', round(b_ratio::numeric, 2), 'luck', round(b_luck::numeric, 3),
      'waves', b.waves, 'heralds', hw, 'bars', nwaves - hw, 'lost', lost, 'rewrite', b.rewrite and lost = 1,
      'spells', (select count(*) from wb.siege_casts x where x.bigbad_id = bid),
      'live', (select count(distinct z.wizard_id) from wb.siege_seen z where z.bigbad_id = bid),
      'tidied', all_tidy, 'feast', feast)
  where id = bid returning * into b;
  -- the siege's own bookkeeping isn't needed once the chronicle has it
  delete from wb.siege_seen where bigbad_id = bid;
  return b;
end $function$;
