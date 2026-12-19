-- Apprentices keep a daily routine (Shawn, Dec 18): they work their own floor, but not all day.
-- Every Pacific day each named apprentice gets a timetable, worked out from their id and the day
-- (so it is the same for everyone who looks, and nothing needs storing):
--   * they sleep, in the Dormitory if the tower has one, or curled up by the Hearth if not;
--   * early birds, ordinary folk and night owls get up at different times;
--   * breakfast, lunch and supper in the Kitchen (or the Tea Room, or by the Hearth);
--   * two work shifts on their own floor, with a tea break in the morning;
--   * free time after work on the tower's other floors: a soak in the Bathhouse, a book in the
--     Library, the crumhorn in the Music Room... each floor has its own pastimes (wb.pastimes);
--   * one day off a week, and a cold sends them back to bed for the afternoon.
-- The tower view says where each apprentice is right now and until when, so the floor view can
-- show them there and Follow can walk with them from floor to floor. The apprentice card shows the
-- whole day, and the diary tells how they spent the evening.
-- Work and the economy are unchanged: minions keep every floor running round the clock.

-- ---------------------------------------------------------------- what there is to do on each floor
create table wb.pastimes (
  kind  text not null,
  n     int  not null,
  doing text not null,   -- "reading in a big chair in the Library" (what the card and the floor say now)
  did   text not null,   -- "read in the big chair in the Library" (how the diary tells it)
  primary key (kind, n)
);
alter table wb.pastimes enable row level security;
insert into wb.pastimes (kind, n, doing, did) values
  ('hearth', 1, 'toasting crumpets at the Hearth', 'toasted crumpets at the Hearth'),
  ('hearth', 2, 'warming their toes by the Hearth', 'warmed my toes by the Hearth'),
  ('hearth', 3, 'staring into the fire at the Hearth', 'stared into the fire at the Hearth for ages'),
  ('kitchen', 1, 'raiding the biscuit tin in the Kitchen', 'raided the biscuit tin in the Kitchen'),
  ('kitchen', 2, 'licking the cake spoon in the Kitchen', 'licked the cake spoon in the Kitchen'),
  ('library', 1, 'reading in a big chair in the Library', 'read in the big chair in the Library'),
  ('library', 2, 'looking for a book about dragons in the Library', 'looked for a book about dragons in the Library and found three'),
  ('garden', 1, 'pottering about the Garden', 'pottered about in the Garden'),
  ('garden', 2, 'talking to the tomatoes in the Garden', 'talked to the tomatoes in the Garden'),
  ('observatory', 1, 'looking at the moon in the Observatory', 'looked at the moon through the big telescope'),
  ('observatory', 2, 'naming stars in the Observatory', 'named a star after myself in the Observatory'),
  ('forge', 1, 'warming their hands at the Forge', 'warmed my hands at the Forge'),
  ('mirrors', 1, 'pulling faces in the Hall of Mirrors', 'pulled faces in the Hall of Mirrors'),
  ('mirrors', 2, 'practising a heroic pose in the Hall of Mirrors', 'practised my heroic pose in the Hall of Mirrors'),
  ('rooftop', 1, 'watching the clouds from the Rooftop', 'watched the clouds go by from the Rooftop'),
  ('rooftop', 2, 'flying a kite on the Rooftop', 'flew a kite off the Rooftop'),
  ('hall', 1, 'trying to conjure a sandwich in the Conjuring Hall', 'tried to conjure a sandwich in the Conjuring Hall and got a sock'),
  ('workshop', 1, 'tinkering with a clockwork mouse in the Workshop', 'tinkered with my clockwork mouse in the Workshop'),
  ('bathhouse', 1, 'having a long soak in the Bathhouse', 'had a long soak in the Bathhouse'),
  ('bathhouse', 2, 'racing rubber ducks in the Bathhouse', 'raced rubber ducks in the Bathhouse'),
  ('armory', 1, 'trying on helmets in the Armory', 'tried on every helmet in the Armory'),
  ('scriptorium', 1, 'doodling in the margins in the Scriptorium', 'doodled dragons in the margins in the Scriptorium'),
  ('belfry', 1, 'counting pigeons in the Bell Tower', 'counted the pigeons in the Bell Tower (forty-one)'),
  ('alchemy', 1, 'making fizzy pop in the Alchemy Lab', 'made fizzy pop in the Alchemy Lab'),
  ('dormitory', 1, 'napping in the Dormitory', 'had a nap in the Dormitory'),
  ('dormitory', 2, 'building a pillow fort in the Dormitory', 'built a pillow fort in the Dormitory'),
  ('menagerie', 1, 'feeding the creatures in the Menagerie', 'fed the creatures in the Menagerie'),
  ('menagerie', 2, 'teaching a newt to sit in the Menagerie', 'taught a newt to sit in the Menagerie'),
  ('music', 1, 'practising the crumhorn in the Music Room', 'practised the crumhorn in the Music Room'),
  ('music', 2, 'singing very loudly in the Music Room', 'sang very loudly in the Music Room'),
  ('tearoom', 1, 'having a scone in the Tea Room', 'had a scone with jam in the Tea Room'),
  ('tearoom', 2, 'gossiping over tea in the Tea Room', 'gossiped over tea in the Tea Room');

