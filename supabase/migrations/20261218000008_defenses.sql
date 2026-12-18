-- Tower defenses (Shawn, Dec 17 2026, "How battles are decided" draft 3).
--   Built onto the tower, not cast: they act on their own in every attack, each in
--   its round (Might, Wisdom, Mischief, Mending), and every one helps a little
--   against the Big Bad. A tower has one slot per 5 floors. Each defense is found
--   through floors: kinds you have, sometimes at a level, sometimes several kinds
--   at once. It grows with the floors that found it (2% a level). Mending defenses
--   soften the mess; they never change who wins.

update wb.config set value = value || '{"defense_lore": 40, "defense_lore_growth": 3, "floors_per_defense": 5, "bb_per_defense": 0.03}'::jsonb where key = 'econ';

create table wb.defense_kinds (
  key text primary key, ord int not null, name text not null,
  round text not null check (round in ('might', 'wisdom', 'mischief', 'mending')),
  does text not null,
  kinds text[] not null default '{}',   -- floors it needs (a kind twice = two of them)
  min_level int not null default 1,     -- ...each at least this level
  distinct_kinds int not null default 0,-- or this many different kinds at min_level
  effect text not null, amount double precision not null
);
alter table wb.defense_kinds enable row level security;
insert into wb.defense_kinds (key, ord, name, round, does, kinds, min_level, distinct_kinds, effect, amount) values
  ('bucket',        1, 'Bucket Over the Door',    'might',    'Classic. Works every time.',                                   '{workshop}',            1,  0, 'guard_flat', 10),
  ('goose_moat',    2, 'Goose Moat',              'mischief', 'Geese honk at anyone in a hurry, and a few go home.',          '{garden,menagerie}',    1,  0, 'scare',      0.05),
  ('owls',          3, 'Lookout Owls',            'wisdom',   'The owls put up a Ward of their own before anyone is awake.', '{observatory,menagerie}', 1, 0, 'home_ward',  15),
  ('gargoyles',     4, 'Grumpy Gargoyles',        'might',    'They glare, mutter, and occasionally drop a pebble.',         '{armory,rooftop}',      1,  0, 'guard_pct',  0.15),
  ('bramble',       5, 'Bramble Hedge',           'might',    'Slows the band down so the Blades land twice.',               '{garden}',              5,  0, 'blade_pct',  0.5),
  ('pillow_fort',   6, 'Pillow Fort',             'mending',  'Half as much Tea spilled when things go wrong.',              '{dormitory}',           5,  0, 'tea_save',   0.5),
  ('mirror_porch',  7, 'Mirror Porch',            'mischief', 'The band meets itself and gets embarrassed.',                 '{mirrors}',             10, 0, 'scare',      0.08),
  ('weathervane',   8, 'Weathervane Cannon',      'might',    'Fires a stiff breeze.',                                       '{rooftop,workshop}',    10, 0, 'guard_flat', 25),
  ('hush_field',    9, 'Hush Field',              'wisdom',   'The Library''s "Shh" makes the Ward count double.',           '{library,scriptorium}', 10, 0, 'ward_pct',   1.0),
  ('soup_ladle',   10, 'Soup Ladle Battlements',  'mending',  'Messes clear in half the time.',                              '{kitchen,bathhouse}',   15, 0, 'mess_cut',   0.5),
  ('choir_loft',   11, 'Choir Loft',              'mischief', 'Rehearsal. Nobody wants to stay for rehearsal.',              '{music,belfry}',        15, 0, 'scare',      0.06),
  ('polite_dragon',12, 'The Polite Dragon',       'might',    'Asks the band to leave. They do.',                            '{}',                    25, 4, 'guard_pct',  0.4);

create table wb.defenses (
  wizard_id uuid not null references wb.towers(wizard_id) on delete cascade,
  key text not null references wb.defense_kinds(key),
  built_at timestamptz not null default now(),
  primary key (wizard_id, key)
);
alter table wb.defenses enable row level security;

