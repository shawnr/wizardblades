-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.routine(aid bigint, d date, fl jsonb, work integer, sick boolean DEFAULT false, upto integer DEFAULT 1440)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare r jsonb := wb.routine_base(aid, d, fl, work, sick, upto); v record; b jsonb; out jsonb := '[]'; done boolean := false; txt text;  -- done: the visit is in
begin
  if r->'blocks' is null then return r; end if;
  -- laid up with something serious: in bed all day
  if sick and exists (select 1 from wb.life_marks m where m.apprentice_id = aid and m.day = d and m.kind = 'sick' and m.key like 'hd\_%' and m.step < m.len) then
    return jsonb_set(r, '{blocks}', (select jsonb_agg(case when bk->>'what' = 'sleep' then bk
             else bk || jsonb_build_object('what', 'rest', 'idx', (r->'blocks'->0->'idx'), 'doing', 'laid up in bed') end order by (bk->>'from')::int)
           from jsonb_array_elements(r->'blocks') bk));
  end if;
  if sick then return r; end if;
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
