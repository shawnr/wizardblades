-- Apprentices who mingle and fall in love, part 3: letters, dance nights, promises, kind partings
-- and a little jealousy (design approved by Shawn, Dec 19: https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc).
--   * Letters: an apprentice with a friend or sweetheart in another tower writes to them now and
--     then, when either tower has an Owlery or a Bell Tower (life mark kind 'letter', a = the
--     writer, b = who got it). Sweethearts far apart miss each other. Letters count towards
--     falling in love, and love now works across towers (the tower of bond side a moves it on).
--   * Dance nights: a tower with a Ballroom holds one now and then (wb.plan_dance, wb.dances).
--     Sweethearts and friends from other towers come first, then a few neighbours; they spend the
--     evening on the Ballroom floor (app_visits reason 'dance'). Three or more towers at one dance
--     makes the world Chronicle (kind 'dance').
--   * A promise: a pair steady for a long while, both at the dance, swap hats for good
--     (bonds.promised). They still live in their own towers. Someone from the house sees it.
--   * A kind parting: rarely, sweethearts who have made no promise agree to be friends.
--   * Jealousy: a line or two when your sweetheart dances with a visitor. Never a feud.
-- No wizard can cause any of it.

alter table wb.life_marks drop constraint life_marks_kind_check;
alter table wb.life_marks add constraint life_marks_kind_check check (kind in ('sick', 'fad', 'feud', 'rival', 'meet', 'heart', 'visit', 'letter'));
alter table wb.life_events drop constraint life_events_grp_check;
alter table wb.life_events add constraint life_events_grp_check check (grp in ('day', 'happening', 'ailment', 'fad', 'feud', 'rivalry', 'meet', 'heart', 'visit', 'letter'));
alter table wb.app_visits drop constraint app_visits_reason_check;
alter table wb.app_visits add constraint app_visits_reason_check check (reason in ('help', 'tidy', 'errand', 'tournament', 'dance'));
alter table wb.bonds add column promised date;
alter table wb.pairs add column letters int not null default 0;

create table wb.dances (
  host   uuid not null references wb.wizards(id) on delete cascade,
  day    date not null,
  towers int  not null default 1,   -- how many towers came, the host's included
  guests int  not null default 0,
  primary key (host, day)
);
alter table wb.dances enable row level security;
revoke all on wb.dances from public, anon, authenticated;

-- letter / love_letter / pine: percent per pair per game day; dance: percent per Ballroom tower per
-- game day, at most one in dance_gap days; promise: percent per eligible pair at a dance, steady for
-- promise_days since becoming sweethearts; part: per mille per pair per game day; jealous: percent
update wb.config set value = value || '{"letter": 20, "love_letter": 45, "pine": 12, "dance": 15, "dance_gap": 4, "dance_guests": 6,
  "dance_strangers": 2, "promise": 40, "promise_days": 50, "part": 1, "jealous": 30}'::jsonb where key = 'life';


