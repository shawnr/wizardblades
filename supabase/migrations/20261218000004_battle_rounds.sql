-- Battles in four rounds, with a little luck (Shawn, Dec 17 2026 evening).
--   Wisdom sees it coming and puts up the Ward, Mischief sends some of the band
--   home, Might decides the clash, Mending tidies up after (Mending never changes
--   who wins). Each round is saved with the result so the replay and the results
--   card can show one beat per round.
--   Luck: every band and every Big Bad comes a little bigger or smaller than it
--   looked, rolled when it is put on the calendar and only felt when it arrives.
--   Everyone shares one outcome, but how hard it lands depends on the tower:
--   bigger towers win more and lose more (an extra mess and an extra Odd Thing per
--   10 floors).
--   The Big Bad: every stat helps a little, the main stat most. The wise read more
--   of the forecast: 5 Wisdom tells you what it fears, 10 how big it will really be.

update wb.config set value = value || '{
  "luck": 0.1,
  "bb_stat_other": 0.03,
  "per_floors": 10, "mess_max": 3, "bb_mess_max": 4,
  "fears_wisdom": 5, "omen_wisdom": 10
}'::jsonb where key = 'econ';

-- ---------------------------------------------------------------- luck
create function wb.roll_luck() returns double precision language sql volatile as $$
  select 1 + coalesce((wb.cfg('econ')->>'luck')::float, 0) * (2 * random() - 1)
$$;
alter table wb.invasions add column luck double precision default wb.roll_luck(), add column rounds jsonb;
alter table wb.bigbads add column luck double precision default wb.roll_luck(), add column rounds jsonb;
alter table wb.raids add column mess_floors int[], add column mess_hours double precision;
alter table wb.bigbad_raids add column mess_hours double precision;

-- how much harder (or softer) a result lands on a tower of this many floors
create function wb.veteran(nf int) returns int language sql stable as $$
  select floor(nf / greatest(1, (wb.cfg('econ')->>'per_floors')::float))::int
$$;

-- ---------------------------------------------------------------- an attack, round by round
create or replace function wb.resolve_invasion(iid bigint) returns wb.invasions language plpgsql as $$
declare e jsonb := wb.cfg('econ'); v wb.invasions; f wb.foes; odds jsonb; oc text; t wb.towers; w wb.wizards; tid uuid;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text; helpers text;
        d_mana double precision; d_blades double precision; d_odd double precision; d_lore double precision; messes int[]; hours double precision; nf int; pl record;
        b_luck double precision; b_size double precision; b_scared double precision; b_power double precision; b_ratio double precision; wis double precision := 0;
