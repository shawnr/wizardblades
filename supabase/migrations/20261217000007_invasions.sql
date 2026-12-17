-- Drop 2: invasions.
-- Every 8 hours or so a wave of invaders comes against all the towers at once.
-- The wave is sized from the towers whose wizards were around in the last three
-- days. Every tower defends: its floors, its Blades (Might and the Armory make
-- them count for more) and Hall of Mirrors decoys. Wizards who are away defend at
-- 30%. Anyone can pledge Mana into the shared Ward once the wave is in sight (two
-- hours ahead, or as soon as it is scheduled for towers with an Observatory or a
-- Bell Tower).
-- Outcomes: Rout (the towers win: Odd Things and Lore), Standoff (a little Lore),
-- Shenanigans (the invaders win: some Mana and Blades go missing, the Tea is
-- spilled and a floor is left in a mess for a day). Towers are never lost, the
-- ground floor is never messed up, and absent wizards neither win nor lose.
-- The invaders learn: after a Rout the next wave is 20% bigger, after Shenanigans
-- 15% smaller. Nothing runs on a timer: the next wave is scheduled and the last
-- one settled whenever anyone looks at a tower.

update wb.config set value = value || '{
  "invasion_every_hours": 8, "invasion_warn_hours": 2, "invasion_jitter": 0.25,
  "foe_base": 10, "foe_per_floor": 4,
  "guard_base": 10, "guard_per_floor": 3, "blade_guard": 6, "armory_guard": 0.02, "decoy": 0.4,
  "absent_share": 0.3, "ward_per_mana": 0.1,
  "rout_at": 1.25, "standoff_at": 0.8,
  "threat_after": {"rout": 1.2, "standoff": 1.05, "shenanigans": 0.85},
  "rout_odd": 1, "rout_lore_per_floor": 5, "standoff_lore_per_floor": 2, "pledge_refund": 0.5,
  "blades_used": {"rout": 0.1, "standoff": 0.1, "shenanigans": 0.2},
  "mana_stolen": 0.1, "tea_spilled": 0.3, "mess_hours": 24
}'::jsonb where key = 'econ';
insert into wb.config (key, value) values ('threat', '1.0') on conflict (key) do nothing;

