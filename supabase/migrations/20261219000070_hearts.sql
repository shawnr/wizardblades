-- Apprentices who mingle and fall in love, part 1: at home (design approved by Shawn, Dec 19:
-- https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc).
--   * Friendships grow from time actually spent together. wb.encounters reads two apprentices'
--     timetables (wb.routine) and finds where they shared a floor: the same pastime after work counts
--     most, then a shift, then a meal. wb.pairs remembers where they first met and how often since.
--   * Every pair has a fixed chemistry (wb.chem): a spark of their own, the same hours (early birds,
--     night owls), and a shared like. Some pairs click and some never quite do.
--   * Best friends (one each), and mentors: an old hand looks after a newcomer on the same floor.
--   * Love in stages: a crush only they know about, courting (now both write about it), then
--     sweethearts, then steady after a few weeks, with anniversaries. A crush that isn't returned
--     fades kindly. About one in six apprentices never falls for anyone and is happy that way.
--   * One love each. Nobody moves towers, moves in, or has a baby.
-- Every step lands in both diaries the same game day as a life mark (kind 'meet' or 'heart'),
-- told from each side (role a and b) by wb.heart_page. Rates are in wb.config 'life'.

-- ---------------------------------------------------------------- tables
alter table wb.bonds drop constraint bonds_kind_check;
alter table wb.bonds add constraint bonds_kind_check
  check (kind in ('friend', 'best', 'mentor', 'crush', 'courting', 'sweetheart', 'steady', 'rival'));
-- who has the crush, or who is the mentor
alter table wb.bonds add column by_id bigint references wb.apprentices(id) on delete cascade;

-- every pair that has crossed paths: where and when they first met, and how often since
create table wb.pairs (
  a       bigint not null references wb.apprentices(id) on delete cascade,
  b       bigint not null references wb.apprentices(id) on delete cascade,
  seen    int  not null default 1,
  met_on  date not null,
  met_at  text not null,
  last    date not null,
  faded   date,          -- a crush between them was not returned (so it won't come back)
  primary key (a, b), check (a < b)
);
create index pairs_b_idx on wb.pairs (b);
alter table wb.pairs enable row level security;
revoke all on wb.pairs from public, anon, authenticated;

alter table wb.life_marks drop constraint life_marks_kind_check;
alter table wb.life_marks add constraint life_marks_kind_check check (kind in ('sick', 'fad', 'feud', 'rival', 'meet', 'heart'));
alter table wb.life_marks add column place text;   -- where they met (meet marks)
alter table wb.life_events drop constraint life_events_grp_check;
alter table wb.life_events add constraint life_events_grp_check check (grp in ('day', 'happening', 'ailment', 'fad', 'feud', 'rivalry', 'meet', 'heart'));

-- rates, per game day (8 a real day). love and friend are per pair who met that day:
-- friend in 200ths times (1 + chemistry), love (a crush) in 1000ths times chemistry.
update wb.config set value = value || '{"friend": 4, "love": 3, "meet": 45, "best": 4, "best_seen": 10, "mentor": 25, "mentor_time": 12,
  "mentor_done": 15, "single": 16, "solo": 3, "crush_day": 30, "court_min": 4, "court": 20, "resolve": 35, "yes": 70,
  "steady_days": 40, "steady": 8, "ritual": 8}'::jsonb where key = 'life';

-- ---------------------------------------------------------------- who they are to each other
-- chemistry, 0 to 4: a spark of their own (0-2), the same hours, a shared like
create function wb.chem(x bigint, y bigint) returns int language sql stable as $$
  select wb.pick(least(x, y) || ':' || greatest(x, y) || 'spark', 3)
       + case when wb.pick(x::text || 'owl', 3) = wb.pick(y::text || 'owl', 3) then 1 else 0 end
       + case when exists (select 1 from wb.apprentices p, wb.apprentices q where p.id = x and q.id = y and p.likes && q.likes) then 1 else 0 end
$$;
-- some apprentices never fall for anyone
create function wb.single(x bigint) returns boolean language sql stable as $$
  select wb.pick(x::text || 'single', 100) < (wb.cfg('life')->>'single')::int
