-- 20261224161511 (quick_rout) and 20261224163107 (bigbad_phases) once more, for the live database.
-- The seasons went live before they did, so main carried both files empty and the live database has
-- them marked as done. This is where it gets them. A database that ran the real ones keeps what it
-- has: the one-time changes below are skipped, and the functions are the same as they were.

do $once$ begin
if exists (select 1 from information_schema.columns where table_schema = 'wb' and table_name = 'bigbads' and column_name = 'bars') then
  return;
end if;

update wb.config set value = (value - 'wave_minutes' - 'bb_per_floor') || '{
  "wave_secs": [150, 150, 200, 200, 200],
  "herald_waves": 2,
  "bar_k": [0.7, 0.85, 0.78, 0.82, 1.25],
  "live_share": 0.6,
  "siege_scare_max": 0.3,
  "bonus": {"max": 3, "grow": 1.35, "mana": 3, "mana_per_floor": 0.5, "odd_every": 3}
}' where key = 'econ';
-- the Big Bad only ever eases off after a loss; it never grows past the towers it meets
update wb.config set value = to_jsonb(least(1, (value #>> '{}')::float)) where key = 'bb_threat';

alter table wb.bigbads add column bars double precision[] not null default '{}';
-- with a bar for each stage luck counts for more, so it swings half as far as it does for a band
alter table wb.bigbads alter column luck set default (1 + (wb.roll_luck() - 1) / 2);
update wb.bigbads set luck = 1 + (luck - 1) / 2 where outcome is null and base_size is null;
alter table wb.bigbad_raids add column bonus int not null default 0;
alter table wb.bigbad_kinds add column heralds text[] not null default '{}', add column herald_says text[] not null default '{}', add column arrival text not null default '';

update wb.bigbad_kinds k set heralds = v.h, herald_says = v.s, arrival = v.a from (values
  ('horde', array['orcs', 'trolls'], array['The orcs are out in front, handing everybody a leaflet about shares.',
    'The trolls have decided the road is a bridge, and now there is a queue.'], 'The drums stop, which is worse. All hands to the gate for %s.'),
  ('blight', array['weeds', 'damp'], array['The weeds have come ahead to see what sort of soil you keep.',
    'The damp is through the skirting board and asking after the biscuits.'], 'Every kettle on the island goes cold at once. This is the work of %s.'),
  ('carnival', array['bards', 'choir'], array['The bards are warming up. They have written you a verse already, and it has a chorus.',
    'The choir is here for the sound check. It does not sound like one.'], 'The curtain goes up and nobody can find the way out. Please welcome %s.'),
  ('colossus', array['dwarves', 'gnomes'], array['The dwarves are going ahead with flags, marking where the feet will go.',
    'The gnomes are asking everyone to move their fences back a little. Then a little more.'], 'The horizon stands up. Mind your chimneys for %s.'),
  ('curse', array['witches', 'ghosts'], array['The witches are only here for the bake sale, and to see who looks unlucky.',
    'The ghosts have started reading out the small print from inside the walls.'], 'All the mirrors sigh at the same time. You have come down with %s.'),
  ('deluge', array['merfolk', 'frogs'], array['The merfolk are measuring your front step, and looking pleased with the height of it.',
    'The frogs have arrived with luggage, which is never a good sign.'], 'The puddles all lean the same way. Up on the furniture for %s.'),
  ('developers', array['auditors', 'gnomes'], array['The goblin auditors would like a quick look at your paperwork before the meeting.',
    'The gnomes have come to lower the doorknobs, in line with the new plans.'], 'Somebody unrolls a drawing of the island with no towers on it. It is signed by %s.'),
  ('dragon', array['skeletons', 'imps'], array['The skeletons run ahead of it, partly to announce it and partly to stay ahead of it.',
    'The imps are selling fire insurance at the gate. The price keeps going up.'], 'The sky gets warm and the washing dries all at once. Look up for %s.'),
  ('feast', array['fairies', 'pirates'], array['The tooth fairies have heard about the pudding course and brought extra bags.',
    'The pirates have already sat down and tucked their napkins in.'], 'The tables creak from one end of the island to the other. Loosen your belts for %s.'),
  ('plainfolk', array['elves', 'knights'], array['The elves have been hired to go ahead and correct the spelling on your doors.',
    'The knights of mild inconvenience are putting up signs about the other signs.'], 'Somebody clears their throat and the whole island feels overdressed. Please be seated for %s.'),
  ('recruiters', array['rivals', 'imps'], array['The second-best wizards are at the gate, saying how good the pay is where they are.',
    'The imps are going round with a clipboard and a free pen.'], 'A table with a cloth on it unfolds outside every tower. Hide the apprentices from %s.'),
  ('rift', array['mimics', 'damp'], array['The mimics are here first. There is one more chair in every room than there was this morning.',
    'The damp of some other place is coming through the wallpaper.'], 'A door opens where there was no door. It is a very good door, and it belongs to %s.'),
  ('rustlers', array['auditors', 'pirates'], array['The goblin auditors only want to count your minions. They have brought a large bag to count them into.',
    'The pirates are asking which way the minions are, and whether they can swim.'], 'Every minion on the island ducks behind something. They have smelled %s.'),
  ('season', array['snails', 'weeds'], array['The snails have come early to get a good spot.',
    'The weeds have put on hats and are waiting for something.'], 'The trees all change their minds at once. Pack for any weather, and for %s.'),
  ('sky', array['skeletons', 'medusas'], array['The skeletons have brought folding chairs and are all looking up.',
    'The medusas are looking up as well, so the clouds have gone very stiff.'], 'It gets dark in the middle, and then around the edges. All eyes on %s.'),
  ('slumber', array['ghosts', 'werewolves'], array['The ghosts are going from room to room, turning down the beds.',
    'The werewolves have walked round in a circle three times and are settling in.'], 'A pillow lands on the gate with a soft thump. Pinch yourselves for %s.'),
  ('wild', array['frogs', 'unicorns'], array['The frogs were something else an hour ago. They are being very calm about it.',
    'The unicorns are not sparkly, they say, and then a nearby bush goes off like a firework.'], 'Every wand on the island hums the same note. Hold on to your hats for %s.'),
  ('visitors', array['golfers', 'elves'], array['The frisbee golf people say that one was not theirs, and it is still hovering.',
    'The elves have been asked to translate, and they are correcting the lights.'], 'A beam comes down and politely wipes its feet. Wave nicely at %s.'),
  ('tempest', array['banshees', 'geese'], array['The banshees have good news about the wind. There is going to be more of it.',
    'The geese are flying backwards and blaming everyone else.'], 'The weathervanes all point straight up. Tie down the teacups for %s.')
) v(k, h, s, a) where v.k = k.key;
end $once$;

-- A band at the gate that is already beaten doesn't stand about until the clock runs out: the next
-- time a wizard it is after looks in, the fight is settled there and then, as a Rout.
-- (Done as the tower is looked at, not as a strike lands, so a slow settling can never lose a strike.)
create or replace function wb.fight_step(wid uuid) returns void language plpgsql as $$
declare v wb.invasions; live_s double precision := (wb.cfg('econ')->>'attack_live_s')::float;
begin
  for v in select * from wb.invasions i where i.outcome is null and wid = any(i.targets)
             and now() >= i.arrives_at - make_interval(secs => live_s) and now() < i.arrives_at loop
    continue when (wb.attack_health(v, coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)))->>'foe')::float > 0;
    -- look again with the band held still: a neighbour may have got here first, or the odds may be old
    select * into v from wb.invasions i where i.id = v.id and i.outcome is null for update;
    continue when v.id is null or (wb.attack_health(v, wb.attack_odds(v))->>'foe')::float > 0;
    update wb.invasions set arrives_at = now() where id = v.id;
    perform wb.resolve_invasion(v.id);
  end loop;
end $$;
revoke all on function wb.fight_step(uuid) from public;

create or replace function public.wb_tower(spell text, id uuid default null::uuid) returns json
  language plpgsql security definer set search_path to '' as $$
declare w wb.wizards := wb.who(spell); wid uuid;
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  perform wb.fight_step(w.id);   -- a beaten band runs at once
  perform wb.siege_mark(w.id);   -- looking in during the siege counts as being there
  wid := coalesce(wb_tower.id, w.id);
  if not exists (select 1 from wb.towers where wizard_id = wid) then perform wb.fail('There is no tower there yet. Only a very determined weed.'); end if;
  perform wb.settle(wid);
  return wb.tower_view(wid, w.id);
end $$;

-- how long wave n lasts, and when it starts, in seconds from the siege's start (n one past the last: when it all ends)
create or replace function wb.wave_len(n int) returns double precision language sql stable as $$
  select (wb.cfg('econ')->'wave_secs'->>(n - 1))::float
$$;
create or replace function wb.wave_start(n int) returns double precision language sql stable as $$
  select coalesce(sum(s::float), 0) from jsonb_array_elements_text(wb.cfg('econ')->'wave_secs') with ordinality x(s, i) where i < n
$$;
create or replace function wb.siege_wave(b wb.bigbads, at timestamptz default now()) returns int language sql stable as $$
  select case when b.id is null or at < b.arrives_at then 0 else
    (select 1 + count(*)::int from generate_series(2, (wb.cfg('econ')->>'siege_waves')::int + 1) n where at >= b.arrives_at + make_interval(secs => wb.wave_start(n))) end
$$;

CREATE OR REPLACE FUNCTION wb.bigbad_powers(wid uuid, kind text)
 RETURNS double precision[]
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); bk wb.bigbad_kinds; t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; i int; match double precision := 0;
        others double precision; per_def double precision; guard double precision; plain_match double precision;
