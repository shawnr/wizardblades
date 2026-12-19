-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.sim_letters(wid uuid, d date, r jsonb)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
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
end $function$;
