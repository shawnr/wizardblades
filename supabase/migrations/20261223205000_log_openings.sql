-- The tower log no longer opens every line with "In this year" (Shawn, Dec 23). Each line starts with who or
-- what it is about. World news in the Chronicle (births, milestones, help sent, Big Bads) keeps the phrase.
-- The functions below are copies of docs/db/functions/ with only the wording of their log lines changed.

-- a line of the old kind without its opening, for drills (which move world news into a tower log) and old lines
create function wb.log_line(t text) returns text language sql immutable as $$
  select case when t ~ '^In this year (a|the) ' then upper(substr(t, 14, 1)) || substr(t, 15)
              when t like 'In this year %' then substr(t, 14)   -- a name: keep it as its owner spells it
              else t end $$;
revoke all on function wb.log_line(text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.wb_act(spell text, act text, n integer DEFAULT 1, kind text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; b wb.bigbads; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision;
begin
  if w.id is null then return wb.denied(); end if;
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
          (research->>'done')::float + n * boost * (e#>>'{research,click_pages}')::float * (1 + k * (st->>'wisdom')::float)))), click_at = now()
        where wizard_id = w.id;
    elsif act = 'conjure' then
      if t.minions >= wb.beds(nf, w.id) then perform wb.fail('Every nook is full of minions. Build another floor first.'); end if;
      update wb.towers set minions = least(wb.beds(nf, w.id), minions + n * boost * (e->>'click_minions')::float * (1 + k * (st->>'wisdom')::float)), click_at = now() where wizard_id = w.id;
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
    insert into wb.chronicle (text, kind) values (format('%s hired a Foreman, who arrived with a clipboard and opinions.', w.name), 'tower');
  elsif act = 'queue' then
    if not t.foreman then perform wb.fail('Only a Foreman keeps a building queue. Hire one first.'); end if;
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf + coalesce(array_length(t.queue, 1), 0) + (case when t.building is null then 0 else 1 end) < wb.floor_unlock(kind) then
      perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if coalesce(array_length(t.queue, 1), 0) >= wb.queue_slots(t.clipboard) then perform wb.fail('The Foreman''s clipboard is full. Wait for a floor to start, or get a bigger clipboard.'); end if;
    update wb.towers set queue = queue || kind where wizard_id = w.id;
    perform wb.settle(w.id);   -- starts it now if the builders are free and there is Mana
  elsif act = 'unqueue' then
    -- the list may have moved up since the page last looked (the top floor started), so trust the kind over the number
    if kind is not null and t.queue[n] is distinct from kind then n := array_position(t.queue, kind); end if;
    if n is null or n < 1 or n > coalesce(array_length(t.queue, 1), 0) then perform wb.fail('That is not on the Foreman''s list.'); end if;
    -- a floor that was only tall enough to queue because of the one taken off comes off too
    update wb.towers set queue = coalesce((select array_agg(q.k order by q.i) from unnest(t.queue[:n-1] || t.queue[n+1:]) with ordinality q(k, i)
        where nf + (case when t.building is null then 0 else 1 end) + q.i - 1 >= wb.floor_unlock(q.k)), '{}') where wizard_id = w.id;
  elsif act = 'clipboard' then
    if not t.foreman then perform wb.fail('A clipboard is no use without a Foreman to hold it.'); end if;
    if t.clipboard >= jsonb_array_length(e->'clipboard_lore') then perform wb.fail('The Foreman''s clipboard is already as big as a door.'); end if;
    if t.lore < (e->'clipboard_lore'->>t.clipboard)::float then perform wb.fail(format('A bigger clipboard costs %s Lore.', e->'clipboard_lore'->>t.clipboard)); end if;
    update wb.towers set lore = lore - (e->'clipboard_lore'->>t.clipboard)::float, clipboard = clipboard + 1 where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('The Foreman of %s was given a bigger clipboard, and wept openly.', w.name), 'tower');
  elsif act = 'research' then
    select * into u from wb.upgrades where key = kind;
    if u.key is null then perform wb.fail('The scribes have never heard of that.'); end if;
    if u.needs <> '{}' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = any(u.needs)) and coalesce((t.levels->>u.key)::int, 0) = 0
      then perform wb.fail(format('The scribes need a %s to study %s.', wb.floor_name(u.needs[1]), u.name)); end if;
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
    insert into wb.chronicle (text, kind) values (format('%s hired an Archivist, who alphabetized the apprentices.', w.name), 'tower');
  elsif act = 'list_study' then
    -- put a study on the Archivist's reading list; Lore is paid when the study starts
    if not t.archivist then perform wb.fail('Only an Archivist keeps a reading list. Hire one first.'); end if;
    select * into u from wb.upgrades where key = kind;
    if u.key is null then perform wb.fail('The scribes have never heard of that.'); end if;
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind in ('library', 'scriptorium')) then perform wb.fail('Research needs a Library or a Scriptorium.'); end if;
    if u.needs <> '{}' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = any(u.needs)) and coalesce((t.levels->>u.key)::int, 0) = 0
      then perform wb.fail(format('The scribes need a %s to study %s.', wb.floor_name(u.needs[1]), u.name)); end if;
    -- levels done, the one being read and the ones already listed all count
    if coalesce((t.levels->>u.key)::int, 0) + (case when t.research->>'key' = u.key then 1 else 0 end)
       + (select count(*) from unnest(t.study_queue) q where q = u.key) >= u.max
      then perform wb.fail(format('%s will be as good as it gets once the list is read.', u.name)); end if;
    if coalesce(array_length(t.study_queue, 1), 0) >= wb.study_slots(t.reading_list)
      then perform wb.fail('The Archivist''s reading list is full. Wait for a study to start, or get a longer list.'); end if;
    update wb.towers set study_queue = study_queue || u.key where wizard_id = w.id;
    perform wb.settle(w.id);   -- starts it now if the scribes are free and there is Lore
  elsif act = 'unlist_study' then
    if kind is not null and t.study_queue[n] is distinct from kind then n := array_position(t.study_queue, kind); end if;
    if n is null or n < 1 or n > coalesce(array_length(t.study_queue, 1), 0) then perform wb.fail('That is not on the Archivist''s list.'); end if;
    update wb.towers set study_queue = study_queue[:n-1] || study_queue[n+1:] where wizard_id = w.id;
  elsif act = 'longer_list' then
    if not t.archivist then perform wb.fail('A reading list is no use without an Archivist to keep it.'); end if;
    if t.reading_list >= jsonb_array_length(e#>'{research,list_lore}') then perform wb.fail('The Archivist''s reading list already reaches the floor.'); end if;
    if t.lore < (e#>'{research,list_lore}'->>t.reading_list)::float then perform wb.fail(format('A longer reading list costs %s Lore.', e#>'{research,list_lore}'->>t.reading_list)); end if;
    update wb.towers set lore = lore - (e#>'{research,list_lore}'->>t.reading_list)::float, reading_list = reading_list + 1 where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('The Archivist of %s was given a longer reading list, and has not been seen since.', w.name), 'tower');
  elsif act = 'pledge' then
    -- pour Mana into the shared Ward against the coming Big Bad (Wisdom makes each drop count for more)
    select * into b from wb.bigbads where outcome is null and (drill_by is null or drill_by = w.id) order by arrives_at limit 1;
    if b.id is null then perform wb.fail('The horizon is quiet. There is nothing to pledge against yet.'); end if;
    if b.arrives_at <= now() then perform wb.fail('The siege has begun and the Ward is set. Cast a spell instead.'); end if;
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

CREATE OR REPLACE FUNCTION public.wb_defend(spell text, key text, remove boolean DEFAULT false)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); t wb.towers; dk wb.defense_kinds; nf int; cost int;
begin
  if w.id is null then return wb.denied(); end if;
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
  insert into wb.chronicle (text, kind) values (format('%s set up %s at their tower.', w.name, dk.name), 'tower');
  return wb.tower_view(w.id, w.id);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_restyle(spell text, look jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; free boolean; school_moves boolean; parts_move boolean; heart boolean;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.look_ok(look) then perform wb.fail('The tailor does not make that.'); end if;
  look := wb.look_clean(look);
  free := now() < w.created_at + interval '48 hours';
  school_moves := look->>'school' <> w.look->>'school';
  parts_move := (look - 'school') <> (w.look - 'school');
  if not school_moves and not parts_move then return json_build_object('look', w.look); end if;
  if parts_move and not free and w.look_changed_at is not null and w.look_changed_at > now() - interval '1 day' then
    perform wb.fail('The tailor sees each wizard once a day. Come back tomorrow.');
  end if;
  if school_moves and not free then
    select * into t from wb.towers where wizard_id = w.id;
    heart := t.foreman or exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = 'hall');
    if not coalesce(heart, false) then perform wb.fail('A Change of Heart unlocks once your tower runs a lane on its own: hire a Foreman or build a Conjuring Hall.'); end if;
    if w.school_changed_at is not null and w.school_changed_at > now() - interval '30 days' then perform wb.fail('A heart can only change once a month.'); end if;
    perform wb.settle(w.id);
    if (select lore from wb.towers where wizard_id = w.id) < (e->>'heart_lore')::float then perform wb.fail(format('A Change of Heart costs %s Lore.', e->>'heart_lore')); end if;
    update wb.towers set lore = lore - (e->>'heart_lore')::float where wizard_id = w.id;
  end if;
  if school_moves then
    perform wb.settle(w.id);
    insert into wb.chronicle (text, kind) values (format('The wizard %s forsook %s for %s, and the apprentices pretended not to notice.',
      w.name, initcap(case w.look->>'school' when 'hedge' then 'nature' else w.look->>'school' end),
      initcap(case look->>'school' when 'hedge' then 'nature' else look->>'school' end)), 'heart');
  end if;
  update wb.wizards set look = wb_restyle.look,
    look_changed_at = case when parts_move and not free then now() else look_changed_at end,
    school_changed_at = case when school_moves and not free then now() else school_changed_at end
  where id = w.id;
  return json_build_object('look', look);
end $function$;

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
    insert into wb.chronicle (text, kind, wizard_id) values (format(i.log, w.name, extra), 'tower', tower);
  end if;
  return wb.tower_view(tower, w.id);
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
      (format('%s sent a pot of Tea over to the tower of %s, still warm.', w.name, (select name from wb.wizards where id = tower)), 'tower', tower);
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
        select a.id, wb.game_day(now()), case when o.wizard_id = w.id
          then 'We threw a tea party in the Tea Room. Tiny sandwiches, and nobody fought over the last one. Almost nobody.'
          else format('Went to a tea party at %s''s Tea Room. Tiny sandwiches! I put two in my pocket for later.', w.name) end
        from wb.apprentices a where a.wizard_id = o.wizard_id and a.away_since is null;
      if o.wizard_id <> w.id then
        n := n + 1;
        insert into wb.chronicle (text, kind, wizard_id) values
          (format('%s threw a tea party, and the apprentices of %s came home full of tiny sandwiches.', w.name, o.name), 'tower', o.wizard_id);
      end if;
    end loop;
    insert into wb.chronicle (text, kind, wizard_id) values (format('%s threw a tea party in the Tea Room, %s', w.name,
      case n when 0 then 'and nobody else came, but the cakes were lovely.' when 1 then 'and a neighbouring tower came along.' else format('and %s neighbouring towers came along.', n) end), 'tower', w.id);
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $function$;

CREATE OR REPLACE FUNCTION wb.drill_settled()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); f double precision := coalesce((e->'threat_after'->>new.outcome)::float, 1);
        big boolean := tg_table_name = 'bigbads';
        k text := case when tg_table_name = 'bigbads' then 'bb_threat' else 'threat' end;
        who uuid;
begin
  if big then who := new.drill_by; else who := new.targets[1]; end if;
  if f > 0 then
    update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float / f))) where key = k;
  end if;
  update wb.chronicle set text = '(A drill) ' || wb.log_line(text), kind = 'tower', wizard_id = who
    where at = new.arrives_at and kind = case when big then 'bigbad' else 'help' end and text not like '(A drill)%';
  return new;
