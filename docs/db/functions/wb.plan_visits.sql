-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.plan_visits(wid uuid, d date)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare r jsonb := wb.cfg('life'); s text := wid::text || ':' || d::text || ':v'; tx int; ty int; h uuid; why text; fk text; who bigint;
        blk jsonb; at int; mate bigint; fl jsonb; mid int; ch int;
begin
  insert into wb.app_visit_days (wizard_id, day) values (wid, d) on conflict do nothing;
  if not found then return; end if;
  select t.x, t.y into tx, ty from wb.towers t where t.wizard_id = wid;
  if tx is null then return; end if;
  -- why go, and where: help for a tower they pledged to, tidying a neighbour's mess, a match, an errand
  select v.host, v.why, v.fad into h, why, fk from (
    select ot.wizard_id host, 'help' why, null::text fad, 1 pri from wb.pledges p join wb.invasions i on i.id = p.invasion_id join wb.towers ot on ot.wizard_id = any(i.targets)
      where p.wizard_id = wid and ot.wizard_id <> wid and wb.game_day(i.arrives_at) = d and wb.pick(s || 'help', 100) < (r->>'help')::int
    union all
    select ot.wizard_id, 'tidy', null, 2 from wb.raids rd join wb.invasions i on i.id = rd.invasion_id join wb.towers ot on ot.wizard_id = rd.wizard_id
      where rd.wizard_id <> wid and rd.mess_floor is not null and wb.game_day(i.arrives_at) between d - 1 and d
        and sqrt((ot.x - tx) ^ 2 + (ot.y - ty) ^ 2) <= wb.reach(wid) and wb.pick(s || 'tidy', 100) < (r->>'tidy')::int
    union all
    select x.host, 'tournament', x.key, 3 from (
      select distinct ot.wizard_id host, m.key from (select o.* from wb.towers o where o.wizard_id <> wid order by (o.x - tx) ^ 2 + (o.y - ty) ^ 2 limit 6) ot
        join wb.apprentices oa on oa.wizard_id = ot.wizard_id join wb.life_marks m on m.apprentice_id = oa.id and m.day = d - 1 and m.kind = 'fad' and m.step < m.len
        where exists (select 1 from wb.life_marks mm join wb.apprentices ma on ma.id = mm.apprentice_id
                      where ma.wizard_id = wid and mm.day = d - 1 and mm.kind = 'fad' and mm.key = m.key and mm.step < mm.len)) x
      where wb.pick(s || 'match', 100) < (r->>'tournament')::int
    union all
    select ot.wizard_id, 'errand', null, 4 from (select o.* from wb.towers o where o.wizard_id <> wid
        and exists (select 1 from wb.apprentices z where z.wizard_id = o.wizard_id) order by (o.x - tx) ^ 2 + (o.y - ty) ^ 2 limit 3) ot
      where wb.pick(s || 'errand', 100) < (r->>'errand')::int
  ) v
  where exists (select 1 from wb.apprentices z where z.wizard_id = v.host and z.away_since is null)
    and (select count(*) from wb.app_visits z where z.host = v.host and z.day = d) < 2
  order by v.pri, wb.ahash((s || v.host)) limit 1;
  if h is null then return; end if;

  -- who goes: someone not ill yesterday and not away lately, in their longest evening free time
  select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') into fl from wb.floors f where f.wizard_id = wid;
  for who in select c.aid from wb.crew(wid, d) c where not exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day = d - 1 and m.kind = 'sick')
             and not exists (select 1 from wb.app_visits z where z.apprentice_id = c.aid and z.day > d - (r->>'visit_gap')::int)
             order by wb.ahash((s || 'who' || c.aid)) loop
    select b into blk from jsonb_array_elements(wb.routine_base(who, d, fl, (wb.apprentice_floor(who)).idx)->'blocks') b
      where b->>'what' = 'free' and (b->>'to')::int - (b->>'from')::int >= 50 order by (b->>'to')::int - (b->>'from')::int desc, (b->>'from')::int limit 1;
    exit when blk is not null;
  end loop;
  if blk is null then return; end if;

  -- which floor of theirs: help by the Hearth, tidying where the mess is, a match in the Game Room, an errand in the Kitchen
  at := coalesce(case why when 'tidy' then (select rd.mess_floor from wb.raids rd join wb.invasions i on i.id = rd.invasion_id
                                            where rd.wizard_id = h and rd.mess_floor is not null order by i.arrives_at desc limit 1)
                          when 'tournament' then (select f.idx from wb.floors f where f.wizard_id = h and f.kind = 'gameroom' limit 1)
                          when 'errand' then (select f.idx from wb.floors f where f.wizard_id = h and f.kind in ('kitchen', 'tearoom') order by f.kind limit 1) end, 0);
  if not exists (select 1 from wb.floors f where f.wizard_id = h and f.idx = at) then at := 0; end if;
  -- and who they spend it with: someone over there who is off work then, if anyone is
  mid := ((blk->>'from')::int + (blk->>'to')::int) / 2;
  select c.aid into mate from wb.crew(h, d) c join wb.apprentices x on x.id = c.aid
    cross join lateral (select b from jsonb_array_elements(wb.routine_of(c.aid, d)->'blocks') b
                        where (b->>'from')::int <= mid and (b->>'to')::int > mid limit 1) cur
    where x.away_since is null
    order by (cur.b->>'what') in ('free', 'meal', 'break') desc, wb.ahash((s || 'mate' || c.aid)) limit 1;

  insert into wb.app_visits (apprentice_id, day, host, reason, m0, m1, idx, met, fad)
    values (who, d, h, why, (blk->>'from')::int, (blk->>'to')::int, at, mate, fk) on conflict do nothing;
  if not found or mate is null then return; end if;
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values
    (who, d, 'visit', 'v_' || why, 1, 1, mate, 'a'), (mate, d, 'visit', 'v_' || why, 1, 1, who, 'b') on conflict do nothing;
  -- they remember each other, and may become friends across towers
  insert into wb.pairs as p (a, b, seen, met_on, met_at, last) values (least(who, mate), greatest(who, mate), 1, d,
      (select w.name || '''s tower' from wb.wizards w where w.id = h), d)
    on conflict (a, b) do update set seen = p.seen + 1, last = d where p.last < d;
  ch := wb.chem(who, mate);
  if not wb.bonded(who, mate) and (select seen from wb.pairs where a = least(who, mate) and b = greatest(who, mate)) >= 2
     and wb.pick(s || 'vf', 200) < (r->>'visit_friend')::int * (1 + ch) then
    insert into wb.bonds (a, b, kind, since) values (least(who, mate), greatest(who, mate), 'friend', d) on conflict do nothing;
  end if;
end $function$;