$$;
-- shy ones sit on a crush for ages
create function wb.shy(x bigint) returns boolean language sql immutable as $$ select wb.pick(x::text || 'shy', 3) = 0 $$;
-- not caught up in a love story already (their own, or someone's crush on them): one at a time
create function wb.heart_free(x bigint) returns boolean language sql stable as $$
  select not exists (select 1 from wb.bonds b where x in (b.a, b.b) and b.kind in ('crush', 'courting', 'sweetheart', 'steady'))
$$;

-- where two apprentices of a tower shared a floor on a game day, from their timetables.
-- score: 3 for the same pastime time, 2 for a shift, 1 for a meal or a tea break, summed.
create function wb.encounters(wid uuid, d date) returns table (a bigint, b bigint, score int, place text, free boolean)
language sql stable as $$
  with fl as (select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') j from wb.floors f where f.wizard_id = wid),
  bl as (
    select c.aid, (x->>'from')::int m0, (x->>'to')::int m1, (x->>'idx')::int idx, x->>'what' what, x->>'doing' doing
    from wb.crew(wid, d) c cross join fl
    cross join lateral jsonb_array_elements(wb.routine(c.aid, d, fl.j, (wb.apprentice_floor(c.aid)).idx,
                         exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day = d and m.kind = 'sick'))->'blocks') x
    where x->>'what' in ('free', 'work', 'meal', 'break')),
  hit as (
    select p.aid a, q.aid b, case when p.what = 'free' and q.what = 'free' then 3 when p.what = 'work' and q.what = 'work' then 2 else 1 end pts,
           p.what = 'free' and q.what = 'free' fr,
           case when p.what = 'free' and q.what = 'free' then 'the ' || wb.floor_name(f.kind)
                when p.what = 'work' and q.what = 'work' then 'work'
                else coalesce(nullif(regexp_replace(p.doing, '^(having|on) (a )?', ''), p.doing), 'the ' || wb.floor_name(f.kind)) end place
    from bl p join bl q on q.aid > p.aid and q.idx = p.idx and least(p.m1, q.m1) - greatest(p.m0, q.m0) >= 15
         and (p.what = q.what or (p.what in ('meal', 'break') and q.what in ('meal', 'break')))
    join wb.floors f on f.wizard_id = wid and f.idx = p.idx)
  select h.a, h.b, sum(h.pts)::int, (array_agg(h.place order by h.pts desc, h.place))[1], bool_or(h.fr) from hit h group by h.a, h.b
$$;

-- one heart mark per apprentice per game day: a bigger moment replaces a smaller one
create function wb.heart_rank(k text) returns int language sql immutable as $$
  select case k when 'h_together' then 5 when 'h_fade' then 5 when 'h_court' then 4 when 'h_crush' then 3
                when 'h_best' then 2 when 'h_mentor_start' then 2 when 'h_mentor_done' then 2 when 'h_anniv' then 2 else 1 end
$$;
create function wb.heart_mark(aid bigint, d date, k text, other bigint, role text, place text default null) returns void language sql as $$
  insert into wb.life_marks as m (apprentice_id, day, kind, key, step, len, other, role, place) values (aid, d, 'heart', k, 1, 1, other, role, place)
  on conflict (apprentice_id, day, kind) do update set key = excluded.key, other = excluded.other, role = excluded.role, place = excluded.place
    where wb.heart_rank(m.key) < wb.heart_rank(excluded.key)
$$;

-- ---------------------------------------------------------------- a tower's game day of friendship and love
-- called by wb.sim_tower for each game day, with that day's crew in sim_crew
create function wb.sim_hearts(wid uuid, d date, r jsonb) returns void language plpgsql as $$
declare s text := wid::text || ':' || d::text || ':h'; bd record; who bigint; mate bigint; n int; ch int;
begin
  if to_regclass('pg_temp.sim_meet') is null then
    create temp table sim_meet (a bigint, b bigint, score int, place text, free boolean, primary key (a, b)) on commit drop;
  end if;
  truncate sim_meet;
  insert into sim_meet select * from wb.encounters(wid, d);

  -- remember who has met whom, where and how often
  insert into wb.pairs as p (a, b, seen, met_on, met_at, last) select m.a, m.b, 1, d, m.place, d from sim_meet m
    on conflict (a, b) do update set seen = p.seen + 1, last = d where p.last < d;

  -- each apprentice may write about one of the people they ran into
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, place)
    select distinct on (x.me) x.me, d, 'meet',
           case when p.met_on = d then 'm_first'
                when x.free and wb.bonded(x.me, x.them) and wb.pick(s || x.me || 'tg', 2) = 0 then 'm_together'
                when wb.chem(x.me, x.them) >= 3 and wb.pick(s || x.me || 'sh', 3) = 0 then 'm_shared'
                else 'm_again' end, 1, 1, x.them, x.place
    from (select m.a me, m.b them, m.score, m.place, m.free from sim_meet m union all select m.b, m.a, m.score, m.place, m.free from sim_meet m) x
    join wb.pairs p on p.a = least(x.me, x.them) and p.b = greatest(x.me, x.them)
    where wb.pick(s || x.me || 'meet', 100) < (r->>'meet')::int
    order by x.me, x.free desc, x.score desc, wb.ahash((s || x.them))
    on conflict do nothing;

  -- new friends: people who keep meeting, more so when they click (both write about it)
  insert into wb.bonds (a, b, kind, since)
    select m.a, m.b, 'friend', d from sim_meet m join wb.pairs p on p.a = m.a and p.b = m.b
    where p.seen >= 2 and not wb.bonded(m.a, m.b)
      and wb.pick(s || m.a || ':' || m.b || 'friend', 200) < (r->>'friend')::int * (1 + wb.chem(m.a, m.b))
      and (select count(*) from wb.bonds z where m.a in (z.a, z.b)) < 6 and (select count(*) from wb.bonds z where m.b in (z.a, z.b)) < 6
    on conflict do nothing;

  -- best friends: one each, for friends who spend a lot of time together and click
  for bd in select z.* from wb.bonds z join sim_meet m on m.a = z.a and m.b = z.b join wb.pairs p on p.a = z.a and p.b = z.b
           where z.kind = 'friend' and z.since < d and p.seen >= (r->>'best_seen')::int and wb.chem(z.a, z.b) >= 1
             and wb.pick(s || z.a || ':' || z.b || 'best', 100) < (r->>'best')::int order by z.a, z.b loop
    if not exists (select 1 from wb.bonds y where y.kind = 'best' and (bd.a in (y.a, y.b) or bd.b in (y.a, y.b))) then
      update wb.bonds set kind = 'best', since = d where a = bd.a and b = bd.b;
      perform wb.heart_mark(bd.a, d, 'h_best', bd.b, 'a'); perform wb.heart_mark(bd.b, d, 'h_best', bd.a, 'b');
    end if;
  end loop;

  -- mentors: an old hand on the same floor looks after someone new, until they don't need it
  for who, mate in select c.aid, o.aid from sim_crew c join wb.apprentices x on x.id = c.aid
                   cross join lateral (select c2.aid from sim_crew c2 join wb.apprentices y on y.id = c2.aid
                                       where c2.kind = c.kind and c2.aid <> c.aid and wb.game_day(y.joined_at) <= d - 20
                                         and not wb.bonded(c.aid, c2.aid)
                                         and not exists (select 1 from wb.bonds z where z.kind = 'mentor' and z.by_id = c2.aid)
                                       order by wb.ahash((s || c.aid || 'mt' || c2.aid)) limit 1) o
                   where wb.game_day(x.joined_at) >= d - 6
                     and not exists (select 1 from wb.bonds z where z.kind = 'mentor' and c.aid in (z.a, z.b) and z.by_id <> c.aid)
                     and wb.pick(s || c.aid || 'mentor', 100) < (r->>'mentor')::int loop
    if not exists (select 1 from wb.bonds z where z.kind = 'mentor' and z.by_id = mate) then
      insert into wb.bonds (a, b, kind, since, by_id) values (least(who, mate), greatest(who, mate), 'mentor', d, mate) on conflict do nothing;
      perform wb.heart_mark(mate, d, 'h_mentor_start', who, 'a'); perform wb.heart_mark(who, d, 'h_mentor_start', mate, 'b');
    end if;
  end loop;
  for bd in select z.* from wb.bonds z join sim_crew c on c.aid = z.a join sim_crew c2 on c2.aid = z.b where z.kind = 'mentor' and z.since < d loop
    mate := case when bd.by_id = bd.a then bd.b else bd.a end;   -- the newcomer
    if d - bd.since >= 15 and wb.pick(s || bd.a || ':' || bd.b || 'md', 100) < (r->>'mentor_done')::int then
      update wb.bonds set kind = 'friend', by_id = null, since = d where a = bd.a and b = bd.b;
      perform wb.heart_mark(bd.by_id, d, 'h_mentor_done', mate, 'a'); perform wb.heart_mark(mate, d, 'h_mentor_done', bd.by_id, 'b');
    elsif wb.pick(s || bd.a || ':' || bd.b || 'mtime', 100) < (r->>'mentor_time')::int then
      perform wb.heart_mark(bd.by_id, d, 'h_mentor_time', mate, 'a'); perform wb.heart_mark(mate, d, 'h_mentor_time', bd.by_id, 'b');
    end if;
  end loop;

  -- love, step by step. Courting turns into sweethearts or fades; a crush turns into courting
  -- (only the one with the crush knows until then); sweethearts go steady after a few weeks.
  for bd in select z.* from wb.bonds z join sim_crew c on c.aid = z.a join sim_crew c2 on c2.aid = z.b
           where z.kind in ('crush', 'courting', 'sweetheart', 'steady') and z.since < d order by z.a, z.b loop
    mate := case when bd.by_id = bd.a then bd.b else bd.a end;   -- the one being courted
    ch := wb.chem(bd.a, bd.b); n := d - bd.since;
    if bd.kind = 'courting' and n >= 3 and wb.pick(s || bd.a || ':' || bd.b || 'res', 100) < (r->>'resolve')::int then
      if not wb.single(mate) and wb.pick(bd.a || ':' || bd.b || 'yes', 100) < (r->>'yes')::int + ch * 5 then
        update wb.bonds set kind = 'sweetheart', since = d where a = bd.a and b = bd.b;
        perform wb.heart_mark(bd.by_id, d, 'h_together', mate, 'a'); perform wb.heart_mark(mate, d, 'h_together', bd.by_id, 'b');
      else
        update wb.bonds set kind = 'friend', by_id = null, since = d where a = bd.a and b = bd.b;
        update wb.pairs set faded = d where a = bd.a and b = bd.b;
        perform wb.heart_mark(bd.by_id, d, 'h_fade', mate, 'a'); perform wb.heart_mark(mate, d, 'h_fade', bd.by_id, 'b');
      end if;
    elsif bd.kind = 'crush' then
      if n >= (r->>'court_min')::int and wb.pick(s || bd.a || ':' || bd.b || 'court', 100) < (r->>'court')::int / (case when wb.shy(bd.by_id) then 3 else 1 end) then
        update wb.bonds set kind = 'courting', since = d where a = bd.a and b = bd.b;
        perform wb.heart_mark(bd.by_id, d, 'h_court', mate, 'a'); perform wb.heart_mark(mate, d, 'h_court', bd.by_id, 'b');
      elsif wb.pick(s || bd.by_id || 'cday', 100) < (r->>'crush_day')::int then
        perform wb.heart_mark(bd.by_id, d, case when wb.shy(bd.by_id) and n > 8 and wb.pick(s || 'shyl', 2) = 0 then 'h_shy' else 'h_crush_day' end, mate, 'a',
                              (select m.place from sim_meet m where m.a = bd.a and m.b = bd.b));
      end if;
    elsif bd.kind in ('sweetheart', 'steady') then
      if n % 30 = 0 then
        perform wb.heart_mark(bd.a, d, 'h_anniv', bd.b, 'a'); perform wb.heart_mark(bd.b, d, 'h_anniv', bd.a, 'b');
      elsif (bd.kind = 'sweetheart' and n >= (r->>'steady_days')::int and wb.pick(s || bd.a || ':' || bd.b || 'st', 100) < (r->>'steady')::int)
         or (bd.kind = 'steady' and wb.pick(s || bd.a || ':' || bd.b || 'rit', 100) < (r->>'ritual')::int) then
        if bd.kind = 'sweetheart' then update wb.bonds set kind = 'steady' where a = bd.a and b = bd.b; end if;
        perform wb.heart_mark(bd.a, d, 'h_steady', bd.b, 'a'); perform wb.heart_mark(bd.b, d, 'h_steady', bd.a, 'b');
      end if;
    end if;
  end loop;
  -- a few days after a crush faded, the one who had it is getting over it
  perform wb.heart_mark(m.apprentice_id, d, 'h_after', m.other, 'a') from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
    where m.kind = 'heart' and m.key = 'h_fade' and m.role = 'a' and m.day = d - 4;

  -- a new crush: friends who met today and click. One love each; never someone already taken.
  for bd in select z.* from wb.bonds z join sim_meet m on m.a = z.a and m.b = z.b join wb.pairs p on p.a = z.a and p.b = z.b
           where z.kind in ('friend', 'best') and p.seen >= 4 and p.faded is null and wb.chem(z.a, z.b) >= 1
             and wb.pick(s || z.a || ':' || z.b || 'love', 1000) < (r->>'love')::int * wb.chem(z.a, z.b) order by z.a, z.b loop
    -- the bolder of the two falls first
    who := case when wb.shy(bd.a) and not wb.shy(bd.b) then bd.b when wb.shy(bd.b) and not wb.shy(bd.a) then bd.a
                when wb.pick(s || bd.a || bd.b || 'who', 2) = 0 then bd.a else bd.b end;
    mate := case when who = bd.a then bd.b else bd.a end;
    if wb.single(who) then select mate, who into who, mate; end if;
    -- not on a day either of them already has something bigger going on
    if not wb.single(who) and wb.heart_free(who) and wb.heart_free(mate)
       and not exists (select 1 from wb.life_marks x where x.apprentice_id in (who, mate) and x.day = d and x.kind = 'heart' and wb.heart_rank(x.key) >= 3) then
      update wb.bonds set kind = 'crush', by_id = who, since = d where a = bd.a and b = bd.b;
      perform wb.heart_mark(who, d, 'h_crush', mate, 'a');
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- telling it
-- what their diary says about today's meetings and matters of the heart, both sides told
-- from their own side: {parts, keys, good, bad, story, memo}
create function wb.heart_page(aid bigint, d date, s text, ctx jsonb) returns jsonb language plpgsql stable as $$
declare m record; parts text[] := '{}'; ks text[] := '{}'; good int := 0; bad int := 0; story jsonb := '[]'; memo text; line text; cnt int; say jsonb;
begin
  for m in select lm.*, ev.say, ev.tone, o.name oname, coalesce(o.likes[1], 'nothing much') olike
           from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices o on o.id = lm.other
           where lm.apprentice_id = aid and lm.day = d and lm.kind in ('meet', 'heart') order by lm.kind desc loop
    say := m.say->coalesce(m.role, 'a');
    if say is null or jsonb_array_length(say) = 0 then continue; end if;
    -- a meeting that is also a love story today is told once
    if m.kind = 'meet' and exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'heart' and x.other = m.other) then continue; end if;
    -- each telling uses the next wording, so the same moment never reads the same twice running
    cnt := (select count(*) from wb.diary x where x.apprentice_id = aid and x.day > d - 40 and m.key = any(x.keys))::int;
    line := wb.fill(say->>((cnt + wb.pick(aid::text || m.key, 7)) % jsonb_array_length(say)),
                    ctx || jsonb_build_object('other', m.oname, 'otherlike', m.olike, 'sweetheart', m.oname,
                                              'place', coalesce(m.place, 'the ' || coalesce(ctx->>'floor', 'Hearth'))));
    parts := parts || line; ks := ks || m.key;
    if m.tone = 'bad' and m.role = 'a' then bad := bad + 1; elsif m.tone = 'good' then good := good + case when m.key = 'h_together' then 2 else 1 end; end if;
    if m.key = 'h_together' then story := story || jsonb_build_object('day', d, 'text', 'Fell in love with ' || m.oname); memo := coalesce(memo, m.oname);
    elsif m.key = 'h_best' then story := story || jsonb_build_object('day', d, 'text', 'Became best friends with ' || m.oname);
    elsif m.key = 'h_mentor_start' and m.role = 'b' then story := story || jsonb_build_object('day', d, 'text', m.oname || ' took them under their wing');
    elsif m.key = 'h_crush' then memo := coalesce(memo, m.oname);
    elsif m.key = 'm_first' then memo := coalesce(memo, 'meeting ' || m.oname);
    end if;
  end loop;
  if cardinality(parts) = 0 then return null; end if;
  return jsonb_build_object('parts', to_jsonb(parts), 'keys', to_jsonb(ks), 'good', good, 'bad', bad, 'story', story, 'memo', memo);
