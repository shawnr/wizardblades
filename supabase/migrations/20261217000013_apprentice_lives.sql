-- Apprentice lives (Shawn, Dec 17): apprentices have no stats and never fight. They
-- have Dwarf Fortress-style lives instead: things they like, a fear, a goal, a
-- strength and a weakness, friends and sweethearts, and a daily diary (worked,
-- saw a show, got sick, fell in love...). Never births, never deaths.
-- Diaries are written lazily, a page per Pacific day, the first time anyone reads
-- them, and kept: the same day always reads the same.

alter table wb.apprentices add column likes text[], add column fear text, add column goal text,
  add column strength text, add column weakness text;

create table wb.life_bits (kind text not null, text text not null, primary key (kind, text));
alter table wb.life_bits enable row level security;
insert into wb.life_bits (kind, text) values
  ('like', 'collecting interesting pebbles'), ('like', 'toast'), ('like', 'long baths'), ('like', 'sad songs about turnips'),
  ('like', 'reading under the stairs'), ('like', 'arguing about the best kind of cloud'), ('like', 'pressing flowers'),
  ('like', 'card games with no rules'), ('like', 'feeding the pigeons'), ('like', 'very small hats'), ('like', 'puzzles'),
  ('like', 'stargazing'), ('like', 'gossip'), ('like', 'jam'), ('like', 'whittling spoons'), ('like', 'dancing badly'),
  ('like', 'maps of places that do not exist'), ('like', 'thunderstorms (from indoors)'), ('like', 'knitting'), ('like', 'naps'),
  ('fear', 'moths'), ('fear', 'the dark under the bed'), ('fear', 'being asked to sing'), ('fear', 'geese'), ('fear', 'ladders'),
  ('fear', 'the Goblin Auditors'), ('fear', 'running out of biscuits'), ('fear', 'very tall hats'), ('fear', 'deep water'),
  ('fear', 'being forgotten at supper'), ('fear', 'the cellar door that creaks'), ('fear', 'mirrors that wink'),
  ('goal', 'conjuring a minion that can whistle'), ('goal', 'reading every book in the Library'), ('goal', 'baking the perfect loaf'),
  ('goal', 'growing a pumpkin the size of a cart'), ('goal', 'learning to juggle three teacups'), ('goal', 'naming every star'),
  ('goal', 'writing a song people actually like'), ('goal', 'becoming a wizard one day'), ('goal', 'taming a very small dragon'),
  ('goal', 'climbing to the top of the tower without stopping'), ('goal', 'beating the Foreman at cards'), ('goal', 'finding the lost left sock'),
  ('strength', 'endlessly patient'), ('strength', 'very good with minions'), ('strength', 'can lift surprising things'),
  ('strength', 'never loses their temper'), ('strength', 'remembers everyone''s birthday'), ('strength', 'a quick learner'),
  ('strength', 'makes excellent tea'), ('strength', 'brave in small ways'), ('strength', 'tidy to a fault'), ('strength', 'cheerful before breakfast'),
  ('weakness', 'easily distracted by butterflies'), ('weakness', 'terrible at directions'), ('weakness', 'eats other people''s toast'),
  ('weakness', 'cannot keep a secret'), ('weakness', 'sulks when it rains'), ('weakness', 'talks in their sleep'),
  ('weakness', 'loses their spectacles on their head'), ('weakness', 'trusts every goose'), ('weakness', 'stubborn as a doorknob'),
  ('weakness', 'laughs at the wrong moment'),
  ('show', 'a puppet play about a heroic teapot'), ('show', 'three minions doing a very serious dance'), ('show', 'a recital on the bagpipes'),
  ('show', 'a choir of apprentices singing in rounds'), ('show', 'a magic show where nothing went right'), ('show', 'a tragedy about a lost spoon'),
  ('show', 'a comedy about the Foreman'), ('show', 'a harp concert that went on rather long'),
  ('ailment', 'the sniffles'), ('ailment', 'a case of the hiccups'), ('ailment', 'a cold in the nose'), ('ailment', 'a sore throat'),
  ('ailment', 'a touch of the wobbles'), ('ailment', 'spots (the harmless kind)'), ('ailment', 'a sneezing fit that lasted all morning'),
  ('walk', 'went for a walk on the battlements'), ('walk', 'shared a pot of tea in the Kitchen'), ('walk', 'counted stars together on the roof'),
  ('walk', 'swapped scarves'), ('walk', 'held hands under the stairs and pretended not to'), ('walk', 'fed the pigeons together');

-- a stable pick from n choices for this seed
create function wb.pick(seed text, n int) returns int language sql immutable as $$ select (abs(hashtext(seed)) % greatest(n, 1))::int $$;
create function wb.life_bit(kind text, seed text) returns text language sql stable as $$
  select b.text from wb.life_bits b where b.kind = life_bit.kind order by b.text
  offset wb.pick(seed, (select count(*)::int from wb.life_bits x where x.kind = life_bit.kind)) limit 1
$$;