begin
  select * into v from wb.invasions where id = iid for update;
  if v.outcome is not null then return v; end if;
  select * into f from wb.foes where key = v.foe;
  foreach tid in array coalesce(v.targets, '{}') loop
    perform wb.settle(tid, greatest(v.arrives_at, (select settled_at from wb.towers where wizard_id = tid)));
    wis := greatest(wis, coalesce((wb.tower_stats(tid)->>'wisdom')::float, 0));
  end loop;
  odds := wb.attack_odds(v);
  b_luck := coalesce(v.luck, 1);
  b_size := (odds->>'size')::float * b_luck;
  b_scared := (odds->>'scared')::float * b_luck;
  b_power := (odds->>'power')::float;
  b_ratio := b_power / greatest(1, b_size - b_scared);
  oc := case when b_ratio >= (e->>'rout_at')::float then 'rout'
             when b_ratio >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  foreach tid in array coalesce(v.targets, '{}') loop
    select * into t from wb.towers where wizard_id = tid;
    if t.wizard_id is null then continue; end if;
    select * into w from wb.wizards where id = tid;
    select count(*) into nf from wb.floors where wizard_id = tid;
    d_mana := 0; d_odd := 0; d_lore := 0; messes := null; hours := null;
    d_blades := -t.blades * (e->'blades_used'->>oc)::float;
    if oc = 'rout' then d_odd := (e->>'rout_odd')::float + wb.veteran(nf); d_lore := (e->>'rout_lore_per_floor')::float * nf;
    elsif oc = 'standoff' then d_lore := (e->>'standoff_lore_per_floor')::float * nf;
    else
      d_mana := -t.mana * (e->>'mana_stolen')::float;
      hours := (e->>'mess_hours')::float / (1 + k * (wb.tower_stats(tid)->>'mending')::float);
      select array_agg(idx) into messes from (
        select idx from wb.floors where wizard_id = tid and idx > 0 order by random()
        limit least((e->>'mess_max')::int, 1 + wb.veteran(nf))) m;
      update wb.floors set mess = f.mark, mess_until = v.arrives_at + make_interval(secs => 3600 * hours)
      where wizard_id = tid and idx = any(coalesce(messes, '{}'));
      if messes is null then hours := null; end if;   -- nothing upstairs to mess up
    end if;
    update wb.towers set mana = mana + d_mana, blades = greatest(0, blades + d_blades), odd = odd + d_odd, lore = lore + d_lore,
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float) else tea end
    where wizard_id = tid;
    if wb.tower_defense(tid) > best then best := wb.tower_defense(tid); hero_id := tid; hero_name := w.name; end if;
    insert into wb.raids (invasion_id, wizard_id, defense, active, mana, blades, odd, lore, mess_floor, mess_floors, mess_hours)
    values (iid, tid, wb.tower_defense(tid), true, d_mana, d_blades, d_odd, d_lore, messes[1], messes, hours);
  end loop;
  -- helpers: a thank-you on a Rout, half their Mana back
  for pl in select * from wb.pledges where invasion_id = iid loop
    if oc = 'rout' then update wb.towers set odd = odd + 1, mana = mana + pl.mana * (e->>'pledge_refund')::float where wizard_id = pl.wizard_id; end if;
  end loop;
  -- the chronicle notes it only when someone came to help: that is the news
  select string_agg(z.name, ' and ' order by z.name) into helpers from wb.pledges p join wb.wizards z on z.id = p.wizard_id
    where p.invasion_id = iid and not (p.wizard_id = any(v.targets));
  if helpers is not null then
    insert into wb.chronicle (at, text, kind) values (v.arrives_at,
      format('In this year %s came against the tower of %s, and %s sent help from afar%s', f.name, coalesce(hero_name, 'a wizard'), helpers,
        case oc when 'rout' then ', and the band was put to flight.' when 'standoff' then '. Nobody won, but nobody minded.' else '. It was not enough, and there was a terrible mess.' end), 'help');
  end if;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'threat';
  update wb.invasions set size = b_size, power = b_power, scared = b_scared, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object(
      'wisdom',   jsonb_build_object('warned', round(((e->>'attack_warn_minutes')::float + (e->>'attack_warn_per_wisdom')::float * wis)::numeric), 'ward', round(v.ward::numeric, 1)),
      'mischief', jsonb_build_object('scared', round(b_scared::numeric), 'size', round(b_size::numeric)),
      'might',    jsonb_build_object('defense', round((b_power - v.ward)::numeric), 'odds', round(b_ratio::numeric, 2)),
      'luck',     round(b_luck::numeric, 3))
  where id = iid returning * into v;
  return v;
end $$;

-- ---------------------------------------------------------------- the Big Bad: every stat helps a little
create or replace function wb.bigbad_power(wid uuid, kind text) returns double precision language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); bk wb.bigbad_kinds; t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; i int; match double precision := 0;
        others double precision;
begin
  select * into bk from wb.bigbad_kinds where key = kind;
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return 0; end if;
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
  return ((e->>'bb_guard_base')::float + (e->>'bb_guard_per_floor')::float * nf + (e->>'bb_floor')::float * match)
         * (1 + (e->>'bb_stat')::float * (st->>bk.stat)::float + (e->>'bb_stat_other')::float * others);
end $$;

create or replace function wb.resolve_bigbad(bid bigint) returns wb.bigbads language plpgsql as $$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; bk wb.bigbad_kinds; odds jsonb; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text; nf int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision; hours double precision;
        b_luck double precision; b_size double precision; b_power double precision; b_ratio double precision;
