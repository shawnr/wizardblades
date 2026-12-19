-- The towers are always open. The pre-launch plot phase (scaffolds and a countdown while
-- wb.config towers_open was false) has been over since Dec 17 and is retired, with Shawn's go-ahead
-- (Dec 19 review). Every function that checked the switch is redefined without the check,
-- wb_world stops sending launch_at and towers_open, and the switch, its function and the
-- launch_at setting are dropped.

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

CREATE OR REPLACE FUNCTION public.wb_bench(spell text, early text, act text DEFAULT 'look'::text, minutes integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); b wb.bigbads; t wb.towers; m int := least(180, greatest(0, coalesce(minutes, 0)));
        nwaves int := (wb.cfg('econ')->>'siege_waves')::int; wm double precision := (wb.cfg('econ')->>'wave_minutes')::float;
begin
  if w.id is null then return wb.denied(); end if;
  -- ten wrong keys an hour, per wizard and per address; a wrong key is remembered, so it
  -- answers with {error} instead of raising (raising would forget the attempt)
  if (select count(*) from wb.actions a where a.action = 'badbench' and a.at > now() - interval '1 hour' and a.who in (w.id::text, wb.client())) >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    insert into wb.actions (who, action) values (w.id::text, 'badbench'), (wb.client(), 'badbench');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;
  select * into t from wb.towers where wizard_id = w.id;
  if t.wizard_id is null and act <> 'look' then perform wb.fail('Choose where your tower will stand first.'); end if;

  if act = 'attack' then
    insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, drill)
      values ((select key from wb.foes order by random() limit 1), now(), now() + make_interval(mins => m), array[w.id], t.x, t.y, true);
  elsif act = 'attacks_now' then
    update wb.invasions set arrives_at = now(), warned_at = least(warned_at, now())
      where outcome is null and drill and w.id = any(targets) and arrives_at > now();
  elsif act = 'bigbad' then
    if exists (select 1 from wb.bigbads x where x.outcome is null and x.drill_by = w.id) then perform wb.fail('A drill Big Bad is already on its way. Call it off or finish it first.'); end if;
    insert into wb.bigbads (variant, arrives_at, drill, drill_by)
      values ((select key from wb.bigbad_variants order by random() limit 1), now() + make_interval(mins => m), true, w.id);
  elsif act in ('wave', 'finish') then
    select * into b from wb.bigbads x where x.outcome is null and x.drill_by = w.id order by x.arrives_at limit 1;
    if b.id is null then perform wb.fail('No drill Big Bad to hurry along. Start one first.'); end if;
    if act = 'wave' and b.arrives_at > now() then
      -- not here yet: it arrives now, wave 1 begins
      update wb.bigbads set arrives_at = now() where id = b.id;
    elsif act = 'wave' then
      -- the wave that's on ends now, and the next one starts
      update wb.bigbads set arrives_at = now() - make_interval(secs => 60 * wm * wb.siege_wave(b)) where id = b.id;
    else
      update wb.bigbads set arrives_at = least(arrives_at, now()) - make_interval(secs => 60 * wm * nwaves + 1) where id = b.id;
    end if;
  elsif act = 'calloff' then
    delete from wb.invasions where outcome is null and drill and w.id = any(targets);
    delete from wb.bigbads where outcome is null and drill_by = w.id;
  elsif act = 'restart' then
    perform wb.restart_tower(w.id);
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  perform wb.invasion_tick();
  return wb.bench_view(w.id);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_cast(spell text, key text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); b wb.bigbads; sk wb.spell_kinds; n int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  perform wb.invasion_tick();
  b := wb.live_bigbad(w.id);
  if b.id is null then perform wb.fail('The Big Bad isn''t here. Line up your plan for when it comes.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_cast.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', sk.name)); end if;
  n := wb.siege_wave(b);
  perform wb.siege_mark(w.id);
  insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, live) values (b.id, n, w.id, 2, sk.key, true) on conflict do nothing;
  if not found then perform wb.fail('You have cast your extra spell this wave. The next wave is coming.'); end if;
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
  insert into wb.chronicle (text, kind) values (format('In this year %s set up %s at their tower.', w.name, dk.name), 'tower');
  return wb.tower_view(w.id, w.id);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_help(spell text, attack bigint, mana integer DEFAULT 0, blades integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; v wb.invasions; st jsonb; k double precision; m int; bl int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into v from wb.invasions where id = attack for update;
  if v.id is null or v.outcome is not null then perform wb.fail('That fight is already over.'); end if;
  if not wb.sees_attack(w.id, v) then perform wb.fail('Nobody can see that band yet.'); end if;
  m := least(greatest(coalesce(wb_help.mana, 0), 0), floor(t.mana)::int); bl := least(greatest(coalesce(wb_help.blades, 0), 0), floor(t.blades)::int);
  if m + bl < 1 then perform wb.fail('You have nothing to send.'); end if;
  st := wb.tower_stats(w.id); k := (e->>'stat_k')::float;
  update wb.towers tw set mana = tw.mana - m, blades = tw.blades - bl where tw.wizard_id = w.id;
  insert into wb.pledges (invasion_id, wizard_id, mana, blades) values (v.id, w.id, m, bl)
    on conflict (invasion_id, wizard_id) do update set mana = wb.pledges.mana + excluded.mana, blades = wb.pledges.blades + excluded.blades;
  update wb.invasions i set ward = i.ward + m * (e->>'ward_per_mana')::float * (1 + k * (st->>'wisdom')::float)
                                      + bl * (e->>'help_blade_ward')::float * (1 + k * (st->>'might')::float)
  where i.id = v.id;
  return wb.attacks_view(w.id);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_plan(spell text, spells text[])
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); s text; slots int := (wb.cfg('econ')->>'plan_slots')::int; sk wb.spell_kinds;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  spells := coalesce(spells, '{}');
  if coalesce(array_length(spells, 1), 0) > slots then perform wb.fail(format('A plan has %s spells, one for each wave.', slots)); end if;
  foreach s in array spells loop
    select * into sk from wb.spell_kinds k where k.key = s;
    if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
    if wb.spell_level(w.id, sk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', sk.name)); end if;
  end loop;
  insert into wb.plans (wizard_id, spells, updated_at) values (w.id, spells, now())
    on conflict (wizard_id) do update set spells = excluded.spells, updated_at = now();
  return wb.tower_view(w.id, w.id);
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
    else extra := (8 + floor(random() * 8))::int || ' Blades'; update wb.towers set blades = blades + split_part(extra, ' ', 1)::int where wizard_id = tower; end if;
  end if;
  -- an apprentice of theirs takes it to heart
  if ef ? 'pet' or ef ? 'diary' then
    select a.id, a.name into who, whon from wb.apprentices a where a.wizard_id = tower and a.away_since is null order by random() limit 1;
    if who is not null and ef ? 'pet' then
      pname := ef->'pet'->'names'->>(floor(random() * jsonb_array_length(ef->'pet'->'names')))::int;
      insert into wb.pets (apprentice_id, kind, name, from_id) values (who, ef#>>'{pet,kind}', pname, w.id);
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()),
        format('A present came from %s today: %s. I have called it %s.', w.name,
          case ef#>>'{pet,kind}' when 'frog' then 'a frog' when 'cat' then 'a cat, or rather I came with the cat' else 'a very good stick' end, pname));
      extra := whon;
    elsif who is not null then
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()), ef->>'diary');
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
    update wb.towers set tea = least(1, tea + (tc->>'kettle')::float), kettle_at = now() where wizard_id = w.id;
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
      update wb.towers set tea = least(1, tea + (tc->>'party')::float) where wizard_id = o.wizard_id;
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