-- ---------------------------------------------------------------- love across towers, and kind partings
CREATE OR REPLACE FUNCTION wb.sim_hearts(wid uuid, d date, r jsonb)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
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
  -- (a pair in two towers is looked after by the tower of a, so it moves on once a day)
  for bd in select z.* from wb.bonds z join sim_crew c on c.aid = z.a join wb.apprentices yb on yb.id = z.b
           where z.kind in ('crush', 'courting', 'sweetheart', 'steady') and z.since < d
             and (yb.wizard_id <> wid or exists (select 1 from sim_crew c2 where c2.aid = z.b)) order by z.a, z.b loop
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
      -- rarely, and kindly, a pair who have not made a promise agree to be friends instead
      if bd.promised is null and n >= 20 and n % 30 <> 0 and wb.pick(s || bd.a || ':' || bd.b || 'part', 1000) < (r->>'part')::int then
        update wb.bonds set kind = 'friend', by_id = null, since = d where a = bd.a and b = bd.b;
        update wb.pairs set faded = d where a = bd.a and b = bd.b;
        perform wb.heart_mark(bd.a, d, 'h_part', bd.b, 'a'); perform wb.heart_mark(bd.b, d, 'h_part', bd.a, 'b');
      elsif n % 30 = 0 then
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
  -- Friends in two towers meet less, so fewer meetings will do, and their letters count too.
  for bd in select z.* from wb.bonds z
           join (select m.a, m.b from sim_meet m
                 union select least(v.apprentice_id, v.met), greatest(v.apprentice_id, v.met) from wb.app_visits v
                   where v.day = d and v.met is not null and (v.host = wid or exists (select 1 from sim_crew c where c.aid = v.apprentice_id))) m
             on m.a = z.a and m.b = z.b
           join wb.pairs p on p.a = z.a and p.b = z.b join wb.apprentices ya on ya.id = z.a join wb.apprentices yb on yb.id = z.b
           where z.kind in ('friend', 'best') and p.faded is null and wb.chem(z.a, z.b) >= 1
             and p.seen + p.letters / 3 >= case when ya.wizard_id = yb.wizard_id then 4 else 2 end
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
end $function$;

