-- Four festivals a year, one a season: decorations on every tower (js/festival.js), a dance, pages in the
-- diaries and one Chronicle line. The dates live beside the calendar, in wb.config clock.festivals, so every
-- answer that carries the clock carries them. Looks and stories only: no costs, odds or strengths change.
update wb.config set value = value || '{"festivals": [
  {"key": "blossom_day", "name": "Blossom Day", "month": 4, "day": 12, "days": 8, "dance": 4},
  {"key": "midsummer", "name": "Midsummer", "month": 6, "day": 20, "days": 8, "dance": 4},
  {"key": "harvest_supper", "name": "the Harvest Supper", "month": 9, "day": 22, "days": 8, "dance": 4},
  {"key": "midwinter", "name": "Midwinter", "month": 12, "day": 20, "days": 8, "dance": 4}]}' where key = 'clock';

-- the festival on a game day, with nth: which of its days it is (1 is the first); null on any other day
create function wb.festival_of(d date) returns jsonb language sql stable as $$
  select f || jsonb_build_object('nth', n) from (select f, c - make_date(extract(year from c)::int, (f->>'month')::int, (f->>'day')::int) + 1 as n
    from (select wb.cal_of(d) c) x, jsonb_array_elements(coalesce(wb.cfg('clock')->'festivals', '[]')) f where c is not null) y
  where n between 1 and (f->>'days')::int limit 1
$$;
revoke all on function wb.festival_of(date) from public, anon, authenticated;

-- one line in the Chronicle on the first morning of a season or a festival, a different one each year
create or replace function wb.season_news() returns void language plpgsql as $$
declare d date := wb.game_day(now()); c date := wb.cal_of(d); sn text := wb.season_of(d); fest jsonb := wb.festival_of(d); topic text; nth int; first_day date; at timestamptz; line text;
begin
  -- a turn takes five days (js/seasons.js); later than that neither is news
  if fest is not null then topic := 'fest_' || (fest->>'key'); nth := (fest->>'nth')::int;
  elsif sn is not null and extract(month from c)::int % 3 = 0 then topic := 'turn_' || sn; nth := extract(day from c)::int; end if;
  if topic is null or nth > 5 then return; end if;
  first_day := d - (nth - 1); at := wb.routine_at(first_day, 480);
  if now() < at or exists (select 1 from wb.chronicle x where x.kind = 'season' and x.at >= wb.game_start(first_day)) then return; end if;
  select l.text into line from (select l0.*, row_number() over (order by l0.n) - 1 i, count(*) over () k from wb.life_lines l0 where l0.kind = topic) l
    where l.i = (extract(year from c)::int - 1) % l.k;
  if line is not null then insert into wb.chronicle (at, text, kind) values (at, line, 'season'); end if;
end $$;