-- ---------------------------------------------------------------- the timetable
-- one block of the day: minutes after midnight (Pacific), the floor, what kind of thing, and the words
create function wb.rblock(m0 int, m1 int, idx int, what text, doing text) returns jsonb language sql immutable as $$
  select jsonb_build_object('from', m0, 'to', m1, 'idx', idx, 'what', what, 'doing', doing)
$$;
-- A day in an apprentice's life. fl: the tower's floors in order, [{idx, kind}]. work: the floor
-- they work on. Blocks run from midnight to midnight with no gaps. what is one of
-- sleep, meal, work, break, free, rest; free blocks also carry did (how the diary tells it).
create function wb.routine(aid bigint, d date, fl jsonb, work int, sick boolean default false, upto int default 1440) returns jsonb
language plpgsql stable as $$
declare s text := aid::text || ':' || d::text;
        owl int := wb.pick(aid::text || 'owl', 3);              -- 0 early bird, 1 ordinary, 2 night owl
        off boolean := wb.pick(aid::text || 'dayoff', 7) = extract(dow from d)::int;   -- one day off a week
        kinds text[] := array(select x->>'kind' from jsonb_array_elements(fl) x);
        idxs int[] := array(select (x->>'idx')::int from jsonb_array_elements(fl) x);
        wake int; bed int; m int; len int; slot int := 0; i int; supper boolean := false;
        bedroom int; sleep_at text; eat int; eat_at text; wk text; out jsonb := '[]'; fun jsonb; prev int := -1;
        steps text[]; seen text[] := '{}';
        -- every pastime the tower offers, looked up once
        cand jsonb := (select coalesce(jsonb_agg(jsonb_build_object('idx', (f->>'idx')::int, 'doing', p.doing, 'did', p.did, 'key', p.kind || p.n)), '[]')
                         from jsonb_array_elements(fl) f join wb.pastimes p on p.kind = f->>'kind');
begin
  if coalesce(array_length(idxs, 1), 0) = 0 then return out; end if;
  if not (work = any(idxs)) then work := idxs[1]; end if;
  wk := wb.floor_name(kinds[array_position(idxs, work)]);
  -- where they sleep and where they eat
  bedroom := coalesce(idxs[array_position(kinds, 'dormitory')], idxs[array_position(kinds, 'hearth')], idxs[1]);
  sleep_at := case when 'dormitory' = any(kinds) then 'asleep in the Dormitory' else 'asleep by the Hearth' end;
  eat := coalesce(idxs[array_position(kinds, 'kitchen')], idxs[array_position(kinds, 'tearoom')], bedroom);
  eat_at := 'in the ' || wb.floor_name(kinds[array_position(idxs, eat)]);
  if eat_at = 'in the Hearth' then eat_at := 'by the Hearth'; end if;
  wake := 330 + owl * 80 + wb.pick(s || 'wake', 30);
  bed := least(1439, wake + 930 + wb.pick(s || 'bed', 60));
  out := out || wb.rblock(0, wake, bedroom, 'sleep', sleep_at);
  m := wake;
  steps := array['breakfast', 'work', 'break', 'work', 'lunch', 'work2'];
  foreach wk in array steps loop
    if m > upto then return jsonb_build_object('blocks', out, 'off', off, 'owl', owl, 'dorm', 'dormitory' = any(kinds)); end if;
    len := case wk when 'breakfast' then 30 + wb.pick(s || 'bf', 15) when 'lunch' then 40 + wb.pick(s || 'ln', 20)
                   when 'break' then 20 when 'work' then 100 + wb.pick(s || 'w' || m, 60) else 170 + wb.pick(s || 'w2', 50) end;
    if wk in ('breakfast', 'lunch') then
      out := out || wb.rblock(m, m + len, eat, 'meal', 'having ' || wk || ' ' || eat_at);
    elsif wk = 'break' then
      out := out || wb.rblock(m, m + len, eat, 'break', case when off then 'having a cup of tea ' else 'on a tea break ' end || eat_at);
    elsif wk = 'work2' and sick then
      out := out || wb.rblock(m, m + len, bedroom, 'rest', 'tucked up in bed, feeling sorry for themselves');
    elsif off then
      -- a day off: free time instead of work
      fun := wb.pastime(s, slot, cand, fl, work, prev, seen); slot := slot + 1; prev := (fun->>'idx')::int; seen := seen || (fun->>'key');
      out := out || (wb.rblock(m, m + len, prev, 'free', fun->>'doing') || jsonb_build_object('did', fun->>'did'));
    else
      out := out || wb.rblock(m, m + len, work, 'work', case when kinds[array_position(idxs, work)] = 'hearth' then 'at work by the Hearth'
                                                              else 'at work in the ' || wb.floor_name(kinds[array_position(idxs, work)]) end);
    end if;
    m := m + len;
  end loop;
  -- the evening: free time, with supper in it
  while m < bed loop
    if m > upto then return jsonb_build_object('blocks', out, 'off', off, 'owl', owl, 'dorm', 'dormitory' = any(kinds)); end if;
    if slot > 0 and not supper and m + 50 <= bed then
      out := out || wb.rblock(m, m + 50, eat, 'meal', 'having supper ' || eat_at); m := m + 50; supper := true; continue;
    end if;
    len := 70 + wb.pick(s || 'f' || slot, 40);
    if m + len > bed - 30 then len := bed - m; end if;
    if sick then
      out := out || wb.rblock(m, m + len, bedroom, 'rest', 'tucked up in bed, feeling sorry for themselves');
    else
      fun := wb.pastime(s, slot, cand, fl, work, prev, seen); prev := (fun->>'idx')::int; seen := seen || (fun->>'key');
      out := out || (wb.rblock(m, m + len, prev, 'free', fun->>'doing') || jsonb_build_object('did', fun->>'did'));
    end if;
    slot := slot + 1; m := m + len;
  end loop;
  out := out || wb.rblock(bed, 1440, bedroom, 'sleep', sleep_at);
  return jsonb_build_object('blocks', out, 'off', off, 'owl', owl, 'dorm', 'dormitory' = any(kinds));