-- every apprentice gets a life when they arrive
create function wb.apprentice_life() returns trigger language plpgsql as $$
declare s text := coalesce(new.name, '') || new.id::text;
begin
  new.likes := coalesce(new.likes, array[wb.life_bit('like', s || 'a'), wb.life_bit('like', s || 'b')]);
  if new.likes[1] = new.likes[2] then new.likes := array[new.likes[1], wb.life_bit('like', s || 'c')]; end if;
  new.fear := coalesce(new.fear, wb.life_bit('fear', s));
  new.goal := coalesce(new.goal, wb.life_bit('goal', s));
  new.strength := coalesce(new.strength, wb.life_bit('strength', s));
  new.weakness := coalesce(new.weakness, wb.life_bit('weakness', s));
  return new;
end $$;
create trigger apprentice_life before insert on wb.apprentices for each row execute function wb.apprentice_life();
update wb.apprentices a set likes = array[wb.life_bit('like', a.name || a.id || 'a'), wb.life_bit('like', a.name || a.id || 'c')],
  fear = wb.life_bit('fear', a.name || a.id), goal = wb.life_bit('goal', a.name || a.id),
  strength = wb.life_bit('strength', a.name || a.id), weakness = wb.life_bit('weakness', a.name || a.id);

-- friends and sweethearts, always between two apprentices of the same tower (a < b)
create table wb.bonds (
  a bigint not null references wb.apprentices(id) on delete cascade,
  b bigint not null references wb.apprentices(id) on delete cascade,
  kind text not null check (kind in ('friend', 'sweetheart')),
  since date not null,
  primary key (a, b), check (a < b)
);
alter table wb.bonds enable row level security;

create table wb.diary (
  apprentice_id bigint not null references wb.apprentices(id) on delete cascade,
  day date not null,
  text text not null,
  primary key (apprentice_id, day)
);
alter table wb.diary enable row level security;

-- the floor an apprentice works on: they are dealt out over the floors in order
create function wb.apprentice_floor(aid bigint) returns wb.floors language sql stable as $$
  select f.* from wb.apprentices a join wb.floors f on f.wizard_id = a.wizard_id where a.id = aid order by f.idx
  offset ((select count(*) from wb.apprentices x join wb.apprentices y on y.wizard_id = x.wizard_id and y.id < x.id where x.id = aid)
          % greatest(1, (select count(*) from wb.apprentices a2 join wb.floors f2 on f2.wizard_id = a2.wizard_id where a2.id = aid))) limit 1
$$;

-- write the missing pages, at most two weeks back, oldest first
create function wb.write_diary(aid bigint) returns void language plpgsql as $$
declare job text; a wb.apprentices; today date := (now() at time zone 'America/Los_Angeles')::date; d date; s text; parts text[]; f wb.floors;
        other wb.apprentices; bond wb.bonds; kinds text[]; raid record; bb record; jobs jsonb := '{
  "hearth": "kept the Hearth going", "kitchen": "peeled a mountain of potatoes in the Kitchen", "library": "reshelved books in the Library",
  "garden": "weeded the Garden", "observatory": "polished the big telescope", "forge": "worked the bellows in the Forge",
  "mirrors": "dusted every mirror in the Hall of Mirrors", "rooftop": "chased the weathervane on the Rooftop", "hall": "helped with the conjuring in the Hall",
  "workshop": "fixed a wobbly table in the Workshop", "bathhouse": "scrubbed the tubs in the Bathhouse", "armory": "oiled the blades in the Armory",
  "scriptorium": "copied out a very long scroll", "belfry": "rang the bells (mostly on time)", "alchemy": "stirred something that fizzed in the Alchemy Lab",
  "dormitory": "made all the beds in the Dormitory", "menagerie": "fed the animals in the Menagerie", "music": "practised scales in the Music Room"}';