CREATE OR REPLACE FUNCTION wb.sim_tower(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare today date := wb.game_day(now()); d date; r jsonb := wb.life_odds(wid); kinds text[];
        bath boolean; s text; hap text; who bigint; mate bigint; k text; fl text; n int;
        tx int; ty int; vis record; crew int; ff text; fn int; wname text; ev wb.life_events; sn text; fest jsonb;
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
    hap := null; sn := wb.season_of(d); fest := wb.festival_of(d);
    if sn <> wb.season_of(d - 1) then   -- the first day of a season: nobody misses it
      select e.key into hap from wb.life_events e where e.grp = 'happening' and e.extra->>'turn' = sn;
    elsif fest is not null and exists (select 1 from wb.life_events e where e.grp = 'happening' and fest->>'key' = any(e.seasons) and e.extra->'on' = fest->'nth') then
      select e.key into hap from wb.life_events e where e.grp = 'happening' and fest->>'key' = any(e.seasons) and e.extra->'on' = fest->'nth';
    elsif wb.pick(s || 'hap', 100) < (r->>'happening')::int then
      select e.key into hap from wb.life_events e where e.grp = 'happening' and (e.floor is null or e.floor = any(kinds))
        and (e.seasons is null or sn = any(e.seasons)) and e.extra->>'turn' is null
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.happening = e.key and t.day > d - 45)
        order by (e.seasons is not null and wb.pick(s || 'season', 100) < (r->>'season')::int) desc, wb.ahash((s || e.key)) limit 1;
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
               join wb.life_marks m on m.apprentice_id = x.them and m.day = d - 1 and m.kind in ('sick', 'fad') and (m.kind = 'sick' or m.step < m.len) and m.key not like 'hd\_%'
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
      select e.key, e.floor into k, fl from wb.life_events e where e.grp = 'fad' and (e.floor is null or e.floor = any(kinds)) and (e.seasons is null or sn = any(e.seasons))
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
    perform wb.sim_hard(wid, d, r);
    perform wb.sim_pets(wid, d, r);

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
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; rt jsonb; v_tone text; v_memo text; wx int; n0 int; sn text; fest text;  -- wx: how many lines are not their own (weather, work, the tower's day)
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
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0; sn := wb.season_of(d); fest := wb.festival_of(d)->>'key';
    n0 := jsonb_array_length(coalesce(v_story, '[]'));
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
      select text into t from wb.life_lines where kind = 'weather' and (seasons is null or sn = any(seasons)) order by wb.ahash((d::text || 'weather' || wb.life_lines.n)) limit 1;
      parts := parts || t; wx := 1;
    end if;
    -- the day's work (unless it was their day off), then how they spent the evening (wb.routine)
    rt := wb.routine_of(aid, d);
    -- no work while laid up with something serious
    if not coalesce((rt->>'off')::boolean, false)
       and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'sick' and x.key like 'hd\_%' and x.step < x.len) then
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
    select v.name, b.outcome into bb from wb.bigbad_raids rd join wb.bigbads b on b.id = rd.bigbad_id cross join lateral wb.bb_words(b) v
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
             where lm.apprentice_id = aid and lm.day = d and lm.kind in ('sick', 'fad', 'feud', 'rival') and lm.key not like 'hd\_%' order by lm.kind loop
      ctx := ctx || jsonb_build_object('other', m.oname, 'ailment', m.extra->>'name', 'fad', m.extra->>'name', 'cause', m.extra->>'cause', 'tower', m.otower);
      if m.kind = 'sick' then
        if m.step = 1 then
          bad := bad + 1;
          if m.otower is not null then
            l := wb.fresh_line(case when exists (select 1 from wb.app_visits vv where vv.apprentice_id = aid and vv.day = d) then 'caught_away' else 'caught_visitor' end, s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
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
          if m.otower is not null then l := wb.fresh_line(case when exists (select 1 from wb.app_visits vv where vv.apprentice_id = aid and vv.day = d) then 'fad_away' else 'fad_visitor' end, s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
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
    -- hard times and small pets (wb.hard_page); a dream that will not happen makes way for a new one
    rt := wb.hard_page(aid, d, s, ctx);
    if rt is not null then
      parts := parts || array(select jsonb_array_elements_text(rt->'parts')); ks := ks || array(select jsonb_array_elements_text(rt->'keys'));
      good := good + (rt->>'good')::int; bad := bad + (rt->>'bad')::int;
      v_story := v_story || coalesce(rt->'story', '[]'); v_memo := coalesce(v_memo, rt->>'memo');
      if rt->>'goal' is not null then
        v_life := v_life || jsonb_build_object('goal_step', 0, 'goal_at', d); cur_goal := rt->>'goal';
        ctx := ctx || jsonb_build_object('goal', cur_goal);
      end if;
    end if;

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
      select * into e from wb.life_events ev where ev.grp = 'day' and not ev.step and (ev.seasons is null or sn = any(ev.seasons) or fest = any(ev.seasons))
        and (ev.floor is null or ev.floor = f.kind or (ev.floor = any(kinds) and wb.pick(s || 'away', 3) = 0))
        and (ev.fear is null or ev.fear = a.fear)
        and (ev.needs is null or (ev.needs = 'friend' and friend.id is not null) or (ev.needs = 'sweetheart' and heart.id is not null))
        and (other.id is not null or ev.say::text not like '%{other}%')
        and (v_life->'next' is null or ev.next is null)
        and not exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day > d - ev.cool and ev.key = any(x.keys))
        and not exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ev.key = any(x.keys))
        order by (ev.seasons is not null and wb.pick(s || 'season', 100) < (r->>'season')::int) desc, (ev.tone = v_tone) desc, wb.ahash((s || ev.key)) limit 1;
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

    -- an ordinary day (nothing to remember, no new chapter in their story, no new bond, not a bad day) is
    -- mostly left unwritten: the row keeps its keys, so cooldowns and wordings still count it, but no text
    if v_memo is null and v_tone <> 'bad' and jsonb_array_length(coalesce(v_story, '[]')) = n0
       and not exists (select 1 from wb.bonds b where aid in (b.a, b.b) and b.since = d)
       and wb.pick(s || 'ordinary', 100) >= coalesce((r->>'ordinary')::int, 100) then
      parts := '{}';
    end if;
    insert into wb.diary (apprentice_id, day, text, keys, tone, memo) values (aid, d, array_to_string(parts, ' '), ks, v_tone, v_memo) on conflict do nothing;
    d := d + 1;
  end loop;
  update wb.apprentices set story = v_story, life = v_life, goal = cur_goal where id = aid;