CREATE OR REPLACE FUNCTION wb.heart_rank(k text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case k when 'h_together' then 5 when 'h_fade' then 5 when 'h_promise' then 5 when 'h_part' then 5 when 'h_court' then 4 when 'h_crush' then 3
                when 'h_best' then 2 when 'h_mentor_start' then 2 when 'h_mentor_done' then 2 when 'h_anniv' then 2 else 1 end
$function$;

CREATE OR REPLACE FUNCTION wb.heart_page(aid bigint, d date, s text, ctx jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare m record; parts text[] := '{}'; ks text[] := '{}'; good int := 0; bad int := 0; story jsonb := '[]'; memo text; line text; cnt int; say jsonb;
begin
  for m in select lm.*, ev.say, ev.tone, o.name oname, coalesce(o.likes[1], 'nothing much') olike,
                  case when lm.kind in ('visit', 'letter') then (select w.name from wb.wizards w where w.id = o.wizard_id) end otower,
                  (select fe.extra->>'name' from wb.app_visits v join wb.life_events fe on fe.key = v.fad
                    where v.day = d and (v.apprentice_id = aid or v.met = aid) limit 1) fadname
           from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices o on o.id = lm.other
           where lm.apprentice_id = aid and lm.day = d and lm.kind in ('meet', 'heart', 'visit', 'letter') order by lm.kind = 'visit' desc, lm.kind desc loop
    say := m.say->coalesce(m.role, 'a');
    if say is null or jsonb_array_length(say) = 0 then continue; end if;
    -- a meeting that is also a love story today is told once
    if m.kind in ('meet', 'letter') and exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'heart' and x.other = m.other) then continue; end if;
    -- each telling uses the next wording, so the same moment never reads the same twice running
    cnt := (select count(*) from wb.diary x where x.apprentice_id = aid and x.day > d - 40 and m.key = any(x.keys))::int;
    line := wb.fill(say->>((cnt + wb.pick(aid::text || m.key, 7)) % jsonb_array_length(say)),
                    ctx || jsonb_build_object('other', m.oname, 'otherlike', m.olike, 'sweetheart', m.oname, 'tower', m.otower, 'fad', m.fadname,
                                              'place', coalesce(m.place, 'the ' || coalesce(ctx->>'floor', 'Hearth'))));
    parts := parts || line; ks := ks || m.key;
    -- the visitor gets home in time for bed
    if m.kind = 'visit' and m.role = 'a' and wb.pick(s || 'home', 2) = 0 then
      line := (select l.text from wb.life_lines l where l.kind = 'visit_home' order by wb.ahash((s || 'vh' || l.n)) limit 1);
      if line is not null then parts := parts || line; end if;
    end if;
    if m.kind = 'letter' and m.key <> 'l_pine' then memo := coalesce(memo, case when m.role = 'a' then 'the letter to ' else 'the letter from ' end || m.oname); end if;
    if m.kind = 'visit' then memo := coalesce(memo, case when m.role = 'a' then 'the visit to ' || m.otower || '''s tower' else 'the visitor from ' || m.otower || '''s tower' end); end if;
    if m.tone = 'bad' and m.role = 'a' then bad := bad + 1; elsif m.tone = 'good' then good := good + case when m.key = 'h_together' then 2 else 1 end; end if;
    if m.key = 'h_together' then story := story || jsonb_build_object('day', d, 'text', 'Fell in love with ' || m.oname); memo := coalesce(memo, m.oname);
    elsif m.key = 'h_promise' then story := story || jsonb_build_object('day', d, 'text', 'Swapped hats with ' || m.oname || ', for good'); memo := coalesce(memo, m.oname);
    elsif m.key = 'h_part' then story := story || jsonb_build_object('day', d, 'text', 'Parted kindly from ' || m.oname);
    elsif m.key = 'h_best' then story := story || jsonb_build_object('day', d, 'text', 'Became best friends with ' || m.oname);
    elsif m.key = 'h_mentor_start' and m.role = 'b' then story := story || jsonb_build_object('day', d, 'text', m.oname || ' took them under their wing');
    elsif m.key = 'h_crush' then memo := coalesce(memo, m.oname);
    elsif m.key = 'm_first' then memo := coalesce(memo, 'meeting ' || m.oname);
    end if;
  end loop;
  if cardinality(parts) = 0 then return null; end if;
  return jsonb_build_object('parts', to_jsonb(parts), 'keys', to_jsonb(ks), 'good', good, 'bad', bad, 'story', story, 'memo', memo);
end $function$;

CREATE OR REPLACE FUNCTION wb.routine(aid bigint, d date, fl jsonb, work integer, sick boolean DEFAULT false, upto integer DEFAULT 1440)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare r jsonb := wb.routine_base(aid, d, fl, work, sick, upto); v record; b jsonb; out jsonb := '[]'; done boolean := false; txt text;  -- done: the visit is in
begin
  if sick or r->'blocks' is null then return r; end if;
  select x.*, w.name as hname into v from wb.app_visits x join wb.wizards w on w.id = x.host where x.apprentice_id = aid and x.day = d;
  if v.apprentice_id is null then return r; end if;
  txt := case when v.reason = 'dance' then 'at the dance at ' else 'visiting ' end || v.hname || '''s tower';
  -- the visit takes its slot (planned to be one free-time block); anything it overlaps is trimmed around it
  for b in select * from jsonb_array_elements(r->'blocks') x order by (x->>'from')::int loop
    if (b->>'to')::int <= v.m0 or (b->>'from')::int >= v.m1 then
      if not done and (b->>'from')::int >= v.m1 then
        out := out || (wb.rblock(v.m0, v.m1, null, 'visit', txt) || jsonb_build_object('tower', v.host)); done := true;
      end if;
      out := out || b; continue;
    end if;
    if (b->>'from')::int < v.m0 then out := out || jsonb_set(b, '{to}', to_jsonb(v.m0)); end if;
    if not done then out := out || (wb.rblock(v.m0, v.m1, null, 'visit', txt) || jsonb_build_object('tower', v.host)); done := true; end if;
    if (b->>'to')::int > v.m1 then out := out || jsonb_set(b, '{from}', to_jsonb(v.m1)); end if;
  end loop;
  -- (a day cut short at upto stops before the visit, unless it has started)
  if not done and v.m0 <= upto then out := out || (wb.rblock(v.m0, v.m1, null, 'visit', txt) || jsonb_build_object('tower', v.host)); end if;
  return jsonb_set(r, '{blocks}', out);
end $function$;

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
    -- every tower's visits for the day are settled first, so both sides of a visit agree
    perform wb.plan_dance(f.wizard_id, d) from (select distinct x.wizard_id from wb.floors x where x.kind = 'ballroom') f;
    perform wb.plan_visits(o.wizard_id, d) from wb.towers o where exists (select 1 from wb.apprentices z where z.wizard_id = o.wizard_id);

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

    -- colds and crazes travel with visitors: someone who spent the evening with an apprentice
    -- from another tower (either way round) may come away with what that apprentice had yesterday
    for vis in select x.me, x.them, m.kind, m.key, m.len from (
                 select v.met me, v.apprentice_id them from wb.app_visits v join sim_crew c on c.aid = v.met where v.host = wid and v.day = d
                 union all
                 select v.apprentice_id, v.met from wb.app_visits v join sim_crew c on c.aid = v.apprentice_id where v.day = d and v.met is not null) x
               join wb.life_marks m on m.apprentice_id = x.them and m.day = d - 1 and m.kind in ('sick', 'fad') and (m.kind = 'sick' or m.step < m.len)
               where wb.pick(s || x.me || m.key || 'visit', 100) < (r->>'visit')::int
                 and not exists (select 1 from wb.life_marks y where y.apprentice_id = x.me and y.day = d and y.kind = m.kind)
                 and not exists (select 1 from wb.life_marks y where y.apprentice_id = x.me and y.kind = m.kind and y.key = m.key and (m.kind = 'fad' or y.day > d - 12))
               order by x.me, m.kind loop
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
        values (vis.me, d, vis.kind, vis.key, 1, case when vis.kind = 'fad' then 3 + wb.pick(s || 'vlen', 5) else vis.len end, vis.them)
        on conflict do nothing;
    end loop;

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
    perform wb.sim_letters(wid, d, r);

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
                 'tower', case when o.wizard_id <> a.wizard_id then (select z.name || '''s tower' from wb.wizards z where z.id = o.wizard_id) end,
                 'kind', case when b.kind = 'crush' and b.by_id <> a.id then 'friend' when b.kind = 'steady' and b.promised is not null then 'promised'
                              when b.kind = 'steady' then 'sweetheart'
                              when b.kind = 'mentor' and b.by_id = a.id then 'mentee' else b.kind end) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end
               left join wb.pairs p on p.a = b.a and p.b = b.b where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'n', wb.game_day_n(d.day), 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id order by x.day desc limit 14) d),
    'pets', (select coalesce(json_agg(json_build_object('kind', p.kind, 'name', p.name, 'from', z.name, 'at', p.at) order by p.at), '[]')
             from wb.pets p left join wb.wizards z on z.id = p.from_id where p.apprentice_id = a.id),
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;

