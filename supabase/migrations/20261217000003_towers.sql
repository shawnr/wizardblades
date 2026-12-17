-- Drop 1: the towers open.
-- Each tower grows in two lanes: minions and floors. You do both by hand at
-- first; then your apprentices learn to conjure minions, idle minions build, and
-- a Conjuring Hall and a Foreman take over. Minions are little conjured ghost
-- beasties; named apprentices (up to 12) arrive as the minion count grows. Earnings are settled from timestamps whenever
-- anyone looks at a tower, so nothing runs on a timer.
-- Resources: Mana (everything), Lore (upgrades, the Foreman, Change of Heart),
-- Odd Things (rare). Blades come from the Forge and will feed Might in fights.
-- Tea is the apprentices' mood (0..1); happy apprentices work faster.
-- Stats come from the wizard's look (see js/traits.js; Wits is now Wisdom).

-- ---------------------------------------------------------------- tuning
insert into wb.config (key, value) values
  ('towers_open', 'true'),
  ('econ', '{
    "cap_hours": 72,
    "start_mana": 40,
    "floor_staff": 20,
    "yard": 10,
    "beds_per_floor": 25,
    "mana_per_minion": 0.25,
    "lore": {"library": 0.2, "observatory": 0.3},
    "tea": {"kitchen": 0.004, "garden": 0.006, "hearth": 0.001},
    "tea_decay": 0.01,
    "blades": {"forge": 0.05},
    "odd": {"mirrors": 0.002},
    "rooftop": 0.02,
    "hall": 0.05,
    "affinity": 1.5,
    "stat_k": 0.08,
    "click_minions": 0.25,
    "click_stones": 1,
    "clicks_per_sec": 6,
    "conjure_at": 15,
    "conjure_rate": 0.4,
    "floor_cost": 30,
    "floor_cost_growth": 2.0,
    "floor_work": 30,
    "floor_work_growth": 1.5,
    "builders_after": 3,
    "builder_rate": 0.3,
    "foreman_lore": 40,
    "heart_lore": 50,
    "named_at": [5, 15, 30, 60, 100, 160, 250, 400, 600, 900, 1300]
  }')
on conflict (key) do update set value = excluded.value;

-- ---------------------------------------------------------------- stats from the look
create table wb.trait_stats (
  part text not null, opt text not null,
  might int not null default 0, wisdom int not null default 0, mending int not null default 0, mischief int not null default 0,
  primary key (part, opt)
);
alter table wb.trait_stats enable row level security;
insert into wb.trait_stats (part, opt, might, wisdom, mending, mischief) values
  ('school','fire',3,0,0,0), ('school','hedge',0,0,3,0), ('school','seeing',0,3,0,0), ('school','trickery',0,0,0,3), ('school','weather',1,1,0,1),
  ('hat','cone',0,1,0,0), ('hat','bent',0,0,0,1), ('hat','wide',0,0,1,0), ('hat','hood',0,0,0,1), ('hat','crown',1,0,0,0),
  ('beard','long',0,1,0,0), ('beard','forked',0,0,0,1), ('beard','short',0,0,1,0), ('beard','none',1,0,0,0),
  ('robe','bell',0,0,1,0), ('robe','slim',0,1,0,0), ('robe','cloak',1,0,0,0),
  ('staff','orb',1,0,0,0), ('staff','crook',0,0,1,0), ('staff','crystal',0,1,0,0);

create function wb.stats(l jsonb) returns jsonb language sql stable as $$
  select jsonb_build_object('might', coalesce(sum(s.might), 0), 'wisdom', coalesce(sum(s.wisdom), 0),
                            'mending', coalesce(sum(s.mending), 0), 'mischief', coalesce(sum(s.mischief), 0))
  from wb.trait_stats s where l->>s.part = s.opt
$$;

-- the floor each school is best at
create function wb.affinity(school text) returns text language sql immutable as $$
  select case school when 'fire' then 'forge' when 'hedge' then 'garden' when 'seeing' then 'observatory'
                     when 'trickery' then 'mirrors' when 'weather' then 'rooftop' end
$$;
create function wb.floor_kind_ok(k text) returns boolean language sql immutable as $$
  select k in ('kitchen','library','garden','observatory','forge','mirrors','rooftop','hall')
$$;

-- ---------------------------------------------------------------- towers, floors, apprentices
alter table wb.towers
  add column mana double precision not null default 20,
  add column lore double precision not null default 0,
  add column odd double precision not null default 0,
  add column blades double precision not null default 0,
  add column minions double precision not null default 0,
  add column tea double precision not null default 0.7,
  add column settled_at timestamptz not null default now(),
  add column building jsonb,
  add column foreman boolean not null default false,
  add column conjuring boolean not null default false,
  add column click_at timestamptz not null default now();