-- ---------------------------------------------------------------- who invades
create table wb.foes (
  key text primary key,
  name text not null,      -- as it appears in a sentence: "The Damp"
  rout text not null,      -- chronicle lines; %s is the bravest defender
  standoff text not null,
  mess text not null,
  mark text not null       -- what they leave behind on a floor
);
alter table wb.foes enable row level security;
insert into wb.foes (key, name, rout, standoff, mess, mark) values
  ('damp', 'The Damp',
   'In this year the Damp came against the towers and was driven off with towels and great cheer. %s fought most bravely, and was only a little soggy.',
   'In this year the Damp sat upon the towers for an afternoon and then went home. Many socks were lost.',
   'In this year the Damp came upon the towers and all was made slightly soggy. The Tea went cold, and the apprentices wept into it.',
   'puddle'),
  ('auditors', 'The Goblin Auditors',
   'In this year the Goblin Auditors came to inspect the towers, and %s produced a receipt for everything, even the moon. The goblins fled in confusion.',
   'In this year the Goblin Auditors inspected the towers and found the books to be "mostly fine". Nobody knows what that means.',
   'In this year the Goblin Auditors came upon the towers and confiscated all that was unreceipted, which was most things. They stamped the walls on their way out.',
   'stamp'),
  ('knights', 'The Knights of Mild Inconvenience',
   'In this year the Knights of Mild Inconvenience came to block the doorways, but %s simply used the windows. The knights were mildly inconvenienced and left.',
   'In this year the Knights of Mild Inconvenience stood in the doorways all day and would not say why. In the evening they went home for supper.',
   'In this year the Knights of Mild Inconvenience came upon the towers and stood in every doorway, so that no one could fetch the Tea. They left traffic cones behind.',
   'cones'),
  ('dragon', 'A Dragon With A Poem',
   'In this year a dragon came wishing for notes on its epic poem, and %s gave such kind and useful notes that it flew home to revise. All 400 verses.',
   'In this year a dragon read its epic poem aloud to the towers. It took until dawn. The apprentices clapped politely.',
   'In this year a dragon came upon the towers and read its epic poem, and in the excitement scattered its pages through every hall. The apprentices are still finding verses.',
   'scrolls'),
  ('weeds', 'The Weeds of Unusual Size',
   'In this year the Weeds of Unusual Size came marching on the towers, and %s turned them into a very large salad.',
   'In this year the Weeds of Unusual Size grew right up to the towers and stopped, very proud of themselves.',
   'In this year the Weeds of Unusual Size came upon the towers and grew in through the windows. They are very proud of it.',
   'weeds'),
  ('choir', 'The Off-Key Choir',
   'In this year the Off-Key Choir came to serenade the towers, and %s taught them the right notes. They wept, and sang beautifully, and went away.',
   'In this year the Off-Key Choir sang at the towers for many hours. It was harmless, deafening and extremely sincere.',
   'In this year the Off-Key Choir came upon the towers and sang so sincerely that the Tea curdled. Sheet music was left in every room.',
   'notes'),
  ('rivals', 'A Rival Guild',
   'In this year a rival guild of wizards came to show off, and %s showed off harder. The rivals went home to practise.',
   'In this year a rival guild of wizards came to duel the towers. Both sides agreed that they had won.',
   'In this year a rival guild of wizards came upon the towers and drew rude moustaches on the portraits. They are, frankly, worse at magic, but very good at moustaches.',
   'graffiti'),
  ('geese', 'A Gaggle of Geese',
   'In this year a great gaggle of geese came honking at the towers, and %s honked back louder. The geese were impressed and left.',
   'In this year a gaggle of geese circled the towers all afternoon, honking. Nobody was brave enough to go outside.',
   'In this year a gaggle of geese came upon the towers and one of them would not leave. It has taken up residence and it has opinions.',
   'goose');

-- ---------------------------------------------------------------- waves, pledges and what happened to each tower
create table wb.invasions (
  id bigint generated always as identity primary key,
  foe text not null references wb.foes(key),
  warned_at timestamptz not null,
  arrives_at timestamptz not null,
  ward double precision not null default 0,   -- from pledges
  size double precision,
  power double precision,
  outcome text check (outcome in ('rout', 'standoff', 'shenanigans')),
  hero uuid references wb.wizards(id) on delete set null,
  resolved_at timestamptz
);
create index on wb.invasions (arrives_at) where outcome is null;
alter table wb.invasions enable row level security;

create table wb.pledges (
  invasion_id bigint not null references wb.invasions(id) on delete cascade,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  mana double precision not null default 0,
  primary key (invasion_id, wizard_id)
);
alter table wb.pledges enable row level security;

create table wb.raids (
  invasion_id bigint not null references wb.invasions(id) on delete cascade,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  defense double precision not null,
  active boolean not null,
  mana double precision not null default 0,     -- + refunded, - stolen
  blades double precision not null default 0,
  odd double precision not null default 0,
  lore double precision not null default 0,
  mess_floor int,
  primary key (invasion_id, wizard_id)
);
alter table wb.raids enable row level security;

alter table wb.floors add column mess text, add column mess_until timestamptz;

-- ---------------------------------------------------------------- the numbers
-- how hard one tower fights right now
create function wb.tower_defense(wid uuid) returns double precision language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; k double precision := (e->>'stat_k')::float;
        nf int; armory double precision := 0; mirrors double precision := 0; i int; aff text;