begin
  select * into bk from wb.bigbad_kinds where key = kind;
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return array[0, 0]; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(f.kind order by idx) into kinds from wb.floors f where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = any(bk.floors) then match := match + (r->'staff'->>(i - 1))::float; end if;
  end loop;
  others := (st->>'might')::float + (st->>'wisdom')::float + (st->>'mending')::float + (st->>'mischief')::float - (st->>bk.stat)::float;
  -- the tower's Blades, sharpened by Might, Whetstones and the Bramble Hedge, just as against attacks
  guard := (e->>'bb_guard_base')::float + (e->>'bb_guard_per_floor')::float * nf
    + (e->>'bb_blade')::float * sqrt(greatest(0, t.blades)) * (1 + (e->>'stat_k')::float * (st->>'might')::float)
      * (1 + 0.1 * coalesce((t.levels->>'whetstones')::int, 0)) * (1 + wb.def_sum(wid, 'blade_pct'));
  per_def := 1 + (e->>'bb_per_defense')::float * wb.def_sum(wid, 'count');   -- every defense helps a little against the Big Bad
  -- plain: what the same tower would bring against an ordinary kind, with an average share of its floors a match and no one stat feared.
  -- The Big Bad is sized by this, so building for the forecast is a real advantage.
  select sum(x::float) * (select avg(array_length(floors, 1)) from wb.bigbad_kinds) / (select count(distinct fs.kind) from wb.floor_stats fs)
    into plain_match from jsonb_array_elements_text(r->'staff') x;
  return array[
    (guard + (e->>'bb_floor')::float * match) * (1 + (e->>'bb_stat')::float * (st->>bk.stat)::float + (e->>'bb_stat_other')::float * others) * per_def,
    (guard + (e->>'bb_floor')::float * coalesce(plain_match, 0))
      * (1 + ((e->>'bb_stat')::float + 3 * (e->>'bb_stat_other')::float) / 4 * (others + (st->>bk.stat)::float)) * per_def];