alter table wb.wizards
  add column look_changed_at timestamptz,
  add column school_changed_at timestamptz;

create table wb.floors (
  wizard_id uuid not null references wb.towers(wizard_id) on delete cascade,
  idx int not null,
  kind text not null,
  built_at timestamptz not null default now(),
  primary key (wizard_id, idx)
);
alter table wb.floors enable row level security;

create table wb.apprentices (
  id bigint generated always as identity primary key,
  wizard_id uuid not null references wb.towers(wizard_id) on delete cascade,
  name text not null,
  quirk text not null,
  joined_at timestamptz not null default now()
);
create index on wb.apprentices (wizard_id);
alter table wb.apprentices enable row level security;

create table wb.apprentice_names (name text primary key);
alter table wb.apprentice_names enable row level security;
insert into wb.apprentice_names (name) values
  ('Pim'),('Bryony'),('Odo'),('Fenwick'),('Marigold'),('Tobias'),('Wren'),('Agathe'),('Ludo'),('Hester'),('Barnaby'),('Ysolde'),
  ('Crispin'),('Tamsin'),('Ozzie'),('Philippa'),('Quill'),('Rosamund'),('Ned'),('Imelda'),('Jory'),('Clementine'),('Humphrey'),('Saffi'),
  ('Edmund'),('Nell'),('Algernon'),('Pip'),('Dorcas'),('Kit'),('Mungo'),('Beatrix'),('Ferdinand'),('Ottilie'),('Gus'),('Lettice'),
  ('Rufus'),('Mab'),('Cedric'),('Hollis'),('Winnie'),('Bartholomew'),('Juniper'),('Lark'),('Moss'),('Percival'),('Tilly'),('Ambrose'),
  ('Florian'),('Gertie'),('Horace'),('Ivy'),('Jasper'),('Kettle'),('Lulu'),('Merriwether'),('Nim'),('Orla'),('Peregrine'),('Rook'),
  ('Sorrel'),('Thaddeus'),('Una'),('Vesper'),('Wilmot'),('Zephyrine'),('Boniface'),('Dandy'),('Elspeth'),('Godfrey'),('Hob'),('Isolde');

create table wb.quirks (quirk text primary key);
alter table wb.quirks enable row level security;
insert into wb.quirks (quirk) values
  ('is afraid of stairs'),('sings while working'),('insists they are a frog'),('collects spoons'),('naps in cupboards'),
  ('talks to the bricks'),('is allergic to Tuesdays'),('keeps a pet beetle called Duke'),('alphabetizes everything, including soup'),
  ('is convinced the moon is following them'),('writes poetry nobody asked for'),('cannot whistle and will not stop trying'),
  ('knits scarves for the gargoyles'),('salutes every passing cloud'),('is secretly three apprentices in a robe'),
  ('hides biscuits in the walls'),('only walks backwards on feast days'),('argues with the weathervane'),('names every mouse'),
  ('is suspicious of ladders'),('hums the same four notes all day'),('believes they are owed a dragon'),('sweeps the ceiling'),
  ('keeps a diary in a language they invented'),('is very proud of their eyebrows'),('wears two hats for luck'),
  ('counts the stairs out loud'),('apologizes to doors'),('is building a very small boat'),('mistakes the cat for a cushion');