begin
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return 0; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.stats(w.look); aff := wb.affinity(w.look->>'school');
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = 'armory' then armory := armory + (r->'staff'->>(i - 1))::float * (case when aff = 'armory' then (e->>'affinity')::float else 1 end); end if;
    if kinds[i] = 'mirrors' then mirrors := mirrors + (r->'staff'->>(i - 1))::float * (case when aff = 'mirrors' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  return (e->>'guard_base')::float + (e->>'guard_per_floor')::float * nf
    + (e->>'blade_guard')::float * sqrt(greatest(0, t.blades)) * (1 + k * (st->>'might')::float) * (1 + (e->>'armory_guard')::float * armory)
    + (e->>'decoy')::float * mirrors * (1 + k * (st->>'mischief')::float);
end $$;

-- a tower sees the wave coming early if it has an Observatory or a Bell Tower
create function wb.spotter(wid uuid) returns boolean language sql stable as $$
  select exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('observatory', 'belfry'))
$$;

-- wizards seen in the three days before a moment
create function wb.active_at(w wb.wizards, at timestamptz) returns boolean language sql stable as $$
  select w.last_seen > at - interval '3 days'
$$;

-- the size a wave would be, and the towers' strength against it, at a moment
create function wb.invasion_odds(at timestamptz, ward double precision) returns jsonb language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); size double precision := 0; power double precision := ward; r record; d double precision;
begin
  for r in select t.wizard_id, wb.active_at(w, at) as active, (select count(*) from wb.floors f where f.wizard_id = t.wizard_id) as nf
           from wb.towers t join wb.wizards w on w.id = t.wizard_id loop
    d := wb.tower_defense(r.wizard_id);
    if r.active then
      size := size + (e->>'foe_base')::float + (e->>'foe_per_floor')::float * r.nf; power := power + d;
    else power := power + d * (e->>'absent_share')::float; end if;
  end loop;
  size := greatest(size, (e->>'foe_base')::float + (e->>'foe_per_floor')::float) * (wb.cfg('threat') #>> '{}')::float;
  return jsonb_build_object('size', size, 'power', power, 'ratio', power / size);
end $$;

-- put the next wave on the calendar
create function wb.schedule_invasion(after timestamptz) returns wb.invasions language plpgsql as $$
declare e jsonb := wb.cfg('econ'); v wb.invasions; last_foe text; arrive timestamptz;
begin
  select foe into last_foe from wb.invasions order by arrives_at desc limit 1;
  arrive := after + make_interval(secs => 3600 * (e->>'invasion_every_hours')::float * (1 + (e->>'invasion_jitter')::float * (2*random() - 1)));
  insert into wb.invasions (foe, warned_at, arrives_at)
  values ((select key from wb.foes where key is distinct from last_foe order by random() limit 1),
          arrive - make_interval(secs => 3600 * (e->>'invasion_warn_hours')::float), arrive)
  returning * into v;
  return v;
end $$;

-- the wave arrives: who won, and what happened to each tower
create function wb.resolve_invasion(iid bigint) returns wb.invasions language plpgsql as $$
declare e jsonb := wb.cfg('econ'); v wb.invasions; f wb.foes; odds jsonb; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text;
        pledged double precision; d_mana double precision; d_blades double precision; d_odd double precision; d_lore double precision;
        mess_idx int; nf int; line text;
begin
  select * into v from wb.invasions where id = iid for update;
  if v.outcome is not null then return v; end if;
  select * into f from wb.foes where key = v.foe;
  -- bring every tower up to the moment the wave arrived
  for r in select wizard_id, settled_at from wb.towers loop
    perform wb.settle(r.wizard_id, greatest(v.arrives_at, r.settled_at));
  end loop;
  odds := wb.invasion_odds(v.arrives_at, v.ward);
  oc := case when (odds->>'ratio')::float >= (e->>'rout_at')::float then 'rout'
                  when (odds->>'ratio')::float >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  for r in select tw.wizard_id from wb.towers tw loop
    select * into t from wb.towers where wizard_id = r.wizard_id;
    select * into w from wb.wizards where id = r.wizard_id;
    select count(*) into nf from wb.floors where wizard_id = t.wizard_id;
    pledged := coalesce((select p.mana from wb.pledges p where p.invasion_id = iid and p.wizard_id = t.wizard_id), 0);
    d_mana := 0; d_blades := 0; d_odd := 0; d_lore := 0; mess_idx := null;
    if wb.active_at(w, v.arrives_at) then
      d_blades := -t.blades * (e->'blades_used'->>oc)::float;
      if oc = 'rout' then
        d_odd := (e->>'rout_odd')::float + case when pledged > 0 then 1 else 0 end;
        d_lore := (e->>'rout_lore_per_floor')::float * nf;
        d_mana := pledged * (e->>'pledge_refund')::float;
      elsif oc = 'standoff' then
        d_lore := (e->>'standoff_lore_per_floor')::float * nf;
      else
        d_mana := -t.mana * (e->>'mana_stolen')::float;
        -- a floor other than the ground floor is left in a mess; Mending tidies faster
        select idx into mess_idx from wb.floors where wizard_id = t.wizard_id and idx > 0 order by random() limit 1;
        if mess_idx is not null then
          update wb.floors set mess = f.mark,
            mess_until = v.arrives_at + make_interval(secs => 3600 * (e->>'mess_hours')::float / (1 + k * (wb.stats(w.look)->>'mending')::float))
          where wizard_id = t.wizard_id and idx = mess_idx;
        end if;
      end if;
      update wb.towers set mana = mana + d_mana, blades = greatest(0, blades + d_blades), odd = odd + d_odd, lore = lore + d_lore,
        tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float) else tea end
      where wizard_id = t.wizard_id;
      if wb.tower_defense(t.wizard_id) + pledged * (e->>'ward_per_mana')::float > best then
        best := wb.tower_defense(t.wizard_id) + pledged * (e->>'ward_per_mana')::float; hero_id := t.wizard_id; hero_name := w.name;
      end if;
    end if;
    insert into wb.raids (invasion_id, wizard_id, defense, active, mana, blades, odd, lore, mess_floor)
    values (iid, t.wizard_id, wb.tower_defense(t.wizard_id), wb.active_at(w, v.arrives_at), d_mana, d_blades, d_odd, d_lore, mess_idx);
  end loop;
  -- the invaders learn
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'threat';
  line := case oc when 'rout' then format(f.rout, coalesce(hero_name, 'Nobody in particular'))
                       when 'standoff' then f.standoff else f.mess end;
  insert into wb.chronicle (at, text, kind) values (v.arrives_at, line, 'invasion');
  update wb.invasions set size = (odds->>'size')::float, power = (odds->>'power')::float, outcome = oc,
    hero = hero_id, resolved_at = now() where id = iid returning * into v;
  return v;
