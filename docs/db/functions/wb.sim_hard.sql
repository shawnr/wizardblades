-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.sim_hard(wid uuid, d date, r jsonb)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare s text := wid::text || ':' || d::text || ':hd'; gentle boolean := coalesce((select w.gentle from wb.wizards w where w.id = wid), false);
        x record; who bigint; mate bigint; k text; n int; acc int; tot int; ev wb.life_events; bd wb.bonds;
begin
  -- a lasting condition, decided as the illness or the accident ends
  for x in select m.apprentice_id aid, m.day - m.step + 1 began, e.extra from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id join wb.life_events e on e.key = m.key
           where m.day = d and m.kind = 'sick' and m.key like 'hd\_%' and m.step = m.len loop
    if wb.pick(x.aid || ':' || x.began || 'last', 100) < (r->>'lasting')::int then
      update wb.apprentices set condition = x.extra->'lasting'->>wb.pick(x.aid || ':' || x.began || 'lk', jsonb_array_length(x.extra->'lasting')), condition_on = d
        where id = x.aid and condition is null;
    end if;
  end loop;

  -- friends worry, and say so
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role)
    select distinct on (y.me) y.me, d, 'hard', 'hd_worry', 1, 1, y.them, 'a' from (
      select case when z.a = c.aid then z.b else z.a end me, c.aid them from sim_crew c join wb.bonds z on c.aid in (z.a, z.b)
      where z.kind not in ('rival', 'crush') and wb.hard_now(c.aid, d)) y
    join sim_crew c2 on c2.aid = y.me
    where not wb.hard_now(y.me, d) and wb.pick(s || y.me || 'worry', 100) < (r->>'worry')::int
    order by y.me, wb.ahash((s || y.them))
    on conflict do nothing;

  if gentle or wb.pick(s, 100) >= (r->>'hard')::int then return; end if;
  -- what, by weight
  select sum(j.value::int) into tot from jsonb_each_text(r->'hard_kinds') j;
  n := wb.pick(s || 'kind', tot); acc := 0;
  for x in select j.key, j.value::int v from jsonb_each_text(r->'hard_kinds') j order by j.key loop
    acc := acc + x.v; if n < acc then k := x.key; exit; end if;
  end loop;
  -- who: someone settled in, well today, and not through something lately
  for who in select c.aid from sim_crew c join wb.apprentices a on a.id = c.aid
             where wb.game_day(a.joined_at) <= d - 10
               and not exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day = d and m.kind in ('sick', 'hard'))
               and not exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day > d - (r->>'hard_gap')::int
                                 and ((m.kind = 'sick' and m.key like 'hd\_%') or (m.kind = 'hard' and m.key <> 'hd_worry')))
             order by wb.ahash((s || 'who' || c.aid)) loop
    if k = 'ill' or k = 'injury' then
      select * into ev from wb.life_events e where e.key like case when k = 'ill' then 'hd\_ill\_%' else 'hd\_inj\_%' end order by wb.ahash((s || e.key)) limit 1;
      n := (ev.extra#>>'{days,0}')::int + wb.pick(s || 'len', (ev.extra#>>'{days,1}')::int - (ev.extra#>>'{days,0}')::int + 1);
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'sick', ev.key, 1, n) on conflict do nothing;
      return;
    elsif k = 'heartbreak' then
      -- a sweetheart's feelings change; nobody is cruel or unfaithful, and a promise holds
      select z.* into bd from wb.bonds z where who in (z.a, z.b) and z.kind in ('sweetheart', 'steady') and z.promised is null and z.since < d - 10;
      if bd.a is not null then
        mate := case when bd.a = who then bd.b else bd.a end;
        delete from wb.bonds where a = bd.a and b = bd.b;
        update wb.pairs set faded = d where a = bd.a and b = bd.b;
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'hard', 'hd_heartbreak', 1, 6, mate, 'a'),
          (mate, d, 'hard', 'hd_heartbreak', 1, 1, who, 'b') on conflict do nothing;
        return;
      end if;
    elsif k = 'rift' then
      select z.* into bd from wb.bonds z join sim_crew c on c.aid = case when z.a = who then z.b else z.a end
        where who in (z.a, z.b) and z.kind in ('friend', 'best') and z.since < d - 10 order by z.kind = 'best' desc, wb.ahash((s || z.a || z.b)) limit 1;
      if bd.a is not null then
        mate := case when bd.a = who then bd.b else bd.a end;
        delete from wb.bonds where a = bd.a and b = bd.b;
        update wb.pairs set faded = d where a = bd.a and b = bd.b;
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'hard', 'hd_rift', 1, 4, mate, 'a'),
          (mate, d, 'hard', 'hd_rift', 1, 4, who, 'a') on conflict do nothing;
        return;
      end if;
    elsif k = 'dream' then
      -- only a dream they have been working at
      if coalesce(((select a.life from wb.apprentices a where a.id = who)->>'goal_step')::int, 0) >= 2 then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'hard', 'hd_dream', 1, 4) on conflict do nothing;
        return;
      end if;
    else   -- home, keepsake
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'hard', 'hd_' || k, 1, case k when 'home' then 5 else 3 end) on conflict do nothing;
      return;
    end if;
  end loop;
end $function$;