end $$;
-- something to do in free time: a pastime on another floor (not the one they work on, nor the one
-- they were just on, and not one they already did today), or a wander up and down the stairs if
-- the tower has nothing to offer yet
create function wb.pastime(s text, slot int, cand jsonb, fl jsonb, work int, prev int, seen text[]) returns jsonb language sql stable as $$
  select coalesce(
    (select c from jsonb_array_elements(cand) c where (c->>'idx')::int <> prev
      order by (c->>'key') = any(seen), ((c->>'idx')::int = work), wb.ahash(s || 'fun' || slot || (c->>'key')) limit 1),
    jsonb_build_object('idx', (fl->(wb.pick(s || 'roam' || slot, jsonb_array_length(fl)))->>'idx')::int,
                       'doing', 'wandering up and down the stairs', 'did', 'wandered up and down the stairs', 'key', 'roam'))
$$;
-- the same, for one apprentice as they are today: their tower's floors, their own floor, a cold
create function wb.routine_of(aid bigint, d date) returns jsonb language sql stable as $$
  select wb.routine(aid, d,
    (select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') from wb.floors f join wb.apprentices a on a.wizard_id = f.wizard_id where a.id = aid),
    (wb.apprentice_floor(aid)).idx,
    exists (select 1 from wb.life_marks m where m.apprentice_id = aid and m.day = d and m.kind = 'sick'))
$$;
-- where the timetable has them at this minute (Pacific)
create function wb.routine_now(r jsonb, at timestamptz default now()) returns jsonb language sql stable as $$
  select b from jsonb_array_elements(r->'blocks') b
   where (b->>'to')::int > (extract(hour from at at time zone 'America/Los_Angeles') * 60 + extract(minute from at at time zone 'America/Los_Angeles'))::int
   order by (b->>'from')::int limit 1
$$;
-- a block's start or end as a real time, for the card
create function wb.routine_at(d date, m int) returns timestamptz language sql stable as $$
  select (d::timestamp + make_interval(mins => m)) at time zone 'America/Los_Angeles'
$$;
-- the diary's evening: "After work I had a long soak in the Bathhouse, then read in the Library."
create function wb.routine_line(r jsonb, s text) returns text language sql stable as $$
  with did as (select b->>'did' t, row_number() over (order by (b->>'from')::int) n
                 from jsonb_array_elements(r->'blocks') b where b->>'what' = 'free'),
       top as (select t, n, least(case when (r->>'off')::boolean then 3 else 2 end, (select count(*) from did)) c from did)
  select case when (r->>'off')::boolean
    then (array['My day off! I ', 'A whole day off. I ', 'No work today. I '])[1 + wb.pick(s || 'offl', 3)]
    else (array['After work I ', 'In the evening I ', 'Once work was done I '])[1 + wb.pick(s || 'eve', 3)] end
    || string_agg(t, case when n = c and c > 2 then ', and then ' else ', then ' end order by n) || '.'
  from top where n <= c
  having count(*) > 0
$$;
revoke all on function wb.rblock(int, int, int, text, text), wb.routine(bigint, date, jsonb, int, boolean, int), wb.pastime(text, int, jsonb, jsonb, int, int, text[]),
  wb.routine_of(bigint, date), wb.routine_now(jsonb, timestamptz), wb.routine_at(date, int), wb.routine_line(jsonb, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- the diary tells the evening
update wb.config set value = value || '{"evening": 70, "no_dorm": 20}'::jsonb where key = 'life';
insert into wb.life_lines (kind, n, text) values
  ('no_dorm', 1, 'Slept by the Hearth again. My back would love a Dormitory.'),
  ('no_dorm', 2, 'Somebody rolled into the fire irons in the night. We really need a Dormitory.'),
  ('no_dorm', 3, 'Slept on the Hearth rug again. It smells of crumpets, which is nice, but still.'),
  ('no_dorm', 4, 'Woke up with a cat on my face and soot in my ear. A Dormitory would be lovely.')
on conflict do nothing;

-- ---------------------------------------------------------------- redefined (from the live definitions)
CREATE OR REPLACE FUNCTION wb.write_diary(aid bigint)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare a wb.apprentices; today date := (now() at time zone 'America/Los_Angeles')::date; d date; s text; r jsonb := wb.cfg('life');
        f wb.floors; kinds text[]; wiz text; parts text[]; ks text[]; good int; bad int; ctx jsonb; l wb.life_lines;
        e wb.life_events; m record; other wb.apprentices; bond wb.bonds; raid record; bb record; hap text; t text;
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; rt jsonb; v_tone text; v_memo text; wx int;  -- wx: how many lines are not their own (weather, work, the tower's day)
begin
  select * into a from wb.apprentices where id = aid;
  if a.id is null then return; end if;
  perform wb.sim_tower(a.wizard_id);
  -- read them again, locked: another request may have written pages while this one waited
  select * into a from wb.apprentices where id = aid for update;
  d := greatest((a.joined_at at time zone 'America/Los_Angeles')::date, today - 13,
                coalesce((select max(day) + 1 from wb.diary where apprentice_id = aid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = a.wizard_id;
  kinds := coalesce(kinds, '{}');
  select name into wiz from wb.wizards where id = a.wizard_id;
  f := wb.apprentice_floor(aid);
  v_story := a.story; v_life := a.life; cur_goal := a.goal;
  while d < today loop   -- only finished days get a page
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0;
    select count(*) into crew from wb.crew(a.wizard_id, d);
    select * into friend from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind = 'friend' and b.since <= d order by wb.ahash((s || b.a || b.b)) limit 1);
    select * into heart from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind = 'sweetheart' and b.since <= d limit 1);
    -- someone else in the day's story: a friend half the time, else anyone
    select * into other from wb.apprentices x where x.wizard_id = a.wizard_id and x.id <> aid and (x.joined_at at time zone 'America/Los_Angeles')::date <= d
      order by (friend.id is not null and x.id = friend.id and wb.pick(s || 'pal', 2) = 0) desc, wb.ahash((s || 'o' || x.id)) limit 1;
    ctx := jsonb_build_object('like', a.likes[1 + wb.pick(s || 'which', 2)], 'fear', a.fear, 'goal', cur_goal, 'floor', wb.floor_name(f.kind),
      'wizard', coalesce(wiz, 'the wizard'), 'other', other.name, 'otherlike', coalesce(other.likes[1], 'nothing much'),
      'friend', friend.name, 'sweetheart', heart.name);

    -- the weather, the same all over the island
    if wb.pick(d::text || 'wx', 100) < (r->>'weather')::int then
      select text into t from wb.life_lines where kind = 'weather' order by wb.ahash((d::text || 'weather' || wb.life_lines.n)) limit 1;
      parts := parts || t; wx := 1;
    end if;
    -- the day's work (unless it was their day off), then how they spent the evening (wb.routine)
    rt := wb.routine_of(aid, d);
    if not coalesce((rt->>'off')::boolean, false) then
      l := wb.fresh_line('frame', s, aid, d, 4); ks := ks || (l.kind || ':' || l.n); t := l.text;
      l := wb.fresh_line('work_' || coalesce(f.kind, 'hearth'), s, aid, d, 2); ks := ks || (l.kind || ':' || l.n);
      parts := parts || wb.fill(format(t, coalesce(l.text, 'worked hard')), ctx);
    end if;
    t := wb.routine_line(rt, s);
    if t is not null and (coalesce((rt->>'off')::boolean, false) or wb.pick(s || 'rt', 100) < (r->>'evening')::int) then parts := parts || t; end if;
    -- nowhere proper to sleep: a hint, once the tower is tall enough to build a Dormitory
    if not coalesce((rt->>'dorm')::boolean, true) and cardinality(kinds) >= wb.floor_unlock('dormitory') and wb.pick(s || 'nodorm', 100) < (r->>'no_dorm')::int then
      l := wb.fresh_line('no_dorm', s, aid, d, 4); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;

    -- an attack or the Big Bad that day
    select v.outcome, fo.name into raid from wb.raids rd join wb.invasions v on v.id = rd.invasion_id join wb.foes fo on fo.key = v.foe
      where rd.wizard_id = a.wizard_id and (v.arrives_at at time zone 'America/Los_Angeles')::date = d limit 1;
    if raid.outcome is not null then
      parts := parts || format('%s came to the tower. %s', raid.name,
        case raid.outcome when 'rout' then (array['We sent them packing! I cheered until I was hoarse.', 'We won! I threw a spoon at one. It helped.'])[1 + wb.pick(s || 'rv', 2)]
                          when 'standoff' then (array['Nobody won. I hid behind a barrel, just in case.', 'A draw. Everyone is pretending they meant it.'])[1 + wb.pick(s || 'rv', 2)]
                          else (array['They made a terrible mess. I spent the evening tidying and found three of my own socks.', 'They tracked mud up every stair. I mopped till midnight.'])[1 + wb.pick(s || 'rv', 2)] end);
      v_memo := coalesce(v_memo, 'the attack');
    end if;
    select v.name, b.outcome into bb from wb.bigbad_raids rd join wb.bigbads b on b.id = rd.bigbad_id join wb.bigbad_variants v on v.key = b.variant
      where rd.wizard_id = a.wizard_id and (b.arrives_at at time zone 'America/Los_Angeles')::date = d limit 1;
    if bb.outcome is not null then
      parts := parts || format('%s came upon the land! %s', bb.name,
        case bb.outcome when 'rout' then 'Everyone was splendid.' when 'standoff' then 'We muddled through.' else 'What a day. We will be finding bits of it for weeks.' end);
      v_memo := coalesce(v_memo, bb.name);
    end if;

    -- whatever happened to the whole tower, in their own words
    select happening into hap from wb.tower_days where wizard_id = a.wizard_id and day = d;
    if hap is not null then
      select * into e from wb.life_events where key = hap;
      parts := parts || (wb.fill(e.say->'t'->>wb.pick(s || 'hv', jsonb_array_length(e.say->'t')), ctx)
                         || case when e.fear = a.fear then ' I was terrified, obviously.' else '' end);
      if e.fear = a.fear then bad := bad + 1; end if;
      v_memo := coalesce(v_memo, wb.fill(e.memo, ctx, false));
    end if;

    -- what a craze led to, for the whole tower
    select t.fallout, t.fallout_n into hap, cnt from wb.tower_days t where t.wizard_id = a.wizard_id and t.day = d;
    if hap is not null then
      parts := parts || wb.fill((select ev.extra->'fallout'->cnt->>'d' from wb.life_events ev where ev.key = hap), ctx);
    end if;
    wx := cardinality(parts);   -- everything after this is their own
    -- sick, a craze, a squabble
    for m in select lm.*, ev.say, ev.extra, o.name as oname, case when o.wizard_id <> a.wizard_id then ow.name end as otower
             from wb.life_marks lm join wb.life_events ev on ev.key = lm.key
             left join wb.apprentices o on o.id = lm.other left join wb.wizards ow on ow.id = o.wizard_id
             where lm.apprentice_id = aid and lm.day = d order by lm.kind loop
      ctx := ctx || jsonb_build_object('other', m.oname, 'ailment', m.extra->>'name', 'fad', m.extra->>'name', 'cause', m.extra->>'cause', 'tower', m.otower);
      if m.kind = 'sick' then
        if m.step = 1 then
          bad := bad + 1;
          if m.otower is not null then
            l := wb.fresh_line('caught_visitor', s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          elsif m.other is not null and wb.pick(s || 'cv', 100) < 60 then
            l := wb.fresh_line('caught', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          else parts := parts || wb.fill(m.say->'start'->>wb.pick(s || 'sv', jsonb_array_length(m.say->'start')), ctx); end if;
          v_memo := coalesce(v_memo, m.extra->>'name');
        elsif m.step = m.len then
          good := good + 1;
          if jsonb_array_length(m.say->'end') > 0 then parts := parts || wb.fill(m.say->'end'->>wb.pick(s || 'ev', jsonb_array_length(m.say->'end')), ctx); end if;
        elsif jsonb_array_length(m.say->'mid') > 0 then
          parts := parts || wb.fill(m.say->'mid'->>wb.pick(s || 'mv', jsonb_array_length(m.say->'mid')), ctx);
        end if;
      elsif m.kind = 'fad' then
        if m.step = 1 then
          good := good + 1;
          if m.otower is not null then l := wb.fresh_line('fad_visitor', s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          elsif m.other is not null then l := wb.fresh_line('fad_caught', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx); end if;
          parts := parts || wb.fill(m.say->'start'->>wb.pick(s || 'fv', jsonb_array_length(m.say->'start')), ctx);
          v_memo := coalesce(v_memo, m.extra->>'name');
        elsif m.step = m.len then
          parts := parts || wb.fill(m.say->'over'->>wb.pick(s || 'fo', jsonb_array_length(m.say->'over')), ctx);
        elsif wb.pick(s || 'fd', 100) < 60 then
          parts := parts || wb.fill(m.say->'doing'->>((m.step + wb.pick(aid::text || m.key, 7)) % jsonb_array_length(m.say->'doing')), ctx);
        end if;
      elsif m.kind = 'rival' then
        parts := parts || wb.fill(m.say->(m.role)->>wb.pick(s || 'rv', jsonb_array_length(m.say->(m.role))), ctx);
        if m.key = 'r_truce' then
          good := good + 2;
          v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Made peace with ' || m.oname));
        end if;
        v_memo := coalesce(v_memo, 'the business with ' || m.oname);
        continue;
      else  -- feud
        if m.step = 1 then
          bad := bad + 1; l := wb.fresh_line('feud_start', s, aid, d, 30);
          v_memo := coalesce(v_memo, 'the row with ' || m.oname);
        elsif m.step = m.len then
          good := good + 1;
          bond := null;
          select * into bond from wb.bonds b where b.a = least(aid, m.other) and b.b = greatest(aid, m.other) and b.since = d;
          l := case when bond.kind = 'rival' then wb.fresh_line('rival_start', s, aid, d, 60)
                    when bond.kind = 'friend' then wb.fresh_line('feud_friends', s, aid, d, 30) else wb.fresh_line('feud_end', s, aid, d, 30) end;
          if bond.kind = 'rival' then
            v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Started a rivalry with ' || m.oname));
          end if;
        else
          l := wb.fresh_line('feud_mid', s, aid, d, 7);
        end if;
        ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
      end if;
    end loop;
    ctx := ctx || jsonb_build_object('other', other.name);

    -- what's going on around them that they're not part of
    select ev.extra->>'name', count(*) into t, cnt from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices x on x.id = lm.apprentice_id
      where x.wizard_id = a.wizard_id and lm.day = d and lm.kind = 'sick' group by 1 order by 2 desc limit 1;
    if cnt >= 3 and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'sick') and wb.pick(s || 'gr', 100) < 40 then
      l := wb.fresh_line('going_round', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('ailment', t));
    end if;
    cnt := 0;
    select ev.extra->>'name', count(*) into t, cnt from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices x on x.id = lm.apprentice_id
      where x.wizard_id = a.wizard_id and lm.day = d and lm.kind = 'fad' group by 1 order by 2 desc limit 1;
    if cnt >= 3 and cnt * 3 >= crew and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'fad') and wb.pick(s || 'fr', 100) < 30 then
      l := wb.fresh_line('fad_refuse', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('fad', t));
    end if;
    if friend.id is not null and wb.pick(s || 'sd', 100) < 50 then
      select o.name into t from wb.life_marks lm join wb.apprentices o on o.id = lm.other
        where lm.apprentice_id = friend.id and lm.day = d and lm.kind = 'feud' and lm.step = 1 and lm.other <> aid;
      if t is not null then
        l := wb.fresh_line('feud_sides', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('other', t));
      end if;
    end if;

    -- one thing of their own: a follow-up that is due, or something new
    e := null; nxt := v_life->'next';
    if nxt is not null and (nxt->>'on')::date <= d then
      select * into e from wb.life_events where key = nxt->>'key';
      if nxt->>'other' is not null then ctx := ctx || jsonb_build_object('other', (select name from wb.apprentices where id = (nxt->>'other')::bigint)); end if;
      v_life := v_life - 'next';
    elsif wb.pick(s || 'ev', 100) < (r->>'event')::int and cardinality(parts) < 4 then
      cnt := wb.pick(s || 'tone', 100);
      v_tone := case when cnt < (r->>'good')::int then 'good' when cnt < (r->>'good')::int + (r->>'meh')::int then 'meh' else 'bad' end;
      select * into e from wb.life_events ev where ev.grp = 'day' and not ev.step
        and (ev.floor is null or ev.floor = f.kind or (ev.floor = any(kinds) and wb.pick(s || 'away', 3) = 0))
        and (ev.fear is null or ev.fear = a.fear)
        and (ev.needs is null or (ev.needs = 'friend' and friend.id is not null) or (ev.needs = 'sweetheart' and heart.id is not null))
        and (other.id is not null or ev.say::text not like '%{other}%')
        and (v_life->'next' is null or ev.next is null)
        and not exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day > d - ev.cool and ev.key = any(x.keys))
        and not exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ev.key = any(x.keys))
        order by (ev.tone = v_tone) desc, wb.ahash((s || ev.key)) limit 1;
    end if;
    if e.key is not null then
      -- each telling of an event they have had before uses its next wording
      cnt := (select count(*) from wb.diary x where x.apprentice_id = aid and e.key = any(x.keys))::int;
      parts := parts || wb.fill(e.say->'t'->>((cnt + wb.pick(aid::text || e.key, 7)) % jsonb_array_length(e.say->'t')), ctx);
      ks := ks || e.key;
      if e.tone = 'good' then good := good + 1; elsif e.tone = 'bad' then bad := bad + 1; end if;
      v_memo := coalesce(v_memo, wb.fill(e.memo, ctx, false));
      if e.milestone is not null then v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', e.milestone)); end if;
      if e.next is not null then
        v_life := v_life || jsonb_build_object('next', jsonb_build_object('key', e.next[1 + wb.pick(s || 'nx', cardinality(e.next))],
          'on', d + e.gap[1] + wb.pick(s || 'gap', e.gap[2] - e.gap[1] + 1), 'other', other.id));
      end if;
    end if;

    -- their dream, a step at a time
    if wb.pick(s || 'goal', 100) < (r->>'goal')::int and cardinality(parts) < 5
       and (v_life->>'goal_at' is null or d - (v_life->>'goal_at')::date >= 3) then
      cnt := coalesce((v_life->>'goal_step')::int, 0) + 1;
      if cnt <= 4 then
        l := wb.fresh_line('goal_' || cnt, s, aid, d, 60); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
        v_life := v_life || jsonb_build_object('goal_step', cnt, 'goal_at', d);
      else
        l := wb.fresh_line('goal_done', s, aid, d, 60); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
        v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Achieved a dream: ' || cur_goal));
        good := good + 2; v_memo := coalesce(v_memo, cur_goal);
        v_life := v_life || jsonb_build_object('goal_step', 0, 'goal_at', d, 'goals', coalesce(v_life->'goals', '[]') || to_jsonb(cur_goal));
        cur_goal := wb.fresh_bit('goal', s, array(select x.goal from wb.apprentices x where x.wizard_id = a.wizard_id)
                  || array(select jsonb_array_elements_text(v_life->'goals')));
        l := wb.fresh_line('goal_new', s, aid, d, 60); ks := ks || (l.kind || ':' || l.n);
        parts := parts || wb.fill(l.text, ctx || jsonb_build_object('goal', cur_goal));
      end if;
    end if;

    -- friends and sweethearts: new ones (made in the tower's day), and time with old ones
    for bond in select * from wb.bonds b where aid in (b.a, b.b) and b.since = d loop
      ctx := ctx || jsonb_build_object('other', (select x.name from wb.apprentices x where x.id = case when bond.a = aid then bond.b else bond.a end),
                                       'otherlike', (select x.likes[1] from wb.apprentices x where x.id = case when bond.a = aid then bond.b else bond.a end));
      if bond.kind = 'sweetheart' then
        l := wb.fresh_line('in_love', s, aid, d, 60); good := good + 2;
        v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Fell in love with ' || (ctx->>'other')));
        v_memo := coalesce(v_memo, ctx->>'other');
      elsif bond.kind = 'rival' or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind in ('feud', 'rival') and lm.other in (bond.a, bond.b)) then
        continue;   -- told with the squabble or the rivalry
      else
        l := wb.fresh_line('new_friend', s, aid, d, 14); good := good + 1;
      end if;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end loop;
    if wb.pick(s || 'bond', 100) < (r->>'bond')::int and cardinality(parts) < 5 and (heart.id is not null or friend.id is not null) then
      if heart.id is not null and (friend.id is null or wb.pick(s || 'hf', 2) = 0) then
        if not exists (select 1 from wb.bonds b where b.a = least(aid, heart.id) and b.b = greatest(aid, heart.id) and b.since = d) then
          l := wb.fresh_line('sweetheart', s, aid, d, 10); good := good + 1;
          ks := ks || (l.kind || ':' || l.n); parts := parts || (heart.name || ' and I ' || l.text || '.');
        end if;
      elsif not exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.since = d) then
        l := wb.fresh_line('friend_time', s, aid, d, 10);
        ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('other', friend.name));
      end if;
    end if;

    -- looking back a few days
    if wb.pick(s || 'cb', 100) < (r->>'callback')::int and cardinality(parts) < 5 then
      select x.memo into t from wb.diary x where x.apprentice_id = aid and x.day between d - 6 and d - 2 and x.memo is not null order by x.day desc limit 1;
      if t is not null then l := wb.fresh_line('callback', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || format(l.text, t); end if;
    end if;
    -- a quiet day still gets a little something of its own
    if cardinality(parts) = wx then
      -- not one they used lately, nor one a tower-mate used today
      select * into l from wb.life_lines ll where ll.kind = 'small'
        order by exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day >= d - 14 and ('small:' || ll.n) = any(x.keys)),
                 exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ('small:' || ll.n) = any(x.keys)),
                 wb.ahash((s || ll.n)) limit 1;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end if;
    -- and how it felt
    v_tone := case when bad > good then 'bad' when good > bad then 'good' else 'meh' end;
    if wb.pick(s || 'close', 100) < (r->>'close')::int then
      l := wb.fresh_line('close_' || v_tone, s, aid, d, 7); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;

    insert into wb.diary (apprentice_id, day, text, keys, tone, memo) values (aid, d, array_to_string(parts, ' '), ks, v_tone, v_memo) on conflict do nothing;
    d := d + 1;
  end loop;
  update wb.apprentices set story = v_story, life = v_life, goal = cur_goal where id = aid;