end $$;

-- settle a wave that has arrived and make sure the next one is on the calendar
create function wb.invasion_tick() returns void language plpgsql as $$
declare v wb.invasions;
begin
  if not wb.towers_open() then return; end if;
  perform pg_advisory_xact_lock(4242);   -- one tick at a time
  select * into v from wb.invasions where outcome is null order by arrives_at limit 1;
  if v.id is not null and v.arrives_at <= now() then
    perform wb.resolve_invasion(v.id);
    perform wb.schedule_invasion(now());
  elsif v.id is null then
    perform wb.schedule_invasion(now());
  end if;
end $$;

-- what a tower shows about the coming wave
create function wb.invasion_view(wid uuid, viewer uuid) returns json language plpgsql stable as $$
declare v wb.invasions; f wb.foes; seen boolean; odds jsonb;
begin
  select * into v from wb.invasions where outcome is null order by arrives_at limit 1;
  if v.id is null then return null; end if;
  seen := now() >= v.warned_at or wb.spotter(wid);
  if not seen then return json_build_object('seen', false, 'defense', round(wb.tower_defense(wid)::numeric)); end if;
  select * into f from wb.foes where key = v.foe;
  odds := wb.invasion_odds(v.arrives_at, v.ward);
  return json_build_object('seen', true, 'early', now() < v.warned_at, 'foe', f.key, 'name', f.name,
    'warned_at', v.warned_at, 'arrives_at', v.arrives_at, 'ward', v.ward,
    'size', round((odds->>'size')::numeric), 'power', round((odds->>'power')::numeric), 'ratio', odds->'ratio',
    'defense', round(wb.tower_defense(wid)::numeric),
    'pledged', coalesce((select p.mana from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer), 0),
    'ward_per_mana', (wb.cfg('econ')->>'ward_per_mana')::float);