end $function$;

create or replace function wb.bigbad_power(wid uuid, kind text) returns double precision language sql stable as $$
  select (wb.bigbad_powers(wid, kind))[1]
$$;

CREATE OR REPLACE FUNCTION wb.bigbad_odds(b wb.bigbads, at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.bigbad_variants; size double precision := 0; power double precision := b.ward; r record; p double precision[]; share double precision;
begin
  select * into v from wb.bigbad_variants where key = b.variant;
  for r in select t.wizard_id, wb.active_at(w, at) as active
           from wb.towers t join wb.wizards w on w.id = t.wizard_id where b.drill_by is null or t.wizard_id = b.drill_by loop
    p := wb.bigbad_powers(r.wizard_id, v.kind); share := case when r.active then 1 else (e->>'absent_share')::float end;
    power := power + p[1] * share; size := size + p[2] * share;   -- as big as the towers it meets would be on an ordinary day
  end loop;
  size := greatest(size, (e->>'bb_base')::float) * (wb.cfg('bb_threat') #>> '{}')::float;
  return jsonb_build_object('size', size, 'power', power, 'ratio', power / size);
end $function$;

-- what the plans will throw in wave n if its mood suits nobody: a spell that lands nothing counts as a Spark
create or replace function wb.plan_worth(b wb.bigbads, n int) returns double precision language plpgsql stable as $$
declare r record; c wb.siege_casts; sk wb.spell_kinds; spark wb.spell_kinds; calm wb.moods; total double precision := 0;
begin
  select * into spark from wb.spell_kinds where key = 'spark';
  calm.key := 'none'; calm.stat := 'none';
  for r in select t.wizard_id, p.spells[n] as spell from wb.towers t join wb.wizards w on w.id = t.wizard_id left join wb.plans p on p.wizard_id = t.wizard_id
           where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by) loop
    select * into sk from wb.spell_kinds where key = r.spell;
    if sk.key is null or wb.spell_level(r.wizard_id, sk) = 0 then sk := spark; end if;
    c.bigbad_id := b.id; c.wave := n; c.wizard_id := r.wizard_id; c.slot := 1; c.live := false; c.spell := sk.key;
    total := total + greatest((wb.cast_worth(c, sk, sk, calm, 0, false)->>'power')::float, (wb.cast_worth(c, spark, spark, calm, 0, false)->>'power')::float);
  end loop;
  return total;
end $$;

-- the bars, up to wave n: the heralds' are set when they turn up, the Big Bad's when it lands. A bar is what
-- the towers would do by themselves in that time, and for the Big Bad most of what the wizards there added
-- against the heralds. Whoever comes later is pure help. Heralds left standing join its first bar.
create or replace function wb.set_bars(bid bigint, n int) returns void language plpgsql as $$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; hw int := (e->>'herald_waves')::int; whole double precision := wb.wave_start((e->>'siege_waves')::int + 1);
        i int; bar double precision; live double precision := 0; ease double precision;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if cardinality(b.bars) >= n then return; end if;
  ease := coalesce(b.luck, 1) * (wb.cfg('bb_threat') #>> '{}')::float;
  if n > hw then
    n := (e->>'siege_waves')::int;   -- it picks its whole size the moment it lands
    -- worked out as if no mood had suited them, so tapping the right spells is never held against anyone
    select coalesce(sum(x.power / case when y.stat = md.stat or (md.stat = 'luck' and y.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end), 0) into live
      from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) join wb.moods md on md.key = b.moods[x.wave]
      where x.bigbad_id = bid and x.wave <= hw and x.slot >= 2;
  end if;
  for i in cardinality(b.bars) + 1 .. n loop
    bar := (e->'bar_k'->>(i - 1))::float * (b.base_size * wb.wave_len(i) / whole + wb.plan_worth(b, i) * ease);
    if i > hw then bar := bar + (e->>'live_share')::float * live * ease * wb.wave_len(i) / wb.wave_start(hw + 1); end if;
    if i = hw + 1 then bar := bar + coalesce((select sum(greatest(0, (x->>'size')::float - (x->>'power')::float)) from jsonb_array_elements(b.waves) x where (x->>'wave')::int <= hw), 0); end if;
    b.bars := b.bars || greatest(1, bar);
  end loop;
  update wb.bigbads set bars = b.bars where id = bid;
end $$;

-- the crowds that rush in once a bar is beaten: how many have been seen off, and how far into the next one
create or replace function wb.bonus_rounds(extra double precision, bar double precision) returns double precision language plpgsql stable as $$
declare e jsonb := wb.cfg('econ')->'bonus'; crowd double precision := bar; i int;
begin
  for i in 1 .. (e->>'max')::int loop
    crowd := crowd * (e->>'grow')::float;
    if extra < crowd then return i - 1 + greatest(0, extra) / crowd; end if;
    extra := extra - crowd;
  end loop;
  return (e->>'max')::int;
end $$;

-- a spell that hits every wave still counts in the ones after it was cast
create or replace function wb.siege_echo(bid bigint, n int) returns double precision language sql stable as $$
  select coalesce(sum(x.power), 0) from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
    where x.bigbad_id = bid and x.wave < n and y.effect = 'hit_all'
$$;

-- the towers as they stood when it came
create or replace function wb.siege_start(bid bigint) returns void language plpgsql as $$
declare b wb.bigbads; r record; o jsonb;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.base_size is not null then return; end if;
  -- only the towers taking part (a drill: only the founder's), so the tick doesn't stall on towers nobody is using
  for r in select t.wizard_id, t.settled_at from wb.towers t join wb.wizards w on w.id = t.wizard_id
           where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by) loop
    perform wb.settle(r.wizard_id, greatest(b.arrives_at, r.settled_at));
  end loop;
  o := wb.bigbad_odds(b, b.arrives_at);
  update wb.bigbads set base_size = (o->>'size')::float * coalesce(luck, 1), base_power = (o->>'power')::float where id = bid;
end $$;

CREATE OR REPLACE FUNCTION wb.cast_worth(c wb.siege_casts, sk wb.spell_kinds, ek wb.spell_kinds, mood wb.moods, online integer, dbl boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); sp double precision := (e->>'spell_power')::float;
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
    when 'hit_all' then p := ek.amount * m * sp;   -- in this wave and every one after it (wb.siege_echo)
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

CREATE OR REPLACE FUNCTION wb.resolve_wave(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; c record; sk wb.spell_kinds; ek wb.spell_kinds; mood wb.moods;
        cast_row wb.siege_casts; worth jsonb; online int; dbl boolean;
        pw double precision := 0; sc double precision := 0; carry_out double precision := 0; p double precision; s double precision;
        w_size double precision; w_power double precision; best_p double precision := -1; best text; nwaves int := (e->>'siege_waves')::int;
        bar double precision; extra double precision := 0;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.done >= n then return; end if;
  perform wb.siege_start(bid);
  perform wb.set_bars(bid, n);
  select * into b from wb.bigbads where id = bid;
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
  bar := b.bars[n];
  w_size := bar * (1 - least((e->>'siege_scare_max')::float, sc));
  w_power := b.base_power * wb.wave_len(n) / wb.wave_start(nwaves + 1) + pw + b.carry + wb.siege_echo(bid, n);
  if n < nwaves and w_power >= w_size then extra := floor(wb.bonus_rounds(w_power - w_size, bar)); end if;
  update wb.bigbads set done = n, carry = carry_out,
    waves = waves || jsonb_build_array(jsonb_build_object('wave', n, 'mood', mood.key, 'power', round(w_power::numeric, 1), 'size', round(w_size::numeric, 1),
      'spells', round(pw::numeric), 'scared', round((bar - w_size)::numeric), 'online', online, 'best', best,
      'bar', round(bar::numeric, 1), 'held', w_power >= w_size, 'bonus', extra))
  where id = bid;
end $function$;

CREATE OR REPLACE FUNCTION wb.plan_casts(b wb.bigbads, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  insert into wb.siege_casts as c (bigbad_id, wave, wizard_id, slot, spell, live, cast_at)
    select b.id, n, t.wizard_id, 1,
      case when pk.key is not null and wb.spell_level(t.wizard_id, pk) > 0 then pk.key else 'spark' end,
      exists (select 1 from wb.siege_seen z where z.bigbad_id = b.id and z.wizard_id = t.wizard_id and z.wave = n),
      b.arrives_at + make_interval(secs => wb.wave_start(n))
    from wb.towers t join wb.wizards w on w.id = t.wizard_id left join wb.plans p on p.wizard_id = t.wizard_id
      left join wb.spell_kinds pk on pk.key = p.spells[n]
    where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by)
  on conflict (bigbad_id, wave, wizard_id, slot) do update set spell = excluded.spell, live = excluded.live,
    as_spell = case when c.spell = excluded.spell then c.as_spell end
    where b.opened >= n;
end $function$;

CREATE OR REPLACE FUNCTION wb.open_wave(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.opened >= n or b.done >= n then return; end if;
  update wb.bigbads set opened = n where id = bid;
  perform wb.siege_start(bid);
  perform wb.set_bars(bid, n);
  perform wb.plan_casts(b, n);
  perform wb.count_casts(bid, n);
  -- the Big Bad itself: the lookouts say so in the siege chat
  if n = (wb.cfg('econ')->>'herald_waves')::int + 1 and not b.drill then
    insert into wb.siege_chat (bigbad_id, name, text) select bid, 'The lookouts', format(k.arrival, v.name) from wb.bb_words(b) v join wb.bigbad_kinds k on k.key = v.kind;
  end if;
end $function$;

-- bring one siege up to the clock: settle the waves that are over, open the one that is on, finish it at the end
create or replace function wb.siege_turn(b wb.bigbads) returns void language plpgsql as $$
declare nwaves int := (wb.cfg('econ')->>'siege_waves')::int; wv int := wb.siege_wave(b); i int;
begin
  for i in b.done + 1 .. least(nwaves, wv - 1) loop perform wb.resolve_wave(b.id, i); end loop;
  if wv <= nwaves then perform wb.open_wave(b.id, wv); else perform wb.resolve_bigbad(b.id); end if;
exception when others then raise warning 'Big Bad % not settled: %', b.id, sqlerrm;
end $$;

-- the clock ticks once a minute, but waves turn on the second: whoever is looking turns them. When the last
-- bar is empty the Big Bad goes down on the spot (only for someone looking in, never in the middle of a cast).
create or replace function wb.siege_step(wid uuid, may_end boolean) returns void language plpgsql as $$
declare b wb.bigbads; nwaves int := (wb.cfg('econ')->>'siege_waves')::int; wv int;
begin
  select * into b from wb.bigbads x where x.outcome is null and x.arrives_at <= now() and (x.drill_by is null or x.drill_by = wid) order by x.arrives_at limit 1;
  if b.id is null then return; end if;
  wv := wb.siege_wave(b);
  if wv > nwaves and not may_end then return; end if;
  if wv > nwaves or b.opened < wv or b.done < wv - 1 then
    if not pg_try_advisory_xact_lock(4242) then return; end if;   -- somebody else is turning it
    perform wb.siege_turn(b);
  elsif may_end and wv = nwaves and (wb.siege_health(b, null)->>'foe')::float <= 0 and pg_try_advisory_xact_lock(4242) then
    begin perform wb.resolve_bigbad(b.id); exception when others then raise warning 'Big Bad % not settled: %', b.id, sqlerrm; end;
  end if;
end $$;

CREATE OR REPLACE FUNCTION wb.invasion_tick(force boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ');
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
    perform wb.siege_turn(b);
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

-- how the siege stands. The attacker's bar is this wave's own (or the bonus crowd's, once the bar is beaten).
-- Your side's bar loses half for each of the Big Bad's bars left standing, so two make it Shenanigans.
create or replace function wb.siege_health(b wb.bigbads, o jsonb) returns jsonb language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); nwaves int := (e->>'siege_waves')::int; hw int := (e->>'herald_waves')::int; whole double precision := wb.wave_start(nwaves + 1);
        secs double precision := extract(epoch from now() - b.arrives_at); g double precision; r record; x jsonb; i int;
        bar double precision; sc double precision; size double precision; steady double precision; did double precision; extra double precision; behind double precision;
        fled double precision := 0; total double precision := 0; dealt double precision := 0; thrown double precision := 0; stood double precision := 0;
        foe double precision := 1; tower double precision := 1; crowd int := 0;
begin
  if secs < 0 then return null; end if;
  for x in select * from jsonb_array_elements(b.waves) loop
    size := (x->>'size')::float; did := (x->>'power')::float; bar := coalesce((x->>'bar')::float, size + (x->>'scared')::float);
    fled := fled + bar - size; total := total + bar; dealt := dealt + did; thrown := thrown + size; stood := stood + least(size, did);
    if did < size then
      tower := tower - case when (x->>'wave')::int > hw then 0.5 else 0.1 * (1 - did / greatest(1, size)) end;
      foe := (size - did) / greatest(1, bar);
    end if;
  end loop;
  if b.outcome is null then
    for i in b.done + 1 .. least(nwaves, wb.siege_wave(b)) loop
      g := least(1, (secs - wb.wave_start(i)) / wb.wave_len(i));
      select coalesce(sum(c.power) filter (where c.slot = 1), 0) as planned, coalesce(sum(c.power) filter (where c.slot >= 2), 0) as taps, coalesce(sum(c.scare), 0) as scare,
          count(*) filter (where c.slot = 1) as crowd into r from wb.siege_casts c where c.bigbad_id = b.id and c.wave = i;
      sc := least((e->>'siege_scare_max')::float, r.scare / greatest(1, r.crowd / coalesce((e->>'scare_crowd')::float, 1e9)));
      -- a bar not set yet (nobody has turned this wave over): the towers' own share will do for a moment
      bar := coalesce(b.bars[i], greatest(1, (e->'bar_k'->>(i - 1))::float * coalesce(b.base_size, (o->>'size')::float) * wb.wave_len(i) / whole));
      size := bar * (1 - sc);
      steady := coalesce(b.base_power, (o->>'power')::float) * wb.wave_len(i) / whole + r.planned + wb.siege_echo(b.id, i) + case when i = b.done + 1 then b.carry else 0 end;
      did := g * steady + r.taps;
      fled := fled + bar - size; total := total + bar; dealt := dealt + did; thrown := thrown + g * size; stood := stood + least(g * size, did);
      foe := greatest(0, (size - did) / bar); crowd := 0;
      if foe <= 0 and i < nwaves then
        extra := wb.bonus_rounds(did - size, bar);
        crowd := least((e#>>'{bonus,max}')::int, floor(extra)::int + 1); foe := case when extra >= (e#>>'{bonus,max}')::int then 0 else 1 - (extra - floor(extra)) end;
      end if;
      behind := greatest(0, g * size - did) / size;
      tower := tower - case when i > hw then 0.5 else 0.1 end * behind;
    end loop;
  end if;
  if b.outcome = 'rout' then foe := 0; elsif b.outcome is not null then foe := greatest(0.01, foe); end if;
  return jsonb_build_object('foe', round(foe::numeric, 3), 'tower', round((case when b.outcome = 'shenanigans' then 0 else greatest(0.01, tower) end)::numeric, 3),
    'fled', round(least(1, fled / greatest(1, total))::numeric, 3),
    'dealt', round(dealt::numeric, 1), 'thrown', round(thrown::numeric, 1), 'held', round(least(thrown, stood)::numeric, 1), 'bonus', crowd);
end $$;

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
    'health', wb.siege_health(b, null), 'bonus', r.bonus,
    'heralds', (select to_jsonb(k.heralds) from wb.bigbad_kinds k where k.key = v.kind),
    'story', case b.outcome when 'rout' then format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                            when 'standoff' then v.standoff else v.mess end)
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id cross join lateral wb.bb_words(b) v
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$function$;

CREATE OR REPLACE FUNCTION wb.drill_settled()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); f double precision := coalesce((e->'threat_after'->>new.outcome)::float, 1);
        big boolean := tg_table_name = 'bigbads';
        who uuid;
begin
  if big then who := new.drill_by; else who := new.targets[1]; end if;
  if f > 0 and not big then   -- a drill Big Bad never moved its own (wb.resolve_bigbad)
    update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float / f))) where key = 'threat';
  end if;
  update wb.chronicle set text = '(A drill) ' || wb.log_line(text), kind = 'tower', wizard_id = who
    where at = new.arrives_at and kind = case when big then 'bigbad' else 'help' end and text not like '(A drill)%';
  return new;
end $function$;

CREATE OR REPLACE FUNCTION wb.chat_sweep()
 RETURNS void
 LANGUAGE sql
AS $function$
  delete from wb.siege_chat c using wb.bigbads b where b.id = c.bigbad_id
    and now() >= b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'siege_waves')::int + 1) + 60 * (wb.cfg('econ')->>'chat_after_minutes')::int)