-- ---------------------------------------------------------------- letters
-- an Owlery or a Bell Tower sends the post
create function wb.has_post(wid uuid) returns boolean language sql stable as $$
  select exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('owlery', 'belfry'))
$$;

create function wb.sim_letters(wid uuid, d date, r jsonb) returns void language plpgsql as $$
declare s text := wid::text || ':' || d::text || ':l'; x record; k text; love boolean; post boolean := wb.has_post(wid);
begin
  for x in select c.aid me, o.id them, o.wizard_id ow, z.kind, coalesce(p.letters, 0) letters
           from sim_crew c join wb.bonds z on c.aid in (z.a, z.b)
           join wb.apprentices o on o.id = case when z.a = c.aid then z.b else z.a end
           left join wb.pairs p on p.a = z.a and p.b = z.b
           where o.wizard_id <> wid and z.kind not in ('rival', 'crush') and o.away_since is null
           order by c.aid, wb.ahash((s || c.aid || ':' || o.id)) loop
    love := x.kind in ('courting', 'sweetheart', 'steady');
    if (post or wb.has_post(x.ow)) and wb.pick(s || x.me || ':' || x.them, 100) < (case when love then r->>'love_letter' else r->>'letter' end)::int then
      k := case when x.letters = 0 then 'l_penpal' when love then 'l_love' else 'l_letter' end;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (x.me, d, 'letter', k, 1, 1, x.them, 'a') on conflict do nothing;
      if found then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (x.them, d, 'letter', k, 1, 1, x.me, 'b') on conflict do nothing;
        insert into wb.pairs as p (a, b, seen, met_on, met_at, last, letters) values (least(x.me, x.them), greatest(x.me, x.them), 0, d, 'letters', d, 1)
          on conflict (a, b) do update set letters = p.letters + 1;
      end if;
    elsif x.kind in ('sweetheart', 'steady') and wb.pick(s || x.me || 'pine', 100) < (r->>'pine')::int then
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (x.me, d, 'letter', 'l_pine', 1, 1, x.them, 'a') on conflict do nothing;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- dance nights
create function wb.plan_dance(h uuid, d date) returns void language plpgsql as $$
declare r jsonb := wb.cfg('life'); s text := h::text || ':' || d::text || ':dance'; bi int; hx int; hy int; g record; bd record;
        mate bigint; other bigint; n int := 0; strangers int := 0; tw int; wname text;