end $$;

revoke all on function wb.heart_rank(text), wb.heart_mark(bigint, date, text, bigint, text, text), wb.chem(bigint, bigint), wb.single(bigint), wb.shy(bigint), wb.heart_free(bigint), wb.encounters(uuid, date),
  wb.sim_hearts(uuid, date, jsonb), wb.heart_page(bigint, date, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------- the tower's day and the diary, redefined (from docs/db)

CREATE OR REPLACE FUNCTION wb.sim_tower(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare today date := wb.game_day(now()); d date; r jsonb := wb.life_odds(wid); kinds text[];
        bath boolean; s text; hap text; who bigint; mate bigint; k text; fl text; n int;
        tx int; ty int; vis record; crew int; ff text; fn int; wname text; ev wb.life_events;
begin
  if not exists (select 1 from wb.apprentices where wizard_id = wid) then return; end if;
  perform pg_advisory_xact_lock(hashtext('sim:' || wid::text));
  d := greatest(today - 13, (select min(wb.game_day(joined_at)) from wb.apprentices where wizard_id = wid),
                coalesce((select max(day) + 1 from wb.tower_days where wizard_id = wid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); bath := 'bathhouse' = any(kinds) or wb.tea_mood(wb.mood_now(wid)) = 'calm';
  select t.x, t.y into tx, ty from wb.towers t where t.wizard_id = wid;
  select w.name into wname from wb.wizards w where w.id = wid;
  while d <= today loop
    s := wid::text || ':' || d::text;
    if to_regclass('pg_temp.sim_crew') is null then create temp table sim_crew (aid bigint primary key, kind text) on commit drop; end if;
    truncate sim_crew;
    insert into sim_crew select * from wb.crew(wid, d);
    select count(*) into crew from sim_crew;

    -- something happens to the whole tower
    hap := null;
    if wb.pick(s || 'hap', 100) < (r->>'happening')::int then
      select e.key into hap from wb.life_events e where e.grp = 'happening' and (e.floor is null or e.floor = any(kinds))
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.happening = e.key and t.day > d - 45)
        order by wb.ahash((s || e.key)) limit 1;
    end if;

    -- yesterday's colds, crazes and squabbles carry on
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select m.apprentice_id, d, m.kind, m.key, m.step + 1, m.len, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d - 1 and m.step < m.len
      on conflict do nothing;

    -- catching it from floor-mates, friends and sweethearts who were sick yesterday
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'sick', m.key, 1,
             greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(c.aid || s || 'len', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end),
             m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'sick'
        join wb.life_events e on e.key = m.key
      where (c2.kind = c.kind or wb.bonded(c.aid, c2.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'sick' and x.key = m.key and x.day > d - 12)
        and wb.pick(c.aid || s || m.key || 'catch', 100) < (e.extra->>'catch')::int * (r->>'catch')::int / 100
      order by c.aid, wb.ahash((s || c2.aid))
      on conflict do nothing;

    -- now and then someone comes down with something out of nowhere
    if wb.pick(s || 'germ', 100) < (r->>'sick')::int then
      select c.aid into who from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        order by wb.ahash((s || 'germ' || c.aid)) limit 1;
      select e.key, greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(s || 'glen', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end)
        into k, n from wb.life_events e where e.grp = 'ailment'
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = who and x.kind = 'sick' and x.key = e.key and x.day > d - 12)
        order by wb.ahash((s || 'which' || e.key)) limit 1;
      if who is not null and k is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'sick', k, 1, n) on conflict do nothing;
      end if;
    end if;

    -- now and then a cold or a craze hops over from another tower: one that helped or was
    -- helped lately, else the nearest
    if wb.pick(s || 'visit', 100) < (r->>'visit')::int then
      select m.apprentice_id, m.kind, m.key, m.len into vis from wb.life_marks m join wb.apprentices x on x.id = m.apprentice_id
        join wb.towers ot on ot.wizard_id = x.wizard_id
        where m.day = d - 1 and m.kind in ('sick', 'fad') and x.wizard_id <> wid and (m.kind = 'sick' or m.step < m.len)
        order by exists (select 1 from wb.pledges p join wb.invasions v on v.id = p.invasion_id where v.arrives_at > now() - interval '3 days'
                         and ((p.wizard_id = x.wizard_id and wid = any(v.targets)) or (p.wizard_id = wid and x.wizard_id = any(v.targets)))) desc,
                 (ot.x - tx) ^ 2 + (ot.y - ty) ^ 2, wb.ahash((s || m.apprentice_id))
        limit 1;
      if vis.apprentice_id is not null then
        select c.aid into who from sim_crew c
          where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = vis.kind)
            and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = vis.kind and x.key = vis.key and (vis.kind = 'fad' or x.day > d - 12))
          order by wb.ahash((s || 'vw' || c.aid)) limit 1;
        if who is not null then
          insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
            values (who, d, vis.kind, vis.key, 1, case when vis.kind = 'fad' then 3 + wb.pick(s || 'vlen', 5) else vis.len end, vis.apprentice_id)
            on conflict do nothing;
        end if;
      end if;
    end if;

    -- crazes spread from yesterday's fans to their friends (likely) and floor-mates (less so); nobody takes one up twice
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'fad', m.key, 1, 3 + wb.pick(c.aid || s || 'flen', 5), m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'fad' and m.step < m.len
      where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = m.key)
        and ((wb.bonded(c.aid, c2.aid) and wb.pick(c.aid || s || m.key || 'f', 100) < (r->>'fad_friend')::int)
          or (c2.kind = c.kind and wb.pick(c.aid || s || m.key || 'w', 100) < (r->>'fad_floor')::int))
      order by c.aid, wb.ahash((s || c2.aid))
      on conflict do nothing;

    -- a new craze, now and then, if there aren't two going already
    if wb.pick(s || 'fad', 100) < (r->>'fad')::int
       and (select count(distinct m.key) from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.day = d and m.kind = 'fad') < 2 then
      select e.key, e.floor into k, fl from wb.life_events e where e.grp = 'fad' and (e.floor is null or e.floor = any(kinds))
        and not exists (select 1 from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = wid and m.kind = 'fad' and m.key = e.key and m.day > d - 20)
        order by wb.ahash((s || 'fk' || e.key)) limit 1;
      select c.aid into who from sim_crew c where (fl is null or c.kind = fl)
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = k)
        order by wb.ahash((s || 'fw' || c.aid)) limit 1;
      if k is not null and who is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'fad', k, 1, 3 + wb.pick(s || 'flen', 5)) on conflict do nothing;
      end if;
    end if;

    -- two apprentices fall out, usually floor-mates; never the same pair twice in 20 days
    if wb.pick(s || 'feud', 100) < (r->>'feud')::int then
      who := null; mate := null;
      select c.aid, c.kind into who, fl from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        order by wb.ahash((s || 'f1' || c.aid)) limit 1;
      select c.aid into mate from sim_crew c where c.aid <> who
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        and not exists (select 1 from wb.bonds b where b.kind in ('crush', 'courting', 'sweetheart', 'steady') and b.a = least(who, c.aid) and b.b = greatest(who, c.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'feud' and x.other = who and x.day > d - 20)
        order by (c.kind <> fl), wb.ahash((s || 'f2' || c.aid)) limit 1;
      select e.key into k from wb.life_events e where e.grp = 'feud' and (e.floor is null or e.floor = fl)
        order by exists (select 1 from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.kind = 'feud' and m.key = e.key and m.day > d - 20),
                 (e.floor is null) = (wb.pick(s || 'fcf', 2) = 0), wb.ahash((s || 'fc' || e.key)) limit 1;
      if who is not null and mate is not null then
        n := 2 + wb.pick(s || 'fl', 3);
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other) values (who, d, 'feud', k, 1, n, mate), (mate, d, 'feud', k, 1, n, who)
          on conflict do nothing;
      end if;
    end if;
    -- a few squabbles never quite end, and become rivalries (only a few in a tower at once)
    for who, mate in select m.apprentice_id, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
                     where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
                       and wb.pick(s || m.apprentice_id || 'rival', 100) < (r->>'rival')::int loop
      if (select count(*) from wb.bonds b join sim_crew c on c.aid = b.a where b.kind = 'rival') < greatest(1, crew / 8) then
        insert into wb.bonds (a, b, kind, since) values (who, mate, 'rival', d) on conflict do nothing;
      end if;
    end loop;
    -- rivals have another round every week or so, both telling it; after three weeks they may call a truce
    for who, mate, n in select b.a, b.b, d - b.since from wb.bonds b join sim_crew c on c.aid = b.a join sim_crew c2 on c2.aid = b.b
                     where b.kind = 'rival' and b.since < d
                       and not exists (select 1 from wb.life_marks x where x.apprentice_id = b.a and x.kind = 'rival' and x.day > d - 4)
                       and wb.pick(b.a || ':' || b.b || s || 'rep', 100) < (r->>'rival_ep')::int loop
      if n >= 21 and wb.pick(who || ':' || mate || s || 'truce', 100) < (r->>'truce')::int * 4 then
        k := 'r_truce';
        update wb.bonds set kind = 'friend', since = d where a = who and b = mate;
      else
        select e.key into k from wb.life_events e where e.grp = 'rivalry' and e.key <> 'r_truce'
          order by (select max(x.day) from wb.life_marks x where x.apprentice_id = who and x.other = mate and x.kind = 'rival' and x.key = e.key) nulls first,
                   wb.ahash((s || who || e.key)) limit 1;
      end if;
      if wb.pick(s || who || 'first', 2) = 0 then select mate, who into who, mate; end if;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'rival', k, 1, 1, mate, 'a'), (mate, d, 'rival', k, 1, 1, who, 'b')
        on conflict do nothing;
    end loop;
    -- a squabble that ends today sometimes ends in friendship
    insert into wb.bonds (a, b, kind, since)
      select m.apprentice_id, m.other, 'friend', d from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
        and wb.pick(s || m.apprentice_id || 'mates', 100) < (r->>'feud_friends')::int
      on conflict do nothing;

    -- who they crossed paths with today, new friends, best friends, mentors and love (wb.sim_hearts)
    perform wb.sim_hearts(wid, d, r);

    -- a craze a quarter of the tower is caught up in leads somewhere: the whole tower writes about it and
    -- the world Chronicle hears of it (once per craze per tower in 20 days)
    ff := null; fn := null;
    select m.key into ff from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'fad'
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = m.key and t.day > d - 20)
      group by m.key having count(*) >= greatest(3, ceil(crew * (r->>'fallout')::int / 100.0))
      order by count(*) desc, m.key limit 1;
    if ff is not null then
      select * into ev from wb.life_events where key = ff;
      select g.i into fn from generate_series(0, jsonb_array_length(ev.extra->'fallout') - 1) g(i)
        order by exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = ff and t.fallout_n = g.i), wb.ahash((s || 'fo' || g.i)) limit 1;
      insert into wb.chronicle (at, text, kind, wizard_id)
        values (least(now(), wb.routine_at(d, 720)), wb.fill(ev.extra->'fallout'->fn->>'c', jsonb_build_object('wizard', wname)), 'craze', wid);
      -- and the tower is left a little untidy
      perform wb.add_mess(wid, (select fx.idx from wb.floors fx where fx.wizard_id = wid and fx.idx > 0 order by wb.ahash(s || 'fm' || fx.idx) limit 1), 1, 'teacups',
        least(now(), wb.routine_at(d, 720)));
    end if;

    insert into wb.tower_days (wizard_id, day, happening, fallout, fallout_n) values (wid, d, hap, ff, fn) on conflict do nothing;
    d := d + 1;
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION wb.write_diary(aid bigint)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare a wb.apprentices; today date := wb.game_day(now()); d date; s text; r jsonb := wb.cfg('life');
        f wb.floors; kinds text[]; wiz text; parts text[]; ks text[]; good int; bad int; ctx jsonb; l wb.life_lines;
        e wb.life_events; m record; other wb.apprentices; bond wb.bonds; raid record; bb record; hap text; t text;
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; rt jsonb; v_tone text; v_memo text; wx int;  -- wx: how many lines are not their own (weather, work, the tower's day)
begin
  select * into a from wb.apprentices where id = aid;
  if a.id is null then return; end if;
  perform wb.sim_tower(a.wizard_id);
  -- read them again, locked: another request may have written pages while this one waited
  select * into a from wb.apprentices where id = aid for update;
  d := greatest(wb.game_day(a.joined_at), today - 13,
                coalesce((select max(day) + 1 from wb.diary where apprentice_id = aid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = a.wizard_id;
  kinds := coalesce(kinds, '{}');
  select name into wiz from wb.wizards where id = a.wizard_id;
  f := wb.apprentice_floor(aid);
  v_story := a.story; v_life := a.life; cur_goal := a.goal;
  while d < today loop   -- only finished days get a page
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0;
    select count(*) into crew from wb.crew(a.wizard_id, d);
    -- a friend for the day's story: their best friend more often than not
    select * into friend from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind in ('friend', 'best', 'mentor') and b.since <= d
      order by (b.kind = 'best' and wb.pick(s || 'bf', 3) > 0) desc, wb.ahash((s || b.a || b.b)) limit 1);
    select * into heart from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind in ('sweetheart', 'steady') and b.since <= d limit 1);
    -- someone else in the day's story: a friend half the time, else anyone
    select * into other from wb.apprentices x where x.wizard_id = a.wizard_id and x.id <> aid and wb.game_day(x.joined_at) <= d
      order by (friend.id is not null and x.id = friend.id and wb.pick(s || 'pal', 2) = 0) desc, wb.ahash((s || 'o' || x.id)) limit 1;
    ctx := jsonb_build_object('like', a.likes[1 + wb.pick(s || 'which', 2)], 'fear', a.fear, 'goal', cur_goal, 'floor', wb.floor_name(f.kind),
      'wizard', coalesce(wiz, 'the wizard'), 'other', other.name, 'otherlike', coalesce(other.likes[1], 'nothing much'),
      'friend', friend.name, 'sweetheart', heart.name, 'gift', (select text from wb.life_lines where kind = 'gift' order by wb.ahash((s || 'gift' || n)) limit 1));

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
      where rd.wizard_id = a.wizard_id and wb.game_day(v.arrives_at) = d limit 1;
    if raid.outcome is not null then
      parts := parts || format('%s came to the tower. %s', raid.name,
        case raid.outcome when 'rout' then (array['We sent them packing! I cheered until I was hoarse.', 'We won! I threw a spoon at one. It helped.'])[1 + wb.pick(s || 'rv', 2)]
                          when 'standoff' then (array['Nobody won. I hid behind a barrel, just in case.', 'A draw. Everyone is pretending they meant it.'])[1 + wb.pick(s || 'rv', 2)]
                          else (array['They made a terrible mess. I spent the evening tidying and found three of my own socks.', 'They tracked mud up every stair. I mopped till midnight.'])[1 + wb.pick(s || 'rv', 2)] end);
      v_memo := coalesce(v_memo, 'the attack');
    end if;
    select v.name, b.outcome into bb from wb.bigbad_raids rd join wb.bigbads b on b.id = rd.bigbad_id join wb.bigbad_variants v on v.key = b.variant
      where rd.wizard_id = a.wizard_id and wb.game_day(b.arrives_at) = d limit 1;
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
             where lm.apprentice_id = aid and lm.day = d and lm.kind in ('sick', 'fad', 'feud', 'rival') order by lm.kind loop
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
      if bond.kind <> 'friend'
         or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind = 'heart' and lm.other in (bond.a, bond.b)) or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind in ('feud', 'rival') and lm.other in (bond.a, bond.b)) then
        continue;   -- told with the squabble or the rivalry, or by a heart mark (wb.heart_page)
      else
        l := wb.fresh_line('new_friend', s, aid, d, 14); good := good + 1;
      end if;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end loop;
    -- who they bumped into, and how love and friendship moved along today (both sides tell it)
    rt := wb.heart_page(aid, d, s, ctx);
    if rt is not null then
      parts := parts || array(select jsonb_array_elements_text(rt->'parts')); ks := ks || array(select jsonb_array_elements_text(rt->'keys'));
      good := good + (rt->>'good')::int; bad := bad + (rt->>'bad')::int;
      v_story := v_story || coalesce(rt->'story', '[]'); v_memo := coalesce(v_memo, rt->>'memo');
    end if;
    -- some apprentices never fall for anyone, and are happy that way
    if wb.single(aid) and wb.pick(s || 'solo', 100) < (r->>'solo')::int and cardinality(parts) < 5 then
      l := wb.fresh_line('single', s, aid, d, 40); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;
    if wb.pick(s || 'bond', 100) < (r->>'bond')::int and cardinality(parts) < 5 and (heart.id is not null or friend.id is not null) then
      if heart.id is not null and (friend.id is null or wb.pick(s || 'hf', 2) = 0) then
        if not exists (select 1 from wb.bonds b where b.a = least(aid, heart.id) and b.b = greatest(aid, heart.id) and b.since = d) then
          l := wb.fresh_line('sweetheart', s, aid, d, 10); good := good + 1;
          ks := ks || (l.kind || ':' || l.n); parts := parts || (heart.name || ' and I ' || l.text || '.');
        end if;
      elsif not exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.since = d) then
        l := wb.fresh_line(case when exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.kind = 'best')
                                and wb.pick(s || 'bt', 2) = 0 then 'best_time' else 'friend_time' end, s, aid, d, 10);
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