$function$;

CREATE OR REPLACE FUNCTION wb.chat_view(since bigint)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select case when b.id is null then
    json_build_object('open', false, 'opens_at', (select n.arrives_at - make_interval(mins => (wb.cfg('econ')->>'chat_before_minutes')::int)
                                                    from wb.bigbads n where n.outcome is null and not n.drill order by n.arrives_at limit 1))
  else json_build_object('open', true, 'bigbad', b.id,
    'closes_at', b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'siege_waves')::int + 1) + 60 * (wb.cfg('econ')->>'chat_after_minutes')::int),
    'messages', (select coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'text', m.text, 'at', m.at) order by m.id), '[]')
                 from (select * from wb.siege_chat c where c.bigbad_id = b.id and c.id > coalesce(since, 0) order by c.id desc limit (wb.cfg('econ')->>'chat_keep')::int) m))
  end
  from wb.chat_bigbad() b
$function$;

CREATE OR REPLACE FUNCTION wb.chat_bigbad()
 RETURNS wb.bigbads
 LANGUAGE sql
 STABLE
AS $function$
  select b from wb.bigbads b, lateral (select wb.cfg('econ') as e) c
  where not b.drill and now() >= b.arrives_at - make_interval(mins => (e->>'chat_before_minutes')::int)
    and now() < b.arrives_at + make_interval(secs => wb.wave_start((e->>'siege_waves')::int + 1) + 60 * (e->>'chat_after_minutes')::int)
  order by b.arrives_at limit 1