-- the level a defense works at: the weakest of the floors it needs (0 = not found yet)
create function wb.defense_level(wid uuid, dk wb.defense_kinds) returns int language plpgsql stable as $$
declare lv int := 1000000; k text; m int; got int;
begin
  for k, m in select x, count(*)::int from unnest(dk.kinds) x group by x loop
    -- the m-th best floor of this kind
    select l into got from (select wb.floor_level(wid, f.built_at) as l from wb.floors f where f.wizard_id = wid and f.kind = k order by 1 desc offset m - 1 limit 1) s;
    if got is null or got < dk.min_level then return 0; end if;
    lv := least(lv, got);
  end loop;
  if dk.distinct_kinds > 0 then
    -- the n-th best kind, each kind at its best floor
    select l into got from (select max(wb.floor_level(wid, f.built_at)) as l from wb.floors f where f.wizard_id = wid and f.kind <> 'hearth' group by f.kind order by 1 desc offset dk.distinct_kinds - 1 limit 1) s;
    if got is null or got < dk.min_level then return 0; end if;
    lv := least(lv, got);
  end if;
  return case when lv = 1000000 then 1 else lv end;
end $$;

-- the sum of one effect over a tower's built defenses, each grown by its level ('count': how many, by strength)
create function wb.def_sum(wid uuid, eff text) returns double precision language sql stable as $$
  select coalesce(sum(case when eff = 'count' then 1 else dk.amount end * (1 + (wb.cfg('econ')->>'level_bonus')::float * (greatest(1, wb.defense_level(wid, dk)) - 1))), 0)
  from wb.defenses d join wb.defense_kinds dk on dk.key = d.key
  where d.wizard_id = wid and (eff = 'count' or dk.effect = eff)
$$;

create function wb.defense_slots(nf int) returns int language sql stable as $$
  select (nf / (wb.cfg('econ')->>'floors_per_defense')::int)::int
$$;
create function wb.defense_cost(wid uuid) returns int language sql stable as $$
  select round((wb.cfg('econ')->>'defense_lore')::float * (wb.cfg('econ')->>'defense_lore_growth')::float ^ (select count(*) from wb.defenses where wizard_id = wid))::int
$$;
-- what a tower could build, has built, and what it would take to find the rest
create function wb.defenses_view(wid uuid) returns json language sql stable as $$
  select coalesce(json_agg(json_build_object('key', dk.key, 'name', dk.name, 'round', dk.round, 'does', dk.does,
    'kinds', dk.kinds, 'min_level', dk.min_level, 'distinct', dk.distinct_kinds,
    'level', wb.defense_level(wid, dk), 'built', exists (select 1 from wb.defenses d where d.wizard_id = wid and d.key = dk.key)) order by dk.ord), '[]')
  from wb.defense_kinds dk
$$;