end $function$;

CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; tc jsonb := e->'teacups'; tgt double precision; fl jsonb; today date := wb.pacific_day(now());
        mnow int := (extract(hour from now() at time zone 'America/Los_Angeles') * 60 + extract(minute from now() at time zone 'America/Los_Angeles'))::int;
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
    'beds', wb.beds(nf), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'level', wb.floor_level(wid, f.built_at), 'days', wb.floor_days(wid, f.built_at),
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end,
                 'mess_level', wb.mess_level(f.mess_until, now(), wb.mess_fade(st)),
                 'mess_text', case when wb.mess_level(f.mess_until, now(), wb.mess_fade(st)) > 0
                   then wb.mess_text(f.kind, wb.mess_level(f.mess_until, now(), wb.mess_fade(st)), wid::text || f.idx || f.mess) end,
                 'works', (r->'works'->>(f.idx))::float) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'away', a.away_since is not null,
        -- their own floor, and where today's routine has them right now (wb.routine)
        'work', case when nf > 0 then (fl->((a.n % nf)::int)->>'idx')::int end, 'at', (rt.b->>'idx')::int, 'what', rt.b->>'what', 'doing', rt.b->>'doing',
        'until', wb.routine_at(today, (rt.b->>'to')::int)) order by a.id), '[]')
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
    'teacup', jsonb_build_object('mood', wb.tea_mood(wb.mood_level(t.tea, (r->>'mess_pts')::int, r->>'threat')),
      'level', wb.mood_level(t.tea, (r->>'mess_pts')::int, r->>'threat'), 'mess_pts', r->'mess_pts', 'threat', r->'threat',
      'tidy', wb.mood_tidy((r->>'mess_pts')::int), 'weights', wb.cfg('econ')->'mood', 'target', tgt, 'brew', r->'brew', 'drink', r->'drink', 'drift', (tc->>'drift')::float,
      'kettle', (tc->>'kettle')::float, 'kettle_at', t.kettle_at + make_interval(secs => (tc->>'kettle_secs')::int),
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
  ))::json;