CREATE OR REPLACE FUNCTION public.wb_apprentice(spell text, id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); a wb.apprentices; f wb.floors; today date := wb.game_day(now());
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
    -- today so far, with real times, and where they are now
    'today', (select jsonb_build_object('day', today, 'n', wb.game_day_n(today), 'off', x.r->'off', 'owl', x.r->'owl', 'dorm', x.r->'dorm', 'now', wb.routine_now(x.r),
                'blocks', (select jsonb_agg(b || jsonb_build_object('start', wb.routine_at(today, (b->>'from')::int), 'end', wb.routine_at(today, (b->>'to')::int))
                                            order by (b->>'from')::int) from jsonb_array_elements(x.r->'blocks') b
                            -- only what has happened so far: nobody gets to read ahead
                            where wb.routine_at(today, (b->>'from')::int) <= now()))
              from (select wb.routine_of(a.id, today) r) x where a.away_since is null),
    'now', (select coalesce(json_agg(case m.kind when 'sick' then 'has ' || (e.extra->>'name')
                                                 when 'fad' then 'into ' || (e.extra->>'name')
                                                 else 'not speaking to ' || o.name end order by m.kind), '[]')
            from wb.life_marks m join wb.life_events e on e.key = m.key left join wb.apprentices o on o.id = m.other
            where m.apprentice_id = a.id and m.day = today and m.kind in ('sick', 'fad', 'feud') and (m.step < m.len or m.kind = 'sick')),
    -- a crush shows only on the card of the one who has it; mentors show from both sides
    'people', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'since', b.since, 'met_at', p.met_at,
                 'kind', case when b.kind = 'crush' and b.by_id <> a.id then 'friend' when b.kind = 'steady' then 'sweetheart'
                              when b.kind = 'mentor' and b.by_id = a.id then 'mentee' else b.kind end) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end
               left join wb.pairs p on p.a = b.a and p.b = b.b where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'n', wb.game_day_n(d.day), 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id order by x.day desc limit 14) d),
    'pets', (select coalesce(json_agg(json_build_object('kind', p.kind, 'name', p.name, 'from', z.name, 'at', p.at) order by p.at), '[]')
             from wb.pets p left join wb.wizards z on z.id = p.from_id where p.apprentice_id = a.id),
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;