-- ---------------------------------------------------------------- the numbers
-- Rates per minute for one tower, given its state. Used for settling and for
-- showing live rates in the browser.
create function wb.rates(t wb.towers, kinds text[], st jsonb, school text, named int) returns jsonb
language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float;
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + named;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision := 0.6 + 0.6*t.tea; roof double precision := 1;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        tea double precision := -(e->>'tea_decay')::float; recruit double precision := 0; idle double precision;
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
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := case when kinds[i] = aff then (e->>'affinity')::float else 1 end;
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if kinds[i] in ('library','observatory') then lore := lore + s * (e#>>array['lore',kinds[i]])::float * a * mood * roof * wis; end if;
    if kinds[i] in ('kitchen','garden','hearth') then tea := tea + s * (e#>>array['tea',kinds[i]])::float * a * men; end if;
    if kinds[i] = 'forge' then blades := blades + s * (e#>>'{blades,forge}')::float * a * mood * roof * mig; end if;
    if kinds[i] = 'mirrors' then odd := odd + s * (e#>>'{odd,mirrors}')::float * a * mood * roof * mis; end if;
    if kinds[i] = 'hall' then recruit := recruit + s * (e->>'hall')::float * a * mood * wis; end if;
  end loop;
  if t.conjuring then recruit := recruit + (e->>'conjure_rate')::float * named * mood * wis; end if;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades, 'tea', tea, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood else 0 end,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood);
end $$;

create function wb.beds(n_floors int) returns int language sql stable as $$
  select (wb.cfg('econ')->>'yard')::int + (wb.cfg('econ')->>'beds_per_floor')::int * n_floors
$$;
create function wb.floor_cost(n_floors int) returns int language sql stable as $$
  select round((wb.cfg('econ')->>'floor_cost')::float * ((wb.cfg('econ')->>'floor_cost_growth')::float ^ (n_floors - 1)))::int
$$;
create function wb.floor_work(n_floors int) returns int language sql stable as $$
  select round((wb.cfg('econ')->>'floor_work')::float * ((wb.cfg('econ')->>'floor_work_growth')::float ^ n_floors))::int
$$;
-- what the Foreman builds next: a floor the tower lacks, affinity first, else a Kitchen
create function wb.next_floor(kinds text[], school text) returns text language sql immutable as $$
  select coalesce(
    (select k from unnest(array[wb.affinity(school),'kitchen','library','hall','garden','observatory','forge','mirrors','rooftop']) with ordinality as u(k, o)
     where not (k = any(kinds)) order by o limit 1), 'kitchen')
$$;

-- name for a floor kind, for the chronicle
create function wb.floor_name(k text) returns text language sql immutable as $$
  select case k when 'hearth' then 'Hearth' when 'kitchen' then 'Kitchen' when 'library' then 'Library' when 'garden' then 'Garden'
    when 'observatory' then 'Observatory' when 'forge' then 'Forge' when 'mirrors' then 'Hall of Mirrors'
    when 'rooftop' then 'Rooftop' when 'hall' then 'Conjuring Hall' else k end
$$;

-- bring a tower up to now: idle earnings, recruiting, building, named apprentices
create function wb.settle(wid uuid, upto timestamptz default now()) returns wb.towers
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
      if t.foreman and t.building is null and t.mana >= wb.floor_cost(array_length(kinds, 1)) then
        nf := array_length(kinds, 1);
        t.mana := t.mana - wb.floor_cost(nf);
        t.building := jsonb_build_object('kind', wb.next_floor(kinds, w.look->>'school'), 'need', wb.floor_work(nf), 'done', 0, 'by', 'foreman');
      end if;
    end loop;
  end if;
  -- a floor whose last stone was laid by hand
  if t.building is not null and (t.building->>'done')::float >= (t.building->>'need')::float then
    kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
    insert into wb.chronicle (text, kind) values (format('In this year a %s was raised upon the tower of %s.', wb.floor_name(t.building->>'kind'), w.name), 'tower');
    t.building := null;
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
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring where wizard_id = wid;
  return t;
end $$;

-- a new tower starts with its Hearth and one apprentice
create function wb.tower_born() returns trigger language plpgsql as $$
begin
  new.mana := (wb.cfg('econ')->>'start_mana')::float;
  return new;
end $$;
create trigger tower_born before insert on wb.towers for each row execute function wb.tower_born();
create function wb.tower_hearth() returns trigger language plpgsql as $$
begin
  insert into wb.floors (wizard_id, idx, kind) values (new.wizard_id, 0, 'hearth');
  perform wb.settle(new.wizard_id);
  return null;
end $$;
create trigger tower_hearth after insert on wb.towers for each row execute function wb.tower_hearth();

-- towers that already exist get their Hearth now
insert into wb.floors (wizard_id, idx, kind) select wizard_id, 0, 'hearth' from wb.towers on conflict do nothing;
update wb.towers set mana = (wb.cfg('econ')->>'start_mana')::float, settled_at = now();
select wb.settle(wizard_id) from wb.towers;

-- what the browser sees of one tower
create function wb.tower_view(wid uuid, viewer uuid) returns json language plpgsql stable as $$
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
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'apprentices', (select coalesce(json_agg(json_build_object('name', a.name, 'quirk', a.quirk) order by a.id), '[]') from wb.apprentices a where a.wizard_id = wid),
    'building', t.building, 'floor_cost', wb.floor_cost(nf),
    'conjuring', t.conjuring, 'conjure_at', (e->>'conjure_at')::int,
    'builders', nf >= (e->>'builders_after')::int, 'builders_after', (e->>'builders_after')::int,
    'foreman', t.foreman, 'foreman_lore', (e->>'foreman_lore')::int,
    'heart', t.foreman or 'hall' = any(kinds), 'heart_lore', (e->>'heart_lore')::int,
    'next_floor', wb.next_floor(kinds, w.look->>'school'),
    'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at
  );
end $$;

revoke all on function wb.stats(jsonb), wb.affinity(text), wb.floor_kind_ok(text), wb.rates(wb.towers, text[], jsonb, text, int),
  wb.beds(int), wb.floor_cost(int), wb.floor_work(int), wb.next_floor(text[], text), wb.floor_name(text),
  wb.settle(uuid, timestamptz), wb.tower_born(), wb.tower_hearth(), wb.tower_view(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- the public API
create function wb.towers_open() returns boolean language sql stable as $$ select coalesce((wb.cfg('towers_open') #>> '{}')::boolean, false) $$;
revoke all on function wb.towers_open() from public, anon, authenticated;

-- look at any tower (yours if id is null)
create function public.wb_tower(spell text, id uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); wid uuid;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  wid := coalesce(wb_tower.id, w.id);
  if not exists (select 1 from wb.towers where wizard_id = wid) then perform wb.fail('There is no tower there yet. Only a very determined weed.'); end if;
  perform wb.settle(wid);
  return wb.tower_view(wid, w.id);
end $$;

-- do something in your own tower. act: conjure (n clicks), stone (n clicks), build (kind), foreman
create function public.wb_act(spell text, act text, n int default 1, kind text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; st jsonb; nf int; named int; most int; k double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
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
    if t.building is not null then perform wb.fail('One floor at a time. The builders insist.'); end if;
    if t.mana < wb.floor_cost(nf) then perform wb.fail('Not enough Mana for another floor yet.'); end if;
    update wb.towers set mana = mana - wb.floor_cost(nf),
      building = jsonb_build_object('kind', kind, 'need', wb.floor_work(nf), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'foreman' then
    if t.foreman then perform wb.fail('You already have a Foreman. One is plenty.'); end if;
    if t.lore < (e->>'foreman_lore')::float then perform wb.fail(format('A Foreman wants %s Lore before they will sign on.', e->>'foreman_lore')); end if;
    update wb.towers set lore = lore - (e->>'foreman_lore')::float, foreman = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year %s hired a Foreman, who arrived with a clipboard and opinions.', w.name), 'tower');
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $$;

-- the Wardrobe and the Change of Heart
create function public.wb_restyle(spell text, look jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; free boolean; school_moves boolean; parts_move boolean; heart boolean;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.look_ok(look) then perform wb.fail('The tailor does not make that.'); end if;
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
    insert into wb.chronicle (text, kind) values (format('In this year the wizard %s forsook %s for %s, and the apprentices pretended not to notice.',
      w.name, initcap(case w.look->>'school' when 'hedge' then 'nature' else w.look->>'school' end),
      initcap(case look->>'school' when 'hedge' then 'nature' else look->>'school' end)), 'heart');
  end if;
  update wb.wizards set look = wb_restyle.look,
    look_changed_at = case when parts_move and not free then now() else look_changed_at end,
    school_changed_at = case when school_moves and not free then now() else school_changed_at end
  where id = w.id;
  return json_build_object('look', look);
end $$;

-- wb_me and wb_world learn about stats, floors and whether the towers are open
create or replace function public.wb_me(spell text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); t wb.towers; e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  select * into t from wb.towers where wizard_id = w.id;
  select * into e from wb.emails where wizard_id = w.id;
  return json_build_object('id', w.id, 'name', w.name, 'title', w.title, 'look', w.look, 'no_pranks', w.no_pranks,
    'stats', wb.stats(w.look), 'created_at', w.created_at, 'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at,
    'tower', case when t.wizard_id is null then null else json_build_object('x', t.x, 'y', t.y) end,
    'email', case when e.wizard_id is null then null else json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed) end);
end $$;

create or replace function public.wb_world(spell text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  return json_build_object(
    'now', now(),
    'launch_at', wb.cfg('launch_at'),
    'towers_open', wb.towers_open(),
    'towers', (select coalesce(json_agg(json_build_object('id', z.id, 'name', z.name, 'title', z.title, 'look', z.look, 'x', t.x, 'y', t.y, 'you', z.id = w.id,
                 'floors', (select count(*) from wb.floors f where f.wizard_id = t.wizard_id))), '[]')
               from wb.towers t join wb.wizards z on z.id = t.wizard_id),
    'wizards', (select count(*) from wb.wizards),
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
               select c.at, c.text from wb.chronicle c where c.at <= now() order by c.at desc limit 40) ch)
  );
end $$;

revoke all on function public.wb_tower(text, uuid), public.wb_act(text, text, int, text), public.wb_restyle(text, jsonb) from public, anon, authenticated;
grant execute on function public.wb_tower(text, uuid), public.wb_act(text, text, int, text), public.wb_restyle(text, jsonb) to anon;