$function$;

CREATE OR REPLACE FUNCTION wb.rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'moods', jsonb_build_object('calm', (e#>>'{teacups,calm}')::float, 'fine', (e#>>'{teacups,fine}')::float, 'jittery', (e#>>'{teacups,jittery}')::float),
    'tidy_mana', (e->>'tidy_mana')::int,
    'help', e->'help_sizes',
    'waves', (e->>'siege_waves')::int, 'herald_waves', (e->>'herald_waves')::int, 'boss_bars', (e->>'siege_waves')::int - (e->>'herald_waves')::int,
    'siege_minutes', round(wb.wave_start((e->>'siege_waves')::int + 1)::numeric / 60)::int, 'boss_minutes', round(wb.wave_start((e->>'herald_waves')::int + 1)::numeric / 60)::int,
    'bonus_max', (e#>>'{bonus,max}')::int, 'bonus_odd', (e#>>'{bonus,odd_every}')::int,
    'feast_pct', round((e->>'bb_feast_pct')::numeric * 100), 'feast_hours', (e->>'bb_feast_hours')::int,
    'rally_pct', round((e->>'rally')::numeric * 100), 'rally_each_pct', round((e->>'rally_each')::numeric * 100),
    'gear', e->'gear',
    'clock', wb.cfg('clock'),
    'power', e->'power',
    -- numbers the page prints in its own words (CLAUDE.md rule 11)
    'stat_k', (e->>'stat_k')::float, 'rout_at', (e->>'rout_at')::float, 'standoff_at', (e->>'standoff_at')::float,
    'attack_warn_minutes', (e->>'attack_warn_minutes')::int, 'chat_after_minutes', (e->>'chat_after_minutes')::int,
    'floors_per_defense', (e->>'floors_per_defense')::int, 'plot_gap', (wb.cfg('plot_gap') #>> '{}')::int,
    'attack_live_minutes', round((e->>'attack_live_s')::numeric / 60)::int, 'band_max_towers', (e->>'band_max_towers')::int,
    'rally_cap', (e->>'rally_cap')::int,
    -- visit days until a floor reaches level 5 (wb.level_for)
    'level5_days', ceil(5 ^ (e->>'level_exp')::numeric - 0.5)::int)
  from (select wb.cfg('econ') e) c
$function$;

CREATE OR REPLACE FUNCTION wb.bigbad_alerts()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; v wb.bigbad_variants; k wb.bigbad_kinds; adv text; head text := E'*** EMERGENCY WIZARD BROADCAST SYSTEM ***\n';
        link text := E'\n\nhttps://wizardblades.com/play/';
begin
  for b in select * from wb.bigbads x where x.drill_by is null and not x.drill
             and (x.outcome is not null and not 'result' = any(x.alerted)
                  or x.outcome is null and x.arrives_at > now() and (not 'forecast' = any(x.alerted) or not 'hour' = any(x.alerted) and x.arrives_at <= now() + interval '1 hour'))
           for update skip locked loop
    v := wb.bb_words(b);
    select * into k from wb.bigbad_kinds where key = v.kind;
    select text into adv from wb.alert_advice order by random() limit 1;
    if b.outcome is not null then
      perform wb.send_alert('result',
        case b.outcome when 'rout' then 'ALL CLEAR: ' when 'standoff' then 'STAND DOWN (MOSTLY): ' else 'CLEAN-UP IN AISLE EVERYWHERE: ' end || v.name,
        head || case b.outcome when 'rout' then E'ALL CLEAR. The danger has passed.\n\n' || format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                                    || format(E'\n\nEvery wizard who was around gets extra Mana, Lore and Odd Things, and a victory feast: every floor works %s%% better for %s hours.', round((wb.cfg('econ')->>'bb_feast_pct')::numeric * 100), wb.cfg('econ')->>'bb_feast_hours')
                               when 'standoff' then E'STAND DOWN. Nobody won, but nobody minded much.\n\n' || v.standoff
                                    || E'\n\nEvery wizard who was around gets the usual Mana and a few Odd Things, and one floor left Untidy.'
                               else E'THE BIG BAD GOT THE BETTER OF US.\n\n' || v.mess
                                    || E'\n\nEvery wizard who was around gets a little Mana and a mess to tidy. Mops are in the cupboard.' end
             || E'\n\nCome and see the replay:' || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour', 'result'] where id = b.id;
    elsif b.arrives_at <= now() + interval '1 hour' then
      perform wb.send_alert('hour', 'ONE HOUR WARNING: ' || v.name,
        head || format(E'THIS IS NOT A DRILL. %s arrives in about an hour, on %s.\n\n%s\n\nThe siege lasts %s minutes. Its heralds turn up first, and the Big Bad itself lands %s minutes in, so there is time to put the kettle on and come running. Your plan casts its spells even if you look away, and wizards who are there can tap spells again each time they come back. The siege chat is open.\n\n%s',
                       v.name, wb.alert_time(b.arrives_at), k.hint, wb.rules()->>'siege_minutes', wb.rules()->>'boss_minutes', adv) || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour'] where id = b.id;
    else
      perform wb.send_alert('forecast', 'EMERGENCY WIZARD BROADCAST: ' || v.name || ' forecast',
        head || format(E'THIS IS NOT A DRILL. %s is forecast for %s.\n\n%s\n\n%s\n\nPledge Mana to the Ward, plan your spells, and tell your friends.',
                       v.name, wb.alert_time(b.arrives_at), k.hint, adv) || link
             || E'\n\nThis has been a test of the Emergency Wizard Broadcast System. Had this been an actual emergency, you would have been told to put the kettle on. It is an actual emergency. Put the kettle on.');
      update wb.bigbads set alerted = alerted || array['forecast'] where id = b.id;
    end if;
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION wb.bench_view(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object(
    'founder', true,
    'attacks', coalesce((select json_agg(json_build_object('id', i.id, 'foe', f.name, 'arrives_at', i.arrives_at, 'drill', i.drill) order by i.arrives_at)
                 from wb.invasions i join wb.foes f on f.key = i.foe where i.outcome is null and wid = any(i.targets)), '[]'),
    'bigbads', coalesce((select json_agg(json_build_object('id', b.id, 'name', v.name, 'arrives_at', b.arrives_at, 'drill', b.drill,
                   'wave', wb.siege_wave(b), 'waves', (wb.cfg('econ')->>'siege_waves')::int, 'herald_waves', (wb.cfg('econ')->>'herald_waves')::int) order by b.arrives_at)
                 from wb.bigbads b cross join lateral wb.bb_words(b) v where b.outcome is null and (b.drill_by is null or b.drill_by = wid)), '[]'),
    'threat', wb.cfg('threat'), 'bb_threat', wb.cfg('bb_threat'))
$function$;

CREATE OR REPLACE FUNCTION public.wb_bench(spell text, early text, act text DEFAULT 'look'::text, minutes integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); b wb.bigbads; t wb.towers; m int := least(180, greatest(0, coalesce(minutes, 0)));
        nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if w.id is null then return wb.denied(); end if;
  -- ten wrong keys an hour, per wizard and per address; a wrong key is remembered, so it
  -- answers with {error} instead of raising (raising would forget the attempt)
  if wb.hits(w.id::text, 'badbench', interval '1 hour') + wb.hits(wb.client(), 'badbench', interval '1 hour') >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    perform wb.hit(w.id::text, 'badbench', interval '1 hour'); perform wb.hit(wb.client(), 'badbench', interval '1 hour');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;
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
      update wb.bigbads set arrives_at = now() - make_interval(secs => wb.wave_start(wb.siege_wave(b) + 1)) where id = b.id;
    else
      update wb.bigbads set arrives_at = least(arrives_at, now()) - make_interval(secs => wb.wave_start(nwaves + 1) + 1) where id = b.id;
    end if;
  elsif act = 'calloff' then
    delete from wb.invasions where outcome is null and drill and w.id = any(targets);
    delete from wb.bigbads where outcome is null and drill_by = w.id;
  elsif act = 'restart' then
    perform wb.restart_tower(w.id);
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  perform wb.invasion_tick();
  return wb.bench_view(w.id);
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
  perform wb.siege_step(w.id, false);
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

CREATE OR REPLACE FUNCTION public.wb_tower(spell text, id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); wid uuid;
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  perform wb.fight_step(w.id);   -- a beaten band runs at once
  perform wb.siege_step(w.id, true);   -- waves turn on the second, and a Big Bad with no bars left goes down
  perform wb.siege_mark(w.id);   -- looking in during the siege counts as being there
  wid := coalesce(wb_tower.id, w.id);
  if not exists (select 1 from wb.towers where wizard_id = wid) then perform wb.fail('There is no tower there yet. Only a very determined weed.'); end if;
  perform wb.settle(wid);
  return wb.tower_view(wid, w.id);
end $function$;

revoke all on function wb.wave_len(int), wb.wave_start(int), wb.bigbad_powers(uuid, text), wb.plan_worth(wb.bigbads, int), wb.set_bars(bigint, int),
  wb.bonus_rounds(double precision, double precision), wb.siege_echo(bigint, int), wb.siege_start(bigint), wb.siege_turn(wb.bigbads), wb.siege_step(uuid, boolean) from public;