end $function$;

CREATE OR REPLACE FUNCTION public.wb_apprentice(spell text, id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); a wb.apprentices; f wb.floors; today date := (now() at time zone 'America/Los_Angeles')::date;
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  if a.id is null then perform wb.fail('Nobody by that name works here.'); end if;
  perform wb.write_diary(a.id);
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  f := wb.apprentice_floor(a.id);
  return json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'tower', a.wizard_id, 'joined_at', a.joined_at,
    'likes', a.likes, 'fear', a.fear, 'goal', a.goal, 'strength', a.strength, 'weakness', a.weakness,
    'home', a.home, 'before', a.before, 'why', a.why, 'story', a.story,
    'floor', json_build_object('idx', f.idx, 'kind', f.kind),
    -- today's timetable, with real times, and where they are now
    'today', (select jsonb_build_object('off', x.r->'off', 'owl', x.r->'owl', 'dorm', x.r->'dorm', 'now', wb.routine_now(x.r),
                'blocks', (select jsonb_agg(b || jsonb_build_object('start', wb.routine_at(today, (b->>'from')::int), 'end', wb.routine_at(today, (b->>'to')::int))
                                            order by (b->>'from')::int) from jsonb_array_elements(x.r->'blocks') b))
              from (select wb.routine_of(a.id, today) r) x where a.away_since is null),
    'now', (select coalesce(json_agg(case m.kind when 'sick' then 'has ' || (e.extra->>'name')
                                                 when 'fad' then 'into ' || (e.extra->>'name')
                                                 else 'not speaking to ' || o.name end order by m.kind), '[]')
            from wb.life_marks m join wb.life_events e on e.key = m.key left join wb.apprentices o on o.id = m.other
            where m.apprentice_id = a.id and m.day = today and m.kind <> 'rival' and (m.step < m.len or m.kind = 'sick')),
    'people', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'kind', b.kind, 'since', b.since) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id order by x.day desc limit 14) d),
    'pets', (select coalesce(json_agg(json_build_object('kind', p.kind, 'name', p.name, 'from', z.name, 'at', p.at) order by p.at), '[]')
             from wb.pets p left join wb.wizards z on z.id = p.from_id where p.apprentice_id = a.id),
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;
