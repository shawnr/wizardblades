-- The Arsenal: Blades become named battlemage gear (Shawn, Dec 19 2026).
-- The tower still holds one total (wb.towers.blades, shown as the Arsenal), and every battle sum reads it as before.
-- Beside it, wb.towers.gear says how much of each kind: each floor makes its own gear, losses come out of the mix in proportion.

alter table wb.towers add column if not exists gear jsonb not null default '{}';

-- more floors make a little gear (a tenth or a twentieth of a Forge, so a typical tower is about 10% tougher, never weaker); names, sources, loss lines and readiness words for the screen
update wb.config set value = jsonb_set(value, '{blades}', value->'blades' || '{
    "workshop": 0.005, "rooftop": 0.005, "laundry": 0.005, "hatroom": 0.005,
    "kitchen": 0.0025, "tearoom": 0.0025, "pantry": 0.0025}'::jsonb)
  || '{"gear": {
    "kinds": [
      {"key": "swordstaff", "name": "Sword-staffs", "one": "sword-staff", "many": "sword-staffs", "from": ["forge"],
       "says": "A staff with a sword on the end, or a sword with a staff on the end. Nobody agrees.", "lost": "got bent"},
      {"key": "wandsword", "name": "Wand-swords", "one": "wand-sword", "many": "wand-swords", "from": ["workshop"],
       "says": "Point it, then point it harder.", "lost": "snapped at the wand end"},
      {"key": "broom", "name": "Battle brooms", "one": "battle broom", "many": "battle brooms", "from": ["rooftop"],
       "says": "Flying brooms with the bristles reinforced, mostly.", "lost": "came back bald"},
      {"key": "carpet", "name": "Flying war carpets", "one": "flying war carpet", "many": "flying war carpets", "from": ["laundry"],
       "says": "Magic carpets that fly into battle. Beaten on the washing line until they started beating back.", "lost": "flew off to sulk on the roof"},
      {"key": "tea", "name": "Dangerously bitter tea", "one": "pot of dangerously bitter tea", "many": "pots of dangerously bitter tea", "from": ["kitchen", "tearoom", "pantry"],
       "says": "Stewed for nine hours. One sip and the band reconsiders. Brewed on the side, so it never costs anyone their cuppa.", "lost": "got drunk, every drop"},
      {"key": "hat", "name": "Battle hats", "one": "battle hat", "many": "battle hats", "from": ["hatroom"],
       "says": "Pointy, padded, and very hard to take seriously until one hits you.", "lost": "got squashed"}
    ],
    "all": ["armory", "trophy"],
    "ready": [[2, "Bristling"], [1.4, "Ready"], [0.9, "Could go either way"], [0.6, "Thin"], [0, "Bare"]]
  }}'::jsonb
where key = 'econ';

-- scale a gear mix so it adds up to the Arsenal; an Arsenal with no mix yet is all sword-staffs
create or replace function wb.gear_fit(g jsonb, total double precision) returns jsonb language sql immutable as $$
  select case
    when coalesce(total, 0) <= 0 then '{}'::jsonb
    when coalesce((select sum(v::float) from jsonb_each_text(coalesce(g, '{}')) x(k, v)), 0) <= 0 then jsonb_build_object('swordstaff', total)
    else (select jsonb_object_agg(x.k, x.v::float * total / s.n)
            from jsonb_each_text(g) x(k, v), (select sum(v::float) n from jsonb_each_text(g) y(k, v)) s
           where x.v::float > 0)
  end
$$;
-- add new gear by shares (from wb.rates); no shares (a gift, say) goes to the sword-staffs
create or replace function wb.gear_add(g jsonb, shares jsonb, amt double precision) returns jsonb language plpgsql immutable as $$
declare k text; v double precision; out_ jsonb := coalesce(g, '{}');
begin
  if coalesce(amt, 0) = 0 then return out_; end if;
  if shares is null or shares = '{}'::jsonb then shares := '{"swordstaff": 1}'; end if;
  for k, v in select x.k, x.v::float from jsonb_each_text(shares) x(k, v) loop
    out_ := out_ || jsonb_build_object(k, greatest(0, coalesce((out_->>k)::float, 0) + amt * v));
  end loop;
  return out_;
end $$;
revoke all on function wb.gear_fit(jsonb, double precision), wb.gear_add(jsonb, jsonb, double precision) from public, anon, authenticated;

-- what is already on the racks was all made in the Forge
update wb.towers set gear = jsonb_build_object('swordstaff', blades) where blades > 0 and gear = '{}'::jsonb;