end $$;

-- what the last wave did to this tower
create function wb.last_raid(wid uuid) returns json language sql stable as $$
  select json_build_object('foe', f.key, 'name', f.name, 'outcome', v.outcome, 'at', v.arrives_at,
    'mana', r.mana, 'blades', r.blades, 'odd', r.odd, 'lore', r.lore, 'mess_floor', r.mess_floor, 'active', r.active,
    'hero', (select name from wb.wizards where id = v.hero))
  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes f on f.key = v.foe
  where r.wizard_id = wid order by v.arrives_at desc limit 1
$$;

revoke all on function wb.tower_defense(uuid), wb.spotter(uuid), wb.active_at(wb.wizards, timestamptz), wb.invasion_odds(timestamptz, double precision),
  wb.schedule_invasion(timestamptz), wb.resolve_invasion(bigint), wb.invasion_tick(), wb.invasion_view(uuid, uuid), wb.last_raid(uuid)
  from public, anon, authenticated;

-- the first wave: the morning of Dec 17, 2026 (11 AM Pacific), or three hours after this runs if that has passed
insert into wb.invasions (foe, warned_at, arrives_at)
select 'geese', a - interval '2 hours', a from (select greatest(timestamptz '2026-12-17 19:00:00+00', now() + interval '3 hours') as a) s;

create or replace function wb.tower_view(wid uuid, viewer uuid) returns json language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int;
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.stats(w.look);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  return json_build_object(
    'id', wid, 'name', w.name, 'title', w.title, 'look', w.look, 'you', wid = viewer, 'stats', st,
    'affinity', wb.affinity(w.look->>'school'),
    'at', t.settled_at,
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'invasion', wb.invasion_view(wid, viewer), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('name', a.name, 'quirk', a.quirk) order by a.id), '[]') from wb.apprentices a where a.wizard_id = wid),
    'building', t.building, 'floor_cost', wb.floor_cost(nf),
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
  );
end $$;

create or replace function public.wb_tower(spell text, id uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); wid uuid;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  perform wb.invasion_tick();
  wid := coalesce(wb_tower.id, w.id);
  if not exists (select 1 from wb.towers where wizard_id = wid) then perform wb.fail('There is no tower there yet. Only a very determined weed.'); end if;
  perform wb.settle(wid);
  return wb.tower_view(wid, w.id);
end $$;

