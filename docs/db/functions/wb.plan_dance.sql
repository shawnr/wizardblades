-- callable by: nobody but the owner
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