end $function$;

CREATE OR REPLACE FUNCTION wb.plan_dance(h uuid, d date)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare r jsonb := wb.cfg('life'); s text := h::text || ':' || d::text || ':dance'; bi int; hx int; hy int; g record; bd record;
        mate bigint; other bigint; n int := 0; strangers int := 0; tw int; wname text; fest jsonb := wb.festival_of(d); big boolean;
begin
  select f.idx into bi from wb.floors f where f.wizard_id = h and f.kind = 'ballroom' order by f.idx limit 1;
  -- on a festival's big night every Ballroom holds a dance (unless there are to be none at all)
  big := coalesce(fest->'nth' = fest->'dance', false) and (r->>'dance')::int > 0;
  if bi is null or not big and wb.pick(s, 100) >= (r->>'dance')::int then return; end if;
  if not big and exists (select 1 from wb.dances x where x.host = h and x.day < d and x.day > d - (r->>'dance_gap')::int) then return; end if;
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
  -- (one line for the whole island on a festival's big night, not one for every Ballroom)
  if tw >= 3 and not (big and exists (select 1 from wb.chronicle c where c.kind = 'dance' and c.at >= wb.game_start(d) and c.at < wb.game_start(d + 1))) then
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
end $function$;

-- Generated by tools/life/seasons.mjs. Edit that file, not this one.
delete from wb.life_events where key in ('blossom_day_1', 'blossom_day_4', 'blossom_day_8', 'fest_blossom_ribbon', 'fest_blossom_queen', 'midsummer_1', 'midsummer_4', 'midsummer_8', 'fest_sun_jump', 'fest_sun_crown', 'harvest_supper_1', 'harvest_supper_4', 'harvest_supper_8', 'fest_pie_judge', 'fest_marrow_race', 'midwinter_1', 'midwinter_4', 'midwinter_8', 'fest_winter_gift', 'fest_winter_carol');

insert into wb.life_events (key, grp, tone, memo, say, next, gap, step, extra, seasons) values
  ('blossom_day_1', 'happening', 'good', 'Blossom Day', '{"t":["Blossom Day lasts eight days, which nobody has ever been able to explain. Hung garlands off every ledge. I am mostly petals.","Garlands up for Blossom Day! {wizard} tied the first one and also, by accident, a minion."]}'::jsonb, null, null, false, '{"on":1}'::jsonb, array['blossom_day']::text[]),
  ('blossom_day_4', 'happening', 'good', 'Blossom Day', '{"t":["Danced round the maypole. We went over, under, over, and then we had to be cut out. Best night of the spring.","The maypole dance! Somebody went under when they should have gone over, and now the pole is wearing six of us."]}'::jsonb, null, null, false, '{"on":4}'::jsonb, array['blossom_day']::text[]),
  ('blossom_day_8', 'happening', 'good', 'Blossom Day', '{"t":["Took the Blossom Day garlands down. There were three birds and a sandwich living in them.","Last day of Blossom Day. I kept one ribbon. It is in this book."]}'::jsonb, null, null, false, '{"on":8}'::jsonb, array['blossom_day']::text[]),
  ('fest_blossom_ribbon', 'day', 'good', 'Blossom Day', '{"t":["Won a ribbon in the Blossom Day hat parade for \"most hat\"."]}'::jsonb, null, null, false, null, array['blossom_day']::text[]),
  ('fest_blossom_queen', 'day', 'meh', 'Blossom Day', '{"t":["They were choosing someone to be Blossom Monarch. It was the goose. It was always going to be the goose."]}'::jsonb, null, null, false, null, array['blossom_day']::text[]),
  ('midsummer_1', 'happening', 'good', 'Midsummer', '{"t":["Midsummer! We hung paper suns on the whole tower. The real one looked flattered.","Suns up for Midsummer. {wizard} built the bonfire and has been told, kindly, not to help light it."]}'::jsonb, null, null, false, '{"on":1}'::jsonb, array['midsummer']::text[]),
  ('midsummer_4', 'happening', 'good', 'Midsummer', '{"t":["Midsummer night. We danced round the bonfire until our shadows asked to sit down.","The bonfire dance! It never really got dark, so nobody knew when to stop, so nobody stopped."]}'::jsonb, null, null, false, '{"on":4}'::jsonb, array['midsummer']::text[]),
  ('midsummer_8', 'happening', 'good', 'Midsummer', '{"t":["Took the paper suns down. It clouded over at once. We put one back.","Last night of Midsummer. We toasted things on the embers. Some of them were food."]}'::jsonb, null, null, false, '{"on":8}'::jsonb, array['midsummer']::text[]),
  ('fest_sun_jump', 'day', 'good', 'Midsummer', '{"t":["Jumped over the Midsummer bonfire for luck. The luck was that it was a small bit of the bonfire."]}'::jsonb, null, null, false, null, array['midsummer']::text[]),
  ('fest_sun_crown', 'day', 'meh', 'Midsummer', '{"t":["Made a Midsummer crown out of daisies and thistles. Mostly thistles. I looked magnificent and said \"ow\" a lot."]}'::jsonb, null, null, false, null, array['midsummer']::text[]),
  ('harvest_supper_1', 'happening', 'good', 'the Harvest Supper', '{"t":["Harvest Supper week! Tied corn and leaves along every ledge. The crows think it is for them. It is a bit for them.","The Harvest Supper table is out. It is forty feet long and we have already lost somebody''s aunt''s spoon."]}'::jsonb, null, null, false, '{"on":1}'::jsonb, array['harvest_supper']::text[]),
  ('harvest_supper_4', 'happening', 'good', 'the Harvest Supper', '{"t":["The Harvest Supper! Nine courses, then dancing, then lying down. I danced with a marrow for one song.","Big supper tonight. We danced round the table until the pies ran out and then danced slower."]}'::jsonb, null, null, false, '{"on":4}'::jsonb, array['harvest_supper']::text[]),
  ('harvest_supper_8', 'happening', 'good', 'the Harvest Supper', '{"t":["Took down the harvest garlands and ate what we could of them.","Last of the Harvest Supper. It was soup. It was everything, and now it is soup."]}'::jsonb, null, null, false, '{"on":8}'::jsonb, array['harvest_supper']::text[]),
  ('fest_pie_judge', 'day', 'good', 'the Harvest Supper', '{"t":["Was asked to judge the Harvest Supper pies. I have never been so careful, or so slow."]}'::jsonb, null, null, false, null, array['harvest_supper']::text[]),
  ('fest_marrow_race', 'day', 'meh', 'the Harvest Supper', '{"t":["Entered the marrow race at the Harvest Supper. My marrow did not move. It came fourth."]}'::jsonb, null, null, false, null, array['harvest_supper']::text[]),
  ('midwinter_1', 'happening', 'good', 'Midwinter', '{"t":["Midwinter! We dragged a fir tree up the hill and hung lights on the whole tower. You can see us from the moon, probably.","Greenery and lights up for Midwinter. {wizard} put the star on the tree and we all clapped, gently, because of the ladder."]}'::jsonb, null, null, false, '{"on":1}'::jsonb, array['midwinter']::text[]),
  ('midwinter_4', 'happening', 'good', 'Midwinter', '{"t":["The Midwinter dance. Everyone went round the tree in boots, holding hands, singing three different songs.","Danced round the Midwinter tree in the snow. When we stopped there was a perfect ring, and one mitten."]}'::jsonb, null, null, false, '{"on":4}'::jsonb, array['midwinter']::text[]),
  ('midwinter_8', 'happening', 'good', 'Midwinter', '{"t":["The Midwinter lights came down. We were all a bit quiet, so somebody lit one candle again and we had tea round it.","Last day of Midwinter. Swept up nine thousand pine needles. There are more. There will always be more."]}'::jsonb, null, null, false, '{"on":8}'::jsonb, array['midwinter']::text[]),
  ('fest_winter_gift', 'day', 'good', 'Midwinter', '{"t":["A Midwinter parcel from {other}! It is a sock. They have the other one, so now we are a pair."]}'::jsonb, null, null, false, null, array['midwinter']::text[]),
  ('fest_winter_carol', 'day', 'meh', 'Midwinter', '{"t":["Went carolling. Next door gave us buns to start and more buns to stop."]}'::jsonb, null, null, false, null, array['midwinter']::text[]);

delete from wb.life_lines where kind in ('fest_blossom_day', 'fest_midsummer', 'fest_harvest_supper', 'fest_midwinter');

insert into wb.life_lines (kind, n, text) values
  ('fest_blossom_day', 0, 'Blossom Day is here, and it lasts eight. Every tower on the island is hung with garlands, and there will be dancing round the maypoles.'),
  ('fest_blossom_day', 1, 'The Blossom Day garlands went up on every tower. The bees sent a card.'),
  ('fest_blossom_day', 2, 'Blossom Day began with a parade, which went round the island and met itself coming back.'),
  ('fest_midsummer', 0, 'Midsummer is here for eight days. There is a paper sun on every tower and a bonfire at every door.'),
  ('fest_midsummer', 1, 'The Midsummer bonfires were lit all over the island, and a passing ship tied up at three of them.'),
  ('fest_midsummer', 2, 'Midsummer began, and nobody on the island intends to go to bed until it is over.'),
  ('fest_harvest_supper', 0, 'The Harvest Supper has begun, and will take eight days to eat. Every tower has a table out and corn along its ledges.'),
  ('fest_harvest_supper', 1, 'The Harvest Supper tables are out. Laid end to end they would reach the sea, and one of them has.'),
  ('fest_harvest_supper', 2, 'The Harvest Supper began with a toast to the weather, a toast to the soil, and then a great deal of toast.'),
  ('fest_midwinter', 0, 'Midwinter is here. There are lights on every tower and a tree at every door, and it lasts eight days, because one was not enough.'),
  ('fest_midwinter', 1, 'The Midwinter lights were lit on every tower at once, and for a moment the stars looked a little put out.'),
  ('fest_midwinter', 2, 'Midwinter began, the longest night of the year, and the island has decided to stay up for it.');