begin
  select * into a from wb.apprentices where id = aid;
  if a.id is null then return; end if;
  d := greatest((a.joined_at at time zone 'America/Los_Angeles')::date, today - 13,
                coalesce((select max(day) + 1 from wb.diary where apprentice_id = aid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = a.wizard_id;
  f := wb.apprentice_floor(aid);
  while d <= today loop
    s := aid::text || ':' || d::text; parts := '{}';
    -- work
    job := format((array['%s.', 'Long day: %s.', '%s, and did not drop anything.', 'Spent the morning on chores: %s.', '%s. The minions helped, mostly.',
                          '%s, then had a nap.', 'Up early. %s.'])[1 + wb.pick(s || 'job', 7)], coalesce(jobs->>f.kind, 'worked hard'));
    parts := array_append(parts, upper(left(job, 1)) || substr(job, 2));
    -- an attack or the Big Bad that day
    select v.outcome, fo.name into raid from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes fo on fo.key = v.foe
      where r.wizard_id = a.wizard_id and (v.arrives_at at time zone 'America/Los_Angeles')::date = d limit 1;
    if raid.outcome is not null then
      parts := parts || format('%s came to the tower. %s', raid.name,
        case raid.outcome when 'rout' then 'We sent them packing! I cheered until I was hoarse.' when 'standoff' then 'Nobody won. I hid behind a barrel, just in case.'
                          else 'They made a terrible mess. I spent the evening tidying and found three of my own socks.' end);
    end if;
    select v.name, b.outcome into bb from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id join wb.bigbad_variants v on v.key = b.variant
      where r.wizard_id = a.wizard_id and (b.arrives_at at time zone 'America/Los_Angeles')::date = d limit 1;
    if bb.outcome is not null then
      parts := parts || format('%s came upon the land! %s', bb.name,
        case bb.outcome when 'rout' then 'Everyone was splendid.' when 'standoff' then 'We muddled through.' else 'What a day. We will be finding bits of it for weeks.' end);
    end if;
    -- sick, now and then; a Bathhouse sorts it out quickly
    if wb.pick(s || 'sick', 100) < 8 then
      parts := parts || format('Came down with %s and stayed in bed.%s', wb.life_bit('ailment', s),
        case when 'bathhouse' = any(kinds) then ' A long soak in the Bathhouse sorted it out by supper.' else ' Feeling better by bedtime.' end);
    -- a show in the Music Room
    elsif 'music' = any(kinds) and wb.pick(s || 'show', 100) < 30 then
      parts := parts || format('Saw %s in the Music Room. %s', wb.life_bit('show', s),
        (array['Wonderful!', 'I cried a little.', 'I did not understand it, but I clapped.', 'I am still humming it.'])[1 + wb.pick(s || 'verdict', 4)]);
    -- a little time for things they like
    elsif wb.pick(s || 'like', 100) < 45 then
      parts := parts || format('Spent the evening on %s.', a.likes[1 + wb.pick(s || 'which', 2)]);
    end if;
    if wb.pick(s || 'fear', 100) < 8 then parts := parts || format('Ran into %s again. I was brave about it, mostly.', a.fear); end if;
    if wb.pick(s || 'goal', 100) < 12 then parts := parts || format('Got a little closer to %s.', a.goal); end if;
    -- friends and sweethearts
    if wb.pick(s || 'bond', 100) < 18 then
      select * into other from wb.apprentices x where x.wizard_id = a.wizard_id and x.id <> aid and x.joined_at::date <= d
        order by abs(hashtext(s || x.id::text)) limit 1;
      if other.id is not null then
        select * into bond from wb.bonds bo where bo.a = least(aid, other.id) and bo.b = greatest(aid, other.id);
        if bond.a is null then
          insert into wb.bonds (a, b, kind, since) values (least(aid, other.id), greatest(aid, other.id), 'friend', d);
          parts := parts || format('Had a long talk with %s about %s. I think we are friends now.', other.name, other.likes[1]);
        elsif bond.kind = 'friend' and wb.pick(s || 'love', 100) < 20
              and not exists (select 1 from wb.bonds z where z.kind = 'sweetheart' and (aid in (z.a, z.b) or other.id in (z.a, z.b))) then
          update wb.bonds bo set kind = 'sweetheart', since = d where bo.a = bond.a and bo.b = bond.b;
          parts := parts || format('Fell completely in love with %s. I do not know what to do with my hands.', other.name);
        elsif bond.kind = 'sweetheart' then
          parts := parts || format('%s and I %s.', other.name, wb.life_bit('walk', s));
        else
          parts := parts || format('Played cards with %s. I lost, again.', other.name);
        end if;
      end if;
    end if;
    insert into wb.diary (apprentice_id, day, text) values (aid, d, array_to_string(parts, ' ')) on conflict do nothing;
    d := d + 1;
  end loop;
end $$;

-- one apprentice, for anyone who taps them: their life, their people, their diary
create function public.wb_apprentice(spell text, id bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); a wb.apprentices; f wb.floors;
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  if a.id is null then perform wb.fail('Nobody by that name works here.'); end if;
  perform wb.write_diary(a.id);
  f := wb.apprentice_floor(a.id);
  return json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'tower', a.wizard_id, 'joined_at', a.joined_at,
    'likes', a.likes, 'fear', a.fear, 'goal', a.goal, 'strength', a.strength, 'weakness', a.weakness,
    'floor', json_build_object('idx', f.idx, 'kind', f.kind),
    'people', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'kind', b.kind, 'since', b.since) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'text', d.text) order by d.day desc), '[]') from wb.diary d where d.apprentice_id = a.id));
end $$;

revoke all on function wb.pick(text, int), wb.life_bit(text, text), wb.apprentice_life(), wb.apprentice_floor(bigint), wb.write_diary(bigint)
  from public, anon, authenticated;
revoke all on function public.wb_apprentice(text, bigint) from public, anon, authenticated;
grant execute on function public.wb_apprentice(text, bigint) to anon;

-- the tower lists apprentices with their ids, so a tap can open their life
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
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk) order by a.id), '[]') from wb.apprentices a where a.wizard_id = wid),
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
  ) || jsonb_build_object(
    'x', t.x, 'y', t.y,
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ))::json;
end $function$

;
