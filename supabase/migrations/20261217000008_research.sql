-- Drop 2: research, the upgrades lane.
-- With a Library or a Scriptorium, spend Lore to study an upgrade. Turn pages by
-- hand; the scribes (minions on Library and Scriptorium floors) turn them on their
-- own; an Archivist (paid in Lore) starts the cheapest next study whenever the
-- scribes are free. Each upgrade has a few levels; each level costs more.

update wb.config set value = value || '{"research": {"base": 15, "growth": 1.7, "pages": 20, "pages_growth": 1.5, "scribe_rate": 0.02, "archivist_lore": 120}}'::jsonb
where key = 'econ';

alter table wb.towers
  add column research jsonb,
  add column levels jsonb not null default '{}',
  add column archivist boolean not null default false;

create table wb.upgrades (
  key text primary key, ord int not null, name text not null, does text not null, max int not null
);
alter table wb.upgrades enable row level security;
insert into wb.upgrades (key, ord, name, does, max) values
  ('quills',     1, 'Sharper Quills',          '10% more Lore a level.', 5),
  ('cauldrons',  2, 'Bigger Cauldrons',        '10% more Mana a level.', 5),
  ('knack',      3, 'The Knack',               'Every tap does 25% more a level.', 4),
  ('teapot',     4, 'The Bottomless Teapot',   'Tea goes cold 20% slower a level.', 4),
  ('scaffolds',  5, 'Sturdy Scaffolds',        'Builders lay stones 15% faster a level.', 5),
  ('whetstones', 6, 'Whetstones',              'Blades count 10% more against invaders a level.', 5),
  ('charms',     7, 'Lucky Charms',            'Odd Things turn up 15% more a level.', 4),
  ('spyglass',   8, 'The Long Spyglass',       'See each wave coming an hour sooner a level.', 3);