-- build a defense, or take one down to free its slot (no Lore back)
create function public.wb_defend(spell text, key text, remove boolean default false) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); t wb.towers; dk wb.defense_kinds; nf int; cost int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into dk from wb.defense_kinds d where d.key = wb_defend.key;
  if dk.key is null then perform wb.fail('Nobody here knows how to build that.'); end if;
  if remove then
    delete from wb.defenses d where d.wizard_id = w.id and d.key = dk.key;
    return wb.tower_view(w.id, w.id);
  end if;
  if exists (select 1 from wb.defenses d where d.wizard_id = w.id and d.key = dk.key) then perform wb.fail(format('You already have %s.', dk.name)); end if;
  if wb.defense_level(w.id, dk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', dk.name)); end if;
  select count(*) into nf from wb.floors f where f.wizard_id = w.id;
  if (select count(*) from wb.defenses d where d.wizard_id = w.id) >= wb.defense_slots(nf) then
    perform wb.fail(format('No room for another defense. Every %s floors make room for one.', (wb.cfg('econ')->>'floors_per_defense'))); end if;
  cost := wb.defense_cost(w.id);
  if t.lore < cost then perform wb.fail(format('%s takes %s Lore.', dk.name, cost)); end if;
  update wb.towers set lore = lore - cost where wizard_id = w.id;
  insert into wb.defenses (wizard_id, key) values (w.id, dk.key);
  insert into wb.chronicle (text, kind) values (format('In this year %s set up %s at their tower.', w.name, dk.name), 'tower');
  return wb.tower_view(w.id, w.id);
end $$;

CREATE OR REPLACE FUNCTION wb.tower_defense(wid uuid)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; k double precision := (e->>'stat_k')::float;
        nf int; armory double precision := 0; i int; aff text; mig double precision;
begin
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return 0; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid); aff := wb.affinity(w.look->>'school'); mig := 1 + k * (st->>'might')::float;
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = 'armory' then armory := armory + (r->'staff'->>(i - 1))::float * (case when aff = 'armory' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  -- tower defenses: a bucket, a hedge, some gargoyles...
  return (((e->>'guard_base')::float + (e->>'guard_per_floor')::float * nf + wb.def_sum(wid, 'guard_flat')) * mig
    + (e->>'blade_guard')::float * sqrt(greatest(0, t.blades)) * mig * (1 + (e->>'armory_guard')::float * armory)
      * (1 + 0.1 * coalesce((t.levels->>'whetstones')::int, 0)) * (1 + wb.def_sum(wid, 'blade_pct')))
    * (1 + wb.def_sum(wid, 'guard_pct'));
end $function$;

CREATE OR REPLACE FUNCTION wb.tower_scare(wid uuid)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); st jsonb := wb.tower_stats(wid); t wb.towers; w wb.wizards; kinds text[]; named int; r jsonb; mirrors double precision := 0; i int;
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'mirrors' then mirrors := mirrors + (r->'staff'->>(i - 1))::float; end if;
  end loop;
  return (e->>'scare_per_mischief')::float * (st->>'mischief')::float + (e->>'scare_per_mirror')::float * mirrors + wb.def_sum(wid, 'scare');
end $function$;

CREATE OR REPLACE FUNCTION wb.attack_odds(v wb.invasions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); size double precision := 0; power double precision := 0; scare double precision := 0; tid uuid; nf int; hush double precision := 0; home double precision := 0;
begin
  foreach tid in array coalesce(v.targets, '{}') loop
    select count(*) into nf from wb.floors where wizard_id = tid;
    size := size + (e->>'foe_base')::float + (e->>'foe_per_floor')::float * nf;
    power := power + wb.tower_defense(tid);
    scare := scare + wb.tower_scare(tid);
    hush := greatest(hush, wb.def_sum(tid, 'ward_pct'));   -- a Hush Field makes the Ward count for more
    home := home + wb.def_sum(tid, 'home_ward');            -- Lookout Owls put up a Ward of their own
  end loop;
  power := power + (v.ward + home) * (1 + hush);
  size := greatest(size, 1) * (wb.cfg('threat') #>> '{}')::float;
  scare := least((e->>'scare_max')::float, scare);
  return jsonb_build_object('size', size, 'scared', size * scare, 'power', power, 'ratio', power / greatest(1, size * (1 - scare)));
end $function$;


CREATE OR REPLACE FUNCTION wb.resolve_invasion(iid bigint)
 RETURNS wb.invasions
 LANGUAGE plpgsql
AS $function$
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
      hours := (e->>'mess_hours')::float / (1 + k * (wb.tower_stats(tid)->>'mending')::float) * (1 - least(0.8, wb.def_sum(tid, 'mess_cut')));
      select array_agg(idx) into messes from (
        select idx from wb.floors where wizard_id = tid and idx > 0 order by random()
        limit least((e->>'mess_max')::int, 1 + wb.veteran(nf))) m;
      update wb.floors set mess = f.mark, mess_until = v.arrives_at + make_interval(secs => 3600 * hours)
      where wizard_id = tid and idx = any(coalesce(messes, '{}'));
      if messes is null then hours := null; end if;   -- nothing upstairs to mess up
    end if;
    update wb.towers set mana = mana + d_mana, blades = greatest(0, blades + d_blades), odd = odd + d_odd, lore = lore + d_lore,
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(tid, 'tea_save')))) else tea end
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
      'luck',     round(b_luck::numeric, 3),
      'defenses', (select coalesce(jsonb_agg(jsonb_build_object('name', dk.name, 'round', dk.round, 'tower', z.name) order by dk.ord), '[]')
                   from wb.defenses df join wb.defense_kinds dk on dk.key = df.key join wb.wizards z on z.id = df.wizard_id
                   where df.wizard_id = any(coalesce(v.targets, '{}'))))
  where id = iid returning * into v;
  return v;
