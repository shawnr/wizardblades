-- Floors that grow, and floors that cost more (Shawn, Dec 17 2026, "How battles are decided" draft 3).
--   A floor gains levels from the days its wizard shows up (Pacific days), not from
--   its age, so an absent wizard's tower simply waits. No top level; level L needs
--   about L^1.6 days in all (2 at 3 days, 5 at 13, 10 at 40, 20 at 121). Each level
--   above 1 adds 2% to the floor's work. Levels will also unlock spells and defenses.
--   Floors 1 to 10 cost what they did; from floor 11 each costs 35% more than the
--   last on top of the old growth, and every floor of the same kind you already
--   have makes that kind 60% dearer.

update wb.config set value = value || '{"level_exp": 1.6, "level_bonus": 0.02, "steep_after": 10, "steep_growth": 1.35, "same_kind_growth": 1.6}'::jsonb where key = 'econ';

-- ---------------------------------------------------------------- the days each wizard showed up
create function wb.pacific_day(at timestamptz) returns date language sql stable as $$ select (at at time zone 'America/Los_Angeles')::date $$;
create table wb.visits (
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  day date not null,
  primary key (wizard_id, day)
);
alter table wb.visits enable row level security;
-- what we know already: the day each wizard arrived and the day they were last seen
insert into wb.visits (wizard_id, day) select id, wb.pacific_day(created_at) from wb.wizards on conflict do nothing;
insert into wb.visits (wizard_id, day) select id, wb.pacific_day(last_seen) from wb.wizards on conflict do nothing;

-- days visited since this floor was raised, and the level that earns
create function wb.floor_days(wid uuid, built timestamptz) returns int language sql stable as $$
  select count(*)::int from wb.visits v where v.wizard_id = wid and v.day >= wb.pacific_day(built)
$$;
create function wb.level_for(days int) returns int language sql stable as $$
  select greatest(1, floor(power(greatest(days, 0) + 0.5, 1 / (wb.cfg('econ')->>'level_exp')::float)))::int
$$;
create function wb.floor_level(wid uuid, built timestamptz) returns int language sql stable as $$
  select wb.level_for(wb.floor_days(wid, built))
$$;

-- ---------------------------------------------------------------- what the next floor costs
drop function wb.floor_cost(int);
create function wb.floor_cost(n_floors int) returns double precision language sql stable as $$
  select round((wb.cfg('econ')->>'floor_cost')::float * ((wb.cfg('econ')->>'floor_cost_growth')::float ^ (n_floors - 1))
    * ((wb.cfg('econ')->>'steep_growth')::float ^ greatest(0, n_floors + 1 - (wb.cfg('econ')->>'steep_after')::int)))
$$;
-- and for one kind: dearer for every one of that kind already standing
create function wb.kind_cost(kinds text[], kind text) returns double precision language sql stable as $$
  select round(wb.floor_cost(coalesce(array_length(kinds, 1), 0))
    * ((wb.cfg('econ')->>'same_kind_growth')::float ^ (select count(*) from unnest(coalesce(kinds, '{}')) k where k = kind)))
$$;

CREATE OR REPLACE FUNCTION wb.who(spell text)
 RETURNS wb.wizards
 LANGUAGE plpgsql
AS $function$
declare w wb.wizards; ip text := wb.client();
begin
  if (select count(*) from wb.actions a where a.action = 'badspell' and a.who = ip and a.at > now() - interval '1 hour') >= 20 then
    perform set_config('wb.denied', 'Too many wrong spells. The door will listen again in an hour.', true); return w;
  end if;
  if not wb.allow(ip, 'spell', 300, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); return w;
  end if;
  select * into w from wb.wizards where spell_hash = wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  if w.id is null then
    insert into wb.actions (who, action) values (ip, 'badspell');
    perform set_config('wb.denied', 'That spell opens no door here.', true); return w;
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  insert into wb.visits (wizard_id, day) values (w.id, wb.pacific_day(now())) on conflict do nothing;   -- floors grow with the days you show up
  perform set_config('wb.wizard', w.id::text, true);   -- the chronicle notes whose doing it was
  return w;
end $function$;

CREATE OR REPLACE FUNCTION wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float;
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + named;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision := 0.6 + 0.6*t.tea; roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        tea double precision := -(e->>'tea_decay')::float * greatest(0, 1 - 0.2 * coalesce((lv->>'teapot')::int, 0)); recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
        lvls int[] := (select array_agg(wb.floor_level(f.wizard_id, f.built_at) order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id);
        grow double precision := coalesce((e->>'level_bonus')::float, 0);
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
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1));   -- older floors work better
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
end $function$;

CREATE OR REPLACE FUNCTION wb.settle(wid uuid, upto timestamp with time zone DEFAULT now())
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; st jsonb; kinds text[]; named int;
        mins double precision; steps int; dt double precision; r jsonb; i int; cap int; nf int;
        new_kinds text[] := '{}'; nm text; q text; need int;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return t; end if;
  perform set_config('wb.wizard', wid::text, true);
  select * into w from wb.wizards where id = wid;
  st := wb.tower_stats(wid);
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
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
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
      if t.foreman and t.building is null
         and t.mana >= wb.kind_cost(kinds, coalesce(t.queue[1], wb.next_floor(kinds, w.look->>'school'))) then
        nf := array_length(kinds, 1);
        t.mana := t.mana - wb.kind_cost(kinds, coalesce(t.queue[1], wb.next_floor(kinds, w.look->>'school')));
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
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
    t.building := null;
  end if;
  -- research finished by hand
  t := wb.finish_research(t, w, now());
  -- the Foreman starts a floor right away when you queue one (no time has passed)
  if t.foreman and t.building is null and coalesce(array_length(t.queue, 1), 0) > 0
     and t.mana >= wb.kind_cost(kinds, t.queue[1]) then
    nf := array_length(kinds, 1);
    t.mana := t.mana - wb.kind_cost(kinds, t.queue[1]);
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
end $function$;

CREATE OR REPLACE FUNCTION public.wb_act(spell text, act text, n integer DEFAULT 1, kind text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; b wb.bigbads; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  st := wb.tower_stats(w.id); k := (e->>'stat_k')::float;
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
    if t.mana < wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), kind) then
      perform wb.fail(format('Not enough Mana for another %s yet.', wb.floor_name(kind))); end if;
    update wb.towers set mana = mana - wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), wb_act.kind),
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
    -- pour Mana into the shared Ward against the coming Big Bad (Wisdom makes each drop count for more)
    select * into b from wb.bigbads where outcome is null order by arrives_at limit 1;
    if b.id is null then perform wb.fail('The horizon is quiet. There is nothing to pledge against yet.'); end if;
    n := least(coalesce(n, 0), floor(t.mana)::int);
    if n < 1 then perform wb.fail('Not enough Mana to pledge.'); end if;
    update wb.towers set mana = mana - n where wizard_id = w.id;
    insert into wb.bigbad_pledges (bigbad_id, wizard_id, mana) values (b.id, w.id, n)
      on conflict (bigbad_id, wizard_id) do update set mana = wb.bigbad_pledges.mana + excluded.mana;
    update wb.bigbads set ward = ward + n * (e->>'ward_per_mana')::float * (1 + k * (st->>'wisdom')::float) where id = b.id;
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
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
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ))::json;
end $function$;

revoke all on function wb.floor_cost(int), wb.pacific_day(timestamptz), wb.floor_days(uuid, timestamptz), wb.level_for(int), wb.floor_level(uuid, timestamptz),
  wb.kind_cost(text[], text) from public, anon, authenticated;