create function wb.research_cost(lvl int) returns int language sql stable as $$
  select round((wb.cfg('econ')#>>'{research,base}')::float * ((wb.cfg('econ')#>>'{research,growth}')::float ^ lvl))::int
$$;
create function wb.research_pages(lvl int) returns int language sql stable as $$
  select round((wb.cfg('econ')#>>'{research,pages}')::float * ((wb.cfg('econ')#>>'{research,pages_growth}')::float ^ lvl))::int
$$;

-- a study whose last page is turned raises the upgrade a level
create function wb.finish_research(t wb.towers, w wb.wizards, at timestamptz) returns wb.towers language plpgsql as $$
declare u wb.upgrades; lvl int;
begin
  if t.research is null or (t.research->>'done')::float < (t.research->>'need')::float then return t; end if;
  select * into u from wb.upgrades where key = t.research->>'key';
  lvl := coalesce((t.levels->>u.key)::int, 0) + 1;
  t.levels := jsonb_set(coalesce(t.levels, '{}'), array[u.key], to_jsonb(lvl));
  t.research := null;
  insert into wb.chronicle (at, text, kind) values (least(at, now()),
    format('In this year the scribes of %s finished a great study of %s, and %s', w.name, u.name,
      case lvl when 1 then 'everyone pretended to have read it.' when 2 then 'wrote a sequel.' else 'the sequel was better than the first.' end), 'tower');
  return t;
end $$;

-- the Archivist starts the cheapest study the tower can afford
create function wb.archivist_picks(t wb.towers) returns wb.towers language plpgsql as $$
declare u wb.upgrades; lvl int;
begin
  if not exists (select 1 from wb.floors f where f.wizard_id = t.wizard_id and f.kind in ('library', 'scriptorium')) then return t; end if;
  select * into u from wb.upgrades x where coalesce((t.levels->>x.key)::int, 0) < x.max
    order by coalesce((t.levels->>x.key)::int, 0), x.ord limit 1;
  if u.key is null then return t; end if;
  lvl := coalesce((t.levels->>u.key)::int, 0);
  if t.lore < wb.research_cost(lvl) then return t; end if;
  t.lore := t.lore - wb.research_cost(lvl);
  t.research := jsonb_build_object('key', u.key, 'need', wb.research_pages(lvl), 'done', 0, 'by', 'archivist');
  return t;
end $$;

-- does this tower see the coming wave: two hours out, sooner with the Long Spyglass,
-- and as soon as it is scheduled with an Observatory or a Bell Tower
create function wb.sees_wave(wid uuid, v wb.invasions) returns boolean language sql stable as $$
  select now() >= v.warned_at - make_interval(hours => coalesce((select (t.levels->>'spyglass')::int from wb.towers t where t.wizard_id = wid), 0))
      or wb.spotter(wid)
$$;

revoke all on function wb.research_cost(int), wb.research_pages(int), wb.finish_research(wb.towers, wb.wizards, timestamptz),
  wb.archivist_picks(wb.towers), wb.sees_wave(uuid, wb.invasions) from public, anon, authenticated;

create or replace function wb.rates(t wb.towers, kinds text[], st jsonb, school text, named int) returns jsonb
language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float;
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + named;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision := 0.6 + 0.6*t.tea; roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        tea double precision := -(e->>'tea_decay')::float * greatest(0, 1 - 0.2 * coalesce((lv->>'teapot')::int, 0)); recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
begin
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  -- the Music Room lifts everyone's mood
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'music' then mood := mood + (e->>'music')::float * staff[i]; end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := case when kinds[i] = aff then (e->>'affinity')::float else 1 end;
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if e->'lore' ? kinds[i] then lore := lore + s * (e->'lore'->>kinds[i])::float * a * mood * roof * wis; end if;
    if e->'tea' ? kinds[i] then tea := tea + s * (e->'tea'->>kinds[i])::float * a * men; end if;
    if e->'blades' ? kinds[i] then blades := blades + s * (e->'blades'->>kinds[i])::float * a * mood * roof * mig; end if;
    if e->'odd' ? kinds[i] then odd := odd + s * (e->'odd'->>kinds[i])::float * a * mood * roof * mis; end if;
    if e->'extra_mana' ? kinds[i] then mana := mana + s * (e->'extra_mana'->>kinds[i])::float * a * mood * roof; end if;
    if e->'conjure' ? kinds[i] then recruit := recruit + s * (e->'conjure'->>kinds[i])::float * a * mood * wis; end if;
    if kinds[i] = 'workshop' then tinker := tinker + s * (e->>'workshop')::float * a; end if;
    if kinds[i] in ('library', 'scriptorium') then pages := pages + s * (e#>>'{research,scribe_rate}')::float * a * mood * wis; end if;
  end loop;
  -- research upgrades
  mana := mana * (1 + 0.1 * coalesce((lv->>'cauldrons')::int, 0));
  lore := lore * (1 + 0.1 * coalesce((lv->>'quills')::int, 0));
  odd := odd * (1 + 0.15 * coalesce((lv->>'charms')::int, 0));
  tinker := tinker * (1 + 0.15 * coalesce((lv->>'scaffolds')::int, 0));
  if t.conjuring then recruit := recruit + (e->>'conjure_rate')::float * named * mood * wis; end if;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades, 'tea', tea, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood);
end $$;

create or replace function wb.settle(wid uuid, upto timestamptz default now()) returns wb.towers
language plpgsql as $$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; st jsonb; kinds text[]; named int;
        mins double precision; steps int; dt double precision; r jsonb; i int; cap int; nf int;
        new_kinds text[] := '{}'; nm text; q text; need int;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return t; end if;
  select * into w from wb.wizards where id = wid;
  st := wb.stats(w.look);
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  mins := least(extract(epoch from (upto - t.settled_at)) / 60.0, (e->>'cap_hours')::float * 60);
  if mins > 0 then
    steps := greatest(1, least(240, ceil(mins)::int)); dt := mins / steps;
    for i in 1..steps loop
      r := wb.rates(t, kinds, st, w.look->>'school', named);
      t.mana := t.mana + dt * (r->>'mana')::float;
      t.lore := t.lore + dt * (r->>'lore')::float;
      t.odd := t.odd + dt * (r->>'odd')::float;
      t.blades := t.blades + dt * (r->>'blades')::float;
      t.tea := least(1, greatest(0, t.tea + dt * (r->>'tea')::float));
      cap := wb.beds(array_length(kinds, 1));
      t.minions := least(greatest(cap, t.minions), t.minions + dt * (r->>'minions')::float);
      if not t.conjuring and t.minions >= (e->>'conjure_at')::float then
        t.conjuring := true;
        insert into wb.chronicle (at, text, kind) values (t.settled_at + make_interval(secs => i * dt * 60),
          format('In this year the apprentices of %s learned to conjure minions, and the tower grew noisy.', w.name), 'tower');
      end if;
      if t.building is not null then
        t.building := jsonb_set(t.building, '{done}', to_jsonb(least((t.building->>'need')::float, (t.building->>'done')::float + dt * (r->>'stones')::float)));
        if (t.building->>'done')::float >= (t.building->>'need')::float then
          kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
          insert into wb.chronicle (at, text, kind) values (t.settled_at + make_interval(secs => i * dt * 60),
            format('In this year a %s was raised upon the tower of %s.', wb.floor_name(t.building->>'kind'), w.name), 'tower');
          t.building := null;
        end if;
      end if;
      -- scribes turn the pages of the current research; the Archivist starts the next one
      if t.research is not null then
        t.research := jsonb_set(t.research, '{done}', to_jsonb(least((t.research->>'need')::float, (t.research->>'done')::float + dt * (r->>'pages')::float)));
      end if;
      t := wb.finish_research(t, w, t.settled_at + make_interval(secs => i * dt * 60));
      if t.archivist and t.research is null then t := wb.archivist_picks(t); end if;
      -- the Foreman builds what is queued first, and picks only when the queue is empty
      if t.foreman and t.building is null and t.mana >= wb.floor_cost(array_length(kinds, 1)) then
        nf := array_length(kinds, 1);
        t.mana := t.mana - wb.floor_cost(nf);
        if coalesce(array_length(t.queue, 1), 0) > 0 then
          t.building := jsonb_build_object('kind', t.queue[1], 'need', wb.floor_work(nf), 'done', 0, 'by', 'queue');
          t.queue := t.queue[2:];
        else
          t.building := jsonb_build_object('kind', wb.next_floor(kinds, w.look->>'school'), 'need', wb.floor_work(nf), 'done', 0, 'by', 'foreman');
        end if;
      end if;
    end loop;
  end if;
  -- a floor whose last stone was laid by hand
  if t.building is not null and (t.building->>'done')::float >= (t.building->>'need')::float then
    kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
    insert into wb.chronicle (text, kind) values (format('In this year a %s was raised upon the tower of %s.', wb.floor_name(t.building->>'kind'), w.name), 'tower');
    t.building := null;
  end if;
  -- research finished by hand
  t := wb.finish_research(t, w, now());
  -- the Foreman starts a floor right away when you queue one (no time has passed)
  if t.foreman and t.building is null and coalesce(array_length(t.queue, 1), 0) > 0
     and t.mana >= wb.floor_cost(array_length(kinds, 1)) then
    nf := array_length(kinds, 1);
    t.mana := t.mana - wb.floor_cost(nf);
    t.building := jsonb_build_object('kind', t.queue[1], 'need', wb.floor_work(nf), 'done', 0, 'by', 'queue');
    t.queue := t.queue[2:];
  end if;
  -- floors finished while settling
  nf := (select coalesce(max(idx), -1) from wb.floors where wizard_id = wid);
  for i in 1..coalesce(array_length(new_kinds, 1), 0) loop
    insert into wb.floors (wizard_id, idx, kind) values (wid, nf + i, new_kinds[i]);
  end loop;
  -- named apprentices arrive at minion-count milestones (up to 12 in all)
  need := 1 + (select count(*) from jsonb_array_elements_text(e->'named_at') m where m::float <= t.minions);
  while named < least(need, 12) loop
    select n.name into nm from wb.apprentice_names n
      where n.name not in (select a.name from wb.apprentices a where a.wizard_id = wid) order by random() limit 1;
    select quirk into q from wb.quirks order by random() limit 1;
    insert into wb.apprentices (wizard_id, name, quirk) values (wid, coalesce(nm, 'Apprentice ' || (named + 1)), q);
    insert into wb.chronicle (text, kind) values (format('In this year the apprentice %s came to the tower of %s, and %s.', coalesce(nm, 'Nobody'), w.name, q), 'apprentice');
    named := named + 1;
  end loop;
  t.settled_at := upto;
  update wb.towers set mana = t.mana, lore = t.lore, odd = t.odd, blades = t.blades, minions = t.minions, tea = t.tea,
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring, queue = t.queue, research = t.research, levels = t.levels where wizard_id = wid;
  return t;
end $$;

create or replace function wb.tower_defense(wid uuid) returns double precision language plpgsql stable as $$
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
    + (e->>'blade_guard')::float * sqrt(greatest(0, t.blades)) * (1 + k * (st->>'might')::float) * (1 + (e->>'armory_guard')::float * armory) * (1 + 0.1 * coalesce((t.levels->>'whetstones')::int, 0))
    + (e->>'decoy')::float * mirrors * (1 + k * (st->>'mischief')::float);
end $$;

create or replace function wb.invasion_view(wid uuid, viewer uuid) returns json language plpgsql stable as $$
declare v wb.invasions; f wb.foes; seen boolean; odds jsonb;
begin
  select * into v from wb.invasions where outcome is null order by arrives_at limit 1;
  if v.id is null then return null; end if;
  seen := wb.sees_wave(wid, v);
  if not seen then return json_build_object('seen', false, 'defense', round(wb.tower_defense(wid)::numeric)); end if;
  select * into f from wb.foes where key = v.foe;
  odds := wb.invasion_odds(v.arrives_at, v.ward);
  return json_build_object('seen', true, 'early', now() < v.warned_at, 'spotted_by', case when wb.spotter(wid) then 'tower' when now() < v.warned_at then 'spyglass' end, 'foe', f.key, 'name', f.name,
    'warned_at', v.warned_at, 'arrives_at', v.arrives_at, 'ward', v.ward,
    'size', round((odds->>'size')::numeric), 'power', round((odds->>'power')::numeric), 'ratio', odds->'ratio',
    'defense', round(wb.tower_defense(wid)::numeric),
    'pledged', coalesce((select p.mana from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer), 0),
    'ward_per_mana', (wb.cfg('econ')->>'ward_per_mana')::float);
end $$;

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
    'invasion', wb.invasion_view(wid, viewer),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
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

create or replace function public.wb_act(spell text, act text, n int default 1, kind text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; v wb.invasions; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision;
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
  if act in ('conjure', 'stone', 'page') then
    -- clicks arrive in batches; no more than a few a second since the last batch
    most := least(120, greatest(1, ceil(extract(epoch from (now() - t.click_at)) * (e->>'clicks_per_sec')::float)::int));
    n := least(greatest(coalesce(n, 1), 1), most)::int;
    boost := 1 + 0.25 * coalesce((t.levels->>'knack')::int, 0);   -- The Knack: every click counts for more
    if act = 'page' then
      if t.research is null then perform wb.fail('Nothing is being researched. Pick something to study first.'); end if;
      update wb.towers set research = jsonb_set(research, '{done}', to_jsonb(least((research->>'need')::float,
          (research->>'done')::float + n * boost * (1 + k * (st->>'wisdom')::float)))), click_at = now()
        where wizard_id = w.id;
    elsif act = 'conjure' then
      if t.minions >= wb.beds(nf) then perform wb.fail('Every nook is full of minions. Build another floor first.'); end if;
      update wb.towers set minions = least(wb.beds(nf), minions + n * boost * (e->>'click_minions')::float * (1 + k * (st->>'wisdom')::float)), click_at = now() where wizard_id = w.id;
    else
      if t.building is null then perform wb.fail('Nothing is being built. Start a floor first.'); end if;
      update wb.towers set building = jsonb_set(building, '{done}', to_jsonb(least((building->>'need')::float,
          (building->>'done')::float + n * boost * (e->>'click_stones')::float * (1 + k * (st->>'might')::float)))), click_at = now()
        where wizard_id = w.id;
    end if;
    perform wb.settle(w.id);   -- finishes a floor or a study if that was the last stone or page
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
  elsif act = 'research' then
    select * into u from wb.upgrades where key = kind;
    if u.key is null then perform wb.fail('The scribes have never heard of that.'); end if;
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind in ('library', 'scriptorium')) then perform wb.fail('Research needs a Library or a Scriptorium.'); end if;
    if t.research is not null then perform wb.fail('The scribes are already studying something. One book at a time.'); end if;
    lvl := coalesce((t.levels->>u.key)::int, 0);
    if lvl >= u.max then perform wb.fail(format('%s is already as good as it gets.', u.name)); end if;
    if t.lore < wb.research_cost(lvl) then perform wb.fail(format('That study costs %s Lore.', wb.research_cost(lvl))); end if;
    update wb.towers set lore = lore - wb.research_cost(lvl),
      research = jsonb_build_object('key', u.key, 'need', wb.research_pages(lvl), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'archivist' then
    if t.archivist then perform wb.fail('You already have an Archivist. They would only argue.'); end if;
    if t.lore < (e#>>'{research,archivist_lore}')::float then perform wb.fail(format('An Archivist wants %s Lore before they will sign on.', e#>>'{research,archivist_lore}')); end if;
    update wb.towers set lore = lore - (e#>>'{research,archivist_lore}')::float, archivist = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year %s hired an Archivist, who alphabetized the apprentices.', w.name), 'tower');
  elsif act = 'pledge' then
    -- pour Mana into the shared Ward against the coming invasion
    select * into v from wb.invasions where outcome is null order by arrives_at limit 1;
    if v.id is null or not wb.sees_wave(w.id, v) then perform wb.fail('The horizon is quiet. There is nothing to pledge against yet.'); end if;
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