begin
  select * into b from wb.bigbads where id = bid for update;
  if b.outcome is not null then return b; end if;
  select * into v from wb.bigbad_variants where key = b.variant;
  select * into bk from wb.bigbad_kinds where key = v.kind;
  for r in select wizard_id, settled_at from wb.towers loop
    perform wb.settle(r.wizard_id, greatest(b.arrives_at, r.settled_at));
  end loop;
  odds := wb.bigbad_odds(b, b.arrives_at);
  b_luck := coalesce(b.luck, 1);
  b_size := (odds->>'size')::float * b_luck;
  b_power := (odds->>'power')::float;
  b_ratio := b_power / greatest(1, b_size);
  oc := case when b_ratio >= (e->>'rout_at')::float then 'rout'
             when b_ratio >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  for r in select tw.wizard_id from wb.towers tw loop
    select * into t from wb.towers where wizard_id = r.wizard_id;
    select * into w from wb.wizards where id = r.wizard_id;
    select count(*) into nf from wb.floors where wizard_id = t.wizard_id;
    p := wb.bigbad_power(t.wizard_id, v.kind);
    if not wb.active_at(w, b.arrives_at) then
      insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active) values (bid, t.wizard_id, p, false);
      continue;
    end if;
    -- everyone who was around gets something, however it went; bigger towers get more, and lose more
    d_mana := (e->>'bb_mana_base')::float + (e->>'bb_mana_per_floor')::float * nf
      + case when oc = 'rout' then coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'pledge_refund')::float else 0 end;
    d_odd := (e->'bb_odd'->>oc)::float + wb.veteran(nf);
    messes := null; hours := null;
    if oc = 'shenanigans' then
      hours := (e->>'mess_hours')::float / (1 + k * (wb.tower_stats(t.wizard_id)->>'mending')::float);
      select array_agg(idx) into messes from (select idx from wb.floors where wizard_id = t.wizard_id and idx > 0 order by random()
        limit least((e->>'bb_mess_max')::int, (e->>'bb_messes')::int + wb.veteran(nf))) m;
      update wb.floors set mess = v.mark, mess_until = b.arrives_at + make_interval(secs => 3600 * hours)
      where wizard_id = t.wizard_id and idx = any(coalesce(messes, '{}'));
      if messes is null then hours := null; end if;
    end if;
    update wb.towers set mana = mana + d_mana, odd = odd + d_odd,
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float) else tea end
    where wizard_id = t.wizard_id;
    p := p + coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'ward_per_mana')::float;
    if p > best then best := p; hero_id := t.wizard_id; hero_name := w.name; end if;
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, mess_floors, mess_hours) values (bid, t.wizard_id, p, true, d_mana, d_odd, messes, hours);
  end loop;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'bb_threat';
  insert into wb.chronicle (at, text, kind) values (b.arrives_at,
    case oc when 'rout' then format(v.rout, coalesce(hero_name, 'Nobody in particular')) when 'standoff' then v.standoff else v.mess end, 'bigbad');
  update wb.bigbads set size = b_size, power = b_power, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object('ward', round(b.ward::numeric), 'stat', bk.stat, 'odds', round(b_ratio::numeric, 2), 'luck', round(b_luck::numeric, 3))
  where id = bid returning * into b;
  return b;
end $$;

-- ---------------------------------------------------------------- the wise read more of the forecast
create or replace function wb.bigbad_view(viewer uuid) returns json language sql stable as $$
  select json_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select wb.bigbad_odds(b, now()) as o) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis) ww
  where b.outcome is null order by b.arrives_at limit 1
$$;

-- ---------------------------------------------------------------- the replays carry each round
create or replace function wb.last_raid(wid uuid) returns json language sql stable as $$
  select json_build_object('id', v.id, 'foe', f.key, 'name', f.name, 'outcome', v.outcome, 'at', v.arrives_at,
    'mana', r.mana, 'blades', r.blades, 'odd', r.odd, 'lore', r.lore, 'mess_floor', r.mess_floor, 'active', r.active,
    'mess_floors', coalesce(r.mess_floors, case when r.mess_floor is not null then array[r.mess_floor] end),
    'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', v.rounds,
    'size', round(coalesce(v.size, 0)::numeric), 'scared', round(coalesce(v.scared, 0)::numeric), 'power', round(coalesce(v.power, 0)::numeric),
    'with', (select json_agg(z.name order by z.name) from unnest(v.targets) u join wb.wizards z on z.id = u where u <> wid),
    'helpers', (select json_agg(z.name order by z.name) from wb.pledges p join wb.wizards z on z.id = p.wizard_id
                where p.invasion_id = v.id and not (p.wizard_id = any(coalesce(v.targets, '{}')))),
    'hero', (select name from wb.wizards where id = v.hero),
    'story', case v.outcome when 'rout' then format(f.rout, coalesce((select name from wb.wizards where id = v.hero), 'Somebody'))
                            when 'standoff' then f.standoff else f.mess end)
  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes f on f.key = v.foe
  where r.wizard_id = wid order by v.arrives_at desc limit 1
$$;

create or replace function wb.last_bigbad(wid uuid) returns json language sql stable as $$
  select json_build_object('id', b.id, 'name', v.name, 'kind', v.kind, 'outcome', b.outcome, 'at', b.arrives_at, 'active', r.active,
    'mana', r.mana, 'odd', r.odd, 'mess_floors', r.mess_floors, 'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', b.rounds,
    'hero', (select name from wb.wizards where id = b.hero),
    'size', round(coalesce(b.size, 0)::numeric), 'power', round(coalesce(b.power, 0)::numeric),
    'story', case b.outcome when 'rout' then format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                            when 'standoff' then v.standoff else v.mess end)
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id join wb.bigbad_variants v on v.key = b.variant
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$$;

revoke all on function wb.roll_luck(), wb.veteran(int) from public, anon, authenticated;