end $function$;

CREATE OR REPLACE FUNCTION wb.finish_research(t wb.towers, w wb.wizards, at timestamp with time zone)
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare u wb.upgrades; lvl int;
begin
  if t.research is null or (t.research->>'done')::float < (t.research->>'need')::float then return t; end if;
  select * into u from wb.upgrades where key = t.research->>'key';
  lvl := coalesce((t.levels->>u.key)::int, 0) + 1;
  t.levels := jsonb_set(coalesce(t.levels, '{}'), array[u.key], to_jsonb(lvl));
  t.research := null;
  insert into wb.chronicle (at, text, kind) values (least(at, now()),
    format('The scribes of %s finished a great study of %s, and %s', w.name, u.name,
      case lvl when 1 then 'everyone pretended to have read it.' when 2 then 'wrote a sequel.' else 'the sequel was better than the first.' end), 'tower');
  return t;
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
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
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
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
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

CREATE OR REPLACE FUNCTION wb.tea_chaos_event(wid uuid, ts timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare x wb.tea_chaos; f wb.floors; wname text; who bigint; tc jsonb := wb.cfg('econ')->'teacups';
begin
  select * into x from wb.tea_chaos c
    where (c.floor is null or exists (select 1 from wb.floors fl where fl.wizard_id = wid and fl.kind = c.floor))
    order by exists (select 1 from wb.tea_chaos_seen s where s.wizard_id = wid and s.key = c.key and s.at > ts - interval '14 days'),
             abs(hashtext(wid::text || ts::text || c.key)) limit 1;
  if x.key is null then return; end if;
  insert into wb.tea_chaos_seen (wizard_id, key, at) values (wid, x.key, ts);
  -- the mess lands on that floor, or any floor but the ground
  select * into f from wb.floors fl where fl.wizard_id = wid and fl.idx > 0 and (x.floor is null or fl.kind = x.floor)
    order by abs(hashtext(ts::text || fl.idx)) limit 1;
  if f.wizard_id is not null then
    perform wb.add_mess(wid, f.idx, 1, x.mark, ts);
  end if;
  select name into wname from wb.wizards where id = wid;
  insert into wb.chronicle (at, text, kind, wizard_id) values (ts, format('The Tea ran low in the tower of %s, and %s.', wname, x.text), 'tower', wid);
  select a.id into who from wb.apprentices a where a.wizard_id = wid and a.away_since is null order by abs(hashtext(ts::text || a.id)) limit 1;
  if who is not null then
    insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.game_day(ts), 'No Tea again. ' || x.diary);
  end if;