create or replace function public.wb_act(spell text, act text, n int default 1, kind text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; v wb.invasions; st jsonb; nf int; named int; most int; k double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  st := wb.stats(w.look); k := (e->>'stat_k')::float;
  select count(*) into nf from wb.floors where wizard_id = w.id;
  select count(*) into named from wb.apprentices where wizard_id = w.id;
  if act in ('conjure', 'stone') then
    -- clicks arrive in batches; no more than a few a second since the last batch
    most := least(120, greatest(1, ceil(extract(epoch from (now() - t.click_at)) * (e->>'clicks_per_sec')::float)::int));
    n := least(greatest(coalesce(n, 1), 1), most);
    if act = 'conjure' then
      if t.minions >= wb.beds(nf) then perform wb.fail('Every nook is full of minions. Build another floor first.'); end if;
      update wb.towers set minions = least(wb.beds(nf), minions + n * (e->>'click_minions')::float * (1 + k * (st->>'wisdom')::float)), click_at = now() where wizard_id = w.id;
    else
      if t.building is null then perform wb.fail('Nothing is being built. Start a floor first.'); end if;
      update wb.towers set building = jsonb_set(building, '{done}', to_jsonb(least((building->>'need')::float,
          (building->>'done')::float + n * (e->>'click_stones')::float * (1 + k * (st->>'might')::float)))), click_at = now()
        where wizard_id = w.id;
    end if;
    perform wb.settle(w.id);   -- finishes a floor if that was the last stone
  elsif act = 'build' then
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf < wb.floor_unlock(kind) then perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if t.building is not null then perform wb.fail('One floor at a time. The builders insist.'); end if;
    if t.mana < wb.floor_cost(nf) then perform wb.fail('Not enough Mana for another floor yet.'); end if;
    update wb.towers set mana = mana - wb.floor_cost(nf),
      building = jsonb_build_object('kind', kind, 'need', wb.floor_work(nf), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'foreman' then
    if t.foreman then perform wb.fail('You already have a Foreman. One is plenty.'); end if;
    if t.lore < (e->>'foreman_lore')::float then perform wb.fail(format('A Foreman wants %s Lore before they will sign on.', e->>'foreman_lore')); end if;
    update wb.towers set lore = lore - (e->>'foreman_lore')::float, foreman = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year %s hired a Foreman, who arrived with a clipboard and opinions.', w.name), 'tower');
  elsif act = 'queue' then
    if not t.foreman then perform wb.fail('Only a Foreman keeps a building queue. Hire one first.'); end if;
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf + coalesce(array_length(t.queue, 1), 0) + (case when t.building is null then 0 else 1 end) < wb.floor_unlock(kind) then
      perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if coalesce(array_length(t.queue, 1), 0) >= wb.queue_slots(t.clipboard) then perform wb.fail('The Foreman''s clipboard is full. Wait for a floor to start, or get a bigger clipboard.'); end if;
    update wb.towers set queue = queue || kind where wizard_id = w.id;
    perform wb.settle(w.id);   -- starts it now if the builders are free and there is Mana
  elsif act = 'unqueue' then
    if n is null or n < 1 or n > coalesce(array_length(t.queue, 1), 0) then perform wb.fail('That is not on the Foreman''s list.'); end if;
    update wb.towers set queue = queue[:n-1] || queue[n+1:] where wizard_id = w.id;
  elsif act = 'clipboard' then
    if not t.foreman then perform wb.fail('A clipboard is no use without a Foreman to hold it.'); end if;
    if t.clipboard >= jsonb_array_length(e->'clipboard_lore') then perform wb.fail('The Foreman''s clipboard is already as big as a door.'); end if;
    if t.lore < (e->'clipboard_lore'->>t.clipboard)::float then perform wb.fail(format('A bigger clipboard costs %s Lore.', e->'clipboard_lore'->>t.clipboard)); end if;
    update wb.towers set lore = lore - (e->'clipboard_lore'->>t.clipboard)::float, clipboard = clipboard + 1 where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year the Foreman of %s was given a bigger clipboard, and wept openly.', w.name), 'tower');
  elsif act = 'pledge' then
    -- pour Mana into the shared Ward against the coming invasion
    select * into v from wb.invasions where outcome is null order by arrives_at limit 1;
    if v.id is null or not (now() >= v.warned_at or wb.spotter(w.id)) then perform wb.fail('The horizon is quiet. There is nothing to pledge against yet.'); end if;
    n := least(coalesce(n, 0), floor(t.mana)::int);
    if n < 1 then perform wb.fail('Not enough Mana to pledge.'); end if;
    update wb.towers set mana = mana - n where wizard_id = w.id;
    insert into wb.pledges (invasion_id, wizard_id, mana) values (v.id, w.id, n)
      on conflict (invasion_id, wizard_id) do update set mana = wb.pledges.mana + excluded.mana;
    update wb.invasions set ward = ward + n * (e->>'ward_per_mana')::float where id = v.id;
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $$;
