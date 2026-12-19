-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.routine_base(aid bigint, d date, fl jsonb, work integer, sick boolean DEFAULT false, upto integer DEFAULT 1440)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare s text := aid::text || ':' || d::text;
        owl int := wb.pick(aid::text || 'owl', 3);              -- 0 early bird, 1 ordinary, 2 night owl
        off boolean := wb.pick(aid::text || 'dayoff', 7) = extract(dow from d)::int;   -- one day off a week
        kinds text[] := array(select x->>'kind' from jsonb_array_elements(fl) x);
        idxs int[] := array(select (x->>'idx')::int from jsonb_array_elements(fl) x);
        wake int; bed int; m int; len int; slot int := 0; i int; supper boolean := false;
        bedroom int; sleep_at text; eat int; eat_at text; wk text; out jsonb := '[]'; fun jsonb; prev int := -1;
        steps text[]; seen text[] := '{}';
        -- every pastime the tower offers, looked up once
        cand jsonb := (select coalesce(jsonb_agg(jsonb_build_object('idx', (f->>'idx')::int, 'doing', p.doing, 'did', p.did, 'key', p.kind || p.n)), '[]')
                         from jsonb_array_elements(fl) f join wb.pastimes p on p.kind = f->>'kind');
begin
  if coalesce(array_length(idxs, 1), 0) = 0 then return out; end if;
  if not (work = any(idxs)) then work := idxs[1]; end if;
  wk := wb.floor_name(kinds[array_position(idxs, work)]);
  -- where they sleep and where they eat
  bedroom := coalesce(idxs[array_position(kinds, 'dormitory')], idxs[array_position(kinds, 'hearth')], idxs[1]);
  sleep_at := case when 'dormitory' = any(kinds) then 'asleep in the Dormitory' else 'asleep by the Hearth' end;
  eat := coalesce(idxs[array_position(kinds, 'kitchen')], idxs[array_position(kinds, 'tearoom')], bedroom);
  eat_at := 'in the ' || wb.floor_name(kinds[array_position(idxs, eat)]);
  if eat_at = 'in the Hearth' then eat_at := 'by the Hearth'; end if;
  wake := 330 + owl * 80 + wb.pick(s || 'wake', 30);
  bed := least(1439, wake + 930 + wb.pick(s || 'bed', 60));
  out := out || wb.rblock(0, wake, bedroom, 'sleep', sleep_at);
  m := wake;
  steps := array['breakfast', 'work', 'break', 'work', 'lunch', 'work2'];
  foreach wk in array steps loop
    if m > upto then return jsonb_build_object('blocks', out, 'off', off, 'owl', owl, 'dorm', 'dormitory' = any(kinds)); end if;
    len := case wk when 'breakfast' then 30 + wb.pick(s || 'bf', 15) when 'lunch' then 40 + wb.pick(s || 'ln', 20)
                   when 'break' then 20 when 'work' then 100 + wb.pick(s || 'w' || m, 60) else 170 + wb.pick(s || 'w2', 50) end;
    if wk in ('breakfast', 'lunch') then
      out := out || wb.rblock(m, m + len, eat, 'meal', 'having ' || wk || ' ' || eat_at);
    elsif wk = 'break' then
      out := out || wb.rblock(m, m + len, eat, 'break', case when off then 'having a cup of tea ' else 'on a tea break ' end || eat_at);
    elsif wk = 'work2' and sick then
      out := out || wb.rblock(m, m + len, bedroom, 'rest', 'tucked up in bed, feeling sorry for themselves');
    elsif off then
      -- a day off: free time instead of work
      fun := wb.pastime(s, slot, cand, fl, work, prev, seen); slot := slot + 1; prev := (fun->>'idx')::int; seen := seen || (fun->>'key');
      out := out || (wb.rblock(m, m + len, prev, 'free', fun->>'doing') || jsonb_build_object('did', fun->>'did'));
    else
      out := out || wb.rblock(m, m + len, work, 'work', case when kinds[array_position(idxs, work)] = 'hearth' then 'at work by the Hearth'
                                                              else 'at work in the ' || wb.floor_name(kinds[array_position(idxs, work)]) end);
    end if;
    m := m + len;
  end loop;
  -- the evening: free time, with supper in it
  while m < bed loop
    if m > upto then return jsonb_build_object('blocks', out, 'off', off, 'owl', owl, 'dorm', 'dormitory' = any(kinds)); end if;
    if slot > 0 and not supper and m + 50 <= bed then
      out := out || wb.rblock(m, m + 50, eat, 'meal', 'having supper ' || eat_at); m := m + 50; supper := true; continue;
    end if;
    len := 70 + wb.pick(s || 'f' || slot, 40);
    if m + len > bed - 30 then len := bed - m; end if;
    if sick then
      out := out || wb.rblock(m, m + len, bedroom, 'rest', 'tucked up in bed, feeling sorry for themselves');
    else
      fun := wb.pastime(s, slot, cand, fl, work, prev, seen); prev := (fun->>'idx')::int; seen := seen || (fun->>'key');
      out := out || (wb.rblock(m, m + len, prev, 'free', fun->>'doing') || jsonb_build_object('did', fun->>'did'));
    end if;
    slot := slot + 1; m := m + len;
  end loop;
  out := out || wb.rblock(bed, 1440, bedroom, 'sleep', sleep_at);
  return jsonb_build_object('blocks', out, 'off', off, 'owl', owl, 'dorm', 'dormitory' = any(kinds));
end $function$;
