-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.sim_pets(wid uuid, d date, r jsonb)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare s text := wid::text || ':' || d::text || ':pet'; gentle boolean := coalesce((select w.gentle from wb.wizards w where w.id = wid), false);
        who bigint; ln text; pt record; life int;
begin
  -- yesterday's loss, still felt; and remembered a while later
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len)
    select p.apprentice_id, d, 'pet', 'p_grieve', 1, 2 from wb.pets p join sim_crew c on c.aid = p.apprentice_id where p.found and p.gone = d - 1 on conflict do nothing;
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len)
    select p.apprentice_id, d, 'pet', 'p_memory', 1, 1 from wb.pets p join sim_crew c on c.aid = p.apprentice_id
    where p.found and p.gone between d - 30 and d - 15 and wb.pick(s || p.id || 'mem', 100) < (r->>'pet_memory')::int
      and not exists (select 1 from wb.life_marks m where m.apprentice_id = p.apprentice_id and m.kind = 'pet' and m.key = 'p_memory' and m.day > p.gone)
      and not exists (select 1 from wb.pets q where q.apprentice_id = p.apprentice_id and q.found and q.gone is null)
    on conflict do nothing;

  for pt in select x.* from wb.pets x join sim_crew c on c.aid = x.apprentice_id where x.found and x.gone is null and wb.game_day(x.at) < d order by x.id loop
    life := (r#>>'{pet_life,0}')::int + wb.pick(pt.id || 'life', (r#>>'{pet_life,1}')::int - (r#>>'{pet_life,0}')::int + 1);
    if not gentle and pt.old_on is not null and d >= pt.old_on + 2 then
      update wb.pets set gone = d, gone_how = 'old' where id = pt.id;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_lost', 1, 1)
        on conflict (apprentice_id, day, kind) do update set key = excluded.key, step = 1, len = 1;
    elsif not gentle and pt.old_on is null and d - wb.game_day(pt.at) >= life then
      update wb.pets set old_on = d where id = pt.id;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_old', 1, 2) on conflict do nothing;
    elsif not gentle and pt.old_on is null and wb.pick(s || pt.id || 'run', 1000) < (r->>'pet_run')::int then
      update wb.pets set gone = d, gone_how = 'ran' where id = pt.id;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_ran', 1, 1) on conflict do nothing;
    elsif wb.pick(s || pt.id || 'day', 100) < (r->>'pet_day')::int then
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_day', 1, 1) on conflict do nothing;
    end if;
  end loop;

  -- a new one turns up, for someone without one
  if wb.pick(s || 'find', 100) < (r->>'pet_find')::int then
    select c.aid into who from sim_crew c join wb.apprentices a on a.id = c.aid
      where wb.game_day(a.joined_at) <= d - 3
        and not exists (select 1 from wb.pets x where x.apprentice_id = c.aid and x.found and (x.gone is null or x.gone > d - 20))
        and not exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day = d and m.kind in ('sick', 'pet'))
      order by wb.ahash((s || 'who' || c.aid)) limit 1;
    if who is not null then
      select l.text into ln from wb.life_lines l where l.kind = 'pet_kind' order by wb.ahash((s || 'pk' || l.n)) limit 1;
      insert into wb.pets (apprentice_id, kind, name, at, found)
        values (who, split_part(ln, ':', 1), (string_to_array(split_part(ln, ':', 2), '|'))[1 + wb.pick(s || 'pn', cardinality(string_to_array(split_part(ln, ':', 2), '|')))],
                least(now(), wb.routine_at(d, 600)), true);
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'pet', 'p_get', 1, 1) on conflict do nothing;
    end if;
  end if;
end $function$;