-- words that said Blades now say Arsenal
update wb.upgrades set does = 'The whole Arsenal counts 10% more against invaders a level.' where key = 'whetstones';
update wb.defense_kinds set does = 'Slows the band down so the Arsenal lands twice.' where key = 'bramble';
update wb.spell_kinds set does = 'Hits harder the bigger your Arsenal.' where key = 'blade_storm';
update wb.spell_kinds set does = 'Every sword-staff, broom and bitter pot in your Arsenal strikes hard this wave.' where key = 'polishing_frenzy';
update wb.shop_items set does = '10 pieces of gear for their Arsenal.' where key = 'whetstone';
update wb.shop_items set does = 'A random handful of Mana, Lore or Arsenal gear.' where key = 'crate';
update wb.tea_chaos set text = 'three apprentices tried to brew tea in the Forge, and now the sword-staffs smell of bergamot' where text ilike '%Blades smell of bergamot%';

-- wb.rates: each floor's gear, as shares of the new Arsenal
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
        g jsonb := '{}'; gsum double precision; c double precision; gk text;
        mk jsonb := coalesce((select jsonb_object_agg(gf, gq->>'key') from jsonb_array_elements(e#>'{gear,kinds}') gq, jsonb_array_elements_text(gq->'from') gf), '{}');
        gall jsonb := coalesce(e#>'{gear,all}', '[]');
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
    if e->'blades' ? kinds[i] then
      c := s * (e->'blades'->>kinds[i])::float * a * mood * roof * mig; blades := blades + c;
      -- the Arsenal: each floor makes its own gear; the Armory and Trophy Room a little of everything
      if gall ? kinds[i] then
        for gk in select gq->>'key' from jsonb_array_elements(e#>'{gear,kinds}') gq loop
          g := g || jsonb_build_object(gk, coalesce((g->>gk)::float, 0) + c / jsonb_array_length(e#>'{gear,kinds}'));
        end loop;
      elsif mk ? kinds[i] then g := g || jsonb_build_object(mk->>kinds[i], coalesce((g->>(mk->>kinds[i]))::float, 0) + c);
      end if;
    end if;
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
  -- what share of the new gear is which kind
  gsum := (select coalesce(sum(x.gval::float), 0) from jsonb_each_text(g) x(gname, gval));
  if gsum > 0 then g := (select jsonb_object_agg(x.gname, x.gval::float / gsum) from jsonb_each_text(g) x(gname, gval)); end if;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades, 'gear', g,
    'tea', sign(target - t.tea) * least(abs(target - t.tea), (tc->>'drift')::float / 60), 'tea_target', target, 'brew', brew, 'drink', drink, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood, 'mess_pts', mess_pts, 'threat', threat, 'comfort', comfort, 'dread', dread, 'relief', relief, 'works', to_jsonb(works), 'feast', fe > 1);
end $function$;;

-- wb.settle: the gear mix follows the Arsenal, and grows with it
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
  t.gear := wb.gear_fit(t.gear, t.blades);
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
      t.gear := wb.gear_add(t.gear, r->'gear', dt * (r->>'blades')::float);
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
  update wb.towers set mana = t.mana, lore = t.lore, odd = t.odd, blades = t.blades, gear = t.gear, minions = t.minions, tea = t.tea,
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring, queue = t.queue, research = t.research, levels = t.levels,
    tea_low_since = t.tea_low_since, tea_ok_since = t.tea_ok_since, chaos_hour = t.chaos_hour,
    duty_day = t.duty_day, duty_id = t.duty_id, duty_mult = t.duty_mult, tea_away = t.tea_away, tea_guests = t.tea_guests where wizard_id = wid;
  return t;
end $function$;;

-- wb.tower_view: the gear in the Arsenal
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
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'gear', wb.gear_fit(t.gear, t.blades), 'tea', t.tea, 'minions', t.minions,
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
end $function$;;

-- wb.rules: gear names and readiness words for the screen
CREATE OR REPLACE FUNCTION wb.rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'moods', jsonb_build_object('calm', (e#>>'{teacups,calm}')::float, 'fine', (e#>>'{teacups,fine}')::float, 'jittery', (e#>>'{teacups,jittery}')::float),
    'tidy_mana', (e->>'tidy_mana')::int,
    'help', e->'help_sizes',
    'waves', (e->>'siege_waves')::int, 'wave_minutes', (e->>'wave_minutes')::int,
    'feast_pct', round((e->>'bb_feast_pct')::numeric * 100), 'feast_hours', (e->>'bb_feast_hours')::int,
    'rally_pct', round((e->>'rally')::numeric * 100), 'rally_each_pct', round((e->>'rally_each')::numeric * 100),
    'gear', e->'gear',
    'clock', wb.cfg('clock'))
  from (select wb.cfg('econ') e) c
$function$;;

-- wb_shop: the Mystery Crate says what it gave
CREATE OR REPLACE FUNCTION public.wb_shop(spell text, item text, tower uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); mine wb.towers; there wb.towers; i wb.shop_items; price int; ef jsonb; who bigint; whon text;
        pname text; extra text := ''; r double precision; tgt uuid;
begin
  if w.id is null then return wb.denied(); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'shop', 60, '1 hour') then perform wb.fail('The shopkeeper needs a little sit-down. Try again later.'); end if;
  select * into i from wb.shop_items s where s.key = wb_shop.item;
  if i.key is null then perform wb.fail('The shop has never heard of that.'); end if;
  -- the Joke Shop's pranks need one in your own tower
  if i.effect ? 'needs' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = i.effect->>'needs') then
    perform wb.fail(format('That one needs a %s in your tower.', wb.floor_name(i.effect->>'needs')));
  end if;
  price := wb.shop_price(i.price, wb.tower_stats(w.id));
  ef := i.effect;
  if i.kind = 'decoration' then
    if exists (select 1 from wb.decor d where d.wizard_id = w.id and d.key = i.key) then perform wb.fail('Your tower already has one.'); end if;
    if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
    insert into wb.decor (wizard_id, key) values (w.id, i.key);
    update wb.towers set odd = odd - price where wizard_id = w.id;
    return wb.tower_view(w.id, w.id);
  end if;
  -- pranks and gifts go to another wizard
  if tower is null or tower = w.id then perform wb.fail('Pranks and gifts are for other wizards.'); end if;
  select * into there from wb.towers t where t.wizard_id = tower;
  if there.wizard_id is null then perform wb.fail('There is no tower there.'); end if;
  if i.kind = 'prank' then
    if (select z.no_pranks from wb.wizards z where z.id = tower) then perform wb.fail('A No Pranks gnome stands guard here. Send a gift instead.'); end if;
    if not wb.prank_ready(w.id) then perform wb.fail('One prank a day. Your next one is ready tomorrow.'); end if;
    if exists (select 1 from wb.sent_items s where s.to_id = tower and s.item = i.key and s.until > now()) then
      perform wb.fail('They already have one of those. Try something else.');
    end if;
  end if;
  if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
  there := wb.settle(tower);   -- what they made before it arrived, at the old rates
  update wb.towers set odd = odd - price where wizard_id = w.id;
  insert into wb.sent_items (item, from_id, to_id, until) values (i.key, w.id, tower, now() + make_interval(hours => coalesce((ef->>'hours')::int, 0)));
  -- what it does right away
  if ef ? 'give' then
    update wb.towers set mana = mana + coalesce((ef#>>'{give,mana}')::float, 0), lore = lore + coalesce((ef#>>'{give,lore}')::float, 0),
      blades = blades + coalesce((ef#>>'{give,blades}')::float, 0) where wizard_id = tower;
  end if;
  if ef ? 'tea' then update wb.towers set tea = greatest(tea, (ef->>'tea')::float) where wizard_id = tower; end if;
  if ef ? 'tea_up' then update wb.towers set tea = least(1, tea + (ef->>'tea_up')::float) where wizard_id = tower; end if;
  if ef ? 'decor' then insert into wb.decor (wizard_id, key) values (tower, ef->>'decor') on conflict do nothing; end if;
  if ef ? 'crate' then
    r := random();
    if r < 0.34 then extra := (60 + floor(random() * 61))::int || ' Mana'; update wb.towers set mana = mana + split_part(extra, ' ', 1)::int where wizard_id = tower;
    elsif r < 0.67 then extra := (20 + floor(random() * 21))::int || ' Lore'; update wb.towers set lore = lore + split_part(extra, ' ', 1)::int where wizard_id = tower;
    else extra := (8 + floor(random() * 8))::int || ' pieces of Arsenal gear'; update wb.towers set blades = blades + split_part(extra, ' ', 1)::int where wizard_id = tower; end if;
  end if;
  -- an apprentice of theirs takes it to heart
  if ef ? 'pet' or ef ? 'diary' then
    select a.id, a.name into who, whon from wb.apprentices a where a.wizard_id = tower and a.away_since is null order by random() limit 1;
    if who is not null and ef ? 'pet' then
      pname := ef->'pet'->'names'->>(floor(random() * jsonb_array_length(ef->'pet'->'names')))::int;
      insert into wb.pets (apprentice_id, kind, name, from_id) values (who, ef#>>'{pet,kind}', pname, w.id);
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.game_day(now()),
        format('A present came from %s today: %s. I have called it %s.', w.name,
          case ef#>>'{pet,kind}' when 'frog' then 'a frog' when 'cat' then 'a cat, or rather I came with the cat' else 'a very good stick' end, pname));
      extra := whon;
    elsif who is not null then
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.game_day(now()), ef->>'diary');
    end if;
    if extra = '' then extra := 'somebody'; end if;
  end if;
  -- their tower log hears of it
  if ef ? 'forecast' then
    insert into wb.chronicle (text, kind, wizard_id) values ((select f.text from wb.fake_forecasts f order by random() limit 1), 'tower', tower);
  end if;
  if i.log is not null then
    insert into wb.chronicle (text, kind, wizard_id) values ('In this year ' || format(i.log, w.name, extra), 'tower', tower);
  end if;
  return wb.tower_view(tower, w.id);
end $function$;;


