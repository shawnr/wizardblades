-- Mood scales with the tower (Shawn approved the "Mood that scales with tower size" proposal, Dec 19).
--   * Thirst: every floor makes everyone 4% thirstier, so a growing tower needs a new brewing floor
--     about every 8 to 10 floors. Calm floors no longer cut thirst.
--   * Comfort: cosy floors (Hearth, Bathhouse, Sauna, Game Room, Workout Room, Ballroom, Music Room,
--     Garden, Tea Room) give points; a tower needs 1 per 5 floors. The Music Room's own boost folds in here.
--   * Mood = 60% Tea + 20% Comfort + 20% Tidy - Dread + Relief.
--   * Small accidents now come from low Tea itself (under 20%), so Dread never causes one.
--   * Dread builds as trouble gets closer: a band climbs to 20 points by arrival, a Big Bad from 24 hours
--     out to 15 at 6 hours and 30 on arrival; both at once is the larger plus 5. Pledging Mana to the
--     coming threat cuts it by up to half. Absent towers feel none.
--   * Relief after a Rout (+10 for 2 hours) or a Standoff (+5 for 1 hour).
--   * The kettle gives +10% instead of +5% during Dread; a Tea Room party counts double for the host.
--   * A Big Bad is always scheduled more than 25 hours ahead (was 12), so its Dread starts from nothing.
--   * Grace: Tea targets stay at 60% or more for two days, so towers built before this can catch up.

update wb.config set value = jsonb_set(jsonb_set(value,
  '{mood}', (value->'mood') - 'threat' || jsonb_build_object(
    'comfort', 0.2, 'bigbad_h', 24, 'comfort_per', 5,
    'comfort_floors', '{"hearth": 1, "bathhouse": 1, "sauna": 1, "gameroom": 1, "gym": 1, "ballroom": 1.5, "music": 1.5, "garden": 0.5, "tearoom": 0.5}'::jsonb,
    'dread', '{"band": 0.2, "bigbad": 0.3, "bigbad_mid": 0.15, "bigbad_mid_h": 6, "both": 0.05, "pledge_cut": 0.5, "pledge_per_floor": 2}'::jsonb,
    'relief', '{"rout": 0.1, "rout_h": 2, "standoff": 0.05, "standoff_h": 1}'::jsonb)),
  '{teacups}', (value->'teacups') - 'calm_floors' - 'bath_calm' - 'bath_calm_max' || jsonb_build_object(
    'thirst_per_floor', 0.04, 'kettle_dread', 0.1, 'party_dread', 2,
    'grace_floor', 0.6)) - 'music'
where key = 'econ';

-- towers standing before today get two days to build up their brewing
alter table wb.towers add column tea_grace_until timestamptz;
update wb.towers set tea_grace_until = now() + interval '2 days' where tea_grace_until is null;

-- how cosy the tower is, 0 to 1: Comfort points against 1 point needed per 5 floors (at least 1)
create or replace function wb.comfort(kinds text[]) returns double precision
language sql stable as $$
  select least(1, coalesce(sum((m->'comfort_floors'->>k)::float), 0)
               / greatest(1, coalesce(array_length(kinds, 1), 0)::float / (m->>'comfort_per')::float))
  from (select wb.cfg('econ')->'mood' m) c left join unnest(coalesce(kinds, '{}')) k on m->'comfort_floors' ? k
  group by m
$$;

-- Dread of trouble on the way, 0 to about 0.35, taken off the Mood. It grows as a band or the Big Bad
-- gets closer, stays while they are here, and is gone once it's over. A pledge to the threat halves it.
create or replace function wb.dread(wid uuid, at timestamptz default now()) returns double precision
language plpgsql stable as $$
declare d jsonb := wb.cfg('econ')#>'{mood,dread}'; nf int; need double precision; band double precision := 0; bb double precision := 0;
        i record; b record; x double precision; h double precision;