CREATE OR REPLACE FUNCTION public.wb_tidy(spell text, tower uuid, idx integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); mine wb.towers; there wb.towers; fl wb.floors; d double precision; fade double precision;
begin
  if w.id is null then return wb.denied(); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into there from wb.towers where wizard_id = tower;
  select * into fl from wb.floors f where f.wizard_id = tower and f.idx = wb_tidy.idx for update;
  fade := wb.mess_fade(wb.tower_stats(tower));
  if fl.wizard_id is null or wb.mess_level(fl.mess_until, now(), fade) = 0 then perform wb.fail('That floor is as tidy as it gets.'); end if;
  d := sqrt(power(there.x - mine.x, 2) + power(there.y - mine.y, 2));
  if d > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
  if mine.mana < (e->>'tidy_mana')::float then perform wb.fail(format('Tidying up takes %s Mana.', e->>'tidy_mana')); end if;
  update wb.towers set mana = mana - (e->>'tidy_mana')::float where wizard_id = w.id;
  -- one mop takes the mess down one level
  update wb.floors set mess = case when mess_until - make_interval(secs => fade) > now() then mess end,
    mess_until = case when mess_until - make_interval(secs => fade) > now() then mess_until - make_interval(secs => fade) end
  where wizard_id = tower and floors.idx = wb_tidy.idx;
  if tower <> w.id then
    insert into wb.chronicle (text, kind) values (format('In this year %s came over to help %s tidy up, and brought a mop.', w.name, (select name from wb.wizards where id = tower)), 'help');
  end if;
  return wb.tower_view(tower, w.id);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_tower(spell text, id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); wid uuid;
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  perform wb.siege_mark(w.id);   -- looking in during the siege counts as being there
  wid := coalesce(wb_tower.id, w.id);
  if not exists (select 1 from wb.towers where wizard_id = wid) then perform wb.fail('There is no tower there yet. Only a very determined weed.'); end if;
  perform wb.settle(wid);
  return wb.tower_view(wid, w.id);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_world(spell text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  return json_build_object(
    'now', now(),
    'towers', (select coalesce(json_agg(json_build_object('id', z.id, 'name', z.name, 'title', z.title, 'look', z.look, 'x', t.x, 'y', t.y, 'you', z.id = w.id,
                 'floors', (select count(*) from wb.floors f where f.wizard_id = t.wizard_id))), '[]')
               from wb.towers t join wb.wizards z on z.id = t.wizard_id),
    'wizards', (select count(*) from wb.wizards),
    'attacks', wb.attacks_view(w.id), 'bigbad', wb.bigbad_view(w.id), 'reach', case when exists (select 1 from wb.towers t where t.wizard_id = w.id) then round(wb.reach(w.id)::numeric) end,
    'posts', (select coalesce(json_agg(p order by p.pinned desc, p.at desc), '[]') from (
               select p.id, p.courier, p.heading, p.body, p.signature, p.deliver_at as at,
                      (p.pinned_until is not null and p.pinned_until > now()) as pinned,
                      exists (select 1 from wb.flags f where f.post_id = p.id and f.wizard_id = w.id) as flagged
               from wb.posts p where p.to_wizard is null and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 60) p),
    'letters', (select coalesce(json_agg(p order by p.at desc), '[]') from (
               select p.id, p.heading, p.body, p.signature, p.deliver_at as at
               from wb.posts p where p.to_wizard = w.id and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 30) p),
    'pending', (select count(*) from wb.posts p where p.wizard_id = w.id and p.deliver_at > now()),
    'chronicle', (select coalesce(json_agg(ch order by ch.at desc), '[]') from (
               select c.at, c.text from wb.chronicle c where c.at <= now() and not wb.tower_news(c.kind) order by c.at desc limit 40) ch)
  );
end $function$;

CREATE OR REPLACE FUNCTION wb.invasion_tick(force boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ'); i int; nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if not force and wb.clock_alive() then return; end if;   -- the clock has it
  -- one tick at a time; if another request is already ticking, this one doesn't wait for it
  if not pg_try_advisory_xact_lock(4242) then return; end if;
  -- a band whose towers have all gone (a wizard started over) wanders off, and the help sent to meet it goes home
  -- (summed first: a wizard who helped against two such bands gets both back, not just one)
  update wb.towers t set mana = t.mana + p.mana, blades = t.blades + p.blades
    from (select p.wizard_id, sum(p.mana) as mana, sum(p.blades) as blades
          from wb.pledges p join wb.invasions i on i.id = p.invasion_id
          where i.outcome is null and i.targets is not null
            and not exists (select 1 from wb.towers x where x.wizard_id = any(i.targets))
          group by p.wizard_id) p
    where p.wizard_id = t.wizard_id;
  delete from wb.invasions i where i.outcome is null and i.targets is not null
    and not exists (select 1 from wb.towers t where t.wizard_id = any(i.targets));
  for v in select * from wb.invasions where outcome is null and arrives_at <= now() order by arrives_at loop
    perform wb.resolve_invasion(v.id);
  end loop;
  for b in select * from wb.bigbads where outcome is null and arrives_at <= now() order by arrives_at loop
    -- a wave is over once its 3 minutes are up
    for i in b.done + 1 .. least(nwaves, wb.siege_wave(b) - 1) loop perform wb.resolve_wave(b.id, i); end loop;
    if wb.siege_wave(b) > nwaves then perform wb.resolve_bigbad(b.id); end if;
  end loop;
  -- one band for every five wizards who have been around
  slots := ceil((select count(*) from wb.active_towers(now())) / (e->>'wizards_per_band')::float)::int;
  select count(*) into pending from wb.invasions where outcome is null;
  while pending < slots loop
    exit when wb.schedule_attack() is null;
    pending := pending + 1;
  end loop;
  if not exists (select 1 from wb.bigbads where outcome is null) then perform wb.schedule_bigbad(); end if;
  perform wb.chat_sweep();
  perform wb.bigbad_alerts();   -- the Emergency Wizard Broadcast System
end $function$;

drop function wb.towers_open();
delete from wb.config where key in ('towers_open', 'launch_at');
