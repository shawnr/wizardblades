-- callable by: nobody but the owner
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