end $function$;

CREATE OR REPLACE FUNCTION wb.tea_moves(t wb.towers, w wb.wizards, ts timestamp with time zone)
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare tc jsonb := wb.cfg('econ')->'teacups'; a wb.apprentices; host wb.towers; hname text; gift text; n int; d date := wb.game_day(ts);
begin
  -- home again
  if t.tea_away > 0 and t.tea_ok_since is not null and t.tea_ok_since <= ts - make_interval(hours => (tc->>'home_hours')::int) then
    for a in select * from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is not null order by x.id loop
      hname := coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse');
      if wb.pick(a.id || ':' || a.away_since::text || 'gift', 2) = 0 then
        t.odd := t.odd + (tc->>'souvenir_odd')::float; gift := 'a jar of something odd';
      else
        t.lore := t.lore + (tc->>'souvenir_lore')::float; gift := 'a recipe worth knowing';
      end if;
      update wb.apprentices set away_since = null, away_to = null where id = a.id;
      insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
        format('%s came home to the tower of %s from %s, now that the kettle was on again, and brought %s.', a.name, w.name, hname, gift), 'apprentice', t.wizard_id);
      insert into wb.tea_notes (apprentice_id, day, text) values (a.id, d, format('Came home from %s. The Tea is back! I brought %s. Nobody asked where I had been, which was kind.', hname, gift));
    end loop;
    t.tea_away := 0;
  end if;
  -- off for a cup somewhere better: only while the wizard is about, one at a time, never more than a quarter
  select count(*) into n from wb.apprentices x where x.wizard_id = t.wizard_id;
  if wb.tea_active(t.wizard_id, ts) and t.tea_low_since is not null
     and t.tea_low_since <= ts - make_interval(hours => (tc->>'leave_hours')::int)
     and t.tea_away < (n >= 2)::int * greatest(1, n / 4) then
    select * into a from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is null and x.id is distinct from t.duty_id
      order by abs(hashtext(x.id || ts::text)) limit 1;
    if a.id is not null then
      select * into host from wb.towers o where o.wizard_id <> t.wizard_id and o.tea >= (tc->>'host_min')::float
        order by (o.x - t.x) ^ 2 + (o.y - t.y) ^ 2 limit 1;
      update wb.apprentices set away_since = ts, away_to = host.wizard_id where id = a.id;
      hname := coalesce((select o.name || '''s tower' from wb.wizards o where o.id = host.wizard_id), 'the Crossroads Teahouse');
      insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
        format('%s packed a small bag and left the tower of %s to stay at %s, where the Tea is better. They will come home when the kettle is on again.', a.name, w.name, hname), 'apprentice', t.wizard_id);
      if host.wizard_id is not null then
        insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
          format('%s came from the tower of %s to stay a while, for the Tea, and helped out.', a.name, w.name), 'apprentice', host.wizard_id);
      end if;
      insert into wb.tea_notes (apprentice_id, day, text) values (a.id, d,
        format('Packed a small bag and went to %s for a cup of tea. A proper one. I left a note. I will come back when the kettle is on.', hname));
      t.tea_away := t.tea_away + 1; t.tea_low_since := ts;
    end if;
  end if;
  return t;
end $function$;

-- lines already in the logs
update wb.chronicle set text = wb.log_line(text) where wb.tower_news(kind) and text like 'In this year %';
update wb.chronicle set text = '(A drill) ' || wb.log_line(substr(text, 11)) where wb.tower_news(kind) and text like '(A drill) In this year %';
update wb.chronicle set text = 'An' || substr(text, 2) where kind = 'tower' and text ~ '^A [AEIOU][A-Za-z'' ]* was raised upon the tower of ';
