-- The world Chronicle stops opening its lines with "In this year" too (Shawn, Dec 23), like the tower logs in
-- 20261223205000. The functions are copies of docs/db/functions/ with only the wording of those lines changed.
-- wb.foes and wb.bigbad_variants keep the phrase: the battle result card and the emails tell one story at a
-- time. A Big Bad's line drops it on its way into the Chronicle.

CREATE OR REPLACE FUNCTION public.wb_join(card text, name text, look jsonb, hold text DEFAULT NULL::text, early text DEFAULT NULL::text, email text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare nm text := wb.clean(name, 40); em text := lower(trim(coalesce(wb_join.email, ''))); sp text; wid uuid; ttl text; tok text; founder boolean := wb.early_ok(early); n int;
begin
  if wb.sha('join:' || coalesce(card, '')) <> (wb.cfg('card_hash') #>> '{}') then perform wb.fail('The card does not match. The committee regrets.'); end if;
  if early is not null and not wb.doors_open() and not wb.allow(wb.client(), 'early', 60, interval '1 hour') then
    perform wb.fail('Too many guesses. The gate will listen again in an hour.');
  end if;
  if not wb.doors_open(early) then perform wb.fail('The gate opens at the solstice. Until then the committee receives no new wizards.'); end if;
  if nm = '' then perform wb.fail('Every wizard needs a name.'); end if;
  if wb.is_blocked(nm) then perform wb.fail('The Hourglass will not record that name. Try another.'); end if;
  if not wb.look_ok(look) then perform wb.fail('That wizard cannot be made.'); end if;
  if em = '' then perform wb.fail('Every wizard needs an email, so a crow can find you.'); end if;
  if not wb.email_ok(em) then perform wb.fail('That does not look like an email address.'); end if;
  n := wb.email_used(em);
  if not founder and n >= wb.email_cap(em) then
    perform wb.fail('That address already has a wizard. Lost its Spell of Return? A crow can bring you a new one from the front door.');
  end if;
  if not wb.allow('all', 'join', 60, interval '1 hour') then perform wb.fail('Too many new wizards at once. Try again soon.'); end if;
  loop
    sp := wb.new_spell();
    exit when not exists (select 1 from wb.wizards where spell_hash = wb.sha(sp));
  end loop;
  -- the title the maker rolled and is holding, or any free one
  select t.title into ttl from wb.titles t where t.hold = wb_join.hold and t.held_until > now() and t.used_at is null for update;
  if ttl is null then
    select t.title into ttl from wb.titles t where t.used_at is null and (t.held_until is null or t.held_until < now()) order by random() limit 1 for update skip locked;
  end if;
  if ttl is null then perform wb.fail('The Hourglass has run out of titles. Tell the committee.'); end if;
  insert into wb.wizards (name, title, look, spell_hash)
    values (nm, ttl, wb.look_clean(look), wb.sha(sp))
    returning id into wid;
  update wb.titles set used_by = wid, used_at = now(), hold = null, held_until = null where title = ttl;
  insert into wb.emails (wizard_id, email, level, confirmed) values (wid, em, 'bigbad', false) returning token into tok;
  if wb.allow('to:' || em, 'confirm', 3, interval '1 day') then
    insert into wb.outbox (to_email, subject, body, kind) values (em, 'Confirm your crow',
      format(E'Greetings, %s.\n\nYour wizard has come through the gate. Confirm this address, so a crow can bring you a new Spell of Return if you ever lose yours:\n\nhttps://wizardblades.com/play/mail.html?t=%s&confirm=1\n\nIf you did not make a wizard, ignore this and no crow will trouble you again.', nm, tok), 'confirm');
  end if;
  insert into wb.chronicle (text, kind) values (format('The wizard %s %s came into the world, wearing a hat of the %s kind.', nm, ttl, look->>'hat'), 'join');
  perform wb.tell_founder(format('A new wizard: %s %s', nm, ttl),
    format(E'%s %s just came through the gate. They are in the Chronicle now.\n\nTheir address: %s%s\n\nIf you do not know who this is, the Founder''s bench can tell you more.', nm, ttl, em,
      case when n > 0 then format(' (wizard number %s on this address)', n + 1) else '' end));
  return json_build_object('id', wid, 'spell', sp, 'title', ttl);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_forget(spell text, name text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  if lower(trim(coalesce(wb_forget.name, ''))) <> lower(trim(w.name)) then
    perform wb.fail('Type your wizard''s name exactly to confirm.');
  end if;
  delete from wb.wizards where id = w.id;
  insert into wb.chronicle (text, kind) values (format('The wizard %s packed a small bag and wandered off the map. The scaffolding was taken down by morning.', w.name), 'leave');
  return json_build_object('ok', true);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_tidy(spell text, tower uuid, idx integer, levels integer DEFAULT 1)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); mine wb.towers; there wb.towers; fl wb.floors; d double precision; fade double precision;
  lv int; n int; cost double precision;
begin
  if w.id is null then return wb.denied(); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into there from wb.towers where wizard_id = tower;
  select * into fl from wb.floors f where f.wizard_id = tower and f.idx = wb_tidy.idx for update;
  fade := wb.mess_fade(wb.tower_stats(tower));
  lv := case when fl.wizard_id is null then 0 else wb.mess_level(fl.mess_until, now(), fade) end;
  if lv = 0 then perform wb.fail('That floor is as tidy as it gets.'); end if;
  d := sqrt(power(there.x - mine.x, 2) + power(there.y - mine.y, 2));
  if d > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
  -- never more levels than the mess has, and at least one
  n := least(lv, greatest(1, coalesce(levels, 1)));
  cost := (e->>'tidy_mana')::float * n;
  if mine.mana < cost then perform wb.fail(format('Tidying up takes %s Mana.', cost)); end if;
  update wb.towers set mana = mana - cost where wizard_id = w.id;
  -- each level mopped takes the mess down one level
  update wb.floors set mess = case when mess_until - make_interval(secs => fade * n) > now() then mess end,
    mess_until = case when mess_until - make_interval(secs => fade * n) > now() then mess_until - make_interval(secs => fade * n) end
  where wizard_id = tower and floors.idx = wb_tidy.idx;
  if tower <> w.id then
    insert into wb.chronicle (text, kind)
    select x.t, 'help' from (select format('%s came over to help %s tidy up, and brought a mop.', w.name, (select name from wb.wizards where id = tower)) t) x
    where not exists (select 1 from wb.chronicle c where c.kind = 'help' and c.at > now() - interval '1 hour' and c.text = x.t);
  end if;
  return wb.tower_view(tower, w.id);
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
          format('The apprentices of %s learned to conjure minions, and the tower grew noisy.', w.name), 'tower');
      end if;
      if t.building is not null then
        t.building := jsonb_set(t.building, '{done}', to_jsonb(least((t.building->>'need')::float, (t.building->>'done')::float + dt * (r->>'stones')::float)));
        if (t.building->>'done')::float >= (t.building->>'need')::float then
          kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
          insert into wb.chronicle (at, text, kind) values (t.settled_at + make_interval(secs => i * dt * 60),
            format('%s %s was raised upon the tower of %s.', case when wb.floor_name(t.building->>'kind') ~ '^[AEIOU]' then 'An' else 'A' end, wb.floor_name(t.building->>'kind'), w.name), 'tower');
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('The tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
          t.building := null;
        end if;
      end if;
      -- scribes turn the pages of the current research; the Archivist starts the next one on the reading list
      if t.research is not null then
        t.research := jsonb_set(t.research, '{done}', to_jsonb(least((t.research->>'need')::float, (t.research->>'done')::float + dt * (r->>'pages')::float)));
      end if;
      t := wb.finish_research(t, w, t.settled_at + make_interval(secs => i * dt * 60));
      if t.archivist and t.research is null then t := wb.archivist_picks(t); end if;
      -- the Foreman builds what is on his list, in order; with nothing on it the builders stop and wait for you
      if t.foreman and t.building is null and coalesce(array_length(t.queue, 1), 0) > 0
         and t.mana >= wb.kind_cost(kinds, t.queue[1]) then
        nf := array_length(kinds, 1);
        t.mana := t.mana - wb.kind_cost(kinds, t.queue[1]);
        t.building := jsonb_build_object('kind', t.queue[1], 'need', wb.floor_work(nf), 'done', 0, 'by', 'queue');
        t.queue := t.queue[2:];
      end if;
    end loop;
    perform set_config('wb.lvls', '', true);
  end if;
  -- a floor whose last stone was laid by hand
  if t.building is not null and (t.building->>'done')::float >= (t.building->>'need')::float then
    kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
    insert into wb.chronicle (text, kind) values (format('%s %s was raised upon the tower of %s.', case when wb.floor_name(t.building->>'kind') ~ '^[AEIOU]' then 'An' else 'A' end, wb.floor_name(t.building->>'kind'), w.name), 'tower');
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('The tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
    t.building := null;
  end if;
  -- research finished by hand, and the Archivist starts the next study on the list right away
  t := wb.finish_research(t, w, now());
  if t.archivist and t.research is null then t := wb.archivist_picks(t); end if;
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
    insert into wb.chronicle (text, kind) values (format('The apprentice %s came to the tower of %s, and %s.', coalesce(nm, 'Nobody'), w.name, q), 'apprentice');
    named := named + 1;
  end loop;
  -- apprentices off for tea, and home again
  t := wb.tea_moves(t, w, upto);
  t.settled_at := upto;
  update wb.towers set mana = t.mana, lore = t.lore, odd = t.odd, blades = t.blades, gear = t.gear, minions = t.minions, tea = t.tea,
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring, queue = t.queue, study_queue = t.study_queue, research = t.research, levels = t.levels,
    tea_low_since = t.tea_low_since, tea_ok_since = t.tea_ok_since, chaos_hour = t.chaos_hour,
    duty_day = t.duty_day, duty_id = t.duty_id, duty_mult = t.duty_mult, tea_away = t.tea_away, tea_guests = t.tea_guests where wizard_id = wid;
  return t;
end $function$;

CREATE OR REPLACE FUNCTION wb.resolve_invasion(iid bigint)
 RETURNS wb.invasions
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.invasions; f wb.foes; odds jsonb; oc text; t wb.towers; w wb.wizards; tid uuid;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text; helpers text;
        d_mana double precision; d_blades double precision; d_odd double precision; d_lore double precision; messes int[]; hours double precision; nf int; pl record;
        b_luck double precision; b_size double precision; b_scared double precision; b_power double precision; b_ratio double precision; wis double precision := 0; gw double precision := 0; gs double precision := 0; gg double precision := 0;
begin
  select * into v from wb.invasions where id = iid for update;
  if v.outcome is not null then return v; end if;
  select * into f from wb.foes where key = v.foe;
  foreach tid in array coalesce(v.targets, '{}') loop
    perform wb.settle(tid, greatest(v.arrives_at, (select settled_at from wb.towers where wizard_id = tid)));
    wis := greatest(wis, coalesce((wb.tower_stats(tid)->>'wisdom')::float, 0));
    -- what the gear did, for the result card
    gw := gw + coalesce((wb.gear_perks(tid)->>'ward')::float, 0); gg := gg + coalesce((wb.gear_perks(tid)->>'guard')::float, 0);
    gs := gs + coalesce((wb.gear_perks(tid)->>'scare')::float, 0);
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
    end if;
    -- a Standoff leaves one floor Untidy; Shenanigans mess up two floors (more in big towers)
    if (e->'attack_messes'->>oc)::int > 0 then
      select array_agg(idx) into messes from (
        select idx from wb.floors where wizard_id = tid and idx > 0 order by random()
        limit least((e->>'mess_max')::int, (e->'attack_messes'->>oc)::int + case when oc = 'shenanigans' then wb.veteran(nf) else 0 end)) m;
      perform wb.add_mess(tid, m, 1, f.mark, v.arrives_at) from unnest(coalesce(messes, '{}')) m;
      hours := case when messes is not null then wb.mess_hours(tid) end;   -- how long each level lasts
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
    -- the thank-you Odd Thing is for real help from another tower: at least the smallest help the page offers
    if oc = 'rout' and not (pl.wizard_id = any(v.targets))
       and (pl.mana >= (select min((h->>'mana')::float) from jsonb_array_elements(e->'help_sizes') h where h ? 'mana')
            or pl.blades >= (select min((h->>'blades')::float) from jsonb_array_elements(e->'help_sizes') h where h ? 'blades')) then
      update wb.towers set odd = odd + 1 where wizard_id = pl.wizard_id;
    end if;
    if oc = 'rout' then update wb.towers set mana = mana + pl.mana * (e->>'pledge_refund')::float where wizard_id = pl.wizard_id; end if;
  end loop;
  -- the chronicle notes it only when someone came to help: that is the news
  select string_agg(z.name, ' and ' order by z.name) into helpers from wb.pledges p join wb.wizards z on z.id = p.wizard_id
    where p.invasion_id = iid and not (p.wizard_id = any(v.targets));
  if helpers is not null then
    insert into wb.chronicle (at, text, kind) values (v.arrives_at,
      format('%s came against the tower of %s, and %s sent help from afar%s', f.name, coalesce(hero_name, 'a wizard'), helpers,
        case oc when 'rout' then ', and the band was put to flight.' when 'standoff' then '. Nobody won, but nobody minded.' else '. It was not enough, and there was a terrible mess.' end), 'help');
  end if;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'threat';
  update wb.invasions set size = b_size, power = b_power, scared = b_scared, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object(
      'wisdom',   jsonb_build_object('warned', round(((e->>'attack_warn_minutes')::float + (e->>'attack_warn_per_wisdom')::float * wis)::numeric), 'ward', round(v.ward::numeric, 1)),
      'mischief', jsonb_build_object('scared', round(b_scared::numeric), 'size', round(b_size::numeric)),
      'might',    jsonb_build_object('defense', round((b_power - v.ward)::numeric), 'odds', round(b_ratio::numeric, 2)),
      'luck',     round(b_luck::numeric, 3),
      'gear',     jsonb_build_object('ward', round(gw::numeric), 'guard', round(gg::numeric),
                    'carried', round(least(b_scared, b_size * gs)::numeric),
                    'poured', exists (select 1 from wb.pours x where x.invasion_id = iid)),
      -- the fight at the gate: who struck, how often, and what it did
      'strikes',  (select case when count(*) > 0 then jsonb_build_object('n', count(*), 'power', round(sum(x.power)::numeric),
                     'scared', round(least(b_scared, b_size * sum(x.scare))::numeric), 'who', jsonb_agg(distinct z.name)) end
                   from wb.strikes x join wb.wizards z on z.id = x.wizard_id where x.invasion_id = iid),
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
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; bk wb.bigbad_kinds; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; hero_id uuid; hero_name text; nf int; i int; nwaves int := (e->>'siege_waves')::int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision; hours double precision;
        b_luck double precision; b_size double precision; b_power double precision; b_ratio double precision;
        tea_back double precision; cut int; all_tidy boolean; feast boolean; best double precision := -1; d_lore double precision; nmess int; fl int; ups int[];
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
  oc := case when b_ratio >= (e->>'rout_at')::float then 'rout'
             when b_ratio >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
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
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, lore, mess_floors, mess_levels, mess_hours) values (bid, t.wizard_id, p, true, d_mana, d_odd, d_lore, messes, nmess, hours);
  end loop;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'bb_threat';
  insert into wb.chronicle (at, text, kind) values (b.arrives_at,
    wb.fill(wb.log_line(case oc when 'rout' then format(v.rout, coalesce(hero_name, 'Nobody in particular')) when 'standoff' then v.standoff else v.mess end), '{}'), 'bigbad');
  update wb.bigbads set size = b_size, power = b_power, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object('ward', round(b.ward::numeric), 'stat', bk.stat, 'odds', round(b_ratio::numeric, 2), 'luck', round(b_luck::numeric, 3),
      'waves', b.waves, 'rewrite', b.rewrite and b_ratio < (e->>'rout_at')::float and b_ratio >= (e->>'standoff_at')::float,
      'spells', (select count(*) from wb.siege_casts x where x.bigbad_id = bid),
      'live', (select count(distinct z.wizard_id) from wb.siege_seen z where z.bigbad_id = bid),
      'tidied', all_tidy, 'feast', feast)
  where id = bid returning * into b;
  -- the siege's own bookkeeping isn't needed once the chronicle has it
  delete from wb.siege_seen where bigbad_id = bid;
  return b;
end $function$;

-- lines already in the Chronicle (a Big Bad's never opens with a name, so it can always take a capital)
update wb.chronicle set text = wb.fill(wb.log_line(text), '{}') where kind = 'bigbad' and text like 'In this year %';
update wb.chronicle set text = wb.log_line(text) where kind <> 'announce' and text like 'In this year %';
