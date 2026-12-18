-- Review follow-up, batch 4b: wb.settle works out floor levels once, not in each of its up to 240 steps.

create or replace function wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer, upto timestamptz default now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float; tc jsonb := e->'teacups';
        here int := greatest(0, named - coalesce(t.tea_away, 0) + coalesce(t.tea_guests, 0));
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + here;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision := 0.6 + 0.6*t.tea; roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        brew double precision := 0; drink double precision; calm double precision := 0; target double precision; recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
        lvls int[] := coalesce(nullif(current_setting('wb.lvls', true), '')::int[],   -- wb.settle works these out once for all its steps
          (select array_agg(wb.floor_level(f.wizard_id, f.built_at) order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id));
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
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * works[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  -- the Music Room lifts everyone's mood
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'music' then mood := mood + (e->>'music')::float * staff[i] * works[i]; end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1)) * works[i] * (1 + coalesce((kx->>kinds[i])::float, 0));   -- older floors work better, messy ones worse, pranked ones better
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if e->'lore' ? kinds[i] then lore := lore + s * (e->'lore'->>kinds[i])::float * a * mood * roof * wis; end if;
    if tc->'brew' ? kinds[i] then brew := brew + s * (tc->'brew'->>kinds[i])::float * a * men; end if;
    if kinds[i] = 'bathhouse' then calm := calm + (tc->>'bath_calm')::float; end if;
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
  -- Tea: whoever is on the kettle today, against everyone's thirst
  brew := brew * coalesce(t.duty_mult, 1);
  drink := (t.minions * (tc->>'drink_minion')::float + here * (tc->>'drink_named')::float)
           * (1 - least((tc->>'bath_calm_max')::float, calm))
           * greatest(0, 1 - (tc->>'teapot_cut')::float * coalesce((lv->>'teapot')::int, 0));
  target := case when drink <= 0 then 1 else least(1, brew / drink) end;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades,
    'tea', sign(target - t.tea) * least(abs(target - t.tea), (tc->>'drift')::float / 60), 'tea_target', target, 'brew', brew, 'drink', drink, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood, 'works', to_jsonb(works), 'feast', fe > 1);
end $function$;

create or replace function wb.settle(wid uuid, upto timestamp with time zone DEFAULT now())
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
    perform set_config('wb.lvls', coalesce((select array_agg(wb.floor_level(f.wizard_id, f.built_at) order by f.idx)
      from wb.floors f where f.wizard_id = wid), '{}')::text, true);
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
      -- a Frazzled tower has an accident now and then, about once in six hours
      h := floor(extract(epoch from step_at) / 3600);
      if awake and t.tea < (tc->>'jittery')::float and h is distinct from t.chaos_hour then
        t.chaos_hour := h;
        if wb.pick(wid::text || ':' || h || ':chaos', (tc->>'chaos')::int) = 0 then perform wb.tea_chaos_event(wid, step_at); end if;
      end if;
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