begin
  if not wb.tea_active(wid, at) then return 0; end if;   -- nobody frets in a tower whose wizard is away
  nf := (select count(*) from wb.floors f where f.wizard_id = wid);
  need := greatest(1, (d->>'pledge_per_floor')::float * nf);
  for i in select v.id, v.warned_at, v.arrives_at from wb.invasions v where wid = any(v.targets) and v.warned_at <= at
             and at < coalesce(v.resolved_at, v.arrives_at + interval '1 hour') loop
    x := (d->>'band')::float * least(1, greatest(0, extract(epoch from at - i.warned_at) / greatest(1, extract(epoch from i.arrives_at - i.warned_at))));
    x := x * (1 - (d->>'pledge_cut')::float * least(1, coalesce((select p.mana from wb.pledges p where p.invasion_id = i.id and p.wizard_id = wid), 0) / need));
    band := greatest(band, x);
  end loop;
  for b in select g.id, g.arrives_at from wb.bigbads g where g.forecast_at <= at
             and at >= g.arrives_at - make_interval(hours => (wb.cfg('econ')#>>'{mood,bigbad_h}')::int)
             and at < coalesce(g.resolved_at, g.arrives_at + interval '1 hour') and (not g.drill or g.drill_by = wid) loop
    h := extract(epoch from b.arrives_at - at) / 3600;   -- hours to go
    x := case when h <= 0 then (d->>'bigbad')::float
              when h <= (d->>'bigbad_mid_h')::float then (d->>'bigbad')::float - ((d->>'bigbad')::float - (d->>'bigbad_mid')::float) * h / (d->>'bigbad_mid_h')::float
              else (d->>'bigbad_mid')::float * greatest(0, (wb.cfg('econ')#>>'{mood,bigbad_h}')::float - h)
                   / ((wb.cfg('econ')#>>'{mood,bigbad_h}')::float - (d->>'bigbad_mid_h')::float) end;
    x := x * (1 - (d->>'pledge_cut')::float * least(1, coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = wid), 0) / need));
    bb := greatest(bb, x);
  end loop;
  return greatest(band, bb) + case when band > 0 and bb > 0 then (d->>'both')::float else 0 end;
end $$;

-- Relief after a fight that went well: a Rout or a Standoff at this tower, or against the Big Bad
create or replace function wb.relief(wid uuid, at timestamptz default now()) returns double precision
language sql stable as $$
  select coalesce(max(case o.outcome when 'rout' then (r->>'rout')::float when 'standoff' then (r->>'standoff')::float end), 0)
  from (select wb.cfg('econ')#>'{mood,relief}' r) c,
       lateral (select v.outcome, v.resolved_at from wb.invasions v where wid = any(v.targets) and v.resolved_at is not null
                  and v.resolved_at <= at and v.resolved_at > at - interval '1 day'
                union all
                select g.outcome, g.resolved_at from wb.bigbads g where g.resolved_at is not null and (not g.drill or g.drill_by = wid)
                  and g.resolved_at <= at and g.resolved_at > at - interval '1 day') o
  where (o.outcome = 'rout' and o.resolved_at > at - make_interval(hours => (r->>'rout_h')::int))
     or (o.outcome = 'standoff' and o.resolved_at > at - make_interval(hours => (r->>'standoff_h')::int))
$$;

-- Mood, 0 to 1: Tea, Comfort and a tidy tower, less Dread, plus Relief (clamp false: the unclamped sum)
drop function if exists wb.mood_level(double precision, integer, text);
create or replace function wb.mood_level(tea double precision, mess_pts integer, comfort double precision,
                                         dread double precision, relief double precision, clamp boolean default true)
returns double precision language sql stable as $$
  select case when clamp then least(1, greatest(0, x)) else x end
  from (select (m->>'tea')::float * coalesce(tea, 0.7)
             + (m->>'comfort')::float * coalesce(comfort, 1)
             + (m->>'mess')::float * wb.mood_tidy(mess_pts)
             - coalesce(dread, 0) + coalesce(relief, 0) x
        from (select wb.cfg('econ')->'mood' m) c) y
$$;

revoke all on function wb.comfort(text[]) from public, anon, authenticated;
revoke all on function wb.dread(uuid, timestamptz) from public, anon, authenticated;
revoke all on function wb.relief(uuid, timestamptz) from public, anon, authenticated;
revoke all on function wb.mood_level(double precision, integer, double precision, double precision, double precision, boolean) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer, upto timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float; tc jsonb := e->'teacups';
        here int := greatest(0, named - coalesce(t.tea_away, 0) + coalesce(t.tea_guests, 0));
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + here;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision; mess_pts int := 0; threat text := wb.mood_threat(t.wizard_id, upto);
        comfort double precision := wb.comfort(kinds); dread double precision := wb.dread(t.wizard_id, upto); relief double precision := wb.relief(t.wizard_id, upto); roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        brew double precision := 0; drink double precision; target double precision; recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
        lvls int[] := coalesce(nullif(current_setting('wb.lvls', true), '')::int[],   -- wb.settle works these out once for all its steps
          wb.floor_levels(t.wizard_id));
        grow double precision := coalesce((e->>'level_bonus')::float, 0);
        mus timestamptz[] := (select array_agg(f.mess_until order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id);
        fade double precision := 3600 * (e->>'mess_fade_h')::float / men; works double precision[] := '{}';
        fe double precision := case when t.feast_until > upto then 1 + (e->>'bb_feast_pct')::float else 1 end;
        fx jsonb := (select coalesce(jsonb_agg(si.effect), '[]') from wb.sent_items s join wb.shop_items si on si.key = s.item
                     where s.to_id = t.wizard_id and s.at <= upto and s.until > upto);
        x jsonb; px jsonb := '{}'; kx jsonb := '{}'; hx jsonb := '{}'; bx double precision := 1; kk text;
begin
  -- pranks and gifts in effect: a share more of some resource or floor, a trickle per hour, better brewing
  for x in select * from jsonb_array_elements(fx) loop
    for kk in select jsonb_object_keys(coalesce(x->'pct', '{}')) loop px := px || jsonb_build_object(kk, coalesce((px->>kk)::float, 0) + (x->'pct'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'kind', '{}')) loop kx := kx || jsonb_build_object(kk, coalesce((kx->>kk)::float, 0) + (x->'kind'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'per_hour', '{}')) loop hx := hx || jsonb_build_object(kk, coalesce((hx->>kk)::float, 0) + (x->'per_hour'->>kk)::float); end loop;
    bx := bx + coalesce((x->>'brew')::float, 0);
  end loop;
  -- a messy floor works less, and a Disaster not at all
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    works := works || (e->'mess_work'->>wb.mess_level(mus[i], upto, fade))::float;
    mess_pts := mess_pts + wb.mess_level(mus[i], upto, fade);
  end loop;
  -- Mood: mostly the Tea, partly cosy floors and a tidy tower, less any Dread of trouble on the way. Happy apprentices work faster.
  mood := 0.6 + 0.6 * wb.mood_level(t.tea, mess_pts, comfort, dread, relief);
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * works[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1)) * works[i] * (1 + coalesce((kx->>kinds[i])::float, 0));   -- older floors work better, messy ones worse, pranked ones better
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if e->'lore' ? kinds[i] then lore := lore + s * (e->'lore'->>kinds[i])::float * a * mood * roof * wis; end if;
    if tc->'brew' ? kinds[i] then brew := brew + s * (tc->'brew'->>kinds[i])::float * a * men; end if;
    if e->'blades' ? kinds[i] then blades := blades + s * (e->'blades'->>kinds[i])::float * a * mood * roof * mig; end if;
    if e->'odd' ? kinds[i] then odd := odd + s * (e->'odd'->>kinds[i])::float * a * mood * roof * mis; end if;
    if e->'extra_mana' ? kinds[i] then mana := mana + s * (e->'extra_mana'->>kinds[i])::float * a * mood * roof; end if;
    if e->'conjure' ? kinds[i] then recruit := recruit + s * (e->'conjure'->>kinds[i])::float * a * mood * wis; end if;
    if kinds[i] = 'workshop' then tinker := tinker + s * (e->>'workshop')::float * a; end if;
    if kinds[i] in ('library', 'scriptorium') then pages := pages + s * (e#>>'{research,scribe_rate}')::float * a * mood * wis; end if;
  end loop;
  -- a victory feast after a routed Big Bad
  mana := mana * fe; lore := lore * fe; odd := odd * fe; blades := blades * fe;
  mana := mana * (1 + coalesce((px->>'mana')::float, 0)) + coalesce((hx->>'mana')::float, 0) / 60;
  lore := lore * (1 + coalesce((px->>'lore')::float, 0)) + coalesce((hx->>'lore')::float, 0) / 60;
  odd := odd * (1 + coalesce((px->>'odd')::float, 0)) + coalesce((hx->>'odd')::float, 0) / 60;
  blades := blades * (1 + coalesce((px->>'blades')::float, 0)) + coalesce((hx->>'blades')::float, 0) / 60;
  brew := brew * bx;
  -- research upgrades
  mana := mana * (1 + 0.1 * coalesce((lv->>'cauldrons')::int, 0));
  lore := lore * (1 + 0.1 * coalesce((lv->>'quills')::int, 0));
  odd := odd * (1 + 0.15 * coalesce((lv->>'charms')::int, 0));
  tinker := tinker * (1 + 0.15 * coalesce((lv->>'scaffolds')::int, 0));
  if t.conjuring then recruit := recruit + (e->>'conjure_rate')::float * named * mood * wis; end if;
  -- Tea: whoever is on the kettle today, against everyone's thirst. Every floor makes everyone a little
  -- thirstier (more stairs, more chores, more gossip), so a growing tower needs more brewing floors.
  brew := brew * coalesce(t.duty_mult, 1);
  drink := (t.minions * (tc->>'drink_minion')::float + here * (tc->>'drink_named')::float)
           * (1 + (tc->>'thirst_per_floor')::float * coalesce(array_length(kinds, 1), 0))
           * greatest(0, 1 - (tc->>'teapot_cut')::float * coalesce((lv->>'teapot')::int, 0));
  target := case when drink <= 0 then 1 else least(1, brew / drink) end;
  -- towers built before thirst grew with height get a couple of days to catch up
  if upto < t.tea_grace_until then target := greatest(target, (tc->>'grace_floor')::float); end if;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades,
    'tea', sign(target - t.tea) * least(abs(target - t.tea), (tc->>'drift')::float / 60), 'tea_target', target, 'brew', brew, 'drink', drink, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood, 'mess_pts', mess_pts, 'threat', threat, 'comfort', comfort, 'dread', dread, 'relief', relief, 'works', to_jsonb(works), 'feast', fe > 1);
end $function$;

CREATE OR REPLACE FUNCTION wb.settle(wid uuid, upto timestamp with time zone DEFAULT now())
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; st jsonb; kinds text[]; named int;
        mins double precision; steps int; dt double precision; r jsonb; i int; cap int; nf int;
        new_kinds text[] := '{}'; nm text; q text; need int;
        tc jsonb := e->'teacups'; step_at timestamptz; h bigint; tgt double precision; awake boolean;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return t; end if;
  perform set_config('wb.wizard', wid::text, true);
  select * into w from wb.wizards where id = wid;
  st := wb.tower_stats(wid);
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  -- who is off for tea, who is staying here for it, and whose turn on the kettle today
  t.tea_away := (select count(*) from wb.apprentices a where a.wizard_id = wid and a.away_since is not null);
  t.tea_guests := (select count(*) from wb.apprentices a where a.away_to = wid and a.away_since is not null);
  t := wb.tea_duty(t, wb.pacific_day(upto));
  mins := least(extract(epoch from (upto - t.settled_at)) / 60.0, (e->>'cap_hours')::float * 60);
  if mins > 0 then
    steps := greatest(1, least(240, ceil(mins)::int)); dt := mins / steps;
    -- floor levels change once a day at most, so work them out once instead of in every step's wb.rates
    perform set_config('wb.lvls', wb.floor_levels(wid)::text, true);
    for i in 1..steps loop
      r := wb.rates(t, kinds, st, w.look->>'school', named, t.settled_at + make_interval(secs => (i - 0.5) * dt * 60));
      t.mana := t.mana + dt * (r->>'mana')::float;
      t.lore := t.lore + dt * (r->>'lore')::float;
      t.odd := t.odd + dt * (r->>'odd')::float;
      t.blades := t.blades + dt * (r->>'blades')::float;
      -- Tea drifts toward what the tower brews against what it drinks; never under 40% while the wizard is away
      step_at := t.settled_at + make_interval(secs => i * dt * 60);
      awake := wb.tea_active(wid, step_at);
      tgt := (r->>'tea_target')::float;
      if not awake then tgt := greatest(tgt, (tc->>'away_floor')::float); end if;
      t.tea := least(1, greatest(0, case when t.tea < tgt then least(tgt, t.tea + dt * (tc->>'drift')::float / 60)
                                         else greatest(tgt, t.tea - dt * (tc->>'drift')::float / 60) end));
      t.tea_low_since := case when t.tea < (tc->>'jittery')::float then coalesce(t.tea_low_since, step_at) end;
      t.tea_ok_since := case when t.tea >= (tc->>'home_at')::float then coalesce(t.tea_ok_since, step_at) end;
      -- a tower out of Tea has an accident now and then, about once in six hours. This reads the Tea itself,
      -- not the Mood, so Dread of a coming fight never causes one.
      h := floor(extract(epoch from step_at) / 3600);
      if awake and t.tea < (tc->>'jittery')::float and h is distinct from t.chaos_hour then
        t.chaos_hour := h;
        if wb.pick(wid::text || ':' || h || ':chaos', (tc->>'chaos')::int) = 0 then perform wb.tea_chaos_event(wid, step_at); end if;
      end if;
      cap := wb.beds(array_length(kinds, 1), wid);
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
    perform set_config('wb.lvls', '', true);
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
  -- apprentices off for tea, and home again
  t := wb.tea_moves(t, w, upto);
  t.settled_at := upto;
  update wb.towers set mana = t.mana, lore = t.lore, odd = t.odd, blades = t.blades, minions = t.minions, tea = t.tea,
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring, queue = t.queue, research = t.research, levels = t.levels,
    tea_low_since = t.tea_low_since, tea_ok_since = t.tea_ok_since, chaos_hour = t.chaos_hour,
    duty_day = t.duty_day, duty_id = t.duty_id, duty_mult = t.duty_mult, tea_away = t.tea_away, tea_guests = t.tea_guests where wizard_id = wid;
  return t;
end $function$;

CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; tc jsonb := e->'teacups'; tgt double precision; fl jsonb; today date := wb.game_day(now());
        mnow int := wb.game_minute(now());
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') into fl from wb.floors f where f.wizard_id = wid;
  select count(*) into named from wb.apprentices where wizard_id = wid;
  t.tea_away := (select count(*) from wb.apprentices a where a.wizard_id = wid and a.away_since is not null);
  t.tea_guests := (select count(*) from wb.apprentices a where a.away_to = wid and a.away_since is not null);
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  tgt := (r->>'tea_target')::float;
  if not wb.tea_active(wid, now()) then tgt := greatest(tgt, (tc->>'away_floor')::float); end if;
  return (jsonb_build_object(
    'id', wid, 'name', w.name, 'title', w.title, 'look', w.look, 'you', wid = viewer, 'stats', st,
    'affinity', wb.affinity(w.look->>'school'),
    'at', t.settled_at,
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf, wid), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'nooks_floor', (e->>'nooks_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'level', fa.level, 'days', fa.days,
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end,
                 'mess_level', wb.mess_level(f.mess_until, now(), wb.mess_fade(st)),
                 'mess_text', case when wb.mess_level(f.mess_until, now(), wb.mess_fade(st)) > 0
                   then wb.mess_text(f.kind, wb.mess_level(f.mess_until, now(), wb.mess_fade(st)), wid::text || f.idx || f.mess) end,
                 'works', (r->'works'->>(f.idx))::float) order by f.idx) from wb.floors f join wb.floor_ages(wid) fa on fa.idx = f.idx where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'away', a.away_since is not null,
        -- their own floor, and where today's routine has them right now (wb.routine)
        'work', case when nf > 0 then (fl->((a.n % nf)::int)->>'idx')::int end, 'at', (rt.b->>'idx')::int, 'what', rt.b->>'what', 'doing', rt.b->>'doing',
        'until', wb.routine_at(today, (rt.b->>'to')::int), 'until_m', (rt.b->>'to')::int) order by a.id), '[]')
      from (select x.*, row_number() over (order by x.id) - 1 as n from wb.apprentices x where x.wizard_id = wid) a
      left join lateral (select case when a.away_since is null and nf > 0 then wb.routine_now(wb.routine(a.id, today, fl, (fl->((a.n % nf)::int)->>'idx')::int,
          exists (select 1 from wb.life_marks m where m.apprentice_id = a.id and m.day = today and m.kind = 'sick'), mnow)) end as b) rt on true),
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
    'teacup', jsonb_build_object('mood', wb.tea_mood(wb.mood_level(t.tea, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float)),
      'level', wb.mood_level(t.tea, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float),
      'mess_pts', r->'mess_pts', 'threat', r->'threat',
      'tidy', wb.mood_tidy((r->>'mess_pts')::int), 'weights', wb.cfg('econ')->'mood',
      'comfort', r->'comfort', 'dread', r->'dread', 'relief', r->'relief',
      -- the part of the Mood that isn't Tea, so the page can count the Tea up between fetches
      'rest', wb.mood_level(0, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float, false),
      'comfort_floors', e#>'{mood,comfort_floors}', 'target', tgt, 'brew', r->'brew', 'drink', r->'drink', 'drift', (tc->>'drift')::float,
      'kettle', case when (r->>'dread')::float > 0 then (tc->>'kettle_dread')::float else (tc->>'kettle')::float end, 'kettle_at', t.kettle_at + make_interval(secs => (tc->>'kettle_secs')::int),
      'pot', (tc->>'pot')::float, 'pot_mana', (tc->>'pot_mana')::int, 'party', (tc->>'party')::float,
      'tearoom', 'tearoom' = any(kinds), 'party_ready', t.party_day is distinct from wb.pacific_day(now()),
      'duty', (select a.name from wb.apprentices a where a.id = t.duty_id and t.duty_day = wb.pacific_day(now())),
      'away', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'at', coalesce(o.name || '''s tower', 'the Crossroads Teahouse')) order by a.id), '[]')
               from wb.apprentices a left join wb.wizards o on o.id = a.away_to where a.wizard_id = wid and a.away_since is not null),
      'guests', (select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'from', o.name) order by a.id), '[]')
                 from wb.apprentices a join wb.wizards o on o.id = a.wizard_id where a.away_to = wid and a.away_since is not null)),
    'spells', wb.spellbook_view(wid), 'plan', coalesce((select to_jsonb(p.spells) from wb.plans p where p.wizard_id = wid), '[]'::jsonb), 'plan_slots', (wb.cfg('econ')->>'plan_slots')::int,
    'defenses', wb.defenses_view(wid), 'defense_slots', wb.defense_slots(nf), 'defense_lore', wb.defense_cost(wid),
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'feast_until', case when t.feast_until > now() then t.feast_until end,
    'decor', (select coalesce(jsonb_agg(d.key order by d.at), '[]') from wb.decor d where d.wizard_id = wid),
    'pranks', (select coalesce(jsonb_agg(jsonb_build_object('item', s.item, 'kind', i.kind, 'name', i.name, 'does', i.does, 'art', i.effect->>'art',
                 'from', z.name, 'until', s.until) order by s.at), '[]')
               from wb.sent_items s join wb.shop_items i on i.key = s.item join wb.wizards z on z.id = s.from_id where s.to_id = wid and s.until > now()),
    'no_pranks', w.no_pranks, 'shop', wb.shop_view(wid, viewer), 'mess_fade_h', round((wb.mess_fade(st) / 3600)::numeric, 1),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ) || jsonb_build_object('rules', wb.rules(), 'visitors', wb.visitors_now(wid, today, mnow)))::json;
end $function$;

CREATE OR REPLACE FUNCTION public.wb_tea(spell text, act text, tower uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); tc jsonb := wb.cfg('econ')->'teacups'; t wb.towers; there wb.towers;
        o record; n int := 0; today date := wb.pacific_day(now());
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  if act = 'kettle' then
    -- the wizard puts the kettle on: a pot every half a minute, a little Tea right away
    if t.kettle_at > now() - make_interval(secs => (tc->>'kettle_secs')::int) then perform wb.fail('The kettle is still boiling. Give it a moment.'); end if;
    if t.tea >= 0.999 then perform wb.fail('Everyone already has a full cup.'); end if;
    -- a cup before the storm: the kettle does more while trouble is on the way
    update wb.towers set tea = least(1, tea + case when wb.dread(w.id, now()) > 0 then (tc->>'kettle_dread')::float else (tc->>'kettle')::float end),
      kettle_at = now() where wizard_id = w.id;
  elsif act = 'pot' then
    -- send a pot of Tea to a neighbour within your reach
    if tower is null or tower = w.id then perform wb.fail('Send a pot to a neighbour. Your own kettle is on the Hearth.'); end if;
    there := wb.settle(tower);
    if there.wizard_id is null then perform wb.fail('There is no tower there.'); end if;
    if sqrt(power(there.x - t.x, 2) + power(there.y - t.y, 2)) > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
    if t.mana < (tc->>'pot_mana')::float then perform wb.fail(format('A pot of Tea takes %s Mana to send.', tc->>'pot_mana')); end if;
    if exists (select 1 from wb.tea_pots p where p.from_id = w.id and p.to_id = tower and p.at > now() - interval '1 hour') then
      perform wb.fail('You sent them a pot within the hour. Let them drink it first.'); end if;
    update wb.towers set mana = mana - (tc->>'pot_mana')::float where wizard_id = w.id;
    update wb.towers set tea = least(1, tea + (tc->>'pot')::float) where wizard_id = tower;
    insert into wb.tea_pots (from_id, to_id) values (w.id, tower);
    insert into wb.chronicle (text, kind, wizard_id) values
      (format('In this year %s sent a pot of Tea over to the tower of %s, still warm.', w.name, (select name from wb.wizards where id = tower)), 'tower', tower);
    return wb.tower_view(tower, w.id);
  elsif act = 'party' then
    -- the Tea Room throws a party once a day: every tower in reach gets a top-up
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = 'tearoom') then perform wb.fail('A tea party needs a Tea Room.'); end if;
    if t.party_day is not distinct from today then perform wb.fail('One tea party a day. The sandwiches need time.'); end if;
    update wb.towers set party_day = today where wizard_id = w.id;
    for o in select tw.wizard_id, wz.name from wb.towers tw join wb.wizards wz on wz.id = tw.wizard_id
             where sqrt(power(tw.x - t.x, 2) + power(tw.y - t.y, 2)) <= wb.reach(w.id) loop
      -- the host's own apprentices get twice the cheer while they are dreading something
      update wb.towers set tea = least(1, tea + (tc->>'party')::float
        * case when o.wizard_id = w.id and wb.dread(w.id, now()) > 0 then (tc->>'party_dread')::float else 1 end) where wizard_id = o.wizard_id;
      insert into wb.tea_notes (apprentice_id, day, text)
        select a.id, today, case when o.wizard_id = w.id
          then 'We threw a tea party in the Tea Room. Tiny sandwiches, and nobody fought over the last one. Almost nobody.'
          else format('Went to a tea party at %s''s Tea Room. Tiny sandwiches! I put two in my pocket for later.', w.name) end
        from wb.apprentices a where a.wizard_id = o.wizard_id and a.away_since is null;
      if o.wizard_id <> w.id then
        n := n + 1;
        insert into wb.chronicle (text, kind, wizard_id) values
          (format('In this year %s threw a tea party, and the apprentices of %s came home full of tiny sandwiches.', w.name, o.name), 'tower', o.wizard_id);
      end if;
    end loop;
    insert into wb.chronicle (text, kind, wizard_id) values (format('In this year %s threw a tea party in the Tea Room, %s', w.name,
      case n when 0 then 'and nobody else came, but the cakes were lovely.' when 1 then 'and a neighbouring tower came along.' else format('and %s neighbouring towers came along.', n) end), 'tower', w.id);
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $function$;

CREATE OR REPLACE FUNCTION wb.mood_now(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select greatest(0, wb.mood_level(coalesce((select t.tea from wb.towers t where t.wizard_id = wid), 0.7),
    (select coalesce(sum(wb.mess_level(f.mess_until, now(), wb.mess_fade(wb.tower_stats(wid)))), 0)::int from wb.floors f where f.wizard_id = wid),
    wb.comfort((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = wid)),
    wb.dread(wid, now()), wb.relief(wid, now()))
  -- someone going through a hard time weighs on everyone a little
  - least((wb.cfg('econ')#>>'{mood,hard_max}')::float,
          (wb.cfg('econ')#>>'{mood,hard}')::float * (select count(*) from wb.apprentices a where a.wizard_id = wid and wb.hard_now(a.id, wb.game_day(now())))))
$function$;

CREATE OR REPLACE FUNCTION wb.schedule_bigbad()
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; last_at timestamptz; wk timestamp; arrive timestamptz; v wb.bigbad_variants; k wb.bigbad_kinds; local timestamp; hr text;
        last_slot int; mins int; tries int := 0; slot_m int := 60 * (wb.cfg('econ')->>'bb_slot_hours')::int;
begin
  select arrives_at into last_at from wb.bigbads order by arrives_at desc limit 1;
  last_slot := case when last_at is null then null else floor(extract(epoch from (last_at at time zone 'America/Los_Angeles')::time) / 60 / slot_m)::int end;
  -- the Monday that starts the Big Bad's week, Pacific time
  wk := date_trunc('week', (coalesce(last_at + interval '7 days', now() + interval '1 day')) at time zone 'America/Los_Angeles');
  loop
    loop
      mins := 300 + floor(random() * 1140)::int;
      tries := tries + 1;
      exit when last_slot is null or mins / slot_m <> last_slot or tries > 50;
    end loop;
    arrive := (wk + make_interval(days => floor(random() * 7)::int, mins => mins)) at time zone 'America/Los_Angeles';
    -- always forecast more than a day ahead, so the Dread (econ.mood.bigbad_h) builds from nothing
    exit when arrive > now() + make_interval(hours => (wb.cfg('econ')#>>'{mood,bigbad_h}')::int + 1);
    wk := wk + interval '7 days';
  end loop;
  select * into v from wb.bigbad_variants x
    where x.key not in (select variant from wb.bigbads order by arrives_at desc limit 12) order by random() limit 1;
  if v.key is null then select * into v from wb.bigbad_variants order by random() limit 1; end if;
  select * into k from wb.bigbad_kinds where key = v.kind;
  insert into wb.bigbads (variant, arrives_at) values (v.key, arrive) returning * into b;
  local := arrive at time zone 'America/Los_Angeles';
  hr := to_char(local, 'FMHH12') || case when to_char(local, 'MI') = '00' then ' o''clock' else ':' || to_char(local, 'MI') end
        || case when extract(hour from local) < 12 then ' in the morning' when extract(hour from local) < 18 then ' in the afternoon' else ' in the evening' end;
  insert into wb.chronicle (text, kind) values (format('Be it known that %s shall come upon the land on %s at %s, Pacific reckoning. %s',
    v.name, to_char(local, 'FMDay "the" FMDDth "of" FMMonth'), hr, k.hint), 'bigbad');
  return b;
end $function$;