end $function$;

CREATE OR REPLACE FUNCTION wb.resolve_bigbad(bid bigint)
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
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
      hours := (e->>'mess_hours')::float / (1 + k * (wb.tower_stats(t.wizard_id)->>'mending')::float) * (1 - least(0.8, wb.def_sum(t.wizard_id, 'mess_cut')));
      select array_agg(idx) into messes from (select idx from wb.floors where wizard_id = t.wizard_id and idx > 0 order by random()
        limit least((e->>'bb_mess_max')::int, (e->>'bb_messes')::int + wb.veteran(nf))) m;
      update wb.floors set mess = v.mark, mess_until = b.arrives_at + make_interval(secs => 3600 * hours)
      where wizard_id = t.wizard_id and idx = any(coalesce(messes, '{}'));
      if messes is null then hours := null; end if;
    end if;
    update wb.towers set mana = mana + d_mana, odd = odd + d_odd,
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(t.wizard_id, 'tea_save')))) else tea end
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
end $function$;

CREATE OR REPLACE FUNCTION wb.bigbad_power(wid uuid, kind text)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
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
         * (1 + (e->>'bb_stat')::float * (st->>bk.stat)::float + (e->>'bb_stat_other')::float * others)
         * (1 + (e->>'bb_per_defense')::float * wb.def_sum(wid, 'count'));   -- every defense helps a little against the Big Bad
end $function$;

CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int;
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  return (jsonb_build_object(
    'id', wid, 'name', w.name, 'title', w.title, 'look', w.look, 'you', wid = viewer, 'stats', st,
    'affinity', wb.affinity(w.look->>'school'),
    'at', t.settled_at,
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'level', wb.floor_level(wid, f.built_at), 'days', wb.floor_days(wid, f.built_at),
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk) order by a.id), '[]') from wb.apprentices a where a.wizard_id = wid),
    'building', t.building, 'floor_cost', wb.floor_cost(nf), 'kind_growth', (e->>'same_kind_growth')::float,
    'conjuring', t.conjuring, 'conjure_at', (e->>'conjure_at')::int,
    'builders', nf >= (e->>'builders_after')::int, 'builders_after', (e->>'builders_after')::int,
    'foreman', t.foreman, 'foreman_lore', (e->>'foreman_lore')::int,
    'heart', t.foreman or 'hall' = any(kinds), 'heart_lore', (e->>'heart_lore')::int,
    'next_floor', wb.next_floor(kinds, w.look->>'school'),
    'unlocks', e->'unlock',
    'queue', to_json(t.queue), 'queue_slots', wb.queue_slots(t.clipboard), 'clipboard', t.clipboard,
    'clipboard_lore', case when t.clipboard < jsonb_array_length(e->'clipboard_lore') then (e->'clipboard_lore'->>t.clipboard)::int end,
    'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at
  ) || jsonb_build_object(
    'x', t.x, 'y', t.y,
    'defenses', wb.defenses_view(wid), 'defense_slots', wb.defense_slots(nf), 'defense_lore', wb.defense_cost(wid),
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ))::json;
end $function$;

revoke all on function wb.defense_level(uuid, wb.defense_kinds), wb.def_sum(uuid, text), wb.defense_slots(int), wb.defense_cost(uuid), wb.defenses_view(uuid)
  from public, anon, authenticated;
revoke all on function public.wb_defend(text, text, boolean) from public, anon, authenticated;
grant execute on function public.wb_defend(text, text, boolean) to anon;