begin
  select f.idx into bi from wb.floors f where f.wizard_id = h and f.kind = 'ballroom' order by f.idx limit 1;
  if bi is null or wb.pick(s, 100) >= (r->>'dance')::int then return; end if;
  if exists (select 1 from wb.dances x where x.host = h and x.day < d and x.day > d - (r->>'dance_gap')::int) then return; end if;
  if to_regclass('pg_temp.dance_crew') is null then create temp table dance_crew (aid bigint primary key) on commit drop; end if;
  truncate dance_crew;
  insert into dance_crew select c.aid from wb.crew(h, d) c join wb.apprentices a on a.id = c.aid where a.away_since is null;
  if not exists (select 1 from dance_crew) then return; end if;
  insert into wb.dances (host, day) values (h, d) on conflict do nothing;
  if not found then return; end if;
  select t.x, t.y into hx, hy from wb.towers t where t.wizard_id = h;
  select w.name into wname from wb.wizards w where w.id = h;

  -- who comes: sweethearts of the house first, then crushes and friends, then a few from next door
  for g in select q.* from (
             select distinct on (y.id) y.id gid, y.friend, y.pri from (
               select o.id, dc.aid friend, case when z.kind in ('courting', 'sweetheart', 'steady') then 0 when z.kind = 'crush' then 1 else 2 end pri
                 from dance_crew dc join wb.bonds z on dc.aid in (z.a, z.b) join wb.apprentices o on o.id = case when z.a = dc.aid then z.b else z.a end
                 where o.wizard_id <> h and z.kind <> 'rival'
               union all
               select o.id, null, 3 from (select t.wizard_id from wb.towers t where t.wizard_id <> h order by (t.x - hx) ^ 2 + (t.y - hy) ^ 2 limit 3) nt
                 join wb.apprentices o on o.wizard_id = nt.wizard_id) y
             join wb.apprentices ya on ya.id = y.id
             where ya.away_since is null and wb.game_day(ya.joined_at) <= d
               and not exists (select 1 from wb.life_marks m where m.apprentice_id = y.id and m.day between d - 1 and d and m.kind = 'sick')
               and not exists (select 1 from wb.app_visits v where v.apprentice_id = y.id and v.day = d)
             order by y.id, y.pri, wb.ahash((s || coalesce(y.friend, 0)))) q
           order by q.pri, wb.ahash((s || 'g' || q.gid)) loop
    exit when n >= (r->>'dance_guests')::int;
    if g.pri = 3 and strangers >= (r->>'dance_strangers')::int then continue; end if;
    mate := coalesce(g.friend, (select dc.aid from dance_crew dc order by wb.ahash((s || 'm' || g.gid || ':' || dc.aid)) limit 1));
    insert into wb.app_visits (apprentice_id, day, host, reason, m0, m1, idx, met) values (g.gid, d, h, 'dance', 1150, 1290, bi, mate) on conflict do nothing;
    if not found then continue; end if;
    n := n + 1; if g.pri = 3 then strangers := strangers + 1; end if;
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values
      (g.gid, d, 'visit', 'v_dance', 1, 1, mate, 'a'), (mate, d, 'visit', 'v_dance', 1, 1, g.gid, 'b') on conflict do nothing;
    insert into wb.pairs as p (a, b, seen, met_on, met_at, last) values (least(g.gid, mate), greatest(g.gid, mate), 1, d, wname || '''s Ballroom', d)
      on conflict (a, b) do update set seen = p.seen + 1, last = d where p.last < d;
    -- whoever loves the one they danced with may feel a little put out (a line, never a feud)
    select case when z.a = mate then z.b else z.a end into other from wb.bonds z where mate in (z.a, z.b) and z.kind in ('sweetheart', 'steady');
    if other is not null and other <> g.gid and exists (select 1 from dance_crew dc where dc.aid = other)
       and wb.pick(s || 'jl' || other, 100) < (r->>'jealous')::int then
      perform wb.heart_mark(other, d, 'h_jealous', mate, 'a');
    end if;
  end loop;

  select 1 + count(distinct a.wizard_id) into tw from wb.app_visits v join wb.apprentices a on a.id = v.apprentice_id
    where v.host = h and v.day = d and v.reason = 'dance';
  update wb.dances set towers = tw, guests = n where host = h and day = d;
  if tw >= 3 then
    insert into wb.chronicle (at, text, kind, wizard_id) values (least(now(), wb.routine_at(d, 1150)),
      case wb.pick(s || 'cr', 3) when 0 then 'A dance night in ' || wname || '''s Ballroom. Apprentices came from ' || tw || ' towers and danced until the candles gave out.'
                                 when 1 then 'Apprentices from ' || tw || ' towers danced the night away in ' || wname || '''s Ballroom. Several hats were lost.'
                                 else wname || '''s Ballroom threw a dance for ' || tw || ' towers. The fiddler has asked for a lie-down.' end, 'dance', h);
  end if;

  -- a promise: a pair steady for a long while, both here tonight, swap hats for good (one per dance)
  select z.* into bd from wb.bonds z
    where z.kind = 'steady' and z.promised is null and d - z.since >= (r->>'promise_days')::int
      and (exists (select 1 from dance_crew dc where dc.aid = z.a) or exists (select 1 from wb.app_visits v where v.apprentice_id = z.a and v.day = d and v.host = h and v.reason = 'dance'))
      and (exists (select 1 from dance_crew dc where dc.aid = z.b) or exists (select 1 from wb.app_visits v where v.apprentice_id = z.b and v.day = d and v.host = h and v.reason = 'dance'))
      and wb.pick(s || 'pr' || z.a || ':' || z.b, 100) < (r->>'promise')::int
    order by z.since, z.a limit 1;
  if bd.a is not null then
    update wb.bonds set promised = d where a = bd.a and b = bd.b;
    perform wb.heart_mark(bd.a, d, 'h_promise', bd.b, 'a'); perform wb.heart_mark(bd.b, d, 'h_promise', bd.a, 'b');
    perform wb.heart_mark(x.aid, d, 'h_promise_seen', bd.a, 'a')
      from (select dc.aid from dance_crew dc where dc.aid not in (bd.a, bd.b) order by wb.ahash((s || 'ps' || dc.aid)) limit 2) x;
  end if;
end $$;
revoke all on function wb.has_post(uuid), wb.sim_letters(uuid, date, jsonb), wb.plan_dance(uuid, date) from public, anon, authenticated;
