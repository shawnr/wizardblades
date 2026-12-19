-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.encounters(wid uuid, d date)
 RETURNS TABLE(a bigint, b bigint, score integer, place text, free boolean)
 LANGUAGE sql
 STABLE
AS $function$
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
$function$;
