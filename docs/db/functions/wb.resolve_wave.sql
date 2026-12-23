-- callable by: nobody but the owner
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
